# TokenTrim

[![CI](https://github.com/incredible7777/TokenTrim/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/incredible7777/TokenTrim/actions/workflows/ci.yml)

TokenTrim helps engineers and founders estimate their LLM API bills and compare cheaper ways to serve each task. Describe a workload, enter counts manually or import a month of usage, then share a report with current spend, model alternatives and annual savings. No account is required.

[Watch the demo](https://raw.githubusercontent.com/incredible7777/TokenTrim/main/docs/demo.webm) · [Download the video](docs/demo.webm) · [Deployment instructions](#deploy-online) · [Test coverage](TESTS.md)

**Source code** [incredible7777/TokenTrim](https://github.com/incredible7777/TokenTrim)

**Local app** [http://localhost:3000](http://localhost:3000)

**Hosted app** Pending deployment. Manual calculations and reports work locally without credentials.

![Calculator with a sample support workload](docs/calculator.png)

<details>
<summary>Report and mobile screenshots</summary>

![Savings report with a breakdown and three alternatives](docs/report.png)

<img src="docs/mobile.png" alt="Mobile calculator" width="360" />

</details>

## Run locally

Use Node 22.23.2 with npm. From a fresh terminal run

```sh
git clone https://github.com/incredible7777/TokenTrim.git
cd TokenTrim
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Stop with Ctrl+C. On Windows use `npm.cmd` if PowerShell blocks the npm script. For the built version run

```sh
npm run build
npm start
```

Run one server at a time. If port 3000 is busy, set `PORT=3100` in a local `.env`. Local reports and leads persist in `data/tokentrim.sqlite`. Node 22 may print an experimental SQLite warning. Keep this database private. A localhost link works only on that machine.

The default calculator is prefilled. Try **Load example → Engineering team** for two workloads. For **Import CSV**, export one month of OpenAI usage by model with request counts and total input and output tokens. Fill in each count, using zero for zero usage. The file stays in your browser.

Try the [sample file](public/usage-example.csv). The preview should show 52,500 requests across two models. **Cancel** keeps your draft. Choose **Import and review** to replace it, check the rounded per-call averages and task settings, then confirm. The sample's baseline is $485 per month.

The preview prices the original token totals at the catalog's list rates. If rounding the averages to whole tokens changes the displayed cost, the preview also shows the estimate the calculator will use. Neither figure includes account-specific discounts.

### Review a long report with the keyboard

Try **Load example → Engineering team** and calculate savings. Under **Workload recommendations**, tab to **Jump to workload**, choose a task with the arrow keys, then tab to **Go** and press Enter. Focus moves to that workload. Use Tab and Enter to open its model options and math.

Open **Share this report** and choose **Copy link**. If the browser blocks copying, the full URL is selected for Ctrl+C or Command+C. Escape closes the dialog and returns focus to the button that opened it.

### If the connection drops

Choose **Retry saving** in the same tab. If the server already saved the calculation, the retry opens its original link. If the request never arrived, the retry saves the local estimate. Sharing and email become available once the server confirms the save.

When a discount change fails, the old link still shows the original numbers. Retry to open the updated version. If a link fails to load, **Retry opening report** reads it again without creating a new one. The tab remembers only the most recent unconfirmed save. Closing the tab or changing the inputs can start a separate save.

## Configuration

The manual workflow, local reports, CSV and social cards run without a .env file. To enable services locally, copy `.env.example` to `.env`, fill only the variables needed, then restart. Keep keys in server environment variables.

| Variable | Use |
|---|---|
| PORT | Defaults to 3000 locally. Hosting platforms supply a port. |
| SQLITE_PATH | Optional local database path. Defaults to `data/tokentrim.sqlite`. Keep it outside public assets and source control. |
| DATABASE_URL | A TLS-enabled PostgreSQL connection string for hosting. Omit for local SQLite. Tables are created automatically. |
| PUBLIC_URL | Canonical HTTPS origin including the scheme. On Render leave unset to use RENDER_EXTERNAL_URL. Do not copy the example localhost URL into production. |
| NODE_ENV | Set to production online. Hosted mode refuses to start without PostgreSQL and HTTPS. |
| TRUST_PROXY_HOPS | Defaults to 0 for direct connections. Use 1 only behind a single trusted proxy and verify your host's network path. |
| OPENAI_API_KEY | Enables structured extraction through the server. Use a dedicated project key with access to GPT-6 Luna. Missing key, timeout, invalid responses and exhausted quotas fall back to manual input. |
| RESEND_API_KEY and EMAIL_FROM | Set both for [Resend](https://resend.com/docs/api-reference/emails/send-email) delivery. Use a verified sender. Without them the server saves the lead and offers a bookmark. |
| BOOKING_URL | Optional HTTPS scheduling link offered after a high-savings call request. Without it the request remains in the leads table for follow-up. |

## Deploy online

The frontend and API run together as a Node web service. A static upload of `dist/` alone leaves out the API and share previews.

1. Push the source, lockfile and docs to your own GitHub repository. Confirm `.env`, `node_modules` and `data` are excluded.
2. Create a PostgreSQL database, for example on [Neon](https://neon.com/docs/connect/connect-from-any-app). Copy the pooled connection string with TLS enabled. The connection role needs permission to create tables in its schema.
3. In [Render](https://dashboard.render.com/), choose **New → Blueprint**, connect the repository and use [render.yaml](render.yaml). Enter DATABASE_URL when prompted. [Render provides the service URL](https://render.com/docs/environment-variables) automatically. For a manual [Node web service](https://render.com/docs/deploy-node-express-app) use the build command `npm ci --include=dev && npm run build`, start command `npm start`, Node 22.23.2, NODE_ENV=production and the settings above.
4. Add OPENAI_API_KEY, RESEND_API_KEY and EMAIL_FROM in the hosting dashboard for the full intake and mail flow. Save changes and deploy. Use the assigned HTTPS origin as PUBLIC_URL if using another host or a custom domain. Confirm proxy settings.
5. Visit `/api/health` and expect HTTP 200 with `{"ok":true}`. A 503 means the server could not read the reports table. Calculate a report and open its URL in a private window. Confirm the preview image URL works, email reaches a test inbox you control, and the report survives a restart. Run mobile Lighthouse against the live URL. Add that URL above and check GitHub Actions on main.

For other hosts run the same Node commands with persistent PostgreSQL and an HTTPS reverse proxy. A free host may take longer on its first request after sleeping.

## Decisions

1. **React, TypeScript and Vite** keep form state, field review and client validation maintainable. Express serves the small amount of dynamic HTML that link previews need. The full interactive view needs JavaScript.
2. **SQLite locally and PostgreSQL online** remove local setup friction while keeping quotas and snapshots shared across production instances. CI checks report persistence across app restarts with both adapters.
3. **One AI boundary** lets a model infer missing fields. It cannot set a price. Users explicitly review guesses, which adds a step but prevents hidden assumptions.
4. **Conservative discount ordering** compares switching with partial routing and avoids stacking batch and caching on a request. Some providers support combinations that could save more.
5. **Immutable, unlisted reports** make links usable by teammates without sign-in. Anyone with the link can see usage. Contact data lives separately. Changing the commitment creates a new snapshot.

## Verification and scope

```sh
npm run check:docs
npm run lint
npm run typecheck
npm test
npm run build
npm run test:restart
```

See [TESTS.md](TESTS.md) for browser checks. Run `npm run docs` to regenerate [pricing](PRICING_SOURCES.md), [model tiers](MODEL_TIERS.md) and [prompts](PROMPTS.md) from source. Review the [architecture](ARCHITECTURE.md) before changing quotas or storage.

The catalog is a dated snapshot of 21 models across six providers, including one legacy baseline. Prices are per million text tokens. Task tiers and routing percentages are estimates. Price notifications collect opt-ins only. Automated price monitoring is outside this build. Meterline is fictional and the 20% contract scenario is illustrative.

The local tests use simulated provider responses. Live OpenAI, Resend, hosted PostgreSQL and hosted Lighthouse checks require deployment configuration.

## Project notes

| Topic | Documents |
|---|---|
| Implementation and testing | [Architecture](ARCHITECTURE.md), [development log](DEVLOG.md), [daily build log](BUILD_LOG.md), [retrospective](RETRO.md), [tests](TESTS.md) |
| Assumptions | [Pricing sources](PRICING_SOURCES.md), [task tiers](MODEL_TIERS.md), [intake prompt](PROMPTS.md) |
| Product planning | [Go-to-market](GTM.md), [unit economics](UNIT_ECONOMICS.md), [customer conversations](CUSTOMER_CONVERSATIONS.md), [landing copy](LANDING_COPY.md), [metrics](METRICS.md) |
