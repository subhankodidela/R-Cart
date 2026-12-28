# R-Cart Demo Guide

## 1. How to start R-Cart

Open PowerShell and run:

```powershell
Set-Location 'C:\Users\Subhankodidela\R-Cart'
npm install
npm start
```

Once the app starts successfully, it will run the Express server and expose the application endpoints locally.

Typical URL:

```text
http://localhost:3000
```

To run the agent workflow:

```powershell
Set-Location 'C:\Users\Subhankodidela\R-Cart'
npm run agent
```

This starts the SDLC flow that captures the Jira story, analyzes requirements, and generates the project artifacts.

---

## 2. How R-Cart implements the SDLC steps from 1 to 6

### Step 1: Requirements

The agent reads a user story, asks only the essential questions, and collects:
- actor
- goal
- business value
- Jira title
- functional requirements
- non-functional requirements
- acceptance criteria

The generated result is stored in:
- `data/user-story.md`
- `requirements.md`

This step is implemented in:
- `src/agent.js`

---

### Step 2: Architecture

After requirements are captured, the project creates an architecture document summarizing:
- system components
- responsibilities
- major flows
- design direction

The output is stored in:
- `architecture.md`

This step is implemented in the architecture generation logic in:
- `src/agent.js`

---

### Step 3: Design Review

The agent creates a design review document that captures:
- possible risks
- assumptions
- design decisions
- gaps or mitigations

The output is stored in:
- `design-review.md`

This is part of the SDLC workflow in:
- `src/agent.js`

---

### Step 4: Implementation Planning

The workflow generates an implementation plan with dependency-ordered tasks, including:
- requirements to build
- implementation phases
- sequencing
- validation steps

The output is stored in:
- `impl-plan.md`

---

### Step 5: Implementation

The project includes implementation logic for the checkout/payment example, including:
- credit card validation
- masking of sensitive data
- payment authorization helper

The implementation code is generated in:
- `src/payment-service.js`

This demonstrates how the SDLC moves from design to actual working code.

---

### Step 6: Review / PR Decision

Before merge, the agent asks whether a PR should be prepared and requires human approval before actual merge.

This ensures the flow supports:
- review before merge
- human-in-the-loop control
- no destructive merge without approval

The PR/prior flow is managed in:
- `src/agent.js`

---

## 3. Key files

- `src/agent.js` — SDLC orchestration and Jira workflow
- `src/server.js` — Express app and API endpoints
- `src/payment-service.js` — validation and payment helper logic
- `requirements.md` — requirement document
- `architecture.md` — architecture summary
- `design-review.md` — design review notes
- `impl-plan.md` — implementation plan
- `data/user-story.md` — user story source

---

## 4. Demo summary

R-Cart is a simple sample project that shows how an agentic SDLC can work in practice:

1. Capture user requirements
2. Design the architecture
3. Review the design
4. Plan the implementation
5. Implement the feature
6. Review and gate the merge with human approval

This makes the project useful as a demo for explaining how an AI-assisted development lifecycle can be carried out from requirement capture to merge readiness.
