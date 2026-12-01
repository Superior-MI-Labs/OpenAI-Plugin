import {openSync,closeSync,fstatSync,readSync,realpathSync} from "node:fs";
import {isAbsolute,join} from "node:path";
import {pathToFileURL} from "node:url";
// Only host configuration can select executable source or catalog bytes.
const MAX=32*1024*1024;
function readBounded(file){
 const fd=openSync(file,"r");
 try{
  const st=fstatSync(fd);
  if(!st.isFile()||!Number.isSafeInteger(st.size)||st.size<1||st.size>MAX)throw Error("Invalid Atlas catalog size");
  const bytes=Buffer.alloc(st.size+1);let n=0;
  while(n<bytes.length){const k=readSync(fd,bytes,n,bytes.length-n,null);if(!k)break;n+=k}
  if(n!==st.size)throw Error("Atlas catalog changed while reading");
  return bytes.subarray(0,n);
 }finally{closeSync(fd)}
}
export async function loadAtlas({root,catalogPath,expectedCatalogSha256}={}){
 if(!root&&!catalogPath&&!expectedCatalogSha256)return null;
 if(typeof root!=="string"||!isAbsolute(root)||typeof catalogPath!=="string"||!isAbsolute(catalogPath)||typeof expectedCatalogSha256!=="string"||!/^[a-f0-9]{64}$/.test(expectedCatalogSha256))throw Error("Configure exact Atlas source, catalog and SHA-256");
 const bytes=readBounded(catalogPath);
 const {default:{createPublicCatalog,CONTRACT}}=await import(pathToFileURL(join(realpathSync(root),"tools/public-catalog.cjs")).href);
 if(CONTRACT!=="smi-public-catalog-tools/1"||typeof createPublicCatalog!=="function")throw Error("Atlas contract requires review");
 const api=createPublicCatalog(bytes,{expectedCatalogSha256});
 if(api.catalog_sha256!==expectedCatalogSha256||["search","inspect","compatibility","relationships"].some(name=>typeof api[name]!=="function"))throw Error("Atlas admission failed");
 return Object.freeze({
  search:query=>api.search({query,limit:12}),
  inspect:ref=>api.inspect(ref),
  compatibility:ref=>api.compatibility({direction:"subject",ref,limit:4}),
  compatibleTargets:({id,archive_sha256,offer_id,target_kind})=>api.compatibility({direction:"offer",ref:{kind:"concept",id,archive_sha256,offer_id},target_kind,limit:12}),
  relationships:ref=>api.relationships({ref,depth:2,limit:12})
 });
}
