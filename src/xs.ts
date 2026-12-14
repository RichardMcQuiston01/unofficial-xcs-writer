import { unzipSync, zipSync } from 'fflate';
import type { XcsDisplay, XcsVariable, XsDisplaysChunk } from './types.js';
import { collectTextTokens, substituteTextDisplays } from './substitution.js';
import type { XCSFile } from './builder.js';
import type * as opentype from 'opentype.js';
import {
  EMPTY_BATCH_DATA,
  buildCanvasVariables,
  readBatchData,
  replaceBatchRows,
  type XsBatchData,
  type XsCanvasVariableData,
  type XsCanvasVariables,
  type XsVariableRow,
} from './variables.js';
import type { MaterialProfile } from './materials.js';

/**
 * `.xs` is xTool Studio's replacement for `.xcs`, introduced in xTool
 * Studio v1.7 (`.xcs` is now legacy: v1.7+ can still open `.xcs` files
 * but can no longer save back to that format). Unlike `.xcs` (plain
 * UTF-8 JSON), `.xs` is a ZIP archive of several JSON files:
 *
 * - `.format` -- literal `"v2"`.
 * - `project.json` -- project metadata (replaces `.xcs`'s root
 *   `canvasId`/`device`/`version`/`cover` fields).
 * - `canvases/<canvasId>.json` -- per-canvas metadata (`layerData`,
 *   `groupData`, `chunkLayout`).
 * - `canvases/<canvasId>/displays-<chunkIndex>.json` -- the actual
 *   display objects, as `{ canvasId, chunkIndex, displays: [...] }`.
 *   A canvas's displays may be split across more than one chunk file.
 * - `devices/device-<deviceId>.json`, `profiles.json` -- processing
 *   profiles and per-canvas device bindings; no `.xcs` equivalent.
 * - `resources/<file>` (+ sibling `<file>.meta.json`) -- binary assets
 *   (e.g. the cover thumbnail) as real files, not inline base64.
 *
 * The `TEXT` display schema itself (`text`, `style`, `fontData`,
 * `charJSONs`) is unchanged from `.xcs` -- confirmed by diffing a
 * hand-authored `.xs` file's TEXT display against the `.xcs` format
 * documented in src/glyphs.ts. Large `PATH` displays' `dPath` may be
 * deduplicated out-of-line into a content-addressed
 * `vectors/<bucketType>/` store, referenced via a `vectorRef` field
 * instead of an inline `dPath`; this module never touches PATH
 * displays, so that structure is preserved as-is.
 */

const DISPLAYS_CHUNK_RE = /^canvases\/[^/]+\/displays-\d+\.json$/;
const CANVAS_META_RE = /^canvases\/([^/]+)\.json$/;

interface XsCanvasMeta {
  id: string;
  batchData?: XsBatchData;
  [key: string]: unknown;
}

function decodeJson<T>(bytes: Uint8Array): T {
  return JSON.parse(new TextDecoder().decode(bytes)) as T;
}

export function assertXsFormat(buffer: ArrayBuffer): void {
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(new Uint8Array(buffer));
  } catch (err) {
    throw new Error(`Not a valid .xs file: ${(err as Error).message}`);
  }

  const format = entries['.format'];
  if (!format) {
    throw new Error('Not a valid .xs file: missing .format entry.');
  }
  const formatVersion = new TextDecoder().decode(format).trim();
  if (formatVersion !== 'v2') {
    throw new Error(`Unsupported .xs format version "${formatVersion}" (expected "v2").`);
  }

  if (!entries['project.json']) {
    throw new Error('Not a valid .xs file: missing project.json.');
  }
}

export function extractXsTokens(buffer: ArrayBuffer): string[] {
  const entries = unzipSync(new Uint8Array(buffer));
  const seen = new Set<string>();

  for (const [path, data] of Object.entries(entries)) {
    if (!DISPLAYS_CHUNK_RE.test(path)) continue;
    const chunk = decodeJson<XsDisplaysChunk>(data);
    collectTextTokens(chunk.displays, seen);
  }

  return Array.from(seen);
}

