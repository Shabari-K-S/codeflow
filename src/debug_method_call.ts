
import { executeCode } from './core/interpreter/interpreter';

const code = `
public class Main {
    int bar() {
        return 42;
    }
    
    int foo() {
        return this.bar();
    }

    public static void main(String[] args) {
        Main m = new Main();
        int x = m.foo();
        System.out.println(x);
    }
}
`;

try {
    const result = executeCode(code, 'java');
    const lines = code.split('\n');

    console.log("Execution Steps:");
    result.steps.forEach((step, index) => {
        const content = lines[step.lineNumber - 1] || '';
        console.log(`Step ${index + 1}:`, JSON.stringify(step));
    });
} catch (error) {
    console.error("Error:", error);
}
