# Atlas public stdio projection review candidate

The first two Atlas MCP tools are deliberately narrow: `atlas_search` accepts
one query and returns up to 12 results; `atlas_inspect` accepts exact
kind/id/archive_sha256 fields. Both call the owning Atlas adapter, not a
duplicated index. Compatibility and relationships remain separately reviewed
future projections. The existing Nexus surface and hosted diagnostic remain
unchanged; there is no cloud or browser capability expansion.

Pinned qualified Atlas source: acbbf9c247e87cd0060840fff3b9679ee1059c50 (PR #72,
qualification 46556849433). Use a reviewed trusted checkout. For a private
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
environment credentials. This is stdio only, not an HTTP endpoint. Once
qualified and explicitly enabled in the user's existing private tunnel
configuration, restart the MCP subprocess and refresh/rescan the plugin tool
metadata; then verify the two named tools are actually available. Do not claim
ChatGPT exposure before a real invocation. No public plugin submission,
hosted deployment or changes to device pairing are included.

Qualification uses a pinned Atlas source checkout, its actual built public
catalog and the existing parity generator, then compares real MCP stdio
results to the canonical adapter and tests negative inputs. The build
fingerprint is for that trusted CI artifact, not a claim of live hosted
catalog identity. Follow organization ADR 001 and coordination issue #2.
