import { readdirSync, readFileSync } from 'node:fs'

const required = [
  'README.md',
  'ARCHITECTURE.md',
  'DEVLOG.md',
  'BUILD_LOG.md',
  'RETRO.md',
  'TESTS.md',
  'PRICING_SOURCES.md',
  'MODEL_TIERS.md',
  'PROMPTS.md',
  'GTM.md',
  'UNIT_ECONOMICS.md',
  'CUSTOMER_CONVERSATIONS.md',
  'LANDING_COPY.md',
  'METRICS.md',
]

// Compare names directly so lowercase variants also fail on Windows.
const root = new Set(
  readdirSync('.', { withFileTypes: true })
    .filter((file) => file.isFile())
    .map((file) => file.name),
)
const missing = required.filter((file) => !root.has(file) || !readFileSync(file, 'utf8').trim())
if (missing.length) throw new Error('Missing or empty root documents: ' + missing.join(', '))
console.log('All ' + required.length + ' required root documents are present and nonempty.')
console.log(
  'This checks file structure only. Review interview evidence, build history and live deployment separately.',
)
