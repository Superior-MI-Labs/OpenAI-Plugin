# Gateway echo pilot: session contract v1

Status: agreed direction from extension agent's coordination response (issue #2); gateway-side reference implementation, **proposed wire contract pending joint verification**. No network listener, credentials, actual user authentication, extension grant, or MCP echo tool enabled.

## Decision
Use registered request-only companion adapter with the existing BridgeClient. Browser Extension retains all local authorization. The gateway must additionally enforce account/installation/session binding and expiration. No gateway registry of grants; a ready projection reflects one locally approved, selected echo target. Do not multiplex principals or automatically reconnect/replay. No transport-specific logic in the session core.

Private development can use a dedicated OpenAI Secure MCP Tunnel to the local public-data MCP server first. That tunnel is not the companion channel and does not establish end-user identity. For browser access, independently verify both the caller and companion installation. For eventual distributed deployment prefer companion-initiated outbound TLS WebSocket to a fixed gateway origin, with authenticated upgrade and explicit pairing; investigate a local native-messaging transport only if it reduces deployment complexity. Do not add a localhost listener or keepalive bypass. Transport authentication, OAuth and pairing require separate review and implementation.

## Handshake and messages
A future transport verifier supplies a trusted binding {principal, installation, session, expiresAt}, using opaque server-side IDs, never values claimed by a tool or companion frame. One authenticated principal and installation per dedicated channel; prohibit duplicate active leases at the transport admission layer. The same verified actor must be checked on every invocation. Session lifetime is at most 15 minutes and must not exceed the authentication or local approval expiry. A fresh server-generated UUID identifies each channel generation.

All messages are JSON objects with exact fields, version=1, generation and type. Authenticate TLS channel before constructing session. Maximum proposed serialized frame 16 KiB, reject binary, malformed JSON, unknown fields, oversized input and unauthenticated messages before session dispatch.

| Direction | type | Additional fields | Meaning |
| --- | --- | --- | --- |
| gateway → companion | offer | expiresAt (Unix ms) | fresh generation and upper deadline; no account or credential data |
| companion → gateway | ready | bridgeGeneration, target | after explicit client approval, local link and selection of one eligible echo target |
| gateway → companion | call | id, target, capability (echo), input ({text}), deadline (Unix ms) | one reviewed operation |
| companion → gateway | result | id, output ({text}) | exact echo result |
| companion → gateway | error | id, code | denied/unavailable/cancelled/timeout/invalid; no raw provider errors |
| gateway → companion | cancel | id | cancel the original SDK-generated request via companion mapping |
| companion → gateway | revoked | none | invalidate the entire pilot lease immediately |

The companion must validate offer generation/expiry, use its own actual BridgeClient registry/links, validate the target and current bridge generation on every call, enforce local approval expiry independently, map each gateway ID to the SDK-generated ID and cancel on deadline. Only signal ready after actual approval and selected linked echo peer. The bridge generation is opaque and must not be confused with the gateway generation. On local unlink, revocation, disconnect, worker restart or lease expiry, emit revoked when possible, close the channel, cancel outstanding SDK calls and drop late results. On gateway close, disconnect the dedicated local runtime port. No retries, no reuse of prior grants. If a link is lost, the entire lease closes; fresh approval and new generation are required.

Gateway uses a fixed echo method (never arbitrary target or capability from the model), validates input/output (1–1000 UTF-16 code units; exact echoed string), one active call, maximum 30 calls per lease, 9s timeout capped by lease expiry. Request IDs are unique server-generated UUIDs. Late, unknown and prior-generation replies cannot settle a new request. Any malformed current-generation frame closes the lease. Transport layer rejects non-current channel identity and closes on auth invalidation. An error is not proof of local cancellation; late responses are discarded regardless.

## Boundary and verification
The reference core accepts trusted binding objects and an injected send/disconnect interface. It does NOT validate OAuth tokens, establish TLS, create or bind installation identity, enforce transport admission uniqueness, prove extension readiness, or implement a real companion. Unit tests use synthetic peers. No browser tool exposed by the MCP catalog. No network deployment. These boundaries prevent a mock from being mistaken for secure connectivity.

