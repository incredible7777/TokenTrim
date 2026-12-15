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

## Next experiments

- Evaluate intake on paired real-time and overnight workloads, including a question without a workload.
- Verify report persistence across a PostgreSQL service restart and inspect a shared link from a signed-out browser.
- Ask three API buyers to check one recommendation against their own cost assumptions. Record only approved quotes and the product decision each conversation changes.
