// Exact reviewed consumer dependency. Do not duplicate Platform's unit suite.
import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {createInstallationProofChallenge} from "@superior-mi/platform/identity/installation-proof";
import {createGatewayPilot} from "@superior-mi/platform/gateway/gateway-pilot";
const blobs={
  "connection-tickets": "e3fa046e332da8ffa853cacc9c776bf7d1c644e5",
  "bridge-session": "fbd01e49e713a9956d52b132601260aee0f13825",
  "gateway-pilot": "649b2823f0d81f007b4742dd4b23a5ac9e88bb99",
  "admission": "627edc983f18bc7235d23e54f077b0c0da2bfbe9"
};
test("installed Platform gateway source matches reviewed pin and public exports",async()=>{
 const pkg=JSON.parse(await readFile(new URL("../package.json",import.meta.url),"utf8"));
 const lock=JSON.parse(await readFile(new URL("../package-lock.json",import.meta.url),"utf8"));
 const pin="git+https://github.com/Superior-MI-Labs/Superior-MI-Platform.git#5a85ae750d2025f9d3f6fd2675ec129d3ecc91e8";
 assert.equal(pkg.dependencies["@superior-mi/platform"],pin);
 assert.equal(lock.packages["node_modules/@superior-mi/platform"].resolved,pin);
 for(const [name,sha] of Object.entries(blobs)){
  const bytes=await readFile(new URL(import.meta.resolve("@superior-mi/platform/gateway/"+name)));
  assert.equal(createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex"),sha,name);
 }
 const gateway=createGatewayPilot();assert.equal(gateway.activeCount(),0);gateway.shutdown();
 await assert.rejects(import("@superior-mi/platform/packages/gateway-core/src/gateway-pilot.mjs"),{code:"ERR_PACKAGE_PATH_NOT_EXPORTED"});
});

test("installed installation proof matches reviewed source and export",async()=>{
 const bytes=await readFile(new URL(import.meta.resolve("@superior-mi/platform/identity/installation-proof")));
 assert.equal(createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex"),"b25fff7518250c151ce05fcd855c5e18d9182eac");
 assert.equal(typeof createInstallationProofChallenge,"function");
 await assert.rejects(createInstallationProofChallenge({}),{code:"invalid-config"});
});
