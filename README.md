# Ringo

A virtual photography studio for arranging lights, previewing a camera view and saving local projects. Light intensity is approximate.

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

See [development environment](docs/development.md) for the dependency baseline and roadmap. See [third-party notices](THIRD_PARTY_NOTICES.md) for dependency licenses.
