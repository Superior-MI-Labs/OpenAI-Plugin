import {McpServer} from "@modelcontextprotocol/server";
import {z} from "zod";
// One reviewed tool registration path for stdio and protected HTTP.
export function createServer(catalog){
 const server=new McpServer({name:"superior-mi",version:"0.1.0"});
 for(const tool of catalog.list()){
  const shape=Object.fromEntries(Object.entries(tool.properties).map(([k,s])=>[k,z.string().min(s.minLength).max(s.maxLength).describe(s.description??k)]));
  server.registerTool(tool.name,{description:tool.description,inputSchema:z.object(shape).strict(),annotations:tool.annotations},async args=>{
   try{
    const result=await catalog.call(tool.name,args);
    return {content:[{type:"text",text:JSON.stringify(result)}],structuredContent:result};
   }catch{return {isError:true,content:[{type:"text",text:"Invalid arguments or unavailable resource"}]};}
  });
 }
 return server;
}
