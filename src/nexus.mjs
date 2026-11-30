import {readFileSync,statSync,realpathSync} from "node:fs";
import {join,isAbsolute} from "node:path";
import {pathToFileURL} from "node:url";
// Only the local operator can configure this trusted executable checkout.
export async function loadNexus(root){
 if(!root)return null;
 if(!isAbsolute(root))throw Error("SMI_NEXUS_ROOT must be absolute");
 root=realpathSync(root);
 const catalog=join(root,"dist/catalog.json");
 if(statSync(catalog).size>64*1024*1024)throw Error("Nexus catalog exceeds pilot limit");
 const [{makeGraph},{createCommands,commandTools,COMMAND_VERSION}]=await Promise.all([
  import(pathToFileURL(join(root,"site/graph.mjs")).href),
  import(pathToFileURL(join(root,"site/commands.mjs")).href)
 ]);
 if(COMMAND_VERSION!=="1.0")throw Error("Nexus command version requires review");
 const commands=createCommands(makeGraph(JSON.parse(readFileSync(catalog,"utf8"))));
 return {tools:commandTools,execute:(name,args)=>commands.execute(name,args)};
}
