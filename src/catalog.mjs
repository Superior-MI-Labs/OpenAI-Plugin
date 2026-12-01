// Explicit exposure allowlist; never advertise an arbitrary discovered operation.
export const NEXUS_NAMES=Object.freeze(["nexus_search","nexus_inspect","nexus_connections","nexus_compare"]);
// Review snapshot: argument identities and bounds only; upstream remains schema source.
const reviewed={nexus_search:{query:120},nexus_inspect:{id:700},nexus_connections:{id:700},nexus_compare:{left:700,right:700}};
const allowed=new Set(NEXUS_NAMES);
const hints=Object.freeze({readOnlyHint:true,destructiveHint:false,openWorldHint:false});
export const ATLAS_NAMES=Object.freeze(["atlas_search","atlas_inspect","atlas_compatibility","atlas_compatible_targets","atlas_relationships"]);
export function createCatalog(nexus=null,{transport="stdio",atlas=null,allowHostedAtlas=false}={}){
 if(!["stdio","streamable-http"].includes(transport))throw Error("Unknown MCP transport");
 if(atlas&&((transport!=="stdio"&&allowHostedAtlas!==true)||["search","inspect","compatibility","compatibleTargets","relationships"].some(name=>typeof atlas[name]!=="function")))throw Error("Atlas private stdio projection only unless explicitly enabled for protected HTTP");
 const entries=new Map();
 entries.set("smi_diagnostic",{
  description:"Return the development MCP server status. Does not contact a browser or other application.",
  properties:{},annotations:hints,run:()=>({status:"ok",transport,browserBridge:"not-connected",nexusPublicCatalog:nexus!==null,...(atlas?{atlasPublicCatalog:true}:{})})
 });
 if(nexus){
  const declared=nexus.tools();
  if(!Array.isArray(declared)||declared.length!==allowed.size)throw Error("Nexus contract requires review");
  for(const entry of declared){
   const t=entry.function,p=t?.parameters;
   if(!allowed.has(t?.name)||entries.has(t.name)||typeof t.description!=="string"||!t.description.trim()||p?.type!=="object"||p.additionalProperties!==false||!p.properties||!Array.isArray(p.required))throw Error("Nexus contract requires review");
   const keys=Object.keys(p.properties),expected=reviewed[t.name];
   if(keys.length!==Object.keys(expected).length||keys.some(k=>!Object.hasOwn(expected,k)||p.properties[k].minLength!==1||p.properties[k].maxLength!==expected[k]))throw Error("Nexus schema drift requires review");
   if(keys.length!==p.required.length||new Set(p.required).size!==keys.length||keys.some(k=>!p.required.includes(k)))throw Error("Nexus contract requires review");
   for(const s of Object.values(p.properties))if(s.type!=="string"||!Number.isInteger(s.minLength)||!Number.isInteger(s.maxLength)||s.minLength<1||s.maxLength<s.minLength||s.maxLength>1000)throw Error("Nexus contract requires review");
   entries.set(t.name,{description:t.description,properties:structuredClone(p.properties),annotations:hints,run:args=>nexus.execute(t.name,args)});
  }
 }
 if(atlas){
  const exactRef={kind:{type:"string",minLength:5,maxLength:7},id:{type:"string",minLength:1,maxLength:256},archive_sha256:{type:"string",minLength:64,maxLength:64}};
  entries.set("atlas_search",{description:"Search approved public Visual Atlas assets; returns up to 12 exact archive references from the loaded catalog. No browser or private collections.",properties:{query:{type:"string",minLength:1,maxLength:256}},annotations:hints,run:({query})=>atlas.search(query)});
  entries.set("atlas_inspect",{description:"Inspect an exact public Atlas asset or concept reference. Supply kind, ID and archive SHA-256 from a public result.",properties:exactRef,annotations:hints,run:args=>atlas.inspect(args)});
  entries.set("atlas_compatibility",{description:"Read authored compatibility offers for an exact public Atlas asset or concept. Returns bounded declared matches; not a runtime fit or activation guarantee.",properties:exactRef,annotations:hints,run:args=>atlas.compatibility(args)});
  entries.set("atlas_compatible_targets",{description:"Find declared matching public assets or concepts for an exact authored concept offer returned by Atlas compatibility. Supply concept id, its archive SHA-256, offer_id and target_kind (asset or concept).",properties:{id:exactRef.id,archive_sha256:exactRef.archive_sha256,offer_id:{type:"string",minLength:1,maxLength:256},target_kind:exactRef.kind},annotations:hints,run:args=>atlas.compatibleTargets(args)});
  entries.set("atlas_relationships",{description:"Explore bounded descriptive relationships for an exact public Atlas asset or concept, up to depth two and twelve nodes. Hidden or unresolved dependencies are not usable assets.",properties:exactRef,annotations:hints,run:args=>atlas.relationships(args)});
 }
 return {
  list:()=>[...entries].map(([name,{description,properties,annotations}])=>({name,description,properties:structuredClone(properties),annotations:{...annotations}})),
  async call(name,args){
   const tool=entries.get(name);
   if(!tool||!args||typeof args!=="object"||Array.isArray(args))throw Error("Unavailable tool or invalid arguments");
   const keys=Object.keys(tool.properties);
   if(Object.keys(args).length!==keys.length||keys.some(k=>{const s=tool.properties[k],v=args[k];return !Object.hasOwn(args,k)||typeof v!=="string"||!v.trim()||v.length<s.minLength||v.length>s.maxLength;}))throw Error("Invalid arguments");
   const result=await tool.run(args);
   const encoded=JSON.stringify(result);
   if(typeof encoded!=="string"||Buffer.byteLength(encoded)>256000)throw Error("Result exceeds limit");
   return JSON.parse(encoded);
  }
 };
}
