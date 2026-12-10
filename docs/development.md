# Development environment

## Baseline
- Node 22.x, minimum 22.13.0; use the latest maintained patch in the major.
- npm lockfile v3: install via npm ci, do not manually edit resolved dependencies.
- React 19, React Three Fiber 9, Drei 10, Three r184, Zustand 5, Tailwind 4, TypeScript 6, Vite 8.
- GitHub Actions runs clean-install, lint and build/typecheck on Linux.
- Tauri CLI and upstream-compatible tooling are retained in the dependency baseline; native Rust/Tauri projects are intentionally not initialized.

## Product constraints
- Personal use only; no monetization, distribution pipeline, cloud services, login or database.
- Primary target: 2018 Intel MacBook Air, macOS Sonoma 14. Actual RAM and GPU performance have not yet been measured.
- Browser-based localhost application is the default. Native packaging is optional only if the owner later needs it.
- Use locally stored assets and project data; no network dependency at runtime. Asset licenses still need review.
- Prioritize lighting placement, shadow direction, light ratios, camera framing and practical studio workflow over photorealistic output.

## Hardware
Recommended for Phase 0: 8 GB RAM or more, a WebGL 2-capable browser, and roughly 3 GB free space as planning allowance for dependencies and build outputs. For older Intel integrated GPUs use low viewport resolution and minimal geometry. These are planning estimates, not measured requirements. The smoke scene uses DPR 1, on-demand rendering and 512-pixel shadow maps. Real-time path tracing and photometric calibration are outside Phase 0.

## Source provenance
Dependency baseline: https://github.com/oukeming64-tech/direct-light/blob/main/package.json (blob 0b918abcdfa4785a888aa889e7c87622f6aa9307) and package-lock.json (blob 1b15a7e99bedd5b561283c67f105036b7081a5a1). The root package identity and Node engine constraints were changed for Ringo, while dependency ranges and resolved dependency entries were retained. The upstream MIT notice is retained separately. No upstream application source or models were copied. Confirm asset licenses before later source imports.

## Next milestones
1. Verify CI and manual WebGL compatibility on Intel macOS.
2. Review upstream Direct Light source and asset licenses, then import approved modules with provenance.
3. Define scene schema and physically meaningful light/camera parameters; add tests.
4. Implement local scene save/load, lightweight models, and lighting diagram export. Measure frame time and memory on the target Mac before increasing scene complexity.
5. Keep native packaging and path tracing out of the core roadmap; reconsider only if explicitly needed and hardware testing supports them.

No local install or build was performed during initialization because npm registry access was unavailable in the execution environment. CI and a local browser smoke test are required before claiming the environment works end to end.
