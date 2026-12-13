# UIKit segment track mesh V29

Three independent active/subdued native runs admit the existing split-shifted grid and mesh producer with 48-point height, 24-point radius, area scale 1, threshold 24 × 1.528665, vertical shift +8, and a shifted outset of 48 active / zero subdued. UV origin is the capture atlas origin plus the copy-base source offset, at quarter-rate scale. The actual scissor is still explicit. All 2,160 float32 vertex lanes and 288 UInt16 indices match exactly, including the degenerate central row and expanded nonindexed first/last draws. Mode 0 is a rectangular distance/normal field, not a capsule field; negative mode suppresses the face and still evaluates shadow with mode 4.

An independent native draw gate retained all three SDF draws but skipped the two key/fill highlight passes and the in-place copy pass. Its upstream root and both mip levels matched the ungated run byte-for-byte. The isolated target is retained for subsequent numerical qualification; it is not yet reproduced by the portable implementation. The in-place copy changes 86,547 half words relative to the highlight-only gate and cannot simply be omitted.

No claim of track optical-frame closure, live mounting or deployment.
