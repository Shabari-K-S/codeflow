import * as t from '@babel/types';

export class JavaClass {
    public name: string;
    public superClass: JavaClass | null;
    public methods: Map<string, t.ClassMethod>;
    public fields: Map<string, t.ClassProperty>;

    constructor(name: string, superClass: JavaClass | null = null) {
        this.name = name;
        this.superClass = superClass;
        this.methods = new Map();
        this.fields = new Map();
    }

    addMethod(method: t.ClassMethod) {
        if (t.isIdentifier(method.key)) {
            this.methods.set(method.key.name, method);
        }
    }

    addField(field: t.ClassProperty) {
        if (t.isIdentifier(field.key)) {
            this.fields.set(field.key.name, field);
        }
    }

    getMethod(name: string): t.ClassMethod | undefined {
        if (this.methods.has(name)) {
            return this.methods.get(name);
        }
        if (this.superClass) {
            return this.superClass.getMethod(name);
        }
        return undefined;
    }
}

export class JavaObject {
    public classDef: JavaClass;
    public fields: Map<string, any>;

    constructor(classDef: JavaClass) {
        this.classDef = classDef;
        this.fields = new Map();
        this.initializeFields();
    }

    private initializeFields() {
        // Initialize fields from class definition (and superclasses)
        // For simplicity, we just set them to null/0/false based on type if we had types
        // Or we rely on the interpreter to initialize them during constructor execution

        let currentClass: JavaClass | null = this.classDef;
        while (currentClass) {
            currentClass.fields.forEach((_, name) => {
                // We don't evaluate init here, the interpreter should do it
                // But for fields without init, we should set default
                this.fields.set(name, null);
            });
            currentClass = currentClass.superClass;
        }
    }

    public getField(name: string): any {
        return this.fields.get(name);
    }

    public setField(name: string, value: any) {
        this.fields.set(name, value);
    }

    public toString() {
        return `${this.classDef.name}@${Math.random().toString(16).substring(2, 8)}`;
    }
}

// Mock System.out
export const javaSystem = {
    out: {
        println: (msg: any) => {
            // This will be intercepted by the interpreter's console handling
            console.log(msg);
        },
        print: (msg: any) => {
            console.log(msg);
        }
    }
};

export const JAVA_BUILTINS = {
    'System': javaSystem
};
