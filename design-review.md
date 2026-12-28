# Design Review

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
