import type { XcsDisplay } from './types.js';

/**
 * xTool Studio's native "Variable Design" (batch) data, as stored in
 * `.xs` archives -- distinct from this package's own `{{token}}`
 * substitution (see src/substitution.ts), which rewrites text and
 * regenerates glyphs itself. With native variables, xTool Studio does
 * the substitution and re-layout at batch-processing time; the file
 * only stores the variable definitions and the data rows.
 *
 * Reverse-engineered from a single real xTool Studio v1.11.9 export
 * (one TEXT variable, one data row, repeat count 1). Variables live in
 * two places:
 *
 * 1. `canvases/<canvasId>.json`'s `batchData`:
 *
 *    - `entryType`: `"VARIABLE_DESIGN"` on a canvas that has variables,
 *      `"BATCH_TEMPLATE"` (with only an empty `bindings` array) on the
 *      same project's other canvases.
 *    - `varList[]`: the definitions -- `{ id, name, type: "TEXT", attr:
 *      { fitType, textLayout, align } }`. A variable's `id` equals the
 *      id of the display it was created from.
 *    - `bindings[]`: `{ columnId: <variable id>, displayId,
 *      instanceOrder, createdAt }`.
 *    - `importData`: `{ <rowId>: { order, data: [{ id, varID,
 *      resourceId, sourceData: { text } }] } }` -- one entry per data
 *      row, one cell per variable. `resourceId` is referenced nowhere
 *      else in the archive.
 *    - `rowRepeatCounts`: `{ <rowId>: <copies> }`.
 *
 * 2. The bound display's `customData`, as a back-reference: `varID`,
 *    `varInstanceOrder`, `varCreatedAt`, and the same three again
 *    nested under `batchTemplateVarBinding`.
 *
 * The bound display is otherwise an ordinary TEXT display: its own
 * `text`/`charJSONs` keep the design-time text, not a row's value.
 *
 * Unverified, because the one sample doesn't show them: non-TEXT
 * variable types, a variable bound to more than one display, and
 * `attr` values other than `autoWidth`. This module only writes what
 * the sample shows, and refuses to rewrite rows for anything else.
 */

/** One data row: a value per variable name, and how many copies to make. */
export interface XsVariableRow {
  values: Record<string, string>;
  /** Copies of this row (`rowRepeatCounts`); defaults to 1. */
  repeat?: number;
}

/** A variable to create on a generated canvas, bound to one TEXT display. */
export interface XsVariableDefinition {
  name: string;
  displayId: string;
}

/** `buildXsArchive`'s per-canvas variable input. */
export interface XsCanvasVariables {
  canvasId: string;
  variables: XsVariableDefinition[];
  /** When empty, one row holding each bound display's own text is written. */
  rows: XsVariableRow[];
}

/** A variable read back from an existing `.xs` file. */
export interface XsVariableInfo {
  id: string;
  name: string;
  /** Only `"TEXT"` has been observed. */
  type: string;
  displayIds: string[];
}

/** `extractXsVariables`' per-canvas result. */
export interface XsCanvasVariableData {
  canvasId: string;
  variables: XsVariableInfo[];
  rows: XsVariableRow[];
}

interface BatchVariable {
  id: string;
  name: string;
  type: string;
  attr?: Record<string, unknown>;
}

interface BatchBinding {
  columnId: string;
  displayId: string;
  instanceOrder: number;
  createdAt: number;
}

interface BatchCell {
  id: string;
  varID: string;
  resourceId: string;
  sourceData: { text?: string; [key: string]: unknown };
}

/** The `batchData` object of a `canvases/<canvasId>.json` entry. */
export interface XsBatchData {
  entryType: string;
  varList?: BatchVariable[];
  bindings: BatchBinding[];
  rowRepeatCounts?: Record<string, number>;
  importData?: Record<string, { order: number; data: BatchCell[] }>;
  [key: string]: unknown;
}

/** What xTool Studio writes on a canvas with no variables, in a project that has some elsewhere. */
export const EMPTY_BATCH_DATA: XsBatchData = { entryType: 'BATCH_TEMPLATE', bindings: [] };

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function assertRepeat(repeat: number): void {
  if (!Number.isInteger(repeat) || repeat < 1) {
    throw new Error(`Variable row repeat count must be a positive integer, got ${repeat}.`);
  }
}

/**
 * Builds `importData`/`rowRepeatCounts` for the given variables.
 * `defaults` maps a variable id to the value used when a row doesn't
 * supply one. With no rows at all, a single row of defaults is
 * written, matching the one-row shape of the real sample.
 */
function buildRows(
  variables: Array<{ id: string; name: string }>,
  rows: XsVariableRow[],
  defaults: Map<string, string>
): Pick<XsBatchData, 'importData' | 'rowRepeatCounts'> {
  const names = new Set(variables.map((variable) => variable.name));
  const importData: NonNullable<XsBatchData['importData']> = {};
  const rowRepeatCounts: Record<string, number> = {};
  const effectiveRows = rows.length > 0 ? rows : [{ values: {} }];

  effectiveRows.forEach((row, order) => {
    for (const name of Object.keys(row.values)) {
      if (!names.has(name)) {
        throw new Error(
          `Variable row ${order} sets "${name}", which is not a variable on this canvas ` +
            `(known: ${[...names].map((known) => `"${known}"`).join(', ')}).`
        );
      }
    }
    const repeat = row.repeat ?? 1;
    assertRepeat(repeat);

    const rowId = generateUuid();
    rowRepeatCounts[rowId] = repeat;
    importData[rowId] = {
      order,
      data: variables.map((variable) => ({
        id: generateUuid(),
        varID: variable.id,
        resourceId: generateUuid(),
        sourceData: { text: row.values[variable.name] ?? defaults.get(variable.id) ?? '' },
      })),
    };
  });

  return { importData, rowRepeatCounts };
}

