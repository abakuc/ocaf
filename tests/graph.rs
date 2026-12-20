//! Profile 2 reference qualification: admission, negative controls and invalidation.
use ocaf_control::graph::{admit_current, admit_graph, evaluate, run, Current, Graph, Report};
use std::collections::BTreeSet;

const GRAPH: &str = include_str!("../examples/graph.json");
const CURRENT: &[u8] = include_bytes!("../examples/graph-current.json");
const CHANGED: &[u8] = include_bytes!("../examples/graph-changed.json");
const OTHER: &str = "sha256:0000000000000000000000000000000000000000000000000000000000000000";

fn graph() -> Graph {
    admit_graph(GRAPH.as_bytes()).unwrap()
}

fn current() -> Current {
    admit_current(CURRENT).unwrap()
}

fn status(report: &Report, claim: &str) -> &'static str {
    report.claims[claim].status
}

fn withdrawn(report: &Report) -> BTreeSet<String> {
    report
        .claims
        .iter()
        .filter(|(_, r)| r.status == "withdrawn")
        .map(|(k, _)| k.clone())
        .collect()
}

fn set(items: &[&str]) -> BTreeSet<String> {
    items.iter().map(|s| s.to_string()).collect()
}

/// Replace one node digest in the current snapshot.
fn change(current: &Current, node: &str) -> Current {
    let mut c = current.clone();
    let (kind, id) = node.split_once(':').unwrap();
    let table = match kind {
        "goal" => &mut c.nodes.goals,
        "specification" => &mut c.nodes.specifications,
        "artifact" => &mut c.nodes.artifacts,
        "tool" => &mut c.nodes.tools,
        "evidence" => &mut c.evidence,
        _ => unreachable!(),
    };
    assert!(table.insert(id.to_string(), OTHER.to_string()).is_some());
    c
}

/// Every node a claim rests on, found by a separate walk over the recorded links
/// rather than by propagating withdrawal.
fn closure(g: &Graph, claim: &str, out: &mut BTreeSet<String>) {
    let c = &g.claims[claim];
    out.insert(format!("goal:{}", c.goal));
    out.insert(format!("specification:{}", c.specification));
    out.insert(format!("artifact:{}", c.artifact));
    for e in &c.evidence {
        let ev = &g.evidence[e];
        out.insert(format!("evidence:{e}"));
        out.insert(format!("specification:{}", ev.specification));
        out.insert(format!("artifact:{}", ev.artifact));
        out.extend(ev.tools.iter().map(|t| format!("tool:{t}")));
    }
    for d in &c.dependencies {
        closure(g, d, out);
    }
}

/// The oracle: after a change to `node`, exactly the claims resting on it are withdrawn.
fn oracle(g: &Graph, node: &str, report: &Report) -> Result<(), String> {
    for k in g.claims.keys() {
        let mut rests = BTreeSet::new();
        closure(g, k, &mut rests);
        let expected = rests.contains(node);
        if (report.claims[k].status == "withdrawn") != expected {
            return Err(format!("{node} -> {k}: expected withdrawn={expected}"));
        }
    }
    Ok(())
}

fn nodes(g: &Graph) -> Vec<String> {
    let n = &g.nodes;
    let mut all = Vec::new();
    all.extend(n.goals.keys().map(|k| format!("goal:{k}")));
    all.extend(
        n.specifications
            .keys()
            .map(|k| format!("specification:{k}")),
    );
    all.extend(n.artifacts.keys().map(|k| format!("artifact:{k}")));
    all.extend(n.tools.keys().map(|k| format!("tool:{k}")));
    all.extend(g.evidence.keys().map(|k| format!("evidence:{k}")));
    all
}

#[test]
fn reference_graph_is_supported_where_its_evidence_is() {
    let r = evaluate(&graph(), &current(), 10);
    assert!(r.changed.is_empty());
    assert_eq!(status(&r, "escrow-release"), "supported");
    assert_eq!(status(&r, "ledger-balance"), "supported");
    // An Inconclusive result is recorded and supports nothing.
    assert_eq!(status(&r, "ledger-reconciliation"), "not_established");
    assert!(r.claims.values().all(|c| c.reasons.is_empty()));
}

#[test]
fn every_single_node_change_withdraws_exactly_its_dependants() {
    let (g, c) = (graph(), current());
    let all = nodes(&g);
    assert_eq!(all.len(), 12);
    for node in &all {
        let r = evaluate(&g, &change(&c, node), 10);
        assert_eq!(r.changed, set(&[node]), "{node}");
        oracle(&g, node, &r).unwrap();
    }
}

