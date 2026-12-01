// Build only. Fixed reviewed public sources; no request-time fetch or arbitrary input.
import {mkdtempSync,mkdirSync,writeFileSync,rmSync,renameSync} from "node:fs";
import {join,dirname} from "node:path";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {bundleRoot,pins,loadHostedPublic} from "../src/hosted-public.mjs";
const stage=mkdtempSync(join(dirname(bundleRoot),".hosted-public-stage-"));
const home=join(stage,"home");mkdirSync(home);
const env={PATH:process.env.PATH,HOME:home,LANG:"C.UTF-8",GIT_TERMINAL_PROMPT:"0",GIT_CONFIG_NOSYSTEM:"1",GIT_CONFIG_GLOBAL:"/dev/null"};
function run(command,args,cwd){return execFileSync(command,args,{cwd,env,stdio:["ignore","pipe","pipe"],encoding:"utf8",timeout:180000,maxBuffer:1024*1024}).trim()}
function checkout(name,pin,sparse){
 if(!/^[a-f0-9]{40}$/.test(pin.commit))throw Error("Invalid source pin");
 const dest=join(stage,name);
 run("git",["clone","--depth","1","--no-checkout",...(sparse?["--filter=blob:none"]:[]),pin.repository,dest],stage);
 if(sparse){
  run("git",["sparse-checkout","init","--no-cone"],dest);
  run("git",["sparse-checkout","set","--no-cone",...sparse],dest);
 }
 run("git",["fetch","--depth","1","origin",pin.commit],dest);
 run("git",["checkout","--detach",pin.commit],dest);
 if(run("git",["rev-parse","HEAD"],dest)!==pin.commit)throw Error("Source revision mismatch");
 rmSync(join(dest,".git"),{recursive:true,force:true});
 return dest;
}
async function fetchCatalog(){
 const response=await fetch(pins.atlas.catalogUrl,{redirect:"error",credentials:"omit",cache:"no-store",signal:AbortSignal.timeout(60000)});
 if(!response.ok||!response.body)throw Error("Public Atlas catalog unavailable");
 const reader=response.body.getReader(),chunks=[];let total=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>32*1024*1024){await reader.cancel();throw Error("Public catalog exceeds limit")}chunks.push(value)}}finally{reader.releaseLock()}
 const bytes=Buffer.concat(chunks,total);
 if(!total||createHash("sha256").update(bytes).digest("hex")!==pins.atlas.catalogSha256)throw Error("Verified Atlas catalog digest mismatch");
 writeFileSync(join(stage,"public-catalog.json"),bytes);
}
try{
 checkout("atlas",pins.atlas,["/package.json","/tools/public-catalog.cjs","/web/public-search.js","/web/collection-core.js","/web/zip-core.js"]);
 const nexus=checkout("nexus",pins.nexus);
 run("python3",["pipeline/build.py"],nexus);
 await fetchCatalog();
 await loadHostedPublic(stage);
 rmSync(home,{recursive:true,force:true});
 // This runs in the build environment, never in a running service.
 rmSync(bundleRoot,{recursive:true,force:true});
 renameSync(stage,bundleRoot);
 console.log("Verified public Atlas and Nexus bundle prepared");
}catch(error){
 // No inherited credentials or subprocess output are printed.
 console.error("Public catalog preparation failed: "+(error.code==="ETIMEDOUT"?"source preparation timeout":error.message.split("\n")[0].slice(0,160)));
 process.exitCode=1;
}finally{rmSync(stage,{recursive:true,force:true})}
