import type { FlowNode, FlowEdge } from '../../types';

export const NODE_WIDTH = 140;
export const NODE_HEIGHT = 46;
export const HORIZONTAL_SPACING = 160;
export const VERTICAL_SPACING = 70;

export interface LayoutNode extends FlowNode {
    x: number;
    y: number;
    width: number;
    height: number;
    column: number;
    row: number;
}

export interface FlowComponent {
    id: string; // ID of the first node or similar stable ID
    nodes: LayoutNode[];
    edges: FlowEdge[]; // internal edges
    x: number;
    y: number;
    width: number;
    height: number;
    title: string;
}

// (Duplicate dagre layout removed)


// Remove passthrough nodes by redirecting edges around them
export function removeMergeNodes(nodes: FlowNode[], edges: FlowEdge[]): { nodes: FlowNode[], edges: FlowEdge[] } {
    // Identify passthrough nodes to remove
    const isPassthrough = (n: FlowNode) => {
        const l = n.label.toLowerCase().trim();
        return l === 'merge' || l === 'loop exit' || l === '.' || l === '';
    };

    const passthroughIds = new Set(nodes.filter(isPassthrough).map(n => n.id));

    if (passthroughIds.size === 0) {
        return { nodes, edges };
    }

    // Build edge maps - include ALL edge types except call/recursive
    const outEdgeMap = new Map<string, FlowEdge>();
    edges.forEach(e => {
        if (e.type !== 'call' && e.type !== 'recursive') {
            // Only store first outgoing edge per node (for bypass)
            if (!outEdgeMap.has(e.source)) {
                outEdgeMap.set(e.source, e);
            }
        }
    });

    // Find final target for a passthrough node (follow chains)
    // Returns target ID and whether any edge in the chain was a loop-back
    function getFinalTarget(nodeId: string, visited: Set<string>): { target: string, isLoopBack: boolean } | null {
        if (visited.has(nodeId)) return null; // Cycle
        visited.add(nodeId);

        const outEdge = outEdgeMap.get(nodeId);
        if (!outEdge) return null;

        // Check if this hop is a loop-back
        const isCurrentLoopBack = outEdge.type === 'loop-back';

        if (passthroughIds.has(outEdge.target)) {
            const result = getFinalTarget(outEdge.target, visited);
            if (result) {
                return {
                    target: result.target,
                    isLoopBack: isCurrentLoopBack || result.isLoopBack
                };
            }
            return null;
        }
        return { target: outEdge.target, isLoopBack: isCurrentLoopBack };
    }

    // Determine which nodes can be removed (have valid final targets)
    const removableIds = new Set<string>();
    const resolvedTargets = new Map<string, { target: string, isLoopBack: boolean }>();

    for (const nodeId of passthroughIds) {
        const result = getFinalTarget(nodeId, new Set());
        if (result) {
            removableIds.add(nodeId);
            resolvedTargets.set(nodeId, result);
        }
    }

    if (removableIds.size === 0) {
        return { nodes, edges };
    }

    // Create bypass edges
    const newEdges: FlowEdge[] = [];
    const edgesToRemove = new Set<string>();
    const createdBypasses = new Set<string>(); // Prevent duplicates

    for (const nodeId of removableIds) {
        const resolved = resolvedTargets.get(nodeId)!;

        // Find all edges coming INTO this node
        const incoming = edges.filter(e => e.target === nodeId && e.type !== 'call' && e.type !== 'recursive');

        for (const inEdge of incoming) {
            // Skip if source is also being removed
            if (removableIds.has(inEdge.source)) {
                edgesToRemove.add(inEdge.id);
                continue;
            }

            // Include type and label in key to preserve distinct edges (e.g. True AND False paths)
            const bypassKey = `${inEdge.source}:${resolved.target}:${inEdge.type}:${inEdge.label}`;

            if (!createdBypasses.has(bypassKey)) {
                createdBypasses.add(bypassKey);

                // Preserve loop-back type!
                // If the incoming, outgoing, or chain was a loop-back, the new edge must be a loop-back
                // to avoid creating cycles in the DAG layout.
                let newType = inEdge.type;
                if ((!newType || newType === 'normal') && resolved.isLoopBack) {
                    newType = 'loop-back';
                }

                newEdges.push({
                    id: `bypass_${inEdge.source}_${resolved.target}_${inEdge.type}`,
                    source: inEdge.source,
                    target: resolved.target,
                    type: newType,
                    label: inEdge.label,
                });
            }
            edgesToRemove.add(inEdge.id);
        }

        // Remove outgoing edges from this node (using our map is safer/faster)
        const outEdge = outEdgeMap.get(nodeId);
        if (outEdge) edgesToRemove.add(outEdge.id);
    }

    return {
        nodes: nodes.filter(n => !removableIds.has(n.id)),
        edges: [...edges.filter(e => !edgesToRemove.has(e.id)), ...newEdges],
    };
}