#[test]
fn specification_tool_and_evidence_changes_withdraw_dependent_claims() {
    let (g, c) = (graph(), current());
    let spec = evaluate(&g, &change(&c, "specification:ledger-spec"), 10);
    assert_eq!(
        withdrawn(&spec),
        set(&["ledger-balance", "ledger-reconciliation"])
    );
    assert_eq!(status(&spec, "escrow-release"), "supported");

    // A proof tool change withdraws the proof, its claim and the claim resting on it.
    let tool = evaluate(&g, &change(&c, "tool:bendtt"), 10);
    assert_eq!(withdrawn(&tool), set(&["escrow-release", "ledger-balance"]));
    assert_eq!(tool.evidence["escrow-proof"], set(&["tool:bendtt"]));
    assert_eq!(
        tool.claims["ledger-balance"].reasons,
        set(&["claim:escrow-release"])
    );
    assert_eq!(status(&tool, "ledger-reconciliation"), "not_established");

    let evidence = evaluate(&g, &admit_current(CHANGED).unwrap(), 10);
    assert_eq!(withdrawn(&evidence), set(&["ledger-balance"]));
    assert_eq!(
        evidence.claims["ledger-balance"].reasons,
        set(&["evidence:ledger-derivation"])
    );
}

#[test]
fn unrelated_changes_keep_claims() {
    let (g, c) = (graph(), current());
    // The reconciliation test runner is unrelated to both verified claims.
    let r = evaluate(&g, &change(&c, "tool:test-runner"), 10);
    assert_eq!(withdrawn(&r), set(&["ledger-reconciliation"]));
    assert_eq!(status(&r, "escrow-release"), "supported");
    assert_eq!(status(&r, "ledger-balance"), "supported");
    // The escrow model is upstream of the ledger balance claim but not of reconciliation.
    let r = evaluate(&g, &change(&c, "artifact:escrow-model"), 10);
    assert_eq!(withdrawn(&r), set(&["escrow-release", "ledger-balance"]));
    // Entries the graph does not mention change nothing.
    let mut extra = c.clone();
    extra
        .nodes
        .tools
        .insert("unrelated".to_string(), OTHER.to_string());
    extra
        .evidence
        .insert("unrelated".to_string(), OTHER.to_string());
    assert!(withdrawn(&evaluate(&g, &extra, 10)).is_empty());
}

#[test]
fn negative_control_claim_kept_after_its_evidence_digest_changed() {
    let g = graph();
    let mut r = evaluate(&g, &admit_current(CHANGED).unwrap(), 10);
    oracle(&g, "evidence:ledger-derivation", &r).unwrap();
    // A report that keeps the claim must be caught by the oracle.
    r.claims.get_mut("ledger-balance").unwrap().status = "supported";
    r.claims.get_mut("ledger-balance").unwrap().reasons.clear();
    assert!(oracle(&g, "evidence:ledger-derivation", &r).is_err());
}

#[test]
fn a_missing_node_and_expiry_withdraw() {
    let (g, c) = (graph(), current());
    let mut missing = c.clone();
    missing.nodes.specifications.remove("escrow-spec");
    assert_eq!(
        withdrawn(&evaluate(&g, &missing, 10)),
        set(&["escrow-release", "ledger-balance"])
    );
    assert!(withdrawn(&evaluate(&g, &c, 99)).is_empty());
    let late = evaluate(&g, &c, 100);
    assert_eq!(withdrawn(&late).len(), 3);
    assert!(late.claims["escrow-release"]
        .reasons
        .contains("outside_validity"));
}

/// Replace text that occurs exactly once in the reference graph.
fn mutate(find: &str, replace: &str) -> Vec<u8> {
    assert_eq!(GRAPH.matches(find).count(), 1, "{find}");
    GRAPH.replacen(find, replace, 1).into_bytes()
}

const ESCROW_EVIDENCE: &str = "\"class\":\"proven\",\"method\":\"finite-model-proof\",\"property\":\"release-needs-approval\",\"replay\":null,\"result\":\"sha256:3eebe1319ca7ea12d070e0e341dd35ec745e25dbb71a0f4667678683c09df58b\",\"specification\":\"escrow-spec\",\"status\":\"Verified\"";

