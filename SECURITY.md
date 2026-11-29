# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 1.1.x   | :white_check_mark: |
| < 1.1   | :x:                |

## Reporting a Vulnerability

CodeFlow executes user-provided code inside custom client-side AST interpreters in the browser (no backend server). If you discover a security issue—such as an XSS vector, sandbox escape in an interpreter, or unsafe DOM/SVG injection—please **do not** disclose it in a public issue.

Instead, report it privately via GitHub Security Advisories:

- https://github.com/Shabari-K-S/codeflow/security/advisories/new

Please include:

1. A description of the vulnerability and its potential impact.
2. A minimal code snippet or steps to reproduce it.
3. Any suggested fix or mitigation, if available.

We aim to acknowledge reports promptly and release a fix as quickly as possible.
