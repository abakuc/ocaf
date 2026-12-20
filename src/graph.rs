//! Experimental profile 2: an assurance graph with reverse-dependency invalidation.
//!
//! Reads canonical JSON only, refuses anything else with a stable code, and never
//! repairs input. Digests are computed by the caller over the exact bytes.
use std::collections::{BTreeMap, BTreeSet};

/// Largest admitted document, applied before parsing.
pub const MAX_DOCUMENT: usize = 65536;
const MAX_DEPTH: usize = 8;
const MAX_TEXT: usize = 1000;

/// A stable refusal code and the JSON path where it was found.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Refusal {
    pub code: &'static str,
    pub at: String,
}

fn refuse<T>(code: &'static str, at: &str) -> Result<T, Refusal> {
    Err(Refusal {
        code,
        at: at.to_string(),
    })
}

#[derive(Debug, Clone, PartialEq, Eq)]
enum Value {
    Null,
    Bool(bool),
    Int(u64),
    Str(String),
    Arr(Vec<Value>),
    Obj(Vec<(String, Value)>),
}

struct Parser<'a> {
    bytes: &'a [u8],
    at: usize,
}

impl Parser<'_> {
    fn peek(&self) -> Option<u8> {
        self.bytes.get(self.at).copied()
    }

    fn unexpected<T>(&self) -> Result<T, Refusal> {
        match self.peek() {
            Some(b' ' | b'\n' | b'\r' | b'\t') => refuse("not_canonical", ""),
            _ => refuse("invalid_json", ""),
        }
    }

    fn expect(&mut self, byte: u8) -> Result<(), Refusal> {
        if self.peek() == Some(byte) {
            self.at += 1;
            Ok(())
        } else {
            self.unexpected()
        }
    }

    fn value(&mut self, depth: usize) -> Result<Value, Refusal> {
        if depth > MAX_DEPTH {
            return refuse("too_deep", "");
        }
        match self.peek() {
            Some(b'{') => self.object(depth),
            Some(b'[') => self.array(depth),
            Some(b'"') => self.string().map(Value::Str),
            Some(b'0'..=b'9' | b'-') => self.number(),
            Some(b't') => self.literal("true", Value::Bool(true)),
            Some(b'f') => self.literal("false", Value::Bool(false)),
            Some(b'n') => self.literal("null", Value::Null),
            _ => self.unexpected(),
        }
    }

    fn literal(&mut self, word: &str, value: Value) -> Result<Value, Refusal> {
        if self.bytes[self.at..].starts_with(word.as_bytes()) {
            self.at += word.len();
            Ok(value)
        } else {
            refuse("invalid_json", "")
        }
    }

    fn string(&mut self) -> Result<String, Refusal> {
        self.expect(b'"')?;
        let start = self.at;
        loop {
            match self.peek() {
                None => return refuse("invalid_json", ""),
                Some(b'"') => break,
                // Printable ASCII without escapes, so the canonical form needs none.
                Some(b'\\') | Some(0..=0x1f) | Some(0x7f..=0xff) => return refuse("text", ""),
                Some(_) => self.at += 1,
            }
        }
        let text = String::from_utf8(self.bytes[start..self.at].to_vec())
            .or_else(|_| refuse("text", ""))?;
        self.at += 1;
        Ok(text)
    }

    fn number(&mut self) -> Result<Value, Refusal> {
        if self.peek() == Some(b'-') {
            return refuse("number", "");
        }
        let start = self.at;
        while matches!(self.peek(), Some(b'0'..=b'9')) {
            self.at += 1;
        }
        if matches!(self.peek(), Some(b'.' | b'e' | b'E')) {
            return refuse("number", "");
        }
        let digits = &self.bytes[start..self.at];
        if digits.len() > 1 && digits[0] == b'0' {
            return refuse("not_canonical", "");
        }
        if digits.len() > 16 {
            return refuse("number", "");
        }
        let value = digits
            .iter()
            .fold(0u64, |n, d| n * 10 + u64::from(d - b'0'));
        if value > (1u64 << 53) - 1 {
            return refuse("number", "");
        }
        Ok(Value::Int(value))
    }

    fn array(&mut self, depth: usize) -> Result<Value, Refusal> {
        self.expect(b'[')?;
        let mut items = Vec::new();
        if self.peek() == Some(b']') {
            self.at += 1;
            return Ok(Value::Arr(items));
        }
        loop {
            items.push(self.value(depth + 1)?);
            match self.peek() {
                Some(b',') => self.at += 1,
                Some(b']') => {
                    self.at += 1;
                    return Ok(Value::Arr(items));
                }
                _ => return self.unexpected(),
            }
        }
    }

    fn object(&mut self, depth: usize) -> Result<Value, Refusal> {
        self.expect(b'{')?;
        let mut members: Vec<(String, Value)> = Vec::new();
        if self.peek() == Some(b'}') {
            self.at += 1;
            return Ok(Value::Obj(members));
        }
        loop {
            let key = self.string()?;
            if let Some((last, _)) = members.last() {
                if *last == key {
                    return refuse("duplicate_key", "");
                }
                if *last > key {
                    return refuse("not_canonical", "");
                }
            }
            self.expect(b':')?;
            let value = self.value(depth + 1)?;
            members.push((key, value));
            match self.peek() {
                Some(b',') => self.at += 1,
                Some(b'}') => {
                    self.at += 1;
                    return Ok(Value::Obj(members));
                }
                _ => return self.unexpected(),
            }
        }
    }
}

