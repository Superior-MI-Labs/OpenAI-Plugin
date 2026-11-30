# Private ChatGPT qualification — public-data pilot

Status: the diagnostic-only private ChatGPT invocation was verified on 2026-11-30 using Secure MCP Tunnel client 0.0.21. All four public Nexus operations and the unavailable-resource denial were subsequently verified through ChatGPT on 2026-11-30. Browser access remains unverified. No public plugin approval. The existing MCP server has no OAuth or private data capabilities. Do not use this configuration for private files, browser operations or shared production users. Use a dedicated tunnel and authorized test context.

## 1. Prepare the local MCP server (Linux)
Requires Git, Bash, Node 22+, npm. Optional Nexus also requires Python 3.

```sh
git clone https://github.com/Superior-MI-Labs/OpenAI-Plugin.git
cd OpenAI-Plugin
npm ci --ignore-scripts
npm run audit
npm test
```
For the first test leave SMI_NEXUS_ROOT unset; the server exposes only smi_diagnostic. To enable the reviewed public Nexus catalog later:
```sh
git clone https://github.com/Superior-MI-Labs/Backyard-Theorists.git ../smi-nexus-pilot
git -C ../smi-nexus-pilot checkout --detach 7db2c394be1eb952bab56445925f4cb464d64415
python3 ../smi-nexus-pilot/pipeline/build.py
export SMI_NEXUS_ROOT="$(realpath ../smi-nexus-pilot)"
node --test tests/nexus-upstream.integration.mjs
```
The launcher runs a local stdio process, with no network listener. It deliberately strips inherited API keys and Node options. Only configure trusted local code and an approved public catalog.

## 2. Establish the official tunnel
Read [OpenAI Secure MCP Tunnel](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels), [tunnel-client](https://github.com/openai/tunnel-client), and [Connect and test](https://developers.openai.com/plugins/deploy/connect-chatgpt). Download the official client from [Platform tunnel settings](https://platform.openai.com/settings/organization/tunnels) or its official release page. Verify the release and your installation. Do not use an arbitrary third-party tunnel.

Create a dedicated tunnel associated with the intended ChatGPT workspace and Platform organization. The operator requires Tunnels Read + Use; creation requires Read + Manage. Access depends on account and workspace policy. Use the restricted runtime key; enter it locally, never in chat, shell history, source, screenshots or the site.

From the OpenAI-Plugin checkout (a path without spaces is simplest; follow tunnel-client help for other paths):
```sh
tunnel-client help quickstart
read -r -p 'Tunnel ID: ' SMI_TUNNEL_ID
read -r -s -p 'Tunnel runtime API key: ' CONTROL_PLANE_API_KEY
printf '\n'
export CONTROL_PLANE_API_KEY
tunnel-client init --sample sample_mcp_stdio_local --profile smi-private --tunnel-id "$SMI_TUNNEL_ID" --mcp-command "bash $(pwd -P)/scripts/start-private.sh"
tunnel-client doctor --profile smi-private --explain
tunnel-client run --profile smi-private
```
Keep the running process open during testing. The official client may have different options in future versions; check help first. Stop the client after tests; unset CONTROL_PLANE_API_KEY and SMI_TUNNEL_ID. Revoke the test key and tunnel if no longer needed. No credentials in configuration files.

## 3. Connect in ChatGPT
Open Plugins → + → Add custom MCP server. Choose Tunnel, select the dedicated tunnel, configure authentication according to workspace policy, and review the risk notice. For the diagnostic/public-data-only test there is no separate application OAuth, so use No authentication only if the workspace permits and the tunnel is exclusively scoped to this test. Never use that setting for local or private data. If account policy requires OAuth, stop; that feature is not implemented. Create as a plugin, review tools, install privately, and open a supported ChatGPT conversation (OpenAI's quickstart uses Work). Select it with @. If adding a custom MCP server or selecting Tunnel is not available, record the blocker rather than bypassing account policy.

Start with "Use Superior MI to report its diagnostic status." Require an actual smi_diagnostic call and browserBridge=not-connected. If Nexus is enabled, refresh tool metadata, start a new conversation and use the evaluation cases in tests/chatgpt-evaluation.json. Record observed tools/results and confirmation behavior; never infer success from assistant prose alone. Do not paste private information. The JSON file is a manual test inventory, not evidence that ChatGPT has passed.

## 4. Stop criteria
A successful GitHub test, a healthy tunnel and a plugin visible in the directory are distinct from a successful ChatGPT invocation. Record the server commit, SDK/client version, date, exact observed tool and outcome (no secrets or payloads). The browser remains disconnected. If the tool is missing, verify workspace association, permissions, server readiness and refresh. Do not publish; Secure MCP Tunnel is for private connectivity and does not satisfy public submission requirements.

## 5. Updating the running private pilot
Stop the tunnel (Ctrl+C) before updating the checkout or changing tools. Fast-forward the plugin repository, install reviewed dependencies, run the audit and tests, then restart the existing tunnel profile using its restricted runtime key. Do not use npm audit fix --force. To enable the reviewed public Nexus catalog, build the dedicated checkout at the pinned revision in section 1. Initialize a separate profile on the same dedicated tunnel, e.g. smi-public-nexus, with an explicit MCP command `env SMI_NEXUS_ROOT=/absolute/path/to/smi-nexus-pilot bash /absolute/path/to/OpenAI-Plugin/scripts/start-private.sh`. Use the real paths; use paths without spaces for this command. Run the new profile instead of the old one (never both simultaneously for the same tunnel). Refresh tool metadata in ChatGPT and verify the actual returned diagnostic reports nexusPublicCatalog=true and browserBridge=not-connected. Confirm all four reviewed Nexus operations are discovered before the first public research call. The original profile remains available for diagnostic-only testing. Do not attach private data.

The repository now tracks `package-lock.json`. On existing installations made before the lockfile was committed, move the untracked local lockfile to a backup location before pulling, then use `npm ci --ignore-scripts`. Do not overwrite locally edited tracked files. A clean runtime audit and passing regression tests are required before restarting the tunnel.

## Observed live qualification (2026-11-30)
Direct MCP calls from ChatGPT to the user's private tunnel returned diagnostic status ok, transport stdio, nexusPublicCatalog true and browserBridge not-connected. The four public Nexus operations succeeded: search URRT, inspect a returned archive, enumerate its public relationships, and compare two returned node IDs. The unavailable-resource lookup was rejected. This records actual invocations, not a separate evaluation of autonomous tool selection, security of private browser access, or public publication approval. No user identifiers, tunnel credentials or payload logs are retained here. The operator reported completing the patched update; CI qualified the audited revision. The running process version is not independently attested by the diagnostic.
