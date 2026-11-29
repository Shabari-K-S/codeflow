import { describe, it, expect, beforeEach } from 'vitest';
import { useStore } from './store';

describe('useStore execute (Run button)', () => {
    beforeEach(() => {
        useStore.setState({
            code: '',
            language: 'javascript',
            breakpoints: new Set<number>(),
            flowGraph: null,
            parseError: null,
            trace: null,
            currentStepIndex: -1,
            playbackState: 'idle',
            speed: 1,
            runCount: 0,
            runOutput: null,
            runError: null,
        });
    });

    it('should execute code directly into runOutput without touching flowchart or trace state across languages', () => {
        const samples: Array<{ lang: 'javascript' | 'python' | 'c' | 'java'; code: string; expected: string }> = [
            {
                lang: 'javascript',
                code: 'let x = 21;\nconsole.log("JS:", x * 2);',
                expected: 'JS: 42',
            },
            {
                lang: 'python',
                code: 'x = 21\nprint("PY:", x * 2)',
                expected: 'PY: 42',
            },
            {
                lang: 'c',
                code: '#include <stdio.h>\nint main() {\n    int x = 21;\n    printf("C: %d\\n", x * 2);\n    return 0;\n}',
                expected: 'C: 42',
            },
            {
                lang: 'java',
                code: 'public class Main {\n    public static void main(String[] args) {\n        int x = 21;\n        System.out.println("Java: " + (x * 2));\n    }\n}',
                expected: 'Java: 42',
            },
        ];

        samples.forEach(({ lang, code, expected }, idx) => {
            useStore.setState({ language: lang, code, flowGraph: null, trace: null, currentStepIndex: -1, playbackState: 'idle' });
            useStore.getState().execute();

            const state = useStore.getState();
            expect(state.flowGraph).toBeNull();
            expect(state.parseError).toBeNull();
            expect(state.trace).toBeNull();
            expect(state.currentStepIndex).toBe(-1);
            expect(state.playbackState).toBe('idle');
            expect(state.runError).toBeNull();
            expect(state.runOutput?.join('\n')).toContain(expected);
            expect(state.runCount).toBe(idx + 1);
        });
    });

    it('should preserve exact flowchart and step position when Run is clicked after visualize() and stepping', () => {
        useStore.setState({
            language: 'javascript',
            code: 'let a = 1;\nconsole.log("first");\nlet b = 2;\nconsole.log("second");',
        });

        useStore.getState().visualize();
        useStore.getState().stepForward();
        const beforeRun = useStore.getState();
        const savedFlowGraph = beforeRun.flowGraph;
        const savedTrace = beforeRun.trace;
        const savedStepIndex = beforeRun.currentStepIndex;
        const savedPlayback = beforeRun.playbackState;

        useStore.getState().execute();
        const afterRun = useStore.getState();
        expect(afterRun.flowGraph).toBe(savedFlowGraph);
        expect(afterRun.trace).toBe(savedTrace);
        expect(afterRun.currentStepIndex).toBe(savedStepIndex);
        expect(afterRun.playbackState).toBe(savedPlayback);
        expect(afterRun.runOutput).toEqual(['first', 'second']);
        expect(afterRun.runError).toBeNull();
        expect(afterRun.runCount).toBe(1);
    });

    it('should clear runOutput when stepping, playing, resetting, or re-visualizing', () => {
        useStore.setState({
            language: 'javascript',
            code: 'let a = 1;\nlet b = 2;\nconsole.log(a + b);',
        });

        useStore.getState().visualize();
        useStore.getState().execute();
        expect(useStore.getState().runOutput).toEqual(['3']);

        useStore.getState().stepForward();
        expect(useStore.getState().runOutput).toBeNull();

        useStore.getState().execute();
        expect(useStore.getState().runOutput).toEqual(['3']);
        useStore.getState().play();
        expect(useStore.getState().runOutput).toBeNull();

        useStore.getState().execute();
        expect(useStore.getState().runOutput).toEqual(['3']);
        useStore.getState().reset();
        expect(useStore.getState().runOutput).toBeNull();
    });

    it('should capture runError cleanly without modifying flowGraph or parseError', () => {
        useStore.setState({
            language: 'javascript',
            code: 'let ok = 1;',
        });
        useStore.getState().visualize();
        const savedFlowGraph = useStore.getState().flowGraph;

        useStore.setState({ code: 'let x = ;' });
        useStore.getState().execute();

        const state = useStore.getState();
        expect(state.runError).toBeTruthy();
        expect(state.runOutput).toEqual([]);
        expect(state.runCount).toBe(1);
        expect(state.parseError).toBeNull();
        expect(state.flowGraph).toBe(savedFlowGraph);
    });
});
