import { useRef } from 'react';
import type { FlowComponent } from '../../core/visualizer/layout';

interface FlowChartMinimapProps {
    components: FlowComponent[];
    positions: Record<string, { x: number; y: number }>;
    viewTransform: { k: number; x: number; y: number };
    svgDimensions: { width: number; height: number };
    onNavigate: (targetX: number, targetY: number) => void;
}

export function FlowChartMinimap({
    components,
    positions,
    viewTransform,
    svgDimensions,
    onNavigate,
}: FlowChartMinimapProps) {
    const minimapWidth = 160;
    const minimapHeight = 110;
    const mapRef = useRef<SVGSVGElement>(null);

    // Calculate global bounding box of all nodes
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    components.forEach((comp) => {
        const compPos = positions[comp.id] || { x: comp.x, y: comp.y };
        comp.nodes.forEach((node) => {
            const absX = compPos.x + node.x;
            const absY = compPos.y + node.y;
            minX = Math.min(minX, absX - node.width / 2);
            maxX = Math.max(maxX, absX + node.width / 2);
            minY = Math.min(minY, absY - node.height / 2);
            maxY = Math.max(maxY, absY + node.height / 2);
        });
    });

    const padding = 60;
    minX = minX === Infinity ? -100 : minX - padding;
    maxX = maxX === -Infinity ? 100 : maxX + padding;
    minY = minY === Infinity ? -100 : minY - padding;
    maxY = maxY === -Infinity ? 100 : maxY + padding;

    const totalWidth = Math.max(10, maxX - minX);
    const totalHeight = Math.max(10, maxY - minY);

    // Coordinate conversion from canvas space to minimap space
    const mapScale = Math.min(minimapWidth / totalWidth, minimapHeight / totalHeight) * 0.9;
    const offsetX = (minimapWidth - totalWidth * mapScale) / 2;
    const offsetY = (minimapHeight - totalHeight * mapScale) / 2;

    const toMapX = (canvasX: number) => offsetX + (canvasX - minX) * mapScale;
    const toMapY = (canvasY: number) => offsetY + (canvasY - minY) * mapScale;

    // Viewport box in canvas coordinates
    const scale = viewTransform.k || 1;
    const vpCanvasLeft = -viewTransform.x / scale;
    const vpCanvasTop = -viewTransform.y / scale;
    const vpCanvasWidth = svgDimensions.width / scale;
    const vpCanvasHeight = svgDimensions.height / scale;

    const vpMapX = toMapX(vpCanvasLeft);
    const vpMapY = toMapY(vpCanvasTop);
    const vpMapW = vpCanvasWidth * mapScale;
    const vpMapH = vpCanvasHeight * mapScale;

    const handleMinimapClick = (e: React.MouseEvent<SVGSVGElement>) => {
        if (!mapRef.current) return;
        const rect = mapRef.current.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const clickY = e.clientY - rect.top;

        // Convert back to canvas coordinate
        const canvasX = minX + (clickX - offsetX) / mapScale;
        const canvasY = minY + (clickY - offsetY) / mapScale;
        onNavigate(canvasX, canvasY);
    };

    return (
        <div className="flowchart-minimap">
            <div className="flowchart-minimap__header">
                <span>Map</span>
            </div>
            <svg
                ref={mapRef}
                width={minimapWidth}
                height={minimapHeight}
                onClick={handleMinimapClick}
                className="flowchart-minimap__svg"
            >
                {/* Background */}
                <rect width={minimapWidth} height={minimapHeight} fill="#0b1329" rx="4" />

                {/* Nodes representation */}
                {components.map((comp) => {
                    const compPos = positions[comp.id] || { x: comp.x, y: comp.y };
                    return comp.nodes.map((node) => {
                        const mx = toMapX(compPos.x + node.x);
                        const my = toMapY(compPos.y + node.y);
                        const mw = Math.max(3, node.width * mapScale);
                        const mh = Math.max(2, node.height * mapScale);

                        let color = '#475569';
                        if (node.type === 'start') color = '#10b981';
                        else if (node.type === 'end') color = '#ef4444';
                        else if (node.type === 'decision') color = '#f59e0b';
                        else if (node.type === 'loop') color = '#3b82f6';
                        else if (node.type === 'function') color = '#a855f7';
                        else if (node.type === 'call') color = '#60a5fa';
                        else if (node.type === 'return') color = '#ec4899';
                        else if (node.type === 'input') color = '#38bdf8';
                        else if (node.type === 'output') color = '#34d399';

                        return (
                            <rect
                                key={node.id}
                                x={mx - mw / 2}
                                y={my - mh / 2}
                                width={mw}
                                height={mh}
                                rx="1.5"
                                fill={color}
                                opacity="0.85"
                            />
                        );
                    });
                })}

                {/* Viewport tracking frame */}
                {(() => {
                    const clampedX = Math.max(0, Math.min(minimapWidth - 8, vpMapX));
                    const clampedY = Math.max(0, Math.min(minimapHeight - 6, vpMapY));
                    const rightEdge = Math.min(minimapWidth, Math.max(clampedX + 8, vpMapX + vpMapW));
                    const bottomEdge = Math.min(minimapHeight, Math.max(clampedY + 6, vpMapY + vpMapH));
                    return (
                        <rect
                            x={clampedX}
                            y={clampedY}
                            width={Math.max(8, rightEdge - clampedX)}
                            height={Math.max(6, bottomEdge - clampedY)}
                            fill="rgba(56, 189, 248, 0.12)"
                            stroke="#38bdf8"
                            strokeWidth="1.5"
                            rx="2"
                            pointerEvents="none"
                        />
                    );
                })()}
            </svg>
        </div>
    );
}
