# Codex instructions for Ringo

## Product goal
Build a personal-use, offline-first photography lighting previsualization tool for one primary machine: a 2018 Intel MacBook Air running macOS Sonoma 14. This is not a commercial product. Do not add accounts, telemetry, cloud sync, subscriptions, payments, app-store publishing, backend services, or cross-platform packaging unless the owner explicitly asks.

## Hardware-first engineering
- Treat Intel integrated graphics, thermal limits, and likely 8 GB RAM as constraints; actual RAM/GPU must be confirmed by the owner.
- Prefer a single WebGL 2 canvas, DPR 1, on-demand rendering, low-poly local assets, limited shadow casters, and progressive optional quality.
- Keep the scene usable with shadows disabled and reduce quality gracefully on weak hardware.
- Do not add path tracing, WebGPU-only features, CUDA, heavy physics, or large model assets without measured need and explicit approval.
- Never claim FPS or compatibility without a test on the target Mac. Cloud CI is not a substitute for target-device testing.

## Stack and commands
- Node.js 22.x, minimum 22.13.0; npm lockfile v3.
- React 19, TypeScript 6, Vite 8, Three.js r184, React Three Fiber 9, Drei 10, Zustand 5, Tailwind 4.
- Install: `npm ci`
- Development: `npm run dev`
- Typecheck and production build: `npm run build`
- Lint: `npm run lint`
- Keep package.json and package-lock.json synchronized. Prefer npm commands over hand-editing the lockfile.

## Product principles
- The main workflow is photographic: set up a subject and background, place key/fill/rim lights, select modifiers, inspect camera framing, compare lighting, and save a local setup.
- Keep the UI in Simplified Chinese by default, desktop-first, with clear numeric units.
- Separate preview approximations from calibrated photometry. Never label arbitrary intensity as Ws, lux, or exposure unless a real conversion/model exists.
- Store projects locally and provide robust, versioned JSON import/export. Validate imported data and do not silently destroy the current scene on import failure.
- Make all core controls usable without an internet connection after dependencies and assets are installed.
- Prefer small modular changes and keep state/domain calculations outside large UI components.

## Reference projects
Use set.a.light 3D as a workflow reference and Direct Light as a lightweight implementation/interaction reference. Catchlight and SimStudio are references for later metering and physical light/camera calculations. Do not copy third-party source or assets without checking their specific licenses and retaining required notices. Ringo's current implementation is independently authored.

## Current state
See docs/prototype.md. The current prototype includes a procedural mannequin, up to six spotlights, approximate modifier presets, CCT tint, three starting layouts, orbit/camera/top views, camera focal length and position controls, and validated JSON import/export. It is an early prototype, not yet a photometrically accurate simulator.

## Next task
1. Run `npm ci`, `npm run lint`, and `npm run build`; fix all errors and report exact results.
2. Add automated unit tests for camera FOV, Kelvin conversion, polar coordinates, and project import validation if test tooling can be added without unnecessary weight.
3. Improve camera framing and scene interaction; allow selecting a light in the viewport and provide stable controls.
4. Implement light gizmo dragging in 3D with a simple, predictable interaction model.
5. Improve modifier/beam approximation and visually distinguish hard vs soft light while keeping performance defaults conservative.
6. Add local save/load usability and a printable/exportable top-view lighting diagram.
7. Document known limitations and add manual acceptance steps.

Do not try to do all roadmap items in one change. First validate the current code, then make one focused, tested improvement and summarize changed files, commands, results, and any remaining manual target-Mac checks.