Joint next gate: pin released SDK, exercise handshake and echo over real Chrome/Vivaldi ports, verify approval, cancellation, local revocation, expired lease, cross-account isolation and restart. Choose and threat-model pairing/authentication before implementing network channel. Expose a separately reviewed MCP echo tool only once verified actor context and actual extension grants are available. The tool must disclose its external data transfer and carry appropriate MCP annotations.

## Admission and expiry hardening
The reference admission layer now enforces a single active channel per installation, exact agreement of separately verified caller and companion bindings, bounded concurrent installations and exact authentication-session revocation. These are transport-independent checks, not credential verification. A verified identity adapter and transport must still supply trusted bindings. Production transport must ensure a close initiates actual channel/port teardown; re-admission must require a fresh connection and local approval, never reuse the old port. Lease expiry takes precedence over simultaneous call timeout; malformed frames without a generation fail closed. No actual OAuth, pairing or remote access implemented.

Extension v0.3.5 local client SDK pin: [6c599e7fd9a1d54831f6b0300a097a3eace0923c](https://github.com/Superior-MI-Labs/Browser-Extension/blob/6c599e7fd9a1d54831f6b0300a097a3eace0923c/website/sdk/client.js). Its registry fields are connection, role, expiresAt, approved and endpoints. The companion must use the promise request API, not raw diagnostic result events. Local readiness must come from the approved client registry and a linked echo peer. Current SDK qualification is local-only; full gateway qualification remains pending.

## Cross-repository qualification
Plugin CI imports the actual companion session module from Browser-Extension revision 0939c7364b8fc9b5fe9936200c1adf4a088d93f1 (merged v0.4.13; refreshed in Plugin #19), not a copy or independent reimplementation. Both gateway admission/session and companion session execute in the same test using an asynchronous in-memory channel and simulated SDK registry. This exercises explicit selection, identity isolation, exact echo, cancellation, unlink, local expiry, caller revocation and invalid output. It does not exercise TLS, actual authentication, Chrome ports or ChatGPT. Update the reviewed pin only after checking the released companion commit and contract. The extension separately qualifies actual Chromium ports.

For the proposed production credential lifecycle and pairing decision, see [IDENTITY.md](IDENTITY.md). It defines the missing verifier and transport boundary; the current reference code must not be used as an authenticator.

## Provider-neutral lifecycle composition (P2)

The internal `createGatewayPilot` candidate composes the existing ticket ledger and admission registry, without another store or a dependency on MCP. A trusted host verifier supplies independently verified, current normalized caller and companion bindings. Ticket issuance refuses an already reserved installation; connect consumes the one-use ticket and delegates to exact-binding admission. Revocation affects both existing authorities; shutdown closes issuance before clearing tickets and active leases. The returned lease still cannot dispatch until the actual companion reports locally approved readiness. No public endpoint, live authentication, enrollment, pairing, provider token passthrough or generic tool is added. The composition is single-process, volatile and **not** a credential or persistent revocation authority. A future host must revalidate credentials and enrollment on issuance, redemption and invocation, deliver authoritative revocation, enforce network bounds, and never treat a previous verified binding as a reusable grant.

Tests exercise the real modules, including ticket replay and cross-binding denial, exact revocation, expiry, reentrant shutdown, and the existing pinned real companion via synthetic transport. This is P2 reference evidence only, not P3 live network qualification. See the organization [release program](https://github.com/Superior-MI-Labs/.github/blob/main/docs/architecture/PLATFORM-RELEASE-PROGRAM.md).

## Package ownership

The four original gateway-core modules and their unit tests now live in [Superior-MI-Platform](https://github.com/Superior-MI-Labs/Superior-MI-Platform). Consume their explicit package exports through the immutable dependency pin. Historical source paths above describe the original pilot; the plugin owns the cross-repository companion integration test and installed-source parity check. No duplicate local implementation.
