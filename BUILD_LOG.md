# Build log

The assignment was received on 15 December 2026. Times are approximate active implementation and verification time in the Codex sessions, excluding idle gaps. Dates use Indian Standard Time. [DEVLOG.md](DEVLOG.md) gives the engineering details.

## Day 1 — 2026-12-15
**Hours worked:** 0.75

**Shipped today:** Built the calculator and report service, added CSV import and editable AI intake, and recorded a local demo. Added SQLite and PostgreSQL storage, a separate contact table, email delivery support, public report previews and CI. Fixed a startup error, made the mobile model comparison readable and added a clarification path for empty AI output. All 22 local tests passed.

**Learned:** In the support example, switching takes $1,350 down to $90 before batching. The old model's cache credit would count savings on tokens no longer being purchased. Pricing the replacement first produces an $81 monthly estimate after batching.

**Stuck on:** The hosted database, live provider calls and public app still need verification. The interview guide needs feedback from three people who pay for LLM APIs.

**Tomorrow:** Compare estimated token counts with a real usage export, evaluate the intake prompt on two distinct jobs and start the customer interviews. Record any resulting corrections with the next day's changes.

## Day 2 — 2026-12-16
**Hours worked:** 0.12

**Shipped today:** Added a CSV preview with a cancel option and row-specific errors. Fixed a cache discount that could apply to a single request after batching. Added five regression tests. All 27 tests passed locally. Chrome verified that cancelling kept the $620 draft and confirming the sample produced a $485 monthly baseline.

**Learned:** A blank input count silently cut the apparent average in half in a two-row example. Requiring an explicit count protects the estimate. In a separate 30-call example, deferring ten of the 15 eligible calls was cheapest. The remaining 20 calls reached the assumed 90% cache hit limit.

**Stuck on:** Only the sample CSV was available. The two-workload browser check used a simulated response because no live AI key was configured. The hosted app and customer interviews are still pending.

**Tomorrow:** Check rounding against an anonymized export if available. Compare a live extraction with the two-workload fixture when credentials are available. Test that saved reports survive a service restart.

## Day 3 — 2026-12-17
**Hours worked:** 0.09

**Shipped today:** Made the health endpoint check report storage. Added an app restart test for SQLite and a disposable PostgreSQL service in CI. The CSV preview now shows the cost of the original totals and warns when whole-token rounding changes the estimate. All 30 local tests, the production build, the SQLite restart check and the Chrome flow passed.

**Learned:** The old health endpoint returned success even with a closed database. After an app restart, the saved example retained its $15,228 annual savings estimate and the public page kept the test contact private. In a synthetic million-request import, rounding 1.5 output tokens to 2 added $5 to the estimate.

**Stuck on:** Only sample and synthetic exports were available. Live intake, hosted checks and customer interviews still need real inputs.

**Tomorrow:** Test how the calculator handles an interrupted report save. Check whether retrying preserves the workload, creates a usable link and keeps the original report intact.

## Day 4 — 2026-12-18
**Hours worked:** 0.09

**Shipped today:** Fixed duplicate reports after an interrupted save. Added retry controls for opening a link and saving a discount change. All 33 tests, the production build, the local SQLite restart check and the Chrome flow passed.

**Learned:** The server can finish writing a report even when the browser sees a connection error. Two identical attempts used to create two links. With the fix, six simultaneous attempts using one key returned the same snapshot. A fresh Chrome session opened the recovered $64.80 monthly estimate with no history from the author. The original report still showed $81.

**Stuck on:** The browser checks used localhost. A public deployment, live provider checks, an anonymized usage export and customer feedback are still pending.

**Tomorrow:** Check keyboard navigation and mobile layouts at narrow widths. Test whether someone can review a long multi-workload report and copy its link without a mouse.

## Day 5 — 2026-12-19
**Hours worked:** 0.13

**Shipped today:** Fixed mobile menu navigation and keyboard focus after adding or removing a workload. Added a workload picker for long reports and a manual copy fallback when the browser blocks clipboard access. Updated narrow layouts so long dollar amounts stay together. All 33 Node tests passed. Chrome exercised an eight-workload report at five screen widths.

**Learned:** The page fit a 320-pixel screen while an amount split across three lines. Measuring the rendered number caught the problem that a page-width check missed. The keyboard test now follows the full path from the workload picker to the eighth recommendation, its math and the share dialog.

**Stuck on:** These checks used local Chrome and synthetic usage. Public deployment, live provider checks, three customer conversations and the applicant's self-assessment remain open.

**Tomorrow:** Repeat the submission checklist against the public repository. Verify the hosted URL and report link in a fresh browser if a deployment is available. Flag any remaining gaps before submission.
