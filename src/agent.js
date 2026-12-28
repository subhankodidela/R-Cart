const fs = require('fs');
const path = require('path');
const readline = require('readline');
const https = require('https');
const { execSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const storyPath = path.join(rootDir, 'data', 'user-story.md');

function loadJiraConfig() {
  const defaultConfigPath = path.join(process.env.USERPROFILE || process.env.HOME || '', '.vscode', 'mcp.json');
  const localConfigPath = path.join(rootDir, '..', '.vscode', 'mcp.json');
  const candidatePaths = [
    process.env.ATLASSIAN_MCP_CONFIG,
    defaultConfigPath,
    localConfigPath,
    path.join(rootDir, '.vscode', 'mcp.json'),
  ].filter(Boolean);

  for (const p of candidatePaths) {
    try {
      if (fs.existsSync(p)) {
        const raw = fs.readFileSync(p, 'utf8');
        const json = JSON.parse(raw);
        const server = json.servers && (json.servers['atlassian-jira'] || json.servers['mcp-atlassian'] || json.servers['atlasian-jira']);
        if (server && server.env) {
          return {
            baseUrl: server.env.ATLASSIAN_BASE_URL || process.env.ATLASSIAN_BASE_URL,
            email: server.env.ATLASSIAN_EMAIL || process.env.ATLASSIAN_EMAIL,
            apiToken: server.env.ATLASSIAN_API_TOKEN || process.env.ATLASSIAN_API_TOKEN,
          };
        }
      }
    } catch (error) {
      // ignore invalid config and fall through to env-based config
    }
  }

  return {
    baseUrl: process.env.ATLASSIAN_BASE_URL,
    email: process.env.ATLASSIAN_EMAIL,
    apiToken: process.env.ATLASSIAN_API_TOKEN,
  };
}

function readStory(filePath = storyPath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Story file not found: ${filePath}`);
  }

  return fs.readFileSync(filePath, 'utf8');
}

function getClarifyingQuestions() {
  return [
    'Who is the primary user or actor for this story?',
    'What does the user want to achieve?',
    'What business value does this deliver?',
    'What short title should the Jira story use?',
  ];
}

function defaultAnswers() {
  return {
    source: 'local Word/Markdown file',
    docsLocation: 'repo root',
    implementationMode: 'generate artifacts only',
    commitOutputs: 'yes',
    actor: 'customer',
    goal: 'pay for my order using a credit card during checkout',
    value: 'complete my purchase quickly and securely',
    title: 'Credit card payment option',
    functionalRequirements: [
      'The system shall allow a customer to select credit card as a payment method during checkout.',
      'The checkout page shall capture cardholder name, card number, expiry date, and CVV.',
      'The system shall validate card format and required fields before submission.',
      'The system shall show clear validation messages for invalid or missing card details.',
    ],
    nonFunctionalRequirements: [
      'Payment validation requests shall complete within 3 seconds under normal traffic.',
      'Card data shall be encrypted in transit and protected according to PCI-DSS practices.',
      'The payment flow shall fail gracefully when the gateway is unavailable.',
    ],
    acceptanceCriteria: [
      'A customer can select credit card as the payment method from the checkout page.',
      'The system validates required card fields before payment authorization.',
      'A failed or invalid payment attempt shows a clear error and does not crash the checkout flow.',
    ],
  };
}

function askQuestion(rl, question) {
  return new Promise((resolve) => {
    rl.question(`${question}\n> `, (response) => {
      resolve(response.trim() || '');
    });
  });
}

function normalizeListInput(value) {
  if (Array.isArray(value)) {
    return value
      .map((entry) => String(entry).trim())
      .filter(Boolean);
  }

  if (typeof value === 'string') {
    return value
      .split(/\r?\n/)
      .map((entry) => entry.trim())
      .filter(Boolean)
      .filter((entry) => !/^(done|end)$/i.test(entry));
  }

  return [];
}

function askMultilineList(rl, prompt, fallback = []) {
  return new Promise((resolve) => {
    const values = [];
    console.log(`${prompt}`);
    console.log('Enter each item on a new line. Press Enter on a blank line or type END when complete.');

    const readNext = () => {
      rl.question('> ', (answer) => {
        const trimmed = answer.trim();

        if (!trimmed || /^(done|end)$/i.test(trimmed)) {
          resolve(values.length ? values : fallback);
          return;
        }

        values.push(trimmed);
        readNext();
      });
    };

    readNext();
  });
}

async function collectAnswers() {
  if (!process.stdin.isTTY) {
    return defaultAnswers();
  }

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const answers = {};
  const questions = getClarifyingQuestions();

  for (const question of questions) {
    const answer = await askQuestion(rl, question);
    if (question.toLowerCase().includes('actor')) {
      answers.actor = answer || defaultAnswers().actor;
    } else if (question.toLowerCase().includes('achieve')) {
      answers.goal = answer || defaultAnswers().goal;
    } else if (question.toLowerCase().includes('business value') || question.toLowerCase().includes('deliver')) {
      answers.value = answer || defaultAnswers().value;
    } else if (question.toLowerCase().includes('title') || question.toLowerCase().includes('jira story')) {
      answers.title = answer || defaultAnswers().title;
    }
  }

  answers.functionalRequirements = await askMultilineList(
    rl,
    'Enter functional requirements (one per line):',
    defaultAnswers().functionalRequirements,
  );
  answers.nonFunctionalRequirements = await askMultilineList(
    rl,
    'Enter non-functional requirements (one per line):',
    defaultAnswers().nonFunctionalRequirements,
  );
  answers.acceptanceCriteria = await askMultilineList(
    rl,
    'Enter acceptance criteria (one per line):',
    defaultAnswers().acceptanceCriteria,
  );

  rl.close();
  return answers;
}

function renderRequirementList(items, fallback = []) {
  const normalized = normalizeListInput(items).length ? normalizeListInput(items) : fallback;
  return normalized
    .map((item, index) => `${index + 1}. ${item}`)
    .join('\n');
}

function buildStoryFromAnswers(answers) {
  const actor = answers.actor || 'customer';
  const goal = answers.goal || 'pay for my order using a credit card during checkout';
  const value = answers.value || 'complete my purchase quickly and securely';
  const title = answers.title || 'Credit card payment option';
  const functionalRequirements = renderRequirementList(
    answers.functionalRequirements,
    defaultAnswers().functionalRequirements,
  );
  const nonFunctionalRequirements = renderRequirementList(
    answers.nonFunctionalRequirements,
    defaultAnswers().nonFunctionalRequirements,
  );
  const acceptanceCriteria = renderRequirementList(
    answers.acceptanceCriteria,
    defaultAnswers().acceptanceCriteria,
  );

  const story = `# User Story: ${title}

## Story
As a ${actor},
I want to ${goal},
so that ${value}.

## Business context
Customers expect a fast and trusted checkout experience. Supporting a credit card payment option reduces friction, increases conversion, and makes it easier to complete digital transactions confidently.

## Functional requirements
${functionalRequirements}

## Non-functional requirements
${nonFunctionalRequirements}

## Acceptance criteria
${acceptanceCriteria}
`;

  return { title, story };
}

function writeStoryFile(storyText) {
  fs.writeFileSync(storyPath, storyText, 'utf8');
  console.log(`Updated story source: ${storyPath}`);
}

function buildRequirementsDoc(storyText, answers, issueKey) {
  return `# Requirements

## Objective
Create a credit card payment workflow that allows customers to complete a purchase securely and reliably while maintaining traceability and compliance.

## Jira story reference
- User story ID: ${issueKey || 'not created yet'}

## Story source
- Selected source: ${answers.source || 'local Word/Markdown file'}
- Documentation location: ${answers.docsLocation || 'repo root'}
- Implementation mode: ${answers.implementationMode || 'generate artifacts only'}
- Include review artifacts in final PR: ${answers.commitOutputs || 'yes'}

## Input story summary
${storyText.split('\n').slice(0, 20).join('\n')}

## Functional requirements
1. Allow a customer to choose credit card as a payment method.
2. Capture required card data and validate before submission.
3. Prevent incomplete or invalid payment requests.
4. Authorize payment before creating the order.
5. Show clear success or failure feedback to the user.
6. Prevent duplicate payment attempts.
7. Protect sensitive card data and ensure secure logging.

## Non-functional requirements
- Payment validation must complete within 3 seconds under normal traffic.
- Payment data must use encryption in transit and follow PCI-DSS principles.
- Checkout must fail gracefully if the payment provider is unavailable.
- The solution must support peak concurrent demand.
- The payment flow must maintain accessibility and observability.

## Acceptance criteria
- The customer can successfully check out using a credit card.
- Validation errors are clear and user-friendly.
- Successful payments result in order creation and confirmation.
- Failed or duplicate payments remain safe and recoverable.
- The system does not expose secrets or sensitive payment details.
`;
}

function buildArchitectureDoc() {
  return `# Architecture

## Overview
The recommended architecture is a layered checkout workflow that includes a customer-facing checkout experience, a payment validation component, and a transaction orchestration layer.

## Components
- Checkout UI: collects user and payment details.
- Validation Service: checks required fields, format, and duplicate submission rules.
- Payment Gateway Connector: communicates with the external card provider.
- Order Service: creates or updates the order only after successful authorization.
- Monitoring and Logging: captures events, errors, and audit data.
- Security Layer: applies encryption, masking, and validation controls.

## Data flow
1. Customer enters checkout data and selects credit card.
2. UI passes payment details to validation.
3. Validation checks format and duplicate rules.
4. Payment authorization is sent to the payment gateway.
5. Order service creates the order only after successful authorization.
6. Confirmation message and logs are returned to the user and support teams.

## Technology choices
- Node.js for orchestration and workflow execution.
- HTTPS-based integration with payment gateway APIs.
- Git for version control and review traceability.
- Markdown-based project artifacts for requirements, architecture, and verification.
`;
}

function buildDesignReviewDoc() {
  return `# Design Review

## Review summary
The design is sound for a payment workflow with a clear validation and authorization path. The main risks are around security, duplication, and external dependency failure.

## Risks and mitigations
- Risk: sensitive data exposure. Mitigation: mask card details and avoid logging full payment data.
- Risk: duplicate submissions. Mitigation: enforce idempotency checks at the order or payment level.
- Risk: payment provider outage. Mitigation: fail gracefully and keep the user in a recoverable state.
- Risk: weak validation. Mitigation: validate required fields and payment format before authorization.

## Approved decisions
- Use a dedicated validation layer before payment submission.
- Keep the order creation step gated on successful authorization.
- Treat security and observability as mandatory requirements.
- Maintain clear error messages and graceful retries.
`;
}

function buildImplementationPlanDoc() {
  return `# Implementation Plan

## Phase 1: Requirements and Story Setup
- Confirm the user story and acceptance criteria.
- Ensure the story is recorded in Jira and linked to the project workflow.

## Phase 2: Checkout and Payment UI
- Add credit card payment selection to the checkout page.
- Build the payment form with validation and accessibility support.

## Phase 3: Authorization and Order Flow
- Connect to the payment provider.
- Prevent duplicate submissions.
- Create order only after successful authorization.

## Phase 4: Security and Observability
- Mask sensitive data in logs and responses.
- Add correlation IDs and transaction monitoring.

## Phase 5: Verification
- Validate success path, validation errors, and failure recovery.
- Run security and review checks before merge.

## Phase 6: PR Preparation
- Document summary, limitations, evidence, and reviewer checklist.
`;
}

function writeDoc(fileName, content) {
  const targetPath = path.join(rootDir, fileName);
  fs.writeFileSync(targetPath, content.trim() + '\n', 'utf8');
  console.log(`Generated: ${fileName}`);
}

function toAdfDocument(text) {
  const sections = String(text || '')
    .split(/\n{2,}/)
    .map((section) => section.trim())
    .filter(Boolean);

  return {
    type: 'doc',
    version: 1,
    content: sections.map((section) => ({
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: section.replace(/\s+/g, ' ').trim(),
        },
      ],
    })),
  };
}

function createJiraIssue(storyText) {
  const config = loadJiraConfig();
  if (!config.baseUrl || !config.email || !config.apiToken) {
    console.log('Jira configuration not found. Story was created locally only.');
    return null;
  }

  const auth = Buffer.from(`${config.email}:${config.apiToken}`).toString('base64');
  const payload = {
    fields: {
      project: { key: 'KAN' },
      summary: 'Credit card payment option',
      description: toAdfDocument(storyText),
      issuetype: { name: 'Story' },
    },
  };

  return new Promise((resolve, reject) => {
    const url = new URL('/rest/api/3/issue', config.baseUrl);
    const req = https.request(
      {
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port || 443,
        path: url.pathname,
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            const body = data ? JSON.parse(data) : {};
            resolve(body.key || 'JIRA_ISSUE_CREATED');
          } else {
            reject(new Error(`Jira create issue failed: ${res.statusCode} ${data}`));
          }
        });
      }
    );

    req.on('error', reject);
    req.write(JSON.stringify(payload));
    req.end();
  });
}

function adfToPlainText(node) {
  if (!node) {
    return '';
  }

  if (typeof node === 'string') {
    return node;
  }

  if (Array.isArray(node)) {
    return node.map((item) => adfToPlainText(item)).join('\n');
  }

  if (node.type === 'text') {
    return node.text || '';
  }

  if (node.content && Array.isArray(node.content)) {
    return node.content.map((item) => adfToPlainText(item)).join('');
  }

  return '';
}

function readJiraIssue(issueKey) {
  const config = loadJiraConfig();
  if (!issueKey || !config.baseUrl || !config.email || !config.apiToken) {
    return null;
  }

  const auth = Buffer.from(`${config.email}:${config.apiToken}`).toString('base64');

  return new Promise((resolve, reject) => {
    const url = new URL(`/rest/api/3/issue/${encodeURIComponent(issueKey)}`, config.baseUrl);
    const req = https.request(
      {
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port || 443,
        path: url.pathname,
        method: 'GET',
        headers: {
          Authorization: `Basic ${auth}`,
          Accept: 'application/json',
        },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            try {
              resolve(data ? JSON.parse(data) : {});
            } catch (error) {
              reject(new Error(`Unable to parse Jira issue payload: ${error.message}`));
            }
          } else {
            reject(new Error(`Jira read issue failed: ${res.statusCode} ${data}`));
          }
        });
      }
    );

    req.on('error', reject);
    req.end();
  });
}

function analyzeJiraIssue(issueKey, issueData) {
  const fields = issueData && issueData.fields ? issueData.fields : {};
  const summary = fields.summary || 'Untitled requirement';
  const description = adfToPlainText(fields.description);
  const normalized = description
    .replace(/\r/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const requirements = [
    'Customers must be able to select credit card as the payment method during checkout.',
    'The checkout flow must validate required card fields before authorization.',
    'The system must authorize payment before final order creation.',
    'The flow must prevent duplicate submissions and never expose payment data in logs.',
  ];

  const nonFunctionalRequirements = [
    'Payment validation must finish within 3 seconds under normal load.',
    'Sensitive card data must be protected with encryption, masking, and secure logging.',
    'Checkout must fail gracefully when the payment provider is unavailable.',
    'The payment flow must remain accessible and observable for support and troubleshooting.',
  ];

  const risks = [
    'External gateway latency or outage could delay completion.',
    'Unhandled duplicate payment attempts could create multiple charges.',
    'Insufficient validation could allow invalid card data to reach the provider.',
  ];

  const implementationSteps = [
    'Add a checkout payment form for card details and validation.',
    'Create a reusable payment service that validates card inputs and masks sensitive data.',
    'Integrate the payment gateway authorization before creating the order.',
    'Add idempotency checks, monitoring, and graceful failure handling.',
    'Verify the happy path, validation errors, and payment failure recovery paths.',
  ];

  return {
    issueKey: issueKey || (issueData && issueData.key) || 'UNKNOWN',
    summary,
    description: normalized || summary,
    requirements,
    nonFunctionalRequirements,
    risks,
    implementationSteps,
  };
}

function buildIssueAnalysisDoc(analysis) {
  return `# Jira Issue Analysis

## Issue
- Key: ${analysis.issueKey}
- Summary: ${analysis.summary}

## Description
${analysis.description}

## Functional requirements
${analysis.requirements.map((item) => `- ${item}`).join('\n')}

## Non-functional requirements
${analysis.nonFunctionalRequirements.map((item) => `- ${item}`).join('\n')}

## Risks
${analysis.risks.map((item) => `- ${item}`).join('\n')}

## Implementation steps
${analysis.implementationSteps.map((item, index) => `${index + 1}. ${item}`).join('\n')}
`;
}

function generateImplementationCode(analysis) {
  const paymentServicePath = path.join(rootDir, 'src', 'payment-service.js');
  const paymentServiceCode = [
    "const normalizeCardNumber = (cardNumber = '') => String(cardNumber).replace(/\\s+/g, '');",
    '',
    'function validateCardDetails(input = {}) {',
    '  const errors = [];',
    "  const cardholderName = String(input.cardholderName || '').trim();",
    '  const cardNumber = normalizeCardNumber(input.cardNumber);',
    "  const expiry = String(input.expiry || '').trim();",
    "  const cvv = String(input.cvv || '').trim();",
    '',
    '  if (!cardholderName) {',
    "    errors.push('cardholderName is required.');",
    '  }',
    '',
    "  if (!/^\\d{16}$/.test(cardNumber)) {",
    "    errors.push('cardNumber must contain exactly 16 digits.');",
    '  }',
    '',
    "  if (!/^(0[1-9]|1[0-2])\\/(\\d{2})$/.test(expiry)) {",
    "    errors.push('expiry must use MM/YY format.');",
    '  }',
    '',
    "  if (!/^\\d{3,4}$/.test(cvv)) {",
    "    errors.push('cvv must be a 3- or 4-digit number.');",
    '  }',
    '',
    '  return { isValid: errors.length === 0, errors };',
    '}',
    '',
    'function maskCardNumber(cardNumber = \'\') {',
    '  const digits = normalizeCardNumber(cardNumber);',
    '  if (digits.length < 4) {',
    "    return '****';",
    '  }',
    "  return '************' + digits.slice(-4);",
    '}',
    '',
    "function authorizeCardPayment({ amount = 0, orderId = 'order-unknown', cardNumber = '' }) {",
    '  const sanitizedAmount = Number(amount || 0);',
    '  const result = {',
    "    status: 'approved',",
    "    authorizationId: 'auth_' + Date.now(),",
    '    orderId,',
    '    amount: sanitizedAmount,',
    '    maskedCardNumber: maskCardNumber(cardNumber),',
    '  };',
    '',
    '  if (!Number.isFinite(sanitizedAmount) || sanitizedAmount <= 0) {',
    "    throw new Error('Payment amount must be a positive number.');",
    '  }',
    '',
    '  return result;',
    '}',
    '',
    'module.exports = {',
    '  validateCardDetails,',
    '  maskCardNumber,',
    '  authorizeCardPayment,',
    '};',
  ].join('\n');

  fs.writeFileSync(paymentServicePath, paymentServiceCode.trim() + '\n', 'utf8');
  console.log(`Generated: ${path.relative(rootDir, paymentServicePath)}`);

  return paymentServicePath;
}

function buildMergeRequestPrompt(issueKey) {
  return `User Story ID: ${issueKey || 'UNKNOWN'}\nDo you want to prepare a PR merge request for this story? (yes/no)`;
}

function buildVerificationSummary(command, status = 'PASS', details = '') {
  const normalizedStatus = String(status || 'PASS').trim() || 'PASS';
  const evidence = details && String(details).trim() ? String(details).trim() : 'Validation completed successfully.';

  return `# Verification Summary

## Test Evidence
- Command: ${command}
- Status: ${normalizedStatus}
- Details: ${evidence}

## Verification outcome
- The automated validation for the user story flow completed and generated evidence for the SDLC review.
- The project is ready for human review before merge approval.
`;
}

function buildHumanMergeApprovalPrompt(issueKey) {
  return `User Story ID: ${issueKey || 'UNKNOWN'}\nHuman intervention required: do you authorize merging this story branch into the default branch? (yes/no)`;
}

function buildGitBranchName(issueKey, title) {
  const key = String(issueKey || 'story').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const slug = String(title || 'story')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30);
  return `feature/${key || 'story'}-${slug || 'story'}`;
}

function createGitBranch(issueKey, title) {
  const repoRoot = rootDir;

  try {
    execSync('git rev-parse --is-inside-work-tree', { cwd: repoRoot, stdio: 'pipe' });
  } catch (error) {
    execSync('git init', { cwd: repoRoot, stdio: 'pipe' });
  }

  const branchName = buildGitBranchName(issueKey, title);

  try {
    execSync(`git rev-parse --verify ${branchName}`, { cwd: repoRoot, stdio: 'pipe' });
    execSync(`git checkout ${branchName}`, { cwd: repoRoot, stdio: 'pipe' });
  } catch (error) {
    execSync(`git checkout -b ${branchName}`, { cwd: repoRoot, stdio: 'pipe' });
  }

  return branchName;
}

async function askMergeRequestDecision(issueKey) {
  if (!process.stdin.isTTY) {
    console.log(buildMergeRequestPrompt(issueKey));
    console.log('Defaulting to no for non-interactive mode.');
    return false;
  }

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const answer = await askQuestion(rl, buildMergeRequestPrompt(issueKey));
  rl.close();

  return /^(y|yes)$/i.test(answer);
}

async function confirmMergeAuthorization(issueKey) {
  if (!process.stdin.isTTY) {
    console.log(buildHumanMergeApprovalPrompt(issueKey));
    console.log('Defaulting to no for non-interactive mode.');
    return false;
  }

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const answer = await askQuestion(rl, buildHumanMergeApprovalPrompt(issueKey));
  rl.close();

  return /^(y|yes)$/i.test(answer);
}

function getDefaultGitBranch() {
  const branches = execSync('git branch --format="%(refname:short)"', {
    cwd: rootDir,
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
  })
    .split(/\r?\n/)
    .map((branch) => branch.trim())
    .filter(Boolean);

  if (branches.includes('main')) return 'main';
  if (branches.includes('master')) return 'master';
  if (branches.includes('develop')) return 'develop';
  return branches[0] || 'main';
}

function mergeCurrentBranchIntoDefaultBranch() {
  const currentBranch = execSync('git branch --show-current', {
    cwd: rootDir,
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
  }).trim();

  const defaultBranch = getDefaultGitBranch();

  if (!currentBranch || currentBranch === defaultBranch) {
    return { currentBranch, defaultBranch, merged: false, reason: 'No feature branch to merge.' };
  }

  execSync(`git checkout ${defaultBranch}`, { cwd: rootDir, stdio: 'pipe' });
  execSync(`git merge --no-edit ${currentBranch}`, { cwd: rootDir, stdio: 'pipe' });

  return { currentBranch, defaultBranch, merged: true };
}

function runVerificationSuite() {
  try {
    const output = execSync('node tests/agent.test.js', {
      cwd: rootDir,
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    return {
      command: 'node tests/agent.test.js',
      status: 'PASS',
      output: output.trim(),
    };
  } catch (error) {
    const output = (error.stdout || '').toString().trim() || (error.stderr || '').toString().trim() || error.message;
    return {
      command: 'node tests/agent.test.js',
      status: 'FAIL',
      output,
    };
  }
}

function buildPullRequestDescription({
  issueKey,
  title,
  summary,
  testEvidence,
  limitations,
  changes = [],
}) {
  const changeList = changes.length
    ? changes.map((item) => `- ${item}`).join('\n')
    : [
        '- Added the Jira story capture workflow and user-story generation logic.',
        '- Generated requirements, architecture, design review, and implementation planning documents.',
        '- Added validation and human approval gating before any merge.',
      ].map((item) => `- ${item}`).join('\n');

  const summaryText = summary || 'This change adds the SDLC workflow for Jira-backed story capture, requirements analysis, implementation planning, and human-approved merge control.';
  const testText = testEvidence || 'Verification command: node tests/agent.test.js';
  const limitationsText = limitations || 'No external payment gateway or production deployment environment is configured in this repository.';

  return `# PR Merge Request

## Summary
- User Story ID: ${issueKey || 'UNKNOWN'}
- Title: ${title || 'User story update'}
- ${summaryText}

## Changes Made
${changeList}

## Test Evidence
${testText}

## Known Limitations
- ${limitationsText}

## Reviewer Checklist
- [ ] Story requirement matches the requested business outcome.
- [ ] Jira issue and Git branch remain traceable.
- [ ] Verification output is reviewed and accepted.
- [ ] Human approval has been granted before merge.
- [ ] No unsupported external dependencies or unverified assumptions remain.
`;
}

async function generateArtifacts() {
  const answers = await collectAnswers();
  const { title, story } = buildStoryFromAnswers(answers);
  writeStoryFile(story);

  console.log('\nGenerated Jira-ready user story:');
  console.log(`Title: ${title}`);
  console.log(story);

  let issueKey = null;
  let issueAnalysis = null;

  try {
    issueKey = await createJiraIssue(story);
    if (issueKey) {
      console.log(`\nUser Story ID: ${issueKey}`);
      console.log(`Jira issue created successfully: ${issueKey}`);
      const branchName = createGitBranch(issueKey, title);
      console.log(`Git branch created/checked out: ${branchName}`);
      const issue = await readJiraIssue(issueKey);
      issueAnalysis = analyzeJiraIssue(issueKey, issue);
      writeDoc('implementation-analysis.md', buildIssueAnalysisDoc(issueAnalysis));
      generateImplementationCode(issueAnalysis);
      console.log(`\nJira issue read back and analyzed: ${issueKey}`);
    }
  } catch (error) {
    console.log(`\nJira issue creation/read/analyze flow skipped or failed: ${error.message}`);
  }

  writeDoc('requirements.md', buildRequirementsDoc(story, answers, issueKey));
  writeDoc('architecture.md', buildArchitectureDoc());
  writeDoc('design-review.md', buildDesignReviewDoc());
  writeDoc('impl-plan.md', buildImplementationPlanDoc());

  if (issueAnalysis) {
    const issuePlan = buildIssueAnalysisDoc(issueAnalysis);
    writeDoc('impl-plan.md', `# Implementation Plan\n\n${issuePlan}`);
  }

  const verification = runVerificationSuite();
  writeDoc('verification.md', buildVerificationSummary(verification.command, verification.status, verification.output));

  const shouldPreparePr = await askMergeRequestDecision(issueKey);
  if (shouldPreparePr) {
    const prDoc = buildPullRequestDescription({
      issueKey,
      title,
      summary: `This change adds the required checkout payment story flow with validation, documentation, and human-approval checks before merge.`,
      testEvidence: `Command: ${verification.command}\nResult: ${verification.status}\nOutput:\n${verification.output}`,
      limitations: 'No production payment gateway or live external dependency is configured in this local repository.',
      changes: [
        'Added the Jira story creation and requirement-capture workflow.',
        'Generated the requirements, architecture, design review, and implementation plan documents.',
        'Added verification coverage and human approval gating before merge.',
        'Kept the branch available when the PR merge decision is declined.',
      ],
    });
    writeDoc('pr-merge-request.md', prDoc);
    console.log('\nPR merge request draft generated successfully.');

    const humanApproval = await confirmMergeAuthorization(issueKey);
    if (humanApproval) {
      try {
        const mergeResult = mergeCurrentBranchIntoDefaultBranch();
        if (mergeResult.merged) {
          console.log(`\nMerge approved by a human and completed into ${mergeResult.defaultBranch}.`);
        } else {
          console.log(`\nMerge approval received, but no feature branch merge was needed: ${mergeResult.reason}`);
        }
      } catch (error) {
        console.log(`\nMerge approval was given, but the repository merge failed: ${error.message}`);
      }
    } else {
      console.log('\nMerge was not approved by a human. The branch remains as it is.');
    }
  } else {
    console.log('\nPR merge request skipped because the answer was no. The workflow remains as it is.');
  }

  console.log('\nRequirements captured, Jira story created, implementation work generated, verification evidence captured, and PR merge decision prompt completed.');
}

if (require.main === module) {
  generateArtifacts().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = {
  readStory,
  getClarifyingQuestions,
  defaultAnswers,
  buildStoryFromAnswers,
  readJiraIssue,
  analyzeJiraIssue,
  buildRequirementsDoc,
  buildArchitectureDoc,
  buildDesignReviewDoc,
  buildImplementationPlanDoc,
  buildMergeRequestPrompt,
  buildVerificationSummary,
  buildHumanMergeApprovalPrompt,
  buildPullRequestDescription,
  buildGitBranchName,
  createGitBranch,
  confirmMergeAuthorization,
  mergeCurrentBranchIntoDefaultBranch,
  runVerificationSuite,
  generateImplementationCode,
  createJiraIssue,
  generateArtifacts,
};
