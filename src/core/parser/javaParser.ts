import { parse, BaseJavaCstVisitorWithDefaults } from "java-parser";
import * as t from '@babel/types';

// Extend the Visitor to convert CST to Babel AST
export class JavaToBabelVisitor extends BaseJavaCstVisitorWithDefaults {
    constructor() {
        super();
        this.validateVisitor();
    }

    // Compilation Unit -> Program
    compilationUnit(ctx: any) {
        const body: t.Statement[] = [];

        // Handle OrdinaryCompilationUnit
        if (ctx.ordinaryCompilationUnit) {
            const ordinary = this.visit(ctx.ordinaryCompilationUnit[0]);
            if (ordinary) {
                if (Array.isArray(ordinary)) {
                    body.push(...ordinary);
                } else {
                    body.push(ordinary);
                }
            }
        }

        return t.file(t.program(body, [], "module"), [], null);
    }

    // AST Location Helper
    private getLoc(ctx: any): t.SourceLocation {
        let startLine = Infinity;
        let startColumn = Infinity;
        let endLine = -Infinity;
        let endColumn = -Infinity;

        Object.values(ctx).forEach((value: any) => {
            if (Array.isArray(value)) {
                value.forEach(item => {
                    // Token
                    if (item.image !== undefined && item.startLine !== undefined) {
                        if (item.startLine < startLine) {
                            startLine = item.startLine;
                            startColumn = item.startColumn;
                        }
                        if (item.endLine > endLine) {
                            endLine = item.endLine;
                            endColumn = item.endColumn;
                        } else if (item.endLine === endLine) {
                            endColumn = Math.max(endColumn, item.endColumn);
                        }
                    }
                    // CstNode
                    else if (item.location) {
                        if (item.location.startLine < startLine) {
                            startLine = item.location.startLine;
                            startColumn = item.location.startColumn;
                        }
                        if (item.location.endLine > endLine) {
                            endLine = item.location.endLine;
                            endColumn = item.location.endColumn;
                        } else if (item.location.endLine === endLine) {
                            endColumn = Math.max(endColumn, item.location.endColumn);
                        }
                    }
                });
            }
        });

        if (startLine === Infinity) return null as any;

        return {
            start: { line: startLine, column: startColumn, index: 0 },
            end: { line: endLine, column: endColumn, index: 0 },
            filename: '',
            identifierName: undefined
        } as unknown as t.SourceLocation;
    }

    private addLoc<T extends t.Node>(node: T, ctx: any): T {
        if (!node) return node;
        node.loc = this.getLoc(ctx);
        if (node.loc) {
            node.start = 0; // Babel types usually have these but we can skip if not needed by interpreter
            node.end = 0;
        }
        return node;
    }

    ordinaryCompilationUnit(ctx: any) {
        const body: t.Statement[] = [];
        // Ignore package declaration for now
        // Ignore imports for now

        if (ctx.typeDeclaration) {
            ctx.typeDeclaration.forEach((decl: any) => {
                const stmt = this.visit(decl);
                if (stmt) body.push(stmt);
            });
        }
        return body;
    }

    methodBody(ctx: any) {
        if (ctx.block) {
            return this.visit(ctx.block);
        }
        // Empty block needs loc too if possible, but ctx might be empty
        // If ctx has methodBody, we can use it
        return this.addLoc(t.blockStatement([]), ctx);
    }

    block(ctx: any) {
        const statements: t.Statement[] = [];
        if (ctx.blockStatements) {
            // blockStatements -> blockStatement*
            const stmts = this.visit(ctx.blockStatements);
            statements.push(...stmts);
        }
        return this.addLoc(t.blockStatement(statements), ctx);
    }

    typeDeclaration(ctx: any) {
        if (ctx.classDeclaration) {
            return this.visit(ctx.classDeclaration[0]);
        }
        return null;
    }

    classDeclaration(ctx: any) {
        if (ctx.normalClassDeclaration) {
            return this.visit(ctx.normalClassDeclaration[0]);
        }
        return null; // Enum, Record, Interface not supported yet
    }

    normalClassDeclaration(ctx: any) {
        // classModifier? class Identifier typeParameters? superclass? superinterfaces? classBody
        const name = ctx.typeIdentifier[0].children.Identifier[0].image;
        const id = t.identifier(name);

        const body = this.visit(ctx.classBody[0]);

        return this.addLoc(t.classDeclaration(id, null, body, []), ctx);
    }

    typeIdentifier(ctx: any) {
        return t.identifier(ctx.Identifier[0].image);
    }

