# ADR 002 — Separate user authorization, device proof and local grants

Status: proposed for cross-project review, 2026-11-30. Not implemented. No provider selected, no public endpoint or private-data access. The existing gateway admission and session modules accept already-verified bindings only. The companion module is independently qualified against those modules with a simulated SDK/channel.

## Decision and alternatives

For distributed ChatGPT integration, prefer one managed identity provider supporting standards-compliant OAuth 2.1 / OIDC, a public HTTPS Streamable HTTP MCP resource server, and a companion-initiated outbound WSS channel. Use the same reviewed application capability projections for private and public transports. Do not write an authorization server or browser credential store from scratch. Provider selection depends on supported registration, revocation, stable account mapping, costs and deployment ownership. This is a proposed design, not an account or provider commitment.

A native messaging host is a viable private local development alternative, but requires installing a host manifest and new nativeMessaging permission. It does not authenticate ChatGPT's account or establish a production remote transport; local OS trust is not remote identity. Do not add a native host solely to bypass platform authorization. Secure MCP Tunnel connects ChatGPT to the MCP server, not to the Chromium runtime port. Tunnel is not end-user auth. Continue public Nexus testing independently through the official tunnel.

GitHub Pages remains documentation only. No public shared-origin lab page or generic URL relay is a security boundary.

## Three independent authorization layers

1. **ChatGPT MCP caller**: OAuth access token validated at the MCP resource on every protected call. Authenticate the MCP client using OpenAI-managed mTLS as applicable. Verify issuer, audience/resource, expiry, allowed scopes, signature or introspection, and revocation/session status. ID tokens are not API access tokens. Serve protected resource metadata and standards-compliant auth challenges; use authorization code + PKCE, supported client registration (CIMD preferred when supported) and exact redirects. A caller cannot supply an account ID, installation ID, scope or expiry as tool input.
2. **Companion installation**: separately authorized client with dedicated audience and narrowly scoped permission to join a pilot connection; no ChatGPT access token passthrough. Use a standard provider-supported browser public-client authorization flow (authorization code + PKCE, or device authorization only if supported and appropriate). Bind to an independently enrolled installation proof, not a claimed Chromium extension ID. A stable device identity and key lifecycle must be specified and reviewed before production. Browser-reported origin and extension ID identify the local extension, not a cloud account. Never derive account identity from email/display name alone; use verified stable issuer/subject mapping, including pairwise subject handling by the identity provider.
3. **Browser Extension**: local request-only client approval plus link to one selected echo-capable adapter. This is independent of OAuth and enrollment; no successful login, pairing, token or gateway event grants local execution. Disconnect/expiry/unlink/restart revoke local permission. Local user must be shown which service/account is connecting and what it can do before approval. Do not trust model-generated claims about approval.

## Pairing and session establishment (proposed, not an endpoint contract)

- Operator authenticates directly to the gateway/identity provider using its trusted UI and initiates a short-lived pairing transaction. Companion independently authenticates and proves possession of its enrollment key. Require an explicit user review binding the intended account and exact installation; no pairing in tool arguments or conversation.
- Pairing challenge is server-generated, high entropy, one use, time bounded, rate limited, scoped to the verified account and intended device proof. Short display codes, if used, are only a human confirmation aid, never bearer credentials. Consume atomically and reject replay, cross-account redemption, expiry and device substitution. Pairing grants enrollment association only, not a connection or execution.
- A protected HTTPS endpoint issues a short-lived single-use connection ticket for the enrolled companion, scoped to the intended verified installation, account, pilot purpose and fixed WSS audience. The browser WebSocket API cannot set arbitrary Authorization headers. Do not put credentials in URL/query strings, logs or subprotocol names. A bounded first-frame authentication exchange may redeem the ticket over WSS, subject to strict origin policy, short unauthenticated timeout, rate/size limits and atomic one-use validation. No offer or browser data before successful redemption. Ticket format, proof-of-possession and endpoint details require review; use standard cryptography/provider libraries, not improvised signatures. Prefer proof-bound credentials where supported.
- Match the independently verified MCP caller with the verified companion/enrollment association. A server-owned session/lease identifier is minted for this pair; derive both binding tuples from the verifier, not from either party's messages. Do not require two independent OAuth token session IDs to literally be equal. Binding expiry is the minimum of the verified lifetimes, connection policy and any known local approval limit. Gateway admission reserves one installation exclusively. The existing session then emits its offer; companion sends ready only after explicit local approval, link and selection. Local expiry may shorten the offer and must revoke immediately.
- Recheck account/installation/session association and scope on each tool call; bind the reviewed operation to the selected target, never allow the model to supply arbitrary capability or target. Disconnect on failed credential validation, logout, enrollment removal, auth revocation, transport failure, or local revocation. Cancel pending jobs, discard late responses, delete tickets and ephemeral state, close the dedicated browser port. Fresh auth and local approval on reconnect. No automatic replay. Retain metadata-only audit events without raw tokens, payloads, private URLs or device secrets.

## Implementation boundary

Identity provider owns authentication and token lifecycle. Gateway verifier owns normalized principal/install/auth-lease binding and ticket redemption. Admission owns active transport leases only. Session core owns echo correlation/timeouts. Companion owns SDK mapping and local readiness. Bridge Core owns local grants/routing. Applications own execution. No new parallel application registry, generic executor, permission grants or arbitrary remote operations.

Existing createAdmission/open is an internal trusted-call boundary, not a route that accepts client-supplied binding objects. It is process-local; if horizontally scaled, admission exclusivity, revocation and ticket consumption require a transactional shared authority or a single authoritative shard per installation. Do not scale multiple independent in-memory maps and claim cross-instance isolation. Current prototype requires one gateway process. Keep transport readiness separate from authentication and from tool execution.

## Required tests before exposing a browser tool

| Threat | Acceptance gate |
| --- | --- |
| Forged tokens, wrong issuer/audience/scope, expired/revoked access | Denied before any offer or dispatch; correct MCP auth challenge |
| Stolen or replayed pairing challenge/ticket | Single redemption, account/install mismatch denied; no secrets in URL or logs |
| Confused deputy or account substitution | Independently verified identity mapping; cross-account and cross-installation denied |
| Simultaneous admission and reconnect | Exactly one active installation lease; old port closed and old results ignored |
| Login/logout, credential expiry, local grant expiry | Earliest applicable deadline wins; revoke pending work and close both sides |
| Missing local approval or changed target/registry generation | No ready/dispatch; revoke entire lease |
| Origin abuse, flood, oversized/malformed frame | Strict TLS/origin, bounded unauthenticated and authenticated resources, fail closed |
| Untrusted content/result | Treat as data; no arbitrary invocation or automatic action |
| Compromised user machine or extension | Not solved by transport; trusted installation and limited grants required |

First private ChatGPT test remains public-data-only Nexus/diagnostic; no user data or extension echo exposed until the verified-identity route is qualified. Select provider and hosting in a separate implementation decision with cost, deployment and threat review. Publication remains a separate OpenAI submission gate.

References: [OpenAI authentication](https://developers.openai.com/plugins/build/auth), [MCP server](https://developers.openai.com/plugins/build/mcp-server), [Secure MCP Tunnel](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels), [Chrome native messaging](https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging).
