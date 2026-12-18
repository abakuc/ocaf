# OCAF: agent notes

These notes are for agents and contributors working in this repository. Abakuc maintainers also follow the shared Abakuc agent rules and glossary, which are kept in a private repository. The rules that matter for this public repository are repeated below.

## This repository

OCAF, the Open Continuous Assurance Framework, is a draft interchange format with an executable example for assessing controls as their inputs change. It runs offline with synthetic data. Code and schemas are MIT, and framework documentation is CC BY 4.0 (see [NOTICE.md](NOTICE.md)). The name is "Continuous", not "Computational".

## Commands

- `make check`: `cargo test --locked`, `cargo clippy --locked --all-targets -- -D warnings` and `node --test tests/*.test.mjs`.
- `node ocaf.mjs verify|impact|trace …` reproduces decisions; see the README.

## Rules

- OCAF is a draft. Nobody outside Abakuc is claimed to have adopted it. It has no authority to approve real transactions or certify compliance. Never write otherwise.
- Never present synthetic examples as customer or production results.
- Keep the wire contract ([specs/protocol.md](specs/protocol.md)), the schemas, negative examples and tests together in one change. A format change is a contract change.
- [proofs/README.md](proofs/README.md) states what is proven and what isn't. Keep model proof, tests and observations apart.
- Never weaken a check to make a change pass. Planned tests are not evidence.
- Don't copy code from elsewhere without a recorded licence and provenance decision. Contributions follow [CONTRIBUTING.md](CONTRIBUTING.md); security reports follow [SECURITY.md](SECURITY.md).
- Don't add AI-assistant attribution trailers or footers to commits or pull requests.
