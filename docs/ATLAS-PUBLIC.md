# Atlas public tool projections

The first two Atlas MCP tools are deliberately narrow: `atlas_search` accepts
one query and returns up to 12 results; `atlas_inspect` accepts exact
kind/id/archive_sha256 fields. Both call the owning Atlas adapter, not a
duplicated index. The semantic projection adds three individually reviewed operations:
`atlas_compatibility` (exact subject, four matches per group),
`atlas_compatible_targets` (exact concept offer plus target kind, twelve per group),
and `atlas_relationships` (exact focus, depth two, twelve nodes). All delegate
to the same canonical adapter; declared compatibility is descriptive, not host
activation or permission. No model-provided context, query depth, arbitrary
operation name or paths. No browser or private workspace capability.

Atlas source for cross-repository qualification: ef07973cd3f2a3528c03d476e13fe921ca7953a2
(PR #73, qualified CI 46563740364, merged efa7b00ae8d9d6fc1bde999f09ee08e6ef3819c2).
Initial search/inspect projection qualified and merged; actual hosted calls
verified after PR #17 deployment. All five projections passed live hosted qualification at PR #18; see [hosted evidence](HOSTED-PUBLIC.md). Future changes require their own full qualification before deployment. Use a reviewed
trusted checkout. For a private
operator-controlled development server, download the official public catalog
and obtain its exact digest independently from the successful Atlas production
retention/verification run. Set these host environment variables:

```sh
export SMI_ATLAS_ROOT=/absolute/path/to/reviewed-atlas
export SMI_ATLAS_CATALOG=/absolute/path/to/public-catalog.json
export SMI_ATLAS_CATALOG_SHA256=EXACT_VERIFIED_LOWERCASE_SHA256
bash scripts/start-private.sh
```

Do not accept any of these as tool arguments, compute a "trusted" expected
digest solely from unverified downloaded bytes, or point to untrusted code.
All three variables must be set together or absent together. A mismatched
digest rejects initialization. The private launcher still strips unrelated
environment credentials. The private launcher is stdio only. The existing authenticated hosted
service uses the same reviewed projections, subject to its separate deployment
and per-request authorization gates. Once
qualified and explicitly enabled in the user's existing private tunnel
configuration, restart the MCP subprocess and refresh/rescan the plugin tool
metadata; then verify the reviewed tools are actually available. Do not claim
ChatGPT exposure before a real invocation. No public plugin submission or changes to device pairing are included.

Qualification uses a pinned Atlas source checkout, its actual built public
catalog and the existing parity generator, then compares real MCP stdio
results to the canonical adapter and tests negative inputs. The build
fingerprint is for that trusted CI artifact, not a claim of live hosted
catalog identity. Follow organization ADR 001 and coordination issue #2.
