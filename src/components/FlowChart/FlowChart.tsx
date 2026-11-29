import { useMemo, useRef, useEffect, useState, useCallback } from 'react';
import * as d3 from 'd3';
import { motion } from 'framer-motion';
import { useStore } from '../../stores/store';

import './FlowChart.css';
import { identifyComponents, generateEdgePath, generateCrossComponentEdgePath, type LayoutNode } from '../../core/visualizer/layout';
import { FlowChartNode } from './FlowChartNode';
import { FlowChartToolbar } from './FlowChartToolbar';
import { FlowChartMinimap } from './FlowChartMinimap';
import { FlowChartNodeTooltip } from './FlowChartNodeTooltip';
import { areValuesEqual, formatValuePretty } from '../../utils/visualizerHelpers';

export function FlowChart() {
    const { code, flowGraph, parseError, trace, currentStepIndex, playbackState, jumpToStep, flowViewMode, setFlowViewMode } = useStore();
    const sourceLines = useMemo(() => code.split('\n'), [code]);

    // State for component positions: { [componentId]: {x, y} }
    const [positions, setPositions] = useState<Record<string, { x: number; y: number }>>({});
    const [selectedComponentId, setSelectedComponentId] = useState<string | null>(null);
    const [selectedNode, setSelectedNode] = useState<LayoutNode | null>(null);
    const [hoveredNode, setHoveredNode] = useState<LayoutNode | null>(null);
    const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);

    // Toolbar state
    const [zoomLevel, setZoomLevel] = useState<number>(1);
    const [autoFollow, setAutoFollow] = useState<boolean>(true);
    const [showMinimap, setShowMinimap] = useState<boolean>(() => {
        return typeof window !== 'undefined' ? window.innerWidth >= 768 : false;
    });
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [viewTransform, setViewTransform] = useState<{ k: number; x: number; y: number }>({ k: 1, x: 0, y: 0 });
    const [svgDimensions, setSvgDimensions] = useState<{ width: number; height: number }>({ width: 800, height: 600 });

    const svgRef = useRef<SVGSVGElement>(null);
    const zoomGroupRef = useRef<SVGGElement>(null);
    const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);

    // Check if execution is finished
    const isAtLastStep = trace && currentStepIndex >= trace.totalSteps - 1;
    const isFinished = playbackState === 'finished' || isAtLastStep;

    const currentLine = useMemo(() => {
        if (trace && currentStepIndex >= 0 && currentStepIndex < trace.steps.length) {
            return trace.steps[currentStepIndex].lineNumber;
        }
        return -1;
    }, [trace, currentStepIndex]);

    const prevLine = useMemo(() => {
        if (trace && currentStepIndex > 0 && currentStepIndex < trace.steps.length) {
            return trace.steps[currentStepIndex - 1].lineNumber;
        }
        return -1;
    }, [trace, currentStepIndex]);

    const isTransitionEdgeActive = useCallback(
        (sourceLine: number, sourceType: string, targetLine: number) => {
            if (currentStepIndex < 0 || currentLine <= 0) return false;
            if (prevLine > 0 && sourceLine === prevLine && targetLine === currentLine) {
                return true;
            }
            if (currentStepIndex === 0 && sourceType === 'start' && targetLine === currentLine) {
                return true;
            }
            return false;
        },
        [currentStepIndex, currentLine, prevLine]
    );

    const currentStep = useMemo(() => {
        if (trace && currentStepIndex >= 0 && currentStepIndex < trace.steps.length) {
            return trace.steps[currentStepIndex];
        }
        return null;
    }, [trace, currentStepIndex]);

    // Initial identification of components
    const components = useMemo(() => {
        if (!flowGraph) return [];
        return identifyComponents(flowGraph.nodes, flowGraph.edges);
    }, [flowGraph]);

    // Map each node's execution frequency in current trace
    const nodeExecutionStats = useMemo(() => {
        const stats = new Map<number, number>();
        if (!trace) return stats;
        const limit = currentStepIndex >= 0 ? currentStepIndex + 1 : trace.steps.length;
        for (let i = 0; i < limit; i++) {
            const line = trace.steps[i].lineNumber;
            if (line > 0) {
                stats.set(line, (stats.get(line) || 0) + 1);
            }
        }
        return stats;
    }, [trace, currentStepIndex]);

    // Find the currently evaluated variable value if applicable
    const activeEvaluatedValue = useMemo(() => {
        if (!currentStep) return undefined;
        const prevStep = currentStepIndex > 0 && trace ? trace.steps[currentStepIndex - 1] : null;
        const prevVarMap = new Map(prevStep?.variables.map(v => [v.name, v.value]) || []);
        const changed = currentStep.variables.find(
            v => v.name !== 'console' && (!prevVarMap.has(v.name) || !areValuesEqual(prevVarMap.get(v.name), v.value))
        );
        if (changed) {
            return `${changed.name} = ${formatValuePretty(changed.value)}`;
        }
        if (currentStep.output) {
            return `print: ${currentStep.output}`;
        }
        return undefined;
    }, [currentStep, currentStepIndex, trace]);

    // Reset component drag positions whenever flowGraph/components change
    useEffect(() => {
        const freshPositions: Record<string, { x: number; y: number }> = {};
        components.forEach(comp => {
            freshPositions[comp.id] = { x: comp.x, y: comp.y };
        });
        setPositions(freshPositions);
    }, [flowGraph, components]);

    // Track SVG size
    useEffect(() => {
        if (!svgRef.current) return;
        const observer = new ResizeObserver((entries) => {
            for (const entry of entries) {
                setSvgDimensions({
                    width: entry.contentRect.width || 800,
                    height: entry.contentRect.height || 600,
                });
            }
        });
        observer.observe(svgRef.current);
        return () => observer.disconnect();
    }, []);

    // Zoom & Pan Setup
    useEffect(() => {
        if (!svgRef.current || !zoomGroupRef.current) return;

        const svg = d3.select(svgRef.current);
        const g = d3.select(zoomGroupRef.current);

        const zoom = d3.zoom<SVGSVGElement, unknown>()
            .scaleExtent([0.1, 4.0])
            .on('zoom', (event) => {
                g.attr('transform', event.transform);
                setZoomLevel(event.transform.k);
                setViewTransform({ k: event.transform.k, x: event.transform.x, y: event.transform.y });
            })
            .filter((event) => {
                const target = event.target as HTMLElement | SVGElement | null;
                // Ignore component drag handles or backdrop clicks for zoom/pan (including touch)
                if (
                    target?.closest('.component-drag-handle') ||
                    target?.closest('.component-backdrop') ||
                    target?.closest('.flowchart-component')
                ) {
                    return false;
                }
                // Ignore toolbar/controls/minimap clicks
                if (
                    target?.closest('button') ||
                    target?.closest('input') ||
                    target?.closest('.flowchart__toolbar') ||
                    target?.closest('.flowchart-minimap')
                ) {
                    return false;
                }

                // Wheel zooming and touch gestures on the canvas are allowed
                if (event.type === 'wheel') return true;
                if (event.type.startsWith('touch')) return true;

                if (event.type === 'mousedown' || event.type === 'pointerdown') {
                    // Only primary mouse button (left click)
                    return event.button === 0;
                }

                return true;
            });

        zoomBehaviorRef.current = zoom;
        svg.call(zoom);

        return () => {
            svg.on('.zoom', null);
        };
    }, [flowGraph]);

    // Initial centering logic - runs when flowGraph changes and container has non-zero dimensions
    const lastGraphRef = useRef<any>(null);
    useEffect(() => {
        if (!svgRef.current || !zoomBehaviorRef.current || components.length === 0) return;
        if (lastGraphRef.current === flowGraph) return;

        const padding = 100;
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;

        components.forEach(comp => {
            minX = Math.min(minX, comp.x - comp.width / 2);
            maxX = Math.max(maxX, comp.x + comp.width / 2);
            minY = Math.min(minY, comp.y - comp.height / 2);
            maxY = Math.max(maxY, comp.y + comp.height / 2);
        });

        minX -= padding;
        maxX += padding;
        minY -= padding;
        maxY += padding;

        const graphWidth = maxX - minX;
        const graphHeight = maxY - minY;
        const midX = (minX + maxX) / 2;
        const midY = (minY + maxY) / 2;

        const { width: svgWidth, height: svgHeight } = svgRef.current.getBoundingClientRect();

        if (graphWidth > 0 && graphHeight > 0 && svgWidth > 0 && svgHeight > 0) {
            lastGraphRef.current = flowGraph;
            const scale = Math.min(
                1,
                Math.min(svgWidth / graphWidth, svgHeight / graphHeight) * 0.88
            );

            const initialTransform = d3.zoomIdentity
                .translate(svgWidth / 2, svgHeight / 2)
                .scale(scale)
                .translate(-midX, -midY);

            d3.select(svgRef.current).call(zoomBehaviorRef.current.transform, initialTransform);
            setViewTransform({ k: scale, x: initialTransform.x, y: initialTransform.y });
            setZoomLevel(scale);
        }
    }, [components, flowGraph, svgDimensions]);

    // Drag Logic for Component Scopes using smooth window-level Pointer Events
    const [draggingCompId, setDraggingCompId] = useState<string | null>(null);
    const dragRef = useRef<{
        compId: string;
        startClientX: number;
        startClientY: number;
        startCompX: number;
        startCompY: number;
    } | null>(null);

    const handleComponentPointerDown = useCallback((e: React.PointerEvent, compId: string) => {
        if (e.button !== 0) return;
        e.stopPropagation();

        setSelectedComponentId(compId);
        setDraggingCompId(compId);

        const comp = components.find(c => c.id === compId);
        if (!comp) return;

        const currentPos = positions[compId] || { x: comp.x, y: comp.y };

        dragRef.current = {
            compId,
            startClientX: e.clientX,
            startClientY: e.clientY,
            startCompX: currentPos.x,
            startCompY: currentPos.y,
        };
    }, [components, positions]);

    useEffect(() => {
        if (!draggingCompId) return;

        const onPointerMove = (e: PointerEvent) => {
            if (!dragRef.current) return;
            const { compId, startClientX, startClientY, startCompX, startCompY } = dragRef.current;
            const k = viewTransform.k || 1;
            const dx = (e.clientX - startClientX) / k;
            const dy = (e.clientY - startClientY) / k;

            setPositions(prev => ({
                ...prev,
                [compId]: {
                    x: startCompX + dx,
                    y: startCompY + dy,
                }
            }));
        };

        const onPointerUp = () => {
            dragRef.current = null;
            setDraggingCompId(null);
        };

        window.addEventListener('pointermove', onPointerMove);
        window.addEventListener('pointerup', onPointerUp);
        return () => {
            window.removeEventListener('pointermove', onPointerMove);
            window.removeEventListener('pointerup', onPointerUp);
        };
    }, [draggingCompId, viewTransform.k]);

    // Helper: Node Absolute Position
    const getNodeAbsPos = useCallback((nodeId: string) => {
        for (const comp of components) {
            const node = comp.nodes.find(n => n.id === nodeId);
            if (node) {
                const compPos = positions[comp.id] || { x: comp.x, y: comp.y };
                return {
                    x: compPos.x + node.x,
                    y: compPos.y + node.y,
                    width: node.width,
                    height: node.height,
                    node,
                    comp
                };
            }
        }
        return null;
    }, [components, positions]);

    // Auto-follow active node when step changes
    useEffect(() => {
        if (!autoFollow || !svgRef.current || currentLine <= 0 || !zoomBehaviorRef.current) return;

        for (const comp of components) {
            const activeNode = comp.nodes.find(n => n.lineNumber === currentLine);
            if (activeNode) {
                const compPos = positions[comp.id] || { x: comp.x, y: comp.y };
                const targetX = compPos.x + activeNode.x;
                const targetY = compPos.y + activeNode.y;

                const { width, height } = svgRef.current.getBoundingClientRect();
                const svg = d3.select(svgRef.current);
                const currentTransform = d3.zoomTransform(svgRef.current);

                const newTransform = d3.zoomIdentity
                    .translate(width / 2, height / 2)
                    .scale(currentTransform.k)
                    .translate(-targetX, -targetY);

                svg.transition()
                    .duration(400)
                    .ease(d3.easeCubicOut)
                    .call(zoomBehaviorRef.current.transform, newTransform);
                break;
            }
        }
    }, [currentLine, autoFollow, components, positions]);

    // Zoom Controls
    const handleZoomIn = () => {
        if (!svgRef.current || !zoomBehaviorRef.current) return;
        d3.select(svgRef.current).transition().duration(250).call(zoomBehaviorRef.current.scaleBy, 1.25);
    };

    const handleZoomOut = () => {
        if (!svgRef.current || !zoomBehaviorRef.current) return;
        d3.select(svgRef.current).transition().duration(250).call(zoomBehaviorRef.current.scaleBy, 0.8);
    };

    const handleResetZoom = () => {
        if (!svgRef.current || !zoomBehaviorRef.current) return;
        d3.select(svgRef.current).transition().duration(300).call(zoomBehaviorRef.current.scaleTo, 1);
    };

    const handleFitView = () => {
        if (!svgRef.current || !zoomBehaviorRef.current || components.length === 0) return;
        const padding = 100;
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;

        components.forEach(comp => {
            const pos = positions[comp.id] || { x: comp.x, y: comp.y };
            minX = Math.min(minX, pos.x - comp.width / 2);
            maxX = Math.max(maxX, pos.x + comp.width / 2);
            minY = Math.min(minY, pos.y - comp.height / 2);
            maxY = Math.max(maxY, pos.y + comp.height / 2);
        });

        minX -= padding;
        maxX += padding;
        minY -= padding;
        maxY += padding;

        const graphWidth = maxX - minX;
        const graphHeight = maxY - minY;
        const midX = (minX + maxX) / 2;
        const midY = (minY + maxY) / 2;

        const { width: svgWidth, height: svgHeight } = svgRef.current.getBoundingClientRect();
        const scale = Math.min(1.2, Math.min(svgWidth / graphWidth, svgHeight / graphHeight) * 0.9);

        const newTransform = d3.zoomIdentity
            .translate(svgWidth / 2, svgHeight / 2)
            .scale(scale)
            .translate(-midX, -midY);

        d3.select(svgRef.current).transition().duration(400).call(zoomBehaviorRef.current.transform, newTransform);
    };

    const handleMinimapNavigate = (targetX: number, targetY: number) => {
        if (!svgRef.current || !zoomBehaviorRef.current) return;
        const { width, height } = svgRef.current.getBoundingClientRect();
        const currentTransform = d3.zoomTransform(svgRef.current);
        const newTransform = d3.zoomIdentity
            .translate(width / 2, height / 2)
            .scale(currentTransform.k)
            .translate(-targetX, -targetY);
        d3.select(svgRef.current).transition().duration(300).call(zoomBehaviorRef.current.transform, newTransform);
    };

    // Node click & jump handling
    const handleNodeSelect = (node: LayoutNode) => {
        setSelectedNode(node);
        if (trace && node.lineNumber > 0) {
            const stepIdx = trace.steps.findIndex(s => s.lineNumber === node.lineNumber);
            if (stepIdx >= 0) {
                jumpToStep(stepIdx);
            }
        }
    };

    const handleNodeHover = (node: LayoutNode | null, event?: React.MouseEvent) => {
        setHoveredNode(node);
        if (node && event) {
            const rect = svgRef.current?.getBoundingClientRect();
            if (rect) {
                const rawX = event.clientX - rect.left + 15;
                const rawY = event.clientY - rect.top + 15;
                setTooltipPos({
                    x: Math.max(8, Math.min(rawX, rect.width - 290)),
                    y: Math.max(8, Math.min(rawY, rect.height - 160)),
                });
            }
        } else {
            setTooltipPos(null);
        }
    };

    const buildExportSvgElement = (): { svgElement: SVGSVGElement; width: number; height: number } | null => {
        if (!svgRef.current || components.length === 0) return null;

        const backdropPadding = 44;
        const margin = 48;
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;

        components.forEach(comp => {
            const pos = positions[comp.id] || { x: comp.x, y: comp.y };
            const halfW = comp.width / 2 + backdropPadding;
            const halfH = comp.height / 2 + backdropPadding;
            minX = Math.min(minX, pos.x - halfW);
            maxX = Math.max(maxX, pos.x + halfW);
            minY = Math.min(minY, pos.y - halfH - 18);
            maxY = Math.max(maxY, pos.y + halfH);
        });

        minX -= margin;
        maxX += margin;
        minY -= margin;
        maxY += margin;

        const exportWidth = Math.max(100, Math.ceil(maxX - minX));
        const exportHeight = Math.max(100, Math.ceil(maxY - minY));

        const clonedSvg = svgRef.current.cloneNode(true) as SVGSVGElement;
        clonedSvg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        clonedSvg.setAttribute('width', String(exportWidth));
        clonedSvg.setAttribute('height', String(exportHeight));
        clonedSvg.setAttribute('viewBox', `0 0 ${exportWidth} ${exportHeight}`);
        clonedSvg.style.width = `${exportWidth}px`;
        clonedSvg.style.height = `${exportHeight}px`;

        const zoomGroup = clonedSvg.querySelector('g[data-export-zoom-group="true"]') || clonedSvg.querySelector('g');
        if (zoomGroup) {
            zoomGroup.setAttribute('transform', `translate(${-minX}, ${-minY})`);
            const gridRect = zoomGroup.querySelector('.flowchart-grid-rect');
            if (gridRect) {
                const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
                bgRect.setAttribute('x', String(minX));
                bgRect.setAttribute('y', String(minY));
                bgRect.setAttribute('width', String(exportWidth));
                bgRect.setAttribute('height', String(exportHeight));
                bgRect.setAttribute('fill', '#020617');
                zoomGroup.insertBefore(bgRect, gridRect);

                gridRect.setAttribute('x', String(minX));
                gridRect.setAttribute('y', String(minY));
                gridRect.setAttribute('width', String(exportWidth));
                gridRect.setAttribute('height', String(exportHeight));
            }
        }

        return { svgElement: clonedSvg, width: exportWidth, height: exportHeight };
    };

    // Export Handlers
    const handleExportPNG = async () => {
        const exported = buildExportSvgElement();
        if (!exported) return;

        try {
            const svgData = new XMLSerializer().serializeToString(exported.svgElement);
            const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
            const url = URL.createObjectURL(svgBlob);

            const img = new Image();
            await new Promise<void>((resolve, reject) => {
                img.onload = () => resolve();
                img.onerror = (err) => reject(err);
                img.src = url;
            });

            const scale = 2;
            const canvas = document.createElement('canvas');
            canvas.width = exported.width * scale;
            canvas.height = exported.height * scale;
            const ctx = canvas.getContext('2d');
            if (ctx) {
                ctx.fillStyle = '#020617';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.scale(scale, scale);
                ctx.drawImage(img, 0, 0, exported.width, exported.height);
            }
            URL.revokeObjectURL(url);

            const pngUrl = canvas.toDataURL('image/png');
            const link = document.createElement('a');
            link.download = `codeflow-diagram-${Date.now()}.png`;
            link.href = pngUrl;
            link.click();
        } catch (err) {
            console.error('Failed to export flowchart PNG:', err);
        }
    };

    const handleExportSVG = () => {
        const exported = buildExportSvgElement();
        if (!exported) return;
        const svgData = new XMLSerializer().serializeToString(exported.svgElement);
        const blob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.download = `codeflow-diagram-${Date.now()}.svg`;
        link.href = url;
        link.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div className="flowchart" onClick={() => setSelectedNode(null)}>
            {/* Toolbar */}
            {flowGraph && (
                <FlowChartToolbar
                    nodeCount={flowGraph.nodes.length}
                    edgeCount={flowGraph.edges.length}
                    zoomLevel={zoomLevel}
                    autoFollow={autoFollow}
                    showMinimap={showMinimap}
                    searchQuery={searchQuery}
                    viewMode={flowViewMode}
                    onZoomIn={handleZoomIn}
                    onZoomOut={handleZoomOut}
                    onResetZoom={handleResetZoom}
                    onFitView={handleFitView}
                    onToggleAutoFollow={() => setAutoFollow(!autoFollow)}
                    onToggleMinimap={() => setShowMinimap(!showMinimap)}
                    onSearchChange={setSearchQuery}
                    onViewModeChange={setFlowViewMode}
                    onExportPNG={handleExportPNG}
                    onExportSVG={handleExportSVG}
                />
            )}

            {/* Empty / Parse Error placeholder overlay */}
            {!flowGraph && (
                <div className="flowchart__placeholder-overlay">
                    {parseError ? (
                        <div className="flowchart__placeholder flowchart__placeholder--error">
                            <h3>Syntax / Parse Error</h3>
                            <p className="flowchart__parse-error-msg">{parseError}</p>
                            <p>Fix the syntax issue in the editor and click <span className="highlight">Visualize</span> again.</p>
                        </div>
                    ) : (
                        <div className="flowchart__placeholder">
                            <div className="flowchart__placeholder-icon">
                                <svg viewBox="0 0 100 100" width="80" height="80">
                                    <rect x="15" y="15" width="70" height="28" rx="8" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" opacity="0.4" />
                                    <line x1="50" y1="43" x2="50" y2="60" stroke="currentColor" strokeWidth="2" opacity="0.5" />
                                    <polygon points="50,60 75,75 50,90 25,75" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" opacity="0.4" />
                                </svg>
                            </div>
                            <h3>Interactive Visualizer</h3>
                            <p>Click <span className="highlight">Visualize</span> in the top header or load an algorithm template to explore step-by-step logic.</p>
                        </div>
                    )}
                </div>
            )}

            {/* SVG Canvas */}
            <svg
                ref={svgRef}
                className="flowchart__svg"
                style={{ width: '100%', height: '100%' }}
            >
                <defs>
                    <marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto" markerUnits="strokeWidth">
                        <path d="M0,0 L0,6 L7,3 z" fill="#64748b" />
                    </marker>
                    <marker id="arrow-active" markerWidth="9" markerHeight="9" refX="8" refY="3.5" orient="auto" markerUnits="strokeWidth">
                        <path d="M0,0 L0,7 L8,3.5 z" fill="#38bdf8" />
                    </marker>
                    <marker id="arrow-true" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto" markerUnits="strokeWidth">
                        <path d="M0,0 L0,6 L7,3 z" fill="#10b981" />
                    </marker>
                    <marker id="arrow-false" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto" markerUnits="strokeWidth">
                        <path d="M0,0 L0,6 L7,3 z" fill="#ef4444" />
                    </marker>
                    <marker id="arrow-loop" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto" markerUnits="strokeWidth">
                        <path d="M0,0 L0,6 L7,3 z" fill="#f59e0b" />
                    </marker>
                    <marker id="arrow-call" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto" markerUnits="strokeWidth">
                        <path d="M0,0 L0,6 L7,3 z" fill="#a855f7" />
                    </marker>
                    <marker id="arrow-return" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto" markerUnits="strokeWidth">
                        <path d="M0,0 L0,6 L7,3 z" fill="#06b6d4" />
                    </marker>

                    <filter id="active-glow" x="-50%" y="-50%" width="200%" height="200%">
                        <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur1" />
                        <feGaussianBlur in="SourceGraphic" stdDeviation="8" result="blur2" />
                        <feMerge>
                            <feMergeNode in="blur2" />
                            <feMergeNode in="blur1" />
                            <feMergeNode in="SourceGraphic" />
                        </feMerge>
                    </filter>

                    <pattern id="grid-dots" width="36" height="36" patternUnits="userSpaceOnUse">
                        <circle cx="18" cy="18" r="1" fill="rgba(56, 189, 248, 0.12)" />
                    </pattern>
                </defs>

                {/* Main Zoom and Pan Group Container */}
                <g ref={zoomGroupRef} data-export-zoom-group="true">
                    {/* Infinite Canvas Grid */}
                    <rect className="flowchart-grid-rect" x="-100000" y="-100000" width="200000" height="200000" fill="url(#grid-dots)" style={{ pointerEvents: 'all' }} />

                    {/* Global Cross-Component Edges */}
                    {(() => {
                        if (!flowGraph) return null;
                        const localEdgeIds = new Set<string>();
                        components.forEach(c => c.edges.forEach(e => localEdgeIds.add(e.id)));
                        const globalEdges = flowGraph.edges.filter(e => !localEdgeIds.has(e.id));

                        return globalEdges.map((edge, index) => {
                            const isCall = edge.type === 'call';
                            const isReturn = edge.type === 'return';

                            // Control mode: Hide inter-function call/return pipes to focus strictly on control flow
                            if (flowViewMode === 'control' && (isCall || isReturn)) {
                                return null;
                            }

                            const sourceInfo = getNodeAbsPos(edge.source);
                            const targetInfo = getNodeAbsPos(edge.target);

                            if (!sourceInfo || !targetInfo) return null;

                            const sourceLayout = { ...sourceInfo.node, x: sourceInfo.x, y: sourceInfo.y };
                            const targetLayout = { ...targetInfo.node, x: targetInfo.x, y: targetInfo.y };
                            const { path, labelX, labelY } = generateCrossComponentEdgePath(sourceLayout, targetLayout, edge.type, index);

                            const isActive = isTransitionEdgeActive(
                                sourceLayout.lineNumber,
                                sourceLayout.type,
                                targetLayout.lineNumber
                            );
                            const strokeColor = isActive ? '#38bdf8' : isCall ? '#a855f7' : isReturn ? '#06b6d4' : '#64748b';
                            const markerEnd = isActive ? 'url(#arrow-active)' : isCall ? 'url(#arrow-call)' : isReturn ? 'url(#arrow-return)' : 'url(#arrow)';

                            const opacity = (flowViewMode === 'calls' || isCall || isReturn || isActive) ? 1 : (flowViewMode === 'mutations' ? 0.3 : 0.85);

                            return (
                                <g key={edge.id} className="global-edge" style={{ opacity }}>
                                    <path d={path} fill="none" stroke="#020617" strokeWidth={6} opacity={0.9} />
                                    <motion.path
                                        d={path}
                                        fill="none"
                                        stroke={strokeColor}
                                        strokeWidth={isActive ? 3 : (flowViewMode === 'calls' ? 2.4 : 1.8)}
                                        strokeDasharray={isActive ? '6 4' : '4 4'}
                                        strokeLinecap="round"
                                        markerEnd={markerEnd}
                                        animate={isActive ? { strokeDashoffset: -20 } : { strokeDashoffset: 0 }}
                                        transition={isActive ? { duration: 1, repeat: Infinity, ease: 'linear' } : {}}
                                    />
                                    {edge.label && (() => {
                                        const labelStr = String(edge.label);
                                        const badgeW = Math.max(38, labelStr.length * 7.5 + 12);
                                        return (
                                            <g transform={`translate(${labelX}, ${labelY})`}>
                                                <rect
                                                    x={-badgeW / 2}
                                                    y="-9"
                                                    width={badgeW}
                                                    height="18"
                                                    rx="5"
                                                    fill="#0f172a"
                                                    stroke={isCall ? '#a855f7' : isReturn ? '#06b6d4' : '#64748b'}
                                                    strokeWidth="1"
                                                />
                                                <text
                                                    x="0"
                                                    y="0"
                                                    textAnchor="middle"
                                                    dominantBaseline="middle"
                                                    fill={isCall ? '#c084fc' : isReturn ? '#67e8f9' : '#94a3b8'}
                                                    fontSize="9"
                                                    fontFamily="'JetBrains Mono', monospace"
                                                    fontWeight="600"
                                                >
                                                    {labelStr}
                                                </text>
                                            </g>
                                        );
                                    })()}
                                </g>
                            );
                        });
                    })()}

                    {/* Components & Scopes */}
                    {components.map(comp => {
                        const pos = positions[comp.id] || { x: comp.x, y: comp.y };
                        const isSelected = selectedComponentId === comp.id;
                        const padding = 44;
                        const boxWidth = comp.width + padding * 2;
                        const boxHeight = comp.height + padding * 2;

                        return (
                            <g
                                key={comp.id}
                                id={`component-${comp.id}`}
                                className="flowchart-component"
                                transform={`translate(${pos.x}, ${pos.y})`}
                            >
                                {/* Component Backdrop Container */}
                                <rect
                                    className="component-backdrop"
                                    x={-boxWidth / 2}
                                    y={-boxHeight / 2}
                                    width={boxWidth}
                                    height={boxHeight}
                                    fill="rgba(15, 23, 42, 0.55)"
                                    stroke={isSelected ? '#38bdf8' : '#475569'}
                                    strokeWidth={isSelected ? 1.5 : 1}
                                    strokeDasharray="6 4"
                                    rx="14"
                                    style={{ cursor: draggingCompId === comp.id ? 'grabbing' : 'grab' }}
                                    onPointerDown={(e) => handleComponentPointerDown(e, comp.id)}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setSelectedComponentId(comp.id);
                                    }}
                                />

                                {/* Component Title Header Pill (Drag Handle) */}
                                {(() => {
                                    const pillWidth = Math.max(120, comp.title.length * 8 + 28);
                                    return (
                                        <g
                                            id={`handle-${comp.id}`}
                                            className="component-drag-handle"
                                            transform={`translate(${-boxWidth / 2 + 16}, ${-boxHeight / 2 - 14})`}
                                            style={{ cursor: draggingCompId === comp.id ? 'grabbing' : 'grab' }}
                                            onPointerDown={(e) => handleComponentPointerDown(e, comp.id)}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setSelectedComponentId(comp.id);
                                            }}
                                        >
                                            <rect
                                                x="0"
                                                y="0"
                                                width={pillWidth}
                                                height="26"
                                                rx="6"
                                                fill="#0f172a"
                                                stroke={isSelected ? '#38bdf8' : '#475569'}
                                                strokeWidth="1.2"
                                            />
                                            <text
                                                x={pillWidth / 2}
                                                y="14"
                                                textAnchor="middle"
                                                dominantBaseline="middle"
                                                fill={isSelected ? '#38bdf8' : '#cbd5e1'}
                                                fontSize="10.5"
                                                fontWeight="600"
                                                fontFamily="'JetBrains Mono', monospace"
                                                style={{ pointerEvents: 'none', userSelect: 'none' }}
                                            >
                                                {comp.title}
                                            </text>
                                        </g>
                                    );
                                })()}

                                {/* Internal Edges */}
                                <g className="edges">
                                    {(() => {
                                        const loopOrRecurseEdges = comp.edges.filter(e => {
                                            const s = comp.nodes.find(n => n.id === e.source);
                                            const t = comp.nodes.find(n => n.id === e.target);
                                            return e.type === 'loop-back' || e.type === 'recursive' || (s && t && t.y <= s.y + 10);
                                        });

                                        return comp.edges.map((edge) => {
                                            const source = comp.nodes.find(n => n.id === edge.source);
                                            const target = comp.nodes.find(n => n.id === edge.target);
                                            if (!source || !target) return null;

                                            const isCall = edge.type === 'call';
                                            const isReturn = edge.type === 'return';
                                            const isLoopOrRec = edge.type === 'loop-back' || edge.type === 'recursive' || target.y <= source.y + 10;

                                            // Filter edges based on view mode
                                            if (flowViewMode === 'control' && (isCall || isReturn)) {
                                                return null;
                                            }

                                            const edgePoints = edge.points;
                                            const staggerIndex = Math.max(0, loopOrRecurseEdges.findIndex(e => e.id === edge.id));
                                            const path = generateEdgePath(source, target, edgePoints, comp.nodes, edge.type, staggerIndex);
                                            const isActive = isTransitionEdgeActive(source.lineNumber, source.type, target.lineNumber);

                                            let strokeColor = '#475569';
                                            let markerEnd = 'url(#arrow)';
                                            let strokeDash = 'none';

                                            if (isActive) {
                                                strokeColor = '#38bdf8';
                                                markerEnd = 'url(#arrow-active)';
                                                strokeDash = '6 4';
                                            } else if (edge.type === 'true') {
                                                strokeColor = '#10b981';
                                                markerEnd = 'url(#arrow-true)';
                                            } else if (edge.type === 'false') {
                                                strokeColor = '#ef4444';
                                                markerEnd = 'url(#arrow-false)';
                                            } else if (isLoopOrRec) {
                                                strokeColor = '#f59e0b';
                                                markerEnd = 'url(#arrow-loop)';
                                                strokeDash = '5 3';
                                            } else if (isCall) {
                                                strokeColor = '#a855f7';
                                                markerEnd = 'url(#arrow-call)';
                                                strokeDash = '5 3';
                                            }

                                            let labelX = (source.x + target.x) / 2;
                                            let labelY = (source.y + target.y) / 2;

                                            if (isLoopOrRec) {
                                                const minY = Math.min(source.y, target.y);
                                                const maxY = Math.max(source.y, target.y);
                                                let maxRight = Math.max(source.x + source.width / 2, target.x + target.width / 2);
                                                comp.nodes.forEach(n => {
                                                    if (n.y >= minY - 20 && n.y <= maxY + 20) {
                                                        maxRight = Math.max(maxRight, n.x + n.width / 2);
                                                    }
                                                });
                                                labelX = maxRight + 36 + (staggerIndex * 24);
                                                labelY = (source.y + target.y) / 2;
                                            } else if (edgePoints && edgePoints.length > 2) {
                                                const mid = Math.floor(edgePoints.length / 2);
                                                labelX = edgePoints[mid].x;
                                                labelY = edgePoints[mid].y;
                                            }

                                            let edgeOpacity = 1;
                                            if (flowViewMode === 'calls') {
                                                if (!isCall && !isReturn && !isLoopOrRec && !isActive) {
                                                    edgeOpacity = 0.25;
                                                }
                                            } else if (flowViewMode === 'mutations') {
                                                edgeOpacity = 0.35;
                                            }

                                            return (
                                                <g key={edge.id} style={{ opacity: edgeOpacity }}>
                                                    <path d={path} fill="none" stroke="#020617" strokeWidth={5} opacity={0.9} />
                                                    <motion.path
                                                        d={path}
                                                        fill="none"
                                                        stroke={strokeColor}
                                                        strokeWidth={isActive ? 2.5 : (isLoopOrRec ? 2.0 : 1.6)}
                                                        strokeDasharray={strokeDash}
                                                        strokeLinecap="round"
                                                        markerEnd={markerEnd}
                                                        animate={isActive ? { strokeDashoffset: -20 } : { strokeDashoffset: 0 }}
                                                        transition={isActive ? { duration: 1, repeat: Infinity, ease: 'linear' } : {}}
                                                    />
                                                    {edge.label && (
                                                        <g transform={`translate(${labelX}, ${labelY})`}>
                                                            <rect
                                                                x="-20"
                                                                y="-8"
                                                                width="40"
                                                                height="16"
                                                                rx="4"
                                                                fill="#0b1329"
                                                                stroke={strokeColor}
                                                                strokeWidth="1"
                                                            />
                                                            <text
                                                                textAnchor="middle"
                                                                dominantBaseline="middle"
                                                                fill={strokeColor}
                                                                fontSize="9"
                                                                fontWeight="700"
                                                                fontFamily="'JetBrains Mono', monospace"
                                                            >
                                                                {edge.label}
                                                            </text>
                                                        </g>
                                                    )}
                                                </g>
                                            );
                                        });
                                    })()}
                                </g>

                                {/* Nodes */}
                                <g className="nodes">
                                    {comp.nodes.map((node) => {
                                        const isEndNodeActive = currentStepIndex >= 0 && isFinished && node.type === 'end';
                                        const isLineActive = currentStepIndex >= 0 && currentLine > 0 && node.lineNumber === currentLine;
                                        const isActive = isEndNodeActive || isLineActive;
                                        const isSelectedNode = selectedNode?.id === node.id;
                                        const isSearchMatched = searchQuery ? node.label.toLowerCase().includes(searchQuery.toLowerCase()) : false;

                                        const execCount = node.lineNumber > 0 ? (nodeExecutionStats.get(node.lineNumber) || 0) : 0;

                                        let isDimmed = false;
                                        if (!isActive && !isSearchMatched) {
                                            if (flowViewMode === 'calls') {
                                                isDimmed = !['function', 'call', 'return', 'start', 'end'].includes(node.type);
                                            } else if (flowViewMode === 'mutations') {
                                                const rawLine = node.lineNumber > 0 ? (sourceLines[node.lineNumber - 1] || '') : '';
                                                const codeOrLabel = `${node.label} ${node.code} ${rawLine}`;
                                                const isMutation = /(^|\b)(let|const|var|int|float|double|char|String|boolean)\b|[^=!<>]=[^=]|\+\+|--/.test(codeOrLabel);
                                                isDimmed = !isMutation && node.type !== 'start' && node.type !== 'end';
                                            }
                                        }

                                        return (
                                            <FlowChartNode
                                                key={node.id}
                                                node={node}
                                                isActive={isActive || isSearchMatched}
                                                isSelected={isSelectedNode}
                                                isDimmed={isDimmed}
                                                executionCount={execCount}
                                                evaluatedValue={isActive ? activeEvaluatedValue : undefined}
                                                onSelect={handleNodeSelect}
                                                onHover={handleNodeHover}
                                            />
                                        );
                                    })}
                                </g>
                            </g>
                        );
                    })}
                </g>
            </svg>

            {/* Minimap Overlay */}
            {showMinimap && (
                <FlowChartMinimap
                    components={components}
                    positions={positions}
                    viewTransform={viewTransform}
                    svgDimensions={svgDimensions}
                    onNavigate={handleMinimapNavigate}
                />
            )}

            {/* Hover Tooltip / Detail Popover */}
            {hoveredNode && tooltipPos && (
                <div
                    style={{
                        position: 'absolute',
                        left: tooltipPos.x,
                        top: tooltipPos.y,
                        pointerEvents: 'none',
                        zIndex: 40,
                    }}
                >
                    <FlowChartNodeTooltip
                        node={hoveredNode}
                        executionCount={hoveredNode.lineNumber > 0 ? (nodeExecutionStats.get(hoveredNode.lineNumber) || 0) : 0}
                        stepIndex={currentStepIndex}
                    />
                </div>
            )}
        </div>
    );
}
