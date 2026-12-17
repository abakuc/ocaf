# UI assurance profile • candidate

**Decision for the control lab** — the synthetic payment decision can be reproduced. A payment release remains unevaluated. The page simulates a policy and exports an example. It cannot move money.

Use the same obligations for generated, hand-written and migrated interfaces. A passing browser journey cannot compensate for an unresolved critical authorisation claim. Compare resource use only after both implementations meet the same functional and assurance criteria.

## How to apply it

1. Freeze the intended journey, actors, permissions, state transitions, failure conditions, supported environments and evidence owner before inspecting a candidate. Name required actions independently from permitted actions. Record the revision of each policy, procedure and measurement budget.
2. Use the existing [case contract](../specs/protocol.md) for supported controls. Keep the required case digest, time and current context outside the submitted UI. RC-001 uses the existing [payment](../specs/allium/payment.allium) and [assessment](../specs/allium/assessment.allium) inputs. Browser observations are supplementary test evidence. They do not extend the closed wire schema, define new control IDs or promote a passing example to an accepted product.
3. For each reachable state and actor, check required ⊆ exposed ⊆ permitted. Exercise the server and authoritative store separately for each requested action, including requests with no corresponding visible control. Record prior revision, actor, actual transition and retained result. Reconcile uncertain acknowledgements before displaying success. A read-only simulation has no evidence about these effects.
4. Use the same fixture, policy, browser versions, cache state, response conditions and sample plan on both sides of a comparison. Review each resource dimension separately. Keep missing data, unbudgeted observations and over-budget results distinct. A zero limit is meaningful. A missing limit cannot grant a pass.
5. Retain case, implementation, rendered assets, test driver, browser, evidence and policy digests. Recheck affected obligations when any input changes. Use the existing impact graph for context invalidation. A common guard is eligible for reuse only under a checked derivation with equivalent assumptions and coverage of each binding. A different handler, bypass, unresolved permission or stale dependency keeps the obligation open. No automatic reductions are claimed here.

## Review matrix

These are review references. They are not additional wire identifiers.

| Family | Independently defined obligation | Evidence and current limit |
|---|---|---|
| Function | Show the policy decision for each supported combination and return the original packet | Chromium input events and exact fixture download. No payment submission |
| Security | Disallow self-review, duplicate reviewers and overrides. Enforce permissions again at the authorising service | Display decision compared with a separate rule. Service enforcement open |
| Performance | Bound requests, transferred bytes, server work and time to a usable result | Local page and reviewer-change sample. No WAN or server workload baseline |
| Accessibility | Complete the reviewer change by keyboard, preserve status semantics and usable narrow layout | Tab sequence, arrow keys, live region and horizontal overflow checked. Screen reader, contrast and full journey audit open |
| Resilience | Avoid false success after failure. One logical approval can produce at most one persisted effect | Missing Wasm yields unavailable with no export. Retry, stale revision, concurrent writes and response loss open |
| Simplicity | Justify each added dependency, service, state owner and network effect | Local-only reviewer change budget is zero requests. Architecture review still needed |
| Maintainability | Trace the interaction through input, policy, state and feedback | Source path below. Test change effort on a second implementation |
| Portability | Preserve outcomes across the agreed browser and framework matrix | One Chromium environment. Cross-engine equivalence unverified |
| Economics | Count distinct verified journeys with retries and failures included in cost | No metered customer cohort. No cost per accepted journey |
| Evolvability | Invalidate stale claims and measure affected modules after a requirement change | Eight context dimensions plus expiry tested. Change effort unknown |

## Concrete trace

The second-reviewer select in demo/index.html raises an input event on the form.
The handler in demo/app.mjs reads the actor, reviewers, amount and override.
The decide function in demo/profile.mjs validates the input and calls payment
in src/lib.rs through control.wasm. The handler updates the live decision
and creates a downloadable case. RC-001 has no HTTP approval handler or database.
The original packet stays fixed when the evidence context changes.

The browser adapter in tests/payment-ui.cjs uses the payment rules in the protocol,
without calling the implementation to compute expected decisions. Its 2,880 rows
are synchronous input/decision checks. They do not simulate 2,880 independent users
or check a download after every row. The real keyboard and download paths run
separately. An initial reviewer change is local by design. The zero-request check
spans the interaction through the new packet hash. It cannot exclude later effects.

The common helpers in tests/ui-profile.mjs accept action sets and named integer
measurements in fixed units. The lab adapter enumerates visible links and buttons
for its export action. A different adapter must inventory its own interaction
surface, including custom roles and shortcuts. The helpers cannot discover missing
bindings, prove policy completeness or decide the economic value of a trade-off.

## Reproduction

Run make check, then the desktop and narrow browser step in the existing reference
workflow. A locally installed Playwright Chromium can be selected with
OCAF_CHROMIUM=bundled. Keep the emitted JSON line with the test source revision
and local tool versions outside version control. The browser's observedReadyMs
includes the wait for a non-pending packet hash and polling overhead. Resource
timing uses browser-reported transfer sizes. Filesystem byte counts are separate.

An assessor can reproduce the fixture with the README verification command.
A changed policy must lead to reassessment. A packet with a changed digest must
fail verification. The same Wasm engine performs replay, so implementation
independence remains open.

See the [historical comparison](openunited.md) for an example of using source
observations without judging a framework.
