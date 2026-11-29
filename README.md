<div align="center">

# CodeFlow 🌊

**See your code come to life.**  
*A real-time code execution visualizer that transforms source code into dynamic, interactive flowcharts.*

[![CI](https://github.com/Shabari-K-S/codeflow/actions/workflows/ci.yml/badge.svg)](https://github.com/Shabari-K-S/codeflow/actions/workflows/ci.yml)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-7.0-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)

[**Visit the App**](https://codeflow-app.vercel.app) • [**Report an Issue**](https://github.com/Shabari-K-S/codeflow/issues) • [**Contributing**](CONTRIBUTING.md)

</div>

---

## 📖 Overview

**CodeFlow** bridges the gap between reading code and understanding how it executes. By parsing source code into an AST, CodeFlow generates interactive SVG flowcharts and steps through execution state line by line.

## ✨ Key Features

### 🔍 Execution Visualization
- **Line-by-Line Tracing**: Watch the active instruction highlight both in the Monaco editor and on the flowchart.
- **Breakpoints & Playback**: Click line numbers or the gutter margin to toggle breakpoints; play, pause, or step with keyboard shortcuts (`Space`, `←`, `→`).
- **Variable & Call Stack Inspector**: Inspect variables, arrays, call stack frames, and step-accurate console output.
- **Execution Scrubber**: Jump to any step or expand the step timeline drawer.

### 🎨 Dynamic Flowcharts
- **Auto-Layout**: Converts functions and statements into scoped interactive diagrams via Dagre and D3 zoom/pan.
- **View Modes**: Switch between `All`, `Control`, `Calls`, and `Mutations` views.
- **Export**: Download the full flowchart as high-resolution PNG or vector SVG.

### 🛠️ Supported Languages
- 🟨 **JavaScript**: Custom AST interpreter powered by `@babel/parser`.
- 🐍 **Python**: Client-side parsing via `filbert` with list, dict, set, tuple, and string method support.
- 🔵 **C**: Custom C parser and virtual stack/heap memory simulator (`malloc`, `calloc`, `free`, pointers, structs).
- ☕ **Java**: Supported via `java-parser` with classes, methods, and object state simulation.

---

## 🚀 Getting Started

### Prerequisites
- Node.js 20+ and npm

### Local Development

```bash
git clone https://github.com/Shabari-K-S/codeflow.git
cd codeflow
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite dev server on port 3000 |
| `npm run build` | Type-check and build production bundle |
| `npm run typecheck` | Run TypeScript compiler checks |
| `npm run lint` | Run ESLint across the codebase |
| `npm run test:run` | Run all Vitest unit and example tests |

---

## 🗂️ Project Structure

```text
src/
├── core/
│   ├── parser/        # JS, Python, C, and Java parsers -> Babel AST -> FlowGraph
│   ├── visualizer/    # Dagre component layout and orthogonal edge routing
│   └── interpreter/   # Step-by-step AST interpreter, C memory model, Java runtime
├── components/        # Editor, FlowChart, VariableInspector, Controls, Modals
├── pages/             # Landing page and navigation
├── stores/            # Zustand workspace and persisted session stores
├── utils/             # Formatting and step explanation helpers
└── data/              # Built-in algorithm examples
```

---

## 🤝 Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) and our [Code of Conduct](CODE_OF_CONDUCT.md) before opening a pull request, use [GitHub Issues](https://github.com/Shabari-K-S/codeflow/issues) to report bugs or suggest features, and check [SECURITY.md](SECURITY.md) for security disclosures.

<div align="center">
  <br />
  Made with 💙 by <b>Shabari K S</b>
</div>
