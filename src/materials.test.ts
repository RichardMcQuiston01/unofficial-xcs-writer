import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { XCSGenerator } from './builder.js';
import { XTOOL_MATERIALS, type MaterialProfile } from './materials.js';

const SAMPLES_DIR = fileURLToPath(new URL('../xs_samples/', import.meta.url));

interface NameMapEntry {
  id: number;
  name: Record<string, string>;
  thickness?: number;
}

interface DeviceFile {
  processing: Record<
    string,
    { modes: { LASER_PLANE: { data: { material: number; thickness: number | null } } } }
  >;
  customProjectData?: { materialNameMap: Record<string, NameMapEntry> };
}

function readDevice(bytes: Uint8Array): DeviceFile {
  const entries = unzipSync(bytes);
  const path = Object.keys(entries).find((name) => /^devices\/device-.*\.json$/.test(name))!;
  return JSON.parse(new TextDecoder().decode(entries[path])) as DeviceFile;
}

function builtDevice(generator: XCSGenerator): { device: DeviceFile; canvasIds: string[] } {
  return {
    device: readDevice(generator.toXsBytes()),
    canvasIds: generator.generate().canvas.map((canvas) => canvas.id),
  };
}

describe('XTOOL_MATERIALS', () => {
  const sampleFiles = readdirSync(SAMPLES_DIR).filter((name) => /^Material_.*\.xs$/.test(name));

  it('has exactly one entry per Material_*.xs sample, matching it field for field', () => {
    const fromSamples: Record<string, MaterialProfile> = {};
    for (const file of sampleFiles) {
      const device = readDevice(new Uint8Array(readFileSync(`${SAMPLES_DIR}${file}`)));
      const [[canvasId, processing]] = Object.entries(device.processing);
      const entry = device.customProjectData!.materialNameMap[canvasId];
      const { data } = processing.modes.LASER_PLANE;
      expect(data.material, file).toBe(entry.id);
      fromSamples[entry.name.en] = {
        name: entry.name.en,
        id: entry.id,
        names: entry.name,
        thickness: data.thickness!,
        ...(entry.thickness !== undefined ? { nameMapThickness: entry.thickness } : {}),
      };
    }
    expect(sampleFiles.length).toBeGreaterThan(0);
    expect(XTOOL_MATERIALS).toEqual(fromSamples);
  });

  it('keys every entry by its own name', () => {
    for (const [key, material] of Object.entries(XTOOL_MATERIALS)) {
      expect(material.name).toBe(key);
      expect(material.names.en).toBe(key);
    }
  });
});

describe('XCSGenerator.setMaterial', () => {
  it('writes the id, thickness and name map entry the real export has', () => {
    const { device, canvasIds } = builtDevice(
      new XCSGenerator().setMaterial('1/8"(3mm) Birch Plywood')
    );
    const real = readDevice(
      new Uint8Array(readFileSync(`${SAMPLES_DIR}Material_3mm_Birch_Plywood.xs`))
    );
    const [[realCanvasId, realProcessing]] = Object.entries(real.processing);

    const { data } = device.processing[canvasIds[0]].modes.LASER_PLANE;
    expect(data.material).toBe(realProcessing.modes.LASER_PLANE.data.material);
    expect(data.thickness).toBe(realProcessing.modes.LASER_PLANE.data.thickness);
    expect(device.customProjectData!.materialNameMap[canvasIds[0]]).toEqual(
      real.customProjectData!.materialNameMap[realCanvasId]
    );
  });

  it('omits the name map thickness for materials whose export has none', () => {
    const { device, canvasIds } = builtDevice(new XCSGenerator().setMaterial('Blue Denim'));
    expect(device.processing[canvasIds[0]].modes.LASER_PLANE.data.thickness).toBe(5);
    expect(device.customProjectData!.materialNameMap[canvasIds[0]]).not.toHaveProperty('thickness');
  });

  it('lets the caller override the thickness', () => {
    const { device, canvasIds } = builtDevice(new XCSGenerator().setMaterial('Blue Denim', 2));
    expect(device.processing[canvasIds[0]].modes.LASER_PLANE.data.thickness).toBe(2);
  });

  it('sets the material per canvas and leaves other canvases unset', () => {
    const generator = new XCSGenerator();
    generator.addCanvas().setMaterial('Black Silicone');
    const { device, canvasIds } = builtDevice(generator);

    expect(device.processing[canvasIds[0]].modes.LASER_PLANE.data).toMatchObject({
      material: 0,
      thickness: null,
    });
    expect(device.processing[canvasIds[1]].modes.LASER_PLANE.data.material).toBe(861);
    expect(Object.keys(device.customProjectData!.materialNameMap)).toEqual([canvasIds[1]]);
  });

  it('accepts a MaterialProfile that is not in the catalog', () => {
    const custom: MaterialProfile = { name: 'Custom', id: 1423, names: { en: 'Custom' }, thickness: 3 };
    const { device, canvasIds } = builtDevice(new XCSGenerator().setMaterial(custom));
    expect(device.processing[canvasIds[0]].modes.LASER_PLANE.data).toMatchObject({
      material: 1423,
      thickness: 3,
    });
  });

  it('writes no customProjectData and no material when none is set', () => {
    const { device, canvasIds } = builtDevice(new XCSGenerator());
    expect(device).not.toHaveProperty('customProjectData');
    expect(device.processing[canvasIds[0]].modes.LASER_PLANE.data.material).toBe(0);
  });

  it('rejects unknown names and non-positive thicknesses', () => {
    expect(() => new XCSGenerator().setMaterial('Unobtainium')).toThrow(/Unknown material/);
    expect(() => new XCSGenerator().setMaterial('Blue Denim', 0)).toThrow(/positive number/);
  });

  it('keeps the material out of .xcs output', () => {
    const json = new XCSGenerator().setMaterial('Blue Denim').toJSON();
    expect(json).not.toContain('materialNameMap');
    expect(json).not.toContain('Denim');
  });
});
