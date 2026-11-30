import {createHostedHttp} from "./loopback-http.mjs";
import {createHostedConfig} from "./hosted-config.mjs";
try{
 const config=createHostedConfig(process.env);
 const host=createHostedHttp(config);
 const address=await host.listen(config.port);
 console.error("Superior MI hosted staging ready: "+config.mode+" on port "+address.port);
 for(const signal of ["SIGINT","SIGTERM"])process.once(signal,()=>{void host.close().catch(()=>{process.exitCode=1})});
}catch{
 console.error("Superior MI hosted startup refused: verify Render configuration.");
 process.exitCode=1;
}
