# Roadmap — Automated verification & account provisioning
- [ ] Remove manual "Generate Bank Account Number" button and server action
- [ ] Verification states: ID + selfie submitted → "Verifying Identity"; Live blocked with provider message
- [ ] Test controls: valid → provisioning, fake ID → failed, name/face mismatch → failed (exact messages)
- [ ] Automated provisioning (~1 min in Test, promise "within 2 minutes") with countdown; background job completes it
- [ ] Dashboard + Receive Money provisioning banner; account card with email confirmation badge
- [ ] Email delivery of account details — blocked: no email sender domain set up
- [ ] Tests for stage rules and messages; browser check of the full flow
