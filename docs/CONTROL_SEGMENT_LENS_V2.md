# UIKit segmented lens V2: native scalar spring flow

The V1 owned Catalyst glass-style provider substitution is retained. The
native UIViewSpringAnimationBehavior and UIViewSpringAnimationBehaviorSettings
return 402 captured parameter records in the interruption probe. The observed
resolved tuples are damping/response 0.85/0.2, 0.85/0.4 and 1/0.25; the remaining
returned doubles and two flags are zero/false for these transitions. Native
lift progress exposes model, presentation and velocity. The separate owned
UIViewFloatAnimatableProperty exercises the same native behavior objects.

For omega=2*pi/response, alpha=zeta*omega, beta=omega*sqrt(1-zeta*zeta),
the underdamped state follows the exact closed-form damped oscillator.
Critical damping uses the repeated-root solution. Retargeting carries the
native presentation position and velocity without a jump. All four observed
before/after pairs match exactly, including two nonzero-velocity reversals.

71 coherent unique scalar states validate the analytic flow, conditioned on
internal phase derived from the native state-vector direction (underdamped)
or velocity+displacement relation (critical). The remaining amplitude/state
component is independently checked. Maximum native residuals are
3.553e-14 position and 1.045e-12 velocity. One getter observation is torn:
its position equals the preceding sample and velocity equals the following
sample. It is preserved explicitly as a rejected witness. Duplicate samples
and one terminal snap are also counted, not treated as additional flow tests.
No pixel fitting, wall-clock fitting or approximate CSS easing is involved.

This establishes the scalar flow, not exact C2 display-clock scheduling,
velocity projection for other configurations, terminal snap, or the entire
segment presentation and optical rendering route. The public additive function
requires an explicit elapsed time and one of the captured parameter pairs.

Evidence: evidence/qualification/control-segment-lens-v2/spring.json and spring.tsv.
Original native probe and complete records are in the durable V1 checkpoint.
