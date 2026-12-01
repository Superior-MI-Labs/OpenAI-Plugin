import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
import {loadAtlas} from "../src/atlas.mjs";
import {createCatalog,ATLAS_NAMES} from "../src/catalog.mjs";
import {connect,successful,denied} from "./helpers/mcp-client.mjs";
test("Pinned real Atlas source and catalog over actual private MCP stdio", {timeout:30000}, async t=>{
 const root=process.env.SMI_ATLAS_ROOT,catalogPath=process.env.SMI_ATLAS_CATALOG;
 assert.ok(root&&catalogPath,"Configure pinned Atlas checkout and locally generated catalog");
 const bytes=readFileSync(catalogPath);
 // CI trusts its own build at the pinned source. A deployed operator uses
 // the independently verified Pages retention digest instead.
 const expectedCatalogSha256=createHash("sha256").update(bytes).digest("hex");
 const config={root,catalogPath,expectedCatalogSha256};
 const {default:{createPublicCatalog}}=await import(pathToFileURL(join(root,"tools/public-catalog.cjs")).href);
 const canonical=createPublicCatalog(bytes,{expectedCatalogSha256});
 const {default:{createFixture}}=await import(pathToFileURL(join(root,"tools/public-catalog-fixture.cjs")).href);
 const evidence=createFixture(bytes,expectedCatalogSha256);
 const loaded=await loadAtlas(config);
 assert.equal(await loadAtlas({}),null);
 await assert.rejects(loadAtlas({root}));
 await assert.rejects(loadAtlas({...config,expectedCatalogSha256:"0".repeat(64)}),/SHA-256 mismatch/);
 assert.throws(()=>createCatalog(null,{transport:"streamable-http",atlas:loaded}),/private stdio/);
 const c=await connect(t,{atlas:config,launcher:true,envOverrides:{NODE_OPTIONS:"--not-a-real-node-option"}});
 assert.deepEqual((await c.list()).map(x=>x.name),["smi_diagnostic",...ATLAS_NAMES]);
 assert.equal(successful(await c.invoke("smi_diagnostic")).atlasPublicCatalog,true);
 for(const item of evidence.cases.filter(x=>x.operation==="search")){
  const result=successful(await c.invoke("atlas_search",{query:item.input.query}));
  assert.deepEqual(result,canonical.search({query:item.input.query,limit:12}));
  assert.equal(result.items[0].ref.id,item.output.items[0].ref.id);
  const ref=result.items[0].ref;
  assert.deepEqual(successful(await c.invoke("atlas_inspect",ref)),canonical.inspect(ref));
  denied(await c.invoke("atlas_inspect",{...ref,archive_sha256:"0".repeat(64)}));
 }
 // Verify every canonical authored semantic fixture through the reviewed MCP projections.
 const forward=evidence.cases.find(x=>x.name==="mana-compatibility");
 const reverse=evidence.cases.find(x=>x.name==="meter-fill-targets");
 const graph=evidence.cases.find(x=>x.name==="fern-relationships");
 assert.deepEqual(successful(await c.invoke("atlas_compatibility",forward.input.ref)),forward.output);
 const {id,archive_sha256,offer_id}=reverse.input.ref;
 const target={id,archive_sha256,offer_id,target_kind:reverse.input.target_kind};
 assert.deepEqual(successful(await c.invoke("atlas_compatible_targets",target)),reverse.output);
 assert.deepEqual(successful(await c.invoke("atlas_relationships",graph.input.ref)),graph.output);
 for(const [name,args] of [
  ["atlas_compatibility",{...forward.input.ref,archive_sha256:"0".repeat(64)}],
  ["atlas_compatibility",{...forward.input.ref,context:"unreviewed"}],
  ["atlas_compatible_targets",{...target,offer_id:"invalid-offer"}],
  ["atlas_compatible_targets",{...target,target_kind:"private"}],
  ["atlas_relationships",{...graph.input.ref,depth:3}],
  ["atlas_relationships",{...graph.input.ref,archive_sha256:"0".repeat(64)}]
 ])denied(await c.invoke(name,args));
 denied(await c.invoke("atlas_search",{query:"fern",url:"https://example.invalid"}));
 denied(await c.invoke("atlas_search",{query:"x".repeat(257)}));
 denied(await c.invoke("atlas_search",{query:" "}));
 denied(await c.invoke("atlas_inspect",{kind:"asset",id:"private:unknown",archive_sha256:"0".repeat(64)}));
 denied(await c.invoke("atlas_relationships",{}));
 denied(await c.invoke("invoke",{name:"shell",input:"test"}));
});
