// Core type definitions for CodeFlow

// === Flow Graph Types ===

export type FlowNodeType =
    | 'start'
    | 'end'
    | 'process'      // Regular statements
    | 'decision'     // if/else, switch
    | 'loop'         // for, while, do-while
    | 'function'     // Function declarations
    | 'call'         // Function calls
    | 'return'       // Return statements
    | 'input'        // User input / parameters
    | 'output';      // console.log, return values

export interface FlowNode {
    id: string;
    type: FlowNodeType;
    label: string;
    code: string;
    lineNumber: number;
    endLineNumber?: number;
    children?: string[];  // For nested structures
    x?: number;
    y?: number;
    width?: number;
    height?: number;
}

export type FlowEdgeType = 'normal' | 'true' | 'false' | 'loop-back' | 'call' | 'recursive' | 'return';

export interface FlowEdge {
    id: string;
    source: string;
    target: string;
    label?: string;       // 'true', 'false', 'loop', etc.
    type?: FlowEdgeType;
    points?: Array<{ x: number; y: number }>;
}

export interface FlowGraph {
    nodes: FlowNode[];
    edges: FlowEdge[];
    entryNodeId: string;
    exitNodeId: string;
}

// === Execution Types ===

export interface VariableValue {
    name: string;
    value: unknown;
    type: string;
    changed?: boolean;   // Did this variable change in current step?
    previousValue?: unknown;
}

export interface CallFrame {
    id: string;
    functionName: string;
    lineNumber: number;
    variables: Map<string, VariableValue>;
}

export interface ExecutionStep {
    stepIndex: number;
    nodeId: string;
    lineNumber: number;
    code: string;
    variables: VariableValue[];
    callStack: CallFrame[];
    output?: string;           // console.log output
    outputCount?: number;      // Total outputs emitted up through this step
    error?: string;            // Runtime error
    isBreakpoint?: boolean;
    memory?: MemorySnapshot;
}

export interface MemorySnapshot {
    heap: Array<{
        address: number;
        size: number;
        value: any;
        type: string;
        isAllocated: boolean;
        line?: number;
    }>;
    stack: Array<{
        name: string;
        value: any;
        address: number;
        type: string;
    }>;
}

export interface ExecutionTrace {
    steps: ExecutionStep[];
    totalSteps: number;
    hasError: boolean;
    errorMessage?: string;
    output: string[];          // All console outputs
}

// === Playback Types ===

export type PlaybackState = 'idle' | 'playing' | 'paused' | 'finished';

// === Store Types ===

export type FlowViewMode = 'all' | 'control' | 'calls' | 'mutations';

export interface CodeFlowState {
    // Editor
    code: string;
    language: 'javascript' | 'python' | 'c' | 'java';
    breakpoints: Set<number>;
    flowViewMode: FlowViewMode;

    // Parsing
    flowGraph: FlowGraph | null;
    parseError: string | null;

    // Execution
    trace: ExecutionTrace | null;
    currentStepIndex: number;
    playbackState: PlaybackState;
    speed: number;
    runCount: number;
    runOutput: string[] | null;
    runError: string | null;

    // Actions
    setCode: (code: string) => void;
    setLanguage: (lang: 'javascript' | 'python' | 'c' | 'java') => void;
    toggleBreakpoint: (line: number) => void;
    setFlowViewMode: (mode: FlowViewMode) => void;

    visualize: () => void;
    execute: () => void;

    play: () => void;
    pause: () => void;
    stepForward: () => void;
    autoAdvanceStep: () => void;
    stepBackward: () => void;
    jumpToStep: (index: number) => void;
    reset: () => void;
    setSpeed: (speed: number) => void;
    loadSessionState: (code: string, language: 'javascript' | 'python' | 'c' | 'java', breakpoints: number[]) => void;
}
