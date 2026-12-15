export const checked = '2026-12-15'
export const sources = {
  OpenAI: 'https://developers.openai.com/api/docs/pricing',
  Anthropic: 'https://platform.claude.com/docs/en/about-claude/pricing',
  Google: 'https://aistudio.google.com/docs/pricing',
  Mistral: 'https://docs.mistral.ai/inference/pricing',
  DeepSeek: 'https://api-docs.deepseek.com/quick_start/pricing/',
  'Together AI': 'https://docs.together.ai/docs/serverless/models',
}
export const tasks = {
  chat: 'Chat assistant',
  extract: 'Classification / extraction',
  summary: 'Summarization',
  code: 'Code generation',
  rag: 'RAG / Q&A',
  agent: 'Agentic / multi-step',
}
export const qualities = {
  frontier: 'Must stay frontier',
  balanced: 'Good enough is fine',
  budget: 'Cheapest that works',
}
export const levels = { frontier: 3, balanced: 2, budget: 1 }
export const tiers = ['Unrated', 'Economy', 'Balanced', 'Frontier']
export type Task = keyof typeof tasks
export type Quality = keyof typeof qualities
export type Provider = keyof typeof sources
export const providers = Object.keys(sources) as Provider[]
export const taskKeys = Object.keys(tasks) as Task[]
export const qualityKeys = Object.keys(qualities) as Quality[]