#[test]
fn negative_controls_are_refused_with_their_code() {
    let rows: Vec<(&str, Vec<u8>)> = vec![
        // No claim stronger than its evidence.
        (
            "claim_strength",
            mutate("\"assertion\":\"not_established\"", "\"assertion\":\"verified\""),
        ),
        (
            "claim_strength",
            mutate(
                ESCROW_EVIDENCE,
                &ESCROW_EVIDENCE
                    .replace("\"proven\"", "\"unknown\"")
                    .replace("Verified", "InfrastructureFailed"),
            ),
        ),
        (
            "claim_strength",
            mutate(
                ESCROW_EVIDENCE,
                &ESCROW_EVIDENCE
                    .replace("\"proven\"", "\"unknown\"")
                    .replace("Verified", "Unsupported"),
            ),
        ),
        (
            "claim_strength",
            mutate(
                ESCROW_EVIDENCE,
                &ESCROW_EVIDENCE.replace("\"proven\"", "\"tested\""),
            ),
        ),
        (
            "claim_strength",
            mutate(
                "\"evidence\":[\"escrow-proof\"]",
                "\"evidence\":[]",
            ),
        ),
        (
            "dependency_strength",
            mutate(
                "\"dependencies\":[\"escrow-release\"]",
                "\"dependencies\":[\"escrow-release\",\"ledger-reconciliation\"]",
            ),
        ),
        // A non-decided result carries no evidence class, and a decided one does.
        (
            "evidence_class",
            mutate(
                "\"class\":\"unknown\",\"method\":\"seeded-test\"",
                "\"class\":\"tested\",\"method\":\"seeded-test\"",
            ),
        ),
        (
            "evidence_class",
            mutate(
                ESCROW_EVIDENCE,
                &ESCROW_EVIDENCE.replace("\"proven\"", "\"unknown\""),
            ),
        ),
        // A derivation certificate must be replayable, and only a derivation has one.
        (
            "replay",
            mutate(
                "{\"epoch\":10,\"pin\":\"sha256:2a999061fd5a0c9df0aec2f1ae1967ef5cbeab6922236c7b897eb1d890832ad9\",\"verifier\":\"por-v1\"}",
                "null",
            ),
        ),
        (
            "replay",
            mutate(
                "\"property\":\"release-needs-approval\",\"replay\":null",
                "\"property\":\"release-needs-approval\",\"replay\":{\"epoch\":10,\"pin\":\"sha256:2a999061fd5a0c9df0aec2f1ae1967ef5cbeab6922236c7b897eb1d890832ad9\",\"verifier\":\"por-v1\"}",
            ),
        ),
        (
            "binding",
            mutate(
                "\"evidence\":[\"ledger-reconciliation-test\"]",
                "\"evidence\":[\"ledger-derivation\"]",
            ),
        ),
        (
            "cyclic_claim",
            mutate(
                "\"dependencies\":[],\"evidence\":[\"escrow-proof\"]",
                "\"dependencies\":[\"ledger-balance\"],\"evidence\":[\"escrow-proof\"]",
            ),
        ),
        (
            "reference",
            mutate("\"tools\":[\"unimatrix\"]", "\"tools\":[\"lean\"]"),
        ),
        (
            "reference",
            mutate(
                "\"dependencies\":[\"escrow-release\"]",
                "\"dependencies\":[\"escrow-relief\"]",
            ),
        ),
        // A recorded qualification points at a review receipt; none is self-asserted.
        (
            "qualification",
            mutate(
                "\"evidence\":[\"escrow-proof\"],\"goal\":\"synthetic-escrow\",\"limitations\":[\"Covers the finite model only, not the deployed service.\"],\"method\":\"finite-model-proof\",\"property\":{\"id\":\"release-needs-approval\",\"statement\":\"No escrow release happens without an approval.\"},\"qualification\":{\"receipt\":null,\"status\":\"not_evaluated\"}",
                "\"evidence\":[\"escrow-proof\"],\"goal\":\"synthetic-escrow\",\"limitations\":[\"Covers the finite model only, not the deployed service.\"],\"method\":\"finite-model-proof\",\"property\":{\"id\":\"release-needs-approval\",\"statement\":\"No escrow release happens without an approval.\"},\"qualification\":{\"receipt\":null,\"status\":\"qualified\"}",
            ),
        ),
        (
            "qualification",
            mutate(
                "\"limitations\":[\"An inconclusive result supports no claim.\"],\"method\":\"seeded-test\",\"property\":{\"id\":\"reconciliation-complete\",\"statement\":\"Every ledger break is reconciled or escalated.\"},\"qualification\":{\"receipt\":null,\"status\":\"not_evaluated\"}",
                &format!("\"limitations\":[\"An inconclusive result supports no claim.\"],\"method\":\"seeded-test\",\"property\":{{\"id\":\"reconciliation-complete\",\"statement\":\"Every ledger break is reconciled or escalated.\"}},\"qualification\":{{\"receipt\":\"{OTHER}\",\"status\":\"qualified\"}}"),
            ),
        ),
        (
            "validity",
            mutate(
                "\"conditions\":[\"The escrow specification, model and proof tools are unchanged.\"],\"expires\":100,\"issued\":0",
                "\"conditions\":[\"The escrow specification, model and proof tools are unchanged.\"],\"expires\":100,\"issued\":100",
            ),
        ),
        // Structure and bytes.
        ("schema", mutate("\"schema\":\"ocaf.graph.v2\"", "\"schema\":\"ocaf.synthetic.v1\"")),
        ("schema", mutate("\"scope\":\"synthetic-escrow-model\",", "")),
        (
            "schema",
            mutate("\"scope\":\"synthetic-escrow-model\",", "\"scope\":\"synthetic-escrow-model\",\"scorer\":\"x\","),
        ),
        ("schema", mutate("\"assertion\":\"verified\",\"assumptions\":[\"pinned", "\"assertion\":\"proven\",\"assumptions\":[\"pinned")),
        ("schema", mutate("\"status\":\"Inconclusive\"", "\"status\":\"inconclusive\"")),
        ("schema", mutate("\"expires\":100,\"issued\":0}},\"ledger-balance\"", "\"expires\":4294967296,\"issued\":0}},\"ledger-balance\"")),
        ("set_order", mutate("[\"allium\",\"bendtt\"]", "[\"bendtt\",\"allium\"]")),
        ("set_order", mutate("[\"allium\",\"bendtt\"]", "[\"allium\",\"allium\"]")),
        ("not_canonical", mutate("\"schema\":\"ocaf.graph.v2\"", "\"schema\": \"ocaf.graph.v2\"")),
        ("not_canonical", mutate("\"expires\":100,\"issued\":0}},\"ledger-balance\"", "\"expires\":0100,\"issued\":0}},\"ledger-balance\"")),
        ("not_canonical", mutate("{\"id\":\"balance-checked\",\"statement\"", "{\"statement\":\"x\",\"id\":\"balance-checked\",\"statement\"")),
        ("duplicate_key", mutate("{\"id\":\"balance-checked\",", "{\"id\":\"balance-checked\",\"id\":\"balance-checked\",")),
        ("number", mutate("\"epoch\":10", "\"epoch\":-10")),
        ("number", mutate("\"epoch\":10", "\"epoch\":1.0")),
        ("text", mutate("happens without an approval.\"", "happens without an approval\\u002e\"")),
        ("text", mutate("happens without an approval.\"", "happens without an appr\u{f6}val.\"")),
        ("trailing", format!("{GRAPH}\n").into_bytes()),
        ("invalid_json", format!("\u{feff}{GRAPH}").into_bytes()),
        ("too_large", mutate("Covers the finite model only", &"x".repeat(65536))),
    ];
    for (i, (code, bytes)) in rows.iter().enumerate() {
        let refusal = admit_graph(bytes).expect_err(&format!("row {i} admitted"));
        assert_eq!(refusal.code, *code, "row {i}: {refusal:?}");
    }
}

