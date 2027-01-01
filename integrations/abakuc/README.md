# Read release evidence from a GitHub Actions job

This optional online client is separate from OCAF's offline verifier. It makes
a bounded, read-only observation for a trusted manual job on main. A static
credential would outlive the job. A human login would require browser access.
Instead the client uses GitHub OIDC and one five-minute workload grant. The
caller needs a reviewed repository, workflow, ref, event and organisation
binding, a GitHub-hosted runner and job-level id-token write permission.

Pin this directory as an action at a reviewed commit. Supply the binding as
a repository variable. Run in a dedicated job without a checkout, pull request
inputs, untrusted steps or extra permissions. The action calls the fixed Abakuc
issuer and MCP endpoint. It rejects additional tools, write scopes, redirects
and incomplete candidate inputs. It exports only a fixed observation string.
No credentials are handed to another step. A later job needs a fresh exchange.

Without a candidate the action retrieves public keys only. For a signed
observation set tag, image-digest and public-key together. The public-key
input is the independently pinned Ed25519 public JWK x value. Discovery alone
cannot establish trust. An absent, stale, changed or untrusted record fails.
A valid observation may report changes_requested. Never use success as
approval, an entitlement, or a release gate. The supported server profile
uses JSON MCP responses, protocol 2025-11-25 and the two release read tools.

Run node --test tests/workload.test.mjs from the root for synthetic checks.
The separate reusable Latinum workflow evaluates the offline recovery fixture.
A changed revision requires reassessment even after successful verification.
