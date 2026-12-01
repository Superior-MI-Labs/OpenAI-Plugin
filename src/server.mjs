import {serveStdio} from "@modelcontextprotocol/server/stdio";
import {createCatalog} from "./catalog.mjs";
import {loadNexus} from "./nexus.mjs";
import {createServer} from "./mcp-server.mjs";
import {loadAtlas} from "./atlas.mjs";
const atlas=await loadAtlas({root:process.env.SMI_ATLAS_ROOT,catalogPath:process.env.SMI_ATLAS_CATALOG,expectedCatalogSha256:process.env.SMI_ATLAS_CATALOG_SHA256});
const catalog=createCatalog(await loadNexus(process.env.SMI_NEXUS_ROOT),{atlas});
serveStdio(()=>createServer(catalog),{onerror:()=>console.error("Superior MI MCP transport error")});
