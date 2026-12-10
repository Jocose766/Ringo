# Ringo

A virtual photography studio and lighting simulator. Phase 1 is an interactive, lightweight studio prototype inspired by photographic lighting previsualization workflows. It is not calibrated photometry or a full Direct Light source import.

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

Open the local URL printed by Vite. Choose a lighting preset, add/select lights, edit position, intensity, CCT and modifier, switch between orbit/camera/top views, and save or reopen a local JSON project. A procedural mannequin avoids external assets. See [prototype notes](docs/prototype.md) for limitations and manual tests.

```bash
npm run typecheck
npm run lint
npm run build
npm run preview
```

CI checks a clean install, type checking, lint and production build. Browser/GPU performance must be validated separately.

See [development environment](docs/development.md) for the dependency baseline and roadmap. The dependency manifest and lockfile are adapted from Direct Light; upstream MIT notice is in [third-party notices](THIRD_PARTY_NOTICES.md). No upstream application code or model assets are included.
