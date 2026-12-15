# Measuring useful demand

The North Star is the number of qualified, report-linked conversations held with a Meterline capacity specialist each month. Count one conversation per company per quarter. A qualified lead has a real production workload, a person responsible for the spend and at least $1,000 of monthly savings before a commitment, or $5,000 of remaining spend they are actively evaluating. This measures whether the product produces commercial opportunities while leaving room for a user to benefit just once.

Three inputs explain the result.

1. **Report completion per qualified visit.** Segment by referral channel and manual, CSV or AI intake. A form that loses visitors before the first report has an input problem.
2. **Qualified reports per completed report.** Use coarse spend and savings bands. A low ratio suggests distribution is attracting experiments with little paid usage.
3. **Held conversations per qualified report.** Separate requesting a call, scheduling one and attending it. A drop after scheduling requires a different response than low interest at the report itself.

First instrument successful report writes, validation failures, fallback reason, recommendation expansion, link copies, call requests and price-alert consent. Store a pseudonymous event ID, acquisition channel, spend band and timestamp. Keep free text, company names, addresses, raw prompts and report links out of analytics. Reconcile booked and held meetings through a private reference in the sales system. These events are a proposed measurement plan. The current product stores reports and leads without an analytics SDK.

After 200 first reports, fewer than 20 qualifying workloads would shift effort toward statement-based distribution. If 50 qualified reports produce fewer than two held conversations, pause promotion and investigate trust in model comparisons and the clarity of the consultation offer. Track useful low-spend outcomes separately so a genuinely efficient user never needs a manufactured savings claim.
