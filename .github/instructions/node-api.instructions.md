---
description: "Use when creating or modifying Express routes, payment validation, API handlers, or Node.js server code in R-Cart."
applyTo: "src/**/*.js"
---

# Node.js API guidelines

- Keep Express handlers small and delegate validation to named helper functions.
- Return consistent JSON bodies and appropriate 400, 404, 409, or 500 responses.
- Validate `productId`, quantities, and checkout fields before mutation or authorization.
- Never use production card data in tests or fixtures.
- Avoid adding dependencies unless they materially simplify the implementation.
