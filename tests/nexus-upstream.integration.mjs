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

import {readFileSync} from "node:fs";
import {join} from "node:path";
import {pathToFileURL} from "node:url";

test("Nexus owner-native resource and relationship parity across direct and MCP consumers",{timeout:30000},async t=>{
 const root=process.env.SMI_NEXUS_ROOT;
 assert.ok(root,"Configure reviewed Nexus root");
 const [{makeGraph},{createCommands}]=await Promise.all([
  import(pathToFileURL(join(root,"site/graph.mjs")).href),
  import(pathToFileURL(join(root,"site/commands.mjs")).href)
 ]);
 const graph=makeGraph(JSON.parse(readFileSync(join(root,"dist/catalog.json"),"utf8")));
 const canonical=createCommands(graph);
 const projected=createCatalog(await loadNexus(root));
 const c=await connect(t,{nexusRoot:root,launcher:true});
 async function parity(name,args){
  const expected=canonical.execute(name,args);
  assert.deepEqual(await projected.call(name,args),expected);
  assert.deepEqual(successful(await c.invoke(name,args)),expected);
  return expected;
 }
 const hits=await parity("nexus_search",{query:"URRT"});
 assert.ok(hits.items.length);
 const version=[...graph.nodes.values()].find(n=>n.type==="version"&&n.record&&n.version===n.id);
 assert.ok(version,"Expected an immutable publication-version reference");
 const claim=[...graph.nodes.values()].find(n=>n.type==="claim"&&n.version===version.id)
  ?? [...graph.nodes.values()].find(n=>n.type==="claim"&&n.version);
 assert.ok(claim,"Expected a version-scoped claim");
 for(const n of [version,claim]){
  const result=await parity("nexus_inspect",{id:n.id});
  assert.equal(result.node.id,n.id);
  assert.equal(result.node.revision,n.version);
  if(n.type==="claim")assert.ok(n.id.startsWith(n.version+"#"));
  const connections=await parity("nexus_connections",{id:n.id});
  assert.ok(connections.items.length>0);
  for(const {edge,node} of connections.items){
   assert.ok([edge.from,edge.to].includes(n.id));
   assert.ok([edge.from,edge.to].includes(node.id));
   assert.ok(["structural","explicit","external","discovered"].includes(edge.origin));
   assert.ok(typeof edge.type==="string"&&edge.type.length);
  }
 }
 const comparison=await parity("nexus_compare",{left:claim.version,right:claim.id});
 assert.equal(comparison.left.id,claim.version);
 assert.equal(comparison.right.id,claim.id);
 assert.ok(comparison.relationships.some(e=>e.from===claim.version&&e.to===claim.id&&e.type==="contains"));
 // A missing version suffix is not an invitation to resolve a different publication.
 for(const [name,args] of [
  ["nexus_inspect",{id:claim.id+"-missing"}],
  ["nexus_connections",{id:claim.id+"-missing"}],
  ["nexus_compare",{left:claim.version,right:claim.id+"-missing"}],
  ["nexus_inspect",{id:"local:unavailable"}]
 ]){
  assert.throws(()=>canonical.execute(name,args));
  await assert.rejects(projected.call(name,args));
  denied(await c.invoke(name,args));
 }
});