    classBody(ctx: any) {
        const body: (t.ClassMethod | t.ClassProperty)[] = [];
        if (ctx.classBodyDeclaration) {
            ctx.classBodyDeclaration.forEach((decl: any) => {
                const member = this.visit(decl);
                if (member) {
                    if (Array.isArray(member)) {
                        body.push(...member);
                    } else {
                        body.push(member);
                    }
                }
            });
        }
        return t.classBody(body);
    }

    classBodyDeclaration(ctx: any) {
        if (ctx.classMemberDeclaration) {
            return this.visit(ctx.classMemberDeclaration[0]);
        }
        if (ctx.constructorDeclaration) {
            return this.visit(ctx.constructorDeclaration[0]);
        }
        return null;
    }

    constructorDeclaration(ctx: any) {
        // constructorModifier? constructorDeclarator throws? constructorBody
        const declarator = this.visit(ctx.constructorDeclarator[0]);
        const body = this.visit(ctx.constructorBody[0]);

        return this.addLoc(t.classMethod(
            'constructor',
            t.identifier('constructor'), // In Babel we use 'constructor'
            declarator.params,
            body,
            false,
            false
        ), ctx);
    }

    constructorDeclarator(ctx: any) {
        // typeParameters? simpleTypeName ( formalParameterList? )
        const params = ctx.formalParameterList ? this.visit(ctx.formalParameterList[0]) : [];
        return { params };
    }

    constructorBody(ctx: any) {
        // { explicitConstructorInvocation? blockStatements? }
        const statements = ctx.blockStatements ? this.visit(ctx.blockStatements[0]) : [];
        return this.addLoc(t.blockStatement(statements), ctx);
    }

    classMemberDeclaration(ctx: any) {
        if (ctx.methodDeclaration) {
            return this.visit(ctx.methodDeclaration[0]);
        }
        if (ctx.fieldDeclaration) {
            return this.visit(ctx.fieldDeclaration[0]);
        }
        return null;
    }

    fieldDeclaration(ctx: any) {
        // fieldModifier? unannType variableDeclaratorList ;
        // We need to map this to ClassProperty
        // But variableDeclaratorList can have multiple variables

        // For simplicity, let's assume one for now or handle list
        // TODO: Handle types

        const declarations = this.visit(ctx.variableDeclaratorList);
        const properties: t.ClassProperty[] = [];

        declarations.forEach((decl: any) => {
            // decl is { id: Identifier, init: Expression | null }
            const prop = t.classProperty(decl.id, decl.init, null, null);
            properties.push(prop);
        });

        return properties;
    }

    variableDeclaratorList(ctx: any) {
        const declarators: any[] = [];
        ctx.variableDeclarator.forEach((d: any) => {
            declarators.push(this.visit(d));
        });
        return declarators;
    }

    variableDeclarator(ctx: any) {
        const id = this.visit(ctx.variableDeclaratorId[0]);
        let init = null;
        if (ctx.variableInitializer) {
            init = this.visit(ctx.variableInitializer[0]);
        }
        return { id, init };
    }

    variableDeclaratorId(ctx: any) {
        return t.identifier(ctx.Identifier[0].image);
    }

    variableInitializer(ctx: any) {
        if (ctx.expression) {
            return this.visit(ctx.expression[0]);
        }
        if (ctx.arrayInitializer) {
            return this.visit(ctx.arrayInitializer[0]);
        }
        return this.addLoc(t.nullLiteral(), ctx);
    }

    arrayInitializer(ctx: any) {
        const elements: t.Expression[] = [];
        if (ctx.variableInitializerList) {
            const listCtx = ctx.variableInitializerList[0].children;
            if (listCtx.variableInitializer) {
                listCtx.variableInitializer.forEach((initNode: any) => {
                    elements.push(this.visit(initNode));
                });
            }
        }
        return this.addLoc(t.arrayExpression(elements), ctx);
    }

    methodDeclaration(ctx: any) {
        // methodModifier? methodHeader methodBody
        const header = this.visit(ctx.methodHeader[0]);
        const body = this.visit(ctx.methodBody[0]);

        const method = t.classMethod(
            'method',
            header.id,
            header.params,
            body,
            false,
            header.isStatic // We need to check modifiers
        );

        // Check for static modifier in methodModifier
        if (ctx.methodModifier) {
            ctx.methodModifier.forEach((mod: any) => {
                if (mod.children.Static) {
                    method.static = true;
                }
            });
        }

        return this.addLoc(method, ctx);
    }

