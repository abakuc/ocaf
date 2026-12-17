# OpenUnited • historical source comparison

**Decision remains open.** The replacement checkout contains less source. It also
declares more Python packages and includes remotely hosted scripts. Neither fact
alone establishes maintainability, security or functional equivalence.

The [published account](https://htmx.org/essays/another-real-world-react-to-htmx-port/)
reports a change from 31,237 to 12,044 lines and 588 to 163 files. It links the
repositories without fixing the revisions or the counting tool. Treat these as
reported observations. This experiment compares the latest commits returned by
GitHub's default-branch history through 20 September 2023 at 23:59:59 UTC.
It does not assume the authors measured those commits.

| Observation | [Earlier tree](https://github.com/OpenUnited/old-codebase/tree/6209db1099f2d4c8949ed830dd632a381fde0156) | [Replacement tree](https://github.com/OpenUnited/platform/tree/a75c3f07492b841855855bb13a9ffd2eb0cf9476) |
|---|---:|---:|
| All tracked blobs | 681 | 271 |
| Selected source files | 590 | 182 |
| Physical source lines | 36,470 | 14,421 |
| Nonblank source lines | 31,357 | 12,529 |
| Files in migrations directories, selected extensions | 246 | 36 |
| Physical lines outside migrations directories | 29,569 | 11,316 |
| Selected source bytes | 1,192,078 | 549,175 |
| JS, JSX, TS and TSX source bytes | 564,907 | 25,955 |
| npm dependency declarations | 48 | 0 |
| npm development declarations | 5 | 0 |
| Distinct names in selected Python requirement files | 40 | 113 |
| Distinct literal external script URLs | 0 | 6 |
| Dockerfile FROM instructions | 6 | 1 |

Of the 408 fewer selected files, 210 are explained by the difference in migration
file counts. Both repositories include backend code. The old frontend Dockerfile
uses Node, Yarn and a Next build. The replacement Dockerfile uses Python and pip.
The replacement templates also reference externally delivered scripts, including
htmx, Tailwind and Choices. Zero npm declarations does not imply zero JavaScript
dependencies. Counts of requirement names include possible transitive pins and
development tooling. Do not add these measures into a dependency score.

## One interaction worth comparing

The earlier challenge page invokes claimBounty at line 478 through a mutation
hook at line 400. The operation is declared in old-frontend/graphql/mutations.ts
at line 274. The GraphQL field and handler appear in old-backend/api/work/mutations.py
at lines 1147 and 790. The replacement button in
product_management/templates/product_management/bounty_claim_form.html at line 64
declares a POST to the named route and an outerHTML swap on the body. The route in
product_management/urls.py at line 37 points to BountyClaimView in
product_management/views.py at line 298, where a save appears at line 318.

These are reviewed static paths, not complete runtime traces. Both samples involve
three obvious files. The replacement exposes the target near the trigger but names
a broad swap region. Record the effects on focus, navigation and state before
judging locality. Equivalent agreement handling, authorisation, rejected requests,
persistence, build duration and browser resource use were not established. No
application dependencies were installed or executed for this comparison.

## Reproduce without running historical code

From a clean OCAF checkout with Node 22, GitHub CLI and tar, use an empty directory.

```sh
set -eu
work=$(mktemp -d)
for entry in old-codebase:6209db1099f2d4c8949ed830dd632a381fde0156 platform:a75c3f07492b841855855bb13a9ffd2eb0cf9476
do
  repo=${entry%:*}
  rev=${entry#*:}
  mkdir "$work/$repo"
  gh api "repos/OpenUnited/$repo/git/trees/$rev?recursive=1" > "$work/$repo-tree.json"
  gh api "repos/OpenUnited/$repo/tarball/$rev" > "$work/$repo.tgz"
  tar -xzf "$work/$repo.tgz" --strip-components=1 -C "$work/$repo"
done
node tests/openunited.mjs "$work" > "$work/comparison.json"
```

The script checks both path/blob inventories, each Git blob ID and tree
completeness. It includes tests, generated files, comments and migrations when
extensions match py, html, ts, tsx, js, jsx, css, scss or less. It counts lines
separated by LF, including an unterminated final line. Whitespace-only lines
are removed only in the nonblank measure. The migration sensitivity excludes
paths containing /migrations/. The dependency edge lists cover package.json
declarations, Python requirements.txt and the earlier backend's included base.txt,
plus quoted HTTP(S) script sources in HTML, JSX, TSX and JS. They omit dynamic
resolution, package installation, cache effects and the runtime call graph.
