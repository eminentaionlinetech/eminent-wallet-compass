# Roadmap — Automated verification & account provisioning
- [x] Remove manual "Generate Bank Account Number" button and server action
- [x] Verification states: ID + selfie submitted → "Verifying Identity"; Live blocked with provider message
- [x] Test controls: valid → provisioning, fake ID → failed, name/face mismatch → failed (exact messages)
- [x] Automated provisioning (~1 min in Test, promise "within 2 minutes") with countdown
- [x] Dashboard + Receive Money provisioning banner; account card with email status badge
- [ ] Email delivery of account details — blocked: no email sender domain set up
- [x] Tests for stage rules and messages; browser check of the Test flow (Live mode not clicked through)
