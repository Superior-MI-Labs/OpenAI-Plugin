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
 const companion=origin+"/companion",companionMetadata=origin+"/.well-known/oauth-protected-resource/companion";
 const response=await request("/.well-known/oauth-protected-resource/companion");
 // The opt-in diagnostic may be intentionally disabled; never conflate a
 // disabled route with successful qualification of its enabled boundary.
 if(response.status===404){
  await expect("/companion",404);
  if(process.env.SMI_REQUIRE_COMPANION_DIAGNOSTIC==="1")throw Error("Required companion diagnostic disabled");
  console.log("SKIP companion diagnostic disabled");
 }else{
  assert.equal(response.status,200);
  const m=await json(response);
  assert.deepEqual(Object.keys(m).sort(),["authorization_servers","bearer_methods_supported","resource","scopes_supported","smi_companion"]);
  assert.equal(m.resource,companion);
  assert.deepEqual(m.scopes_supported,["openid"]);assert.deepEqual(m.bearer_methods_supported,["header"]);
  const mcp=await json(await expect("/.well-known/oauth-protected-resource/mcp",200));
  assert.deepEqual(m.authorization_servers,mcp.authorization_servers);
  const client=m.smi_companion;
  assert.equal(client.version,1);assert.match(client.client_id,/^client_[A-Za-z0-9]{1,128}$/);
  assert.match(client.redirect_uri,/^https:\/\/[a-p]{32}\.chromiumapp\.org\/oauth\/companion$/);
  assert.deepEqual(Object.keys(client).sort(),["client_id","redirect_uri","version"]);
  for(const [options,invalid] of [[{},false],[{headers:{authorization:"Bearer invalid"}},true],[{headers:{authorization:"Bearer "+fakeJwt}},true]]){
   const res=await expect("/companion",401,options);
   assert.equal(res.headers.get("www-authenticate"),'Bearer resource_metadata="'+companionMetadata+'"'+(invalid?', error="invalid_token"':""));
   assert.equal((await json(res)).error,invalid?"invalid_token":"authentication_required");
  }
  await expect("/companion",403,{headers:{origin:"https://invalid.example"}});
  await expect("/companion",405,{method:"POST",body:"{}"});
  await expect("/companion?target=other",404);
  await expect("/companion/status",404);
  const issuer=m.authorization_servers[0];
  console.log("PASS companion diagnostic metadata, anonymous/malformed/wrong audience denial, exact routing and foreign origin rejection");
  console.log("Reviewed public issuer: "+issuer);
 }
 console.log("Hosted unauthenticated boundary passed; live consent revocation and authenticated cross-account checks remain separate.");
}catch(error){
 console.error("Hosted smoke failed: "+error.message);
 process.exitCode=1;
}
