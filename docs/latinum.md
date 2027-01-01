# Did recovery meet its target?

A [Latinum](https://github.com/abakuc/latinum/tree/e11728e977228bebbaf4fba1dc69900d01c3b215)
exercise supplies the scenario. This synthetic RC-008 example assumes recovery was exercised.
Nobody supplied a measured impact tolerance. Encode those inputs as true and false.
The expected control decision is **block**. A verifier returning success confirms
that the blocked decision follows the recorded inputs.

After `make check`, run from the repository root.

```sh
pin=ac7b92a4ed9dc61471f3709dbdcd23b8be6bf0d31960e8a1f1d6108a859d6580
node ocaf.mjs verify examples/latinum-recovery.json "$pin" examples/latinum-context.json 10
node ocaf.mjs verify examples/latinum-recovery.json "$pin" examples/latinum-changed.json 10
node ocaf.mjs verify examples/latinum-recovery.json "$pin" examples/latinum-context.json 100
```

Expect exit codes 0, 1 and 1. A successor requires a new assessment, as does
reaching the expiry tick. Ticks model validity and do not measure recovery time.
The packet pins the software revision, the SHA-256 of specs/delivery.allium
and the SHA-256 of conformance/rig.md at that revision. The procedure is a test
plan. This fixture does not attest that every step ran.

The [engine exercise](https://github.com/abakuc/latinum/actions/runs/50311358719)
and [Unimatrix arithmetic example](https://github.com/abakuc/unimatrix/pull/65)
address ledger behaviour and mathematical conservation. Neither supplies a recovery
deadline. The reference workflow exports a separate OSCAL observation and includes
it with the case and replay in the temporary signed transport. The test key only
demonstrates integrity. No production or regulatory assessment follows.

## Reassess a console change

The [connected browser exercise](https://github.com/abakuc/latinum/actions/runs/50483603764)
covers registration, reservations, settlement and restart on the pinned candidate.
It supplies no recovery time objective. The delivery model and rig plan digests
are unchanged, but the software changed. Replaying the earlier packet against
the new context requires reassessment. The new synthetic case still blocks.

```sh
node ocaf.mjs verify examples/latinum-console.json de47e2a0a511bc14c539a66f26a5430d52c69713748919861d23ba28bc65f074 examples/latinum-console-context.json 10
```

The new example uses the same illustrative boolean inputs. It does not import
a CI result as a trusted observation. A merge creates another software identity.

## Three-profile market replay

The [offline projection](../interop/market.mjs) binds one bounded comparison
to six claims under profile 2. Provide the original reader JSON, its separately
held sha256: digest, a JSON map of sha256: pins for goal, specification,
artifact (source inventory) and tool (reader), and a new empty directory.

    node interop/market.mjs report.json "$pin" pins.json private > private/pin
    node ocaf.mjs graph private/graph.json "$(cat private/pin)" private/current.json 10

The generated current file is a replay fixture. Supply independently held
current references for reassessment. Ticks are logical. All six claims stay
not established, including when the graph checks succeed. An authorised
operator must authenticate the original archives, reviewer identity and
scope, record attempts and retention, and verify a separate review receipt
before any qualification. No reviewer, publication or release is inferred.

## Optional GitHub Actions pilot

The [read-only client](../integrations/abakuc/README.md) is a separate
experiment for observing release evidence. The reusable workflow in
.github/workflows/latinum-recovery.yml replays the pinned synthetic example
without workload permissions. Neither result changes the other.
