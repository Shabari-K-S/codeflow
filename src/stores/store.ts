import { create } from 'zustand';
import type {
    CodeFlowState,
    PlaybackState
} from '../types';
import { parseCode, generateFlowGraph } from '../core/parser/parser';
import { executeCode } from '../core/interpreter/interpreter';

const DEFAULT_CODE = `// Welcome to CodeFlow! 🌊
// Paste your code here and click "Visualize"

function fibonacci(n) {
  if (n <= 1) {
    return n;
  }
  return fibonacci(n - 1) + fibonacci(n - 2);
}

let result = fibonacci(5);
console.log("Result:", result);
`;

const DEFAULT_PYTHON_CODE = `# Welcome to CodeFlow! 🌊
# Paste your code here and click "Visualize"

def fibonacci(n):
    if n <= 1:
        return n
    return fibonacci(n - 1) + fibonacci(n - 2)

result = fibonacci(5)
print("Result:", result)
`;

const DEFAULT_C_CODE = `// Welcome to CodeFlow! 🌊
// Paste your C code here and click "Visualize"

#include <stdio.h>

int fibonacci(int n) {
    if (n <= 1) {
        return n;
    }
    return fibonacci(n - 1) + fibonacci(n - 2);
}

int main() {
    int result = fibonacci(5);
    printf("Result: %d\\n", result);
    return 0;
}
`;

const DEFAULT_JAVA_CODE = `// Welcome to CodeFlow! 🌊
// Paste your Java code here and click "Visualize"

public class Main {
    public static int fibonacci(int n) {
        if (n <= 1) {
            return n;
        }
        return fibonacci(n - 1) + fibonacci(n - 2);
    }

    public static void main(String[] args) {
        int result = fibonacci(5);
        System.out.println("Result: " + result);
    }
}
`;

