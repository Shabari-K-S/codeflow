# Contributing to CodeFlow

Thank you for your interest in contributing to **CodeFlow**! All contributors are expected to follow our [Code of Conduct](CODE_OF_CONDUCT.md).

## Ways to Contribute

- **Add Examples**: Contribute classic algorithms or educational snippets in [src/data/examples.ts](src/data/examples.ts).
- **Extend Language Support**: Improve syntax parsing or built-in runtime coverage in `src/core/parser/` and `src/core/interpreter/`.
- **Improve Visualizers**: Enhance flowchart node layout, edge routing, or data-structure inspection in `src/core/visualizer/` and `src/components/`.
- **Fix Bugs & Write Tests**: Reproduce issues with minimal failing test cases before implementing a fix.

## Development Setup

```bash
git clone https://github.com/Shabari-K-S/codeflow.git
cd codeflow
npm install
npm run dev
```

Before committing or opening a pull request, verify all CI checks pass locally:

```bash
npm run lint
npm run typecheck
npm run test:run
npm run build
```

## Architecture Overview

1. **Parsing & Flow Graph (`src/core/parser/`)**
   - `parser.ts` parses JavaScript (via `@babel/parser`) or delegates to `pythonParser.ts`, `cParser.ts`, and `javaParser.ts` to produce a Babel-compatible AST and `FlowGraph`.
2. **Layout & Routing (`src/core/visualizer/`)**
   - `layout.ts` groups nodes into function/main components, computes coordinates with `dagre`, and generates orthogonal SVG edge paths.
3. **Interpreter (`src/core/interpreter/`)**
   - `interpreter.ts` executes the AST step-by-step into an `ExecutionTrace` with variable snapshots, call stack frames, step-accurate `outputCount`, and optional `CMemory` snapshots (`cMemory.ts`, `cRuntime.ts`).
4. **State & UI (`src/stores/`, `src/components/`)**
   - `store.ts` manages editor code, language, breakpoints, `flowGraph`, `trace`, instant `runOutput`, and playback state.
   - `sessionStore.ts` persists saved sessions to `localStorage`.

## Branch & Pull Request Workflow

1. Fork the repository and create a branch from `main` (e.g. `feat/c-structs` or `fix/python-slice`).
2. Make focused changes and add or update Vitest tests in `src/core/**/*.test.ts` or `src/stores/*.test.ts`.
3. Ensure `npm run lint`, `npm run typecheck`, `npm run test:run`, and `npm run build` all pass cleanly.
4. Open a pull request against `main` using the PR template checklist.
