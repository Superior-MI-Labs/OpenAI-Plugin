import test from "node:test";
import assert from "node:assert/strict";
import {createCatalog,NEXUS_NAMES} from "../src/catalog.mjs";
const fixture=()=>({tools:()=>NEXUS_NAMES.map(name=>({function:{name,description:"Fixture",parameters:{type:"object",properties:{query:{type:"string",minLength:1,maxLength:10}},required:["query"],additionalProperties:false}}})),execute:(name,args)=>({name,args})});
test("diagnostic is honest without a bridge",async()=>{
 const c=createCatalog();assert.deepEqual(c.list().map(t=>t.name),["smi_diagnostic"]);assert.deepEqual(await c.call("smi_diagnostic",{}),{status:"ok",transport:"stdio",browserBridge:"not-connected",nexusPublicCatalog:false});
});
test("unconfigured tools and arbitrary executor denied",async()=>{
 const c=createCatalog();for(const name of ["nexus_search","invoke","constructor","__proto__"])await assert.rejects(c.call(name,{}));
});
test("only reviewed upstream names exposed; arguments bounded",async()=>{
 const c=createCatalog(fixture());assert.equal(c.list().length,5);
 assert.deepEqual(await c.call("nexus_search",{query:"test"}),{name:"nexus_search",args:{query:"test"}});
 for(const args of [{},{query:" "},{query:"12345678901"},{query:"a",extra:1},{query:1},null])await assert.rejects(c.call("nexus_search",args));
 await assert.rejects(c.call("nexus_write",{}));
});
test("new upstream capabilities fail closed",()=>{
 const f=fixture();const old=f.tools;f.tools=()=>[...old(),{function:{name:"nexus_write"}}];assert.throws(()=>createCatalog(f));
});
test("catalog descriptions cannot mutate validation",async()=>{
 const c=createCatalog(fixture());c.list()[1].properties.query.maxLength=999;await assert.rejects(c.call("nexus_search",{query:"12345678901"}));
});
test("oversized output rejected",async()=>{
 const f=fixture();f.execute=()=>({text:"x".repeat(256001)});await assert.rejects(createCatalog(f).call("nexus_search",{query:"a"}));
});
