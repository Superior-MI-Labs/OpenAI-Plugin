import test from "node:test";
import assert from "node:assert/strict";
import {connect,successful,denied} from "./helpers/mcp-client.mjs";
test("MCP initialize, list and call diagnostic over real stdio",{timeout:15000},async t=>{
 const c=await connect(t);
 const list=await c.list();
 assert.deepEqual(list.map(x=>x.name),["smi_diagnostic"]);
 assert.equal(list[0].annotations.readOnlyHint,true);
 const result=successful(await c.invoke("smi_diagnostic"));
 assert.equal(result.browserBridge,"not-connected");
 assert.equal(result.nexusPublicCatalog,false);
 denied(await c.invoke("invoke"));
 denied(await c.invoke("smi_diagnostic",{extra:"not allowed"}));
});
test("private launcher removes inherited Node options and works without upstream",{timeout:15000},async t=>{
 // An invalid inherited NODE_OPTIONS would prevent startup without environment isolation.
 const c=await connect(t,{launcher:true,envOverrides:{NODE_OPTIONS:"--not-a-real-node-option",CONTROL_PLANE_API_KEY:"synthetic-secret-not-for-mcp"}});
 assert.equal(successful(await c.invoke("smi_diagnostic")).nexusPublicCatalog,false);
});
