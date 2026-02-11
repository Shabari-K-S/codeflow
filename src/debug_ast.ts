
import { parseJavaCode } from './core/parser/javaParser';

const code = `
public class Main {
    int val;
    public Main(int v) {
        this.val = v;
    }
}
`;

try {
    const ast = parseJavaCode(code);
    console.log(JSON.stringify(ast, (key, value) => {
        if (key === 'loc' || key === 'start' || key === 'end') return undefined; // Hide loc for clarity of structure
        return value;
    }, 2));
} catch (error) {
    console.error("Error:", error);
}
