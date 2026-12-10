# Hosted public catalog staging

Initial authenticated Atlas search/inspect and all four Nexus operations were
verified through actual ChatGPT calls after Render deployment
`dep-dc73n7c9v7es73a9k8p0` at `e7e206bb1e53205a2e2604d3f220c009fd5828e8`.
The stale Atlas archive digest was rejected. The existing free service now
operates without the development tunnel; browser access remains disconnected.
PR #18 at `b8cc763f96b9e652295023ccdca808e6a0467ebd` was deployed as
`dep-dc73stivcj2c73coq890`. After tool metadata refresh, actual hosted
compatibility, reverse offer lookup and bounded relationship calls passed:
Royal Forge mana fill, ten compatible resource fills and seasonal fern
relationships (including all four variants). Invalid archive references and
invalid offer were rejected. See the [live qualification record](https://github.com/Superior-MI-Labs/.github/issues/2#issuecomment-7299940181).
Ten reviewed tools are callable; catalog digest is
`a85c74b3a22a4c435c9362e184c3bf8b71524a05b87d7bda639af158a205cb07`.
This evidence is for the deployed revision, not later changes.
The existing Render service and verified OAuth resource remain the deployment target. This staging mode provides an explicitly enabled, read-only public catalog mode. It is not a new gateway, user authorization model, or private browser transport.

Build command: `npm ci --ignore-scripts && npm run audit && npm run prepare:hosted-public`
Start command: `npm run start:hosted`

The build script checks out fixed reviewed Atlas source files sparsely and the pinned Nexus source, builds the canonical Nexus catalog, downloads the official Atlas catalog once, and rejects bytes that do not match the independently verified publication digest in `hosted-public-lock.json`. It constructs both adapters before publishing the build-local bundle. No runtime network fetches of catalogs, model-supplied URLs or paths, or upstream source execution from request input. The lock is deployment configuration committed and reviewed with source. If upstream catalog bytes change, update the digest from the successful authoritative publication workflow and requalify; never accept an unverified replacement. Nexus uses the already qualified source revision until a separate reviewed refresh.

Only after exact source qualification, review and deployment preparation, explicitly set `SMI_HOSTED_PUBLIC_CATALOGS=enabled` on the existing authenticated staging service; retain `SMI_HOSTED_AUTH=enabled`, existing issuer, resource, subject allowlist and introspection configuration. Default is diagnostic-only; invalid modes or missing bundle refuse startup. No new credentials, service or paid instance. Retain per-request signature, identity and consent checks. This does not qualify public multi-user access, cross-client account mapping or a device grant.

Test the existing hosted MCP resource from ChatGPT after refresh, confirming actual Atlas and Nexus calls; test anonymous denial and existing security regression suite. If unavailable, disable the public mode and use the prior diagnostic-only configuration. Free service cold starts remain an operational constraint. The private development tunnel can be shut down once hosted calls are verified; local access remains a separate optional future capability.

## Temporary P3a qualification

On the exact existing staging origin only, the optional server configuration `SMI_IDENTITY_QUALIFICATION_RUN` and `SMI_IDENTITY_QUALIFICATION_EXPIRES_AT` enables finite match receipts after verified MCP or companion authentication. Expected identity is the existing configured single-subject allowlist, not request input. No new route, tool, grant or response field. Follow the [Platform runbook](https://github.com/Superior-MI-Labs/Superior-MI-Platform/blob/main/docs/P3A-QUALIFICATION.md); keep variables unset outside a coordinated window. Expiry is epoch milliseconds, max 30 minutes. No token, subject or user data in receipt logs. Do not broaden the allowlist or change existing authorization for the test.

### B qualification window (operator opt-in)
The existing single-subject configuration remains canonical. A valid, fresh B run on the exact staging origin can temporarily select the second account via `SMI_IDENTITY_QUALIFICATION_B_SUBJECT`, `SMI_IDENTITY_QUALIFICATION_RUN=p3a-b-<16 hex>` and `SMI_IDENTITY_QUALIFICATION_EXPIRES_AT` (absolute milliseconds, max 30 minutes at startup). The original `SMI_WORKOS_SUBJECT` and normal public-catalog flag are never overwritten. While active, only the second account may authenticate and only existing diagnostics are available. A is temporarily denied, not granted parallel access. No new tools, routes, scopes, pairing or private resources. Missing/invalid/expired alternate config leaves primary intact. At deadline the handler restores A automatically; in-flight responses crossing the boundary are discarded. A clock rollback ends the window within that process; restart still uses the absolute deadline. Coordinate exact live deploy before testing (rolling instances can differ during deployment); this is not a distributed authorization mechanism. After expiry verify A and remove temporary B/run settings; reauthorize ChatGPT with A if its connection was changed. Do not use this for general multi-user access.