/**
 * Builds a generated canvas's `batchData` and returns its displays
 * with the variable back-reference added to each bound display's
 * `customData`. Bound displays are shallow-copied, so the caller's
 * own display objects (shared with `.xcs` output) stay untouched.
 */
export function buildCanvasVariables<T extends XcsDisplay>(
  displays: T[],
  canvasVariables: XsCanvasVariables
): { batchData: XsBatchData; displays: T[] } {
  const createdAt = Date.now();
  const displaysById = new Map(displays.map((display) => [display.id as string, display]));
  const defaults = new Map<string, string>();
  const seenNames = new Set<string>();

  const varList: BatchVariable[] = canvasVariables.variables.map((variable) => {
    const display = displaysById.get(variable.displayId);
    if (!display) {
      throw new Error(
        `Variable "${variable.name}" is bound to display ${variable.displayId}, ` +
          `which is not on canvas ${canvasVariables.canvasId}.`
      );
    }
    if (display.type !== 'TEXT') {
      throw new Error(
        `Variable "${variable.name}" is bound to a ${display.type} display; ` +
          'only TEXT variables are supported.'
      );
    }
    if (seenNames.has(variable.name)) {
      throw new Error(`Duplicate variable name "${variable.name}" on one canvas.`);
    }
    seenNames.add(variable.name);
    defaults.set(variable.displayId, display.text ?? '');

    const style = display.style as { align?: string } | undefined;
    return {
      id: variable.displayId,
      attr: { fitType: 'autoWidth', textLayout: 'autoWidth', align: style?.align ?? 'center' },
      name: variable.name,
      type: 'TEXT',
    };
  });

  const boundIds = new Set(varList.map((variable) => variable.id));
  const boundDisplays = displays.map((display) => {
    const id = display.id as string;
    if (!boundIds.has(id)) return display;
    const binding = { varID: id, varInstanceOrder: 1, varCreatedAt: createdAt };
    return {
      ...display,
      customData: {
        ...(display.customData as Record<string, unknown> | undefined),
        ...binding,
        batchTemplateVarBinding: binding,
      },
    };
  });

  return {
    displays: boundDisplays,
    batchData: {
      entryType: 'VARIABLE_DESIGN',
      varList,
      bindings: varList.map((variable) => ({
        columnId: variable.id,
        displayId: variable.id,
        instanceOrder: 1,
        createdAt,
      })),
      ...buildRows(varList, canvasVariables.rows, defaults),
    },
  };
}

/** Reads a canvas's variables and data rows back out of its `batchData`. */
export function readBatchData(canvasId: string, batchData: XsBatchData): XsCanvasVariableData {
  const varList = batchData.varList ?? [];
  const nameById = new Map(varList.map((variable) => [variable.id, variable.name]));

  const variables = varList.map((variable) => ({
    id: variable.id,
    name: variable.name,
    type: variable.type,
    displayIds: batchData.bindings
      .filter((binding) => binding.columnId === variable.id)
      .sort((a, b) => a.instanceOrder - b.instanceOrder)
      .map((binding) => binding.displayId),
  }));

  const rows = Object.entries(batchData.importData ?? {})
    .sort(([, a], [, b]) => a.order - b.order)
    .map(([rowId, row]) => {
      const values: Record<string, string> = {};
      for (const cell of row.data) {
        const name = nameById.get(cell.varID);
        if (name !== undefined && typeof cell.sourceData?.text === 'string') {
          values[name] = cell.sourceData.text;
        }
      }
      return { values, repeat: batchData.rowRepeatCounts?.[rowId] ?? 1 };
    });

  return { canvasId, variables, rows };
}

/**
 * Returns a copy of `batchData` with its data rows replaced.
 * `displayTexts` (display id -> current text) supplies the value for
 * any variable a row leaves out. Only row names belonging to this
 * canvas are applied, so one row list can serve several canvases;
 * `setXsVariableRows` checks for names that match no canvas at all.
 */
export function replaceBatchRows(
  batchData: XsBatchData,
  rows: XsVariableRow[],
  displayTexts: Map<string, string>
): XsBatchData {
  const varList = batchData.varList ?? [];
  const unsupported = varList.find((variable) => variable.type !== 'TEXT');
  if (unsupported) {
    throw new Error(
      `Cannot set rows: variable "${unsupported.name}" has type "${unsupported.type}", ` +
        'and only TEXT variables are supported.'
    );
  }

  const names = new Set(varList.map((variable) => variable.name));
  const defaults = new Map<string, string>();
  for (const variable of varList) {
    const binding = batchData.bindings.find((candidate) => candidate.columnId === variable.id);
    defaults.set(variable.id, displayTexts.get(binding?.displayId ?? variable.id) ?? '');
  }

  const canvasRows = rows.map((row) => ({
    repeat: row.repeat,
    values: Object.fromEntries(Object.entries(row.values).filter(([name]) => names.has(name))),
  }));

  return { ...batchData, ...buildRows(varList, canvasRows, defaults) };
}
