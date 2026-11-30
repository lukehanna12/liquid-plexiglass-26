# Internal compositor successors

Target 25F80 / M2 / G14G. The pinned Oracle retained exact native internal resource lineage for two A2Xghfc successor draws. This module adds explicit binary16 source-over operators for the first draw and the second draw after its coverage mask has been resolved. They do not replace the continuous geometric renderer or the authored host compositor.

The first successor uses the retained flat half source, half inverse-alpha, Float32 product and sum and half destination encoding, with alpha saturation. The second uses explicit half mask multiplication, half inverse-alpha and a single fused half rounding with exact integer dyadic arithmetic; attachment 1 is passed through byte-for-byte. Outside coverage both attachments pass through. The second successor does not derive the mask, vertex interpolation, raster coverage or native fwidth: those are separate prerequisites. Signed-zero and overflow behavior outside the retained domain are not native-qualified.

The independent original Oracle verifier validates 12 cases, 24 native resource joins, 13,744 exact first-successor affected pixels and 1,179,648 exact original/predictor attachment pixels for the second successor on its finite domain. The LP26 replay separately checks the first arithmetic against every affected native pixel and untouched pixels in all 12 cases. Rust/JS parity exercises both explicit operators. The second successor's portable arithmetic is not a replay of the complete native raster program. The active-display Q-stage remains open; no screenshot or inferred EDR metadata is accepted as proof.

Run `node scripts/compositor-parity.mjs` and `python3 native/verify_compositor.py --oracle /path/to/pinned/oracle`.
