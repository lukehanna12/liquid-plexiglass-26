# Stable interface architecture | Qualification candidate

This research branch is not a production promotion. Preserve the 0.1.0-rc.6 compatibility surface and private distribution. The proposed semantic namespaces are glass, geometry, optics, sampling, appearance, compositing, rendering, and components. Rust exposes direct modules and static re-exports; JavaScript and TypeScript expose matching independent package subpaths. Platform-only operations remain language-specific. Native evidence status is a property of an operation, not a namespace.

Canonical JavaScript leaves own all 212 distinct runtime exports and 108 type-only declarations, with metadata also available at the legacy root. Rust owns all 253 compiler-inventoried module-level declarations, with the existing public type members unchanged. All existing paths remain compatible. The two Rect source aliases retain explicit names (Rect and ControlRect) in geometry::field. The implementation does not introduce function wrappers, global namespace objects, or runtime dependencies.

The package source supports both top-level and leaf imports. Use the feature leaf when selective loading matters. The compatibility root and coarse namespace imports may load additional modules. The former index implementation is preserved in api-core.mjs, with only the supplemental re-export lines extracted. Four feature implementation modules import the core instead of the public root, removing the previous seven-module circular dependency group. Some shared core and shell layout dependencies remain; this is a namespace and cycle-breaking candidate, not a claim of globally minimal module partitioning.

Default compact browser distribution retains the original four entry points and shader assets. Consumers can bundle canonical ESM subpaths or build selected browser features:

```sh
node scripts/build-browser.mjs dist-clock components/clock
node scripts/build-browser.mjs dist-mixed components/clock components/controls rendering/frame
node scripts/build-browser.mjs dist-hierarchy all
```

The optional full hierarchy distribution has more chunk/entry overhead. Do not require consumers to download all features. The source-bound reviewed layer preserves prior bytes and all historical receipts; relocation is tested as an exact transformation. Native measurements are not upgraded merely by changing source references. Qualification of a specific candidate is separate from the architectural recommendation.
