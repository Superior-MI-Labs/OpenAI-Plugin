# Superior MI · ChatGPT integration

**One conversation. Connected tools. User-controlled access.**

[Project website](https://superior-mi-labs.github.io/OpenAI-Plugin/) · [Architecture](docs/ARCHITECTURE.md) · [Bridge coordination](docs/BRIDGE.md) · [Private ChatGPT testing](docs/PRIVATE-TEST.md) · [Security](SECURITY.md)

Independent development project by Superior MI Labs; not endorsed, approved or published by OpenAI. Private development plugin verified; not a public release.

The MCP boundary exposes a reviewed set of tools, while applications own their data, execution and authorization. The live private pilot uses local stdio through Secure MCP Tunnel: a harmless diagnostic and optional public-only Nexus research commands. Browser pairing, live OAuth, protected remote endpoints, browser actions and native access are not enabled.

## Development
Node 22+.
```sh
npm ci --ignore-scripts
npm test
npm start
```
The last command starts an MCP stdio server, not a web server. Configure an MCP client or Inspector to launch the trusted Node executable and absolute path to src/server.mjs.

To enable Nexus, obtain a trusted reviewed checkout of [Backyard-Theorists](https://github.com/Superior-MI-Labs/Backyard-Theorists), build its public catalog using its own documented pipeline, then set SMI_NEXUS_ROOT to its absolute path in the server process environment. Never set it from tool arguments. The server imports the existing public command registry; no duplicate index or graph. Restart to update the catalog. No private workspace or browser data is accessed. Without the configuration only the diagnostic is available.

Optional Atlas public search/inspect projection for private stdio: see [Atlas integration review](docs/ATLAS-PUBLIC.md). It requires trusted source, exact catalog bytes and independently verified digest; hosted exposure and browser access remain disabled.

GitHub Pages is documentation only, not an MCP endpoint. See the architecture for deployment gates.

CI also builds a pinned reviewed Nexus checkout and exercises the real public command registry. A changed tool name or argument identity/bound requires explicit review before exposure.

For a private ChatGPT trial, follow [the Secure MCP Tunnel runbook](docs/PRIVATE-TEST.md). The public-data-only launcher strips inherited environment credentials before loading the MCP server. This is a developer test route, not a public plugin installation. Browser operations remain unavailable.

The proposed [gateway echo session contract](docs/GATEWAY-PILOT.md) has a transport-independent reference implementation and lifecycle tests. It is not connected to the MCP server or a real extension; no network authentication or local permission grant is implemented.

Gateway admission now enforces exclusive live installation leases and exact verified-binding agreement; credential verification and device pairing remain future integration gates.

Cross-repository qualification imports the real companion session from a reviewed pinned Browser-Extension revision. The test uses a simulated channel and SDK, not a live authenticated browser connection.

The production identity ADR and internal one-use connection ticket ledger define the next security boundary. Ticket handling is qualified without network access; real OAuth, device proof, pairing and WSS admission are still pending. Cross-repository tests now pin the merged v0.3.6 extension companion.

The OAuth resource-server verification pilot uses signed RFC 9068 JWT fixtures and requires a trusted active-session callback. It is not connected to a live identity provider and does not establish device proof or pairing.

The first private ChatGPT diagnostic invocation succeeded on 2026-11-30 through the official Secure MCP Tunnel. The initial diagnostic-only test was followed by live Nexus search, inspect, connections, compare and an unavailable-resource denial; the browser bridge remains disabled. This is not a public plugin release. High-severity runtime dependency advisories now block qualification; see the private testing guide for the operator update procedure.

The protected HTTP reference handler uses the same catalog and MCP SDK registrations as stdio, with per-request OAuth verification and protected-resource metadata. It has no listening socket or live identity provider. The live private tunnel remains unchanged.
