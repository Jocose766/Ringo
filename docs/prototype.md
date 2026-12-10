# Ringo Phase 1 — personal studio prototype

## Reference workflows
- set.a.light 3D: photography-oriented workspace, lens preview, light placement and scene parameters.
- [Direct Light](https://github.com/oukeming64-tech/direct-light): studio scene, limited lights, selectable objects, multi-view editing and local scene exchange. Its public README explicitly describes approximate rather than calibrated rendering.
- Catchlight and SimStudio: future references for metering and physical camera/light parameters.

This prototype is independently implemented using the existing dependency baseline. No third-party application source or model files have been imported.

## Features
Chinese dark workspace; procedural mannequin with two poses; six editable spotlights; four modifier presets (beam shape/penumbra/attenuation approximation); CCT tint; three starting light layouts; orbit, top and full-frame lens view; JSON save/open with schema checks. Light coordinates in metres; focal length in mm. Intensity is a preview value, not Ws or lux. The Rembrandt/butterfly presets are starting placements, not guarantees of exact facial patterns.

## Intel Mac budget
One WebGL canvas; on-demand rendering; DPR 1; low-poly procedural geometry; antialiasing off; optional shadows; first two enabled lights cast 512px shadow maps. No path tracing, cloud requests or external assets. Modifier geometry does not physically emit light; softboxes are currently approximate spotlights, not area sources. No calibrated exposure, indirect bounce, detailed face, drag transform, A/B, image export or undo yet. The 3:2 camera view uses a vertical FOV for 24mm sensor height. Actual frame rate and browser/GPU compatibility are unmeasured.

## Manual acceptance checklist
1. npm ci; npm run lint; npm run build; npm run dev.
2. Orbit, zoom, select a light in the viewport and via list.
3. Change azimuth, distance, height, intensity, CCT and modifier; toggle lights and shadows; verify visible changes.
4. Switch top/camera/orbit; adjust focal length and camera position.
5. Add six lights; verify seventh disabled; remove one; test all presets.
6. Save JSON and reopen; check values; invalid/oversized files show errors without replacing the scene.
7. Try on target Mac; measure FPS while dragging sliders/orbiting and GPU memory. Reduce light count or disable shadows if required.
