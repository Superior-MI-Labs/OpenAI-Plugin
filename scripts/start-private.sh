#!/usr/bin/env bash
# Launch only the reviewed local public-data MCP pilot. Do not start a listener.
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)"
node="$(command -v node)"
if [[ -z "$node" || ! -x "$node" ]]; then
  printf '%s\n' 'Node.js 22+ is required.' >&2
  exit 1
fi
# Never pass tunnel API keys, OAuth tokens, NODE_OPTIONS or unrelated
# application credentials to the MCP subprocess or upstream module imports.
exec env -i PATH="$PATH" SMI_NEXUS_ROOT="${SMI_NEXUS_ROOT:-}" SMI_ATLAS_ROOT="${SMI_ATLAS_ROOT:-}" SMI_ATLAS_CATALOG="${SMI_ATLAS_CATALOG:-}" SMI_ATLAS_CATALOG_SHA256="${SMI_ATLAS_CATALOG_SHA256:-}" "$node" "$root/src/server.mjs"
