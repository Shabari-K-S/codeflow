import * as parser from '@babel/parser';
import * as t from '@babel/types';
import { parsePythonCode } from './pythonParser.ts';
import { parseCCode } from './cParser.ts';
import { parseJavaCode } from './javaParser.ts';
import type { FlowNode, FlowEdge, FlowGraph, FlowNodeType } from '../../types';

let nodeIdCounter = 0;

function generateNodeId(): string {
    return `node_${++nodeIdCounter}`;
}

function getNodeLabel(node: t.Node, language: string = 'javascript', code: string = ''): string {
    if (t.isVariableDeclaration(node)) {
        if (node.loc && code) {
            const rawLine = code.split('\n')[node.loc.start.line - 1]?.trim().replace(/;$/, '') || '';
            if (rawLine) {
                return rawLine.length > 38 ? rawLine.slice(0, 36) + '…' : rawLine;
            }
        }
        const declarations = node.declarations
            .map(d => (t.isIdentifier(d.id) ? d.id.name : 'var'))
            .join(', ');
        return language === 'python' ? declarations : `${node.kind} ${declarations}`;
    }

    if (t.isFunctionDeclaration(node) && node.id) {
        if (language === 'python') return `def ${node.id.name}()`;
        if (language === 'c' || language === 'java') return `${node.id.name}()`;
        return `function ${node.id.name}()`;
    }

    if (t.isIfStatement(node)) {
        const condition = getCodeForNode(node.test, code);
        return language === 'python' ? `if ${condition}` : `if (${condition})`;
    }

    if (t.isForStatement(node) || t.isWhileStatement(node) || t.isDoWhileStatement(node)) {
        // While loops (and do-while) have a test condition we can show
        if (t.isWhileStatement(node)) {
            const condition = getCodeForNode(node.test, code);
            return language === 'python' ? `while ${condition}` : `while (${condition})`;
        }
        return 'loop';
    }

    if (t.isSwitchStatement(node)) {
        return 'decision'; // The switch(val) part
    }

    if (t.isSwitchCase(node)) {
        return 'decision'; // The case X: part matches or not
    }

    if (t.isBreakStatement(node)) {
        return 'process'; // Visually just a connector usually, but we can make it a node
    }

    if (t.isReturnStatement(node)) {
        if (node.argument) {
            const arg = getCodeForNode(node.argument, code);
            // Truncate if too long
            return `return ${arg.length > 42 ? arg.slice(0, 40) + '…' : arg}`;
        }
        return 'return';
    }

    if (t.isThrowStatement(node)) {
        return 'throw';
    }

    if (t.isExpressionStatement(node)) {
        const expr = node.expression;
        const isInternalHelper = t.isCallExpression(expr) && t.isIdentifier(expr.callee) && expr.callee.name.startsWith('__');
        if ((language === 'c' || isInternalHelper) && node.loc && code) {
            const rawLine = code.split('\n')[node.loc.start.line - 1]?.trim().replace(/;$/, '') || '';
            if (rawLine) {
                return rawLine.length > 38 ? rawLine.slice(0, 36) + '…' : rawLine;
            }
        }
        if (t.isCallExpression(expr)) {
            if (t.isMemberExpression(expr.callee)) {
                // Check for Python Runtime Ops mapping (__pythonRuntime.ops.xxx)
                if (t.isMemberExpression(expr.callee.object) &&
                    t.isIdentifier(expr.callee.object.property) &&
                    expr.callee.object.property.name === 'ops') {
                    // This is __pythonRuntime.ops.something(...)
                    const opName = t.isIdentifier(expr.callee.property) ? expr.callee.property.name : '';
                    const args = expr.arguments;

                    if (args.length === 2 && t.isIdentifier(args[0]) && t.isIdentifier(args[1])) {
                        const left = args[0].name;
                        const right = args[1].name;

                        switch (opName) {
                            case 'add': return `${left} + ${right}`;
                            case 'subtract': return `${left} - ${right}`;
                            case 'multiply': return `${left} * ${right}`;
                            case 'divide': return `${left} / ${right}`;
                            case 'floorDivide': return `${left} // ${right}`;
                            case 'mod': return `${left} % ${right}`;
                            case 'pow': return `${left} ** ${right}`;
                            case 'eq': return `${left} == ${right}`;
                            case 'ne': return `${left} != ${right}`;
                            case 'lt': return `${left} < ${right}`;
                            case 'lte': return `${left} <= ${right}`;
                            case 'gt': return `${left} > ${right}`;
                            case 'gte': return `${left} >= ${right}`;
                        }
                    }
                }

                // Check for Python Runtime Functions mapping (__pythonRuntime.functions.xxx)
                if (t.isMemberExpression(expr.callee.object) &&
                    t.isIdentifier(expr.callee.object.property) &&
                    expr.callee.object.property.name === 'functions') {
                    // This is __pythonRuntime.functions.something(...)
                    const funcName = t.isIdentifier(expr.callee.property) ? expr.callee.property.name : '';
                    // Display as clean Python function: print(...), range(...), etc.
                    return `${funcName}(...)`;
                }

                const obj = t.isIdentifier(expr.callee.object) ? expr.callee.object.name : '';
                const prop = t.isIdentifier(expr.callee.property) ? expr.callee.property.name : '';

                // Filter out __pythonRuntime object references
                if (obj === '__pythonRuntime') {
                    return `${prop}(...)`;
                }

                return `${obj}.${prop}()`;
            }
            if (t.isIdentifier(expr.callee)) {
                const args = expr.arguments.map(arg => getCodeForNode(arg as t.Node, code));
                const argStr = args.join(', ');
                return `${expr.callee.name}(${argStr.length > 20 ? '...' : argStr})`;
            }
        }
        if (t.isAssignmentExpression(expr)) {
            const left = getCodeForNode(expr.left as t.Node, code);
            const right = getCodeForNode(expr.right as t.Node, code);
            const label = `${left} ${expr.operator} ${right}`;
            return label.length > 30 ? `${left} ${expr.operator} ...` : label;
        }
        if (t.isUpdateExpression(expr)) {
            const arg = t.isIdentifier(expr.argument) ? expr.argument.name : 'var';
            return expr.prefix ? `${expr.operator}${arg}` : `${arg}${expr.operator}`;
        }
    }

    if (t.isTryStatement(node)) {
        return 'try';
    }

    if (t.isClassDeclaration(node) && node.id) {
        return `class ${node.id.name}`;
    }

    if (t.isClassMethod(node) && t.isIdentifier(node.key)) {
        return node.key.name;
    }

    return node.type;
}

function getNodeType(node: t.Node): FlowNodeType {
    if (t.isFunctionDeclaration(node)) return 'function';
    if (t.isIfStatement(node) || t.isSwitchStatement(node) || t.isSwitchCase(node)) return 'decision';
    if (t.isTryStatement(node)) return 'decision';
    if (t.isForStatement(node) || t.isWhileStatement(node) || t.isDoWhileStatement(node) || t.isForInStatement(node)) return 'loop';
    if (t.isReturnStatement(node)) return 'return';
    if (t.isExpressionStatement(node)) {
        const expr = node.expression;
        if (t.isCallExpression(expr)) {
            if (t.isIdentifier(expr.callee) && expr.callee.name.startsWith('__')) {
                return 'process';
            }
            return 'call';
        }
    }
    if (t.isClassDeclaration(node)) return 'process';
    if (t.isClassMethod(node)) return 'function';
    return 'process';
}

