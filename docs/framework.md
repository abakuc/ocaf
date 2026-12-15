# Continuous assurance · working draft

Start with a decision someone is accountable for. Record the claim, the argument
linking a control to that claim, the assumptions it needs and the exact observations
that could support or challenge it. When a dependency changes, retain the old case
and run a fresh assessment. A risk owner decides what to accept.

| Principle | Question for the reviewer |
|---|---|
| Specification | Which policy version defines a permitted outcome? |
| Bounded autonomy | Where is the decision enforced across every execution path? |
| Verifiability | Which observation could falsify this claim? |
| Reproducibility | Can another reviewer replay the procedure with the same inputs? |
| Provenance | How were the subject, producer and inputs authenticated? |
| Independence | Who can challenge both the evidence and the procedure? |
| Continuity | Which changes or expiry events require renewed assessment? |
| Accountability | Who owns interpretation, exceptions and the final decision? |

## PAYMENT-001

The narrow claim is that the reference decision for this recorded request follows
the illustrative segregation policy. Given accurate identities, distinct eligible
reviewers and a complete request, replay checks whether approval conflicts with
the initiator or amount threshold. This cannot establish that every real payment
passes through the control. A reviewer should ask for bypass tests, identity and
entitlement evidence, posting records and a reconciliation of the full population.

Business and engineering own execution and observations. Risk and compliance
approve applicability, challenge exceptions and decide escalation. Internal audit
selects its own samples, trust roots and procedures. The governing body oversees
residual risk. Operating one checker twice does not create independent operators.

The framework is independent of the implementation. A system may use Allium
for contracts, Bend for suitable invariants, Vinculum for execution, Holodeck
for qualification and Unimatrix for portable proof inspection. These are optional
integration points. The public example requires no account or remote service.
