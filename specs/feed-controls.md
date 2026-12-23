# Proposed evidence controls for experimental profile 2

Review candidate for [issue 11](https://github.com/abakuc/ocaf/issues/11).
Use the existing [graph contract](protocol.md) and [schema](../schemas/graph.json)
unchanged. No new wire fields, payment rules, approval powers or regulatory
assessment. The [control rows](feed-controls.tsv) are synthetic design inputs,
never observations of a deployed system. The rule source is the
[fixed integrity matrix](https://github.com/abakuc/unimatrix/blob/3eb314e49d13b1a95c703c33463ff90b71d694a0/specs/evidence-integrity.md).
Coverage means every rule has an assigned check. It does not establish the rule.

## Binding and interpretation

Each row identifies one claim and its property, rule obligations, unproved
assumption, synthetic observation and falsifier. The accountable owner is
synthetic-owner. The issuer is issuer-a. Observer-b is a distinct synthetic
replay principal under policy-a. Bind the row to synthetic-feed-a, the
retention goal, the complete table as the control specification and the
procedure `replay-<control>` with synthetic-checker. Time is a scenario tick.
Validity starts at 10 and excludes 100. Preserve all disagreements. A control
can describe correct handling of a failed restoration or denied action.
Supporting that narrow claim cannot establish availability or release approval.

For real intake the consumer selects the exact goal revision, subject, specification,
policy, grants, observer, clock and required tools externally. Require original
observation bytes, input and tool digests, scope, effective time, control ID,
assumptions and procedure revision bound to the existing backend result. Verify
that result independently before supplying its digest to the graph. Never
substitute the digest of a raw observation. Retain both producer and replay
outputs. Withhold the result from the current snapshot when any prerequisite
changes, cannot be authenticated or cannot be checked. Identifiers and text
alone establish nothing. A new grant, issuer, policy, procedure, disputed
observation or lost dependency requires reassessment. Propagate withdrawal
along graph dependencies, keeping earlier records and unrelated claims intact.

## Required controls

Use a fresh [source projection](allium/observation-source.allium) for each
decision. Assigned requires authenticated historical and applicable current
grants. Independent requires a separate administrative domain. Scoped requires
authorised distribution and exact subject and procedure bindings. Undisputed
requires no unresolved contradiction for this property after examining contrary
observations. A positive conflict-detection test can describe a disagreement
without settling either conflicting claim. Missing facts disable admission.

Require this eligibility alongside the existing [assessment](allium/assessment.allium)
guards for binding, freshness, independent reproduction and passing observation.
Start from each initial valuation. Enumerate all sixteen tuples for each model.
Only all-yes enables its positive transition. Remove each guard separately and
require the associated invariant to fail. Reassess from reset after each change.
The conjunction, adapter derivation and graph invalidation require separate
implementation checks. The graph CLI alone leaves independence unestablished.

## Replay and limits

The [test cases](../tests/feed-controls.test.mjs) exercise graph withdrawal
through the existing CLI. Graph-only result pins are synthetic stand-ins
computed from the exact tab-separated row without line ending and the fixed
fixture context in the test. They cannot serve as authenticated backend
results. Exercise both time boundaries, an absent artifact, a removed result,
a changed procedure and a replacement result for another issuer. All claims
have qualification not_evaluated. No independent evaluation is simulated by
changing the current map.

For each row replay its falsifier in isolation against the eventual adapter.
Require loss of support for the affected positive claim, retention of any
contrary result and a recorded reason. Repeat with one missing assumption,
the producer as its own observer, a different tenant and an expired grant.
Record exact inputs, graph and snapshot pins, tool versions, expected and
observed decisions and cleanup. Refuse any adapter that accepts these controls.
These fault injections remain obligations pending a separately reviewed adapter.