function getCodeForNode(node: t.Node, code: string): string {
    if (node.loc) {
        const lines = code.split('\n');
        const startLine = node.loc.start.line - 1;
        const endLine = node.loc.end.line - 1;
        const startCol = node.loc.start.column;
        const endCol = node.loc.end.column;

        if (startLine === endLine) {
            return lines[startLine]?.substring(startCol, endCol) || '';
        }

        // Multi-line: First line from startCol, middle lines full, last line to endCol
        const firstLine = lines[startLine]?.substring(startCol) || '';
        const lastLine = lines[endLine]?.substring(0, endCol) || '';
        const middleLines = lines.slice(startLine + 1, endLine).map(l => l.trim()).join(' ');

        return `${firstLine} ${middleLines} ${lastLine}`.replace(/\s+/g, ' ').trim().slice(0, 100);
    }
    return '';
}

export function parseCode(code: string, language: 'javascript' | 'python' | 'c' | 'java'): t.File {
    if (language === 'python') {
        return parsePythonCode(code);
    }

    if (language === 'c') {
        return parseCCode(code);
    }

    if (language === 'java') {
        return parseJavaCode(code);
    }

    return parser.parse(code, {
        sourceType: 'module',
        plugins: ['jsx', 'typescript'],
        errorRecovery: false,
    });
}

export function generateFlowGraph(ast: t.File, code: string, language: 'javascript' | 'python' | 'c' | 'java' = 'javascript'): FlowGraph {
    nodeIdCounter = 0;
    const nodes: FlowNode[] = [];
    const edges: FlowEdge[] = [];
    const variableTypeMap = new Map<string, string>();

    // Create start node
    const startNode: FlowNode = {
        id: generateNodeId(),
        type: 'start',
        label: 'Start',
        code: '',
        lineNumber: 0,
    };
    nodes.push(startNode);

    // Create end node
    const endNode: FlowNode = {
        id: generateNodeId(),
        type: 'end',
        label: 'End',
        code: '',
        lineNumber: 0,
    };

    let previousNodeId = startNode.id;
    const codeString = code;

    // Helper to extract function call identifiers from an AST node
    function extractFunctionCalls(astNode: t.Node | undefined | null): string[] {
        if (!astNode) return [];
        const calls: string[] = [];
        function traverse(node: any) {
            if (!node || typeof node !== 'object') return;
            if (t.isCallExpression(node)) {
                if (t.isIdentifier(node.callee)) {
                    calls.push(node.callee.name);
                } else if (t.isMemberExpression(node.callee) && t.isIdentifier(node.callee.property)) {
                    calls.push(node.callee.property.name);
                }
            }
            for (const key of Object.keys(node)) {
                if (key === 'loc' || key === 'leadingComments' || key === 'trailingComments') continue;
                const child = node[key];
                if (Array.isArray(child)) {
                    child.forEach(c => traverse(c));
                } else if (child && typeof child === 'object') {
                    traverse(child);
                }
            }
        }
        traverse(astNode);
        return calls;
    }

    // Track function declarations to process their bodies
    const functionBodies: { funcNode: FlowNode; body: t.Statement[]; funcName: string; isRecursive: boolean }[] = [];
    const functionMap = new Map<string, FlowNode>();

    // Process program body
    ast.program.body.forEach((statement) => {
        if (t.isFunctionDeclaration(statement) && statement.id) {
            const funcName = statement.id.name;
            const bodyStmts = t.isBlockStatement(statement.body) ? statement.body.body : [];
            const callsInFunc = bodyStmts.flatMap(s => extractFunctionCalls(s));
            const isRecursive = callsInFunc.includes(funcName);

            // Create function entry node
            const funcLabel = language === 'python'
                ? `def ${funcName}()${isRecursive ? ' 🔁' : ''}`
                : (language === 'c' || language === 'java')
                    ? `${funcName}()${isRecursive ? ' 🔁' : ''}`
                    : `function ${funcName}()${isRecursive ? ' 🔁' : ''}`;
            const funcNode: FlowNode = {
                id: generateNodeId(),
                type: 'function',
                label: funcLabel,
                code: getCodeForNode(statement, codeString),
                lineNumber: statement.loc?.start.line || 0,
                endLineNumber: statement.loc?.end.line || 0,
            };
            nodes.push(funcNode);
            functionMap.set(funcName, funcNode);

            // Store for later processing
            if (t.isBlockStatement(statement.body)) {
                functionBodies.push({ funcNode, body: statement.body.body, funcName, isRecursive });
            }
            return;
        }

        if (t.isClassDeclaration(statement) && statement.id) {
            const className = statement.id.name;

            statement.body.body.forEach((member) => {
                if (t.isClassMethod(member) && t.isIdentifier(member.key)) {
                    const methodName = member.key.name;
                    const isConstructor = methodName === 'constructor';
                    const memberBodyStmts = t.isBlockStatement(member.body) ? member.body.body : [];
                    const callsInMethod = memberBodyStmts.flatMap(s => extractFunctionCalls(s));
                    const isRecursive = callsInMethod.includes(methodName);

                    const nodeLabel = isConstructor
                        ? `new ${className}()`
                        : `${className}.${methodName}()${isRecursive ? ' 🔁' : ''}`;
                    const mapKey = isConstructor ? className : `${className}.${methodName}`;

                    const methodNode: FlowNode = {
                        id: generateNodeId(),
                        type: 'function',
                        label: nodeLabel,
                        code: getCodeForNode(member, codeString),
                        lineNumber: member.loc?.start.line || 0,
                        endLineNumber: member.loc?.end.line || 0,
                    };
                    nodes.push(methodNode);
                    functionMap.set(mapKey, methodNode);
                    functionMap.set(methodName, methodNode);

                    // Store for later processing
                    if (t.isBlockStatement(member.body)) {
                        functionBodies.push({ funcNode: methodNode, body: member.body.body, funcName: methodName, isRecursive });
                    }
                }
            });
            return;
        }

        const flowNode = processStatement(statement, codeString, nodes, edges, functionMap, variableTypeMap, undefined, language);
        if (flowNode) {
            edges.push({
                id: `edge_${previousNodeId}_${flowNode.id}`,
                source: previousNodeId,
                target: flowNode.id,
                type: 'normal',
            });

            // Check if this statement calls any declared function -> create call edge
            const calledFuncs = extractFunctionCalls(statement);
            calledFuncs.forEach(cf => {
                if (functionMap.has(cf)) {
                    const targetFunc = functionMap.get(cf)!;
                    edges.push({
                        id: `edge_call_${flowNode.id}_${targetFunc.id}`,
                        source: flowNode.id,
                        target: targetFunc.id,
                        type: 'call',
                        label: 'call',
                    });
                }
            });

            // Get the last node in any sub-structure
            previousNodeId = getLastNodeId(flowNode, nodes, edges);
        }
    });

    // In C and Java, execution implicitly begins at main()
    if ((language === 'c' || language === 'java') && functionMap.has('main')) {
        const mainNode = functionMap.get('main')!;
        if (!edges.some(e => e.target === mainNode.id && e.type === 'call')) {
            const mainCallNode: FlowNode = {
                id: generateNodeId(),
                type: 'call',
                label: language === 'java' ? 'Main.main()' : 'main()',
                code: 'main()',
                lineNumber: 0,
            };
            nodes.push(mainCallNode);
            edges.push({
                id: `edge_${previousNodeId}_${mainCallNode.id}`,
                source: previousNodeId,
                target: mainCallNode.id,
                type: 'normal',
            });
            edges.push({
                id: `edge_call_${mainCallNode.id}_${mainNode.id}`,
                source: mainCallNode.id,
                target: mainNode.id,
                type: 'call',
                label: 'call',
            });
            previousNodeId = mainCallNode.id;
        }
    }

    // Add end node
    nodes.push(endNode);
    edges.push({
        id: `edge_${previousNodeId}_${endNode.id}`,
        source: previousNodeId,
        target: endNode.id,
        type: 'normal',
    });

    // Helper to check if text contains a call to funcName
    function containsFunctionCall(text: string | undefined | null, funcName: string): boolean {
        if (!text || !funcName) return false;
        const escaped = funcName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(`\\b${escaped}\\s*\\(`, 'i');
        return regex.test(text);
    }

    // Now process function bodies
    functionBodies.forEach(({ funcNode, body, funcName, isRecursive }) => {
        const startNodeIdx = nodes.length;
        let prevId = funcNode.id;

        body.forEach((stmt, index) => {
            const stmtNode = processStatement(stmt, codeString, nodes, edges, functionMap, variableTypeMap, undefined, language);
            if (stmtNode) {
                if (canContinue(prevId, nodes)) {
                    edges.push({
                        id: `edge_${prevId}_${stmtNode.id}`,
                        source: prevId,
                        target: stmtNode.id,
                        type: index === 0 ? 'true' : 'normal',
                        label: index === 0 ? 'body' : undefined,
                    });
                }
                prevId = getLastNodeId(stmtNode, nodes, edges);

                // Check if this statement calls any other declared function -> create call edge
                const calledFuncs = extractFunctionCalls(stmt);
                calledFuncs.forEach(cf => {
                    if (cf !== funcName && functionMap.has(cf)) {
                        const targetFunc = functionMap.get(cf)!;
                        edges.push({
                            id: `edge_call_${stmtNode.id}_${targetFunc.id}`,
                            source: stmtNode.id,
                            target: targetFunc.id,
                            type: 'call',
                            label: 'call',
                        });
                    }
                });
            }
        });

        // Connect return nodes & determine exit nodes for this function
        const endNodeIdx = nodes.length;
        const handledRecursiveNodeIds = new Set<string>();
        const funcExitNodes: string[] = [];

        for (let i = startNodeIdx; i < endNodeIdx; i++) {
            const node = nodes[i];
            if (node.type === 'return') {
                const hasRecursiveCall = isRecursive && funcName && (
                    containsFunctionCall(node.code, funcName) ||
                    containsFunctionCall(node.label, funcName) ||
                    (node.code && node.code.includes(`${funcName}(`)) ||
                    (node.code && node.code.includes(`${funcName} (`))
                );

                if (hasRecursiveCall) {
                    edges.push({
                        id: `edge_recurse_${node.id}_${funcNode.id}`,
                        source: node.id,
                        target: funcNode.id,
                        type: 'recursive',
                        label: 'recurse',
                    });
                    handledRecursiveNodeIds.add(node.id);
                } else {
                    funcExitNodes.push(node.id);
                }
            }
        }

        // Only connect last statement if there are NO explicit return statements in the function body
        if (funcExitNodes.length === 0 && canContinue(prevId, nodes) && prevId !== funcNode.id) {
            const prevNode = nodes.find(n => n.id === prevId);
            if (prevNode && prevNode.type !== 'decision') {
                funcExitNodes.push(prevId);
            }
        }

        // Connect return edges from function exit nodes back to calling statements
        const callEdges = edges.filter(e => e.target === funcNode.id && e.type === 'call');
        callEdges.forEach(callEdge => {
            funcExitNodes.forEach(exitNodeId => {
                const returnEdgeId = `edge_return_${exitNodeId}_${callEdge.source}`;
                if (!edges.some(e => e.id === returnEdgeId)) {
                    edges.push({
                        id: returnEdgeId,
                        source: exitNodeId,
                        target: callEdge.source,
                        type: 'return',
                        label: 'return',
                    });
                }
            });
        });

        // Detect and link any OTHER recursive calls (non-return statements) back to funcNode
        if (isRecursive && funcName) {
            for (let i = startNodeIdx; i < endNodeIdx; i++) {
                const node = nodes[i];
                if (node.id === funcNode.id) continue;
                if (handledRecursiveNodeIds.has(node.id)) continue;
                if (containsFunctionCall(node.code, funcName) || containsFunctionCall(node.label, funcName)) {
                    edges.push({
                        id: `edge_recurse_${node.id}_${funcNode.id}`,
                        source: node.id,
                        target: funcNode.id,
                        type: 'recursive',
                        label: 'recurse',
                    });
                }
            }
        }
    });

    // Global pass: Ensure ALL nodes calling any declared function have call and return edges
    nodes.forEach(node => {
        if (node.type === 'start' || node.type === 'end' || node.type === 'function') return;
        functionMap.forEach((targetFunc, funcName) => {
            if (targetFunc.id === node.id) return;
            // Skip if node is inside targetFunc itself (recursive calls are handled separately with type: 'recursive')
            const targetStart = targetFunc.lineNumber ?? 0;
            const targetEnd = targetFunc.endLineNumber ?? 0;
            if (targetStart > 0 && targetEnd > 0 &&
                node.lineNumber >= targetStart && node.lineNumber <= targetEnd) {
                return;
            }

            const hasCall = containsFunctionCall(node.code, funcName) || containsFunctionCall(node.label, funcName);
            if (hasCall) {
                const callEdgeId = `edge_call_${node.id}_${targetFunc.id}`;
                if (!edges.some(e => e.source === node.id && e.target === targetFunc.id && e.type === 'call')) {
                    edges.push({
                        id: callEdgeId,
                        source: node.id,
                        target: targetFunc.id,
                        type: 'call',
                        label: 'call',
                    });
                }
            }
        });
    });

    // Post-process: remove useless merge nodes (only 1 incoming, 1 outgoing non-recursive edge)
    const cleanedGraph = removeUselessMergeNodes(nodes, edges);

    return {
        nodes: cleanedGraph.nodes,
        edges: cleanedGraph.edges,
        entryNodeId: startNode.id,
        exitNodeId: endNode.id,
    };
}

