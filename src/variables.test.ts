import { unzipSync, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { XCSGenerator } from './builder.js';
import { extractXsTokens, extractXsVariables, setXsVariableRows } from './xs.js';

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function readJson<T>(entries: Record<string, Uint8Array>, path: string): T {
  return JSON.parse(new TextDecoder().decode(entries[path])) as T;
}

interface CanvasMeta {
  id: string;
  title: string;
  batchData?: {
    entryType: string;
    varList?: Array<{ id: string; name: string; type: string; attr: Record<string, string> }>;
    bindings: Array<{ columnId: string; displayId: string; instanceOrder: number }>;
    rowRepeatCounts?: Record<string, number>;
    importData?: Record<
      string,
      { order: number; data: Array<{ varID: string; sourceData: { text: string } }> }
    >;
  };
}

interface DisplaysChunk {
  canvasId: string;
  displays: Array<{ id: string; type: string; text?: string; customData: Record<string, unknown> }>;
}

interface DeviceFile {
  processing: Record<
    string,
    {
      modes: {
        LASER_PLANE: {
          profileRefs: string[];
          bindings: Array<{ canvasId: string; baseProfileId: string; displayIds: string[] }>;
        };
      };
    }
  >;
}

const SQUARE = 'M0 0L10 0L10 10L0 10Z';
const CUT = { processingType: 'VECTOR_CUTTING', values: { power: 100, speed: 10 } };

/**
 * `batchData` exactly as xTool Studio v1.11.9 wrote it in the one real
 * export this feature was reverse-engineered from (ids included),
 * wrapped in the smallest archive `extractXsVariables` will read.
 */
function realShapedArchive(): Uint8Array {
  const encode = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));
  const varId = '63ab635d-239e-4944-b9fe-9251ca1b766a';
  return zipSync({
    '.format': new TextEncoder().encode('v2'),
    'project.json': encode({ __v2__: true }),
    'canvases/c1.json': encode({
      id: 'c1',
      title: '{panel}1',
      batchData: {
        entryType: 'VARIABLE_DESIGN',
        varList: [
          {
            id: varId,
            attr: { fitType: 'autoWidth', textLayout: 'autoWidth', align: 'center' },
            name: 'Last Name',
            type: 'TEXT',
          },
        ],
        bindings: [
          { columnId: varId, displayId: varId, instanceOrder: 1, createdAt: 1796689771799 },
        ],
        rowRepeatCounts: { '220ec703-b14a-4a8a-ba57-1775d98cb571': 1 },
        importData: {
          '220ec703-b14a-4a8a-ba57-1775d98cb571': {
            order: 0,
            data: [
              {
                id: 'b9650250-932e-47c3-99e4-9d1386c364cf',
                varID: varId,
                resourceId: '9b118a06-3165-4ffe-9824-1682125af575',
                sourceData: { text: 'McQuiston' },
              },
            ],
          },
        },
      },
    }),
    'canvases/c1/displays-0.json': encode({
      canvasId: 'c1',
      chunkIndex: 0,
      displays: [{ id: varId, type: 'TEXT', text: 'Millers', customData: { varID: varId } }],
    }),
    'canvases/c2.json': encode({
      id: 'c2',
      title: '{panel}2',
      batchData: { entryType: 'BATCH_TEMPLATE', bindings: [] },
    }),
    'canvases/c2/displays-0.json': encode({ canvasId: 'c2', chunkIndex: 0, displays: [] }),
  });
}

