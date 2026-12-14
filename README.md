# unofficial-xcs-writer

- Author: [Richard McQuiston](mailto:richard.mcquiston@gmail.com)
- Website: https://richardmcquiston.com/

> **Disclaimer:** This is an unofficial, community-built library. It is not affiliated with, endorsed by, or sponsored by xTool or Makeblock.

## Table of Contents

| [Overview](#overview) | [Features](#features) | [Getting Started](#getting-started) | [Supported Machines](#supported-machines) | [Supported Materials](#supported-materials) | [Known Limitations](#known-limitations) | [More Information](#more-information) | [Development](#development) | [Buy Me a Coffee](#buy-me-a-coffee) | [License](#license) | [Copyright](#copyright) |

## Overview

This is a TypeScript library for xTool project files. It reads, builds, and fills in templates for `.xcs` and `.xs` files.

An `.xcs` file is plain JSON. An `.xs` file is a ZIP archive of JSON files. xTool Studio 1.7 and newer saves `.xs` by default. It can still open `.xcs` files but can no longer save them.

The library uses no framework, no DOM, and no Node.js-only features. It works in browsers and in Node.js.

[Back to Top](#table-of-contents)

## Features

- Find `{{token}}` placeholders in text objects.
- Fill in the placeholders with your own values. The library draws new glyph outlines for the changed text.
- Build a project from scratch. You can add straight, multi-line, or curved text, paths, and images.
- Save the project as `.xcs` or `.xs`.
- Pick a target machine from a list of 13 xTool devices.
- Set power and speed for each object in `.xs` output.
- Pick a material for each canvas in `.xs` output from a list of 11 xTool materials.
- Build projects with more than one canvas.
- Read, create, and fill xTool Studio's own variables (Variable Design) in `.xs` files.

[Back to Top](#table-of-contents)

## Getting Started

### Prerequisites

- Node.js 19 or newer, or a current web browser.
- A package manager such as npm or pnpm.

### Installation

```bash
npm install @richardmcquiston01/unofficial-xcs-writer
# or
pnpm add @richardmcquiston01/unofficial-xcs-writer
```

### Usage

To fill in a template, follow these steps:

1. Load the file as an `ArrayBuffer`.
2. Check the format with `assertXcsFormat`. It throws an error if the file is not valid.
3. List the placeholders with `extractXcsTokens`.
4. Call `renderXcsFile` with your values.

For `.xs` files, use `assertXsFormat`, `extractXsTokens`, and `renderXsFile`. They work the same way.

To build a project, call `createXCS` with a machine name. Add objects with `.addText()`, `.addPath()`, and `.addBitmap()`. Finish with `.toBytes()` for `.xcs` or `.toXsBytes()` for `.xs`.

### Examples

Fill in a template:

```ts
import {
  assertXcsFormat,
  extractXcsTokens,
  renderXcsFile,
} from '@richardmcquiston01/unofficial-xcs-writer';
import type { XcsVariable } from '@richardmcquiston01/unofficial-xcs-writer';

const buffer: ArrayBuffer = await fetch('/templates/name-tag.xcs').then((r) => r.arrayBuffer());

assertXcsFormat(buffer);
const tokens: string[] = extractXcsTokens(buffer); // ['FirstName', 'LastName']

const variables: XcsVariable[] = [
  { token: 'FirstName', defaultValue: 'Guest' },
  { token: 'LastName' },
];
const values: Record<string, string> = { FirstName: 'Jane', LastName: 'Smith' };

const output: Uint8Array = renderXcsFile(buffer, variables, values);
```

Build a project from scratch:

```ts
import {
  createXCS,
  loadDefaultFont,
  layoutGlyphText,
  layoutCurvedGlyphText,
} from '@richardmcquiston01/unofficial-xcs-writer';

const font = loadDefaultFont();

const bytes: Uint8Array = createXCS('P2S')
  .addText('Hello', 10, 10, {
    fontFamily: 'Arial',
    fontSize: 24,
    layout: layoutGlyphText(font, 'Hello', 8, 10, 10),
  })
  .addText('Arch Text', 0, 40, {
    fontFamily: 'Arial',
    fontSize: 18,
    layout: layoutCurvedGlyphText(font, 'Arch Text', 6, 90, 60, 20, 'center'),
  })
  .addPath('M0 0L10 0L10 10L0 10Z', 0, 60, 10, 10, {
    processing: { processingType: 'VECTOR_CUTTING', values: { power: 80, speed: 10 } },
  })
  .toXsBytes();
```

Keep these points in mind:

- Text needs a glyph `layout`. Without one, xTool Studio shows placeholder blocks instead of real letters.
- The `processing` option only changes `.xs` output. Objects with the same settings share one profile.
- The library does not check the processing values. Confirm power and speed in xTool Studio before you cut.

A project can have more than one canvas, and `.xs` text can be an xTool Studio variable with its own data rows:

```ts
const bytes = createXCS('P2S')
  .addText('Millers', 10, 10, { variable: 'Last Name', layout: layoutGlyphText(font, 'Millers', 8, 10, 10) })
  .addVariableRow({ 'Last Name': 'McQuiston' })
  .addVariableRow({ 'Last Name': 'Smith' }, 2)
  .addCanvas()
  .addPath('M0 0L10 0L10 10L0 10Z', 0, 0, 10, 10)
  .toXsBytes();
```

To fill the variables of a file made in xTool Studio, use `setXsVariableRows(buffer, rows)`. xTool Studio lays out each row's text itself, so curved text stays curved.

[Back to Top](#table-of-contents)

## Supported Machines

Pass one of these names to `createXCS`. The library then uses the real device ids and default power for that machine. Every id below was read from a real xTool Studio export.

| Name | Device code (`.xs`) | `extId` | Default power |
|---|---|---|---|
| P2S | `ZY013` | `P2S` | 55 |
| P3 | `ZY015` | `P3` | 80 |
| S1 | `MD2` | `S1` | 40 |
| M2 | `JS002` | `JS002` | 10 |
| M1 Ultra | `ZH009` | `M1Ultra` | 20 |
| F1 | `MF1` | `F1` | 10 |
| F1 Lite | `GS005` | `GS005` | 10 |
| F1 Ultra | `GS002` | `F1Ultra` | 20 |
| F2 | `GS006` | `GS006` | 5 |
| F2 Ultra | `GS004-CLASS-4` | `GS004-CLASS-4` | 60 |
| F2 Ultra (Single) | `GS007-CLASS-4` | `GS007-CLASS-4` | 60 |
| F2 Ultra UV | `GS009-CLASS-4` | `GS009-CLASS-4` | 5 |
| X1 | `JS001` | `X1` | 55 (all modules: `[55, 20, 30, 5, 60, 0]`) |
| MetalFab | `HJ003` | `HJ003` | 1200 |

xTool Studio's "F2 Ultra MOPA" is the `F2 Ultra` entry (dual source, power `[60, 40]`). In a saved project, the device file is `devices/device-<device code>-<n>.json`. A project can hold devices it was switched away from, so read `project.json`'s `activeDeviceId` to find the current one.

### X1 laser modules

The X1 keeps one device code whatever module is fitted. The module is set on each processing profile as a `laser` value. Pass `laserModule` to choose it:

| `laserModule` | `laser` value |
|---|---|
| `Fiber 30W` | `30@red` |
| `MOPA 60W` | `60@red` |
| `UV 5W` | `5@uv` |

```ts
const bytes = createXCS('X1', { laserModule: 'MOPA 60W' })
  .addPath('M0 0L10 0L10 10L0 10Z', 0, 0, 10, 10, {
    processing: { processingType: 'FILL_VECTOR_ENGRAVING', values: { power: 20, speed: 2000 } },
  })
  .toXsBytes();
```

Every profile gets the module's `laser` value unless its `values` already set one. An unknown module throws an error that lists the valid names.

You can also pass a `MachineProfile` object or a plain device id string. A plain string still works, but it gets default values. To export one design for every machine, loop over `Object.keys(XTOOL_MACHINES)`.

[Back to Top](#table-of-contents)

## Supported Materials

Call `.setMaterial(name, thickness?)` to select a canvas's material in `.xs` output. Pass one of these names exactly as written. The thickness is in mm and defaults to the value shown.

| Name | Default thickness |
|---|---|
| `1/8"(3mm) Birch Plywood` | 3 |
| `1/8"(3mm) Black Acrylic` | 3 |
| `1/8"(3mm) Clear Transparent Acrylic` | 3 |
| `Black PU Leather` | 1 |
| `Black Silicone` | 2.3 |
| `Blue Denim` | 5 |
| `Clear Soda-Lime Glass` | 4 |
| `Grey Laser Engraving Rubber Sheet` | 2.3 |
| `Red Cardstock-9oz(300g)` | 1 |
| `Silver Anodized Aluminum` | 1 |
| `Square Rock Coaster` | 5 |

```ts
createXCS('P2S').setMaterial('1/8"(3mm) Birch Plywood').addPath(/* ... */).toXsBytes();
```

`Object.keys(XTOOL_MATERIALS)` gives this list in code. For any other material, pass a `MaterialProfile` object with xTool's numeric id.

Choosing a material only labels the canvas. It does not apply xTool's recommended power and speed for that material, so set those with the `processing` option or in xTool Studio.

[Back to Top](#table-of-contents)

## Known Limitations

- New text on an already curved text object is laid out straight.
- Curved text built from scratch has not been checked against real xTool Studio output.
- Multi-line curved text is not supported.
- `.xcs` output has no processing-profile support.
- xTool Studio variables are `.xs` only, text only, and based on a single sample file.
- Materials are `.xs` only, were all read from P2S files, and do not bring xTool's recommended settings with them.

[Back to Top](#table-of-contents)

## More Information

- [API.md](./API.md) lists every function, option, and type.
- [CHANGELOG.md](./CHANGELOG.md) lists changes for each release.

[Back to Top](#table-of-contents)

## Development

```bash
pnpm install      # install dependencies
pnpm build        # build to dist/ (ESM, CJS, and type files)
pnpm dev          # rebuild on every save
pnpm test         # run the tests
pnpm typecheck    # check types without building
```

The library uses [opentype.js](https://github.com/opentypejs/opentype.js) to read glyph outlines and [fflate](https://github.com/101arrowz/fflate) to read and write ZIP archives. The built-in fallback font is [Arimo](https://fonts.google.com/specimen/Arimo) version 5.2.8, under the Apache 2 license. Its license text is in `third_party/arimo/LICENSE`.

[Back to Top](#table-of-contents)

## Buy Me a Coffee

If this app, code, or repository has helped you or someone you know, please consider donating. I appreciate any help to offset the costs of development and/or AI Credits.

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/P1V529Z7ZP)

[Back to Top](#table-of-contents)

## License

MIT. See [LICENSE](./LICENSE). The bundled Arimo font uses the Apache 2 license.

[Back to Top](#table-of-contents)

## Copyright

(c)2026 Richard McQuiston. All rights reserved.

xTool, xTool Studio, and xTool Creative Space are trademarks of Makeblock Co., Ltd. This project is not affiliated with, endorsed by, or sponsored by Makeblock Co., Ltd. or xTool.

[Back to Top](#table-of-contents)