// Remove passthrough nodes (merge/loop exit) that only have one incoming and one outgoing edge
function removeUselessMergeNodes(nodes: FlowNode[], edges: FlowEdge[]): { nodes: FlowNode[], edges: FlowEdge[] } {
    // Find all passthrough-type nodes
    const passthroughNodes = nodes.filter(n => n.label === 'merge');

    for (const passNode of passthroughNodes) {
        // Count incoming and outgoing edges (exclude recursive/call/return edges which are informational)
        const incoming = edges.filter(e => e.target === passNode.id && e.type !== 'recursive' && e.type !== 'call' && e.type !== 'return');
        const outgoing = edges.filter(e => e.source === passNode.id && e.type !== 'recursive' && e.type !== 'call' && e.type !== 'return');

        // If passthrough node is just a passthrough (1 in, 1 out) or (1 in, 0 out), remove it
        if (incoming.length === 1 && outgoing.length <= 1) {
            const inEdge = incoming[0];
            const outEdge = outgoing[0];

            if (outEdge) {
                // Create a new edge bypassing the node
                const bypassEdge: FlowEdge = {
                    id: `edge_bypass_${inEdge.source}_${outEdge.target}`,
                    source: inEdge.source,
                    target: outEdge.target,
                    type: inEdge.type, // Keep the original edge type (e.g., 'false')
                    label: inEdge.label,
                };

                // Remove old outgoing edge
                const outEdgeIndex = edges.findIndex(e => e.id === outEdge.id);
                if (outEdgeIndex !== -1) edges.splice(outEdgeIndex, 1);

                // Add bypass edge
                edges.push(bypassEdge);

                // Update any node that had this node as a child
                for (const node of nodes) {
                    if (node.children) {
                        const idx = node.children.indexOf(passNode.id);
                        if (idx !== -1) {
                            node.children[idx] = outEdge.target;
                        }
                    }
                }
            }

            // Remove the passthrough node
            const nodeIndex = nodes.findIndex(n => n.id === passNode.id);
            if (nodeIndex !== -1) {
                nodes.splice(nodeIndex, 1);
            }

            // Remove incoming edge
            const inEdgeIndex = edges.findIndex(e => e.id === inEdge.id);
            if (inEdgeIndex !== -1) edges.splice(inEdgeIndex, 1);
        }
    }

    return { nodes, edges };
}

