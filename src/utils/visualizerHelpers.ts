import type { ExecutionStep } from '../types';

export function formatValuePretty(value: unknown): string {
    if (value === undefined) return 'undefined';
    if (value === null) return 'null';
    if (typeof value === 'string') return `"${value}"`;
    if (typeof value === 'function') return 'ƒ()';
    if (typeof value === 'boolean') return value ? 'true' : 'false';
    if (typeof value === 'number') return Number.isInteger(value) ? `${value}` : `${value.toFixed(2)}`;
    
    if (Array.isArray(value)) {
        if (value.length === 0) return '[]';
        if (value.length <= 6) {
            return `[${value.map(v => formatValuePretty(v)).join(', ')}]`;
        }
        return `[${value.slice(0, 4).map(v => formatValuePretty(v)).join(', ')}, ... (${value.length} items)]`;
    }
    
    if (typeof value === 'object') {
        const keys = Object.keys(value as object);
        if (keys.length === 0) return '{}';
        if (keys.length <= 3) {
            return `{ ${keys.map(k => `${k}: ${formatValuePretty((value as Record<string, unknown>)[k])}`).join(', ')} }`;
        }
        return `{ ${keys.slice(0, 2).map(k => `${k}: ${formatValuePretty((value as Record<string, unknown>)[k])}`).join(', ')}, ... }`;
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
    
    // Check for changed variables
    const prevVarMap = new Map(prevStep?.variables.map(v => [v.name, v.value]) || []);
    const changedVars = step.variables.filter(v => v.name !== 'console' && (!prevVarMap.has(v.name) || prevVarMap.get(v.name) !== v.value));
    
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
        description: `Executing: ${code}`,
        type: 'general'
    };
}