    methodHeader(ctx: any) {
        // result methodDeclarator throws?
        // OR typeParameters annotation* result methodDeclarator throws?
        const declarator = this.visit(ctx.methodDeclarator[0]);
        return {
            id: declarator.id,
            params: declarator.params,
            isStatic: false // Checked in methodDeclaration
        };
    }

    methodDeclarator(ctx: any) {
        // Identifier ( formalParameterList? ) dims?
        const id = t.identifier(ctx.Identifier[0].image);
        let params: t.Identifier[] = [];
        if (ctx.formalParameterList) {
            params = this.visit(ctx.formalParameterList[0]);
        }
        return { id, params };
    }

    formalParameterList(ctx: any) {
        const params: t.Identifier[] = [];
        if (ctx.formalParameter) {
            ctx.formalParameter.forEach((p: any) => {
                params.push(this.visit(p));
            });
        }
        return params;
    }

    formalParameter(ctx: any) {
        if (ctx.variableParaRegularParameter) {
            return this.visit(ctx.variableParaRegularParameter[0]);
        }
        if (ctx.variableArityParameter) {
            return this.visit(ctx.variableArityParameter[0]);
        }
        return t.identifier('unknown_param');
    }

    variableParaRegularParameter(ctx: any) {
        return this.visit(ctx.variableDeclaratorId[0]);
    }

    variableArityParameter(ctx: any) {
        return t.identifier(ctx.Identifier[0].image);
    }



    blockStatements(ctx: any) {
        const stmts: t.Statement[] = [];
        if (ctx.blockStatement) {
            ctx.blockStatement.forEach((s: any) => {
                const stmt = this.visit(s);
                if (stmt) stmts.push(stmt);
            });
        }
        return stmts;
    }

    blockStatement(ctx: any) {
        if (ctx.localVariableDeclarationStatement) {
            return this.visit(ctx.localVariableDeclarationStatement);
        }
        if (ctx.statement) {
            return this.visit(ctx.statement);
        }
        return null;
    }

    localVariableDeclarationStatement(ctx: any) {
        const decl = this.visit(ctx.localVariableDeclaration);
        return decl;
    }

    localVariableDeclaration(ctx: any) {
        // variableModifier? localVariableType variableDeclaratorList
        const declarators = this.visit(ctx.variableDeclaratorList);
        const babelDeclarators = declarators.map((d: any) =>
            t.variableDeclarator(d.id, d.init)
        );
        return this.addLoc(t.variableDeclaration('let', babelDeclarators), ctx);
    }

    statement(ctx: any) {
        if (ctx.statementWithoutTrailingSubstatement) {
            return this.visit(ctx.statementWithoutTrailingSubstatement);
        }
        if (ctx.ifStatement) {
            return this.visit(ctx.ifStatement);
        }
        if (ctx.whileStatement) {
            return this.visit(ctx.whileStatement);
        }
        if (ctx.forStatement) {
            return this.visit(ctx.forStatement);
        }
        return null;
    }

    statementWithoutTrailingSubstatement(ctx: any) {
        if (ctx.block) return this.visit(ctx.block);
        if (ctx.expressionStatement) return this.visit(ctx.expressionStatement);
        if (ctx.returnStatement) return this.visit(ctx.returnStatement[0]);
        return null; // Empty statement (;)
    }

    ifStatement(ctx: any) {
        const test = this.visit(ctx.expression[0]);
        const consequent = this.visit(ctx.statement[0]);
        let alternate = null;
        if (ctx.Else && ctx.statement.length > 1) {
            alternate = this.visit(ctx.statement[1]);
        }
        return this.addLoc(t.ifStatement(test, consequent, alternate), ctx);
    }

    whileStatement(ctx: any) {
        const test = this.visit(ctx.expression[0]);
        const body = this.visit(ctx.statement[0]);
        return this.addLoc(t.whileStatement(test, body), ctx);
    }

    forStatement(ctx: any) {
        if (ctx.basicForStatement) return this.visit(ctx.basicForStatement[0]);
        return null;
    }

    basicForStatement(ctx: any) {
        let init: t.VariableDeclaration | t.Expression | null = null;
        if (ctx.forInit) {
            const forInitCtx = ctx.forInit[0].children;
            if (forInitCtx.localVariableDeclaration) {
                init = this.visit(forInitCtx.localVariableDeclaration[0]);
            } else if (forInitCtx.statementExpressionList) {
                const exprs = forInitCtx.statementExpressionList[0].children.statementExpression.map((e: any) => this.visit(e));
                init = exprs.length === 1 ? exprs[0] : t.sequenceExpression(exprs);
            }
        }
        const test = ctx.expression ? this.visit(ctx.expression[0]) : null;
        let update: t.Expression | null = null;
        if (ctx.forUpdate) {
            const exprs = ctx.forUpdate[0].children.statementExpressionList[0].children.statementExpression.map((e: any) => this.visit(e));
            update = exprs.length === 1 ? exprs[0] : t.sequenceExpression(exprs);
        }
        const body = this.visit(ctx.statement[0]);
        return this.addLoc(t.forStatement(init, test, update, body), ctx);
    }