/**
 * Substitutes `{{token}}` placeholders in TEXT display `text` fields
 * across every canvas chunk in an `.xs` archive, regenerating glyph
 * outline data for any display whose text actually changes -- see
 * src/substitution.ts (shared with `renderXcsFile`) for the details.
 */
export function renderXsFile(
  buffer: ArrayBuffer,
  variables: XcsVariable[],
  values: Record<string, string>,
  fonts?: Record<string, ArrayBuffer>
): Uint8Array {
  const entries = unzipSync(new Uint8Array(buffer));
  const fontCache = new Map<string, opentype.Font>();

  for (const [path, data] of Object.entries(entries)) {
    if (!DISPLAYS_CHUNK_RE.test(path)) continue;
    const chunk = decodeJson<XsDisplaysChunk>(data);
    substituteTextDisplays(chunk.displays, variables, values, fonts, fontCache);
    entries[path] = new TextEncoder().encode(JSON.stringify(chunk));
  }

  return zipSync(entries);
}

function encodeJson(value: unknown) {
  return new TextEncoder().encode(JSON.stringify(value));
}

/** Every canvas metadata entry that defines at least one native variable. */
function variableCanvases(
  entries: Record<string, Uint8Array>
): Array<{ path: string; meta: XsCanvasMeta; batchData: XsBatchData }> {
  const found: Array<{ path: string; meta: XsCanvasMeta; batchData: XsBatchData }> = [];
  for (const [path, data] of Object.entries(entries)) {
    if (!CANVAS_META_RE.test(path)) continue;
    const meta = decodeJson<XsCanvasMeta>(data);
    const batchData = meta.batchData;
    if (batchData?.varList?.length) found.push({ path, meta, batchData });
  }
  return found;
}

/**
 * Returns xTool Studio's native "Variable Design" variables and data
 * rows, one entry per canvas that defines any -- see src/variables.ts
 * for the format. Unrelated to `{{token}}` placeholders
 * (`extractXsTokens`). Returns an empty array for files with no native
 * variables, which includes everything saved before the feature existed.
 */
export function extractXsVariables(buffer: ArrayBuffer): XsCanvasVariableData[] {
  const entries = unzipSync(new Uint8Array(buffer));
  return variableCanvases(entries).map(({ meta, batchData }) => readBatchData(meta.id, batchData));
}

/**
 * Replaces the data rows of an `.xs` file's native variables, leaving
 * the design itself untouched -- xTool Studio substitutes each row's
 * values and re-lays-out the text itself at batch time, so (unlike
 * `renderXsFile`) no glyph data is regenerated here and curved text
 * keeps its curve. Each row's `values` is keyed by variable name; a
 * variable a row leaves out gets its bound display's current text.
 * When several canvases define variables, each takes the names it
 * knows from every row.
 *
 * Throws when the file has no native variables, when a row names a
 * variable no canvas defines, or when a canvas has a non-TEXT variable
 * (a shape this package hasn't seen). Every archive entry other than
 * the affected `canvases/<canvasId>.json` files passes through
 * byte-for-byte unchanged.
 */
export function setXsVariableRows(buffer: ArrayBuffer, rows: XsVariableRow[]): Uint8Array {
  const entries = unzipSync(new Uint8Array(buffer));
  const canvases = variableCanvases(entries);
  if (canvases.length === 0) {
    throw new Error('Cannot set variable rows: this .xs file defines no variables.');
  }

  const knownNames = new Set(
    canvases.flatMap(({ batchData }) => (batchData.varList ?? []).map((variable) => variable.name))
  );
  rows.forEach((row, index) => {
    for (const name of Object.keys(row.values)) {
      if (!knownNames.has(name)) {
        throw new Error(
          `Variable row ${index} sets "${name}", which is not a variable in this file ` +
            `(known: ${[...knownNames].map((known) => `"${known}"`).join(', ')}).`
        );
      }
    }
  });

  const displayTexts = new Map<string, string>();
  for (const [path, data] of Object.entries(entries)) {
    if (!DISPLAYS_CHUNK_RE.test(path)) continue;
    for (const display of decodeJson<XsDisplaysChunk>(data).displays) {
      if (typeof display.id === 'string' && typeof display.text === 'string') {
        displayTexts.set(display.id, display.text);
      }
    }
  }

  for (const { path, meta, batchData } of canvases) {
    entries[path] = encodeJson({ ...meta, batchData: replaceBatchRows(batchData, rows, displayTexts) });
  }
  return zipSync(entries);
}

