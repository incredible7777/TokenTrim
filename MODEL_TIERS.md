# Task fit

Each model name links to provider evidence for that row. Grades are editorial judgments as of 2026-12-15. They do not imply equal benchmark scores or guaranteed accuracy. The provider descriptions support intended use, context and tool availability. They do not measure this user's workload.

| Model | Chat assistant | Classification / extraction | Summarization | Code generation | RAG / Q&A | Agentic / multi-step | Trade-off |
|---|---|---|---|---|---|---|---|
| [GPT-6.2 Sol](https://developers.openai.com/api/docs/models) | Frontier | Frontier | Frontier | Balanced | Frontier | Balanced | Strong generalist. Test sustained tool use before moving agents. |
| [GPT-6.3 Astra](https://developers.openai.com/api/docs/models) | Frontier | Frontier | Frontier | Frontier | Frontier | Frontier | Suited to hard reasoning and code at a high output price. |
| [GPT-6.1 Terra](https://developers.openai.com/api/docs/models) | Balanced | Frontier | Frontier | Balanced | Balanced | Balanced | Good writing and extraction. Check complex reasoning. |
| [GPT-6 Luna](https://developers.openai.com/api/docs/models) | Economy | Balanced | Balanced | Economy | Economy | Economy | Efficient for routine text. Test ambiguous inputs. |
| [GPT-4o](https://developers.openai.com/api/docs/models/gpt-4o) | Balanced | Balanced | Balanced | Economy | Balanced | Economy | Deprecated. Included for comparing existing bills only. |
| [Claude Fable 5.2](https://platform.claude.com/docs/en/about-claude/pricing) | Frontier | Frontier | Frontier | Frontier | Frontier | Frontier | Built for complex, long-running tasks. Check access. |
| [Claude Opus 5.5](https://platform.claude.com/docs/en/about-claude/pricing) | Frontier | Frontier | Frontier | Frontier | Frontier | Frontier | Useful for difficult code and agents. Output is expensive. |
| [Claude Sonnet 5.5](https://platform.claude.com/docs/en/about-claude/pricing) | Frontier | Frontier | Frontier | Balanced | Frontier | Balanced | Versatile across tasks. Verify multi-step reliability. |
| [Claude Sonnet 4.6](https://platform.claude.com/docs/en/about-claude/pricing) | Balanced | Frontier | Balanced | Balanced | Balanced | Balanced | Capable on structured tasks. Newer options may cost less. |
| [Claude Haiku 5.5](https://platform.claude.com/docs/en/about-claude/pricing) | Economy | Balanced | Economy | Economy | Economy | Economy | Fast classification. Check long or nuanced conversations. |
| [Gemini 4 Carbon](https://aistudio.google.com/docs/models) | Frontier | Frontier | Frontier | Frontier | Frontier | Frontier | Strong reasoning. Cache hits require long prefixes. |
| [Gemini 4 Hydrogen](https://aistudio.google.com/docs/models) | Balanced | Frontier | Balanced | Balanced | Balanced | Balanced | Useful for everyday code. Test difficult planning. |
| [Gemini 3.1 Flash-Lite](https://aistudio.google.com/docs/models) | Economy | Balanced | Balanced | Economy | Economy | Economy | Built for throughput. Check subtle context and citations. |
| [Mistral Large 4](https://docs.mistral.ai/models/mistral-large-4-0) | Balanced | Frontier | Balanced | Balanced | Balanced | Balanced | Multilingual generalist. Validate complex tool chains. |
| [Mistral Small 4](https://docs.mistral.ai/models/mistral-small-4-0-26-03) | Balanced | Balanced | Balanced | Economy | Economy | Economy | Low-cost chat. Validate factuality and edge cases. |
| [Ministral 3 3B](https://docs.mistral.ai/models/ministral-3-3b-25-12) | Economy | Economy | Economy | Unrated | Unrated | Unrated | Best for short, constrained text. Avoid complex reasoning. |
| [DeepSeek V4 Pro](https://api-docs.deepseek.com/updates/) | Balanced | Frontier | Balanced | Balanced | Balanced | Balanced | Reasoning model. Peak rates assumed, no batch credit. |
| [DeepSeek Flash](https://api-docs.deepseek.com/updates/) | Balanced | Balanced | Balanced | Economy | Balanced | Economy | Economical retrieval. Peak rates assumed, test long chains. |
| [GLM-5.3](https://docs.together.ai/docs/serverless/models) | Balanced | Frontier | Balanced | Balanced | Balanced | Balanced | Hosted open weights. Evaluate tool calls on your own stack. |
| [Muse Glimmer 30B](https://docs.together.ai/docs/serverless/models) | Balanced | Balanced | Balanced | Economy | Economy | Economy | Mid-size hosted option. Check difficult prompts. |
| [Qwen3.5 9B](https://docs.together.ai/docs/serverless/models) | Economy | Balanced | Economy | Economy | Economy | Unrated | Compact open weights. Check accuracy on multi-part inputs. |

## Selection policy

- Economy handles constrained labels, boilerplate or short passages. Balanced requires following multiple instructions reliably. Frontier reserves hard reasoning for the most capable candidates. Unrated models cannot receive that task.
- Classification favors structured output. Summaries favor faithful compression. Chat rewards conversational consistency. Retrieval needs grounded synthesis. Code and agentic tasks put more weight on difficult reasoning and tool use. Compact models get no credit for capabilities without a plausible task fit.
- Together lists sizes, structured output and tool support. Relative placement within that group is particularly uncertain. DeepSeek Flash's improvements in the provider changelog support trying it on retrieval. These are starting points for evaluation, not independent benchmark results.
- Only balanced traffic may route one tier lower, with an explicit easy subset. Assumed splits are 30% chat, 60% extraction, 40% summaries, 15% code, 25% retrieval and 10% agents. Simple labels are easier to isolate than steps in a dependent tool chain. A production route needs a measured classifier and fallback.
- Rank by full monthly cost after eligible discounts. Show three qualifying options even if more expensive. Keep the incumbent when switching does not save money, and flag it if below target. GPT-4o can be an incumbent only. Validate against representative examples and latency constraints before adopting any change.
