# OCAF experimental profile 1

A case records a claim, argument, explicit assumptions, accountable owner, obligation, policy, control, subject, procedure and observations. Use synthetic identities only in the demonstration. An independent consumer supplies the expected SHA-256 of the original packet, the trusted current context and evaluation time. Neither embedded labels nor matching bytes establish producer identity.

PAYMENT-001 / RC-001. Use GBP whole pounds 5000 through 150000 in steps of 5000. Initiators are Alice, Bob, Agent or Service. Reviewers are Alice, Bob or Carol. No reviewer may be the initiator. Strictly above 50000 require two different reviewers. A missing second reviewer is permitted at or below the boundary. Reject a supplied duplicate, a self-approval or any attempted override at every amount. A denial is a valid policy result. No funds move.

Assurance requires matching scope, fresh evidence, agreement with independent replay and a supplied passing observation. An observed failure is retained. Changing an obligation, control, policy, model, software, permissions, environment or procedure triggers reassessment. Expiry is exclusive. Earlier records are immutable inputs. A demonstration never grants authority or attests to legal compliance.

## Packet and replay

The closed JSON Schema in schemas/case.json defines the fields. A wire packet is
UTF-8 compact JSON in the field order emitted by the profile (see examples), with
no BOM, insignificant whitespace, duplicate keys or trailing newline. Only small
non-negative integers, ASCII identifiers and fixed profile strings are used.
Hash the original bytes with SHA-256, lowercase hex. Pin the digest separately.
The context file is a separate input selected by the verifier. Each revision
identifies one synthetic version. Match all fields by value. A tick is an
explicit integer scenario clock. Require issued <= tick < expires.

One claim has one argument from a versioned policy and its required controls.
The dependency graph is derived from this fixed profile. Each required observation
must be present. A missing prerequisite cannot be inferred from another.
The result is the evaluation of one recorded scenario. A blocked payment can
be the expected outcome. A failure of the observation to match the reference
decision is a conflict. This profile cannot establish completeness of real logs,
permission enforcement outside the model, human independence or deployment identity.

## Optional interchange adapters

An OSCAL export must run the same offline verification with external pins.
Represent one TEST observation against the named synthetic control. Include
the exact replay result, current context digest and packet digest. Preserve
reassessment and conflicts. Never infer a finding or a satisfied obligation.
Supply a plan URI and a UTC collection timestamp separately from the scenario
tick. The adapter makes no claim about the validity of the supplied plan.

For transport, bind the packet, context, replay, OSCAL projection, checker
and its adapters in a Unimatrix release inventory. Match exact source,
version, public key and every asset. No release, review or mathematical
status may follow from inventory verification. Test keys confer no authority.

# OCAF experimental profile 2: assurance graph

Candidate for specification approval. Nothing here is approved until a person
approves an exact head. Profile 1 above, its schema, examples and OSCAL
projection are unchanged and still checked. Profile 2 generalises the fixed
payment case into a graph: goal, claim, argument, property, evidence and
qualification. It runs offline with synthetic data and grants no authority.

## Encoding

schemas/graph.json describes two closed documents, `ocaf.graph.v2` and
`ocaf.current.v2`. The reference core in src/graph.rs is the admission
authority. A document is at most 65536 bytes, checked before parsing. Its
bytes must be canonical: UTF-8 JSON, object keys in ascending byte order, no
insignificant whitespace, BOM, duplicate key or trailing byte, and integers
from 0 to 2^53 - 1 only. Text is printable ASCII without quotation mark or
backslash, so no string needs an escape. This is a subset of the Abakuc
canonical JSON used by the goal contract and the verification backend
contract, so bytes admitted here hash the same there. Anything else is refused,
never repaired. Every array is a set: unique strings in ascending byte order.
Collections with identities are objects keyed by identifier. Identifiers match
`^[a-z0-9][a-z0-9_-]{0,63}$`. A digest is `sha256:` and 64 lowercase hex
digits. Times are integer scenario ticks from 0 to 2^32 - 1. Hash the original
bytes and pin the graph digest separately, as in profile 1.

## Graph

Nodes carry digests: `goals` (the exact goal contract revision), `specifications`,
`artifacts` and `tools`. `evidence` records one verification backend result each:

