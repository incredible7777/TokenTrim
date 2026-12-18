# Architecture

```mermaid
flowchart LR
  Browser[React and TypeScript] -->|manual or local CSV| Draft[Browser draft]
  Browser -->|description| API[Express]
  API -->|atomic reservation| DB[(SQLite or PostgreSQL)]
  API -->|bounded extraction| AI[OpenAI Responses]
  AI --> Validate[Strict Zod validation]
  Validate --> Review[Editable review]
  Review --> Draft
  Draft -->|confirmed lines| Engine[Deterministic cost engine]
  Engine -->|server recomputes| DB
  DB -->|snapshot| Report[Public report and PNG]
  Report -->|optional contact| Lead[Private lead endpoint]
  Lead --> DB
  Lead --> Resend
```

## Flow

React maintains at most eight workloads. The draft, raw description, review state and 25 recent report links stay in local storage. A provider is derived from a catalog ID. CSV aggregation runs on the client. AI sends only the description to our server. The server requests strict structured output and validates it again. Failure preserves the manual form. Successful extraction hides costs until confirmation. Neither the original prose nor a CSV file is written into report storage.

The summary estimates uncached synchronous spend. The request body contains typed workload parameters and the commitment flag. The API rejects unknown fields, recalculates from its own catalog and stores the complete result under a 32-character hexadecimal ID. A report contains its pricing snapshot and date, so historical links retain the original numbers. Editing or changing a discount creates a fresh report with current rates.

Express serves metadata to crawlers and a 1200 × 630 social card rendered by resvg with a packaged font. Robots are asked to skip report pages. The unpredictable URL is a bearer link. Anyone with it can read volumes and models. The separate leads table receives email and optional company, role, band and intent after a report exists. The report handler never queries this table. The server calls Resend with a fixed subject and trusted origin, then stores the delivery status. A provider outage leaves the report usable. The application currently retains saved reports and leads until operator deletion. Define retention and a deletion channel before collecting real business contacts.

## Recovering a save

The browser generates a random UUIDv4 as the `Idempotency-Key` for a new report. Until the server confirms the save, the tab retains the key and a SHA-256 digest of the page path, workloads and commitment flag in session storage. Only the last pending save is kept. If storage is blocked, in-memory retries work until the page closes or reloads. Different inputs start a new save.

The server hashes the prefix `report:` and the normalized key, then takes the first 32 hex characters as the public ID. A single insert uses the primary key to prevent concurrent requests from overwriting each other. The first write returns 201. On a conflict the server checks the original workloads and commitment flag, returning the stored snapshot with 200 for a match or 409 for different inputs. Invalid keys return 400. Clients that omit the header still get independent IDs. Every attempt counts toward the hourly limit.

## Storage availability

The hosting health check at `/api/health` runs a read against the reports table and returns an uncached readiness flag. An empty table is healthy. Failed reads return HTTP 503 without database details. PostgreSQL connection acquisition and query execution have separate six-second timeouts. The pool handles lost idle connections so a later check can reconnect. A successful read alone cannot prove write access, so the restart test also saves a report, records a contact and opens the report again from a new process.

## Why this stack

A small interactive calculator benefits from React's composable controls. TypeScript shares the cost engine between the browser and Node. Zod validates unknown external data. Vite emits cacheable static assets with a lazy CSV parser. One Express service keeps the API, social previews and UI on the same origin. Local SQLite needs no account. A small parameterized SQL adapter uses PostgreSQL for durable cloud storage and atomic cross-instance quotas.

## Cost and latency controls

- Reject JSON above 12 KB. Descriptions are 8–1,500 characters. The fixed instructions and schema are server-owned. No retries, tools, model selection or user-calculated spend are accepted. Stop after 12 seconds or 2,000 output tokens. Disable intake if the key is absent.
- At [Luna standard rates](https://developers.openai.com/api/docs/pricing), even 32,000 input tokens at $0.10 per million and 2,000 output at $0.50 per million cost $0.0042. The bounded request, prompt and schema fit well inside that conservative input allowance. Even at the 1.25× write rate the estimate stays below $0.0051. Reserve $0.05 per attempt before calling, including failures. A SQL upsert allows only 100 reservations per UTC day across all visitors, a maximum of $5 in reservations. Exhaustion returns HTTP 429 and manual mode. The hard limit assumes these prices, one shared database and a dedicated key. Recheck rates on each model change and do not share the key with other workloads.
- Fixed hourly IP limits are 6 intake calls, 5 lead submissions, 90 report writes and 180 image requests. Quotas store hashed addresses. Expired buckets are pruned probabilistically. Mail also stops after three attempts per address or 90 per UTC day. Verify trusted proxy hops before exposing the service.
- A Resend attempt times out after eight seconds. The UI has an 18-second network deadline. The public URL is built from deployment configuration to avoid trusting request host headers. The production browser policy limits scripts and outbound connections to the same origin.

## Calculation policy

Baseline = requests × (average input × input price + average output × output price) / 1,000,000. Compare the incumbent with qualifying substitutes that do not raise list spend. Also price a split with easy traffic on a smaller model for balanced workloads.

For each model stream, compare batching no calls, batching all eligible calls and, when feasible, leaving exactly 20 calls outside the batch. Only immediate calls count toward cache savings. Allow two cold calls and cap hits at 90% of immediate volume. The two limits meet at 20 calls. Between these points the savings change linearly wherever caching pays, so testing these splits finds the cheapest plan without looping over request counts. Respect each model's minimum prefix and deduct any extra write charges. Skip caching if it would increase spend.

Apply a hypothetical 20% commitment to the remaining cost only if requested. Rank full-model options before that commitment. Annual savings equal 12 times the unrounded difference. Keep changes that do not meet the user's quality floor out of the switch candidates.

## At 10,000 reports per day

The average write rate is modest. Size connection pools for bursts, serve static assets and immutable cards at a CDN, and cache report reads by ID. Use a bounded worker pool for PNG creation and a durable transactional outbox for mail. Track p95 time, quota rejections, cache hit forecasts versus observed usage and email failures. Move expiry cleanup to a scheduled job and define data retention. Keep AI admissions atomic in one database and keep the same dollar cap unless the budget owner changes it. Most users will use manual intake after the first 100 admissions. Monitor that friction separately from calculator completions.
