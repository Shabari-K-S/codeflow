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

    // === Editor Actions ===
    setCode: (code: string) => {
        set({ code, flowGraph: null, trace: null, currentStepIndex: -1, playbackState: 'idle' });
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
            flowGraph: null,
            trace: null,
            currentStepIndex: -1,
            playbackState: 'idle'
        });
    },

    loadSessionState: (code: string, language: 'javascript' | 'python' | 'c' | 'java', breakpoints: number[]) => {
        set({
            code,
            language,
            breakpoints: new Set(breakpoints),
            flowGraph: null,
            trace: null,
            currentStepIndex: -1,
            playbackState: 'idle'
        });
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
        const { code, language } = get();
        try {
            const ast = parseCode(code, language);
            const flowGraph = generateFlowGraph(ast, code, language);
            set({ flowGraph, parseError: null });
        } catch (error) {
            set({
                flowGraph: null,
                parseError: error instanceof Error ? error.message : 'Parse error'
            });
        }
    },

    execute: () => {
        const { code, language, breakpoints } = get();
        try {
            const trace = executeCode(code, language, Array.from(breakpoints));
            set({
                trace,
                currentStepIndex: -1,
                playbackState: 'idle'
            });
        } catch (error) {
            set({
                trace: {
                    steps: [],
                    totalSteps: 0,
                    hasError: true,
                    errorMessage: error instanceof Error ? error.message : 'Execution error',
                    output: []
                },
                currentStepIndex: -1,
                playbackState: 'idle'
            });
        }
    },

    // === Playback Actions ===
    play: () => {
        let { trace, currentStepIndex } = get();
        if (!trace) {
            get().execute();
            trace = get().trace;
        }
        if (currentStepIndex === -1) {
            currentStepIndex = 0;
            set({ currentStepIndex: 0 });
        }
        if (!trace || currentStepIndex >= trace.totalSteps - 1) {
            return;
        }
        set({ playbackState: 'playing' });
    },

    pause: () => {
        set({ playbackState: 'paused' });
    },

    stepForward: () => {
        let { trace, currentStepIndex, playbackState } = get();
        if (!trace) {
            get().execute();
            trace = get().trace;
        }
        if (!trace) return;

        if (currentStepIndex === -1) {
            set({ currentStepIndex: 0, playbackState: 'paused' });
            return;
        }

        if (currentStepIndex >= trace.totalSteps - 1) {
            set({ playbackState: 'finished' });
            return;
        }
        // Only set to paused if not currently playing (manual step)
        const newState = playbackState === 'playing' ? 'playing' : 'paused';
        set({ currentStepIndex: currentStepIndex + 1, playbackState: newState });
    },

    stepBackward: () => {
        const { currentStepIndex } = get();
        if (currentStepIndex <= 0) return;
        set({ currentStepIndex: currentStepIndex - 1, playbackState: 'paused' });
    },

    jumpToStep: (index: number) => {
        let { trace } = get();
        if (!trace) {
            get().execute();
            trace = get().trace;
        }
        if (!trace) return;
        const clampedIndex = Math.max(0, Math.min(index, trace.totalSteps - 1));
        set({ currentStepIndex: clampedIndex, playbackState: 'paused' });
    },

    reset: () => {
        set({
            currentStepIndex: -1,
            playbackState: 'idle'
        });
    },

    setSpeed: (speed: number) => {
        set({ speed: Math.max(0.25, Math.min(4, speed)) });
    }
}));
