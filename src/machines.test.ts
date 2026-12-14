import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { XTOOL_MACHINES } from './machines.js';

const SAMPLES_DIR = fileURLToPath(new URL('../xs_samples/', import.meta.url));

interface SampleDevice {
  deviceCode: string;
  extId: string;
  extName: string;
  power: number[];
  processing: Record<string, { modes: Record<string, { patches?: Record<string, PatchShape> }> }>;
}

interface PatchShape {
  overrides?: { laser?: string };
}

/** Reads the device file named by `project.json`'s `activeDeviceId`: an export can also hold machines it was switched away from. */
function readActiveDevice(name: string): SampleDevice {
  const entries = unzipSync(new Uint8Array(readFileSync(`${SAMPLES_DIR}${name}`)));
  const decode = (path: string) => JSON.parse(new TextDecoder().decode(entries[path]));
  const { activeDeviceId } = decode('project.json') as { activeDeviceId: string };
  return decode(`devices/device-${activeDeviceId}.json`) as SampleDevice;
}

/** Every distinct `laser` override in a device's processing patches. */
function laserOverrides(device: SampleDevice): string[] {
  const values = new Set<string>();
  for (const canvas of Object.values(device.processing)) {
    for (const mode of Object.values(canvas.modes)) {
      for (const patch of Object.values(mode.patches ?? {})) {
        if (patch.overrides?.laser) values.add(patch.overrides.laser);
      }
    }
  }
  return [...values];
}

describe('XTOOL_MACHINES X1 entry', () => {
  const x1 = XTOOL_MACHINES.X1;

  it.each([
    ['X1_Fiber.xs', 'Fiber 30W'],
    ['X1_MOPA.xs', 'MOPA 60W'],
    ['X1_UV5W.xs', 'UV 5W'],
  ])('matches %s (%s)', (sample, laserModule) => {
    const device = readActiveDevice(sample);
    expect(device.deviceCode).toBe(x1.deviceCode);
    expect(device.extId).toBe(x1.extId);
    expect(device.extName).toBe(x1.extName);
    expect(device.power).toEqual(x1.powers);
    expect(device.power[0]).toBe(x1.defaultPower);
    expect(laserOverrides(device)).toEqual([x1.laserModules?.[laserModule]]);
  });
});
