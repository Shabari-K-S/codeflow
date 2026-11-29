import { memo } from 'react';
import type { LayoutNode } from '../../core/visualizer/layout';
import { getNodeStyle } from './nodeStyles';

interface FlowChartNodeProps {
    node: LayoutNode;
    isActive: boolean;
    isSelected: boolean;
    isDimmed?: boolean;
    executionCount?: number;
    evaluatedValue?: string;
    onSelect: (node: LayoutNode) => void;
    onHover: (node: LayoutNode | null, event?: React.MouseEvent) => void;
}

export const FlowChartNode = memo(function FlowChartNode({
    node,
    isActive,
    isSelected,
    isDimmed = false,
    executionCount = 0,
    evaluatedValue,
    onSelect,
    onHover,
}: FlowChartNodeProps) {
    const palette = getNodeStyle(node.type);
    const { x, y, width, height, type, label, lineNumber } = node;

    const halfW = width / 2;
    const halfH = height / 2;
    const fillColor = isActive ? palette.bg : palette.inactiveBg;
    const strokeColor = isActive ? '#38bdf8' : isSelected ? '#a855f7' : palette.border;
    const strokeWidth = isActive ? 2.5 : isSelected ? 2.2 : 1.7;

    const renderShape = () => {
        if (type === 'start' || type === 'end') {
            const radius = halfH;
            return (
                <rect
                    x={-halfW}
                    y={-halfH}
                    width={width}
                    height={height}
                    rx={radius}
                    ry={radius}
                    fill={fillColor}
                    stroke={strokeColor}
                    strokeWidth={strokeWidth}
                    filter={isActive ? 'url(#active-glow)' : undefined}
                />
            );
        }

        if (type === 'decision') {
            const diamondPoints = `0,${-halfH - 4} ${halfW + 8},0 0,${halfH + 4} ${-halfW - 8},0`;
            return (
                <>
                    <polygon
                        points={diamondPoints}
                        fill={fillColor}
                        stroke={strokeColor}
                        strokeWidth={strokeWidth}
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
                    fill={fillColor}
                    stroke={strokeColor}
                    strokeWidth={strokeWidth}
                    filter={isActive ? 'url(#active-glow)' : undefined}
                />
            );
        }

        // Function Header & Standard Process / Assignment / Return / Call cards
        return (
            <g>
                <rect
                    x={-halfW}
                    y={-halfH}
                    width={width}
                    height={height}
                    rx="8"
                    fill={fillColor}
                    stroke={strokeColor}
                    strokeWidth={strokeWidth}
                    filter={isActive ? 'url(#active-glow)' : undefined}
                />
                <path
                    d={`M ${-halfW + 4} ${-halfH + 7} L ${-halfW + 4} ${halfH - 7}`}
                    stroke={palette.accent}
                    strokeWidth="3"
                    strokeLinecap="round"
                />
            </g>
        );
    };

    // Format display label dynamically based on available inner width
    const availableTextPx =
        type === 'decision'
            ? width - 76
            : type === 'start' || type === 'end'
                ? width - 44
                : width - 54;
    const maxChars = Math.max(10, Math.floor(availableTextPx / 6.8));
    let displayLabel = label;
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
            style={{ cursor: 'pointer', opacity: isDimmed ? 0.55 : 1, transition: 'opacity 0.2s ease' }}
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
                x={type === 'decision' ? -halfW + 18 : -halfW + 16}
                y={1}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={palette.text}
                fontSize={type === 'function' ? '11' : '12'}
                fontWeight="700"
                fontFamily="'JetBrains Mono', monospace"
            >
                {palette.icon}
            </text>

            {/* Node Text Label */}
            <text
                x={type === 'start' || type === 'end' ? 4 : 6}
                y={0}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={isActive ? '#ffffff' : '#f8fafc'}
                fontSize="11"
                fontWeight={isActive ? '700' : '600'}
                fontFamily="'JetBrains Mono', monospace"
            >
                {displayLabel}
            </text>

            {/* Line Number Pill (top-right corner border so it never overlaps text) */}
            {lineNumber > 0 && (
                <g transform={`translate(${halfW - 8}, ${-halfH})`}>
                    <rect
                        x="-10"
                        y="-7"
                        width="20"
                        height="14"
                        rx="5"
                        fill="#0f172a"
                        stroke={palette.border}
                        strokeWidth="1"
                    />
                    <text
                        y="0.5"
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill="#cbd5e1"
                        fontSize="8.5"
                        fontWeight="600"
                        fontFamily="'JetBrains Mono', monospace"
                    >
                        {lineNumber}
                    </text>
                </g>
            )}

            {/* Execution Count Pill (bottom-right corner border) */}
            {executionCount > 1 && (
                <g transform={`translate(${halfW - 12}, ${halfH})`}>
                    <rect x="-12" y="-6" width="24" height="12" rx="6" fill="#2563eb" stroke="#60a5fa" strokeWidth="0.8" />
                    <text
                        x="0"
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
