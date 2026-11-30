import {serveStdio} from "@modelcontextprotocol/server/stdio";
import {createCatalog} from "./catalog.mjs";
import {loadNexus} from "./nexus.mjs";
import {createServer} from "./mcp-server.mjs";
const catalog=createCatalog(await loadNexus(process.env.SMI_NEXUS_ROOT));
serveStdio(()=>createServer(catalog),{onerror:()=>console.error("Superior MI MCP transport error")});
