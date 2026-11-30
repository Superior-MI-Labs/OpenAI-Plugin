import test from "node:test";
import assert from "node:assert/strict";
import {loadNexus} from "../src/nexus.mjs";
import {createCatalog,NEXUS_NAMES} from "../src/catalog.mjs";
test("real Nexus public catalog: search, inspect, connections, compare, deny missing/private resource",async()=>{
 assert.ok(process.env.SMI_NEXUS_ROOT,"Configure reviewed Nexus root");
 const c=createCatalog(await loadNexus(process.env.SMI_NEXUS_ROOT));
 assert.deepEqual(c.list().map(t=>t.name),["smi_diagnostic",...NEXUS_NAMES]);
 const hits=await c.call("nexus_search",{query:"URRT"});
 assert.ok(hits.items.length>0);
 const id=hits.items[0].id;
 const inspected=await c.call("nexus_inspect",{id});
 assert.equal(inspected.node.id,id);
 assert.ok(Array.isArray((await c.call("nexus_connections",{id})).items));
 assert.equal((await c.call("nexus_compare",{left:id,right:id})).left.id,id);
 await assert.rejects(c.call("nexus_inspect",{id:"local:unavailable"}));
 await assert.rejects(c.call("nexus_discover",{query:"test"}));
});

import {connect,successful,denied} from "./helpers/mcp-client.mjs";
test("real Nexus tools over private-launcher MCP stdio",{timeout:15000},async t=>{
 const c=await connect(t,{nexusRoot:process.env.SMI_NEXUS_ROOT,launcher:true});
 const list=await c.list();
 assert.deepEqual(list.map(x=>x.name),["smi_diagnostic",...NEXUS_NAMES]);
 for(const tool of list)assert.equal(tool.annotations.readOnlyHint,true);
 assert.equal(successful(await c.invoke("smi_diagnostic")).nexusPublicCatalog,true);
 const hits=successful(await c.invoke("nexus_search",{query:"URRT"}));
 assert.ok(hits.items.length>0);
 const id=hits.items[0].id;
 assert.equal(successful(await c.invoke("nexus_inspect",{id})).node.id,id);
 assert.ok(Array.isArray(successful(await c.invoke("nexus_connections",{id})).items));
 assert.equal(successful(await c.invoke("nexus_compare",{left:id,right:id})).left.id,id);
 denied(await c.invoke("nexus_search",{query:"x".repeat(121)}));
 denied(await c.invoke("nexus_search",{query:"test",extra:true}));
 denied(await c.invoke("nexus_inspect",{id:"local:unavailable"}));
 denied(await c.invoke("nexus_discover",{query:"test"}));
 denied(await c.invoke("invoke",{name:"shell",input:"test"}));
});
