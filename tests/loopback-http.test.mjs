import test from "node:test";
import assert from "node:assert/strict";
import {createLoopbackHttp} from "../src/loopback-http.mjs";
import {createProtectedHttp} from "../src/protected-http.mjs";
const resource="https://gateway.example.test/mcp",issuer="https://identity.example.test";
async function setup(t,handle){
 const host=createLoopbackHttp({resource,handle});const addr=await host.listen(0);
 assert.equal(addr.address,"127.0.0.1");t.after(()=>host.close());
 return "http://127.0.0.1:"+addr.port;
}
test("actual loopback HTTP metadata and unauthenticated challenge keep canonical resource",async t=>{
 const handle=createProtectedHttp({resource,issuer,scope:"openid",verify:async()=>{throw Error("denied")}});
 const url=await setup(t,handle);
 for(const path of ["/.well-known/oauth-protected-resource","/.well-known/oauth-protected-resource/mcp"]){
  const r=await fetch(url+path,{headers:{"x-forwarded-host":"evil.example.test"}});
  assert.equal(r.status,200);assert.equal((await r.json()).resource,resource);
 }
 const r=await fetch(url+"/mcp",{method:"POST",body:"{}",headers:{"content-type":"application/json"}});
 assert.equal(r.status,401);assert.match(r.headers.get("www-authenticate"),/https:\/\/gateway.example.test\//);
});
test("local adapter rejects unreviewed routes, compressed and oversized bodies",async t=>{
 let calls=0;const url=await setup(t,async()=>{calls++;return Response.json({ok:true})});
 for(const path of ["/admin","/mcp?target=other","//evil.example.test/mcp"])assert.equal((await fetch(url+path)).status,404);
 assert.equal((await fetch(url+"/mcp",{method:"POST",headers:{"content-encoding":"gzip"},body:"abc"})).status,415);
 assert.equal((await fetch(url+"/mcp",{method:"POST",body:"x".repeat(65537)})).status,413);
 assert.equal(calls,0);
});
test("only reviewed headers reach canonical handler; body is preserved",async t=>{
 const url=await setup(t,async req=>Response.json({url:req.url,auth:req.headers.get("authorization"),host:req.headers.get("host"),forwarded:req.headers.get("x-forwarded-host"),body:await req.json()}));
 const r=await fetch(url+"/mcp",{method:"POST",headers:{authorization:"Bearer test","content-type":"application/json","x-forwarded-host":"evil.example.test"},body:JSON.stringify({id:1})});
 assert.deepEqual(await r.json(),{url:resource,auth:"Bearer test",host:null,forwarded:null,body:{id:1}});
});