function canContinue(nodeId: string, nodes: FlowNode[]): boolean {
    const node = nodes.find(n => n.id === nodeId);
    // Break, continue, return, throw stop flow
    if (!node) return true;
    if (node.type === 'return') return false;
    if (node.label === 'break') return false;
    if (node.label === 'throw') return false;
    // continue?
    return true;
}

// Helper to identify internal Python nodes from filbert
function isInternalPythonNode(statement: t.Statement): boolean {
    // Filter out internal variable declarations (only those starting with __)
    if (t.isVariableDeclaration(statement)) {
        // Only filter if ALL declarations are internal
        const allInternal = statement.declarations.every(d =>
            t.isIdentifier(d.id) && d.id.name.startsWith('__')
        );
        return allInternal;
    }

    // Filter out internal if statements ONLY if they check internal variables
    // Be more conservative: only filter if the test is EXACTLY an internal identifier
    if (t.isIfStatement(statement)) {
        // Check if condition is just an internal identifier (e.g., if (__hasParams))
        if (t.isIdentifier(statement.test) && statement.test.name.startsWith('__')) {
            return true;
        }
        // Check for binary comparisons on internal variables only if left side is internal
        if (t.isBinaryExpression(statement.test) &&
            t.isIdentifier(statement.test.left) &&
            statement.test.left.name.startsWith('__')) {
            return true;
        }
    }

    // Filter out assignments to internal variables
    if (t.isExpressionStatement(statement) && t.isAssignmentExpression(statement.expression)) {
        const left = statement.expression.left;
        if (t.isIdentifier(left) && left.name.startsWith('__')) {
            return true;
        }
    }

    return false;
}

interface LoopContext {
    continueTargetId: string; // The ID to jump to for 'continue' (loop start/update)
    breakTargetId: string;    // The ID to jump to for 'break' (loop exit)
}

function processStatement(
    statement: t.Statement,
    code: string,
    nodes: FlowNode[],
    edges: FlowEdge[],
    functionMap: Map<string, FlowNode>,
    variableTypeMap: Map<string, string>,
    loopContext?: LoopContext,
    language: string = 'javascript'
): FlowNode | null {
    if (t.isEmptyStatement(statement)) return null;

    // Filter out internal Python nodes
    if (isInternalPythonNode(statement)) {
        return null;
    }

    if (t.isSwitchStatement(statement)) {
        return processSwitchStatement(statement, code, nodes, edges, functionMap, variableTypeMap, loopContext, language);
    }

    if (t.isBlockStatement(statement)) {
        let prevId: string | null = null;
        let firstNode: FlowNode | null = null;

        statement.body.forEach((stmt) => {
            const stmtNode = processStatement(stmt, code, nodes, edges, functionMap, variableTypeMap, loopContext, language);
            if (stmtNode) {
                if (!firstNode) firstNode = stmtNode;

                if (prevId && canContinue(prevId, nodes)) {
                    edges.push({
                        id: `edge_${prevId}_${stmtNode.id}`,
                        source: prevId,
                        target: stmtNode.id,
                        type: 'normal'
                    });
                }
                prevId = getLastNodeId(stmtNode, nodes, edges);
            }
        });

        // Return the first node to link FROM the previous external node
        // But what about the LAST node? The caller expects a single node returned to link TO the next external node.
        // processStatement returns specific node types. 
        // If we return the first node, the caller links to it.
        // But the caller updates 'previousNodeId' using getLastNodeId(returnValue).
        // So we need getLastNodeId to traverse down the block? 
        // Yes, getLastNodeId implementations usually walk edges.
        return firstNode;
    }

    // Handle For Loops specially (they have init/update nodes that need custom flow)
    if (t.isForStatement(statement)) {
        return processForStatement(statement, code, nodes, edges, functionMap, variableTypeMap, language);
    }

    // Handle Python For loops (ForInStatement)
    if (statement.type === 'ForInStatement' || t.isForInStatement(statement)) {
        // @ts-ignore
        return processForInStatement(statement as t.ForInStatement, code, nodes, edges, functionMap, variableTypeMap, language);
    }

    // Treat break as a process node for now, will link logic later
    if (t.isBreakStatement(statement)) {
        const node: FlowNode = {
            id: generateNodeId(),
            type: 'process',
            label: 'break',
            code: 'break;',
            lineNumber: statement.loc?.start.line || 0,
            endLineNumber: statement.loc?.end.line || 0,
        };
        nodes.push(node);

        if (loopContext) {
            edges.push({
                id: `edge_${node.id}_break_${loopContext.breakTargetId}`,
                source: node.id,
                target: loopContext.breakTargetId,
                type: 'normal', // or specific style if we want
                label: ''
            });
        }
        return node;
    }

    if (t.isContinueStatement(statement)) {
        const node: FlowNode = {
            id: generateNodeId(),
            type: 'process',
            label: 'continue',
            code: 'continue;',
            lineNumber: statement.loc?.start.line || 0,
            endLineNumber: statement.loc?.end.line || 0,
        };
        nodes.push(node);

        if (loopContext) {
            edges.push({
                id: `edge_${node.id}_continue_${loopContext.continueTargetId}`,
                source: node.id,
                target: loopContext.continueTargetId,
                type: 'loop-back', // Should look like a loop back
                label: 'repeat'
            });
        }
        return node;
    }

    if (t.isDoWhileStatement(statement)) {
        return processDoWhileStatement(statement, code, nodes, edges, functionMap, variableTypeMap, language);
    }

    if (t.isTryStatement(statement)) {
        return processTryStatement(statement, code, nodes, edges, functionMap, variableTypeMap, loopContext, language);
    }

    const node: FlowNode = {
        id: generateNodeId(),
        type: getNodeType(statement),
        label: getNodeLabel(statement, language, code),
        code: getCodeForNode(statement, code),
        lineNumber: statement.loc?.start.line || 0,

        endLineNumber: statement.loc?.end.line || 0,
    };

    nodes.push(node);

    // Update variable types if this is a declaration
    if (t.isVariableDeclaration(statement)) {
        statement.declarations.forEach(decl => {
            if (t.isIdentifier(decl.id) && decl.init && t.isNewExpression(decl.init) && t.isIdentifier(decl.init.callee)) {
                variableTypeMap.set(decl.id.name, decl.init.callee.name);
            }
        });
    }


    // Handle if statements
    if (t.isIfStatement(statement)) {
        return processIfStatement(statement, node, code, nodes, edges, functionMap, variableTypeMap, loopContext, language);
    }

    // Handle loops
    if (t.isWhileStatement(statement)) {
        return processWhileStatement(statement, node, code, nodes, edges, functionMap, variableTypeMap, language);
    }

    return node;
}

// Helper function to check if a branch terminates (returns, throws, etc.)
function branchTerminates(node: t.Statement): boolean {
    if (t.isReturnStatement(node) || t.isThrowStatement(node)) {
        return true;
    }
    if (t.isBlockStatement(node)) {
        // Check if the last statement terminates
        const lastStmt = node.body[node.body.length - 1];
        if (lastStmt) {
            return branchTerminates(lastStmt);
        }
    }
    if (t.isIfStatement(node)) {
        // Both branches must terminate
        const consequentTerminates = branchTerminates(node.consequent);
        const alternateTerminates = node.alternate ? branchTerminates(node.alternate) : false;
        return consequentTerminates && alternateTerminates;
    }
    return false;
}

