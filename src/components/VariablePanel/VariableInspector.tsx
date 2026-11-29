import { useMemo, useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore } from '../../stores/store';
import { MemoryPanel } from './MemoryPanel';
import { areValuesEqual, safeStringify } from '../../utils/visualizerHelpers';
import type { VariableValue } from '../../types';
import { Layers, Terminal, Database, Box, Copy, Check, AlertTriangle } from 'lucide-react';
import './VariableInspector.css';

function getTypeColor(type: string): string {
    switch (type) {
        case 'number': return '#38bdf8';
        case 'string': return '#4ade80';
        case 'boolean': return '#fb923c';
        case 'undefined': return '#64748b';
        case 'null': return '#64748b';
        case 'pointer': return '#22d3ee';
        case 'array':
        case 'list': return '#c084fc';
        case 'tuple': return '#a78bfa';
        case 'set': return '#38bdf8';
        case 'dict':
        case 'map':
        case 'struct':
        case 'object': return '#facc15';
        case 'function': return '#f472b6';
        default: return '#94a3b8';
    }
}

function ArrayVisualizer({ arr }: { arr: unknown[] }) {
    return (
        <div className="array-visualizer">
            <div className="array-visualizer__grid">
                {arr.map((item, idx) => (
                    <div key={idx} className="array-cell">
                        <div className="array-cell__index">[{idx}]</div>
                        <div className="array-cell__value">{String(item)}</div>
                    </div>
                ))}
            </div>
        </div>
    );
}

function VariableItem({ variable, isNew }: { variable: VariableValue; isNew: boolean }) {
    const [copied, setCopied] = useState(false);
    const copyTimerRef = useRef<number | null>(null);
    const isArray = Array.isArray(variable.value);

    useEffect(() => {
        return () => {
            if (copyTimerRef.current) {
                window.clearTimeout(copyTimerRef.current);
            }
        };
    }, []);

    const handleCopy = async () => {
        const text = safeStringify(variable.value, 2);
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(text);
                setCopied(true);
                if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
                copyTimerRef.current = window.setTimeout(() => setCopied(false), 1500);
            }
        } catch {
            // Clipboard access may fail in insecure contexts
        }
    };

    return (
        <motion.div
            className={`variable-item ${isNew ? 'variable-item--new' : ''}`}
            initial={isNew ? { opacity: 0, x: -16 } : false}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.25 }}
            layout
        >
            <div className="variable-item__header">
                <div className="variable-item__title-row">
                    <span className="variable-item__name">{variable.name}</span>
                    <span
                        className="variable-item__type"
                        style={{ color: getTypeColor(variable.type), borderColor: getTypeColor(variable.type) }}
                    >
                        {variable.type}
                    </span>
                    {isNew && <span className="variable-item__changed-tag">updated</span>}
                </div>

                <button
                    onClick={handleCopy}
                    className="var-copy-btn"
                    title="Copy value"
                >
                    {copied ? <Check size={11} className="copied-icon" /> : <Copy size={11} />}
                </button>
            </div>

            {/* Array visualizer for array types */}
            {isArray && (variable.value as unknown[]).length > 0 && (variable.value as unknown[]).length <= 16 ? (
                <ArrayVisualizer arr={variable.value as unknown[]} />
            ) : (
                <div className="variable-item__value">
                    <code>{safeStringify(variable.value)}</code>
                </div>
            )}
        </motion.div>
    );
}

