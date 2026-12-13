# Joined held capture, optical material and rim

The joined evaluator accepts a resolved root, optional offscreen content
attachment and explicit native state/geometry. It generates the background
or foreground source capture, material mesh, field, optical draws and, for
foreground, the final native key/fill rim. Both held highlight material
families are represented explicitly. No captured intermediate is used as
an input. Source padding is guarded by the generated defined rectangle.

All 28 source captures are exact; 27 of the 28 complete stage attachments
are exact, including the cold and warm background stages and the ordinary,
RTL, wide and multiple middle widths. The half-point middle-141 warm
foreground has seven differing output words (each one half-word step).
The native isolated material replay for that case is exact; the remaining
difference is in the highlight. This case is explicitly unqualified and
retained in the manifest and diagnostic. The ordinary qualification
command tests the 27 admitted cases; --strict-all includes the unqualified
case and must remain failing until its discrepancy is resolved.

The evaluator still takes native resolved state, allocation and the
upstream content attachment. A joined whole-frame lifted renderer and
continuous-resolution mounted control are not yet qualified. No release
or production deployment is implied.
