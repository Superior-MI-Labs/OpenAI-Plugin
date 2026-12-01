// Shared bounded HTTP adapter. Explicit hosted mode requires a trusted TLS
// termination proxy. Neither binding mode establishes caller identity.
import {createServer} from "node:http";
const LIMIT=65536,MAX_CONNECTIONS=16,TIMEOUT=5000;
function createHttpAdapter({resource,handle,companionEnabled=false},hosted){
 const canonical=new URL(resource);
 if(canonical.protocol!=="https:"||canonical.pathname!=="/mcp"||canonical.username||canonical.password||canonical.search||canonical.hash||typeof handle!=="function")throw Error("Invalid resource configuration");
 const routes=new Set(["/mcp","/.well-known/oauth-protected-resource/mcp","/.well-known/oauth-protected-resource"]);
 if(hosted&&companionEnabled===true){routes.add("/companion");routes.add("/.well-known/oauth-protected-resource/companion");}
 function send(res,status,body){
  if(res.destroyed||res.headersSent)return;
  res.writeHead(status,{"content-type":"application/json","cache-control":"no-store","connection":"close"});
  res.end(JSON.stringify({error:body}));
 }
 let active=0;
 const server=createServer({maxHeaderSize:24576,headersTimeout:TIMEOUT,requestTimeout:TIMEOUT,keepAliveTimeout:1000,connectionsCheckingInterval:1000},async(req,res)=>{
  if(active>=MAX_CONNECTIONS){send(res,503,"busy");return}
  active++;
  const controller=new AbortController();
  // Companion verification may need sequential JWKS + introspection (3s each).
  // Preserve the existing MCP/loopback budget and cap the exact hosted GET at 8s.
  const deadline=hosted&&companionEnabled===true&&req.url==="/companion"&&req.method==="GET"?8000:TIMEOUT;
  const timer=setTimeout(()=>{controller.abort();req.destroy();res.destroy()},deadline);
  res.once("close",()=>controller.abort());
  try{
   if(hosted&&req.url==="/healthz"&&req.method==="GET"){
    res.writeHead(200,{"content-type":"application/json","cache-control":"no-store","connection":"close"});res.end('{"status":"ok","stage":"hosted-staging"}');return;
   }
   if(!routes.has(req.url)){send(res,404,"not_found");return}
   if(req.headers["content-encoding"]&&req.headers["content-encoding"]!=="identity"){send(res,415,"unsupported_media_type");return}
   const chunks=[];let size=0;
   if(req.headers["content-length"]!==undefined&&(!/^\d+$/.test(req.headers["content-length"])||Number(req.headers["content-length"])>LIMIT)){send(res,413,"body_limit");return}
   for await(const chunk of req){
    size+=chunk.length;
    if(size>LIMIT){send(res,413,"body_limit");return}
    chunks.push(chunk);
   }
   if(controller.signal.aborted)return;
   const headers=new Headers();
   for(const name of ["authorization","origin","accept","content-type","mcp-protocol-version","mcp-session-id","last-event-id"]){
    const values=req.headersDistinct[name];
    if(values?.length>1){send(res,400,"duplicate_header");return}
    if(values?.length===1)headers.set(name,values[0]);
   }
   const path=req.url==="/.well-known/oauth-protected-resource"?"/.well-known/oauth-protected-resource/mcp":req.url;
   const request=new Request(new URL(path,canonical),{method:req.method,headers,signal:controller.signal,...(["GET","HEAD"].includes(req.method)?{}:{body:Buffer.concat(chunks,size)})});
   const response=await handle(request);
   if(controller.signal.aborted||res.destroyed)return;
   const bytes=Buffer.from(await response.arrayBuffer());
   if(controller.signal.aborted||res.destroyed)return;
   const out={"cache-control":"no-store","connection":"close"};
   for(const name of ["content-type","www-authenticate","allow","mcp-protocol-version"]){const value=response.headers.get(name);if(value!==null)out[name]=value}
   res.writeHead(response.status,out);
   res.end(bytes);
  }catch{send(res,400,"invalid_request")}
  finally{clearTimeout(timer);active--}
 });
 server.maxConnections=MAX_CONNECTIONS;
 server.on("clientError",(_,socket)=>socket.destroy());
 return Object.freeze({server,listen(port=8787){return new Promise((resolve,reject)=>{
  if(!Number.isInteger(port)||port<0||port>65535){reject(Error("Invalid port"));return}
  server.once("error",reject);server.listen(port,hosted?"0.0.0.0":"127.0.0.1",()=>{server.off("error",reject);resolve(server.address())});
 })},close(){return new Promise((resolve,reject)=>{server.close(e=>e?reject(e):resolve());server.closeAllConnections()})}});
}

export function createLoopbackHttp(options){return createHttpAdapter(options,false)}
export function createHostedHttp(options){return createHttpAdapter(options,true)}
