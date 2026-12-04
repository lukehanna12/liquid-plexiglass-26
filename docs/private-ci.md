# Private CI on Apple silicon

The default quality workflow uses the repository-scoped runner label `dfci-lp26-arm64` on the owner's Mac. Only owner-triggered events on main or owner-triggered same-repository pull requests targeting main are eligible. There is no automatic GitHub-hosted fallback. Linux qualification remains separately available as an explicitly opted-in manual workflow; do not enable it without available hosted minutes.

The Mac jobs preserve the original quality commands, four control shards and exact-source private distribution verification. Linux-specific execution is not implied by passing on macOS. All jobs use a dedicated non-admin account, a disposable toolchain and workspace, headless browser tests, and a between-job cleanup witness. The host service starts a single job at a time and removes the generated contents of the dedicated home before accepting another job. Retained runner program, registration/configuration, and minimal host status are not job artifacts. macOS-managed logs and OS caches are not guaranteed absent.

The Mac must be awake, connected to the internet, and have sufficient disk space and AC power when the listener starts. No changes to sleep or privacy settings are required. A failed job is not a qualified release. Verify the exact main SHA, all quality jobs, the private-release-qualification artifact, and final cleanup before claiming success.

The library is private; the quality workflow creates a private distribution artifact rather than deploying a public website.
