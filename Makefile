.PHONY: build check
build:
	cargo build --locked --release --target wasm32-unknown-unknown
	cp target/wasm32-unknown-unknown/release/ocaf_control.wasm demo/control.wasm
	cp examples/context.json demo/context.json
check: build
	cargo test --locked
	cargo clippy --locked --all-targets -- -D warnings
	node --test tests/*.test.mjs
	node schemas/generate.mjs | cmp - schemas/case.json
	sha256sum -c examples/SHA256SUMS examples/latinum-console.sha256 examples/graph.sha256
