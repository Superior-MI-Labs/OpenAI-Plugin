// Stateless HTTP boundary for the same reviewed public tool catalog.
// Not a network listener or live IdP integration. The hosting adapter must
// establish canonical HTTPS routing and trusted identity configuration.
import {WebStandardStreamableHTTPServerTransport} from "@modelcontextprotocol/server";
import {createServer} from "./mcp-server.mjs";
import {createCatalog} from "./catalog.mjs";
const MAX_BODY=65536,MAX_ACTIVE=16;
const safeUrl=value=>{
 if(typeof value!=="string")throw Error("Invalid HTTPS configuration");
 const u=new URL(value);
 if(u.protocol!=="https:"||u.username||u.password||u.search||u.hash)throw Error("Invalid HTTPS configuration");
 return u;
};
const reply=(status,message,headers={})=>new Response(message===null?null:JSON.stringify(message),{status,headers:{"cache-control":"no-store",...(message===null?{}:{"content-type":"application/json"}),...headers}});
async function readJson(request){
 const length=request.headers.get("content-length");
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>MAX_BODY))throw Error("body-limit");
 if(!request.body)throw Error("bad-json");
 const reader=request.body.getReader(),chunks=[];let total=0;
 try{
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   total+=value.byteLength;
   if(total>MAX_BODY){void reader.cancel().catch(()=>{});throw Error("body-limit")}
   chunks.push(value);
  }
  const value=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(chunks,total)));
  if(!value||typeof value!=="object"||Array.isArray(value))throw Error("bad-json");
  return value;
 }finally{reader.releaseLock()}
}
export function createProtectedHttp({resource,issuer,scope,verify,nexus=null,atlas=null,allowHostedAtlas=false}={}){
 const endpoint=safeUrl(resource);
 safeUrl(issuer); // OAuth issuer identifiers are exact strings, not normalized URLs.
 if(endpoint.pathname!=="/mcp"||typeof scope!=="string"||! /^[A-Za-z0-9:_-]{1,128}$/.test(scope)||typeof verify!=="function")throw Error("Invalid HTTP configuration");
 const metadata=new URL("/.well-known/oauth-protected-resource"+endpoint.pathname,endpoint);
 const catalog=createCatalog(nexus,{transport:"streamable-http",atlas,allowHostedAtlas});
 const challenge=(invalid=false)=>reply(401,{error:invalid?"invalid_token":"authentication_required"},{"www-authenticate":'Bearer resource_metadata="'+metadata.href+'"'+(invalid?', error="invalid_token"':"")});
 let active=0;
 return async function handle(request){
  const u=new URL(request.url),origin=request.headers.get("origin");
  if(u.origin!==endpoint.origin||u.search||u.hash)return reply(404,{error:"not_found"});
  // No browser clients on this MCP resource; no permissive CORS.
  if(origin!==null&&origin!==endpoint.origin)return reply(403,{error:"origin_denied"});
  if(u.pathname===metadata.pathname){
   if(request.method!=="GET")return reply(405,{error:"method_not_allowed"},{allow:"GET"});
   return reply(200,{resource:endpoint.href,authorization_servers:[issuer],scopes_supported:[scope],bearer_methods_supported:["header"]});
  }
  if(u.pathname!==endpoint.pathname)return reply(404,{error:"not_found"});
  const authorization=request.headers.get("authorization");
  if(!authorization)return challenge();
  const match=/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i.exec(authorization);
  if(!match||authorization.length>16400)return challenge(true);
  if(active>=MAX_ACTIVE)return reply(503,{error:"busy"});
  active++;
  let server;
  try{
   // Every request, including discovery, independently verifies credentials.
   // The verifier must consult authoritative active-session state; do not
   // treat the MCP session identifier or a client header as identity.
   let actor;
   try{actor=await verify(match[1])}catch{return challenge(true)}
   if(!actor||actor.issuer!==issuer||actor.scope!==scope||!Number.isSafeInteger(actor.expiresAt)||actor.expiresAt<=Date.now())return challenge(true);
   if(request.method!=="POST")return reply(405,{error:"method_not_allowed"},{allow:"POST"});
   if(request.headers.has("mcp-session-id"))return reply(400,{error:"stateful_sessions_not_supported"});
   if(request.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json")return reply(415,{error:"unsupported_media_type"});
   let body;
   try{body=await readJson(request)}catch(e){return reply(e.message==="body-limit"?413:400,{error:"invalid_request"})}
   // Do not process a request if credential lifetime elapsed during body read.
   if(actor.expiresAt<=Date.now())return challenge(true);
   server=createServer(catalog);
   const transport=new WebStandardStreamableHTTPServerTransport({sessionIdGenerator:undefined,enableJsonResponse:true});
   await server.connect(transport);
   const response=await transport.handleRequest(request,{parsedBody:body});
   const headers=new Headers(response.headers);headers.set("cache-control","no-store");
   if(!response.body)return new Response(null,{status:response.status,headers});
   if(!headers.get("content-type")?.includes("application/json")){
    void response.body.cancel().catch(()=>{});
    return reply(500,{error:"unsupported_response"});
   }
   // The SDK JSON response is buffered before closing this per-request server.
   return new Response(await response.arrayBuffer(),{status:response.status,headers});
  }catch{return reply(500,{error:"unavailable"})}
  finally{try{if(server)await server.close()}catch{}active--}
 };
}
