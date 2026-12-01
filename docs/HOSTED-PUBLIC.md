# Hosted public catalog staging

Initial authenticated Atlas search/inspect and all four Nexus operations were
verified through actual ChatGPT calls after Render deployment
`dep-dc73n7c9v7es73a9k8p0` at `e7e206bb1e53205a2e2604d3f220c009fd5828e8`.
The stale Atlas archive digest was rejected. The existing free service now
operates without the development tunnel; browser access remains disconnected.
The semantic tool candidate adds authored compatibility, reverse offer lookup
and bounded relationship discovery, with separate real hosted HTTP parity tests.
Do not treat this candidate as live before qualification, deployment and tool
metadata refresh.
The existing Render service and verified OAuth resource remain the deployment target. This candidate adds an explicitly enabled, read-only public catalog mode. It is not a new gateway, user authorization model, or private browser transport.

Build command: `npm ci --ignore-scripts && npm run audit && npm run prepare:hosted-public`
Start command: `npm run start:hosted`

The build script checks out fixed reviewed Atlas source files sparsely and the pinned Nexus source, builds the canonical Nexus catalog, downloads the official Atlas catalog once, and rejects bytes that do not match the independently verified publication digest in `hosted-public-lock.json`. It constructs both adapters before publishing the build-local bundle. No runtime network fetches of catalogs, model-supplied URLs or paths, or upstream source execution from request input. The lock is deployment configuration committed and reviewed with source. If upstream catalog bytes change, update the digest from the successful authoritative publication workflow and requalify; never accept an unverified replacement. Nexus uses the already qualified source revision until a separate reviewed refresh.

Only after exact source qualification, review and deployment preparation, explicitly set `SMI_HOSTED_PUBLIC_CATALOGS=enabled` on the existing authenticated staging service; retain `SMI_HOSTED_AUTH=enabled`, existing issuer, resource, subject allowlist and introspection configuration. Default is diagnostic-only; invalid modes or missing bundle refuse startup. No new credentials, service or paid instance. Retain per-request signature, identity and consent checks. This does not qualify public multi-user access, cross-client account mapping or a device grant.

Test the existing hosted MCP resource from ChatGPT after refresh, confirming actual Atlas and Nexus calls; test anonymous denial and existing security regression suite. If unavailable, disable the public mode and use the prior diagnostic-only configuration. Free service cold starts remain an operational constraint. The private development tunnel can be shut down once hosted calls are verified; local access remains a separate optional future capability.
