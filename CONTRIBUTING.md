# Contributing to ThumbLab

Thank you for helping improve ThumbLab!

## Quick Start

```bash
npm install
npm run dev        # Run the offline web studio locally
npm run typecheck  # Strict TypeScript check across web + CLI
npm run build      # Build CLI (dist/) + Offline PWA (docs/)
npm test           # Run Vitest unit & integration suite
```

## Guidelines

1. **Keep it 100% Local-First**: Never introduce cloud uploads, tracking beacons, or paid API keys.
2. **Deterministic Math**: New computer-vision checks in `src/engine/` must operate on pure `RgbaImage` buffers so Web, CLI, and MCP stay identical and 100% unit-testable.
3. **Bilingual Copy**: Add both English (`en`) and Simplified Chinese (`zh`) strings in `src/i18n.ts` and platform labels in `src/engine/platforms.ts`.
4. **Tests Required**: Every new platform safe-zone spec, audit metric, or CLI/MCP flag should include Vitest coverage under `tests/`.
