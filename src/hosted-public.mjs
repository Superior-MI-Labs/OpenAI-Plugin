import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {join} from "node:path";
import {loadAtlas} from "./atlas.mjs";
import {loadNexus} from "./nexus.mjs";
export const bundleRoot=fileURLToPath(new URL("../.hosted-public",import.meta.url));
export const pins=Object.freeze(JSON.parse(readFileSync(new URL("../hosted-public-lock.json",import.meta.url),"utf8")));
export async function loadHostedPublic(root=bundleRoot){
 if(pins.schema!=="smi-hosted-public-sources/1")throw Error("Unknown public source lock");
 const atlas=await loadAtlas({root:join(root,"atlas"),catalogPath:join(root,"public-catalog.json"),expectedCatalogSha256:pins.atlas.catalogSha256});
 const nexus=await loadNexus(join(root,"nexus"));
 if(!atlas||!nexus)throw Error("Hosted public catalogs unavailable");
 return Object.freeze({atlas,nexus});
}
