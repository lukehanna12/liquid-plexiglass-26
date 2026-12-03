# Authored extensions | Authoring contract

The eight canonical native-fidelity namespaces, their portable supporting
operators and the existing compatibility surface remain unchanged.
`extensions` is the ninth canonical root, explicitly opted into and never
imported or initialized by the native root. An authored extension is a
deliberate new behavior, not a missing native producer or a portable
approximation intended to reproduce Apple. Do not change GlassStyle or add
extension cases to existing native render switches.

Mosaic is the first authored material extension; see [Mosaic](materials/mosaic.md).
Use the existing geometry, optical, sampling, compositing, precision and
rendering primitives when possible. Dependencies must flow from an
extension to the native library, never in reverse. Do not modify native
defaults or silently substitute extension behavior. No dynamic registry,
automatic plugin loading, or new runtime dependency is required.

## Add a feature

1. Choose a stable kebab-case ID under materials, geometry, optics,
   appearance, motion or components. Add one feature record to the
   build-time `extensions.json` catalog. Use targets ["web","rust"]
   where meaningful; a genuinely platform-specific feature may omit one
   target, with the reason recorded in its qualification.
2. For web, use `web/extensions/<category>/<id>/index.mjs`, and its
   matching `types/extensions/<category>/<id>/index.d.mts`. Add explicit
   package exports for the leaf and the category index. The root index
   may statically export the category as a namespace; the category
   explicitly re-exports leaf values/types. Do not re-export any of them
   from web/index.mjs or native category facades. No empty categories.
3. For Rust, use `rust/extensions/<category>/<id_with_underscores>/mod.rs`.
   Add `extension-<category>-<id> = ["extensions"]` under Cargo features.
   The category mod.rs declares the feature module under
   `#[cfg(feature = "extension-<category>-<id>")]`; root mod.rs exposes
   the category. Default Cargo features remain empty. Put Rust tests in
   the feature module or add an explicitly gated integration test.
4. Optional WGSL lives beside its feature entry, with a globally unique
   filename `extension-<category>-<id>-<purpose>.wgsl`. List it in
   shaderAssets. Resolve with `new URL("./filename.wgsl", import.meta.url)`
   from that source directory; browser entries/chunks and selected shader
   assets share the output directory. No shader is copied to a native
   build. Do not depend on unlisted or colliding shader names.
5. Provide `docs/extensions/<category>/<id>.md` and
   `evidence/extensions/<category>/<id>/qualification.json`. The latter
   includes classification "authored-extension" and nonempty descriptions
   of model, parameters, limitations, resolutionIndependence, parity and
   performance. Bind actual source bytes and operation anchors in
   evidence/source-provenance.json using classification authored-extension,
   and reviewed runtime snapshots in evidence/release-baseline.json.
   Namespace-only infrastructure is maintenance. Never present authored
   coefficients as native evidence. Preserve original evidence receipts.
6. Declare executable checks in catalog checks.portable (Node test files),
   checks.gpu (Node scripts using WebGPU), checks.benchmarks (Node scripts
   asserting performance bounds). Place test files under
   tests/extensions/<category>/<id>/ and benchmarks under
   benchmarks/extensions/<category>/<id>/. A web feature requires a
   portable test, shaders require GPU checks, and every feature requires
   a benchmark. Require continuous logical geometry independent of
   output density; test invalid inputs, precision, lifecycle, and relevant
   Rust/JS/WGSL parity. Document exact domain and tolerances.
7. Run npm test, npm run check:extensions, npm run check:types,
   npm run check:package, cargo test, cargo test --all-features,
   npm run check:rust-package, and npm run check:extensions:gpu.
   Verify the complete six-gate CI and exact private release commit.
   Never weaken native tests. Include extension qualification separately.

## Build and import

```js
import * as Extensions from "@dofinances/liquid-plexiglass-26/extensions";
import * as Mosaic from "@dofinances/liquid-plexiglass-26/extensions/materials/mosaic";
```

Rust: enable Cargo feature "extensions" for the root, or the individual
feature for a concrete extension. Default builds do not compile the root.
The ordinary npm package and Rust source crate include extension sources,
but native runtime imports, default browser bundles and default compiled
Rust code exclude them.

```sh
node scripts/build-browser.mjs dist-native
node scripts/build-browser.mjs dist-native-all all
node scripts/build-browser.mjs dist-extensions all-extensions
node scripts/build-browser.mjs dist-mosaic extensions/materials/mosaic
```

`all` preserves its native-only meaning. `all-extensions` builds all
extension entries, with selected shaders and existing native dependencies.
The private distribution has a separate browser-extensions directory
once at least one web extension exists. The core browser artifact is
never enlarged by extension-only code or shader assets.

See the catalog and architecture tests for enforced path conventions.
The catalog is tooling metadata, not a runtime registry. Categories are
created only when a real feature is added.
