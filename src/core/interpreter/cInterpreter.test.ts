import { describe, it, expect } from 'vitest';
import { executeCode as interpreter } from './interpreter';
import { parseCode, generateFlowGraph } from '../parser/parser';
import { CODE_EXAMPLES } from '../../data/examples';

const C_BUILTINS = [
    'printf', 'puts', 'putchar', 'getchar', 'malloc', 'calloc', 'free', 'sizeof',
    'abs', 'sqrt', 'pow', 'sin', 'cos', 'tan', 'log', 'exp', 'floor', 'ceil',
    'round', 'exit', 'atoi', 'atof', 'strlen', 'strcmp', 'console', 'Math', 'Array'
];



describe('C Interpreter Memory & Structs', () => {

    it('should allocate and free memory (malloc/free)', () => {
        const code = `
            int main() {
                int* p = malloc(4);
                *p = 42;
                free(p);
                return 0;
            }
        `;

        const trace = interpreter(code, 'c');
        expect(trace.hasError).toBe(false);

        // Find step where *p = 42 happened (allocation active)
        // Find step where free(p) happened (memory freed)

        // This test requires step.code to be populated, which we might not be doing fully yet?
        // interpreter.ts:695 code: '', // We'll fill this from the source
        // Ah, createStep sets code to empty string currently! I should fix that if I want to debug by code.
        // But I can check memory state at different steps.

        // Check final reference to memory
        // At the end, heap should be empty or freed.
        const lastStep = trace.steps[trace.steps.length - 1];
        expect(lastStep.memory).toBeDefined();
        if (lastStep.memory) {
            const heap = lastStep.memory.heap;
            // Should have 1 block that is freed
            expect(heap.length).toBeGreaterThan(0);
            const block = heap[heap.length - 1];
            expect(block.isAllocated).toBe(false);
        }
    });

    it('should handle struct definition and allocation', () => {
        const code = `
            struct Point {
                int x;
                int y;
            };
            
            int main() {
                struct Point* p = malloc(sizeof(struct Point));
                p->x = 10;
                p->y = 20;
                return p->x + p->y;
            }
        `;

        const trace = interpreter(code, 'c');
        expect(trace.hasError).toBe(false);

        // Check structDefs in state? Interpreter doesn't return state directly, only trace.
        // But we can check memory snapshot.
        const lastStep = trace.steps[trace.steps.length - 1];
        if (lastStep.memory) {
            const heap = lastStep.memory.heap;
            // CMemory malloc (direct) doesn't know struct type, so it might be 'void*' or similar
            // But we can check size.
            // Also if we use parser transform for 'struct Point p;', it uses __allocStruct which sets type.
            // Here we use malloc.
            const block = heap.find(b => b.size === 8);
            expect(block).toBeDefined();
            if (block) {
                expect(block.size).toBe(8); // 2 ints
                // Data might be raw bytes or array. CMemory uses DataView or similar?
                // CMemory uses Uint8Array usually, but my mock implementation used `any[]` or similar?
                // Let's check CMemory implementation.
            }
        }
    });

    it('should handle linked list (pointers to structs)', () => {
        const code = `
            struct Node {
                int value;
                struct Node* next;
            };
            
            int main() {
                struct Node* head = malloc(sizeof(struct Node));
                head->value = 1;
                
                struct Node* second = malloc(sizeof(struct Node));
                second->value = 2;
                
                head->next = second;
                
                return head->next->value;
            }
        `;
        const trace = interpreter(code, 'c');
        expect(trace.hasError).toBe(false);
    });

    it('should never expose C built-in functions in step.variables while keeping user variables like sum/min/max/log', () => {
        const code = `
            #include <stdio.h>
            #define BONUS 5

            int main() {
                const int min = 2;
                int max = 10;
                int sum = min + max + BONUS;
                int log = sum * 2;
                bool ok = true;
                printf("sum=%d, log=%d\\n", sum, log);
                return 0;
            }
        `;
        const trace = interpreter(code, 'c');
        expect(trace.hasError).toBe(false);
        expect(trace.output.join('\n')).toContain('sum=17, log=34');

        for (const step of trace.steps) {
            const names = step.variables.map(v => v.name);
            for (const builtin of C_BUILTINS) {
                if (builtin === 'log') continue; // shadowed by user variable below
                expect(names).not.toContain(builtin);
            }
            // Also verify printf/puts/malloc specifically never leak
            expect(names).not.toContain('printf');
            expect(names).not.toContain('puts');
            expect(names).not.toContain('putchar');
            expect(names).not.toContain('getchar');
            expect(names).not.toContain('malloc');
        }

        // Before user `int log` is declared (first step), `log` builtin must not appear either
        expect(trace.steps[0].variables.map(v => v.name)).not.toContain('log');

        const printStep = trace.steps.find(s => s.code.includes('printf'));
        expect(printStep).toBeDefined();
        const varMap = new Map(printStep!.variables.map(v => [v.name, v]));
        expect(varMap.get('min')?.value).toBe(2);
        expect(varMap.get('max')?.value).toBe(10);
        expect(varMap.get('sum')?.value).toBe(17);
        expect(varMap.get('log')?.value).toBe(34);
        expect(varMap.get('ok')?.value).toBe(true);
    });

    it('should execute c-dynamic-memory cleanly with freed heap, int block type, pointer format, and sum variable', () => {
        const example = CODE_EXAMPLES.find(e => e.id === 'c-dynamic-memory')!;
        expect(example).toBeDefined();

        const trace = interpreter(example.code, 'c');
        expect(trace.hasError).toBe(false);
        expect(trace.output.join('\n')).toContain('Total Sum: 150');

        // Confirm built-ins never leak on any step
        for (const step of trace.steps) {
            for (const builtin of C_BUILTINS) {
                expect(step.variables.map(v => v.name)).not.toContain(builtin);
            }
        }

        const returnStep = trace.steps[trace.steps.length - 1];
        const arrVar = returnStep.variables.find(v => v.name === 'arr');
        const sumVar = returnStep.variables.find(v => v.name === 'sum');
        expect(arrVar).toEqual({ name: 'arr', value: '0x1000', type: 'pointer' });
        expect(sumVar?.value).toBe(150);

        expect(returnStep.memory?.heap.length).toBe(1);
        expect(returnStep.memory?.heap[0].isAllocated).toBe(false);
        expect(returnStep.memory?.heap[0].type).toBe('int');
    });

    it('should swap caller variables via pointers in c-pointer-swap example', () => {
        const example = CODE_EXAMPLES.find(e => e.id === 'c-pointer-swap')!;
        expect(example).toBeDefined();

        const trace = interpreter(example.code, 'c');
        expect(trace.hasError).toBe(false);
        const output = trace.output.join('\n');
        expect(output).toContain('Before: a = 42, b = 99');
        expect(output).toContain('After:  a = 99, b = 42');

        const afterPrintStep = trace.steps.find(s => s.code.includes('After:'));
        expect(afterPrintStep).toBeDefined();
        const aVar = afterPrintStep!.variables.find(v => v.name === 'a');
        const bVar = afterPrintStep!.variables.find(v => v.name === 'b');
        expect(aVar?.value).toBe(99);
        expect(bVar?.value).toBe(42);
    });

    it('should support compound assignments on arrays, dereferenced pointers, structs, and pointer arithmetic', () => {
        const code = `
            struct Box {
                int val;
            };
            int main() {
                int *arr = (int*)malloc(3 * sizeof(int));
                arr[0] = 10;
                arr[0] += 5;
                *(arr + 1) = 20;
                int *p = arr + 1;
                *p *= 2;
                struct Box *b = (struct Box*)malloc(sizeof(struct Box));
                b->val = 7;
                b->val += 3;
                printf("%d %d %d\\n", arr[0], arr[1], b->val);
                free(arr);
                free(b);
                return 0;
            }
        `;
        const trace = interpreter(code, 'c');
        expect(trace.hasError).toBe(false);
        expect(trace.output.join('\n')).toContain('15 40 10');

        const finalHeap = trace.steps[trace.steps.length - 1].memory?.heap || [];
        expect(finalHeap.every(b => !b.isAllocated)).toBe(true);
    });

    it('should generate clean C flowcharts with source line numbers, condition labels, main() entry call, and no __assign_* leaks', () => {
        const memExample = CODE_EXAMPLES.find(e => e.id === 'c-dynamic-memory')!;
        const fibExample = CODE_EXAMPLES.find(e => e.id === 'c-fibonacci')!;
        const swapExample = CODE_EXAMPLES.find(e => e.id === 'c-pointer-swap')!;

        for (const example of [memExample, fibExample, swapExample]) {
            const ast = parseCode(example.code, 'c');
            const graph = generateFlowGraph(ast, example.code, 'c');

            const startNode = graph.nodes.find(n => n.type === 'start')!;
            const mainEntry = graph.nodes.find(n => n.type === 'function' && n.label.startsWith('main()'))!;
            expect(startNode).toBeDefined();
            expect(mainEntry).toBeDefined();

            // Must connect Start -> main() call -> main() function body
            const callEdgeToMain = graph.edges.find(e => e.target === mainEntry.id && e.type === 'call');
            expect(callEdgeToMain).toBeDefined();

            // No raw internal intrinsics (__assign_index, __assign_deref, etc.)
            for (const node of graph.nodes) {
                expect(node.label).not.toContain('__assign_');
                expect(node.label).not.toContain('__deref');
                expect(node.label).not.toContain('__index');
            }
        }

        // Check line numbers and loop/condition labels specifically
        const memAst = parseCode(memExample.code, 'c');
        const memGraph = generateFlowGraph(memAst, memExample.code, 'c');
        const loopNodes = memGraph.nodes.filter(n => n.type === 'loop');
        expect(loopNodes.some(n => n.label === 'for(i < n)')).toBe(true);
        const printfNode = memGraph.nodes.find(n => n.label.includes('printf'));
        expect(printfNode?.lineNumber).toBeGreaterThan(0);

        const fibAst = parseCode(fibExample.code, 'c');
        const fibGraph = generateFlowGraph(fibAst, fibExample.code, 'c');
        const ifNode = fibGraph.nodes.find(n => n.type === 'decision');
        expect(ifNode?.label).toBe('if (n <= 1)');
    });

});
