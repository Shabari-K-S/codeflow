
import { executeCode } from './core/interpreter/interpreter';

const code = `
def bar():
    return 42

def foo():
    return bar()

x = foo()
print(x)
`;

try {
    const result = executeCode(code, 'python');

    console.log("Execution Steps:");
    result.steps.forEach((step, index) => {
        console.log(`Step ${index + 1}: Line ${step.lineNumber}`);
    });
} catch (error) {
    console.error("Error:", error);
}