    returnStatement(ctx: any) {
        const argument = ctx.expression ? this.visit(ctx.expression[0]) : null;
        return this.addLoc(t.returnStatement(argument), ctx);
    }

    expressionStatement(ctx: any) {
        const expr = this.visit(ctx.statementExpression[0]);
        // Wrap in ExpressionStatement and add loc
        return this.addLoc(t.expressionStatement(expr), ctx);
    }

    statementExpression(ctx: any) {
        // Assignment, Pre/Post Inc/Dec, MethodInvocation, ClassInstanceCreation
        return this.visit(ctx.expression[0]);
    }

    expression(ctx: any) {
        // ternaryExpression, lambdaExpression
        // For simplicity, mapping to conditional or directly to binary/unary
        if (ctx.ternaryExpression) { // Check real name
            return this.visit(ctx.ternaryExpression[0]);
        }

        if (ctx.conditionalExpression) return this.visit(ctx.conditionalExpression[0]);
        if (ctx.assignmentExpression) return this.visit(ctx.assignmentExpression[0]); // if existing

        // It seems expression delegates to conditionalExpression in newer grammar
        return this.visit(ctx.conditionalExpression[0]);
    }

    conditionalExpression(ctx: any) {
        // binaryExpression (? expression : conditionalExpression)?
        const test = this.visit(ctx.binaryExpression[0]);
        if (ctx.QuestionMark) {
            const consequent = this.visit(ctx.expression[0]);
            const alternate = this.visit(ctx.conditionalExpression[0]);
            return t.conditionalExpression(test, consequent, alternate);
        }
        return test;
    }

    binaryExpression(ctx: any) {
        if (ctx.AssignmentOperator && ctx.expression) {
            const left = this.visit(ctx.unaryExpression[0]); // LHS must be LVal
            const right = this.visit(ctx.expression[0]);
            const operator = ctx.AssignmentOperator[0].image;
            return t.assignmentExpression(operator, left, right);
        }

        const operands = ctx.unaryExpression.map((e: any) => this.visit(e));
        let root = operands[0];

        if (ctx.BinaryOperator) {
            ctx.BinaryOperator.forEach((op: any, i: number) => {
                const operator = op.image;
                const right = operands[i + 1];
                if (operator === '&&' || operator === '||') {
                    root = t.logicalExpression(operator, root, right);
                } else {
                    root = t.binaryExpression(operator, root, right);
                }
            });
        }

        return root;
    }

    unaryExpression(ctx: any) {
        if (!ctx.primary) return t.nullLiteral();
        let expr = this.visit(ctx.primary[0]);

        if (ctx.UnarySuffixOperator) {
            ctx.UnarySuffixOperator.forEach((opToken: any) => {
                const op = opToken.image;
                if (op === '++' || op === '--') {
                    expr = this.addLoc(t.updateExpression(op, expr, false), ctx);
                }
            });
        }

        if (ctx.UnaryPrefixOperator) {
            for (let i = ctx.UnaryPrefixOperator.length - 1; i >= 0; i--) {
                const op = ctx.UnaryPrefixOperator[i].image;
                if (op === '++' || op === '--') {
                    expr = this.addLoc(t.updateExpression(op, expr, true), ctx);
                } else {
                    expr = this.addLoc(t.unaryExpression(op as any, expr, true), ctx);
                }
            }
        }

        return expr;
    }

    primary(ctx: any) {
        // primaryPrefix primarySuffix*
        let expr = this.visit(ctx.primaryPrefix[0]);

        if (ctx.primarySuffix) {
            ctx.primarySuffix.forEach((suffix: any) => {
                // Suffix can be .Identifier, [Expression], (Args)
                expr = this.visitSuffix(suffix, expr);
            });
        }
        return expr;
    }

    primaryPrefix(ctx: any) {
        if (ctx.literal) return this.visit(ctx.literal[0]);
        if (ctx.fqnOrRefType) {
            // Can be a class name or variable name (if simple)
            // simplified:
            return this.visit(ctx.fqnOrRefType[0]);
        }
        if (ctx.newExpression) {
            return this.visit(ctx.newExpression[0]);
        }
        if (ctx.parenthesisExpression) {
            return this.visit(ctx.parenthesisExpression[0]);
        }
        if (ctx.This) {
            return this.addLoc(t.thisExpression(), ctx);
        }
        return t.nullLiteral();
    }

