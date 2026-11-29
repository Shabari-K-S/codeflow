import type { ExecutionStep } from '../types';

export function areValuesEqual(
    a: unknown,
    b: unknown,
    seen = new WeakMap<object, WeakSet<object>>()
): boolean {
    if (Object.is(a, b)) return true;
    if (typeof a !== typeof b || a === null || b === null) return false;
    if (typeof a !== 'object' || typeof b !== 'object') return false;

    const objA = a as object;
    const objB = b as object;

    let tracked = seen.get(objA);
    if (tracked?.has(objB)) return true;
    if (!tracked) {
        tracked = new WeakSet<object>();
        seen.set(objA, tracked);
    }
    tracked.add(objB);

    if (Array.isArray(a) || Array.isArray(b)) {
        if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
        for (let i = 0; i < a.length; i++) {
            if (!areValuesEqual(a[i], b[i], seen)) return false;
        }
        return true;
    }

    const keysA = Object.keys(a as Record<string, unknown>);
    const keysB = Object.keys(b as Record<string, unknown>);
    if (keysA.length !== keysB.length) return false;

    for (const key of keysA) {
        if (!Object.prototype.hasOwnProperty.call(b, key)) return false;
        if (
            !areValuesEqual(
                (a as Record<string, unknown>)[key],
                (b as Record<string, unknown>)[key],
                seen
            )
        ) {
            return false;
        }
    }

    return true;
}

export function safeStringify(value: unknown, space?: number): string {
    if (value === undefined) return 'undefined';
    if (typeof value === 'function') return 'ƒ()';
    if (typeof value === 'number' && !Number.isFinite(value)) return String(value);

    const seen = new WeakSet<object>();
    try {
        const result = JSON.stringify(
            value,
            (_key, val) => {
                if (typeof val === 'function') return 'ƒ()';
                if (typeof val === 'number' && !Number.isFinite(val)) return String(val);
                if (typeof val === 'object' && val !== null) {
                    if (seen.has(val)) return '[Circular]';
                    seen.add(val);
                }
                return val;
            },
            space
        );
        return result ?? String(value);
    } catch {
        return String(value);
    }
}

export function formatValuePretty(
    value: unknown,
    depth = 0,
    seen = new WeakSet<object>()
): string {
    if (value === undefined) return 'undefined';
    if (value === null) return 'null';
    if (typeof value === 'string') return `"${value}"`;
    if (typeof value === 'function') return 'ƒ()';
    if (typeof value === 'boolean') return value ? 'true' : 'false';
    if (typeof value === 'number') {
        if (!Number.isFinite(value)) return String(value);
        return Number.isInteger(value) ? `${value}` : `${value.toFixed(2)}`;
    }

    if (typeof value === 'object') {
        if (seen.has(value)) return '[Circular]';
        if (depth > 3) return Array.isArray(value) ? '[...]' : '{...}';
        seen.add(value);

        try {
            if (Array.isArray(value)) {
                if (value.length === 0) return '[]';
                if (value.length <= 6) {
                    return `[${value.map(v => formatValuePretty(v, depth + 1, seen)).join(', ')}]`;
                }
                return `[${value.slice(0, 4).map(v => formatValuePretty(v, depth + 1, seen)).join(', ')}, ... (${value.length} items)]`;
            }

            const keys = Object.keys(value as object);
            if (keys.length === 0) return '{}';
            if (keys.length <= 3) {
                return `{ ${keys.map(k => `${k}: ${formatValuePretty((value as Record<string, unknown>)[k], depth + 1, seen)}`).join(', ')} }`;
            }
            return `{ ${keys.slice(0, 2).map(k => `${k}: ${formatValuePretty((value as Record<string, unknown>)[k], depth + 1, seen)}`).join(', ')}, ... }`;
        } finally {
            seen.delete(value);
        }
    }

    return String(value);
}

export function generateStepExplanation(step: ExecutionStep, prevStep?: ExecutionStep): {
    title: string;
    description: string;
    type: 'condition' | 'assignment' | 'call' | 'return' | 'output' | 'loop' | 'general';
} {
    const code = step.code.trim();

    if (step.output) {
        return {
            title: 'Console Output',
            description: `Output printed: "${step.output}"`,
            type: 'output'
        };
    }

    if (step.error) {
        return {
            title: 'Runtime Error',
            description: step.error,
            type: 'general'
        };
    }

    // Check for changed variables using deep equality to avoid false positives on cloned arrays/objects
    const prevVarMap = new Map(prevStep?.variables.map(v => [v.name, v.value]) || []);
    const changedVars = step.variables.filter(
        v => v.name !== 'console' && (!prevVarMap.has(v.name) || !areValuesEqual(prevVarMap.get(v.name), v.value))
    );

    if (changedVars.length > 0) {
        const primary = changedVars[0];
        const oldVal = prevVarMap.get(primary.name);
        const oldValStr = oldVal !== undefined ? ` (was ${formatValuePretty(oldVal)})` : '';
        return {
            title: `Variable Update: ${primary.name}`,
            description: `Assigned ${primary.name} = ${formatValuePretty(primary.value)}${oldValStr}`,
            type: 'assignment'
        };
    }

    if (/^(if\b|elif\b|else if\b)/.test(code)) {
        return {
            title: 'Branch Condition',
            description: `Evaluating conditional test: ${code}`,
            type: 'condition'
        };
    }

    if (/^(for\b|while\b|do\b)/.test(code)) {
        return {
            title: 'Loop Evaluation',
            description: `Executing loop iteration: ${code}`,
            type: 'loop'
        };
    }

    if (/^return\b/.test(code)) {
        return {
            title: 'Return Statement',
            description: `Returning from function: ${code}`,
            type: 'return'
        };
    }

    if (step.callStack.length > (prevStep?.callStack.length || 0)) {
        const activeFrame = step.callStack[step.callStack.length - 1];
        return {
            title: `Call: ${activeFrame.functionName}()`,
            description: `Entering function ${activeFrame.functionName} at line ${step.lineNumber}`,
            type: 'call'
        };
    }

    return {
        title: `Line ${step.lineNumber}`,
        description: code ? `Executing: ${code}` : `Executing line ${step.lineNumber}`,
        type: 'general'
    };
}
