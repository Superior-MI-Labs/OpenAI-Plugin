# Bridge transport coordination proposal

Observed v0.3.4 sources: [SDK](https://github.com/Superior-MI-Labs/Browser-Extension/blob/main/docs/SDK.md), [client](https://github.com/Superior-MI-Labs/Browser-Extension/blob/main/website/sdk/client.js), [architecture](https://github.com/Superior-MI-Labs/Browser-Extension/blob/main/docs/ARCHITECTURE.md).

The bundled BridgeClient opens Chromium runtime port smi.bridge.v1. It accepts a registered extension ID, emits registry events, and sends call(target, capability, input), returning a request ID. It supports cancel and disconnect. Chromium sender identity, fresh grants and explicit links are enforced by the extension. Lab pages are isolated; GitHub Pages shared origin is not a private identity. SDK only supports bundled safe contracts, bounded text and selected provider operations. A Node MCP server cannot call chrome.runtime.connect directly.

## Proposed adapter boundary (not a deployed wire protocol)
Use an approved local adapter with the existing SDK. Pair it to the gateway through an independently authenticated outbound channel. The extension agent selected the registered request-only companion approach in issue #2. The proposed gateway-side session contract is documented in [GATEWAY-PILOT.md](GATEWAY-PILOT.md); no networking or live browser connection yet. Do not modify the existing v1 wire protocol in this repository.

The gateway correlates one scoped authenticated caller request with the SDK-generated request ID; maps the reviewed tool to a fixed target capability; accepts only a matching live result/error; cancels using the original ID. Discovery is projected from the live registry and intersected with reviewed MCP tools. Never invent or persist grants. No replay on reconnect. Disconnect, unlink or worker restart invalidates pending requests; drop late results. Gateway may fail closed but may never grant local access.

Proposed transport fields to coordinate: protocol version, request ID, authenticated installation binding, live connection generation, target ID, capability ID, input, deadline; result/error, cancellation and bounded status. Derive actor from verified transport identity rather than payload. No arbitrary tool execution endpoint exposed to ChatGPT. Do not assume these fields exist in Bridge v1.

First cross-repo acceptance: approved adapter linked to test peer with echo capability; send harmless bounded text, observe exact correlated output, deny unlinked caller, revoke link while pending, drop late reply, deny replays and cross-installation access, verify worker shutdown fails closed. Record actual browser build and SDK revision. Extension repo untouched pending coordination.