export function VariableInspector() {
    const { trace, currentStepIndex, playbackState, runCount, runOutput, runError } = useStore();
    const [copiedOutput, setCopiedOutput] = useState(false);
    const [isConsoleFlashing, setIsConsoleFlashing] = useState(false);
    const consoleContentRef = useRef<HTMLDivElement | null>(null);
    const copyOutputTimerRef = useRef<number | null>(null);

    const { variables, callStack, output, memory } = useMemo(() => {
        const instantOutput = runOutput !== null
            ? runOutput.flatMap(entry => entry.split('\n'))
            : null;

        if (!trace) {
            return { variables: [], callStack: [], output: instantOutput ?? [], memory: undefined };
        }

        const isAtEnd = playbackState === 'finished' || (trace.steps.length > 0 && currentStepIndex >= trace.steps.length - 1);

        if (currentStepIndex < 0 || currentStepIndex >= trace.steps.length) {
            const fallbackOutput = instantOutput ?? ((isAtEnd || trace.hasError)
                ? trace.output.flatMap(entry => entry.split('\n'))
                : []);
            return { variables: [], callStack: [], output: fallbackOutput, memory: undefined };
        }

        const step = trace.steps[currentStepIndex];
        const prevStep = currentStepIndex > 0 ? trace.steps[currentStepIndex - 1] : null;

        // Mark new/changed variables using deep equality
        const prevVarMap = new Map(prevStep?.variables.map(v => [v.name, v.value]) || []);
        const varsWithChange = step.variables.map(v => ({
            ...v,
            changed: !prevVarMap.has(v.name) || !areValuesEqual(prevVarMap.get(v.name), v.value),
        }));

        const stepOutput = instantOutput ?? (
            isAtEnd
                ? trace.output.flatMap(entry => entry.split('\n'))
                : (step.outputCount !== undefined ? trace.output.slice(0, step.outputCount).flatMap(entry => entry.split('\n')) : [])
        );

        return {
            variables: varsWithChange.filter(v => v.name !== 'console'),
            callStack: step.callStack,
            output: stepOutput,
            memory: step.memory,
        };
    }, [trace, currentStepIndex, playbackState, runOutput]);

    const displayError = runError || (trace?.hasError ? trace.errorMessage : null);

    useEffect(() => {
        if (consoleContentRef.current) {
            consoleContentRef.current.scrollTop = consoleContentRef.current.scrollHeight;
        }
    }, [output.length, runCount]);

    useEffect(() => {
        if (runCount === 0) return;
        const startId = window.requestAnimationFrame(() => setIsConsoleFlashing(true));
        const endId = window.setTimeout(() => setIsConsoleFlashing(false), 750);
        return () => {
            window.cancelAnimationFrame(startId);
            window.clearTimeout(endId);
        };
    }, [runCount]);

    useEffect(() => {
        return () => {
            if (copyOutputTimerRef.current) {
                window.clearTimeout(copyOutputTimerRef.current);
            }
        };
    }, []);

    const handleCopyOutput = async () => {
        if (output.length === 0) return;
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(output.join('\n'));
                setCopiedOutput(true);
                if (copyOutputTimerRef.current) window.clearTimeout(copyOutputTimerRef.current);
                copyOutputTimerRef.current = window.setTimeout(() => setCopiedOutput(false), 1500);
            }
        } catch {
            // Clipboard permission denied or unavailable
        }
    };

    return (
        <div className="variable-inspector-container">
            {displayError && (
                <div className="inspector-error-banner">
                    <AlertTriangle size={14} className="inspector-error-banner__icon" />
                    <div className="inspector-error-banner__body">
                        <strong>Runtime Error</strong>
                        <span>{displayError}</span>
                    </div>
                </div>
            )}

            {/* Console Output Section (promoted to top for instant Run feedback) */}
            <div className={`inspector-panel inspector-panel--console ${isConsoleFlashing ? 'inspector-panel--console-active' : ''}`}>
                <div className="inspector-panel__header">
                    <Terminal size={14} className="panel-icon" />
                    <h3>Console Output</h3>
                    <span className="inspector-panel__count">{output.length}</span>
                    {output.length > 0 && (
                        <button
                            onClick={handleCopyOutput}
                            className="var-copy-btn"
                            title="Copy console output"
                            aria-label="Copy console output"
                        >
                            {copiedOutput ? <Check size={11} className="copied-icon" /> : <Copy size={11} />}
                        </button>
                    )}
                </div>
                <div className="inspector-panel__content inspector-panel__console-content" ref={consoleContentRef}>
                    {output.length === 0 ? (
                        <div className="inspector-empty">
                            <p>No console prints yet — click Run for instant output</p>
                        </div>
                    ) : (
                        output.map((line, index) => (
                            <div key={index} className="console-line">
                                <span className="console-line__prefix">&gt;</span>
                                <span className="console-line__text">{line}</span>
                            </div>
                        ))
                    )}
                </div>
            </div>

            {/* Variables Section */}
            <div className="inspector-panel">
                <div className="inspector-panel__header">
                    <Box size={14} className="panel-icon" />
                    <h3>Variables</h3>
                    <span className="inspector-panel__count">{variables.length}</span>
                </div>
                <div className="inspector-panel__content">
                    {variables.length === 0 ? (
                        <div className="inspector-empty">
                            <p>No active variables in current scope</p>
                        </div>
                    ) : (
                        <AnimatePresence mode="popLayout">
                            {variables.map(variable => (
                                <VariableItem
                                    key={variable.name}
                                    variable={variable}
                                    isNew={variable.changed || false}
                                />
                            ))}
                        </AnimatePresence>
                    )}
                </div>
            </div>

            {/* Call Stack Section */}
            <div className="inspector-panel">
                <div className="inspector-panel__header">
                    <Layers size={14} className="panel-icon" />
                    <h3>Call Stack</h3>
                    <span className="inspector-panel__count">{callStack.length || 1}</span>
                </div>
                <div className="inspector-panel__content">
                    {callStack.length === 0 ? (
                        <div className="call-stack__frame call-stack__frame--active">
                            <span className="call-stack__index">1</span>
                            <span className="call-stack__name">&lt;global main&gt;</span>
                            <span className="call-stack__line">scope</span>
                        </div>
                    ) : (
                        <div className="call-stack">
                            {callStack.map((frame, index) => (
                                <motion.div
                                    key={frame.id || index}
                                    className={`call-stack__frame ${index === callStack.length - 1 ? 'call-stack__frame--active' : ''}`}
                                    initial={{ opacity: 0, y: -6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: 6 }}
                                >
                                    <span className="call-stack__index">{callStack.length - index}</span>
                                    <span className="call-stack__name">{frame.functionName}()</span>
                                    <span className="call-stack__line">line {frame.lineNumber}</span>
                                </motion.div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* C Memory Snapshot (Heap & Stack) */}
            {memory && (
                <div className="inspector-panel inspector-panel--memory">
                    <div className="inspector-panel__header">
                        <Database size={14} className="panel-icon" />
                        <h3>Virtual Memory</h3>
                    </div>
                    <div className="inspector-panel__content">
                        <MemoryPanel memory={memory} />
                    </div>
                </div>
            )}
        </div>
    );
}
