# Build log

The assignment was received on 15 December 2026. Times are approximate active implementation and verification time in the Codex sessions, excluding idle gaps. Dates use Indian Standard Time. [DEVLOG.md](DEVLOG.md) gives the engineering details.

## Day 1 — 2026-12-15
**Hours worked:** 0.75

**Shipped today:** Built the calculator and report service, added CSV import and editable AI intake, and recorded a local demo. Added SQLite and PostgreSQL storage, a separate contact table, email delivery support, public report previews and CI. Fixed a startup error, made the mobile model comparison readable and added a clarification path for empty AI output. All 22 local tests passed.

**Learned:** In the support example, switching takes $1,350 down to $90 before batching. The old model's cache credit would count savings on tokens no longer being purchased. Pricing the replacement first produces an $81 monthly estimate after batching.

**Stuck on:** The hosted database, live provider calls and public app still need verification. The interview guide needs feedback from three people who pay for LLM APIs.

**Tomorrow:** Compare estimated token counts with a real usage export, evaluate the intake prompt on two distinct jobs and start the customer interviews. Record any resulting corrections with the next day's changes.
