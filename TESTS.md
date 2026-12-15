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

## Browser and deployment

With Chrome installed, run `npm run build` and `npm start`. In a second terminal run `npm run test:browser`. The script in scripts/browser.ts exercises the calculator and report in desktop and phone layouts, checks overflow and axe accessibility, opens sharing and contact, checks the PNG, toggles commitment, edits persisted lines, mocks AI failure and review, opens history and imports the sample CSV. It refreshes three README screenshots and creates example reports on the configured local service. To recreate the demo, run `npx playwright install ffmpeg` and `npm run demo`.

For a mobile audit run `npx lighthouse http://localhost:3000 --chrome-flags=--headless --only-categories=performance,accessibility,best-practices`. The local production calculator scored 94 performance, 100 accessibility and 100 best practices on 2026-12-15. Repeat with the public HTTPS URL. Targets are 85, 90 and 90 respectively. Local results do not certify the hosted site.

## Repository checks

Run `npm run check:docs` to check the 14 case-sensitive root names and reject blank documents. [scripts/check-docs.ts](scripts/check-docs.ts) checks structure only. CI also regenerates the pricing, tier and prompt references from [scripts/docs.ts](scripts/docs.ts) and fails on any difference. Run `npm run docs` and review the diff when changing the catalog or intake contract.

[GitHub Actions](https://github.com/incredible7777/TokenTrim/actions/workflows/ci.yml) runs these checks, lint, type checking, tests and the build on pushes to main or master and on pull requests.