/**
 * A processing profile applied to one or more displays, destined for
 * `profiles.json` + a `devices/device-<id>.json` binding -- see
 * `buildXsArchive`'s doc comment. `processingType` (e.g.
 * `"VECTOR_ENGRAVING"`, `"VECTOR_CUTTING"`, `"FILL_VECTOR_ENGRAVING"`)
 * and the shape of `values` (power/speed/repeat/etc.) are xTool
 * Studio's own, undocumented beyond what real exports show -- see
 * `xs_samples/*.xs`'s `profiles.json` for verified examples.
 */
export interface XsProcessingBinding {
  processingType: string;
  values: Record<string, unknown>;
  displayIds: string[];
  /** The canvas these displays are on; defaults to the project's first canvas. */
  canvasId?: string;
}

/**
 * The material selected on one canvas, destined for
 * `devices/device-<id>.json` -- see src/materials.ts for the format
 * and what is deliberately not written (recommended settings).
 */
export interface XsCanvasMaterial {
  canvasId: string;
  material: MaterialProfile;
  /** Thickness in mm; `material.thickness` when omitted. */
  thickness?: number;
}

function generateXsId(prefix: string): string {
  const uuid =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
          const r = (Math.random() * 16) | 0;
          const v = c === 'x' ? r : (r & 0x3) | 0x8;
          return v.toString(16);
        });
  return `${prefix}:${uuid}`;
}

interface CanvasProcessing {
  profileRefs: string[];
  deviceBindings: unknown[];
}

/**
 * Builds `profiles.json`'s contents and each canvas's `LASER_PLANE`
 * `profileRefs`/`bindings`. Identical settings share one profile even
 * across canvases, each canvas referencing it through its own binding
 * -- matching real multi-canvas exports.
 */
function buildProcessing(
  canvasIds: string[],
  bindings: XsProcessingBinding[]
): { profiles: Record<string, unknown>; byCanvas: Map<string, CanvasProcessing> } {
  const profiles: Record<string, unknown> = {};
  const profileIdBySettings = new Map<string, string>();
  const byCanvas = new Map<string, CanvasProcessing>(
    canvasIds.map((canvasId) => [canvasId, { profileRefs: [], deviceBindings: [] }])
  );

  for (const binding of bindings) {
    const canvasId = binding.canvasId ?? canvasIds[0];
    const canvasProcessing = byCanvas.get(canvasId);
    if (!canvasProcessing) {
      throw new Error(`Processing binding targets canvas ${canvasId}, which is not in the project.`);
    }

    const settingsKey = JSON.stringify([binding.processingType, binding.values]);
    let profileId = profileIdBySettings.get(settingsKey);
    if (!profileId) {
      profileId = generateXsId('profile');
      profileIdBySettings.set(settingsKey, profileId);
      profiles[profileId] = {
        id: profileId,
        processingType: binding.processingType,
        values: binding.values,
      };
    }

    if (!canvasProcessing.profileRefs.includes(profileId)) {
      canvasProcessing.profileRefs.push(profileId);
    }
    canvasProcessing.deviceBindings.push({
      bindingId: generateXsId('binding'),
      canvasId,
      mode: 'LASER_PLANE',
      baseProfileId: profileId,
      displayIds: binding.displayIds,
    });
  }

  return { profiles, byCanvas };
}

/** Decodes a `data:<mimeType>;base64,<data>` URL into its raw bytes and mime type. */
function decodeDataUrl(dataUrl: string): { bytes: Uint8Array; mimeType: string } | null {
  const match = /^data:([^;]+);base64,(.*)$/.exec(dataUrl);
  if (!match) return null;

  const [, mimeType, base64] = match;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return { bytes, mimeType };
}