#[test]
fn current_snapshot_is_closed() {
    let text = std::str::from_utf8(CURRENT).unwrap();
    for (find, replace, code) in [
        ("ocaf.current.v2", "ocaf.graph.v2", "schema"),
        ("\"goals\":", "\"goal\":", "schema"),
        ("sha256:9e16", "sha256:9E16", "schema"),
        ("{\"artifacts\"", " {\"artifacts\"", "not_canonical"),
    ] {
        assert_eq!(text.matches(find).count(), 1);
        let bytes = text.replacen(find, replace, 1);
        assert_eq!(admit_current(bytes.as_bytes()).unwrap_err().code, code);
    }
}

#[test]
fn report_is_deterministic_and_closed() {
    let a = run(GRAPH.as_bytes(), CHANGED, 10).unwrap();
    assert_eq!(a, run(GRAPH.as_bytes(), CHANGED, 10).unwrap());
    assert!(a.starts_with("{\"changed\":[\"evidence:ledger-derivation\"],\"claims\":{"));
    assert!(a.contains("\"ledger-balance\":{\"assertion\":\"verified\",\"qualification\":\"not_evaluated\",\"reasons\":[\"evidence:ledger-derivation\"],\"status\":\"withdrawn\"}"));
    assert!(a.ends_with(
        "\"independence\":\"unestablished\",\"schema\":\"ocaf.evaluation.v2\",\"tick\":10}"
    ));
}
