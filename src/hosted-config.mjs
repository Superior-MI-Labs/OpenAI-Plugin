import {createQualificationObserver} from "@superior-mi/platform/identity/qualification";
// Hosted staging only. Bootstrap is intentionally closed: it establishes the
// real HTTPS origin without exposing even diagnostic MCP tools.
import {createProtectedHttp} from "./protected-http.mjs";
import {createStagingIdentityVerifiers} from "./staging-identity.mjs";
import {createCompanionDiagnostic} from "./companion-diagnostic.mjs";
export function createHostedConfig(env,{publicCatalogs=null,diagnosticLog=()=>{},qualificationLog=()=>{}}={}){
 const origin=env.RENDER_EXTERNAL_URL;
 const u=new URL(origin);
 if(u.protocol!=="https:"||u.origin!==origin||!u.hostname.endsWith(".onrender.com")||u.port)throw Error("Invalid Render external origin");
 const resource=origin+"/mcp";
 if(env.SMI_MCP_RESOURCE!==undefined&&env.SMI_MCP_RESOURCE!==resource)throw Error("Resource mismatch");
 const port=Number(env.PORT);
 if(!Number.isInteger(port)||port<1||port>65535)throw Error("Invalid hosted port");
 const enabled=env.SMI_HOSTED_AUTH==="enabled";
 if(env.SMI_HOSTED_AUTH!==undefined&&!enabled&&env.SMI_HOSTED_AUTH!=="disabled")throw Error("Invalid hosted auth mode");
 const publicEnabled=env.SMI_HOSTED_PUBLIC_CATALOGS==="enabled";
 if(env.SMI_HOSTED_PUBLIC_CATALOGS!==undefined&&!publicEnabled&&env.SMI_HOSTED_PUBLIC_CATALOGS!=="disabled")throw Error("Invalid hosted public mode");
 if(publicEnabled&&(!enabled||!publicCatalogs?.atlas||!publicCatalogs?.nexus)||!publicEnabled&&publicCatalogs!==null)throw Error("Hosted public catalogs require explicit authenticated configuration");
 const companionEnabled=env.SMI_HOSTED_COMPANION_DIAGNOSTIC==="enabled";
 if(env.SMI_HOSTED_COMPANION_DIAGNOSTIC!==undefined&&!companionEnabled&&env.SMI_HOSTED_COMPANION_DIAGNOSTIC!=="disabled")throw Error("Invalid companion mode");
 if(companionEnabled&&(!enabled||!env.SMI_COMPANION_CLIENT_ID||!env.SMI_COMPANION_EXTENSION_ID))throw Error("Companion diagnostic requires explicit authenticated configuration");
 if(!enabled)return Object.freeze({resource,port,mode:"bootstrap",handle:async()=>Response.json({error:"staging_not_configured"},{status:503,headers:{"cache-control":"no-store"}})});
 const {SMI_WORKOS_ISSUER:issuer,SMI_WORKOS_CLIENT_ID:introspectionClientId,SMI_WORKOS_CLIENT_SECRET:introspectionClientSecret,SMI_WORKOS_SUBJECT:subject}=env;
 // Companion-only bounded operator telemetry: finite codes, never token or claim values.
 let windowStart=0,count=0;
 const reportCompanion=stage=>{const at=Date.now();if(at-windowStart>=60000){windowStart=at;count=0;}if(count++<60)diagnosticLog(stage);};
 const qualification={staging:origin==="https://openai-plugin.onrender.com",run:env.SMI_IDENTITY_QUALIFICATION_RUN,expiresAt:env.SMI_IDENTITY_QUALIFICATION_EXPIRES_AT,expectedSubject:subject,emit:qualificationLog};
 const {verifyMcp:verify,verifyCompanion}=createStagingIdentityVerifiers({origin,issuer,introspectionClientId,introspectionClientSecret,subjects:[subject],observeMcp:createQualificationObserver({...qualification,channel:"mcp"}),observeCompanion:createQualificationObserver({...qualification,channel:"companion"}),...(companionEnabled?{companionClientId:env.SMI_COMPANION_CLIENT_ID,reportCompanion}:{})});
 const mcp=createProtectedHttp({resource,issuer,scope:"openid",verify,nexus:publicCatalogs?.nexus??null,atlas:publicCatalogs?.atlas??null,allowHostedAtlas:publicEnabled});
 const companion=companionEnabled?createCompanionDiagnostic({origin,issuer,clientId:env.SMI_COMPANION_CLIENT_ID,extensionId:env.SMI_COMPANION_EXTENSION_ID,verify:verifyCompanion,report:reportCompanion}):null;
 const handle=request=>companion&&["/companion","/.well-known/oauth-protected-resource/companion"].includes(new URL(request.url).pathname)?companion(request):mcp(request);
 return Object.freeze({resource,port,mode:publicEnabled?"public-catalogs":"diagnostic-only",companionEnabled,handle});
}
