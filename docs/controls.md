# Control lab field guide

Only RC-001 calculates a decision from actors and an amount. Each remaining
example is a conjunction. Supply the following Boolean observations in listed
order. All must hold for allowance. Changing one to false identifies a missing
condition. These inputs are asserted facts. No customer records or external
services are queried.

| ID | Scenario | Ordered observations |
|---|---|---|
| RC-001 | Payment approval | See the [payment rule](../specs/protocol.md) |
| RC-002 | Risk appetite | within approved exposure |
| RC-003 | Four eyes | two approvals, different people |
| RC-004 | Customer due diligence | onboarding complete, checks current |
| RC-005 | Sanctions screening | screened, cleared |
| RC-006 | AML investigation | evidence complete, closure approved |
| RC-007 | Consumer outcomes | outcomes checked, adverse findings triaged |
| RC-008 | Operational resilience | recovery exercised, impact tolerance met |
| RC-009 | Third-party risk | supplier assessed, assessment current |
| RC-010 | Data protection | destination permitted, purpose permitted |
| RC-011 | Change management | candidate qualified, change approved |
| RC-012 | Reporting | source recorded, transformation recorded |
| RC-013 | Reconciliation | breaks visible, overdue breaks escalated |
| RC-014 | AI governance | model approved, configuration approved |
| RC-015 | Policy exception | owner approved, in scope, unexpired |
| RC-016 | Access recertification | entitlement current, access reviewed |

Use separate successor records when the rule, subject or evidence changes.
For example, record a supplier assessment at tick 0 and expire it at tick 100.
A successful replay at tick 99 remains historical evidence. At tick 100 route
the supplier to review even if the recorded Boolean is still true.
