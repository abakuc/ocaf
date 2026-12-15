# Integration proposals and test plan

## What travels between systems

Map an external claim to the case ID plus the packet digest. Preserve the owner,
assumption, original subject, external evidence references and decisions alongside
the packet. Never infer a source signature, approval or legal interpretation from
a matching replay. Quarantine unmapped fields and unsupported argument structures.

| Candidate | First interoperability experiment | Information at risk |
|---|---|---|
| [OMG SACM](https://www.omg.org/spec/SACM/) | Map one claim, argument and evidence link, then round-trip | Multiple arguments and challenges exceed this profile |
| [OSCAL assessment results](https://pages.nist.gov/OSCAL/learn/concepts/layer/assessment/assessment-results/) | Link observations and findings by immutable reference | A replay cannot decide a finding disposition |
| [NIST AI RMF](https://www.nist.gov/itl/ai-risk-management-framework) | Record an owner-approved risk mapping and framework revision | Technical support cannot determine risk appetite |
| [Assurance Platform](https://github.com/alan-turing-institute/AssurancePlatform) | Attach an original packet to a reviewed case | Preserve review history separately |
| [OpenAssurance.AI](https://openassurance.ai/foundations) | Compare scope, control and decision identities across revisions | Confidence and support have different meanings |
| [Agent Assure](https://github.com/acblabs/agent-assure) | Treat a release report as an observation | An unevaluated report remains a producer assertion |

An experimental one-way OSCAL export now exists. The remaining mappings are research targets. No equivalence or standards certification
is implied. Evaluate York AMLAS and SACE lifecycle arguments separately before
adopting a safety profile. Use synthetic examples and publish mapping losses.

## Internal pilot backlog

Keep evidence private until disclosure review covers each exact packet, including
its metadata, licences and transitive references. Every row below is unevaluated.

| Control | Required evidence | Trigger for review |
|---|---|---|
| Source confidentiality | Destination boundary tests | Egress change |
| Tenant isolation | Cross-tenant denials and model checks | Authorisation change |
| Billing accuracy | Journal and reconciliation differences | Posting change |
| Payment consent | Revocation and expiry traces | Consent revision |
| Usage integrity | Independent metering replay | Tariff or unit change |
| Deployment governance | Candidate, approval and signed provenance | Release change |
| Supply chain | Builder and input digests | Builder rotation |
| Open-source eligibility | Reviewed policy decisions | Licence change |
| Credential isolation | Access and data-flow tests | Runner change |
| Evidence integrity | External replay and signature check | Verifier or key change |

A future workspace should let an owner traverse obligation to control to decision,
inspect contradictory observations, see expiries and request a fresh check.
A policy owner approves applicability before scheduling any implementation work.
Audit keeps separate authority over its sampling and conclusions.