// Robust Layout: Internal Component Layout (Dagre)
import dagre from 'dagre';

function calculateNodeWidth(node: FlowNode): number {
    if (node.type === 'start' || node.type === 'end') return 124;
    const labelStr = node.label || node.code || '';
    const extraPadding = node.type === 'decision' ? 88 : 64;
    const estWidth = Math.ceil(labelStr.length * 7.4) + extraPadding;
    return Math.max(176, Math.min(380, estWidth));
}

export function layoutComponent(nodes: FlowNode[], edges: FlowEdge[]): LayoutNode[] {
    if (nodes.length === 0) return [];

    const g = new dagre.graphlib.Graph();
    g.setGraph({
        rankdir: 'TB',
        nodesep: 50,
        ranksep: 56,
        edgesep: 10,
        marginx: 20,
        marginy: 20,
        ranker: 'network-simplex'
    });
    g.setDefaultEdgeLabel(() => ({}));

    // Add nodes with dynamic widths
    nodes.forEach(node => {
        const w = calculateNodeWidth(node);
        g.setNode(node.id, {
            width: w,
            height: NODE_HEIGHT,
            label: node.label
        });
    });

    // Add edges
    edges.forEach(edge => {
        let weight = 1;
        let minlen = 1;

        if (edge.type === 'true') weight = 5;
        if (edge.type === 'loop-back' || edge.type === 'recursive') {
            weight = 0;
            minlen = 2;
        }

        g.setEdge(edge.source, edge.target, {
            weight,
            minlen,
            label: edge.type,
            // Custom data to pass through Dagre
            edgeObj: edge
        });
    });

    dagre.layout(g);

    // Update nodes with positions
    // AND capture edge control points

    // Edges with points need to be updated in the original array reference if possible, 
    // or we return them? 
    // The current signature returns LayoutNode[].
    // Ideally we should return { nodes: LayoutNode[], edges: FlowEdge[] } or update edges in place.
    // Since we pass `edges` object references, we can attach points to them.

    edges.forEach(edge => {
        const dagreEdge = g.edge(edge.source, edge.target);
        if (dagreEdge && dagreEdge.points) {
            // Attach points to the edge object (requires updating FlowEdge type or adding dynamic prop)
            (edge as any).points = dagreEdge.points;
        }
    });

    return nodes.map(n => {
        const node = g.node(n.id);
        return {
            ...n,
            x: node.x,
            y: node.y,
            width: node.width,
            height: node.height,
            column: 0,
            row: 0
        };
    });
}

