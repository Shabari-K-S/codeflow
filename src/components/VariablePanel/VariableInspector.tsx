import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore } from '../../stores/store';
import { MemoryPanel } from './MemoryPanel';
import type { VariableValue } from '../../types';
import { Layers, Terminal, Database, Box, Copy, Check } from 'lucide-react';
import './VariableInspector.css';

function getTypeColor(type: string): string {
    switch (type) {
        case 'number': return '#38bdf8';
        case 'string': return '#4ade80';
        case 'boolean': return '#fb923c';
        case 'undefined': return '#64748b';
        case 'null': return '#64748b';
        case 'array': return '#c084fc';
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
    const isArray = Array.isArray(variable.value);

    const handleCopy = () => {
        navigator.clipboard.writeText(JSON.stringify(variable.value, null, 2));
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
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
                    <code>{JSON.stringify(variable.value)}</code>
                </div>
            )}
        </motion.div>
    );
}

export function VariableInspector() {
    const { trace, currentStepIndex } = useStore();

    const { variables, callStack, output, memory } = useMemo(() => {
        if (!trace || currentStepIndex < 0 || currentStepIndex >= trace.steps.length) {
            return { variables: [], callStack: [], output: [], memory: undefined };
        }

        const step = trace.steps[currentStepIndex];
        const prevStep = currentStepIndex > 0 ? trace.steps[currentStepIndex - 1] : null;

        // Mark new/changed variables
        const prevVarMap = new Map(prevStep?.variables.map(v => [v.name, v.value]) || []);
        const varsWithChange = step.variables.map(v => ({
            ...v,
            changed: !prevVarMap.has(v.name) || prevVarMap.get(v.name) !== v.value,
        }));

        return {
            variables: varsWithChange.filter(v => v.name !== 'console'),
            callStack: step.callStack,
            output: trace.output.slice(0, currentStepIndex + 1),
            memory: step.memory,
        };
    }, [trace, currentStepIndex]);

    return (
        <div className="variable-inspector-container">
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

            {/* Console Output Section */}
            <div className="inspector-panel inspector-panel--console">
                <div className="inspector-panel__header">
                    <Terminal size={14} className="panel-icon" />
                    <h3>Console Output</h3>
                    <span className="inspector-panel__count">{output.length}</span>
                </div>
                <div className="inspector-panel__content inspector-panel__console-content">
                    {output.length === 0 ? (
                        <div className="inspector-empty">
                            <p>No console prints</p>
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