function processIfStatement(
    statement: t.IfStatement,
    parentNode: FlowNode,
    code: string,
    nodes: FlowNode[],
    edges: FlowEdge[],
    functionMap: Map<string, FlowNode>,
    variableTypeMap: Map<string, string>,
    loopContext?: LoopContext,
    language: string = 'javascript'
): FlowNode {
    // Check if both branches terminate (return/throw) - if so, no merge needed
    const consequentTerminates = branchTerminates(statement.consequent);
    const alternateTerminates = statement.alternate ? branchTerminates(statement.alternate) : false;
    // If both terminate, we don't strictly need a merge node, but for visual consistency we often keep it 
    // unless we want dead ends. For now, let's keep logic simple: create merge if needed.
    // Actually, if both terminate, the merge node is unreachable.
    const needsMerge = !(consequentTerminates && alternateTerminates);

    const mergeNode: FlowNode | null = needsMerge ? {
        id: generateNodeId(),
        type: 'process',
        label: 'merge',
        code: '',
        lineNumber: statement.loc?.end.line || 0,
    } : null;

    if (mergeNode) nodes.push(mergeNode);

    // Process consequent (true branch)
    if (t.isBlockStatement(statement.consequent)) {
        let prevId = parentNode.id;
        let firstInBranch = true;

        statement.consequent.body.forEach(stmt => {
            const stmtNode = processStatement(stmt, code, nodes, edges, functionMap, variableTypeMap, loopContext, language);
            if (stmtNode) {
                if (canContinue(prevId, nodes)) {
                    edges.push({
                        id: `edge_${prevId}_${stmtNode.id}`,
                        source: prevId,
                        target: stmtNode.id,
                        type: firstInBranch ? 'true' : 'normal',
                        label: firstInBranch ? 'true' : undefined
                    });
                }
                prevId = getLastNodeId(stmtNode, nodes, edges);
                firstInBranch = false;
            }
        });

        // Loop back / Merge
        if (mergeNode && canContinue(prevId, nodes)) {
            edges.push({
                id: `edge_${prevId}_${mergeNode.id}`,
                source: prevId,
                target: mergeNode.id,
                type: 'normal',
            });
        }
    } else {
        const consequent = processStatement(statement.consequent, code, nodes, edges, functionMap, variableTypeMap, loopContext, language);
        if (consequent) {
            edges.push({
                id: `edge_${parentNode.id}_${consequent.id}`,
                source: parentNode.id,
                target: consequent.id,
                type: 'true',
                label: 'true',
            });

            const lastId = getLastNodeId(consequent, nodes, edges);
            if (mergeNode && canContinue(lastId, nodes)) {
                edges.push({
                    id: `edge_${lastId}_${mergeNode.id}`,
                    source: lastId,
                    target: mergeNode.id,
                    type: 'normal',
                });
            }
        }
    }

    // Process alternate (false branch)
    if (statement.alternate) {
        if (t.isBlockStatement(statement.alternate)) {
            let prevId = parentNode.id;
            let firstInBranch = true;

            statement.alternate.body.forEach(stmt => {
                const stmtNode = processStatement(stmt, code, nodes, edges, functionMap, variableTypeMap, loopContext, language);
                if (stmtNode) {
                    if (canContinue(prevId, nodes)) {
                        edges.push({
                            id: `edge_${prevId}_${stmtNode.id}`,
                            source: prevId,
                            target: stmtNode.id,
                            type: firstInBranch ? 'false' : 'normal',
                            label: firstInBranch ? 'false' : undefined
                        });
                    }
                    prevId = getLastNodeId(stmtNode, nodes, edges);
                    firstInBranch = false;
                }
            });

            if (mergeNode && canContinue(prevId, nodes)) {
                edges.push({
                    id: `edge_${prevId}_${mergeNode.id}`,
                    source: prevId,
                    target: mergeNode.id,
                    type: 'normal',
                });
            }
        } else {
            // Single Statement or Else If
            const alternate = processStatement(statement.alternate, code, nodes, edges, functionMap, variableTypeMap, loopContext, language);
            if (alternate) {
                // If the alternate is an IfStatement (else if), processStatement(If) returns the If node.
                // We connect Parent -> Alternate with 'false'.
                edges.push({
                    id: `edge_${parentNode.id}_${alternate.id}`,
                    source: parentNode.id,
                    target: alternate.id,
                    type: 'false',
                    label: 'false',
                });

                const lastId = getLastNodeId(alternate, nodes, edges);
                if (mergeNode && canContinue(lastId, nodes)) {
                    edges.push({
                        id: `edge_${lastId}_${mergeNode.id}`,
                        source: lastId,
                        target: mergeNode.id,
                        type: 'normal',
                    });
                }
            }
        }
    } else {
        // No else branch - connect directly to merge if it exists
        if (mergeNode) {
            edges.push({
                id: `edge_${parentNode.id}_${mergeNode.id}_false`,
                source: parentNode.id,
                target: mergeNode.id,
                type: 'false',
                label: 'false',
            });
        }
    }

    if (mergeNode) {
        parentNode.children = [mergeNode.id];
    }
    return parentNode;
}

function processForStatement(
    statement: t.ForStatement,
    code: string,
    nodes: FlowNode[],
    edges: FlowEdge[],
    functionMap: Map<string, FlowNode>,
    variableTypeMap: Map<string, string>,
    // loopContext?: LoopContext, // Not inherited, For creates a NEW context
    language: string = 'javascript'
): FlowNode {
    // 1. Definition/Init Node (Optional)
    let initNode: FlowNode | null = null;
    if (statement.init) {
        initNode = {
            id: generateNodeId(),
            type: 'process',
            label: getCodeForNode(statement.init, code),
            code: getCodeForNode(statement.init, code),
            lineNumber: statement.loc?.start.line || 0,
        };
        nodes.push(initNode);
    }

    // 2. Loop Condition Node
    const loopNode: FlowNode = {
        id: generateNodeId(),
        type: 'loop',
        label: language === 'python' ? 'for condition' : (statement.test ? `for(${getCodeForNode(statement.test, code)})` : 'for(true)'),
        code: getCodeForNode(statement, code),
        lineNumber: statement.loc?.start.line || 0,
    };
    nodes.push(loopNode);

    // Connect init to loop
    if (initNode) {
        edges.push({
            id: `edge_${initNode.id}_${loopNode.id}`,
            source: initNode.id,
            target: loopNode.id,
            type: 'normal',
        });
    }

    // 3. Exit Node
    const exitNode: FlowNode = {
        id: generateNodeId(),
        type: 'process',
        label: 'loop exit',
        code: '',
        lineNumber: statement.loc?.end.line || 0,
    };
    nodes.push(exitNode);

    // 4. Update Node (Optional)
    let updateNode: FlowNode | null = null;
    if (statement.update) {
        updateNode = {
            id: generateNodeId(),
            type: 'process',
            label: getCodeForNode(statement.update, code),
            code: getCodeForNode(statement.update, code),
            lineNumber: statement.loc?.start.line || 0,
        };
        nodes.push(updateNode);
        // Update connects back to loop
        edges.push({
            id: `edge_${updateNode.id}_${loopNode.id}_back`,
            source: updateNode.id,
            target: loopNode.id,
            type: 'loop-back',
            label: 'repeat',
        });
    } else {
        // If no update, body connects back to loop directly (handled below)
    }

    // 4. Process Body
    // Create NEW LoopContext
    const currentLoopContext: LoopContext = {
        continueTargetId: updateNode ? updateNode.id : loopNode.id, // Continue goes to update or back to loop
        breakTargetId: exitNode.id // Break goes to exit
    };

    if (t.isBlockStatement(statement.body)) {
        let prevId = loopNode.id;
        let firstInBody = true;

        statement.body.body.forEach((stmt) => {
            const stmtNode = processStatement(stmt, code, nodes, edges, functionMap, variableTypeMap, currentLoopContext, language);
            if (stmtNode) {
                // If it's the first statement, link from loopNode (true branch)
                if (firstInBody) {
                    edges.push({
                        id: `edge_${loopNode.id}_${stmtNode.id}_true`,
                        source: loopNode.id,
                        target: stmtNode.id,
                        type: 'true',
                        label: 'true'
                    });
                } else if (canContinue(prevId, nodes)) {
                    // Otherwise link from previous statement
                    edges.push({
                        id: `edge_${prevId}_${stmtNode.id}`,
                        source: prevId,
                        target: stmtNode.id,
                        type: 'normal'
                    });
                }
                prevId = getLastNodeId(stmtNode, nodes, edges);
                firstInBody = false;
            }
        });

        // Loop back logic
        if (canContinue(prevId, nodes)) {
            edges.push({
                id: `edge_${prevId}_${updateNode ? updateNode.id : loopNode.id}_loop`,
                source: prevId,
                target: updateNode ? updateNode.id : loopNode.id,
                type: updateNode ? 'normal' : 'loop-back',
            });
        }

    } else {
        // Single statement body
        const stmtNode = processStatement(statement.body, code, nodes, edges, functionMap, variableTypeMap, currentLoopContext, language);
        if (stmtNode) {
            // Loop -> Body
            edges.push({
                id: `edge_${loopNode.id}_${stmtNode.id}_true`,
                source: loopNode.id,
                target: stmtNode.id,
                type: 'true',
                label: 'true'
            });

            // Body -> Update/Loop
            const lastId = getLastNodeId(stmtNode, nodes, edges);
            if (canContinue(lastId, nodes)) {
                edges.push({
                    id: `edge_${lastId}_${updateNode ? updateNode.id : loopNode.id}_loop`,
                    source: lastId,
                    target: updateNode ? updateNode.id : loopNode.id,
                    type: updateNode ? 'normal' : 'loop-back',
                });
            }
        }
    }

    // 6. False -> Exit
    edges.push({
        id: `edge_${loopNode.id}_${exitNode.id}`,
        source: loopNode.id,
        target: exitNode.id,
        type: 'false',
        label: 'false',
    });

    // Set children for getLastNodeId to work correctly
    // Both initNode (if exists) and loopNode should point to exitNode
    // This ensures that when the caller calls getLastNodeId, it returns exitNode.id
    loopNode.children = [exitNode.id];
    if (initNode) {
        initNode.children = [exitNode.id];
    }

    // Return the entry point (Init if exists, otherwise Loop)
    return initNode || loopNode;
}

