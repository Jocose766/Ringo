# Ringo

A virtual photography studio and lighting simulator. This is the Phase 0 development foundation, not a finished lighting simulator or a full Direct Light source import.

## Product scope

Personal-use, local-first lighting simulator targeting the owner's 2018 Intel MacBook Air running macOS Sonoma 14. Prioritize responsive WebGL 2 previews, photography-oriented controls and local project files. No app-store release, monetization, accounts, cloud backend or cross-platform packaging requirement. Runtime should work offline after dependencies and local assets are installed.

## Development

Prerequisites: Git, Node.js 22.13+ (22.x), npm, and a WebGL 2-capable browser. On macOS, use the native x64 Node build on Intel Macs. No Rust, GPU compute SDK, or backend is required for this stage.

```bash
nvm install 22
nvm use
npm ci
npm run dev
```

Open the local URL printed by Vite. Rotate the smoke-test scene with the mouse and adjust the test light intensity. This is a functional check only, not calibrated photometry.

```bash
npm run typecheck
npm run lint
npm run build
npm run preview
```

CI checks a clean install, type checking, lint and production build. Browser/GPU performance must be validated separately.

See [development environment](docs/development.md) for the dependency baseline and roadmap. The dependency manifest and lockfile are adapted from Direct Light; upstream MIT notice is in [third-party notices](THIRD_PARTY_NOTICES.md). No upstream application code or model assets are included.
