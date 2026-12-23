(()=>{"use strict";
const $=s=>document.querySelector(s),page=document.body.dataset.page==="account";
let busy=false,current="email";
async function call(action,body={}){
 const res=await fetch("/account-api/"+action,{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",cache:"no-store",body:JSON.stringify(body)});
 let o;try{o=await res.json()}catch{throw Error("Account service unavailable. Please try again.")}
 if(!res.ok)throw Error(o.error||"Account service unavailable.");return o;
}
function nav(s){document.querySelectorAll("[data-account-link]").forEach(el=>el.textContent=s==="signed_in"?"Account":"Sign in")}
function show(o){
 current=o.stage;nav(current);if(!page)return;
 const title=$("#account-title"),desc=$("#account-description");
 for(const [id,stage] of [["email-form","email"],["code-form","code"],["verified-actions","verified"],["signed-in","signed_in"]])$("#"+id).hidden=current!==stage;
 title.textContent=current==="signed_in"?"You're signed in.":current==="code"?"Check your email.":current==="verified"?"Email verified.":"Welcome to Shortcuts+.";
 desc.textContent=current==="signed_in"?(o.email?"Signed in as "+o.email:(o.type==="account_creation"?"Your new account is ready.":"Your account is ready.")) :current==="code"?"Enter the six-digit code we sent to your email.":current==="verified"?"Continue to finish signing in.":"Enter your email to sign in or create an account.";
}
async function lock(fn){return navigator.locks?.request?navigator.locks.request("shortcuts-plus-auth",fn):fn()}
async function run(fn){if(busy)return;busy=true;const message=$("#account-message");if(message)message.textContent="";if(page){$("#retry").hidden=true;document.querySelectorAll(".account-panel button").forEach(b=>b.disabled=true)}
 try{await lock(fn)}catch(e){if(message){message.textContent=e.message;$("#retry").hidden=false}}finally{busy=false;if(page)document.querySelectorAll(".account-panel button").forEach(b=>b.disabled=false)}}
async function complete(){const o=await call("complete");show(o);try{show(await call("state"))}catch{}}
async function restore(){const o=await call("state");show(o);if(page&&o.stage==="verified")await complete();else if(page&&o.stage==="signed_in"&&!o.email)show(await call("state"))}
if(page){
 window.ShortcutsApp?.initTheme();
 $("#email-form").addEventListener("submit",e=>{e.preventDefault();run(async()=>{show(await call("start",{email:$("#email").value}));$("#code").focus()})});
 $("#code-form").addEventListener("submit",e=>{e.preventDefault();run(async()=>{show(await call("verify",{code:$("#code").value}));$("#code").value="";await complete()})});
 $("#resume").addEventListener("click",()=>run(complete));
 $("#cancel-verified").addEventListener("click",()=>run(async()=>{show(await call("cancel"));$("#email").focus()}));
 $("#restart").addEventListener("click",()=>run(async()=>{show(await call("cancel"));$("#email").focus()}));
 $("#logout").addEventListener("click",()=>run(async()=>{show(await call("logout"));$("#email").value=""}));
 $("#retry").addEventListener("click",()=>run(restore));
}
run(restore);
window.addEventListener("pageshow",e=>{if(e.persisted)run(restore)});
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")run(restore)});
})();