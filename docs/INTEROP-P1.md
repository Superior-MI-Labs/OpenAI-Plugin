# P1 — Owner-native interoperability characterization

Status: characterization slice; no new wire schema, endpoint, shared runtime, grants or exposed MCP tools. Qualification applies to the exact pinned sources and CI run, not all future versions. The organization [platform release program](https://github.com/Superior-MI-Labs/.github/blob/main/docs/architecture/PLATFORM-RELEASE-PROGRAM.md) and [discovery pilot](https://github.com/Superior-MI-Labs/.github/blob/main/docs/architecture/ECOSYSTEM-DISCOVERY-PILOT.md) govern this work.

## Existing contracts compared

| Concern | Atlas | Nexus |
| --- | --- | --- |
| Owner API | public-catalog.cjs, smi-public-catalog-tools/1 | commands.mjs, COMMAND_VERSION 1.0 |
| Resource identity | kind + opaque id + exact archive_sha256 | opaque native node id (including publication version#local identity where applicable) |
| Revision semantics | immutable archive digest; separate catalog snapshot SHA-256 | native publication version identity, source edition or provider revision where present; some discovery nodes have no revision |
| Relationship semantics | owner-authored/derived representation, dependency and compatibility predicates; hidden/unresolved targets descriptive only | native edge type, origin, direction, source, status, attribution and predicate |
| Admission | exact public catalog bytes and trusted configured digest; native ref validation | trusted pinned source/build; owner public-node projection; private scopes separate |
| Execution | canonical adapter, fixed bounded operations | canonical commands, fixed bounded operations |
| Projection | plugin reviewed five names; stdio or authorized hosted HTTP | plugin reviewed four names; stdio or authorized hosted HTTP |

Do not equate an Atlas archive digest, a catalog digest, a Nexus publication version, a source commit or an absent resource revision. Do not fabricate a revision for a topic, author or other unversioned discovery node. Public location is explicit in future common references; public availability is not a permission for private access. Preserve native directed predicates and evidence; relationship endpoints need independent admissibility checks. No generic execute-by-discovered-name API.

## Evidence approach

Atlas owner already provides exact fixture generation; plugin tests compare actual public adapter results to MCP stdio and authenticated HTTP projections. Nexus now has a direct owner-registry comparison using the pinned generated catalog and independent graph instance, plus plugin catalog and actual private-launcher stdio. Exercise exact version/claim IDs, provenance-bearing relationships, containment and invalid resource suffixes. Existing hosted tests separately verify the same public operations through protected HTTP with synthetic signed credentials. These are cross-consumer tests, not real production multiuser proof.

Keep pins in existing workflow/hosted lock. Do not add another catalog or fixture data authority. Actual Nexus browser federation of Atlas remains an owner-led pilot; this test suite does not establish that pilot. Review its exact output and native contracts before defining a shared envelope with both owners. A versioned common reference should retain domain identity and explicit snapshot/availability semantics, not collapse them into a mandatory fabricated string.

## Next

1. Qualify this change on exact head with existing CI, retain links to tests and deployment evidence in issue #2.
2. Coordinate Nexus owner Atlas provider parity (real digest-bound assets, edges, bounded traversal, hidden/stale denial) using the existing provider architecture.
3. Compare two independent consuming applications' requirements before adopting minimal shared schemas. Prefer existing Bridge SDK validators when genuinely common. No new repository or remote API merely for public reads.
4. P2: isolate provider-neutral gateway admission/session contracts from MCP without changing public tool exposure or host credentials. Require actual local/remote gateway tests separately from catalog parity.