export const useStore = create<CodeFlowState>((set, get) => ({
    // === State ===
    code: DEFAULT_CODE,
    language: 'javascript',
    breakpoints: new Set<number>(),
    flowViewMode: 'all',

    flowGraph: null,
    parseError: null,

    trace: null,
    currentStepIndex: -1,
    playbackState: 'idle' as PlaybackState,
    speed: 1,
    runCount: 0,
    runOutput: null,
    runError: null,

    // === Editor Actions ===
    setCode: (code: string) => {
        set({
            code,
            flowGraph: null,
            parseError: null,
            trace: null,
            currentStepIndex: -1,
            playbackState: 'idle',
            runOutput: null,
            runError: null,
        });
    },

    setLanguage: (language: 'javascript' | 'python' | 'c' | 'java') => {
        const currentCode = get().code;
        const isDefaultJS = currentCode === DEFAULT_CODE;
        const isDefaultPy = currentCode === DEFAULT_PYTHON_CODE;
        const isDefaultC = currentCode === DEFAULT_C_CODE;
        const isDefaultJava = currentCode === DEFAULT_JAVA_CODE;
        const isDefault = isDefaultJS || isDefaultPy || isDefaultC || isDefaultJava || currentCode === '';

        let newCode = currentCode;
        if (isDefault) {
            if (language === 'python') {
                newCode = DEFAULT_PYTHON_CODE;
            } else if (language === 'c') {
                newCode = DEFAULT_C_CODE;
            } else if (language === 'java') {
                newCode = DEFAULT_JAVA_CODE;
            } else {
                newCode = DEFAULT_CODE;
            }
        }

        set({
            language,
            code: newCode,
            breakpoints: new Set<number>(),
            flowGraph: null,
            parseError: null,
            trace: null,
            currentStepIndex: -1,
            playbackState: 'idle',
            runOutput: null,
            runError: null,
        });
    },

    loadSessionState: (code: string, language: 'javascript' | 'python' | 'c' | 'java', breakpoints: number[]) => {
        set({
            code,
            language,
            breakpoints: new Set(breakpoints),
            flowGraph: null,
            parseError: null,
            trace: null,
            currentStepIndex: -1,
            playbackState: 'idle',
            runOutput: null,
            runError: null,
        });
        get().visualize();
    },

    toggleBreakpoint: (line: number) => {
        const breakpoints = new Set(get().breakpoints);
        if (breakpoints.has(line)) {
            breakpoints.delete(line);
        } else {
            breakpoints.add(line);
        }
        set({ breakpoints });
    },

    setFlowViewMode: (mode) => {
        set({ flowViewMode: mode });
    },

    // === Core Actions ===
    visualize: () => {
        const { code, language, breakpoints } = get();
        try {
            const ast = parseCode(code, language);
            const flowGraph = generateFlowGraph(ast, code, language);
            const trace = executeCode(code, language, Array.from(breakpoints));
            set({
                flowGraph,
                parseError: null,
                trace,
                currentStepIndex: trace.steps.length > 0 ? 0 : -1,
                playbackState: 'idle',
                runOutput: null,
                runError: null,
            });
        } catch (error) {
            set({
                flowGraph: null,
                parseError: error instanceof Error ? error.message : 'Parse error',
                trace: null,
                currentStepIndex: -1,
                playbackState: 'idle',
                runOutput: null,
                runError: null,
            });
        }
    },

    execute: () => {
        const { code, language, runCount } = get();
        const result = executeCode(code, language);
        set({
            runOutput: result.output,
            runError: result.hasError ? (result.errorMessage || 'Execution error') : null,
            runCount: runCount + 1,
        });
    },

    // === Playback Actions ===
    play: () => {
        if (!get().flowGraph || !get().trace) {
            get().visualize();
        }
        const { trace, currentStepIndex } = get();
        if (!trace || trace.totalSteps === 0) return;

        const startIndex = (currentStepIndex < 0 || currentStepIndex >= trace.totalSteps - 1)
            ? 0
            : currentStepIndex;

        if (trace.totalSteps === 1) {
            set({ currentStepIndex: 0, playbackState: 'finished', runOutput: null, runError: null });
            return;
        }
        set({ currentStepIndex: startIndex, playbackState: 'playing', runOutput: null, runError: null });
    },

    pause: () => {
        set({ playbackState: 'paused' });
    },

    autoAdvanceStep: () => {
        const { trace, currentStepIndex, playbackState, breakpoints } = get();
        if (playbackState !== 'playing' || !trace || trace.totalSteps === 0) return;

        if (currentStepIndex >= trace.totalSteps - 1) {
            set({ playbackState: 'finished' });
            return;
        }

        const currentLine = trace.steps[currentStepIndex]?.lineNumber ?? -1;
        const nextIndex = currentStepIndex + 1;
        const nextLine = trace.steps[nextIndex]?.lineNumber ?? -1;
        const isAtEnd = nextIndex >= trace.totalSteps - 1;

        if (nextLine > 0 && breakpoints.has(nextLine) && nextLine !== currentLine) {
            set({ currentStepIndex: nextIndex, playbackState: 'paused' });
            return;
        }

        set({
            currentStepIndex: nextIndex,
            playbackState: isAtEnd ? 'finished' : 'playing',
        });
    },

    stepForward: () => {
        if (!get().flowGraph || !get().trace) {
            get().visualize();
        }
        const { trace, currentStepIndex } = get();
        if (!trace || trace.totalSteps === 0) return;

        if (currentStepIndex < 0) {
            set({
                currentStepIndex: 0,
                playbackState: trace.totalSteps === 1 ? 'finished' : 'paused',
                runOutput: null,
                runError: null,
            });
            return;
        }

        if (currentStepIndex >= trace.totalSteps - 1) {
            set({ playbackState: 'finished', runOutput: null, runError: null });
            return;
        }

        const nextIndex = currentStepIndex + 1;
        set({
            currentStepIndex: nextIndex,
            playbackState: nextIndex >= trace.totalSteps - 1 ? 'finished' : 'paused',
            runOutput: null,
            runError: null,
        });
    },

    stepBackward: () => {
        const { currentStepIndex } = get();
        if (currentStepIndex <= 0) return;
        set({ currentStepIndex: currentStepIndex - 1, playbackState: 'paused', runOutput: null, runError: null });
    },

    jumpToStep: (index: number) => {
        if (!get().flowGraph || !get().trace) {
            get().visualize();
        }
        const { trace } = get();
        if (!trace || trace.totalSteps === 0) return;
        const clampedIndex = Math.max(0, Math.min(index, trace.totalSteps - 1));
        set({
            currentStepIndex: clampedIndex,
            playbackState: clampedIndex >= trace.totalSteps - 1 ? 'finished' : 'paused',
            runOutput: null,
            runError: null,
        });
    },

    reset: () => {
        const { trace } = get();
        set({
            currentStepIndex: trace && trace.totalSteps > 0 ? 0 : -1,
            playbackState: 'idle',
            runOutput: null,
            runError: null,
        });
    },

    setSpeed: (speed: number) => {
        set({ speed: Math.max(0.25, Math.min(4, speed)) });
    }
}));
