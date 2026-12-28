---
name: agentic-sdlc
description: "Run the R-Cart Agentic SDLC workflow. Use for story intake, requirements, architecture, design review, implementation, verification, and PR preparation."
argument-hint: "Provide the story key or story source"
user-invocable: true
---

# R-Cart Agentic SDLC

## Procedure
1. Read the story source and repository instructions.
2. Ask at most four clarifying questions.
3. Generate `requirements.md`.
4. Generate `architecture.md` and `design-review.md`.
5. Generate `impl-plan.md` and implement only approved scope.
6. Run `npm test` and update `verification.md`.
7. Generate `pr-merge-request.md`.
8. Push the feature branch only after human authorization.
9. Require separate human authorization before merge or deployment.

## Safety rules
- Never include full card numbers or CVVs in prompts, code, logs, or tests.
- Never merge, deploy, or push to `master` without explicit approval.
- Preserve traceability to the Jira issue key.
