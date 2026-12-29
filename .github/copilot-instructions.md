# R-Cart repository instructions

## Project context
R-Cart is a small Node.js and Express shopping cart application. Follow the existing CommonJS style and keep APIs JSON-based.

## Delivery rules
- Read the relevant user story and acceptance criteria before implementation.
- Preserve traceability to the Jira issue or story key.
- Validate every request field before changing application state.
- Never log or return complete card numbers, CVVs, tokens, or secrets.
- Add or update tests for behavior changes.
- Generate or update requirements, architecture, design review, verification, and PR artifacts when running the SDLC workflow.
- Do not merge or push changes without explicit human approval.

## Validation
- Run `npm test` after implementation changes.
- Run `npm start` and verify `/api/health` before reporting completion.
- Keep modifications small and explain security or payment assumptions.
