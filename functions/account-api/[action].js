const API="https://api.shortcuts.plus/v1";
const names={v:"__Host-sp-verification",a:"__Host-sp-access",r:"__Host-sp-refresh",t:"__Host-sp-authentication"};
const valid=s=>typeof s==="string"&&/^[A-Za-z0-9_-]{20,256}$/.test(s);
function cookie(n,v,age){return n+"="+v+"; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age="+age}
function read(req,n){return (req.headers.get("Cookie")||"").split(";").map(x=>x.trim()).find(x=>x.startsWith(n+"="))?.slice(n.length+1)||""}
function json(out,status=200,cookies=[]){const h=new Headers({"Content-Type":"application/json","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});for(const c of cookies)h.append("Set-Cookie",c);return new Response(JSON.stringify(out),{status,headers:h})}
function clear(...keys){return keys.map(k=>cookie(names[k],"",0))}
async function api(path,body,access){
 const h={Accept:"application/json"};if(body!==undefined)h["Content-Type"]="application/json";if(access)h.Authorization="Bearer "+access;
 const res=await fetch(API+path,{method:body===undefined?"GET":"POST",headers:h,body:body===undefined?undefined:JSON.stringify(body),redirect:"error",cache:"no-store"});
 let j;try{j=await res.json()}catch{throw Object.assign(new Error("Authentication service unavailable."),{status:502})}
 if(!res.ok||j.api?.status==="error")throw Object.assign(new Error(res.status===429?"Too many requests. Try again later.":res.status>=500?"Authentication service unavailable.":"Authentication request could not be completed."),{status:res.status>=400?res.status:502});
 return j.output??j.api?.output;
}
function sessionCookies(o){if(!valid(o?.access_token)||!valid(o?.refresh_token)||!Number.isInteger(o.expires_in)||o.expires_in<1||o.expires_in>3600)throw new Error("Invalid session response");return [cookie(names.a,o.access_token,o.expires_in),cookie(names.r,o.refresh_token,90*86400)]}
export async function onRequest({request,params}){
 const action=params.action,origin=new URL(request.url).origin;
 if(request.method!=="POST")return json({error:"Method not allowed"},405);
 if(request.headers.get("Origin")!==origin||!request.headers.get("Content-Type")?.startsWith("application/json"))return json({error:"Invalid request"},403);
 let b;try{const raw=await request.text();if(raw.length>2048)return json({error:"Request too large"},413);b=JSON.parse(raw);if(!b||typeof b!=="object")throw Error()}catch{return json({error:"Invalid request"},400)}
 const a=read(request,names.a),r=read(request,names.r),v=read(request,names.v),t=read(request,names.t);
 try{
 if(action==="start"){
  if(typeof b.email!=="string"||b.email.length>254)return json({error:"Invalid email"},400);
  const o=await api("/auth/email/start",{email:b.email.trim()});
  if(!valid(o?.verification_token))return json({error:"The new verification API is not available yet."},503);
  return json({stage:"code"},200,[...clear("t"),cookie(names.v,o.verification_token,600)]);
 }
 if(action==="verify"){
  if(!valid(v)||!/^\d{6}$/.test(b.code||""))return json({error:"Request a new code or enter all six digits."},400);
  const o=await api("/auth/email/verify",{verification_token:v,code:b.code});
  if(o?.verified!==true||!valid(o.authentication_token)||o.authentication_token===v||!["login","account_creation"].includes(o.type))return json({error:"The new verification API is not available yet."},503);
  return json({stage:"verified",type:o.type},200,[...clear("v"),cookie(names.t,o.authentication_token,300)]);
 }
 if(action==="complete"){
  if(!valid(t))return json({error:"Verification expired. Request a new code."},401);
  const o=await api("/auth/session/create",{authentication_token:t});
  return json({stage:"signed_in",type:o.type},200,[...sessionCookies(o),...clear("v","t")]);
 }
 if(action==="state"){
  if(valid(a)){
   const u=await api("/user",undefined,a);
   if(u?.active)return json({stage:"signed_in",username:u.username,email:u.email});
  }
  if(valid(r)){
   const o=await api("/auth/session/refresh",{refresh_token:r});
   return json({stage:"signed_in"},200,sessionCookies(o));
  }
  return json({stage:valid(t)?"verified":valid(v)?"code":"email"});
 }
 if(action==="cancel")return json({stage:"email"},200,clear("v","t"));
 if(action==="logout"){
  if(valid(r))await api("/auth/session/revoke",{refresh_token:r});
  else if(valid(a))await api("/auth/session/revoke",{},a);
  return json({stage:"email"},200,clear("v","t","a","r"));
 }
 return json({error:"Not found"},404);
 }catch(e){if(action==="complete"&&[401,403].includes(e.status))return json({error:"Verification expired or already used. Start over to request a new code."},e.status,clear("t","v"));if(action==="state"&&[401,403].includes(e.status))return json({stage:"email"},200,clear("a","r"));return json({error:e.status?e.message:"Authentication service unavailable."},e.status||502)}
}