function coverResourceEntries(coverDataUrl: string): Record<string, Uint8Array> {
  const cover = decodeDataUrl(coverDataUrl);
  if (!cover) return {};

  return {
    'resources/project-cover.png': cover.bytes,
    'resources/project-cover.png.meta.json': encodeJson({
      ref: 'resources/project-cover.png',
      metadata: {
        kind: 'image',
        source: { type: 'workspace', value: 'project-cover.png' },
        mimeType: cover.mimeType,
      },
    }),
  };
}

/**
 * Packages a freshly generated `.xcs`-shaped project (from
 * `XCSGenerator.generate()`) into a `.xs` (v2 workspace) ZIP archive --
 * the "build" counterpart to this module's read/substitute functions
 * above. Display objects (TEXT/PATH/BITMAP) carry over completely
 * unchanged, since that schema is identical between formats (see this
 * module's doc comment); only the container -- project/canvas/device
 * metadata -- is synthesized fresh.
 *
 * `processingBindings` (see `XCSGenerator.addText`/`.addPath`/`.addBitmap`'s
 * `processing` option, which populates this) becomes `profiles.json`
 * plus matching `LASER_PLANE`-mode `profileRefs`/`bindings` in
 * `devices/device-<id>.json`; when omitted, both stay empty, matching
 * how the `.xcs` generator's own `device` field is similarly minimal
 * (`data: { dataType: 'Map', value: [] }`) -- a generated `.xs` file's
 * displays may then need power/speed configured manually in xTool
 * Studio before cutting/engraving. Either way this is unverified
 * against the real application, like the curved-text caveats
 * documented in `src/glyphs.ts`.
 *
 * Every canvas in `file.canvas` is written, each as a single
 * `displays-0.json` chunk; real xTool Studio exports may split a
 * canvas's displays across multiple `displays-<n>.json` chunks, but a
 * single chunk is equally valid. `file.canvasId` is the active canvas.
 *
 * `deviceCode` (`devices/device-<id>.json`'s own `deviceCode`, e.g.
 * `"ZY013"` for a P2S -- see `src/machines.ts`) defaults to `file.device.id`
 * when not given, matching the placeholder this function always used
 * before `XCSGenerator` started resolving real machine identities.
 *
 * `variables` (see `XCSGenerator.addText`'s `variable` option) adds
 * xTool Studio's native "Variable Design" data -- see src/variables.ts.
 * When no canvas has variables, no `batchData` is written at all, as
 * in exports from before that feature existed.
 *
 * `materials` (see `XCSGenerator.setMaterial`) sets a canvas's
 * `material`/`thickness` and adds its `materialNameMap` entry -- see
 * src/materials.ts. A canvas without one keeps `material: 0`,
 * `thickness: null`, and when no canvas has one the device file gets
 * no `customProjectData` at all, as before.
 *
 * `devicePowers` (from a `MachineProfile`'s `powers`, see src/machines.ts)
 * replaces the device file's `power` array; `[file.device.power]` is
 * written when omitted, as before.
 */