function processWhileStatement(
    statement: t.WhileStatement,
    loopNode: FlowNode,
    code: string,
    nodes: FlowNode[],
    edges: FlowEdge[],
    functionMap: Map<string, FlowNode>,
    variableTypeMap: Map<string, string>,
    // loopContext?: LoopContext, // New context
    language: string = 'javascript'
): FlowNode {
    // Create exit node for after the loop
    const exitNode: FlowNode = {
        id: generateNodeId(),
        type: 'process',
        label: 'loop exit',
        code: '',
        lineNumber: statement.loc?.end.line || 0,
    };
    nodes.push(exitNode);

    // Create NEW LoopContext for this loop
    const currentLoopContext: LoopContext = {
        continueTargetId: loopNode.id, // Continue goes back to the loop condition
        breakTargetId: exitNode.id // Break goes to the exit node
    };

    // Process loop body
    if (t.isBlockStatement(statement.body)) {
        let prevId = loopNode.id;
        let firstInBody = true;

        statement.body.body.forEach(stmt => {
            const stmtNode = processStatement(stmt, code, nodes, edges, functionMap, variableTypeMap, currentLoopContext, language);
            if (stmtNode) {
                edges.push({
                    id: `edge_${prevId}_${stmtNode.id}`,
                    source: prevId,
                    target: stmtNode.id,
                    type: firstInBody ? 'true' : 'normal',
                    label: firstInBody ? 'body' : undefined,
                });
                prevId = getLastNodeId(stmtNode, nodes, edges);
                firstInBody = false;
            }
        });

        // Loop back edge
        if (canContinue(prevId, nodes)) {
            edges.push({
                id: `edge_${prevId}_${loopNode.id}_back`,
                source: prevId,
                target: loopNode.id,
                type: 'loop-back',
                label: 'repeat',
            });
        }
    } else {
        // Single statement body
        const stmtNode = processStatement(statement.body, code, nodes, edges, functionMap, variableTypeMap, currentLoopContext, language);
        if (stmtNode) {
            edges.push({
                id: `edge_${loopNode.id}_${stmtNode.id}`,
                source: loopNode.id,
                target: stmtNode.id,
                type: 'true',
                label: 'body',
            });
            const lastId = getLastNodeId(stmtNode, nodes, edges);
            if (canContinue(lastId, nodes)) {
                edges.push({
                    id: `edge_${lastId}_${loopNode.id}_back`,
                    source: lastId,
                    target: loopNode.id,
                    type: 'loop-back',
                    label: 'repeat',
                });
            }
        }
    }

    // Exit condition edge
    edges.push({
        id: `edge_${loopNode.id}_${exitNode.id}`,
        source: loopNode.id,
        target: exitNode.id,
        type: 'false',
        label: 'false',
    });

    loopNode.children = [exitNode.id];
    return loopNode;
}

function processDoWhileStatement(
    statement: t.DoWhileStatement,
    code: string,
    nodes: FlowNode[],
    edges: FlowEdge[],
    functionMap: Map<string, FlowNode>,
    variableTypeMap: Map<string, string>,
    // loopContext?: LoopContext,
    language: string = 'javascript'
): FlowNode {
    // 1. Create Do Node (Entry/Merge point)
    const doNode: FlowNode = {
        id: generateNodeId(),
        type: 'process',
        label: 'do',
        code: 'do',
        lineNumber: statement.loc?.start.line || 0,
        endLineNumber: statement.loc?.start.line || 0,
    };
    nodes.push(doNode);

    // 2. Create Condition Node (Decision at end)
    const conditionNode: FlowNode = {
        id: generateNodeId(),
        type: 'decision',
        label: `while(${getCodeForNode(statement.test, code)})`,
        code: getCodeForNode(statement.test, code),
        lineNumber: statement.loc?.end.line || 0,
        endLineNumber: statement.loc?.end.line || 0,
    };
    nodes.push(conditionNode);

    // 3. Create Exit Node
    const exitNode: FlowNode = {
        id: generateNodeId(),
        type: 'process',
        label: 'loop exit',
        code: '',
        lineNumber: statement.loc?.end.line || 0,
    };
    nodes.push(exitNode);

    // Create NEW LoopContext for this loop
    const currentLoopContext: LoopContext = {
        continueTargetId: conditionNode.id, // Continue goes to the condition check
        breakTargetId: exitNode.id // Break goes to the exit node
    };

    // 4. Process Body
    if (t.isBlockStatement(statement.body)) {
        let prevId = doNode.id;
        let firstInBody = true;

        statement.body.body.forEach(stmt => {
            const stmtNode = processStatement(stmt, code, nodes, edges, functionMap, variableTypeMap, currentLoopContext, language);
            if (stmtNode) {
                if (canContinue(prevId, nodes)) {
                    edges.push({
                        id: `edge_${prevId}_${stmtNode.id}`,
                        source: prevId,
                        target: stmtNode.id,
                        type: firstInBody ? 'normal' : 'normal',
                        label: firstInBody ? undefined : undefined
                    });
                }
                prevId = getLastNodeId(stmtNode, nodes, edges);
                firstInBody = false;
            }
        });

        // Link Body End to Condition
        if (canContinue(prevId, nodes)) {
            edges.push({
                id: `edge_${prevId}_${conditionNode.id}`,
                source: prevId,
                target: conditionNode.id,
                type: 'normal'
            });
        }
    } else {
        // Single statement body
        const stmtNode = processStatement(statement.body, code, nodes, edges, functionMap, variableTypeMap, currentLoopContext, language);
        if (stmtNode) {
            edges.push({
                id: `edge_${doNode.id}_${stmtNode.id}`,
                source: doNode.id,
                target: stmtNode.id,
                type: 'normal'
            });
            const lastId = getLastNodeId(stmtNode, nodes, edges);
            if (canContinue(lastId, nodes)) {
                edges.push({
                    id: `edge_${lastId}_${conditionNode.id}`,
                    source: lastId,
                    target: conditionNode.id,
                    type: 'normal'
                });
            }
        }
    }

    // 5. Condition Edges
    // True -> Back to Do
    edges.push({
        id: `edge_${conditionNode.id}_${doNode.id}_back`,
        source: conditionNode.id,
        target: doNode.id,
        type: 'loop-back',
        label: 'true'
    });

    // False -> Exit
    edges.push({
        id: `edge_${conditionNode.id}_${exitNode.id}_false`,
        source: conditionNode.id,
        target: exitNode.id,
        type: 'false',
        label: 'false'
    });

    doNode.children = [exitNode.id];
    return doNode;
}

