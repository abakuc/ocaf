# What a blocked payment can tell an auditor

A payment for £55,000 arrives with one reviewer. The example policy requires
two. The payment service records a refusal. Has the control failed?

Ask two questions. Was this payment allowed? No. Did the recorded outcome
match the rule? Yes. A single pass or fail field would lose half of the story.

Now suppose the record said the payment went through. The original record
is valuable precisely because it contradicts the expected outcome. Preserve
the original, record the conflict and investigate the posting. Replacing
the observation with the expected result would destroy the evidence.

Even perfect agreement leaves a harder question. Could the service have
processed another payment without recording it? Compare the set of posted
transactions with the population of control decisions, accounting for retries,
reversals and cancellations. Ask who can change the identity mapping and who
can omit records. Select a sample outside the producing system.

The example lab generates its own observation. It shows how to ask the first
two questions. Answering the third takes evidence from the deployed system
and someone with the independence to challenge it.