    parenthesisExpression(ctx: any) {
        return this.visit(ctx.expression[0]);
    }

    newExpression(ctx: any) {
        // unqualifiedClassInstanceCreationExpression
        // Assuming Structure: new Identifier ( args )
        if (ctx.unqualifiedClassInstanceCreationExpression) {
            return this.visit(ctx.unqualifiedClassInstanceCreationExpression[0]);
        }
        return t.nullLiteral();
    }

    unqualifiedClassInstanceCreationExpression(ctx: any) {
        // classOrInterfaceTypeToInstantiate ( argumentList ) classBody?
        // classOrInterfaceTypeToInstantiate -> Identifier (for now)

        const id = t.identifier(ctx.classOrInterfaceTypeToInstantiate[0].children.Identifier[0].image);
        const args = ctx.argumentList ? this.visit(ctx.argumentList[0]) : [];

        return this.addLoc(t.newExpression(id, args), ctx);
    }

    literal(ctx: any) {
        if (ctx.integerLiteral) return this.addLoc(t.numericLiteral(parseInt(ctx.integerLiteral[0].children.DecimalLiteral[0].image)), ctx);
        if (ctx.floatingPointLiteral) {
            const floatToken = ctx.floatingPointLiteral[0].children.FloatLiteral?.[0]?.image;
            if (floatToken) return this.addLoc(t.numericLiteral(parseFloat(floatToken)), ctx);
        }
        if (ctx.booleanLiteral) {
            return this.addLoc(t.booleanLiteral(Boolean(ctx.booleanLiteral[0].children.True)), ctx);
        }
        if (ctx.StringLiteral) return this.addLoc(t.stringLiteral(JSON.parse(ctx.StringLiteral[0].image)), ctx);
        // ...
        return t.nullLiteral();
    }

    fqnOrRefType(ctx: any) {
        // Identifier (.Identifier)*
        // Flatten to MemberExpression or Identifier
        const parts: string[] = [];

        if (ctx.fqnOrRefTypePartFirst) {
            // fqnOrRefTypePartFirst -> fqnOrRefTypePartCommon -> Identifier
            const common = ctx.fqnOrRefTypePartFirst[0].children.fqnOrRefTypePartCommon[0];
            if (common.children.Identifier) {
                parts.push(common.children.Identifier[0].image);
            }
        }
        if (ctx.fqnOrRefTypePartRest) {
            ctx.fqnOrRefTypePartRest.forEach((part: any) => {
                // fqnOrRefTypePartRest -> fqnOrRefTypePartCommon -> Identifier
                const common = part.children.fqnOrRefTypePartCommon[0];
                if (common.children.Identifier) {
                    parts.push(common.children.Identifier[0].image);
                }
            });
        }

        if (parts.length === 0) return t.identifier('undefined'); // Fallback

        // Construct MemberExpression
        // Note: Tracking loc for compound MemberExpression from a single ctx is tricky.
        // We'll assign the whole ctx loc to the top-level expression.
        let expr: any = t.identifier(parts[0]);
        for (let i = 1; i < parts.length; i++) {
            expr = t.memberExpression(expr, t.identifier(parts[i]));
        }
        return this.addLoc(expr, ctx);
    }

    visitSuffix(node: any, expr: any) {
        const ctx = node.children;
        if (ctx.Dot && ctx.Identifier) {
            return t.memberExpression(expr, t.identifier(ctx.Identifier[0].image));
        }
        if (ctx.methodInvocationSuffix) {
            // ( argumentList? )
            const args = ctx.methodInvocationSuffix[0].children.argumentList
                ? this.visit(ctx.methodInvocationSuffix[0].children.argumentList[0])
                : [];
            return t.callExpression(expr, args);
        }
        if (ctx.arrayAccessSuffix) {
            const indexExpr = this.visit(ctx.arrayAccessSuffix[0].children.expression[0]);
            return this.addLoc(t.memberExpression(expr, indexExpr, true), ctx);
        }
        return expr; // Ignore other suffixes for now (dims, .class, etc)
    }

    argumentList(ctx: any) {
        const args: any[] = [];
        if (ctx.expression) {
            ctx.expression.forEach((e: any) => args.push(this.visit(e)));
        }
        return args;
    }
}

const visitor = new JavaToBabelVisitor();

export function parseJavaCode(code: string): t.File {
    const cst = parse(code);
    return visitor.visit(cst) as t.File;
}
