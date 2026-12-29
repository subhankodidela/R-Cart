---
description: "Generate requirements, architecture, design review, implementation plan, verification, and PR artifacts for a story."
agent: "agent"
argument-hint: "Provide a Jira issue key or user story file"
---

Follow the R-Cart Agentic SDLC workflow:
1. Read the story source and repository instructions.
2. Ask up to four clarifying questions, if information is missing.
3. Generate `requirements.md`.
4. Generate `architecture.md` and `design-review.md`.
5. Generate `impl-plan.md` and implementation changes.
6. Run `npm test` and record evidence in `verification.md`.
7. Generate `pr-merge-request.md`.
8. Stop before merge and require explicit human approval.
