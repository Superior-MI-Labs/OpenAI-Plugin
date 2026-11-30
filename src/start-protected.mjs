import {createProtectedHttp} from "./protected-http.mjs";
import {createWorkosVerifier} from "./workos-verifier.mjs";
import {createLoopbackHttp} from "./loopback-http.mjs";
import {loadNexus} from "./nexus.mjs";
try{
 const {SMI_MCP_RESOURCE:resource,SMI_WORKOS_ISSUER:issuer,SMI_WORKOS_CLIENT_ID:introspectionClientId,SMI_WORKOS_CLIENT_SECRET:introspectionClientSecret,SMI_WORKOS_SUBJECT:subject}=process.env;
 // The pilot only authorizes ChatGPT's documented stable CIMD ID.
 const verify=createWorkosVerifier({issuer,audience:resource,introspectionClientId,introspectionClientSecret,subjects:[subject],clientIds:["https://chatgpt.com/oauth/client.json"]});
 const handle=createProtectedHttp({resource,issuer,scope:"openid",verify,nexus:await loadNexus(process.env.SMI_NEXUS_ROOT)});
 const host=createLoopbackHttp({resource,handle});
 const address=await host.listen(Number(process.env.SMI_HTTP_PORT??8787));
 console.error("Superior MI protected public-data MCP listening on 127.0.0.1:"+address.port);
 for(const signal of ["SIGINT","SIGTERM"])process.once(signal,()=>{void host.close().catch(()=>{process.exitCode=1})});
}catch{
 console.error("Superior MI protected MCP startup refused: verify local configuration and listener availability.");
 process.exitCode=1;
}
