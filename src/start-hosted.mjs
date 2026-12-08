import {createHostedHttp} from "./loopback-http.mjs";
import {createHostedConfig} from "./hosted-config.mjs";
import {loadHostedPublic} from "./hosted-public.mjs";
try{
 const publicCatalogs=process.env.SMI_HOSTED_AUTH==="enabled"&&process.env.SMI_HOSTED_PUBLIC_CATALOGS==="enabled"?await loadHostedPublic():null;
 const config=createHostedConfig(process.env,{publicCatalogs,diagnosticLog:stage=>console.warn("SMI companion verification: "+stage),qualificationLog:receipt=>console.warn(JSON.stringify(receipt))});
 const host=createHostedHttp(config);
 const address=await host.listen(config.port);
 console.error("Superior MI hosted staging ready: "+config.mode+" on port "+address.port);
 for(const signal of ["SIGINT","SIGTERM"])process.once(signal,()=>{void host.close().catch(()=>{process.exitCode=1})});
}catch{
 console.error("Superior MI hosted startup refused: verify Render configuration.");
 process.exitCode=1;
}
