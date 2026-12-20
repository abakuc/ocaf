#!/usr/bin/env bash
set -euo pipefail
um=$1
source_id=$2
umask 077
mkdir transport transport/assets
cp examples/latinum-*.json latinum-replay.json latinum-observation.json latinum-console-replay.json latinum-console-observation.json examples/{payment,context}.json examples/graph{,-current,-changed,-derivation}.json graph-replay.json graph-changed-replay.json derivation-replay.json demo/{control.wasm,profile.mjs} ocaf.mjs oscal.mjs replay.json observation.json transport/assets/
node interop/inventory.mjs "$source_id" > transport/inventory.json
temp=$(mktemp -d)
trap 'unlink "$temp/key"; rmdir "$temp"' EXIT
openssl rand -out "$temp/key" 32
"$um" export-public-key "$temp/key" --output transport/test.pub
"$um" release sign transport/inventory.json --key "$temp/key" --output transport/envelope.json
verify() {
 "$um" release verify transport/envelope.json --source "$source_id" --version ocaf-synthetic.1 --public-key transport/test.pub --directory transport/assets
}
verify > transport/verification.json
jq -e '.asset_integrity=="passed" and .provenance_signature=="passed" and .mathematical=="not_evaluated" and .release_authorisation=="not_evaluated"' transport/verification.json
printf x >> transport/assets/replay.json
if verify; then exit 1; fi
cp replay.json transport/assets/
verify
