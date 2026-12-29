---
description: "Use when writing or reviewing R-Cart tests and verification evidence."
applyTo: "tests/**/*.js"
---

# Test guidelines

- Use Node.js `assert` consistently with the existing test suite.
- Test valid behavior, validation failures, unavailable dependencies, and duplicate attempts.
- Do not assert or print sensitive card data.
- Record commands and PASS/FAIL results in `verification.md`.
