const assert = require('assert');
const agent = require('../src/agent.js');
const paymentService = require('../src/payment-service');

assert.strictEqual(typeof agent.readJiraIssue, 'function');
assert.strictEqual(typeof agent.analyzeJiraIssue, 'function');
assert.strictEqual(typeof agent.createGitBranch, 'function');

const input = {
  actor: 'customer',
  goal: 'pay with a credit card during checkout',
  value: 'complete the order securely',
  title: 'Credit card payment option',
  functionalRequirements: [
    'Customer can choose credit card payment during checkout.',
    'System validates card fields before authorization.',
  ],
  nonFunctionalRequirements: [
    'Card data must be encrypted in transit.',
    'Payments must fail gracefully when the gateway is unavailable.',
  ],
  acceptanceCriteria: [
    'Customer can complete payment with a valid credit card.',
    'Invalid card details show a validation error.',
  ],
};

const story = agent.buildStoryFromAnswers(input);
assert.match(story.story, /Customer can choose credit card payment during checkout\./);
assert.match(story.story, /Card data must be encrypted in transit\./);
assert.match(story.story, /Customer can complete payment with a valid credit card\./);

const questions = agent.getClarifyingQuestions();
assert.ok(questions.length <= 4, `Expected 4 or fewer story questions, got ${questions.length}`);
assert.ok(questions.some((q) => /actor|user/i.test(q)), 'Questions should ask for the user/actor');
assert.ok(questions.some((q) => /want to achieve|goal/i.test(q)), 'Questions should ask for the goal');
assert.ok(questions.some((q) => /business value|deliver/i.test(q)), 'Questions should ask for business value');
assert.ok(questions.some((q) => /title|Jira story/i.test(q)), 'Questions should ask for the Jira title');

const verificationSummary = agent.buildVerificationSummary('node tests/agent.test.js', 'PASS');
assert.match(verificationSummary, /Test Evidence/i);
assert.match(verificationSummary, /node tests\/agent\.test\.js/i);
assert.match(verificationSummary, /PASS/i);

const prDescription = agent.buildPullRequestDescription({
  issueKey: 'KAN-9',
  title: 'Credit card payment option',
  summary: 'Add credit card checkout support with validation and secure handling.',
  testEvidence: 'node tests/agent.test.js: PASS',
  limitations: 'No external payment gateway integration configured.',
});
assert.match(prDescription, /Summary/i);
assert.match(prDescription, /Changes Made/i);
assert.match(prDescription, /Test Evidence/i);
assert.match(prDescription, /Known Limitations/i);
assert.match(prDescription, /Reviewer Checklist/i);

const mergePrompt = agent.buildMergeRequestPrompt('KAN-9');
assert.match(mergePrompt, /User Story ID: KAN-9/);
assert.match(mergePrompt, /PR merge request/);

const humanApprovalPrompt = agent.buildHumanMergeApprovalPrompt('KAN-9');
assert.match(humanApprovalPrompt, /Human intervention required/);
assert.match(humanApprovalPrompt, /authorize merging this story branch/);

const branchName = agent.buildGitBranchName('KAN-9', 'Credit Card Payment Option');
assert.match(branchName, /feature\/kan-9-credit-card-payment/);

const validCard = paymentService.validateCardDetails({
  cardholderName: 'Test Customer',
  cardNumber: '4111111111111111',
  expiry: '12/30',
  cvv: '123',
});
assert.strictEqual(validCard.isValid, true);

const invalidCard = paymentService.validateCardDetails({
  cardholderName: '',
  cardNumber: '123',
  expiry: '13/30',
  cvv: 'x',
});
assert.strictEqual(invalidCard.isValid, false);
assert.strictEqual(paymentService.maskCardNumber('4111111111111111'), '************1111');

console.log('agent read/analyze functions are present, story generation respects user-entered requirements, the Jira story questions are reduced, human approval is required before merge, and PR/verification artifacts follow the required SDLC sections');
