# Development environment

## Baseline
- Node 22.x, minimum 22.13.0; use the latest maintained patch in the major.
- npm lockfile v3: install via npm ci, do not manually edit resolved dependencies.
- React 19, React Three Fiber 9, Drei 10, Three r184, Zustand 5, Tailwind 4, TypeScript 6, Vite 8.
- GitHub Actions runs clean-install, lint and build/typecheck on Linux.
- The Tauri CLI is installed. This prototype runs in a browser.

## Hardware
Recommended for Phase 0: 8 GB RAM or more, a WebGL 2-capable browser, and roughly 3 GB free space as planning allowance for dependencies and build outputs. For older Intel integrated GPUs use low viewport resolution and minimal geometry. These are planning estimates, not measured requirements. The smoke scene uses DPR 1, on-demand rendering and 512-pixel shadow maps. Real-time path tracing and photometric calibration are outside Phase 0.

## Next milestones
1. Verify CI and manual WebGL compatibility on Intel macOS.
2. Check asset licenses and record required attribution in [third-party notices](../THIRD_PARTY_NOTICES.md).
3. Define scene schema and physically meaningful light/camera parameters; add tests.
4. Implement local scene save/load, lightweight models, and lighting diagram export. Measure frame time and memory on the target Mac before increasing scene complexity.
5. Keep native packaging and path tracing out of the core roadmap; reconsider only if explicitly needed and hardware testing supports them.

No local install or build was performed during initialization because npm registry access was unavailable in the execution environment. CI and a local browser smoke test are required before claiming the environment works end to end.