// Global Layout: Vertical Stacking of Components
export function identifyComponents(inputNodes: FlowNode[], inputEdges: FlowEdge[]): FlowComponent[] {
    if (inputNodes.length === 0) return [];

    // Remove merge nodes
    const { nodes, edges } = removeMergeNodes(inputNodes, inputEdges);

    // 1. Group nodes into "Scopes" (ignoring calls, recursions, and returns)
    const neighbors = new Map<string, string[]>();
    nodes.forEach(n => neighbors.set(n.id, []));
    edges.forEach(e => {
        if (e.type !== 'call' && e.type !== 'recursive' && e.type !== 'return') {
            neighbors.get(e.source)?.push(e.target);
            neighbors.get(e.target)?.push(e.source);
        }
    });

    const components: string[][] = [];
    const visited = new Set<string>();

    nodes.forEach(node => {
        if (!visited.has(node.id)) {
            const component: string[] = [];
            const queue = [node.id];
            visited.add(node.id);

            while (queue.length > 0) {
                const current = queue.shift()!;
                component.push(current);
                neighbors.get(current)?.forEach(neighbor => {
                    if (!visited.has(neighbor)) {
                        visited.add(neighbor);
                        queue.push(neighbor);
                    }
                });
            }
            components.push(component);
        }
    });

    // 2. Layout each component independently
    const flowComponents: FlowComponent[] = [];

    // Sort: Start Node containing component FIRST, then functions
    components.sort((a, b) => {
        const aStart = a.some(id => nodes.find(n => n.id === id)?.type === 'start');
        const bStart = b.some(id => nodes.find(n => n.id === id)?.type === 'start');
        if (aStart) return -1;
        if (bStart) return 1;
        return 0;
    });

    let currentOffsetX = 0;
    // Spacing between component scope boxes
    const padding = 140;

    components.forEach(componentIds => {
        const componentNodes = nodes.filter(n => componentIds.includes(n.id));
        const componentEdges = edges.filter(e => componentIds.includes(e.source) && componentIds.includes(e.target));

        const layout = layoutComponent(componentNodes, componentEdges);
        if (layout.length === 0) return;

        // Calculate bounding box centered at 0,0 locally
        const minX = Math.min(...layout.map(n => n.x - n.width / 2));
        const maxX = Math.max(...layout.map(n => n.x + n.width / 2));
        const minY = Math.min(...layout.map(n => n.y - n.height / 2));
        const maxY = Math.max(...layout.map(n => n.y + n.height / 2));

        const width = maxX - minX;
        const height = maxY - minY;

        // Center locally
        const centerX = (minX + maxX) / 2;
        const centerY = (minY + maxY) / 2;

        layout.forEach(n => {
            n.x -= centerX;
            n.y -= centerY;
        });

        // Adjust edge points to match the center offset!
        componentEdges.forEach(edge => {
            if ((edge as any).points) {
                (edge as any).points = (edge as any).points.map((p: any) => ({
                    x: p.x - centerX,
                    y: p.y - centerY
                }));
            }
        });

        const title = determineTitle(componentNodes);

        // Position Horizontally (Side-by-Side)
        // All components positioned with top at Y=0
        // Dynamic routing handles any relative position when dragged
        const yOffset = height / 2;

        flowComponents.push({
            id: componentNodes[0].id,
            nodes: layout,
            edges: componentEdges,
            x: currentOffsetX + width / 2,
            y: yOffset,
            width,
            height,
            title
        });

        currentOffsetX += width + padding;
    });

    return flowComponents;
}

function determineTitle(nodes: FlowNode[]): string {
    const startNode = nodes.find(n => n.type === 'start');
    if (startNode) return 'Main Execution';

    const funcNode = nodes.find(n => n.type === 'function');
    if (funcNode) {
        const isRec = funcNode.label.includes('🔁');
        const name = funcNode.label.replace('function ', '').replace('def ', '').replace('()', '').replace('🔁', '').trim();
        if (name.includes('.')) return `Method: ${name}${isRec ? ' (Recursive 🔄)' : ''}`;
        return `Function: ${name}${isRec ? ' (Recursive 🔄)' : ''}`;
    }
    return 'Sub-process';
}


// Helper: Build SVG Path from Orthogonal Points with Quadratic Rounded Corners
export function buildOrthogonalSvgPath(points: { x: number; y: number }[], r = 8): string {
    if (points.length < 2) return '';
    if (points.length === 2) {
        const p0 = points[0];
        const p1 = points[1];
        if (Math.abs(p0.x - p1.x) > 2 && Math.abs(p0.y - p1.y) > 2) {
            const midY = (p0.y + p1.y) / 2;
            const midPoints = [
                p0,
                { x: p0.x, y: midY },
                { x: p1.x, y: midY },
                p1
            ];
            return buildOrthogonalSvgPath(midPoints, r);
        }
        return `M ${p0.x} ${p0.y} L ${p1.x} ${p1.y}`;
    }

    let d = `M ${points[0].x} ${points[0].y}`;

    for (let i = 1; i < points.length - 1; i++) {
        const prev = points[i - 1];
        const curr = points[i];
        const next = points[i + 1];

        const dx1 = curr.x - prev.x;
        const dy1 = curr.y - prev.y;
        const len1 = Math.hypot(dx1, dy1);

        const dx2 = next.x - curr.x;
        const dy2 = next.y - curr.y;
        const len2 = Math.hypot(dx2, dy2);

        if (len1 < 1 || len2 < 1) {
            d += ` L ${curr.x} ${curr.y}`;
            continue;
        }

        const cornerR = Math.min(r, len1 / 2, len2 / 2);

        const startCornerX = curr.x - (dx1 / len1) * cornerR;
        const startCornerY = curr.y - (dy1 / len1) * cornerR;

        const endCornerX = curr.x + (dx2 / len2) * cornerR;
        const endCornerY = curr.y + (dy2 / len2) * cornerR;

        d += ` L ${startCornerX} ${startCornerY}`;
        d += ` Q ${curr.x} ${curr.y}, ${endCornerX} ${endCornerY}`;
    }

    const last = points[points.length - 1];
    d += ` L ${last.x} ${last.y}`;

    return d;
}

