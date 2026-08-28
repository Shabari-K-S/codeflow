import { memo } from 'react';
import type { LayoutNode } from '../../core/visualizer/layout';
import { getNodeStyle } from './nodeStyles';

interface FlowChartNodeProps {
    node: LayoutNode;
    isActive: boolean;
    isSelected: boolean;
    executionCount?: number;
    evaluatedValue?: string;
    onSelect: (node: LayoutNode) => void;
    onHover: (node: LayoutNode | null, event?: React.MouseEvent) => void;
}

export const FlowChartNode = memo(function FlowChartNode({
    node,
    isActive,
    isSelected,
    executionCount = 0,
    evaluatedValue,
    onSelect,
    onHover,
}: FlowChartNodeProps) {
    const palette = getNodeStyle(node.type);
    const { x, y, width, height, type, label, lineNumber } = node;

    // Node geometry calculations
    const halfW = width / 2;
    const halfH = height / 2;

    const renderShape = () => {
        if (type === 'start' || type === 'end') {
            // Stadium / Capsule pill shape
            const radius = halfH;
            return (
                <rect
                    x={-halfW}
                    y={-halfH}
                    width={width}
                    height={height}
                    rx={radius}
                    ry={radius}
                    fill={isActive ? palette.bg : '#0f172a'}
                    stroke={isActive ? '#38bdf8' : isSelected ? '#a855f7' : palette.border}
                    strokeWidth={isActive ? 2.5 : isSelected ? 2 : 1.5}
                    filter={isActive ? 'url(#active-glow)' : undefined}
                />
            );
        }

        if (type === 'decision') {
            // Diamond / Rhombus shape with slightly wider span
            const diamondPoints = `0,${-halfH - 4} ${halfW + 8},0 0,${halfH + 4} ${-halfW - 8},0`;
            return (
                <>
                    <polygon
                        points={diamondPoints}
                        fill={isActive ? palette.bg : '#0f172a'}
                        stroke={isActive ? '#38bdf8' : isSelected ? '#a855f7' : palette.border}
                        strokeWidth={isActive ? 2.5 : isSelected ? 2 : 1.5}
                        filter={isActive ? 'url(#active-glow)' : undefined}
                    />
                    {/* Branch Out Port Indicators */}
                    <g transform={`translate(${halfW + 12}, 0)`}>
                        <circle r="4" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1" />
                    </g>
                    <g transform={`translate(0, ${halfH + 8})`}>
                        <circle r="4" fill="#10b981" stroke="#064e3b" strokeWidth="1" />
                    </g>
                </>
            );
        }

        if (type === 'loop') {
            // Chamfered Hexagonal pill
            const inset = 10;
            const hexPoints = `
                ${-halfW + inset},${-halfH}
                ${halfW - inset},${-halfH}
                ${halfW},0
                ${halfW - inset},${halfH}
                ${-halfW + inset},${halfH}
                ${-halfW},0
            `;
            return (
                <polygon
                    points={hexPoints}
                    fill={isActive ? palette.bg : '#0f172a'}
                    stroke={isActive ? '#38bdf8' : isSelected ? '#a855f7' : palette.border}
                    strokeWidth={isActive ? 2.5 : isSelected ? 2 : 1.5}
                    filter={isActive ? 'url(#active-glow)' : undefined}
                />
            );
        }

        if (type === 'function') {
            // Function Header Card
            return (
                <g>
                    <rect
                        x={-halfW}
                        y={-halfH}
                        width={width}
                        height={height}
                        rx="8"
                        fill={isActive ? palette.bg : '#0f172a'}
                        stroke={isActive ? '#38bdf8' : isSelected ? '#a855f7' : palette.border}
                        strokeWidth={isActive ? 2.5 : isSelected ? 2 : 1.5}
                        filter={isActive ? 'url(#active-glow)' : undefined}
                    />
                    <path
                        d={`M ${-halfW} ${-halfH + 6} L ${-halfW} ${halfH - 6}`}
                        stroke={palette.border}
                        strokeWidth="3.5"
                        strokeLinecap="round"
                    />
                </g>
            );
        }

        // Standard Process / Assignment / Return / Call
        return (
            <g>
                <rect
                    x={-halfW}
                    y={-halfH}
                    width={width}
                    height={height}
                    rx="8"
                    fill={isActive ? '#1e293b' : '#0f172a'}
                    stroke={isActive ? '#38bdf8' : isSelected ? '#a855f7' : palette.border}
                    strokeWidth={isActive ? 2.5 : isSelected ? 2 : 1.5}
                    filter={isActive ? 'url(#active-glow)' : undefined}
                />
                <path
                    d={`M ${-halfW + 1} ${-halfH + 6} L ${-halfW + 1} ${halfH - 6}`}
                    stroke={palette.border}
                    strokeWidth="3"
                    strokeLinecap="round"
                />
            </g>
        );
    };

    // Format display label dynamically based on container width
    let displayLabel = label;
    const maxChars = Math.max(28, Math.floor((width - 36) / 7.0));
    if (displayLabel.length > maxChars) {
        displayLabel = displayLabel.slice(0, maxChars - 1) + '…';
    }

    return (
        <g
            transform={`translate(${x}, ${y})`}
            className={`flowchart-node-group ${isActive ? 'flowchart-node--active' : ''} ${isSelected ? 'flowchart-node--selected' : ''}`}
            onClick={(e) => {
                e.stopPropagation();
                onSelect(node);
            }}
            onMouseEnter={(e) => onHover(node, e)}
            onMouseLeave={() => onHover(null)}
            style={{ cursor: 'pointer' }}
        >
            {/* Active Halo Pulse */}
            {isActive && (
                <rect
                    x={-halfW - 6}
                    y={-halfH - 6}
                    width={width + 12}
                    height={height + 12}
                    rx="14"
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="1.5"
                    className="active-pulse-halo"
                />
            )}

            {/* Shape Geometry */}
            {renderShape()}

            {/* Node Icon */}
            <text
                x={type === 'decision' ? -halfW + 6 : -halfW + 16}
                y={1}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={palette.text}
                fontSize={type === 'function' ? '10' : '12'}
                fontWeight="700"
                fontFamily="'JetBrains Mono', monospace"
            >
                {palette.icon}
            </text>

            {/* Node Text Label */}
            <text
                x={type === 'decision' ? 4 : 8}
                y={0}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={isActive ? '#ffffff' : '#f1f5f9'}
                fontSize="11"
                fontWeight={isActive ? '600' : '500'}
                fontFamily="'JetBrains Mono', monospace"
            >
                {displayLabel}
            </text>

            {/* Line Number Badge (top right) */}
            {lineNumber > 0 && (
                <g transform={`translate(${halfW - 10}, ${-halfH + 10})`}>
                    <circle r="7.5" fill="#020617" stroke="#334155" strokeWidth="1" />
                    <text
                        y="0.5"
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill="#94a3b8"
                        fontSize="8.5"
                        fontWeight="600"
                        fontFamily="'JetBrains Mono', monospace"
                    >
                        {lineNumber}
                    </text>
                </g>
            )}

            {/* Execution Count Pill (if visited > 1) */}
            {executionCount > 1 && (
                <g transform={`translate(${-halfW + 10}, ${halfH - 8})`}>
                    <rect x="-8" y="-6" width="22" height="12" rx="6" fill="#3b82f6" opacity="0.9" />
                    <text
                        x="3"
                        y="0.5"
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill="#ffffff"
                        fontSize="8"
                        fontWeight="700"
                        fontFamily="'JetBrains Mono', monospace"
                    >
                        ×{executionCount}
                    </text>
                </g>
            )}

            {/* Live Evaluated Value Badge */}
            {isActive && evaluatedValue && (
                <g transform={`translate(0, ${halfH + 18})`} className="evaluated-value-badge">
                    <rect
                        x={-Math.min(90, (evaluatedValue.length * 7 + 16) / 2)}
                        y="-10"
                        width={Math.min(180, evaluatedValue.length * 7 + 16)}
                        height="20"
                        rx="10"
                        fill="#0369a1"
                        stroke="#38bdf8"
                        strokeWidth="1"
                        filter="url(#active-glow)"
                    />
                    <text
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill="#f0f9ff"
                        fontSize="9.5"
                        fontWeight="600"
                        fontFamily="'JetBrains Mono', monospace"
                    >
                        {evaluatedValue.length > 22 ? evaluatedValue.slice(0, 20) + '…' : evaluatedValue}
                    </text>
                </g>
            )}
        </g>
    );
});