export function buildXsArchive(
  file: XCSFile,
  processingBindings: XsProcessingBinding[] = [],
  deviceCode: string = file.device.id,
  variables: XsCanvasVariables[] = [],
  materials: XsCanvasMaterial[] = [],
  devicePowers?: number[]
): Uint8Array {
  if (file.canvas.length === 0) {
    throw new Error('Cannot build a .xs archive from a project with no canvas.');
  }

  const canvasIds = file.canvas.map((canvas) => canvas.id);
  const activeCanvasId = canvasIds.includes(file.canvasId) ? file.canvasId : canvasIds[0];
  const { profiles, byCanvas } = buildProcessing(canvasIds, processingBindings);

  const activeVariables = variables.filter((entry) => entry.variables.length > 0);
  for (const entry of activeVariables) {
    if (!canvasIds.includes(entry.canvasId)) {
      throw new Error(`Variables target canvas ${entry.canvasId}, which is not in the project.`);
    }
  }

  const materialNameMap: Record<string, unknown> = {};
  for (const entry of materials) {
    if (!canvasIds.includes(entry.canvasId)) {
      throw new Error(`Material targets canvas ${entry.canvasId}, which is not in the project.`);
    }
    const { material } = entry;
    materialNameMap[entry.canvasId] = {
      id: material.id,
      name: material.names,
      ...(material.nameMapThickness !== undefined ? { thickness: material.nameMapThickness } : {}),
    };
  }

  const canvasEntries: Record<string, Uint8Array> = {};
  const deviceProcessing: Record<string, unknown> = {};

  for (const canvas of file.canvas) {
    const canvasVariables = activeVariables.find((entry) => entry.canvasId === canvas.id);
    const built = canvasVariables
      ? buildCanvasVariables(canvas.displays as unknown as XcsDisplay[], canvasVariables)
      : undefined;
    const batchData = built?.batchData ?? (activeVariables.length > 0 ? EMPTY_BATCH_DATA : undefined);

    canvasEntries[`canvases/${canvas.id}.json`] = encodeJson({
      id: canvas.id,
      title: canvas.title,
      hidden: false,
      layerData: canvas.layerData,
      groupData: canvas.groupData,
      ...(batchData ? { batchData } : {}),
      extendInfo: {
        version: canvas.extendInfo.version,
        minCanvasVersion: canvas.extendInfo.minCanvasVersion,
        displayProcessConfigMap: {},
        rulerPluginData: { rulerGuide: [] },
        type: '2d',
      },
      chunkLayout: { displayCount: canvas.displays.length, chunkCount: 1, chunkIndexes: [0] },
    });
    canvasEntries[`canvases/${canvas.id}/displays-0.json`] = encodeJson({
      canvasId: canvas.id,
      chunkIndex: 0,
      displays: built?.displays ?? canvas.displays,
    });

    const canvasProcessing = byCanvas.get(canvas.id);
    const canvasMaterial = materials.find((entry) => entry.canvasId === canvas.id);
    deviceProcessing[canvas.id] = {
      id: canvas.id,
      activeMode: 'LASER_PLANE',
      modes: {
        LASER_PLANE: {
          ignoredDisplayIds: [],
          data: {
            material: canvasMaterial?.material.id ?? 0,
            thickness: canvasMaterial
              ? (canvasMaterial.thickness ?? canvasMaterial.material.thickness)
              : null,
            perimeter: null,
            diameter: null,
            isProcessByLayer: false,
            pathPlanning: 'auto',
            fillPlanning: 'separate',
            scanDirection: 'topToBottom',
            enableOddEvenKerf: true,
            focalLen: null,
            focalLength: null,
          },
          profileRefs: canvasProcessing?.profileRefs ?? [],
          patches: {},
          bindings: canvasProcessing?.deviceBindings ?? [],
        },
      },
    };
  }

  return zipSync({
    '.format': new TextEncoder().encode('v2'),
    'meta/persistence-meta.json': encodeJson({
      schemaVersion: '2.0.0',
      protocol: 'xcs-workspace-v2',
    }),
    'project.json': encodeJson({
      __v2__: true,
      version: '2.0.0',
      schemaMeta: { schemaVersion: '2.1.0', format: 'directory' },
      projectId: file.projectTraceID,
      projectTraceID: file.projectTraceID,
      projectName: 'Untitled',
      activeCanvasId,
      activeDeviceId: file.device.id,
      versionInfo: {
        source: 'web',
        appVersion: '',
        savedAt: file.modify,
        ua: file.ua,
        minRequiredVersion: file.minRequiredVersion,
        appMinRequiredVersion: file.appMinRequiredVersion,
        webMinRequiredVersion: file.webMinRequiredVersion,
      },
      created: file.created,
      modify: file.modify,
      modules: { canvases: canvasIds, devices: [file.device.id] },
      cover: 'resources/project-cover.png',
      customProjectData: { projectTraceID: file.projectTraceID },
    }),
    'profiles.json': encodeJson({ profiles }),
    ...canvasEntries,
    [`devices/device-${file.device.id}.json`]: encodeJson({
      id: file.device.id,
      deviceCode,
      extId: file.extId,
      extName: file.extName,
      power: devicePowers ?? [file.device.power],
      processing: deviceProcessing,
      ...(materials.length > 0 ? { customProjectData: { materialNameMap } } : {}),
    }),
    ...coverResourceEntries(file.cover),
  });
}
