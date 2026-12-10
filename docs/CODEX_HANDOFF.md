# Codex handoff — Ringo

Repository: https://github.com/Jocose766/Ringo  
Default branch: `main`  
Latest feature commit at handoff: `f12cb19` — `feat: implement lightweight photography studio prototype`

## Product direction
Personal-only, local/offline photography lighting simulator for a 2018 Intel MacBook Air running macOS Sonoma 14. The goal is a practical virtual portrait studio, not a commercial release. Avoid accounts, cloud services, backend, monetization, app-store packaging, and heavy renderers.

## Existing prototype
- Chinese dark desktop workspace.
- Procedural low-poly mannequin with two simple poses.
- Up to six selectable spotlights.
- Light azimuth, distance, height, intensity preview value, color temperature and modifier controls.
- Hard, softbox, stripbox and beauty-dish approximation presets.
- Three-point, Rembrandt-starting-position and butterfly-starting-position presets.
- Orbit, camera and top views; full-frame focal-length approximation.
- Local JSON save/open with version and range validation.
- WebGL DPR 1, demand rendering, optional shadows and only two shadow-casting lights.

## Important limitations
- Not physically calibrated: intensity is an arbitrary preview control, not Ws/lux.
- Softboxes and modifiers are still spotlights with approximate cone/penumbra settings, not true area emitters.
- No indirect bounce, accurate skin model, drag gizmos, exposure triangle, metering, A/B comparison or diagram export yet.
- The latest feature commit has not yet had a verified CI run. Run checks before extending.
- Actual target-Mac FPS and memory use are unknown; do not claim performance without owner testing.

## First action
Inspect the entire repository and run:
```bash
npm ci
npm run lint
npm run build
```
Fix any failures before feature work. Then work through the next tasks in AGENTS.md one focused change at a time.
