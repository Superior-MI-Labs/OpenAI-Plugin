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
