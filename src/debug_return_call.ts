
import { executeCode } from './core/interpreter/interpreter';

const code = `
public class Main {
    static int bar() {
        return 42;
    }
    
    static int foo() {
        return 1 + bar();
    }

    public static void main(String[] args) {
        int x = foo();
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
        console.log(`Step ${index + 1}: Line ${step.lineNumber} -> ${content.trim()}`);
    });
} catch (error) {
    console.error("Error:", error);
}
