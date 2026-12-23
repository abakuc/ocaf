# Open Continuous Assurance Framework

OCAF is a draft interchange format and executable example for assessing controls as their inputs change. It runs offline with synthetic data. The same payment rule applies to people and automated initiators.

See [the framework](docs/framework.md), [the wire contract](specs/protocol.md) and [proof boundaries](proofs/README.md).

Code and schemas are MIT. Framework documentation is CC BY 4.0. See [licensing](NOTICE.md).

The [UI assurance profile candidate](docs/ui-assurance.md) exercises the existing control lab and records the limits of the browser evidence.

Try the [Latinum recovery case](docs/latinum.md) to see why an exercised recovery can still be blocked.

## Reproduce a decision

Download either architecture's artifact from a successful [reference run](https://github.com/abakuc/ocaf/actions/workflows/check.yml).
Unpack it in an empty directory. Review the source revision and verify the
file inventory with `sha256sum -c SHA256SUMS`. A co-delivered checksum detects
damage. Authenticate the source revision and verifier independently before use.
Alternatively, build from reviewed source with Rustup, Make and Node 22 via
`make check`. Once built, the following commands need only Node and local files.

```sh
node ocaf.mjs verify examples/payment.json 718fabc5c3f998db3c35a733b92b7db1314ccc87fb6baf254c5c080bae9cb45d examples/context.json 10
node ocaf.mjs impact RC-001 policy
node ocaf.mjs trace RC-001 claim
```

Expect a **blocked payment** and **supported synthetic case**. The £55,000
request lacks its second reviewer. Change tick 10 to 100 and the same packet
requires reassessment. Exit 0 means a matching, in-scope example or a successful
graph query. Exit 1 requires review. Exit 2 indicates an input or runtime error.
The JSON report identifies the packet, context and WebAssembly module by digest.
The module digest alone does not identify the CLI or its host.

## Evaluate an assurance graph (profile 2 candidate)

[Profile 2](specs/protocol.md#ocaf-experimental-profile-2-assurance-graph) is a
candidate for specification approval. It records claims with their goal
revision, specification, artifact, evidence and assumptions, and withdraws
exactly the claims that rest on a changed digest.

```sh
node ocaf.mjs graph examples/graph.json "$(grep ' examples/graph.json$' examples/graph.sha256 | cut -c1-64)" examples/graph-current.json 10
```

Every synthetic claim is kept. Use examples/graph-changed.json, where one
evidence digest changed, and the dependent ledger balance claim is withdrawn
while the unrelated escrow claim stays supported. Exit 1 means at least one
claim was withdrawn.

## Try the control lab

Serve the built `demo` directory using a static server on localhost, for example
`busybox httpd -f -p 127.0.0.1:8080 -h demo`. Open http://127.0.0.1:8080/.
Choose Alice as second reviewer, then change the policy revision. Download
the original packet and use its displayed digest in the command above. To
recreate the changed context, copy examples/context.json and set policy to v2
without changing key order. The lab uses synthetic data entirely in the browser.

See [control examples](docs/controls.md), the [integration plan](docs/integration.md)
and [how to assess a denial](docs/denial.md). This is a draft profile. It has
no authority to approve real transactions or certify compliance.

## Export an observation

Use the same inputs as verify with the oscal command, then append a plan URL and
the actual UTC collection time. This example supplies a placeholder plan.

```sh
node ocaf.mjs oscal examples/payment.json "$(cut -c1-64 examples/SHA256SUMS)" examples/context.json 10 https://example.org/synthetic-plan "$(date -u +%FT%T.000Z)"
```

The [OSCAL assessment results](https://pages.nist.gov/OSCAL/learn/concepts/layer/assessment/assessment-results/)
projection carries a TEST observation. Schema validation covers structure only.
The producer supplies the plan and time. The graph remains in replay.json.

The x64 run also creates a signed Unimatrix inventory under transport.
To inspect it with the pinned Unimatrix binary, supply the exact workflow
commit and a separately trusted public key from outside the packet.

```sh
unimatrix release verify transport/envelope.json --source "$COMMIT" --version ocaf-synthetic.1 --public-key "$KEY" --directory transport/assets
```

CI generates a disposable key. Using transport/test.pub exercises integrity
only. It cannot establish organisational identity. Retain original layout
outside transport for replay. Never run files merely because a bundle verifies.

For an independent challenge, use the [assessment brief and negative controls](docs/assessment.md).

See the [proposed feed control mapping](specs/feed-controls.md) for synthetic profile 2 cases.
