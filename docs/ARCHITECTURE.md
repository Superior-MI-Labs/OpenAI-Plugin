# Architecture decision 001 — reviewed tools over shared capabilities

Status: local architecture boundary, aligned to organization [ADR 001](https://github.com/Superior-MI-Labs/.github/blob/main/docs/architecture/ADR-001-platform-capabilities.md) and [platform release program](https://github.com/Superior-MI-Labs/.github/blob/main/docs/architecture/PLATFORM-RELEASE-PROGRAM.md). The organization program owns milestone order; this document describes plugin-specific boundaries.

## Ownership
- Application: canonical resource state, domain commands, input/output validation.
- Browser Extension Bridge Core: local endpoint identity, registry, approval, links, routing, cancellation and revocation. No parallel registry.
- Gateway: authenticated user-to-installation binding, secure outbound transport, correlation, expiry, quotas. No application permissions or execution logic.
- Superior MI MCP adapter: individually reviewed tool projections, authentication enforcement, metadata and result formatting. No generic executor or arbitrary URLs.
- ChatGPT: reasoning and interaction, not the authority for local operations.

## Platform decisions
Current [plugin guidelines §6.2](https://developers.openai.com/plugins/plugin-guidelines) prohibit combining discovery with a generic executor to expose unreviewed operations. Generate tool projections from reviewed canonical contracts, pin the exposure list, refresh and rescan metadata when it changes. Internal discovery remains dynamic and scoped. No model-facing arbitrary tool name/input endpoint.

Private development: prefer [Secure MCP Tunnel](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels) with local stdio or HTTP if account/workspace supports it; outbound connection, no public local listener. Tunnel is transport, not per-user authorization. Local operator-controlled stdio is the first pilot, not remote authentication.
Production: public HTTPS Streamable HTTP MCP endpoint, [OAuth 2.1](https://developers.openai.com/plugins/build/auth), provider token validation on every request, account/install binding, server-side scope checks and OpenAI-managed mTLS as applicable. A hosted relay with device-initiated outbound connection is proposed for remote installations. Compare persistent WebSocket versus authenticated long-polling under MV3 worker lifecycle before choosing. No inbound local ports. GitHub Pages cannot host the runtime. Do not select provider, deploy public service or store secrets until threat model and coordination qualify.

[Connect/test](https://developers.openai.com/plugins/deploy/connect-chatgpt) · [Package](https://developers.openai.com/plugins/build/plugins) · [Submit](https://developers.openai.com/plugins/deploy/submission). Private connection, packaging, review, approval and publication are distinct. Public submission requires reachable HTTPS endpoint, domain verification, verified developer, support/privacy material and evaluation; local-only publication has separate eligibility. Confirm product/workspace access, not assumed from plan.

## Current milestones

P0: exact cross-repository pins and truthful release evidence. P1: owner-native public contract parity with actual Atlas and Nexus consumers. P2: isolate provider-neutral gateway and resolution interfaces without a new service or duplicated domain handlers. P3a/P3b: independently verified account/device enrollment and live paired echo, with extension-local grants. P4: approved Worlds proposal exchange. P5: release hardening and distribution. See the organization release program for full gates; hosted public read tools are already staging-qualified independently of the bridge.

## Ecosystem possibilities (not implemented)
Nexus: compare public theories, inspect evidence and relationships, later propose local notes for review.
Visual Atlas: search approved pack manifests, inspect asset variants/compatibility, produce composition previews; no duplicate catalog.
Atlas Worlds: plan brush recipes and preview terrain changes using its canonical scene/command contracts.
Studio: inspect source/graph relationships and propose revision-guarded edits; native companion later.
Interactive Tabletop: selected character state, rule explanations and reviewed encounter operations; existing rules authority remains canonical.
Ollama: explicitly linked local provider only, with user consent and independent quota. Do not silently export private data or recurse into the same ChatGPT handoff.

## Shared implementation ownership

Provider-neutral gateway core is consumed from [Superior-MI-Platform](https://github.com/Superior-MI-Labs/Superior-MI-Platform) at the exact reviewed dependency pin. MCP, WorkOS verification and hosted routing remain here until separately qualified. The shared library is an echo pilot, not a live security service. No new grants or deployment topology changes.
