# Verification

Run `npm ci` and `npm test` from the repository root. Each numbered case is also runnable with `node --import tsx --test tests/engine.test.ts` or the corresponding filename. No external account or API key is used. The HTTP test opens an ephemeral loopback port.

## tests/engine.test.ts

1. Separate per-million input and output costs on the sample workload.
2. Short prefixes and one-off requests receive no cache savings.
3. Anthropic write charges and cache reads are both included.
4. Deferred calls take batch once and are excluded from cached volume.
5. A more valuable cache rate wins over batch.
6. Unsupported discounts contribute zero.
7. A full replacement discards savings on the previous model.
8. Routing keeps hard calls on the incumbent and excludes a full switch.
9. Multiple lines receive commitment only on their remaining spend.
10. An efficient workload can have zero opportunity.
11. All 378 model, task and quality combinations conserve cost, return three eligible options and protect frontier work.

## tests/intake.test.ts

12. Correct structured extraction separates inferred fields.
13. Unknown IDs, incorrect tasks, missing fields, fabricated costs and flags fail validation.
14. Invalid counts, out-of-range percentages and oversized arrays fail.
15. Empty intake gets a specific clarification error. The report schema rejects zero lines.
16. Duplicate inferred fields are normalized independently per workload.
17. Invalid contact details, long descriptions and private report fields fail.
18. CSV aggregation uses a request-weighted average across dates.
19. CSV imports reject unknown models and inconsistent token counts.

## tests/storage.test.ts

20. A burst of 150 attempts admits 100, then resets at the next UTC day.
21. A stored lead and delivery update leave the public snapshot unchanged. The social image has the expected dimensions.

## tests/api.test.ts

22. An in-memory HTTP flow handles missing keys, good and invalid simulated provider replies, a simulated timeout, an empty extraction with a 422 response, public lookup, mail payload, recipient limits and IP throttling. The test does not send email.

## Regression cases added on 16 December

23. The engine gives no cache credit when nine of ten calls run in a batch and one remains immediate.
24. For 30 calls with 15 eligible for batching, the engine's chosen split matches the cheapest of all 16 integer splits.
25. CSV intake identifies the field and row for blank, fractional or malformed token counts.
26. CSV intake handles quoted thousands, dated model IDs, extra columns and zero-activity rows.
27. CSV intake rejects duplicate, ambiguous and missing columns before adding totals.

Cases 23–24 are in [engine.test.ts](tests/engine.test.ts). Cases 25–27 are in [intake.test.ts](tests/intake.test.ts).

## Regression cases added on 17 December

28. [API readiness](tests/api.test.ts) returns an uncached 200 for an empty reports table and a 503 with only a false readiness flag after storage closes.
29. [CSV intake](tests/intake.test.ts) compares raw token costs with rounded per-call estimates for both upward and downward rounding.
30. The CSV preview combines rows for the same model before rounding and applies the correct rates to the second model.

## Regression cases added on 18 December

31. Six concurrent saves with one key return one 201 and five 200 responses. All six snapshots match, and the public response omits the key.
32. Reusing a key with a changed workload or commitment flag returns 409. A fresh key creates a distinct report while the original stays unchanged.
33. Invalid keys return 400. Two saves without keys still get independent links.

These cases run in [api.test.ts](tests/api.test.ts).

## Restart check

Run `npm run build` and `npm run test:restart`. The [restart script](scripts/restart.ts) launches two successive Node processes on random loopback ports. The first saves a report and a fictional contact with email delivery disabled. The second checks readiness, the complete JSON snapshot, the report page's canonical sharing URL and the 1200 × 630 PNG. It checks that the contact is absent from the public JSON and HTML.

After the restart, the script also repeats the original save with the same key. It expects 200 and the exact original snapshot. Locally this uses a temporary SQLite database. GitHub Actions also supplies a disposable PostgreSQL 16 service on a random port. The script never reads the developer's `.env` or forwards the real database URL or provider keys. The app restarts between checks while storage remains available. A real hosting failover still needs a separate check.

## Browser and deployment

With Chrome installed, run `npm run build` and `npm start`. In a second terminal run `npm run test:browser`. The [browser script](scripts/browser.ts) exercises desktop and phone layouts, checks overflow and axe accessibility, opens sharing and contact, checks the PNG, toggles commitment, edits persisted lines and opens history.

The [keyboard checks](scripts/keyboard.ts) exercise menu and dialog focus, adding and removing a workload, jumping to the eighth recommendation, expanding both panels and sharing the report. A simulated clipboard tests denial and success without changing the system clipboard. The denial case checks that the entire URL is selected for manual copying.

The report fixture uses eight workloads at the supported input limits. At 320, 375, 640, 820 and 1,120 CSS pixels the test checks page width, comparison overflow and the actual text rectangles of the three headline amounts. These checks run locally in Chrome, separately from the Node tests in CI.

Chrome drops a response after a real local save, checks the local estimate and retries. It also simulates an HTML error while opening the recovered link. The browser repeats the dropped response for a discount change, reloads the tab and verifies both report IDs. A fresh browser context opens the updated link without inheriting the author's history.

The test simulates an intake failure and a two-workload response. It reloads before confirmation, checks that the estimate remains hidden, then confirms the $620 baseline. It checks a missing CSV value, previews 52,500 requests, cancels and verifies the $620 draft survived. A second import confirms the $485 sample. Chrome interrupts the first save before the request reaches the server and checks that retrying produces a two-line report.

The script writes screenshots to `tmp/` and creates example reports on the local service. Set `REFRESH_SCREENSHOTS=1` when running the browser test to update the three README images. To recreate the demo, run `npx playwright install ffmpeg` and `npm run demo`.

For a mobile audit run `npx lighthouse http://localhost:3000 --chrome-flags=--headless --only-categories=performance,accessibility,best-practices`. The local production calculator scored 94 performance, 100 accessibility and 100 best practices on 2026-12-15. Repeat with the public HTTPS URL. Targets are 85, 90 and 90 respectively. Local results do not certify the hosted site.

## Repository checks

Run `npm run check:docs` to check the 14 case-sensitive root names and reject blank documents. [scripts/check-docs.ts](scripts/check-docs.ts) checks structure only. CI also regenerates the pricing, tier and prompt references from [scripts/docs.ts](scripts/docs.ts) and fails on any difference. Run `npm run docs` and review the diff when changing the catalog or intake contract.

[GitHub Actions](https://github.com/incredible7777/TokenTrim/actions/workflows/ci.yml) runs these checks, lint, type checking, tests and the build on pushes to main or master and on pull requests.
