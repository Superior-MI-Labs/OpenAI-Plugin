import test from "node:test";
import assert from "node:assert/strict";
import {createCatalog,NEXUS_NAMES} from "../src/catalog.mjs";
const fields={nexus_search:{query:120},nexus_inspect:{id:700},nexus_connections:{id:700},nexus_compare:{left:700,right:700}};
const fixture=()=>({tools:()=>NEXUS_NAMES.map(name=>({function:{name,description:"Fixture",parameters:{type:"object",properties:Object.fromEntries(Object.entries(fields[name]).map(([k,maxLength])=>[k,{type:"string",minLength:1,maxLength}])),required:Object.keys(fields[name]),additionalProperties:false}}})),execute:(name,args)=>({name,args})});
test("diagnostic is honest without a bridge",async()=>{
 const c=createCatalog();assert.deepEqual(c.list().map(t=>t.name),["smi_diagnostic"]);assert.deepEqual(await c.call("smi_diagnostic",{}),{status:"ok",transport:"stdio",browserBridge:"not-connected",nexusPublicCatalog:false});
});
test("unconfigured tools and arbitrary executor denied",async()=>{
 const c=createCatalog();for(const name of ["nexus_search","invoke","constructor","__proto__"])await assert.rejects(c.call(name,{}));
});
test("only reviewed upstream names exposed; arguments bounded",async()=>{
 const c=createCatalog(fixture());assert.equal(c.list().length,5);
 assert.deepEqual(await c.call("nexus_search",{query:"test"}),{name:"nexus_search",args:{query:"test"}});
 for(const args of [{},{query:" "},{query:"x".repeat(121)},{query:"a",extra:1},{query:1},null])await assert.rejects(c.call("nexus_search",args));
 await assert.rejects(c.call("nexus_write",{}));
});
test("new upstream capabilities fail closed",()=>{
 const f=fixture();const old=f.tools;f.tools=()=>[...old(),{function:{name:"nexus_write"}}];assert.throws(()=>createCatalog(f));
});
test("catalog descriptions cannot mutate validation",async()=>{
 const c=createCatalog(fixture());c.list()[1].properties.query.maxLength=999;await assert.rejects(c.call("nexus_search",{query:"x".repeat(121)}));
});
test("oversized output rejected",async()=>{
 const f=fixture();f.execute=()=>({text:"x".repeat(256001)});await assert.rejects(createCatalog(f).call("nexus_search",{query:"a"}));
});

test("changed schema under an existing name requires review",()=>{
 const f=fixture(),old=f.tools;f.tools=()=>{const t=old();t[0].function.parameters.properties.query.maxLength=121;return t;};assert.throws(()=>createCatalog(f),/schema drift/);
});
