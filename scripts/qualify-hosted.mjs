// Credential-free smoke qualification of the existing hosted staging endpoint.
// No live tokens, user data, redirects, writes or browser capabilities.
import assert from "node:assert/strict";
const origin="https://openai-plugin.onrender.com";
const resource=origin+"/mcp";
const metadata=origin+"/.well-known/oauth-protected-resource/mcp";
const fakeJwt=[{alg:"RS256",kid:"nonexistent-smoke-key"},{iss:"https://invalid.example",aud:resource,sub:"smoke-invalid",exp:1}].map(x=>Buffer.from(JSON.stringify(x)).toString("base64url")).join(".")+".AAAA";
async function request(path,options={},timeout=15000){
 const result=await fetch(origin+path,{...options,redirect:"error",signal:AbortSignal.timeout(timeout)});
 return result;
}
async function expect(path,status,options={},timeout){
 const response=await request(path,options,timeout);
 assert.equal(response.status,status,path+" status");
 return response;
}
async function json(response){
 assert.match(response.headers.get("content-type")??"",/application\/json/i);
 return response.json();
}
async function challenge(options,invalid=false){
 const response=await expect("/mcp",401,options);
 assert.equal(response.headers.get("www-authenticate"),'Bearer resource_metadata="'+metadata+'"'+(invalid?', error="invalid_token"':""));
 assert.equal((await json(response)).error,invalid?"invalid_token":"authentication_required");
}
const post={method:"POST",headers:{"content-type":"application/json","accept":"application/json, text/event-stream"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/list"})};
try{
 assert.equal((await json(await expect("/healthz",200,{},90000))).status,"ok");
 console.log("PASS hosted health");
 for(const path of ["/.well-known/oauth-protected-resource/mcp","/.well-known/oauth-protected-resource"]){
  const response=await expect(path,200);
  const m=await json(response);
  assert.equal(m.resource,resource);
  assert.deepEqual(m.scopes_supported,["openid"]);
  assert.deepEqual(m.bearer_methods_supported,["header"]);
  assert.equal(m.authorization_servers.length,1);
  const issuer=new URL(m.authorization_servers[0]);
  assert.equal(issuer.protocol,"https:");
  assert.equal(issuer.origin,m.authorization_servers[0]);
 }
 console.log("PASS canonical resource metadata");
 await challenge({});
 await challenge(post);
 console.log("PASS anonymous GET and tool discovery denied");
 await challenge({...post,headers:{...post.headers,authorization:"Bearer invalid"}},true);
 await challenge({...post,headers:{...post.headers,authorization:"Bearer "+fakeJwt}},true);
 console.log("PASS malformed and invalid JWT denied");
 assert.equal((await json(await expect("/mcp",403,{...post,headers:{...post.headers,origin:"https://invalid.example"}}))).error,"origin_denied");
 assert.equal((await json(await expect("/admin",404))).error,"not_found");
 console.log("PASS foreign origin and unknown route denied");
 console.log("Hosted unauthenticated boundary passed; live consent revocation and authenticated cross-account checks remain separate.");
}catch(error){
 console.error("Hosted smoke failed: "+error.message);
 process.exitCode=1;
}