type Grades = [number, number, number, number, number, number]
function entry(
  id: string,
  name: string,
  provider: Provider,
  input: number,
  output: number,
  read: number | null,
  minimum: number,
  grades: Grades,
  note: string,
  legacy = false,
) {
  const write =
    provider === 'Anthropic' || (provider === 'OpenAI' && !legacy) ? input * 1.25 : input
  return {
    id,
    name,
    provider,
    input,
    output,
    read,
    write,
    minimum,
    batch: !['DeepSeek', 'Together AI'].includes(provider),
    grades: Object.fromEntries(taskKeys.map((key, i) => [key, grades[i]])) as Record<Task, number>,
    note,
    legacy,
  }
}
// Grades follow taskKeys: chat, extract, summary, code, retrieval, agent.
export const catalog = [
  entry(
    'gpt-6.2-sol',
    'GPT-6.2 Sol',
    'OpenAI',
    2,
    10,
    0.1,
    1024,
    [3, 3, 3, 2, 3, 2],
    'Strong generalist. Test sustained tool use before moving agents.',
  ),
  entry(
    'gpt-6.3-astra',
    'GPT-6.3 Astra',
    'OpenAI',
    8,
    40,
    0.4,
    1024,
    [3, 3, 3, 3, 3, 3],
    'Suited to hard reasoning and code at a high output price.',
  ),
  entry(
    'gpt-6.1-terra',
    'GPT-6.1 Terra',
    'OpenAI',
    1,
    5,
    0.05,
    1024,
    [2, 3, 3, 2, 2, 2],
    'Good writing and extraction. Check complex reasoning.',
  ),
  entry(
    'gpt-6-luna',
    'GPT-6 Luna',
    'OpenAI',
    0.1,
    0.5,
    0.01,
    1024,
    [1, 2, 2, 1, 1, 1],
    'Efficient for routine text. Test ambiguous inputs.',
  ),
  entry(
    'gpt-4o',
    'GPT-4o',
    'OpenAI',
    2.5,
    10,
    1.25,
    1024,
    [2, 2, 2, 1, 2, 1],
    'Deprecated. Included for comparing existing bills only.',
    true,
  ),
  entry(
    'fable-5.2',
    'Claude Fable 5.2',
    'Anthropic',
    8,
    40,
    0.2,
    512,
    [3, 3, 3, 3, 3, 3],
    'Built for complex, long-running tasks. Check access.',
  ),
  entry(
    'opus-5.5',
    'Claude Opus 5.5',
    'Anthropic',
    4,
    20,
    0.2,
    512,
    [3, 3, 3, 3, 3, 3],
    'Useful for difficult code and agents. Output is expensive.',
  ),
  entry(
    'sonnet-5.5',
    'Claude Sonnet 5.5',
    'Anthropic',
    2,
    10,
    0.1,
    512,
    [3, 3, 3, 2, 3, 2],
    'Versatile across tasks. Verify multi-step reliability.',
  ),
  entry(
    'sonnet-4.6',
    'Claude Sonnet 4.6',
    'Anthropic',
    3,
    15,
    0.3,
    1024,
    [2, 3, 2, 2, 2, 2],
    'Capable on structured tasks. Newer options may cost less.',
  ),
  entry(
    'haiku-5.5',
    'Claude Haiku 5.5',
    'Anthropic',
    0.1,
    0.5,
    0.01,
    512,
    [1, 2, 1, 1, 1, 1],
    'Fast classification. Check long or nuanced conversations.',
  ),
  entry(
    'gemini-4-carbon',
    'Gemini 4 Carbon',
    'Google',
    4,
    20,
    0.2,
    4096,
    [3, 3, 3, 3, 3, 3],
    'Strong reasoning. Cache hits require long prefixes.',
  ),
  entry(
    'gemini-4-hydrogen',
    'Gemini 4 Hydrogen',
    'Google',
    1.5,
    7.5,
    0.075,
    4096,
    [2, 3, 2, 2, 2, 2],
    'Useful for everyday code. Test difficult planning.',
  ),
  entry(
    'gemini-3.1-flash-lite',
    'Gemini 3.1 Flash-Lite',
    'Google',
    0.25,
    1.5,
    0.025,
    4096,
    [1, 2, 2, 1, 1, 1],
    'Built for throughput. Check subtle context and citations.',
  ),
  entry(
    'mistral-large-4',
    'Mistral Large 4',
    'Mistral',
    0.7,
    2.1,
    0.07,
    4096,
    [2, 3, 2, 2, 2, 2],
    'Multilingual generalist. Validate complex tool chains.',
  ),
  entry(
    'mistral-small-4',
    'Mistral Small 4',
    'Mistral',
    0.15,
    0.6,
    null,
    0,
    [2, 2, 2, 1, 1, 1],
    'Low-cost chat. Validate factuality and edge cases.',
  ),
  entry(
    'ministral-3b',
    'Ministral 3 3B',
    'Mistral',
    0.1,
    0.1,
    null,
    0,
    [1, 1, 1, 0, 0, 0],
    'Best for short, constrained text. Avoid complex reasoning.',
  ),
  entry(
    'deepseek-v4-pro',
    'DeepSeek V4 Pro',
    'DeepSeek',
    1.32,
    3.96,
    0.044,
    512,
    [2, 3, 2, 2, 2, 2],
    'Reasoning model. Peak rates assumed, no batch credit.',
  ),
  entry(
    'deepseek-flash',
    'DeepSeek Flash',
    'DeepSeek',
    0.3,
    1.2,
    0.006,
    512,
    [2, 2, 2, 1, 2, 1],
    'Economical retrieval. Peak rates assumed, test long chains.',
  ),
  entry(
    'glm-5.3',
    'GLM-5.3',
    'Together AI',
    1.26,
    3.96,
    0.234,
    4096,
    [2, 3, 2, 2, 2, 2],
    'Hosted open weights. Evaluate tool calls on your own stack.',
  ),
  entry(
    'muse-glimmer',
    'Muse Glimmer 30B',
    'Together AI',
    0.35,
    1.5,
    0.04,
    4096,
    [2, 2, 2, 1, 1, 1],
    'Mid-size hosted option. Check difficult prompts.',
  ),
  entry(
    'qwen3.5-9b',
    'Qwen3.5 9B',
    'Together AI',
    0.17,
    0.25,
    null,
    0,
    [1, 2, 1, 1, 1, 0],
    'Compact open weights. Check accuracy on multi-part inputs.',
  ),
]
export type Model = (typeof catalog)[number]
export function model(id: string) {
  const match = catalog.find((m) => m.id === id)
  if (!match) throw new Error('Unknown model')
  return match
}
export type Workload = {
  model: string
  requests: number
  input: number
  output: number
  task: Task
  quality: Quality
  prefix: number
  batch: number
}
export const starter: Workload = {
  model: 'gpt-6.2-sol',
  requests: 150000,
  input: 2000,
  output: 500,
  task: 'chat',
  quality: 'balanced',
  prefix: 60,
  batch: 20,
}
export const examples: Record<string, Workload[]> = {
  'Customer support bot': [starter],
  'Nightly ticket tagging': [
    {
      ...starter,
      model: 'sonnet-5.5',
      task: 'extract',
      quality: 'budget',
      input: 750,
      output: 50,
      requests: 200000,
      prefix: 10,
      batch: 100,
    },
  ],
  'Engineering team': [
    {
      ...starter,
      model: 'opus-5.5',
      task: 'code',
      quality: 'frontier',
      input: 8000,
      output: 2000,
      requests: 85000,
      prefix: 50,
      batch: 10,
    },
    {
      ...starter,
      model: 'gemini-4-carbon',
      task: 'rag',
      requests: 40000,
      input: 12000,
      output: 400,
      prefix: 40,
      batch: 0,
    },
  ],
}