// Helper: Convert arbitrary points (e.g. Dagre) to strictly orthogonal segments
export function orthogonalizePoints(points: { x: number; y: number }[]): { x: number; y: number }[] {
    if (points.length < 2) return points;

    const result: { x: number; y: number }[] = [points[0]];

    for (let i = 1; i < points.length; i++) {
        const prev = result[result.length - 1];
        const curr = points[i];

        const dx = curr.x - prev.x;
        const dy = curr.y - prev.y;

        if (Math.abs(dx) <= 2) {
            result.push({ x: prev.x, y: curr.y });
        } else if (Math.abs(dy) <= 2) {
            result.push({ x: curr.x, y: prev.y });
        } else {
            const midY = (prev.y + curr.y) / 2;
            result.push({ x: prev.x, y: midY });
            result.push({ x: curr.x, y: midY });
            result.push({ x: curr.x, y: curr.y });
        }
    }

    return result;
}

// Generate Edge Path
export function generateEdgePath(
    source: LayoutNode,
    target: LayoutNode,
    edgePoints?: { x: number, y: number }[], // Optional points from Dagre
    compNodes?: LayoutNode[],
    edgeType?: string,
    staggerIndex: number = 0
): string {
    const isLoopOrRecurse = edgeType === 'loop-back' || edgeType === 'recursive' || target.y <= source.y + 10;

    // --- CASE 1: Loop-back or Recursive Edges -> Orthogonal Side Clearance Channel ---
    if (isLoopOrRecurse) {
        const minY = Math.min(source.y, target.y);
        const maxY = Math.max(source.y, target.y);
        let maxRight = Math.max(source.x + source.width / 2, target.x + target.width / 2);

        if (compNodes && compNodes.length > 0) {
            compNodes.forEach(n => {
                if (n.y >= minY - 20 && n.y <= maxY + 20) {
                    maxRight = Math.max(maxRight, n.x + n.width / 2);
                }
            });
        }

        const sideX = maxRight + 36 + (staggerIndex * 24);
        const startX = source.x + source.width / 2;
        const startY = source.y;
        const endX = target.x + target.width / 2;
        const endY = target.y;

        const pts = [
            { x: startX, y: startY },
            { x: sideX, y: startY },
            { x: sideX, y: endY },
            { x: endX, y: endY }
        ];

        return buildOrthogonalSvgPath(pts, 8);
    }

    // --- CASE 2: Decision Node Branches ("true" / "false") ---
    if (source.type === 'decision' || edgeType === 'true' || edgeType === 'false') {
        if (edgeType === 'false') {
            const startX = source.x + source.width / 2;
            const startY = source.y;
            const clearX = Math.max(source.x + source.width / 2 + 32, target.x);
            const endX = target.x;
            const endY = target.y - target.height / 2;

            const pts = [
                { x: startX, y: startY },
                { x: clearX, y: startY },
                { x: clearX, y: endY },
                { x: endX, y: endY }
            ];
            return buildOrthogonalSvgPath(pts, 8);
        } else if (edgeType === 'true') {
            const startX = source.x;
            const startY = source.y + source.height / 2;
            const endX = target.x;
            const endY = target.y - target.height / 2;

            if (Math.abs(startX - endX) < 4) {
                return `M ${startX} ${startY} L ${endX} ${endY}`;
            }

            const midY = (startY + endY) / 2;
            const pts = [
                { x: startX, y: startY },
                { x: startX, y: midY },
                { x: endX, y: midY },
                { x: endX, y: endY }
            ];
            return buildOrthogonalSvgPath(pts, 8);
        }
    }

    // --- CASE 3: Internal Edges using Dagre Points ---
    if (edgePoints && edgePoints.length > 0) {
        const orthPoints = orthogonalizePoints(edgePoints);
        return buildOrthogonalSvgPath(orthPoints, 8);
    }

    // --- CASE 4: Standard Fallback ---
    return generateEdgePathLegacy(source, target);
}