| Field | Meaning |
|---|---|
| `result` | Digest of the exact `abakuc.verification.result/v1` bytes. |
| `status` | The result's state: Verified, Rejected, Inconclusive, Unsupported, ResourceExhausted, InfrastructureFailed or Cancelled. |
| `class` | Its evidence class: proven, tested, observed, attested, or unknown. Only Verified and Rejected carry a class other than unknown. |
| `specification`, `artifact`, `property`, `method` | What the result answers. |
| `tools` | Every tool the result depends on, the checker included. |
| `replay` | For `derivation-replay` only: the Unimatrix derivation certificate pin, epoch and verifier `por-v1`. Otherwise null. |

A claim records:

| Field | Meaning |
|---|---|
| `scope` | The subject scope the claim is about. |
| `goal` | The goal node, whose digest is the goal contract revision. |
| `specification`, `artifact` | The specification and the implementation artifact. |
| `property` | Identifier and statement of the property claimed. |
| `argument` | Why the evidence supports the claim. Untrusted text. |
| `assumptions` | Assumptions depended on and not established. |
| `method` | Exactly one verification method. Results of different methods are separate claims. |
| `class`, `assertion` | The evidence class relied on, and `verified`, `rejected` or `not_established`. |
| `evidence` | The cited evidence. |
| `dependencies` | Claims this claim rests on. |
| `limitations` | What the claim does not cover. |
| `validity` | `issued`, `expires` and the validity conditions in plain text. Require issued <= tick < expires. |
| `qualification` | `not_evaluated` with no receipt, or `qualified` or `not_qualified` with the digest of a review packet v1 `receipt.json`. |

The qualification field points at an existing review packet receipt. It is not
a second receipt format and cannot establish itself: a consumer verifies the
receipt and its objective separately. Only a verified claim can be recorded as
qualified.

## Admission rules

After the schema, refuse in this order with the code shown:

1. `reference`: every named node, evidence item and dependency exists.
2. `evidence_class`: only Verified and Rejected results carry a class other than unknown.
3. `replay`: derivation evidence has a replay record and no other evidence has one.
4. `binding`: cited evidence answers the claim's specification, artifact, property and method.
5. `cyclic_claim`: claim dependencies form no cycle.
6. `claim_strength`: no claim is stronger than its evidence. A verified claim cites at least one result and every cited result is Verified with the claim's class. A rejected claim cites a Rejected result of its class. Inconclusive, Unsupported, ResourceExhausted, InfrastructureFailed and Cancelled results support nothing, and tested evidence cannot support a proven claim.
7. `dependency_strength`: a verified claim depends only on verified claims.
8. `qualification`: as above.
9. `validity`: issued is before expires.

Byte and structure refusals are `too_large`, `invalid_json`, `not_canonical`,
`duplicate_key`, `trailing`, `number`, `text`, `too_deep`, `schema` and `set_order`.

## Reverse-dependency invalidation

The verifier selects a trusted `ocaf.current.v2` snapshot of current digests
for goals, specifications, artifacts, tools and evidence results. A node is
changed when its recorded digest differs from the snapshot or is missing from
it. Entries the graph does not mention are ignored.

Evidence is withdrawn when its own result, specification, artifact or any of
its tools changed. A claim is withdrawn when its goal, specification or
artifact changed, any cited evidence is withdrawn, any dependency is withdrawn,
or the tick is outside its validity. Everything else is kept: a change
withdraws exactly the claims that rest on the changed node, and no others.
Withdrawal is recorded with its reasons. Earlier graphs stay immutable inputs;
a new graph, not an edit, restores support.

A kept verified claim is `supported`, meaning supported by its recorded
evidence in this snapshot. Rejected and not established claims keep those
words. The report says `independence: unestablished`. Support is not
qualification, approval or release.

## Replay and interchange

`node ocaf.mjs graph GRAPH SHA256 CURRENT TICK` admits and evaluates in the
WebAssembly core and adds the graph, snapshot and checker digests. Exit 0 means
no claim was withdrawn, 1 that at least one was, and 2 an input or runtime error.

A derivation certificate is replayed with the pinned Unimatrix command
`unimatrix verify-derivation --offline --expect PIN --now EPOCH`, taking the pin
and epoch from the evidence record. Acceptance certifies the trace for that
snapshot. It does not establish the truth of its premises.

The transport inventory binds the graph examples and reports with profile 1.
No OSCAL projection is defined for profile 2 yet. A profile 1 case corresponds
to one claim with method `ocaf-replay`, its context dimensions as node digests
and its observation as evidence; this correspondence is informative only.

The profile cannot establish that a digest matches a real artifact, that a
backend result is genuine, that a method suits a property, or human
independence. Its obligations are tested, not proven.
