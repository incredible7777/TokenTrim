# TokenTrim development log

This file records engineering decisions and reproducible checks. [BUILD_LOG.md](BUILD_LOG.md) records time and progress by date. [RETRO.md](RETRO.md) describes the problems found during implementation.

## 2026-12-15 — Calculator and reports

### A bill an engineer can check

The sample support workload makes 150,000 calls per month. Each call uses 2,000 input and 500 output tokens. At $2 and $10 per million respectively, input costs $600 and output costs $750. The baseline is $1,350.

For the balanced chat target, Mistral Small 4 costs $45 for each side of that same volume. The model change saves $1,260. A fifth of the calls can wait, so a 50% batch discount saves another $9. There is no cache credit for that model in the catalog. The resulting spend is $81 per month, a potential $15,228 per year in savings. This is a synthetic example. It assumes comparable output length and a successful quality evaluation.

A regression test in [tests/engine.test.ts](tests/engine.test.ts) checks the $81 outcome. A separate test uses the smaller model as the incumbent and checks that routing excludes a full replacement. Both tests guard against presenting two incompatible savings plans as a single result.

### Intake and review

The earliest structured response had to contain one or more workloads. The instruction to refuse unrelated questions did not give the model a valid way to send an empty answer. A fixture for “What does a token cost?” reproduced the schema rejection. [The intake fix](https://github.com/incredible7777/TokenTrim/commit/57d8654) introduced an empty-list signal. The API now returns a specific clarification message while keeping the prior draft. A separate validator still prevents an empty report.

The test suite exercises simulated provider output. A live response is still needed to evaluate whether the model marks every inferred field on a multi-task description.

### Browser review

The desktop comparison initially needed sideways scrolling on a phone. The page-width assertion passed, but the screenshot hid the monthly price and trade-off. The mobile layout now shows each candidate's details vertically. After the footer attribution was removed, the browser check verified that the methodology and privacy control remained available.

The local production home page scored 94 for mobile performance, 100 for accessibility and 100 for best practices in Lighthouse. Those scores describe one local run. The hosted app needs its own audit.

### Storage and sharing

An immutable snapshot contains the workload, model data, calculation and date. Contact capture writes to a separate table. An integration test saves a private contact and fetches the report again to check it is unchanged. The generated preview displays savings and the number of workloads. It never includes the contact or the raw description.

### Reproduce the checks

Run `npm ci`, `npm run check:docs`, `npm run lint`, `npm test` and `npm run build`. The build includes type checking. See [TESTS.md](TESTS.md) for browser instructions, coverage and which services are simulated.

## 2026-12-16 — Usage imports and discount calculations

### A missing value changed the estimate

Two rows each contained ten requests for the same model. The first reported 1,000 input tokens and the second left that cell blank. Converting the blank to zero produced an average of 50 tokens per call. There was no evidence for that average. The importer now asks for the missing count and identifies the row and field. It also checks for two headers that map to the same count.

The new preview shows the combined monthly requests and rounded per-call counts before changing the draft. In Chrome, cancelling an import kept the previous $620 estimate. Confirming the [sample](public/usage-example.csv) yielded 50,000 calls costing $470 and 2,500 calls costing $15. The $485 total agrees with the raw token totals for this fixture. Rounding can introduce a difference for other files.

### One call cannot warm its own cache

With ten requests and nine deferred, the old calculation included the nine batched calls in its cache hit estimate. That credited $0.001704 to the single immediate call. Removing the credit changed the estimate from $0.047796 to $0.0495. The new [engine tests](tests/engine.test.ts) also check a 30-call example. Deferring ten of the 15 eligible calls leaves 20 immediate calls, with two writes and 18 reads. Checking all 16 splits independently confirmed the minimum cost of $0.1086.

### Two workloads in one review

The browser test supplied a simulated response with 40,000 immediate support chats and 200,000 overnight tagging requests. On reload the two jobs retained their separate batch settings and inferred fields. The app withheld the total until confirmation. This verifies the review interface. Evaluating the prompt itself still requires a live model.

## 2026-12-17 — Report availability and CSV rounding

### A healthy response with an unusable database

Closing an in-memory database caused report lookup to fail with “database is not open”. The health endpoint still returned HTTP 200 because it sent a constant value. It now runs a small read against the reports table. The test checks both an empty database and a closed one. The first returns 200 and the second returns 503. The response contains only a boolean, with caching disabled.

### A new process opens the same report

The [restart check](scripts/restart.ts) saved the support example with $15,228 in potential annual savings, added a fictional contact, and stopped the app. A new Node process opened the same SQLite file. The report matched the original JSON, the share page referenced the right URL and the card was 1200 × 630. The public JSON and HTML contained neither the email nor the company. CI repeats this sequence using PostgreSQL 16. This tests an application restart with persistent storage. Testing an outage of the database service itself is a separate exercise.

### What half a token costs

A synthetic GPT-4o export had one million requests, 100 million input tokens and 1.5 million output tokens. At catalog rates the raw totals cost $250 + $15 = $265. The calculator takes whole token counts, so rounding 1.5 to 2 raised the estimate to $270. With 1.4 output tokens per request, rounding down changed $264 to $260. The preview now shows a second amount when rounding changes the displayed cost. The original file and the preview prices stay out of the saved report.

## 2026-12-18 — Interrupted saves

### One calculation, two links

Repeating the same request against a temporary database returned two HTTP 201 responses. Both IDs were readable. A timeout after a completed write could therefore leave a separate report behind each time someone clicked retry.

The [save endpoint](server/api.ts) now uses a key that stays constant for retries of the same calculation. A single database insert decides which request creates the report. In the [concurrency test](tests/api.test.ts), one attempt created the snapshot and five received the original. Changing the commitment flag or request count with that key returned 409 and left the original intact. The restart test confirmed that the SQLite result also survives a new Node process.

### Two different interruptions

The [Chrome check](scripts/browser.ts) forwarded the support example to the local server, waited for a successful write and then dropped its response. Retrying recovered that exact ID and added one history entry. An HTML error while loading the report was recoverable with a second read. For the $485 CSV example, Chrome blocked the request before it reached the server. Both workloads remained in the local estimate and the retry created a two-line report.

On a 375-pixel screen, Chrome dropped the reply to a committed-capacity change. The original link kept its $81 monthly estimate. After reloading the tab, repeating the change recovered the already-saved $64.80 version. A fresh browser context opened that link with no local history. This used localhost. The public URL still needs testing.

## 2026-12-19 — Keyboard navigation and narrow reports

### Focus after a change

Opening the mobile menu left focus on its trigger. Tab went to Import CSV because the menu links came earlier in the page. Escape left the menu open. The first link now receives focus on opening. Escape returns focus to the trigger. Adding a workload also used to move the screen while leaving focus at Add workload, beyond the new fields. The new heading receives focus so the next Tab reaches its controls. Removing a workload focuses the nearest remaining heading.

### Reading the eighth recommendation

The new picker moves directly to a workload heading. The [keyboard test](scripts/keyboard.ts) selected the last of eight workloads, expanded its alternatives and calculation, then opened Share this report. The simulated clipboard rejected the first attempt. The app selected the entire URL for manual copying. A second attempt passed the exact report link to the simulated clipboard. Escape returned focus to the share button.

### Measuring the actual numbers

At 320 CSS pixels the original report displayed $3,456,000,000.00 over three lines despite having no page overflow. At 640 pixels, an inner comparison table needed 623 pixels and had only 547. The revised layout stacks long totals, sizes the digits to the space available and switches the comparison to rows on narrow tablets. The first test incorrectly inferred wrapping from the height of a stretched grid cell at 820 pixels. Measuring the text rectangles directly confirmed that all three amounts fit on one line each at all five widths.

## Next experiments

- Compare the rounded estimate with an anonymized monthly usage export and quantify the difference.
- Evaluate live intake on paired real-time and overnight workloads, including a question without a workload.
- Verify report persistence across a PostgreSQL service restart and inspect a shared link from a signed-out browser.
- Ask three API buyers to check one recommendation against their own cost assumptions. Record only approved quotes and the product decision each conversation changes.
