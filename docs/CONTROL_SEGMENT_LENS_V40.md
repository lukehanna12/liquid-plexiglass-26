# Held-state highlight mesh and key/fill composition

The held rim now generates the 28-point-radius native split highlight mesh,
the held key/fill parameters and the native half matrix. Apple GPU geometry
is evaluated independently, including the derivative helper lanes. The
held shader's normalized depth uses a half multiply-add for the dot
product; separately rounded products left twelve output words different.
All 498,720 words in the two native highlight-gated replay attachments
now match, including all pixels outside the highlight.

The V35 resting renderer also passes its existing full attachment
regression. The consumed binding fields and position/field geometry match
the native highlight inputs. The native sampled destination UV is implicit
in this in-place route. This is finite render qualification, not automatic
mounted state resolution.
