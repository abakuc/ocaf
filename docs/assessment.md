# Independent assessment brief · payment control

**Status — open for independent reproduction.** No third-party opinion has
been issued here. This brief covers a specific historical revision. Select
your own trusted checkout and toolchain. Do not run code before reviewing it.

| Input | Reference |
|---|---|
| OCAF | [aa447cd53dfdcffdaa66ec51e8307453e0c6d942](https://github.com/abakuc/ocaf/tree/aa447cd53dfdcffdaa66ec51e8307453e0c6d942) |
| Unimatrix | [2d99506d0b20f9e8c9122cc0a3f7f03adead10f0](https://github.com/abakuc/unimatrix/tree/2d99506d0b20f9e8c9122cc0a3f7f03adead10f0) |
| Producer evidence | [Run 49501972864](https://github.com/abakuc/ocaf/actions/runs/49501972864) |
| x64 archive SHA-256 | `450737ef30d7aff8af54bc1ab1132a6533ab121c246840c9f9c603e72a9f0146` |
| Signed inventory ID | `umx:1:evidence:sha256:92103ae6db5377d98ac6c98e8e05d32ee20cd91af5d7f3b7776764ccc4f0d089` |

The GitHub archive is temporary. Preserve its bytes and record the retrieval
time if examining that particular signature. A rebuild produces another
observation time, identifiers and disposable key. If the archive is gone,
report it as unavailable and label any fresh execution separately.

## Procedure

1. Record the assessor, funding or operator relationships, environment,
   source commits, dependency locks and tool digests. Decide whether the
   assessor is independent of the authors and runner operator.
2. Read the [policy](../specs/protocol.md) before inspecting the output.
   Write down your expected decisions for the matrix below. Select additional
   boundary cases yourself.
3. In an isolated checkout run `make check`. Preserve the native and WebAssembly
   results separately. Disconnect networking and run the [CLI](../README.md)
   with the original case pin. Record the digest of the exact current context.
4. Generate fresh cases through the lab or an independent implementation.
   For negative controls change only the indicated field. Recompute the digest
   externally when deliberately testing semantics. For integrity tests retain
   the original pin. Preserve the original bytes.
5. Inspect the signed inventory with a separately built Unimatrix. Challenge
   the expected source, substitute a key, alter one byte without changing file
   size and add an extra file. Each must fail separately. Verify the untouched
   inventory again after restoring all eight files. A supplied test key cannot
   establish publisher identity.
6. Validate the exported observation against the [NIST OSCAL 1.2.3 schema](https://github.com/usnistgov/OSCAL/releases/tag/v1.2.3).
   Inspect the plan reference manually. The example URL is a placeholder.
   No authorisation decision, regulatory finding or complete plan is supplied.

| Intervention | Expected observation |
|---|---|
| Agent, Bob, £50,000 | Allow |
| Same request, £55,000 | Block |
| Bob reviews twice | Block |
| Add Alice as distinct reviewer instead | Allow |
| Change initiator to Alice | Block |
| Attempt override at £5,000 | Block |
| Retain original denial but change observed outcome to allow | Conflict, exit 1 |
| Change only the current permissions revision | Reassess, exit 1 |
| Tick 99 then tick 100 on original case | Supported then expired |
| Append a space and retain the pin | Refuse, exit 2 |

## Return a scoped result

For each row record the expected and observed result, procedure version,
subject and input digests, availability, toolchain, assumptions, deviations
and a private evidence reference. Keep unperformed, inconclusive, failed
and reproduced checks distinct. Document dissent and any retest as separate
records. Never include secrets, customer information or restricted evidence
in a public issue. Use the [private reporting route](../SECURITY.md) for
security findings.

An external assessment of a deployed payment system would also require
authorised access to identity, entitlement and posting records, reconciliation
of the full population and evidence that every path enforces the rule. Those
are outside the scope of this exercise.