fn parse(bytes: &[u8]) -> Result<Value, Refusal> {
    if bytes.len() > MAX_DOCUMENT {
        return refuse("too_large", "");
    }
    let mut parser = Parser { bytes, at: 0 };
    let value = parser.value(0)?;
    if parser.at != bytes.len() {
        return refuse("trailing", "");
    }
    Ok(value)
}

fn is_id(text: &str) -> bool {
    let b = text.as_bytes();
    !b.is_empty()
        && b.len() <= 64
        && matches!(b[0], b'a'..=b'z' | b'0'..=b'9')
        && b.iter()
            .all(|c| matches!(c, b'a'..=b'z' | b'0'..=b'9' | b'_' | b'-'))
}

fn is_digest(text: &str) -> bool {
    text.len() == 71
        && text.starts_with("sha256:")
        && text[7..]
            .bytes()
            .all(|c| matches!(c, b'0'..=b'9' | b'a'..=b'f'))
}

/// Exactly these members, in this (byte-sorted) order.
fn fields<'v>(value: &'v Value, at: &str, names: &[&str]) -> Result<Vec<&'v Value>, Refusal> {
    match value {
        Value::Obj(members)
            if members.len() == names.len()
                && members.iter().zip(names).all(|((k, _), n)| k == n) =>
        {
            Ok(members.iter().map(|(_, v)| v).collect())
        }
        _ => refuse("schema", at),
    }
}

fn map<'v>(value: &'v Value, at: &str) -> Result<&'v [(String, Value)], Refusal> {
    match value {
        Value::Obj(members) => {
            for (key, _) in members {
                if !is_id(key) {
                    return refuse("schema", &format!("{at}/{key}"));
                }
            }
            Ok(members)
        }
        _ => refuse("schema", at),
    }
}

fn text(value: &Value, at: &str) -> Result<String, Refusal> {
    match value {
        Value::Str(s) if !s.is_empty() && s.len() <= MAX_TEXT => Ok(s.clone()),
        _ => refuse("schema", at),
    }
}

fn id(value: &Value, at: &str) -> Result<String, Refusal> {
    match value {
        Value::Str(s) if is_id(s) => Ok(s.clone()),
        _ => refuse("schema", at),
    }
}

fn digest(value: &Value, at: &str) -> Result<String, Refusal> {
    match value {
        Value::Str(s) if is_digest(s) => Ok(s.clone()),
        _ => refuse("schema", at),
    }
}

