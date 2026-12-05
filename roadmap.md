# Roadmap — Account opening reliability
- [x] Reproduce registration: Vercel returns 401 Invalid API key; Lovable Personal registration succeeds
- [x] Fix misleading shared errors for invalid deployment keys and rejected email domains
- [ ] Update Vercel account-service settings and redeploy — waiting on user action
- [x] Verify all five account types, registration records, real sign-in, and temporary-account cleanup
- [x] Run focused and full tests; report observed evidence and the remaining Vercel blocker

# Completed — Multi-currency Test wallets
- [x] Keep ID + selfie → Tier 2, on-open/Refresh provisioning and truthful Not emailed status
- [x] Store unique USD, NGN, GBP and GHS Test account details with owner-only access
- [x] Display selected currency details on Dashboard and Receive Money
- [x] Test incoming deposits: atomically credit balance and completed history, never Live
- [x] FX swap: server quote, atomic source/destination updates, completed history and receipt
- [x] Verify deposits and swaps end-to-end as a temporary test user; check mobile layout
- [x] Run rule tests and confirm the preview has no errors
