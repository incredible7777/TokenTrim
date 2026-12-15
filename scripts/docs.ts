import { readFileSync, writeFileSync } from 'node:fs'
import {
  catalog,
  checked,
  providers,
  sources,
  taskKeys,
  tasks,
  tiers,
  type Model,
} from '../src/catalog.ts'
import { instructions, schema } from '../server/intake.ts'

const evidence: Record<string, string> = {
  OpenAI: 'https://developers.openai.com/api/docs/models',
  Anthropic: 'https://platform.claude.com/docs/en/about-claude/pricing',
  Google: 'https://aistudio.google.com/docs/models',
  DeepSeek: 'https://api-docs.deepseek.com/updates/',
  'Together AI': 'https://docs.together.ai/docs/serverless/models',
  'mistral-large-4': 'https://docs.mistral.ai/models/mistral-large-4-0',
  'mistral-small-4': 'https://docs.mistral.ai/models/mistral-small-4-0-26-03',
  'ministral-3b': 'https://docs.mistral.ai/models/ministral-3-3b-25-12',
  'gpt-4o': 'https://developers.openai.com/api/docs/models/gpt-4o',
}
const priceUrl = (m: Model) => (m.legacy ? evidence[m.id] : sources[m.provider])
const dollars = (n: number) => '$' + Number(n.toFixed(6))
const sections = providers.map((p) => {
  const lines = catalog
    .filter((m) => m.provider === p)
    .map((m) => {
      const suffix = ' — ' + priceUrl(m) + ' — checked ' + checked
      const cached =
        m.read === null
          ? 'no cache savings modeled'
          : 'write ' + dollars(m.write) + ' / read ' + dollars(m.read) + ' per 1M tokens'
      const batch = m.batch
        ? 'input ' + dollars(m.input / 2) + ' / output ' + dollars(m.output / 2) + ' per 1M tokens'
        : 'no discount modeled'
      return (
        '- ' +
        m.name +
        ': input ' +
        dollars(m.input) +
        ' / output ' +
        dollars(m.output) +
        ' per 1M tokens' +
        suffix +
        '\n- Prompt caching: ' +
        cached +
        suffix +
        '\n- Batch: ' +
        batch +
        suffix
      )
    })
  return '## ' + p + '\n\n' + lines.join('\n')
})
writeFileSync(
  'PRICING_SOURCES.md',
  `# Text API pricing

USD list rates. Quantities are in millions of billed text tokens. Snapshot checked ${checked}. Run \`npm run docs\` after changing the catalog. The app does not fetch new prices automatically.

${sections.join('\n\n')}

## Assumptions and exceptions

- [OpenAI cache rules](https://developers.openai.com/api/docs/guides/prompt-caching) use 1,024 tokens and a 30-minute write rate for GPT-6. [GPT-4o](https://developers.openai.com/api/docs/models/gpt-4o) is a legacy bill comparator only. Its first read is modeled at ordinary input cost.
- [Claude caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) uses five-minute writes, with 512 tokens for the 5.x entries and 1,024 for Sonnet 4.6. Input is capped at 100,000 so Haiku stays in its first band.
- [Google implicit caching](https://aistudio.google.com/docs/caching) assumes no storage and no extra write cost at the snapshot date. Recheck Gemini 4 before January 12, 2027. Use 4,096 as the Gemini 4 minimum and as a conservative estimate for Flash-Lite.
- [Mistral batch](https://docs.mistral.ai/inference/batch-processing) is half price. For Mistral Large and Together models with a listed read price, use a conservative 4,096-token threshold. This is a planning assumption. [Together batch](https://docs.together.ai/docs/inference/batch/overview) gives no listed text discount on these models.
- [DeepSeek](https://api-docs.deepseek.com/quick_start/pricing/) offers two direct tiers. Use peak prices. Off-peak traffic is half price and would reduce the baseline. [Automatic cache](https://api-docs.deepseek.com/guides/kv_cache/) uses an assumed 512-token minimum here.
- All models use a maximum 90% prefix hit ratio, at least two cold calls per stream, and no extra write fee unless explicitly priced. No stacking cache and batch on the same call. Baselines assume uncached, synchronous traffic. Existing discounts, taxes, tools, regional uplifts and negotiated rates are excluded.
- The 20% Meterline commitment is a fictional scenario from the assignment. It applies after all other savings and defaults off. It is not a published provider price.
`,
)
const header = taskKeys.map((k) => tasks[k]).join(' | ')
const rows = catalog.map(
  (m) =>
    '| [' +
    m.name +
    '](' +
    (evidence[m.id] ?? evidence[m.provider]) +
    ') | ' +
    taskKeys.map((k) => tiers[m.grades[k]]).join(' | ') +
    ' | ' +
    m.note +
    ' |',
)
writeFileSync(
  'MODEL_TIERS.md',
  `# Task fit

Each model name links to provider evidence for that row. Grades are editorial judgments as of ${checked}. They do not imply equal benchmark scores or guaranteed accuracy. The provider descriptions support intended use, context and tool availability. They do not measure this user's workload.

| Model | ${header} | Trade-off |
|---|---|---|---|---|---|---|---|
${rows.join('\n')}

## Selection policy

- Economy handles constrained labels, boilerplate or short passages. Balanced requires following multiple instructions reliably. Frontier reserves hard reasoning for the most capable candidates. Unrated models cannot receive that task.
- Classification favors structured output. Summaries favor faithful compression. Chat rewards conversational consistency. Retrieval needs grounded synthesis. Code and agentic tasks put more weight on difficult reasoning and tool use. Compact models get no credit for capabilities without a plausible task fit.
- Together lists sizes, structured output and tool support. Relative placement within that group is particularly uncertain. DeepSeek Flash's improvements in the provider changelog support trying it on retrieval. These are starting points for evaluation, not independent benchmark results.
- Only balanced traffic may route one tier lower, with an explicit easy subset. Assumed splits are 30% chat, 60% extraction, 40% summaries, 15% code, 25% retrieval and 10% agents. Simple labels are easier to isolate than steps in a dependent tool chain. A production route needs a measured classifier and fallback.
- Rank by full monthly cost after eligible discounts. Show three qualifying options even if more expensive. Keep the incumbent when switching does not save money, and flag it if below target. GPT-4o can be an incumbent only. Validate against representative examples and latency constraints before adopting any change.
`,
)
const prompt = readFileSync('server/intake.ts', 'utf8')
if (!prompt.includes('max_output_tokens:')) throw new Error('Check the intake documentation.')
writeFileSync(
  'PROMPTS.md',
  `# Plain-English intake

Only the server calls the [Responses API](https://developers.openai.com/api/docs/guides/structured-outputs). It uses [GPT-6 Luna](https://developers.openai.com/api/docs/models/gpt-6-luna), reasoning effort none, store false, a 2,000-token output ceiling and a 12-second timeout. No tools or conversation history. The user input is exactly the trimmed description, separate from instructions.

## Full instructions

\`\`\`text
${instructions}
\`\`\`

## Strict output schema

\`\`\`json
${JSON.stringify(schema, null, 2)}
\`\`\`

## Design and limits

The original prompt said “If no workload is described, refuse.” For the fixture “What does a token cost?” the natural empty result failed the original minimum of one line. The updated prompt permits an empty list as the only no-workload signal. In tests/api.test.ts the simulated provider returns that list, the server gives a targeted HTTP 422 message and the draft stays available. The separate report schema still requires at least one line. Inference labels are deduplicated per line.

The model ID implies the provider, which prevents contradictory pairs. Each line carries its own inferred list. Consider “40k support chats with a long prompt, plus nightly tagging for 200k tickets.” A single shared list of assumptions could not express that only the second job could wait. The per-line representation solves that ambiguity. This is a design example, not a measured prompt experiment.

The malformed fixtures in tests/intake.test.ts exercise missing quality, unknown model, invented cost, impossible percentages and invalid inference flags. Zod rejects the entire payload. On error the existing manual draft remains editable. The browser blocks pricing until review. A schema can enforce shape but cannot guarantee that guessed counts or flags are correct. No paid model trial was conducted during this build.
`,
)