describe('multi-canvas generation', () => {
  it('routes displays and layers to the canvas they were added after', () => {
    const generator = new XCSGenerator();
    generator.addPath(SQUARE, 0, 0, 10, 10);
    generator.addCanvas().addLayer('#ff0000', 'CUT', 2).addText('Back', 1, 1).addPath(SQUARE, 0, 0, 10, 10);

    const project = generator.generate();
    expect(project.canvas).toHaveLength(2);
    expect(project.canvasId).toBe(project.canvas[0].id);
    expect(project.canvas.map((canvas) => canvas.title)).toEqual(['{panel}1', '{panel}2']);
    expect(project.canvas[0].displays.map((display) => display.type)).toEqual(['PATH']);
    expect(project.canvas[1].displays.map((display) => display.type)).toEqual(['TEXT', 'PATH']);
    expect(Object.keys(project.canvas[0].layerData)).toEqual(['#00befe']);
    expect(Object.keys(project.canvas[1].layerData)).toEqual(['#00befe', '#ff0000']);
  });

  it('accepts a custom canvas title', () => {
    const project = new XCSGenerator().addCanvas('Back').generate();
    expect(project.canvas[1].title).toBe('Back');
  });

  it('writes every canvas into the .xs archive', () => {
    const generator = new XCSGenerator();
    generator.addText('{{Front}}', 0, 0).addCanvas().addText('{{Back}}', 0, 0);
    const project = generator.generate();
    const bytes = generator.toXsBytes();
    const entries = unzipSync(bytes);

    const projectJson = readJson<{ activeCanvasId: string; modules: { canvases: string[] } }>(
      entries,
      'project.json'
    );
    expect(projectJson.modules.canvases).toHaveLength(2);
    expect(projectJson.activeCanvasId).toBe(projectJson.modules.canvases[0]);

    for (const [index, canvasId] of projectJson.modules.canvases.entries()) {
      const meta = readJson<CanvasMeta>(entries, `canvases/${canvasId}.json`);
      const chunk = readJson<DisplaysChunk>(entries, `canvases/${canvasId}/displays-0.json`);
      expect(meta.title).toBe(`{panel}${index + 1}`);
      expect(meta.batchData).toBeUndefined();
      expect(chunk.canvasId).toBe(canvasId);
      expect(chunk.displays).toHaveLength(1);
    }

    const device = readJson<DeviceFile>(entries, `devices/device-${project.device.id}.json`);
    expect(Object.keys(device.processing)).toEqual(projectJson.modules.canvases);
    expect(extractXsTokens(toArrayBuffer(bytes)).sort()).toEqual(['Back', 'Front']);
  });

  it('shares one profile across canvases, with a binding per canvas', () => {
    const generator = new XCSGenerator();
    generator.addPath(SQUARE, 0, 0, 10, 10, { processing: CUT });
    generator.addCanvas().addPath(SQUARE, 0, 0, 10, 10, { processing: CUT });
    generator.addPath(SQUARE, 20, 0, 10, 10, { processing: CUT });

    const project = generator.generate();
    const entries = unzipSync(generator.toXsBytes());
    const { profiles } = readJson<{ profiles: Record<string, unknown> }>(entries, 'profiles.json');
    const device = readJson<DeviceFile>(entries, `devices/device-${project.device.id}.json`);
    const [profileId] = Object.keys(profiles);
    expect(Object.keys(profiles)).toHaveLength(1);

    const [first, second] = project.canvas.map(
      (canvas) => device.processing[canvas.id].modes.LASER_PLANE
    );
    expect(first.profileRefs).toEqual([profileId]);
    expect(second.profileRefs).toEqual([profileId]);
    expect(first.bindings).toHaveLength(1);
    expect(first.bindings[0].displayIds).toEqual([project.canvas[0].displays[0].id]);
    expect(second.bindings).toHaveLength(1);
    expect(second.bindings[0].canvasId).toBe(project.canvas[1].id);
    expect(second.bindings[0].displayIds).toEqual(
      project.canvas[1].displays.map((display) => display.id)
    );
  });
});