fn word(value: &Value, at: &str, allowed: &[&'static str]) -> Result<&'static str, Refusal> {
    match value {
        Value::Str(s) => match allowed.iter().find(|w| **w == s) {
            Some(w) => Ok(w),
            None => refuse("schema", at),
        },
        _ => refuse("schema", at),
    }
}

fn time(value: &Value, at: &str) -> Result<u32, Refusal> {
    match value {
        Value::Int(n) => u32::try_from(*n).or_else(|_| refuse("schema", at)),
        _ => refuse("schema", at),
    }
}

/// A set of strings: unique and in ascending byte order, each passing `item`.
fn set(
    value: &Value,
    at: &str,
    item: fn(&Value, &str) -> Result<String, Refusal>,
) -> Result<Vec<String>, Refusal> {
    let Value::Arr(items) = value else {
        return refuse("schema", at);
    };
    let mut out: Vec<String> = Vec::new();
    for (i, v) in items.iter().enumerate() {
        let s = item(v, &format!("{at}/{i}"))?;
        if out.last().is_some_and(|last| *last >= s) {
            return refuse("set_order", at);
        }
        out.push(s);
    }
    Ok(out)
}

fn digests(value: &Value, at: &str) -> Result<BTreeMap<String, String>, Refusal> {
    map(value, at)?
        .iter()
        .map(|(k, v)| Ok((k.clone(), digest(v, &format!("{at}/{k}"))?)))
        .collect()
}

pub const STATUSES: [&str; 7] = [
    "Verified",
    "Rejected",
    "Inconclusive",
    "Unsupported",
    "ResourceExhausted",
    "InfrastructureFailed",
    "Cancelled",
];
const CLASSES: [&str; 5] = ["proven", "tested", "observed", "attested", "unknown"];
const ASSERTIONS: [&str; 3] = ["verified", "rejected", "not_established"];
const QUALIFICATIONS: [&str; 3] = ["not_evaluated", "qualified", "not_qualified"];
const DERIVATION: &str = "derivation-replay";

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Replay {
    pub epoch: u32,
    pub pin: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Evidence {
    pub artifact: String,
    pub class: &'static str,
    pub method: String,
    pub property: String,
    pub replay: Option<Replay>,
    pub result: String,
    pub specification: String,
    pub status: &'static str,
    pub tools: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Claim {
    pub argument: String,
    pub artifact: String,
    pub assertion: &'static str,
    pub assumptions: Vec<String>,
    pub class: &'static str,
    pub dependencies: Vec<String>,
    pub evidence: Vec<String>,
    pub goal: String,
    pub limitations: Vec<String>,
    pub method: String,
    pub property: String,
    pub statement: String,
    pub receipt: Option<String>,
    pub qualification: &'static str,
    pub scope: String,
    pub specification: String,
    pub conditions: Vec<String>,
    pub expires: u32,
    pub issued: u32,
}

/// Node digests by kind. The same shape is the trusted current snapshot.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct Nodes {
    pub artifacts: BTreeMap<String, String>,
    pub goals: BTreeMap<String, String>,
    pub specifications: BTreeMap<String, String>,
    pub tools: BTreeMap<String, String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Graph {
    pub nodes: Nodes,
    pub evidence: BTreeMap<String, Evidence>,
    pub claims: BTreeMap<String, Claim>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Current {
    pub nodes: Nodes,
    pub evidence: BTreeMap<String, String>,
}

fn read_evidence(value: &Value, at: &str) -> Result<Evidence, Refusal> {
    let f = fields(
        value,
        at,
        &[
            "artifact",
            "class",
            "method",
            "property",
            "replay",
            "result",
            "specification",
            "status",
            "tools",
        ],
    )?;
    let replay = match f[4] {
        Value::Null => None,
        r => {
            let p = &format!("{at}/replay");
            let r = fields(r, p, &["epoch", "pin", "verifier"])?;
            word(r[2], &format!("{p}/verifier"), &["por-v1"])?;
            let epoch = time(r[0], &format!("{p}/epoch"))?;
            if epoch == 0 {
                return refuse("schema", &format!("{p}/epoch"));
            }
            Some(Replay {
                epoch,
                pin: digest(r[1], &format!("{p}/pin"))?,
            })
        }
    };
    let tools = set(f[8], &format!("{at}/tools"), id)?;
    if tools.is_empty() {
        return refuse("schema", &format!("{at}/tools"));
    }
    Ok(Evidence {
        artifact: id(f[0], &format!("{at}/artifact"))?,
        class: word(f[1], &format!("{at}/class"), &CLASSES)?,
        method: id(f[2], &format!("{at}/method"))?,
        property: id(f[3], &format!("{at}/property"))?,
        replay,
        result: digest(f[5], &format!("{at}/result"))?,
        specification: id(f[6], &format!("{at}/specification"))?,
        status: word(f[7], &format!("{at}/status"), &STATUSES)?,
        tools,
    })
}

fn read_claim(value: &Value, at: &str) -> Result<Claim, Refusal> {
    let f = fields(
        value,
        at,
        &[
            "argument",
            "artifact",
            "assertion",
            "assumptions",
            "class",
            "dependencies",
            "evidence",
            "goal",
            "limitations",
            "method",
            "property",
            "qualification",
            "scope",
            "specification",
            "validity",
        ],
    )?;
    let p = fields(f[10], &format!("{at}/property"), &["id", "statement"])?;
    let q = fields(
        f[11],
        &format!("{at}/qualification"),
        &["receipt", "status"],
    )?;
    let v = fields(
        f[14],
        &format!("{at}/validity"),
        &["conditions", "expires", "issued"],
    )?;
    let receipt = match q[0] {
        Value::Null => None,
        r => Some(digest(r, &format!("{at}/qualification/receipt"))?),
    };
    let evidence = set(f[6], &format!("{at}/evidence"), id)?;
    Ok(Claim {
        argument: text(f[0], &format!("{at}/argument"))?,
        artifact: id(f[1], &format!("{at}/artifact"))?,
        assertion: word(f[2], &format!("{at}/assertion"), &ASSERTIONS)?,
        assumptions: set(f[3], &format!("{at}/assumptions"), id)?,
        class: word(f[4], &format!("{at}/class"), &CLASSES[..4])?,
        dependencies: set(f[5], &format!("{at}/dependencies"), id)?,
        evidence,
        goal: id(f[7], &format!("{at}/goal"))?,
        limitations: set(f[8], &format!("{at}/limitations"), text)?,
        method: id(f[9], &format!("{at}/method"))?,
        property: id(p[0], &format!("{at}/property/id"))?,
        statement: text(p[1], &format!("{at}/property/statement"))?,
        receipt,
        qualification: word(q[1], &format!("{at}/qualification/status"), &QUALIFICATIONS)?,
        scope: id(f[12], &format!("{at}/scope"))?,
        specification: id(f[13], &format!("{at}/specification"))?,
        conditions: set(v[0], &format!("{at}/validity/conditions"), text)?,
        expires: time(v[1], &format!("{at}/validity/expires"))?,
        issued: time(v[2], &format!("{at}/validity/issued"))?,
    })
}

/// Admit one `ocaf.graph.v2` document or refuse it with the first failing rule.
pub fn admit_graph(bytes: &[u8]) -> Result<Graph, Refusal> {
    let root = parse(bytes)?;
    let f = fields(
        &root,
        "",
        &[
            "artifacts",
            "claims",
            "evidence",
            "goals",
            "schema",
            "specifications",
            "tools",
        ],
    )?;
    word(f[4], "/schema", &["ocaf.graph.v2"])?;
    let nodes = Nodes {
        artifacts: digests(f[0], "/artifacts")?,
        goals: digests(f[3], "/goals")?,
        specifications: digests(f[5], "/specifications")?,
        tools: digests(f[6], "/tools")?,
    };
    let evidence = map(f[2], "/evidence")?
        .iter()
        .map(|(k, v)| Ok((k.clone(), read_evidence(v, &format!("/evidence/{k}"))?)))
        .collect::<Result<BTreeMap<_, _>, Refusal>>()?;
    let claims = map(f[1], "/claims")?
        .iter()
        .map(|(k, v)| Ok((k.clone(), read_claim(v, &format!("/claims/{k}"))?)))
        .collect::<Result<BTreeMap<_, _>, Refusal>>()?;
    if claims.is_empty() {
        return refuse("schema", "/claims");
    }
    let graph = Graph {
        nodes,
        evidence,
        claims,
    };
    check(&graph)?;
    Ok(graph)
}

/// The rules beyond the schema, in the order the protocol lists them.
fn check(g: &Graph) -> Result<(), Refusal> {
    let n = &g.nodes;
    // reference
    for (k, e) in &g.evidence {
        let at = format!("/evidence/{k}");
        if !n.specifications.contains_key(&e.specification)
            || !n.artifacts.contains_key(&e.artifact)
            || e.tools.iter().any(|t| !n.tools.contains_key(t))
        {
            return refuse("reference", &at);
        }
    }
    for (k, c) in &g.claims {
        if !n.goals.contains_key(&c.goal)
            || !n.specifications.contains_key(&c.specification)
            || !n.artifacts.contains_key(&c.artifact)
            || c.evidence.iter().any(|e| !g.evidence.contains_key(e))
            || c.dependencies.iter().any(|d| !g.claims.contains_key(d))
        {
            return refuse("reference", &format!("/claims/{k}"));
        }
    }
    // evidence_class: only a decided result carries a class.
    for (k, e) in &g.evidence {
        if matches!(e.status, "Verified" | "Rejected") == (e.class == "unknown") {
            return refuse("evidence_class", &format!("/evidence/{k}"));
        }
    }
    // replay: a derivation certificate must be replayable; nothing else claims one.
    for (k, e) in &g.evidence {
        if (e.method == DERIVATION) != e.replay.is_some() {
            return refuse("replay", &format!("/evidence/{k}"));
        }
    }
    // binding: cited evidence answers this claim's subject, property and method.
    for (k, c) in &g.claims {
        for e in c.evidence.iter().map(|e| &g.evidence[e]) {
            if e.specification != c.specification
                || e.artifact != c.artifact
                || e.method != c.method
                || e.property != c.property
            {
                return refuse("binding", &format!("/claims/{k}"));
            }
        }
    }
    // cyclic_claim
    for k in g.claims.keys() {
        let mut seen = BTreeSet::new();
        let mut stack: Vec<&String> = g.claims[k].dependencies.iter().collect();
        while let Some(d) = stack.pop() {
            if d == k {
                return refuse("cyclic_claim", &format!("/claims/{k}"));
            }
            if seen.insert(d) {
                stack.extend(g.claims[d].dependencies.iter());
            }
        }
    }
    // claim_strength: no claim is stronger than its evidence.
    for (k, c) in &g.claims {
        let cited: Vec<&Evidence> = c.evidence.iter().map(|e| &g.evidence[e]).collect();
        let ok = match c.assertion {
            "verified" => {
                !cited.is_empty()
                    && cited
                        .iter()
                        .all(|e| e.status == "Verified" && e.class == c.class)
            }
            "rejected" => cited
                .iter()
                .any(|e| e.status == "Rejected" && e.class == c.class),
            _ => true,
        };
        if !ok {
            return refuse("claim_strength", &format!("/claims/{k}"));
        }
    }
    // dependency_strength: a verified claim rests only on verified claims.
    for (k, c) in &g.claims {
        if c.assertion == "verified"
            && c.dependencies
                .iter()
                .any(|d| g.claims[d].assertion != "verified")
        {
            return refuse("dependency_strength", &format!("/claims/{k}"));
        }
    }
    // qualification: a recorded status points at a review receipt; only a verified
    // claim can be recorded as qualified.
    for (k, c) in &g.claims {
        let ok = match c.qualification {
            "not_evaluated" => c.receipt.is_none(),
            "qualified" => c.receipt.is_some() && c.assertion == "verified",
            _ => c.receipt.is_some(),
        };
        if !ok {
            return refuse("qualification", &format!("/claims/{k}"));
        }
    }
    // validity
    for (k, c) in &g.claims {
        if c.issued >= c.expires {
            return refuse("validity", &format!("/claims/{k}"));
        }
    }
    Ok(())
}

/// Admit one `ocaf.current.v2` snapshot, selected by the verifier.
pub fn admit_current(bytes: &[u8]) -> Result<Current, Refusal> {
    let root = parse(bytes)?;
    let f = fields(
        &root,
        "",
        &[
            "artifacts",
            "evidence",
            "goals",
            "schema",
            "specifications",
            "tools",
        ],
    )?;
    word(f[3], "/schema", &["ocaf.current.v2"])?;
    Ok(Current {
        nodes: Nodes {
            artifacts: digests(f[0], "/artifacts")?,
            goals: digests(f[2], "/goals")?,
            specifications: digests(f[4], "/specifications")?,
            tools: digests(f[5], "/tools")?,
        },
        evidence: digests(f[1], "/evidence")?,
    })
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ClaimResult {
    pub status: &'static str,
    pub reasons: BTreeSet<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Report {
    pub tick: u32,
    pub changed: BTreeSet<String>,
    pub evidence: BTreeMap<String, BTreeSet<String>>,
    pub claims: BTreeMap<String, ClaimResult>,
}

fn changed_in(
    kind: &str,
    recorded: &BTreeMap<String, String>,
    current: &BTreeMap<String, String>,
    out: &mut BTreeSet<String>,
) {
    for (k, d) in recorded {
        if current.get(k) != Some(d) {
            out.insert(format!("{kind}:{k}"));
        }
    }
}

/// Withdraw every claim reachable in reverse from a changed node, and only those.
pub fn evaluate(g: &Graph, current: &Current, tick: u32) -> Report {
    let (n, c) = (&g.nodes, &current.nodes);
    let mut changed = BTreeSet::new();
    changed_in("artifact", &n.artifacts, &c.artifacts, &mut changed);
    changed_in("goal", &n.goals, &c.goals, &mut changed);
    changed_in(
        "specification",
        &n.specifications,
        &c.specifications,
        &mut changed,
    );
    changed_in("tool", &n.tools, &c.tools, &mut changed);
    let results: BTreeMap<String, String> = g
        .evidence
        .iter()
        .map(|(k, e)| (k.clone(), e.result.clone()))
        .collect();
    changed_in("evidence", &results, &current.evidence, &mut changed);

    let evidence: BTreeMap<String, BTreeSet<String>> = g
        .evidence
        .iter()
        .map(|(k, e)| {
            let depends = [
                format!("evidence:{k}"),
                format!("specification:{}", e.specification),
                format!("artifact:{}", e.artifact),
            ]
            .into_iter()
            .chain(e.tools.iter().map(|t| format!("tool:{t}")));
            (k.clone(), depends.filter(|d| changed.contains(d)).collect())
        })
        .collect();

    let mut claims: BTreeMap<String, ClaimResult> = BTreeMap::new();
    // Dependencies are acyclic, so a claim is settled once all of its are.
    while claims.len() < g.claims.len() {
        for (k, cl) in &g.claims {
            if claims.contains_key(k) || cl.dependencies.iter().any(|d| !claims.contains_key(d)) {
                continue;
            }
            let mut reasons: BTreeSet<String> = [
                format!("goal:{}", cl.goal),
                format!("specification:{}", cl.specification),
                format!("artifact:{}", cl.artifact),
            ]
            .into_iter()
            .filter(|d| changed.contains(d))
            .collect();
            for e in &cl.evidence {
                if !evidence[e].is_empty() {
                    reasons.insert(format!("evidence:{e}"));
                }
            }
            for d in &cl.dependencies {
                if claims[d].status == "withdrawn" {
                    reasons.insert(format!("claim:{d}"));
                }
            }
            if tick < cl.issued || tick >= cl.expires {
                reasons.insert("outside_validity".to_string());
            }
            let status = if !reasons.is_empty() {
                "withdrawn"
            } else {
                match cl.assertion {
                    "verified" => "supported",
                    other => other,
                }
            };
            claims.insert(k.clone(), ClaimResult { status, reasons });
        }
    }
    Report {
        tick,
        changed,
        evidence,
        claims,
    }
}

fn strings<'a>(items: impl IntoIterator<Item = &'a String>) -> String {
    let inner: Vec<String> = items.into_iter().map(|s| format!("\"{s}\"")).collect();
    format!("[{}]", inner.join(","))
}

impl Report {
    /// Canonical JSON. Every string is an identifier, a node reference or a fixed word.
    pub fn encode(&self, g: &Graph) -> String {
        let claims: Vec<String> = self
            .claims
            .iter()
            .map(|(k, r)| {
                let c = &g.claims[k];
                format!(
                    "\"{k}\":{{\"assertion\":\"{}\",\"qualification\":\"{}\",\"reasons\":{},\"status\":\"{}\"}}",
                    c.assertion,
                    c.qualification,
                    strings(&r.reasons),
                    r.status
                )
            })
            .collect();
        let evidence: Vec<String> = self
            .evidence
            .iter()
            .map(|(k, r)| {
                format!(
                    "\"{k}\":{{\"backend\":\"{}\",\"reasons\":{},\"status\":\"{}\"}}",
                    g.evidence[k].status,
                    strings(r),
                    if r.is_empty() { "current" } else { "withdrawn" }
                )
            })
            .collect();
        format!(
            "{{\"changed\":{},\"claims\":{{{}}},\"evidence\":{{{}}},\"independence\":\"unestablished\",\"schema\":\"ocaf.evaluation.v2\",\"tick\":{}}}",
            strings(&self.changed),
            claims.join(","),
            evidence.join(","),
            self.tick
        )
    }
}

/// Admit both documents and evaluate. Returns canonical report bytes.
pub fn run(graph: &[u8], current: &[u8], tick: u32) -> Result<String, Refusal> {
    let g = admit_graph(graph)?;
    let c = admit_current(current)?;
    Ok(evaluate(&g, &c, tick).encode(&g))
}
