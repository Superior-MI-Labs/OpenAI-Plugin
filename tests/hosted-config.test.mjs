import test from "node:test";
import assert from "node:assert/strict";
import {createHostedConfig} from "../src/hosted-config.mjs";
import {createHostedHttp} from "../src/loopback-http.mjs";
const env={RENDER_EXTERNAL_URL:"https://gateway-example.onrender.com",PORT:"10000"};
test("default hosted bootstrap exposes health only, rejects MCP and discovery",async t=>{
 const config=createHostedConfig(env);
 assert.equal(config.resource,env.RENDER_EXTERNAL_URL+"/mcp");
 assert.equal(config.port,10000);assert.equal(config.mode,"bootstrap");
 const host=createHostedHttp(config);const address=await host.listen(0);t.after(()=>host.close());
 assert.equal(address.address,"0.0.0.0");
 const url="http://127.0.0.1:"+address.port;
 assert.equal((await fetch(url+"/healthz")).status,200);
 for(const path of ["/mcp","/.well-known/oauth-protected-resource","/.well-known/oauth-protected-resource/mcp"]){
  const r=await fetch(url+path);assert.equal(r.status,503);
 }
 assert.equal((await fetch(url+"/admin")).status,404);
});
test("hosted configuration rejects malformed origin, port, and resource substitutions",()=>{
 for(const patch of [{RENDER_EXTERNAL_URL:"http://gateway-example.onrender.com"},{RENDER_EXTERNAL_URL:"https://gateway-example.onrender.com/path"},{RENDER_EXTERNAL_URL:"https://onrender.com.evil.test"},{PORT:"0"},{PORT:"abc"},{SMI_MCP_RESOURCE:"https://evil.test/mcp"},{SMI_HOSTED_AUTH:"true"}])assert.throws(()=>createHostedConfig({...env,...patch}));
});
test("auth mode refuses incomplete configuration instead of fallback",()=>{
 assert.throws(()=>createHostedConfig({...env,SMI_HOSTED_AUTH:"enabled"}));
});
test("configured staging advertises canonical OAuth resource, unauthenticated MCP denied",async()=>{
 const config=createHostedConfig({...env,SMI_HOSTED_AUTH:"enabled",SMI_WORKOS_ISSUER:"https://identity.example.test",SMI_WORKOS_CLIENT_ID:"client_fixture",SMI_WORKOS_CLIENT_SECRET:"fixture-secret",SMI_WORKOS_SUBJECT:"user_fixture",SMI_NEXUS_ROOT:"/must-not-be-loaded"});
 assert.equal(config.mode,"diagnostic-only");
 const r=await config.handle(new Request(env.RENDER_EXTERNAL_URL+"/.well-known/oauth-protected-resource/mcp"));
 assert.deepEqual(await r.json(),{resource:config.resource,authorization_servers:["https://identity.example.test"],scopes_supported:["openid"],bearer_methods_supported:["header"]});
 assert.equal((await config.handle(new Request(config.resource))).status,401);
});

test("hosted public catalogs require explicit enabled authenticated configuration",()=>{
 const auth={...env,SMI_HOSTED_AUTH:"enabled",SMI_WORKOS_ISSUER:"https://identity.example.test",SMI_WORKOS_CLIENT_ID:"client_fixture",SMI_WORKOS_CLIENT_SECRET:"fixture-secret",SMI_WORKOS_SUBJECT:"user_fixture"};
 for(const patch of [{SMI_HOSTED_PUBLIC_CATALOGS:"enabled"},{SMI_HOSTED_PUBLIC_CATALOGS:"true"}])assert.throws(()=>createHostedConfig({...auth,...patch}));
 assert.throws(()=>createHostedConfig({...env,SMI_HOSTED_PUBLIC_CATALOGS:"enabled"}));
 assert.throws(()=>createHostedConfig(auth,{publicCatalogs:{atlas:{},nexus:{}}}));
});