describe('generating native variables', () => {
  it('writes the variable, binding, row and display back-reference', () => {
    const generator = new XCSGenerator();
    generator
      .addText('Millers', 10, 10, { variable: 'Last Name', align: 'left' })
      .addText('EST.', 10, 30)
      .addVariableRow({ 'Last Name': 'McQuiston' })
      .addVariableRow({ 'Last Name': 'Smith' }, 3);

    const project = generator.generate();
    const canvasId = project.canvas[0].id;
    const entries = unzipSync(generator.toXsBytes());
    const batchData = readJson<CanvasMeta>(entries, `canvases/${canvasId}.json`).batchData!;
    const { displays } = readJson<DisplaysChunk>(entries, `canvases/${canvasId}/displays-0.json`);
    const [bound, plain] = displays;

    expect(batchData.entryType).toBe('VARIABLE_DESIGN');
    expect(batchData.varList).toEqual([
      {
        id: bound.id,
        attr: { fitType: 'autoWidth', textLayout: 'autoWidth', align: 'left' },
        name: 'Last Name',
        type: 'TEXT',
      },
    ]);
    expect(batchData.bindings).toMatchObject([
      { columnId: bound.id, displayId: bound.id, instanceOrder: 1 },
    ]);

    const rows = Object.entries(batchData.importData!).sort(([, a], [, b]) => a.order - b.order);
    expect(rows.map(([, row]) => row.data[0].sourceData.text)).toEqual(['McQuiston', 'Smith']);
    expect(rows.map(([rowId]) => batchData.rowRepeatCounts![rowId])).toEqual([1, 3]);
    expect(rows[0][1].data[0].varID).toBe(bound.id);

    expect(bound.text).toBe('Millers');
    expect(bound.customData).toMatchObject({
      varID: bound.id,
      varInstanceOrder: 1,
      batchTemplateVarBinding: { varID: bound.id, varInstanceOrder: 1 },
    });
    expect(plain.customData).toEqual({});
  });

  it("writes one row of the display's own text when no rows are added", () => {
    const generator = new XCSGenerator();
    generator.addText('Millers', 0, 0, { variable: 'Last Name' });
    expect(extractXsVariables(toArrayBuffer(generator.toXsBytes()))[0].rows).toEqual([
      { values: { 'Last Name': 'Millers' }, repeat: 1 },
    ]);
  });

  it('marks variable-free canvases as BATCH_TEMPLATE once any canvas has variables', () => {
    const generator = new XCSGenerator();
    generator.addText('Front', 0, 0).addCanvas().addText('Millers', 0, 0, { variable: 'Last Name' });
    const project = generator.generate();
    const entries = unzipSync(generator.toXsBytes());

    expect(readJson<CanvasMeta>(entries, `canvases/${project.canvas[0].id}.json`).batchData).toEqual({
      entryType: 'BATCH_TEMPLATE',
      bindings: [],
    });
    expect(
      readJson<CanvasMeta>(entries, `canvases/${project.canvas[1].id}.json`).batchData!.entryType
    ).toBe('VARIABLE_DESIGN');
  });

  it('keeps variable data out of .xcs output', () => {
    const generator = new XCSGenerator();
    generator.addText('Millers', 0, 0, { variable: 'Last Name' });
    generator.toXsBytes();
    const json = generator.toJSON();
    expect(json).not.toContain('varID');
    expect(json).not.toContain('batchData');
  });

  it('rejects duplicate names, unknown row names and bad repeat counts', () => {
    const generator = new XCSGenerator();
    generator.addText('Millers', 0, 0, { variable: 'Last Name' });
    expect(() => generator.addText('Again', 0, 0, { variable: 'Last Name' })).toThrow(
      /already exists/
    );
    expect(() => generator.addVariableRow({ 'First Name': 'Ada' })).toThrow(/not a variable/);
    expect(() => generator.addVariableRow({ 'Last Name': 'Ada' }, 0)).toThrow(/positive integer/);
    // The same name is fine on a different canvas.
    expect(() => generator.addCanvas().addText('M', 0, 0, { variable: 'Last Name' })).not.toThrow();
  });
});

describe('extractXsVariables', () => {
  it("reads a real export's variable and row", () => {
    expect(extractXsVariables(toArrayBuffer(realShapedArchive()))).toEqual([
      {
        canvasId: 'c1',
        variables: [
          {
            id: '63ab635d-239e-4944-b9fe-9251ca1b766a',
            name: 'Last Name',
            type: 'TEXT',
            displayIds: ['63ab635d-239e-4944-b9fe-9251ca1b766a'],
          },
        ],
        rows: [{ values: { 'Last Name': 'McQuiston' }, repeat: 1 }],
      },
    ]);
  });

  it('returns nothing for a project without variables', () => {
    const generator = new XCSGenerator();
    generator.addText('{{Name}}', 0, 0);
    expect(extractXsVariables(toArrayBuffer(generator.toXsBytes()))).toEqual([]);
  });
});

describe('setXsVariableRows', () => {
  it('replaces the rows and leaves every other entry byte-for-byte unchanged', () => {
    const original = realShapedArchive();
    const updated = setXsVariableRows(toArrayBuffer(original), [
      { values: { 'Last Name': 'Smith' }, repeat: 2 },
      { values: {} },
    ]);

    expect(extractXsVariables(toArrayBuffer(updated))[0].rows).toEqual([
      { values: { 'Last Name': 'Smith' }, repeat: 2 },
      // A row with no value falls back to the bound display's text.
      { values: { 'Last Name': 'Millers' }, repeat: 1 },
    ]);

    const before = unzipSync(original);
    const after = unzipSync(updated);
    expect(Object.keys(after).sort()).toEqual(Object.keys(before).sort());
    for (const path of Object.keys(before)) {
      if (path === 'canvases/c1.json') continue;
      expect(after[path], path).toEqual(before[path]);
    }

    const meta = readJson<CanvasMeta>(after, 'canvases/c1.json');
    expect(meta.title).toBe('{panel}1');
    expect(meta.batchData!.varList).toHaveLength(1);
    expect(meta.batchData!.bindings).toHaveLength(1);
  });

  it('throws on a file without variables or a row naming an unknown variable', () => {
    const plain = new XCSGenerator().toXsBytes();
    expect(() => setXsVariableRows(toArrayBuffer(plain), [])).toThrow(/defines no variables/);
    expect(() =>
      setXsVariableRows(toArrayBuffer(realShapedArchive()), [{ values: { Nope: 'x' } }])
    ).toThrow(/not a variable in this file/);
  });
});
