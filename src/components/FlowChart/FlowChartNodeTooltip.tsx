import { motion } from 'framer-motion';
import { Play, Code, Hash, Layers } from 'lucide-react';
import type { LayoutNode } from '../../core/visualizer/layout';
import { getNodeStyle } from './nodeStyles';

interface FlowChartNodeTooltipProps {
    node: LayoutNode;
    executionCount: number;
    stepIndex: number;
    onJumpToLine?: (line: number) => void;
    onClose?: () => void;
}

export function FlowChartNodeTooltip({
    node,
    executionCount,
    stepIndex,
    onJumpToLine,
}: FlowChartNodeTooltipProps) {
    const palette = getNodeStyle(node.type);

    return (
        <motion.div
            className="flowchart-node-tooltip"
            initial={{ opacity: 0, scale: 0.95, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 6 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
        >
            <div className="flowchart-node-tooltip__header">
                <span
                    className="flowchart-node-tooltip__badge"
                    style={{ backgroundColor: palette.bg, borderColor: palette.border, color: palette.text }}
                >
                    {palette.icon} {node.type.toUpperCase()}
                </span>
                {node.lineNumber > 0 && (
                    <span className="flowchart-node-tooltip__line">
                        <Hash size={11} /> Line {node.lineNumber}
                    </span>
                )}
            </div>

            <div className="flowchart-node-tooltip__code">
                <Code size={12} className="code-icon" />
                <code>{node.code || node.label}</code>
            </div>

            <div className="flowchart-node-tooltip__meta">
                <div className="meta-item">
                    <Layers size={11} />
                    <span>Executed: <strong>{executionCount} time{executionCount === 1 ? '' : 's'}</strong></span>
                </div>
                {stepIndex >= 0 && (
                    <div className="meta-item">
                        <Play size={11} />
                        <span>Current step: <strong>#{stepIndex + 1}</strong></span>
                    </div>
                )}
            </div>

            {node.lineNumber > 0 && onJumpToLine && (
                <button
                    className="flowchart-node-tooltip__action"
                    onClick={() => onJumpToLine(node.lineNumber)}
                >
                    Jump to Line in Editor
                </button>
            )}
        </motion.div>
    );
}
