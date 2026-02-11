
import { executeCode } from './core/interpreter/interpreter';

const code = `
public class Main {
    int val;
    public Main(int v) {
        this.val = v;
    }

    public static void main(String[] args) {
        Main m = new Main(10);
        System.out.println(m.val);
    }
}
`;

try {
    const result = executeCode(code, 'java');
    const lines = code.split('\n');

    console.log("Execution Steps:");
    result.steps.forEach((step, index) => {
        const content = lines[step.lineNumber - 1] || '';
        console.log(`Step ${index + 1}: Line ${step.lineNumber} -> ${content.trim()}`);
    });
    console.log("\nOutput:", result.output.join('\n'));
} catch (error) {
    console.error("Error:", error);
}
