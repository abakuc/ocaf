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
