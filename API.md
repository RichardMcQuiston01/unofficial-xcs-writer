# API Reference

[Back to README](./README.md)

| [`assertXcsFormat(buffer: ArrayBuffer): void`](#assertxcsformatbuffer-arraybuffer-void) | [`readXcsFile(buffer: ArrayBuffer): string`](#readxcsfilebuffer-arraybuffer-string) | [`extractXcsTokens(buffer: ArrayBuffer): string[]`](#extractxcstokensbuffer-arraybuffer-string) | [`renderXcsFile(buffer, variables, values, fonts?): Uint8Array`](#renderxcsfilebuffer-variables-values-fonts-uint8array) | [`XcsVariable`](#xcsvariable) | [`.xs` (v2 workspace) format](#xs-v2-workspace-format) | [`assertXsFormat(buffer: ArrayBuffer): void`](#assertxsformatbuffer-arraybuffer-void) | [`extractXsTokens(buffer: ArrayBuffer): string[]`](#extractxstokensbuffer-arraybuffer-string) | [`renderXsFile(buffer, variables, values, fonts?): Uint8Array`](#renderxsfilebuffer-variables-values-fonts-uint8array) | [`buildXsArchive(file, processingBindings?, deviceCode?, variables?, materials?, devicePowers?): Uint8Array`](#buildxsarchivefile-processingbindings-devicecode-variables-materials-devicepowers-uint8array) | [`extractXsVariables(buffer: ArrayBuffer): XsCanvasVariableData[]`](#extractxsvariablesbuffer-arraybuffer-xscanvasvariabledata) | [`setXsVariableRows(buffer, rows): Uint8Array`](#setxsvariablerowsbuffer-rows-uint8array) | [`loadFont(buffer: ArrayBuffer)` / `loadDefaultFont()` / `layoutText(font, text, originX, originY)`](#loadfontbuffer-arraybuffer--loaddefaultfont--layouttextfont-text-originx-originy) | [Building (`src/builder.ts`, `src/layout.ts`, `src/machines.ts`)](#building-srcbuilderts-srclayoutts-srcmachinests) | [`XTOOL_MATERIALS` / `MaterialProfile`](#xtool_materials--materialprofile) |

## `assertXcsFormat(buffer: ArrayBuffer): void`

Validates that `buffer` is a parseable XCS JSON file containing a `canvas` array. Throws a descriptive error if the file is invalid or unrecognized.

[Back to Top](#api-reference)

## `readXcsFile(buffer: ArrayBuffer): string`

Decodes the buffer and returns the raw JSON string. Useful for inspection or pass-through scenarios.

[Back to Top](#api-reference)

## `extractXcsTokens(buffer: ArrayBuffer): string[]`

Scans all `TEXT` display objects across all canvases and returns the unique token names found (without braces). For example, `{{LastName}}` in the file → `"LastName"` in the returned array.

[Back to Top](#api-reference)

## `renderXcsFile(buffer, variables, values, fonts?): Uint8Array`

Applies substitution to every `TEXT` display object and returns the modified file encoded as a UTF-8 `Uint8Array`. Tokens with no matching entry in `values` fall back to `variable.defaultValue`, or an empty string if no default is set.

Whenever a display's text actually changes, its glyph outline data (`charJSONs` / `fontData.glyphData`) is regenerated from a real font so xTool Studio renders the new text correctly — xTool Studio only trusts a TEXT display's stored glyph shapes; it does not re-shape text on its own unless you manually reselect the font inside the app. Displays whose text doesn't change are left completely untouched.

Pass `fonts` to supply real font file bytes (TTF/OTF/WOFF) keyed by a display's `style.fontFamily`:

```ts
const arialBuffer = await fetch('/fonts/arial.ttf').then(r => r.arrayBuffer());
renderXcsFile(buffer, variables, values, { Arial: arialBuffer });
```

Any `fontFamily` not present in `fonts` falls back to a bundled default (Arimo, Apache-2.0, metric-compatible with Arial) — so the fix works out of the box with no font files required, just with shapes drawn from Arimo rather than the exact requested typeface.

**Known limitation:** `renderXcsFile` only reproduces straight horizontal-baseline layout when substituting into an *existing* TEXT display. xTool Studio's `style.curveX`/`curveY` curved-text formula is undocumented and can't be reverse-decoded from a file alone, so a curved display's substituted text gets correctly-shaped glyphs laid out straight instead of on the original curve. This doesn't apply to the *building* API below — there, you supply the curve angle yourself (see `layoutCurvedGlyphText`), so there's nothing to decode.

[Back to Top](#api-reference)

## `XcsVariable`

```ts
interface XcsVariable {
  token: string;        // token name without braces, e.g. "LastName"
  defaultValue?: string;
}
```

[Back to Top](#api-reference)

## `.xs` (v2 workspace) format

[Back to Top](#api-reference)

## `assertXsFormat(buffer: ArrayBuffer): void`

Validates that `buffer` is a ZIP archive with a `.format` entry equal to `"v2"` and a `project.json` entry. Throws a descriptive error otherwise.

[Back to Top](#api-reference)

## `extractXsTokens(buffer: ArrayBuffer): string[]`

Same as `extractXcsTokens`, but scans every `canvases/<canvasId>/displays-<chunkIndex>.json` chunk across the archive instead of a single `canvas` array.

[Back to Top](#api-reference)

## `renderXsFile(buffer, variables, values, fonts?): Uint8Array`

Same substitution and glyph-regeneration behavior as `renderXcsFile` (see above — including the same `fonts` parameter and curved-text limitation), applied to every displays chunk. Returns a re-zipped `.xs` archive; every entry other than the modified displays chunks is passed through byte-for-byte unchanged.

[Back to Top](#api-reference)

## `buildXsArchive(file, processingBindings?, deviceCode?, variables?, materials?, devicePowers?): Uint8Array`

Packages an already-`generate()`d project (see Building, below) into a `.xs` v2 ZIP archive, writing every canvas in `file.canvas`. You won't normally call this directly — use `XCSGenerator.toXsBytes()` instead, which calls it for you and fills in the optional arguments:

| Argument | Type | Purpose |
|----------|------|---------|
| `file` | `XCSFile` | The project from `.generate()`. |
| `processingBindings` | `XsProcessingBinding[]` (default `[]`) | Power/speed settings: `{ processingType, values, displayIds, canvasId? }`. `canvasId` defaults to the first canvas. Identical settings share one profile. |
| `deviceCode` | `string` (default `file.device.id`) | The machine's device code, e.g. `"ZY013"` for a P2S. |
| `variables` | `XsCanvasVariables[]` (default `[]`) | Native xTool Studio variables per canvas: `{ canvasId, variables: [{ name, displayId }], rows }`. See `extractXsVariables` below. |
| `materials` | `XsCanvasMaterial[]` (default `[]`) | Selected material per canvas: `{ canvasId, material, thickness? }`. See `XTOOL_MATERIALS` below. |
| `devicePowers` | `number[]` (optional) | The device file's full `power` array, from a `MachineProfile`'s `powers` (e.g. the X1's six module powers). `[file.device.power]` when omitted. |

[Back to Top](#api-reference)

## `extractXsVariables(buffer: ArrayBuffer): XsCanvasVariableData[]`

Reads xTool Studio's native variables ("Variable Design") from a `.xs` file. These are separate from `{{token}}` placeholders: xTool Studio stores a named variable bound to a text object, plus data rows, and fills the text itself at batch time. Returns one entry per canvas that has variables: `{ canvasId, variables: [{ id, name, type, displayIds }], rows: [{ values, repeat }] }`, where each row's `values` is keyed by variable name. Returns `[]` when the file has none.

[Back to Top](#api-reference)

## `setXsVariableRows(buffer, rows): Uint8Array`

Replaces the data rows of a `.xs` file's native variables. `rows` is `Array<{ values: Record<string, string>; repeat?: number }>`, with `values` keyed by variable name and `repeat` (default 1) the number of copies. A variable a row leaves out gets its text object's current text. The design itself is not touched, so no glyphs are regenerated and curved text keeps its curve; every archive entry other than the affected `canvases/<canvasId>.json` files is passed through byte-for-byte unchanged.

Throws if the file has no variables, if a row names a variable the file doesn't define, or if a canvas has a non-text variable. Reverse-engineered from a single xTool Studio v1.11.9 export, so check the result in xTool Studio.

[Back to Top](#api-reference)

## `loadFont(buffer: ArrayBuffer)` / `loadDefaultFont()` / `layoutText(font, text, originX, originY)`

Lower-level glyph-extraction primitives everything else in this library is built on, exported for direct use. See `src/glyphs.ts` for the exact xTool JSON conventions these were reverse-engineered against.

[Back to Top](#api-reference)

## Building (`src/builder.ts`, `src/layout.ts`, `src/machines.ts`)

`createXCS(deviceId?, options?)` / `new XCSGenerator(options?)` — starts a new project (one canvas, one default layer). `deviceId` (and `options.deviceId`) accepts a `XTOOL_MACHINES` key, a `MachineProfile` object, or a raw device id string — see "Building a project from scratch" in the [README](./README.md). `options.laserModule` picks a modular machine's laser module (e.g. `createXCS('X1', { laserModule: 'MOPA 60W' })`) — see "X1 laser modules" in the README. `MachineProfile` has two optional fields for this: `powers` (the full `power` array, written to `.xs` output unless `devicePower` overrides it) and `laserModules` (module name → `laser` value). Chainable methods:

| Method | Adds |
|--------|------|
| `.addText(text, x, y, options?)` | A `TEXT` display. Pass `options.layout` (see below) for real glyph outlines — without it, text renders as placeholder blocks in xTool Studio. |
| `.addPath(pathData, x, y, width, height, options?)` | A `PATH` display from SVG path data. |
| `.addBitmap(pngBase64, x, y, widthMm, heightMm, originWidthPx, originHeightPx, options?)` | An embedded PNG, physically sized in mm. |
| `.addLayer(color, name, order)` | A named, colored layer on the current canvas (one `#00befe` "Cyan" layer exists by default on every canvas). |
| `.addCanvas(title?)` | Another canvas. Every following `.add*()` call targets it; the first canvas stays the active one. `title` defaults to `"{panel}<n>"`, the placeholder title real xTool Studio files store for their canvases. |
| `.addVariableRow(values, repeat?)` | A data row for the current canvas's native variables (see below). `.xs` only. |
| `.setMaterial(material, thickness?)` | The current canvas's material: an `XTOOL_MATERIALS` key or a `MaterialProfile` object. `thickness` is in mm and defaults to the material's own. `.xs` only. |

`.addText()` also accepts `variable: 'Name'`, which makes that text a native xTool Studio variable (see `extractXsVariables` above). Add rows with `.addVariableRow({ Name: 'value' }, repeat?)`; with no rows, one row holding the text's own value is written. Names are unique per canvas. This only affects `.toXsBytes()` output.

`.addText()`/`.addPath()`/`.addBitmap()` all also accept a `processing: { processingType, values }` option — see "Building a project from scratch" in the [README](./README.md); it only affects `.toXsBytes()` output.

Then `.generate()` (the plain `XCSFile` object), `.toJSON()` (string), `.toBytes()` (`Uint8Array`, matching `renderXcsFile`'s output type, as `.xcs`), or `.toXsBytes()` (`Uint8Array`, matching `renderXsFile`'s output type, as `.xs`).

Text layout — build the `layout` option for `.addText()` with one of:

| Function | Layout |
|----------|--------|
| `layoutGlyphText(font, text, emSizeMm, xMm, yMm, letterSpacingMm?)` | Single-line, straight, anchored so the ink box's top-left lands at `(xMm, yMm)`. |
| `layoutMultilineGlyphText(font, text, emSizeMm, letterSpacingMm, lineHeightMult, align)` | Multi-line (`\n`-separated), straight, each line aligned and vertically stacked. |
| `layoutCurvedGlyphText(font, text, emSizeMm, curveDeg, boxWidthMm, boxHeightMm, align?, letterSpacingMm?)` | Single-line, curved along an arc spanning `curveDeg` degrees across a `boxWidthMm`-wide box (positive arches the apex upward, negative bows it downward — same convention as SVG `<textPath>`/canvas curved-text editors). Multi-line curved text isn't supported (matches typical curved-text editors, which also flatten multi-line curved text to one line). **Not yet visually verified against real xTool Studio rendering** (there's no way to check outside the application itself) — the geometry is self-consistent and unit-tested, but treat curved output as best-effort until you've spot-checked it. |

All three return `GlyphTextLayout | null` (`null` for empty/whitespace-only text). `translateGlyphLayout(layout, dxMm, dyMm)` cheaply shifts an already-built layout without relaying out the font.

[Back to Top](#api-reference)

## `XTOOL_MATERIALS` / `MaterialProfile`

A catalog of xTool Studio materials for `.setMaterial()`, keyed by xTool's English display name (see "Supported Materials" in the [README](./README.md) for the list). Each entry is a `MaterialProfile`:

```ts
interface MaterialProfile {
  name: string;                   // English display name, also the catalog key
  id: number;                     // xTool's numeric material id
  names: Record<string, string>;  // display name per locale code (en, de, ja, ...)
  thickness: number;              // default thickness in mm
  nameMapThickness?: number;      // thickness xTool stores beside the name, for some materials
}
```

Pass your own `MaterialProfile` to `.setMaterial()` for a material that isn't listed. Every entry was read from a real xTool Studio v1.11.9 export saved on a P2S. Selecting a material labels the canvas; it does not apply xTool's recommended power and speed.

[Back to Top](#api-reference)

---

[Back to README](./README.md)
