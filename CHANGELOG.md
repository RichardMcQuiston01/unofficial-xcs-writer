# Changelog

[Back to README](./README.md)

| [Unreleased](#unreleased) | [0.11.0 - 2026-12-14](#0110---2026-12-14) | [0.10.0 - 2026-12-11](#0100---2026-12-11) | [0.9.0 - 2026-12-08](#090---2026-12-08) | [0.8.4 - 2026-10-19](#084---2026-10-19) | [0.8.3 - 2026-10-17](#083---2026-10-17) | [0.8.2 - 2026-10-13](#082---2026-10-13) | [0.8.1 - 2026-09-21](#081---2026-09-21) | [0.8.0 - 2026-09-21](#080---2026-09-21) | [0.7.0 - 2026-09-21](#070---2026-09-21) | [0.6.0 - 2026-09-21](#060---2026-09-21) | [0.5.0 - 2026-09-20](#050---2026-09-20) | [0.4.1 - 2026-09-19](#041---2026-09-19) | [0.4.0 - 2026-09-19](#040---2026-09-19) | [0.3.1 - 2026-08-17](#031---2026-08-17) | [0.3.0 - 2026-07-14](#030---2026-07-14) | [0.2.0 - 2026-07-14](#020---2026-07-14) | [0.1.0 - 2026-05-19](#010---2026-05-19) |

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

[Back to Top](#changelog)

## [0.11.0] - 2026-12-14

### Added

- **xTool X1** in `XTOOL_MACHINES` (device code `JS001`), verified from three new
  `xs_samples/X1_*.xs` exports, one per laser module.
- `XCSGeneratorOptions.laserModule` (and `createXCS`'s new optional second `options` argument):
  picks a modular machine's laser module (`'Fiber 30W'`, `'MOPA 60W'` or `'UV 5W'` on the X1) and
  adds its `laser` value (`30@red`, `60@red`, `5@uv`) to every processing profile. Unknown
  modules throw.
- `MachineProfile.powers` (full `power` array, written to `.xs`) and
  `MachineProfile.laserModules`. Both are optional.
- README "Supported Machines" now lists every machine's device code, `extId` and default
  power, and notes that xTool Studio's "F2 Ultra MOPA" is the `F2 Ultra` entry.

### Changed

- `buildXsArchive` takes an optional sixth `devicePowers` argument. Existing calls behave as before.

### Fixed

- `package.json` had two `funding` keys; the stale Stripe one overrode Ko-fi. Only Ko-fi remains.

[Back to Top](#changelog)

## [0.10.0] - 2026-12-11

### Added

- **Material selection** (`.xs` only; see `src/materials.ts`): `XCSGenerator.setMaterial(material,
  thickness?)` selects a canvas's material, and `XTOOL_MATERIALS` is a catalog of 11 materials
  (id, display name in every locale, default thickness) read from new `xs_samples/Material_*.xs`
  exports. A `MaterialProfile` object can be passed for any other material. This labels the
  canvas; xTool's recommended power/speed for the material are not applied.

### Changed

- `buildXsArchive` takes an optional fifth `materials` argument. Existing calls behave as before.

- **Documentation only**: `API.md`'s `buildXsArchive` section now lists all four arguments,
  and the `.addCanvas()` default title no longer claims how xTool Studio displays it.

[Back to Top](#changelog)

## [0.9.0] - 2026-12-08

### Added

- **Multi-canvas generation**: `XCSGenerator.addCanvas(title?)` starts another canvas; every
  following `.addText()`/`.addPath()`/`.addBitmap()`/`.addLayer()` call targets it. Both
  `.toBytes()` (`.xcs`) and `.toXsBytes()` (`.xs`) write every canvas. In `.xs` output,
  identical `processing` settings share one `profiles.json` entry across canvases, with one
  binding per canvas, matching real multi-canvas exports.
- **Native xTool Studio variables** ("Variable Design", `.xs` only; see `src/variables.ts`):
  - `.addText(..., { variable: 'Name' })` and `.addVariableRow(values, repeat?)` create a
    variable and its data rows in generated `.xs` files.
  - `extractXsVariables(buffer)` reads variables and rows from an existing `.xs` file.
  - `setXsVariableRows(buffer, rows)` replaces an existing file's data rows; every other
    archive entry passes through byte-for-byte unchanged.
  - Reverse-engineered from a single xTool Studio v1.11.9 export (one TEXT variable, one row),
    so it is unverified against the real application beyond that shape.

### Changed

- `buildXsArchive` takes an optional fourth `variables` argument, and `XsProcessingBinding`
  an optional `canvasId`. Existing calls behave as before.

[Back to Top](#changelog)

## [0.8.4] - 2026-10-19

### Added

- `funding` field in `package.json` so `npm fund` and the npm page show the donate link.

[Back to Top](#changelog)

## [0.8.3] - 2026-10-17

### Fixed

- `renderXcsFile`/`renderXsFile` token substitution now runs in a single pass with a function
  replacer. Values are inserted literally (`$&`, `$'`, `` $` ``, `$$` are no longer expanded), and
  text inserted for one variable is never re-scanned for another variable's `{{token}}`. Variables
  with an empty token are ignored.

[Back to Top](#changelog)

## [0.8.2] - 2026-10-13

### Changed

- **Documentation only**: no library code changed. Rewrote `README.md` to be shorter, with an
  author block, a Table of Contents, Back to Top links, a Supported Machines table, and the
  License section corrected to MIT. Added a Back to README link, a menu row, and Back to Top
  links to `API.md` and `CHANGELOG.md`.

[Back to Top](#changelog)

## [0.8.1] - 2026-09-21

### Changed

- **README restructure**: removed the "Releasing" subsection (internal maintainer process,
  not user-facing); moved the full "API" section into a new `API.md` (added to `package.json`'s
  `files` so it ships with the npm package), with the README's "API" section now just a link to
  it; added a disclaimer blockquote under the title stating this is an unofficial,
  community-built library not affiliated with xTool; removed the hyperlink on "xTool Creative
  Space" in the intro paragraph (kept as plain text); moved "Buy Me a Coffee" up to sit directly
  above the API section instead of at the very end.
- **Copyright section**: added a note that xTool, xTool Studio, and xTool Creative Space are
  registered trademarks of Makeblock Co., Ltd., and that this project isn't affiliated with,
  endorsed by, or sponsored by Makeblock or xTool.

[Back to Top](#changelog)

## [0.8.0] - 2026-09-21

### Added

- **Machine catalog** (`src/machines.ts`): `XCSGeneratorOptions.deviceId`/`createXCS`'s argument
  now accepts a `XTOOL_MACHINES` key -- currently 13 machines verified from real exports in this
  repo (`P2S`, `F2 Ultra UV`, `S1`, `P3`, `M2`, `F2`, `F2 Ultra (Single)`, `F2 Ultra`, `M1 Ultra`,
  `F1`, `F1 Lite`, `F1 Ultra`, `MetalFab`) -- and resolves that machine's real `extId`/`extName`/
  `deviceCode` (`.xs` only)/default power, instead of reusing whatever string you pass for all of
  them. A `MachineProfile` object can also be supplied directly for a machine not yet in the
  catalog. Existing raw device id strings still behave exactly as before (unaffected, since they
  simply don't match a catalog key).

### Changed

- `createXCS()`/`new XCSGenerator()` with no `deviceId` (defaulting to `"P2S"`) now embeds the
  real `deviceCode: "ZY013"` in `.toXsBytes()` output, instead of the previous placeholder
  (`file.device.id`, i.e. `"P2S"`). `.xcs` output (`.toBytes()`) is unaffected -- it has no
  `deviceCode` field.

[Back to Top](#changelog)

## [0.7.0] - 2026-09-21

### Added

- **`.xs` processing-profile support**: `.addText()`/`.addPath()`/`.addBitmap()` accept a new
  `processing: { processingType, values }` option (`src/builder.ts`), which `.toXsBytes()`
  (`src/xs.ts`'s `buildXsArchive`, now taking an optional `XsProcessingBinding[]`) turns into a
  real `profiles.json` entry plus a matching `LASER_PLANE`-mode binding in
  `devices/device-<id>.json`. Displays given identical `processingType`+`values` are merged into
  one shared profile/binding, matching how real xTool Studio exports dedupe identical settings.
  `.toBytes()` (`.xcs` output) ignores this option -- `.xcs`'s own per-display processing format
  is structurally different and much less understood, so it isn't implemented (see `CLAUDE.md`'s
  Open Issues).

[Back to Top](#changelog)

## [0.6.0] - 2026-09-21

### Added

- **`.xs` generation**: `XCSGenerator.toXsBytes()` (`src/xs.ts`'s new `buildXsArchive`) exports a
  built project as a `.xs` v2 archive instead of `.xcs` -- the same chainable builder
  (`.addText()`/`.addPath()`/`.addBitmap()`/`.addLayer()`), same display objects, different
  container. `project.json`/`profiles.json`/`devices/`/`canvases/` metadata is synthesized
  fresh, always as a single canvas in a single `displays-0.json` chunk, with the cover image
  written as a real `resources/project-cover.png` file instead of inline base64. Processing
  profiles and device bindings are left empty (no `addProfile`-style API exists yet) -- a
  generated `.xs` file's power/speed settings may need to be configured manually in xTool
  Studio before cutting/engraving.

[Back to Top](#changelog)

## [0.5.0] - 2026-09-20

### Added

- **`.xs` (v2 workspace) format support** (`src/xs.ts`): `assertXsFormat`, `extractXsTokens`,
  and `renderXsFile` read and apply `{{token}}` substitution to xTool Studio v1.7+'s new `.xs`
  format — a ZIP archive of chunked per-canvas display files, unlike `.xcs`'s single plain-JSON
  document. `.xcs` is now legacy as of xTool Studio v1.7 (still readable, no longer savable from
  the app). The `TEXT` display schema itself (`text`/`style`/`fontData`/`charJSONs`) is
  unchanged from `.xcs`, so token extraction and glyph regeneration share their implementation
  with `renderXcsFile`/`extractXcsTokens` via a new `src/substitution.ts` module; only the
  container format differs. Archives are read/written with [fflate](https://github.com/101arrowz/fflate)
  (new runtime dependency); every entry other than the modified displays chunks round-trips
  byte-for-byte unchanged, including large `PATH` displays' deduplicated `vectors/<bucketType>/`
  vector store. `.xs` *generation* (building a new project from scratch) isn't implemented yet
  — see `CLAUDE.md`'s "Open Issues".

[Back to Top](#changelog)

## [0.4.1] - 2026-09-19

### Changed

- Version bump only — 0.4.0 itself was never published to npm (only consumed
  ahead of release via a git dependency from `maker-toolkit`'s `apps/desktop`,
  which pointed at this repo's `dist` branch as a workaround). No code changes
  from 0.4.0; this is the first published release carrying the generation API
  and curved-text layout described below.

[Back to Top](#changelog)

## [0.4.0] - 2026-09-19

### Added

- **Generation API** (`src/builder.ts`): `XCSGenerator`/`createXCS` build a `.xcs` project from
  scratch — canvas, layers, and `TEXT`/`PATH`/`BITMAP` displays — ported from `maker-toolkit`'s
  previously-duplicated hand-rolled generator. Chainable `.addText()`/`.addPath()`/
  `.addBitmap()`/`.addLayer()`, then `.generate()`/`.toJSON()`/`.toBytes()`.
- **Curved text layout** (`src/layout.ts`): `layoutCurvedGlyphText` lays a single line of text
  out along a circular arc, baking each character's rotated position and glyph shape directly
  (same approach `renderXcsFile` already uses for straight substituted text — xTool Studio only
  trusts stored glyph shapes). Uses the same arc-geometry convention (chord width, sweep angle,
  up/down sign, align-driven start offset) as SVG `<textPath>`/canvas curved-text editors, so a
  document renders consistently across export formats. Not yet visually verified against real
  xTool Studio output — see `CLAUDE.md`'s "Open Issues".
- `layoutGlyphText`/`layoutMultilineGlyphText`/`translateGlyphLayout`/`fontSizePoints`
  (`src/layout.ts`): the higher-level, real-world-scaled/positioned layout helpers built on
  `glyphs.ts`'s `layoutText`, also ported from `maker-toolkit` (previously duplicated
  consumer-side). `effectiveCurveDeg` clamps/normalizes a curve angle (±355°, treats <1° as
  straight).

### Changed

- README's substitution "Known limitation" note narrowed to `renderXcsFile` specifically — it
  still can't decode an existing curved display's `style.curveX`/`curveY`, but the new building
  API doesn't have that problem (the caller supplies the angle directly).

[Back to Top](#changelog)

## [0.3.1] - 2026-08-17

### Changed

- Replaced the ad-hoc PayPal "Support" section in the README with the standard
  "Buy Me a Coffee" donation block (Stripe link plus a scannable QR code at
  `donate.svg`), now the last section of the README.
- `donate.svg` is included in the published tarball so the README's QR image
  resolves for consumers reading it from the package.

[Back to Top](#changelog)

## [0.3.0] - 2026-07-14

### Added

- Root `LICENSE` file (MIT) — previously declared in `package.json` but not shipped.
- `prepublishOnly` script that rebuilds and runs the test suite before every
  `npm publish`, preventing stale-`dist/` releases.
- This changelog.

### Fixed

- Republished the glyph outline extraction feature with a correct build. The
  0.2.0 tarball on npm was packed from a stale `dist/` and does not actually
  contain the glyph regeneration code its README describes — use 0.3.0 instead.

[Back to Top](#changelog)

## [0.2.0] - 2026-07-14

> **Warning:** the npm tarball for this version was built from a stale `dist/`
> and lacks the glyph extraction feature listed below. Use 0.3.0 or later.

### Added

- Real per-character glyph outline extraction (`src/glyphs.ts`, powered by
  [opentype.js](https://github.com/opentypejs/opentype.js)). When
  `renderXcsFile` changes a TEXT display's text, its `charJSONs` /
  `fontData.glyphData` are regenerated with real glyph outlines so xTool
  Studio renders the substituted text correctly.
- Optional `fonts` parameter on `renderXcsFile` to supply real font bytes
  (TTF/OTF/WOFF) keyed by `style.fontFamily`.
- Bundled fallback font: Arimo v5.2.8 (Apache-2.0, metric-compatible with
  Arial) for families not supplied via `fonts`.
- Lower-level glyph primitives exported for direct use: `loadFont`,
  `loadDefaultFont`, `layoutText`.

### Known limitations

- Curved-text layout (`style.curveX`/`curveY`) is not reproduced —
  substituted text on a curved TEXT display gets correctly-shaped glyphs laid
  out on a straight baseline.

[Back to Top](#changelog)

## [0.1.0] - 2026-05-19

### Added

- Initial release: read, validate, and apply `{{token}}` variable
  substitution to xTool Creative Space `.xcs` files.
- Core API: `assertXcsFormat`, `readXcsFile`, `extractXcsTokens`,
  `renderXcsFile`, and the `XcsVariable` type.
- Dual ESM + CJS build with TypeScript declarations via tsup.

[Back to Top](#changelog)

---

[Back to README](./README.md)
