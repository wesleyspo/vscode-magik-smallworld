# Publishing

The extension is free to publish on the Visual Studio Marketplace and Open VSX.

## Prerequisites

1. Node.js 18 or later.
2. A Marketplace publisher id. This repository uses `wesleyspo`. Create or reuse a publisher at [marketplace.visualstudio.com](https://marketplace.visualstudio.com/manage).
3. A Personal Access Token with **Marketplace (Manage)** scope.

## Package a VSIX

```bash
npm ci
npm run compile
npm run lint
npm test
npm run package
```

This writes `vscode-magik-smallworld-1.3.0.vsix`.

Install locally:

```bash
code --install-extension vscode-magik-smallworld-1.3.0.vsix
```

## Publish to the VS Code Marketplace

```bash
npx vsce login wesleyspo
npx vsce publish
```

Or publish an already built package:

```bash
npx vsce publish --packagePath vscode-magik-smallworld-1.3.0.vsix
```

`package.json` already sets `publisher`, `icon`, `repository`, `license`, categories, and `vscode:prepublish`.

## Publish to Open VSX

```bash
npx ovsx publish vscode-magik-smallworld-1.3.0.vsix -p <open-vsx-token>
```

Create a token at [open-vsx.org](https://open-vsx.org).

## Versioning

1. Update `version` in `package.json`.
2. Add a section to `CHANGELOG.md`.
3. Tag the release and attach the VSIX.

CI (`.github/workflows/ci.yml`) compiles, lints, tests, and packages the VSIX on every push and pull request.

Tagged releases (`v*`) run `.github/workflows/release.yml`, attach the `.vsix` to the GitHub Release, and publish to the Marketplace when the `VSCE_PAT` secret is configured.

The Marketplace icon is the PNG at `assets/icon.png`. SVG files are not used as the extension icon.