// Fallback routing
function generateEdgePathLegacy(
    source: LayoutNode,
    target: LayoutNode
): string {
    const startX = source.x;
    const startY = source.y + source.height / 2;
    const endX = target.x;
    const endY = target.y - target.height / 2;

    if (Math.abs(startX - endX) < 4) {
        return `M ${startX} ${startY} L ${endX} ${endY}`;
    }

    const midY = (startY + endY) / 2;
    const pts = [
        { x: startX, y: startY },
        { x: startX, y: midY },
        { x: endX, y: midY },
        { x: endX, y: endY }
    ];

    return buildOrthogonalSvgPath(pts, 8);
}

// Dedicated clean orthogonal routing for cross-component edges (e.g. function calls & returns between Main and Function scopes)
export function generateCrossComponentEdgePath(
    source: { x: number; y: number; width: number; height: number },
    target: { x: number; y: number; width: number; height: number },
    edgeType?: string,
    staggerIndex: number = 0
): { path: string; labelX: number; labelY: number } {
    const sourceRight = source.x + source.width / 2;
    const sourceLeft = source.x - source.width / 2;
    const targetRight = target.x + target.width / 2;
    const targetLeft = target.x - target.width / 2;

    const isCall = edgeType === 'call';
    const isReturn = edgeType === 'return';

    // Calculate vertical offset for target connection point to prevent horizontal segment overlaps
    const yOffsetDirection = (staggerIndex % 2 === 0 ? 1 : -1);
    const yOffsetMagnitude = Math.floor((staggerIndex + 1) / 2) * 16;
    const targetYOffset = yOffsetDirection * yOffsetMagnitude;

    // Target is to the right of source (e.g. Call from Main to Function scope)
    if (targetLeft >= sourceRight - 60 || isCall) {
        const startX = sourceRight;
        const startY = source.y;
        const endX = targetLeft;
        const endY = target.y + targetYOffset;

        const midX = (startX + endX) / 2 + 12 + (staggerIndex * 24);
        const pts = [
            { x: startX, y: startY },
            { x: midX, y: startY },
            { x: midX, y: endY },
            { x: endX, y: endY }
        ];

        const path = buildOrthogonalSvgPath(pts, 8);
        const labelX = Math.min(startX + 30, midX - 10);
        const labelY = startY;
        return { path, labelX, labelY };
    }

    // Target is to the left of source (e.g. Return from Function scope back to Main)
    if (sourceLeft >= targetRight - 60 || isReturn) {
        const startX = sourceLeft;
        const startY = source.y;
        const endX = targetRight;
        const endY = target.y + targetYOffset;

        const midX = (startX + endX) / 2 - 12 - (staggerIndex * 24);
        const pts = [
            { x: startX, y: startY },
            { x: midX, y: startY },
            { x: midX, y: endY },
            { x: endX, y: endY }
        ];

        const path = buildOrthogonalSvgPath(pts, 8);
        const labelX = Math.max(startX - 30, midX + 10);
        const labelY = startY;
        return { path, labelX, labelY };
    }

    // Vertical stacking cross-component
    if (target.y >= source.y) {
        const startX = source.x;
        const startY = source.y + source.height / 2;
        const endX = target.x;
        const endY = target.y - target.height / 2;

        const midY = (startY + endY) / 2 + (staggerIndex * 16);
        const pts = [
            { x: startX, y: startY },
            { x: startX, y: midY },
            { x: endX, y: midY },
            { x: endX, y: endY }
        ];

        const path = buildOrthogonalSvgPath(pts, 8);
        const labelX = (startX + endX) / 2;
        const labelY = midY;
        return { path, labelX, labelY };
    } else {
        const startX = source.x;
        const startY = source.y - source.height / 2;
        const endX = target.x;
        const endY = target.y + target.height / 2;

        const midY = (startY + endY) / 2 - (staggerIndex * 16);
        const pts = [
            { x: startX, y: startY },
            { x: startX, y: midY },
            { x: endX, y: midY },
            { x: endX, y: endY }
        ];

        const path = buildOrthogonalSvgPath(pts, 8);
        const labelX = (startX + endX) / 2;
        const labelY = midY;
        return { path, labelX, labelY };
    }
}