function processTryStatement(
    statement: t.TryStatement,
    code: string,
    nodes: FlowNode[],
    edges: FlowEdge[],
    functionMap: Map<string, FlowNode>,
    variableTypeMap: Map<string, string>,
    loopContext?: LoopContext,
    language: string = 'javascript'
): FlowNode {
    // 1. Try Node
    const tryNode: FlowNode = {
        id: generateNodeId(),
        type: 'decision',
        label: 'try',
        code: 'try',
        lineNumber: statement.loc?.start.line || 0,
        endLineNumber: statement.loc?.start.line || 0,
    };
    nodes.push(tryNode);

    // 2. Process Try Block
    // Connection: TryNode -> Block Start
    let tryEndId: string | null = null;

    if (t.isBlockStatement(statement.block)) {
        let prevId = tryNode.id;
        let firstInBody = true;

        statement.block.body.forEach(stmt => {
            const stmtNode = processStatement(stmt, code, nodes, edges, functionMap, variableTypeMap, loopContext, language);
            if (stmtNode) {
                if (canContinue(prevId, nodes)) {
                    edges.push({
                        id: `edge_${prevId}_${stmtNode.id}`,
                        source: prevId,
                        target: stmtNode.id,
                        type: firstInBody ? 'true' : 'normal', // 'true' implies success path
                        label: firstInBody ? 'try' : undefined
                    });
                }
                prevId = getLastNodeId(stmtNode, nodes, edges);
                firstInBody = false;
            }
        });

        // Try Block End -> Finally or After
        tryEndId = prevId;
    }

    // 3. Process Catch Clause
    let catchEndId: string | null = null;

    if (statement.handler) {
        const catchClause = statement.handler;
        const catchNode: FlowNode = {
            id: generateNodeId(),
            type: 'process',
            label: catchClause.param && t.isIdentifier(catchClause.param) ? `catch(${catchClause.param.name})` : 'catch',
            code: 'catch',
            lineNumber: catchClause.loc?.start.line || 0,
        };
        nodes.push(catchNode);

        // Link Try -> Catch (Exception path)
        edges.push({
            id: `edge_${tryNode.id}_${catchNode.id}_error`,
            source: tryNode.id,
            target: catchNode.id,
            type: 'false', // 'false' implies error/exception
            label: 'error'
        });

        // Catch Body
        if (t.isBlockStatement(catchClause.body)) {
            let prevId = catchNode.id;
            // let firstInBody = true; // Not strictly needed if catchNode is the start

            catchClause.body.body.forEach(stmt => {
                const stmtNode = processStatement(stmt, code, nodes, edges, functionMap, variableTypeMap, loopContext, language);
                if (stmtNode) {
                    if (canContinue(prevId, nodes)) {
                        edges.push({
                            id: `edge_${prevId}_${stmtNode.id}`,
                            source: prevId,
                            target: stmtNode.id,
                            type: 'normal'
                        });
                    }
                    prevId = getLastNodeId(stmtNode, nodes, edges);
                }
            });
            catchEndId = prevId;
        }
    }

    // 4. Process Finally Block
    let finallyStartId: string | null = null;
    let finallyEndId: string | null = null;

    if (statement.finalizer) {
        const finallyBlock = statement.finalizer;
        const finallyNode: FlowNode = {
            id: generateNodeId(),
            type: 'process',
            label: 'finally',
            code: 'finally',
            lineNumber: finallyBlock.loc?.start.line || 0,
        };
        nodes.push(finallyNode);
        finallyStartId = finallyNode.id;

        let prevId = finallyNode.id;
        if (t.isBlockStatement(finallyBlock)) {
            finallyBlock.body.forEach(stmt => {
                const stmtNode = processStatement(stmt, code, nodes, edges, functionMap, variableTypeMap, loopContext, language);
                if (stmtNode) {
                    if (canContinue(prevId, nodes)) {
                        edges.push({
                            id: `edge_${prevId}_${stmtNode.id}`,
                            source: prevId,
                            target: stmtNode.id,
                            type: 'normal'
                        });
                    }
                    prevId = getLastNodeId(stmtNode, nodes, edges);
                }
            });
        }
        finallyEndId = prevId;
    }

    // 5. Create afterNode (end try) - AFTER all other nodes so it appears at the end
    const afterNode: FlowNode = {
        id: generateNodeId(),
        type: 'process',
        label: 'end try',
        code: '',
        lineNumber: statement.loc?.end.line || 0,
    };
    nodes.push(afterNode);

    // 6. Connect Ends
    const nextStepId = finallyStartId || afterNode.id;

    // Connect Try Body End -> Next
    if (tryEndId && canContinue(tryEndId, nodes)) {
        edges.push({
            id: `edge_${tryEndId}_${nextStepId}_tryend`,
            source: tryEndId,
            target: nextStepId,
            type: 'normal'
        });
    }

    // Connect Catch Body End -> Next
    if (catchEndId && canContinue(catchEndId, nodes)) {
        edges.push({
            id: `edge_${catchEndId}_${nextStepId}_catchend`,
            source: catchEndId,
            target: nextStepId,
            type: 'normal'
        });
    }

    // Connect Finally End -> After
    if (finallyEndId && finallyStartId && canContinue(finallyEndId, nodes)) {
        // If finally exists, it flows to 'afterNode'.
        edges.push({
            id: `edge_${finallyEndId}_${afterNode.id}`,
            source: finallyEndId,
            target: afterNode.id,
            type: 'normal'
        });
    }

    // If no finally, try/catch already linked to afterNode (as nextStepId).

    tryNode.children = [afterNode.id];
    return tryNode;
}

function processSwitchStatement(
    statement: t.SwitchStatement,
    code: string,
    nodes: FlowNode[],
    edges: FlowEdge[],
    functionMap: Map<string, FlowNode>,
    variableTypeMap: Map<string, string>,
    loopContext?: LoopContext,
    language: string = 'javascript'
): FlowNode {
    // 1. Create Switch Node
    const switchNode: FlowNode = {
        id: generateNodeId(),
        type: 'decision',
        label: `switch(${statement.discriminant.type === 'Identifier' ? statement.discriminant.name : '...'})`,
        code: getCodeForNode(statement, code),
        lineNumber: statement.loc?.start.line || 0,
        endLineNumber: statement.loc?.end.line || 0,
    };
    nodes.push(switchNode);

    // 2. Create Merge Node (Exit point)
    const mergeNode: FlowNode = {
        id: generateNodeId(),
        type: 'process',
        label: 'merge',
        code: '',
        lineNumber: statement.loc?.end.line || 0,
    };
    nodes.push(mergeNode);

    let prevCaseCheckId = switchNode.id;
    // let prevCaseBodyLastId: string | null = null; // Detect fallthrough later

    // 3. Process Cases
    statement.cases.forEach((caseClause, index) => {
        // Create Case Check Node
        const caseLabel = caseClause.test ?
            `case ${getCodeForNode(caseClause.test, code)}` :
            'default';

        const caseCheckNode: FlowNode = {
            id: generateNodeId(),
            type: 'decision',
            label: caseLabel,
            code: getCodeForNode(caseClause, code),
            lineNumber: caseClause.loc?.start.line || 0,
        };
        nodes.push(caseCheckNode);

        // Connect previous check to this case (false/next)
        edges.push({
            id: `edge_${prevCaseCheckId}_${caseCheckNode.id}`,
            source: prevCaseCheckId,
            target: caseCheckNode.id,
            type: index === 0 ? 'normal' : 'false',
            label: index === 0 ? undefined : 'next'
        });

        // 4. Process Case Body
        let bodyPrevId = caseCheckNode.id;
        let isFirstStmt = true;

        if (caseClause.consequent.length > 0) {
            caseClause.consequent.forEach(stmt => {
                const stmtNode = processStatement(stmt, code, nodes, edges, functionMap, variableTypeMap, loopContext, language);
                if (stmtNode) {
                    // Match found -> Enter body
                    if (canContinue(bodyPrevId, nodes)) {
                        if (isFirstStmt) {
                            edges.push({
                                id: `edge_${caseCheckNode.id}_${stmtNode.id}_match`,
                                source: caseCheckNode.id,
                                target: stmtNode.id,
                                type: 'true',
                                label: 'match'
                            });
                        } else {
                            edges.push({
                                id: `edge_${bodyPrevId}_${stmtNode.id}`,
                                source: bodyPrevId,
                                target: stmtNode.id,
                                type: 'normal'
                            });
                        }
                    }
                    bodyPrevId = getLastNodeId(stmtNode, nodes, edges);
                    isFirstStmt = false;
                }
            });

            // Handle break/fallthrough
            if (canContinue(bodyPrevId, nodes)) {
                // Fallthrough to next case? Or just end here if no more fallthrough logic
                // If the last statement was NOT a break, we technically fall through
                // but for visualization, linking to next case body is complex without knowing it ahead.
                // Simple version: Link to merge node if valid
                // Actually, correct flow is fallthrough to next case's body start.
                // prevCaseBodyLastId = bodyPrevId;
            } else {
                // It was a break or return
                if (getLastNodeLabel(bodyPrevId, nodes) === 'break') {
                    edges.push({
                        id: `edge_${bodyPrevId}_${mergeNode.id}`,
                        source: bodyPrevId,
                        target: mergeNode.id,
                        type: 'normal',
                    });
                }
                // prevCaseBodyLastId = null;
            }
        } else {
            // Empty case (e.g. case 1: case 2: ...)
            // Fallthrough intention
            // prevCaseBodyLastId = caseCheckNode.id;
        }

        prevCaseCheckId = caseCheckNode.id;

        // Handle Fallthrough from previous case
        // (Wait, logic above tracks current body exit. How to link NEXT case?
        // We need to link prevCaseBodyLastId to the START of this case's body... or this case's match?
        // Typically code flows into the body.
        // Simplified: Flow into the start of this block or Merge if empty?)
    });

    // Final default/no-match path connects where?
    // If last case logic didn't match, we exit switch.
    edges.push({
        id: `edge_${prevCaseCheckId}_${mergeNode.id}_nomatch`,
        source: prevCaseCheckId,
        target: mergeNode.id,
        type: 'false',
        label: 'exit'
    });

    switchNode.children = [mergeNode.id];
    return switchNode;
}

function getLastNodeLabel(nodeId: string, nodes: FlowNode[]): string {
    const n = nodes.find(n => n.id === nodeId);
    return n ? n.label : '';
}

function getLastNodeId(node: FlowNode, _nodes: FlowNode[], _edges: FlowEdge[]): string {
    // If this node has children (like if/loop), return the merge/exit node
    if (node.children && node.children.length > 0) {
        return node.children[node.children.length - 1];
    }
    return node.id;
}

function processForInStatement(
    statement: t.ForInStatement,
    code: string,
    nodes: FlowNode[],
    edges: FlowEdge[],
    functionMap: Map<string, FlowNode>,
    variableTypeMap: Map<string, string>,

    // loopContext?: LoopContext,
    language: string = 'javascript'
): FlowNode {
    // 1. Loop Node
    const loopNode: FlowNode = {
        id: generateNodeId(),
        type: 'loop',
        label: `for ${t.isIdentifier(statement.left) ? statement.left.name : 'var'} in ...`, // Simplified label
        code: getCodeForNode(statement, code),
        lineNumber: statement.loc?.start.line || 0,
    };

    // Attempt to get better label: "for i in range(5)"
    // Since 'right' might be complex, we just try to grab code snippet if possible
    if (statement.loc) {
        // getCodeForNode returns specific lines.
        // We might want to construct label manually if we want "for i in iter"
        const leftCode = t.isIdentifier(statement.left) ? statement.left.name : 'var';
        const rightCode = getCodeForNode(statement.right as t.Node, code);
        loopNode.label = `for ${leftCode} in ${rightCode}`;
    }

    nodes.push(loopNode);

    // 2. Exit Node
    const exitNode: FlowNode = {
        id: generateNodeId(),
        type: 'process',
        label: 'loop exit',
        code: '',
        lineNumber: statement.loc?.end.line || 0,
    };
    nodes.push(exitNode);

    // 3. Process Body

    // Create NEW LoopContext for this loop
    const currentLoopContext: LoopContext = {
        continueTargetId: loopNode.id, // Continue goes to back to loop
        breakTargetId: exitNode.id // Break goes to exit
    };

    if (t.isBlockStatement(statement.body)) {
        let prevId = loopNode.id;
        let firstInBody = true;

        statement.body.body.forEach(stmt => {
            const stmtNode = processStatement(stmt, code, nodes, edges, functionMap, variableTypeMap, currentLoopContext, language);
            if (stmtNode) {
                if (canContinue(prevId, nodes)) {
                    edges.push({
                        id: `edge_${prevId}_${stmtNode.id}`,
                        source: prevId,
                        target: stmtNode.id,
                        type: firstInBody ? 'true' : 'normal',
                        label: firstInBody ? 'next' : undefined,
                    });
                }
                prevId = getLastNodeId(stmtNode, nodes, edges);
                firstInBody = false;
            }
        });

        // Loop back logic
        if (canContinue(prevId, nodes)) {
            edges.push({
                id: `edge_${prevId}_${loopNode.id}_back`,
                source: prevId,
                target: loopNode.id,
                type: 'loop-back',
                label: 'repeat',
            });
        }
    } else {
        const stmtNode = processStatement(statement.body, code, nodes, edges, functionMap, variableTypeMap, currentLoopContext, language);
        if (stmtNode) {
            edges.push({
                id: `edge_${loopNode.id}_${stmtNode.id}`,
                source: loopNode.id,
                target: stmtNode.id,
                type: 'true',
                label: 'next',
            });

            const lastId = getLastNodeId(stmtNode, nodes, edges);
            if (canContinue(lastId, nodes)) {
                edges.push({
                    id: `edge_${lastId}_${loopNode.id}_back`,
                    source: lastId,
                    target: loopNode.id,
                    type: 'loop-back',
                    label: 'repeat',
                });
            }
        }
    }

    // Connect Loop False -> Exit
    edges.push({
        id: `edge_${loopNode.id}_${exitNode.id}_exit`,
        source: loopNode.id,
        target: exitNode.id,
        type: 'false',
        label: 'done',
    });

    loopNode.children = [exitNode.id];
    return loopNode;
}
