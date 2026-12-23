(()=>{"use strict";const API_URL="https://api.shortcuts.plus/v1",LEGACY_DATA_URL="/data/shortcuts.json",FAV_KEY="sp-favs",THEME_KEY="sp-theme",$=s=>document.querySelector(s);const ICONS={music:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 18V6l12-2v12"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle></svg>',image:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="14" rx="2"></rect><circle cx="8.5" cy="10" r="1.4"></circle><path d="M21 16l-5.5-5.5L7 19"></path></svg>',note:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 3h8l5 5v13H7z"></path><path d="M15 3v5h5M9 13h6M9 17h4"></path></svg>',calendar:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="16" rx="2"></rect><path d="M3 10h18M8 3v4M16 3v4"></path></svg>',bell:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 9a6 6 0 1 1 12 0c0 7 3 7 3 9H3c0-2 3-2 3-9"></path><path d="M10 21a2 2 0 0 0 4 0"></path></svg>',scan:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 8V5h3M20 8V5h-3M4 16v3h3M20 16v3h-3"></path><path d="M7 12h10"></path></svg>',spark:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l1.6 5.2L19 10l-5.4 1.8L12 17l-1.6-5.2L5 10l5.4-1.8z"></path></svg>'};const CATEGORY_ICON={Featured:"spark",Productivity:"calendar",Utilities:"scan",Wellness:"bell",Creativity:"image",Photography:"image",Music:"music",Soundboard:"music",Documents:"note",Developer:"note",Clipboard:"note",Calendar:"calendar",Automation:"spark",Files:"note",Translation:"note"};function esc(v){return String(v??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;")}
function slug(v){return String(v||"").toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"")||"uncategorized"}
function categories(item,legacy){let raw=item.category??item.categories??legacy??"Uncategorized";if(!Array.isArray(raw))raw=[raw];let out=[];raw.forEach(x=>String(x||"").split(/[;,|]/).forEach(t=>{t=t.trim().replace(/\s+/g," ");if(t){t=t.split(" ").map(s=>s[0].toUpperCase()+s.slice(1)).join(" ");if(!out.includes(t))out.push(t)}}));return out.length?out:["Uncategorized"]}
function normalize(raw){let list=[];if(Array.isArray(raw))list=raw;else if(Array.isArray(raw?.shortcuts))list=raw.shortcuts;else if(raw&&typeof raw==="object")Object.entries(raw).forEach(([cat,items])=>{if(Array.isArray(items))items.forEach((item,i)=>list.push({...item,category:item.category||cat,_legacy:[`${slug(cat)}:${slug(item.title)}-${i}`]}))});const result=[],seen=new Map();list.forEach((x,i)=>{if(!x||typeof x!=="object"||!(x.name||x.title))return;const title=String(x.name||x.title).trim(),link=safeURL(x.download||x.link),key=String(x.shortcut||x.id||link||slug(title));if(seen.has(key)){const old=seen.get(key);categories(x).forEach(c=>{if(!old.category.includes(c))old.category.push(c)});return}const item={...x,id:String(x.shortcut||x.id||slug(title)),title,desc:String(x.description??x.desc??""),link,icon:String(x.icon||"spark"),badge:String(x.badge||""),version:String(x.version||""),status:String(x.status||x.developmentStatus||(link?"Published":"Planning")),category:categories(x),source:String(x.source||"UNKNOWN"),dateAdded:String(x.dateAdded||x.date_added||""),linkType:String(x.linkType||"shortcut"),jsonIndex:i};seen.set(key,item);result.push(item)});return result}
function safeURL(value){try{const url=new URL(String(value||""));return url.protocol==="https:"&&!url.username&&!url.password?url.href:""}catch{return ""}}
async function requestJSON(url,options={}){
 const response=await fetch(url,{...options,cache:"no-store",...(typeof AbortSignal.timeout==="function"?{signal:AbortSignal.timeout(15000)}:{}),headers:{Accept:"application/json",...options.headers}});
 let data;try{data=await response.json()}catch{throw new Error("The shortcut registry did not return valid JSON.")}
 if(!response.ok||data?.api?.status==="error"||data?.success===false)throw new Error(data?.api?.error||data?.error||data?.message||`Shortcut registry returned HTTP ${response.status}.`);
 return data?.api&&Object.hasOwn(data,"output")?data.output:data;
}
async function getItems(){
 const data=await requestJSON(`${API_URL}/shortcuts`);
 if(!Array.isArray(data?.shortcuts))throw new Error("The shortcut registry did not return a shortcut list.");
 return normalize(data.shortcuts);
}
async function getItem(id){
 const data=await requestJSON(`${API_URL}/shortcuts/${encodeURIComponent(id)}`);
 const item=normalize([{...data.metadata,...data,download:data.download??data.ref??data.metadata?.ref}])[0];
 if(!item)throw new Error("The shortcut registry returned incomplete shortcut details.");
 return item;
}
async function getVersion(id){
 const data=await requestJSON(`${API_URL}/registry/details`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({details:"version",shortcut:id})});
 if(typeof data.version!=="string")throw new Error("The shortcut registry did not return a version.");
 return data.version;
}
async function getLegacyItem(index){
 const data=await requestJSON(LEGACY_DATA_URL);
 const entry=normalize(data).find(item=>item.jsonIndex===index);
 if(!entry)throw new Error("That shortcut could not be found. It may have been removed from the library.");
 return getItem(entry.id);
}
function getFavs(){try{const x=JSON.parse(localStorage.getItem(FAV_KEY)||"[]");return Array.isArray(x)?x:[]}catch(e){return []}}
function isFav(item){return getFavs().includes(item.id)}
function toggleFav(id){const list=getFavs(),next=list.includes(id)?list.filter(x=>x!==id):list.concat(id);try{localStorage.setItem(FAV_KEY,JSON.stringify(next))}catch(e){}return next.includes(id)}
function projectIcon(item){const name=String(item.title||"").toLowerCase().replace(/[^a-z0-9]+/g,"");const file=name==="webportal"||name==="webportalplus"?"webportal-plus.svg":name==="shortcutshub"||name==="shortcutsplushub"?"shortcuts-hub.svg":null;return file?'<img class="project-svg-icon" src="/assets/icons/'+file+'" alt="" loading="lazy" decoding="async">':null}
function iconFor(item){const project=projectIcon(item);if(project)return project;if(["Planning","In Development","Testing"].includes(item.status))return '<svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><path d="M9 17.5 22 8a4 4 0 0 1 4.5 0L39 17.5a4 4 0 0 1 0 6.5L26.5 33a4 4 0 0 1-4.5 0L9 24a4 4 0 0 1 0-6.5Z" fill="currentColor" opacity=".96"/><path d="m9 25 13 9.5a4 4 0 0 0 4.5 0L39 25" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" opacity=".7"/></svg>';return ICONS[item.icon]||ICONS[item.category.map(c=>CATEGORY_ICON[c]).find(Boolean)]||ICONS.spark}
function fullURL(item){return `/shortcut/${encodeURIComponent(item.id)}`}
function formatDate(v){const d=new Date(v);return v&&!Number.isNaN(d.getTime())?d.toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"}):""}
function toast(s){const el=$("#toast");if(!el)return;el.textContent=s;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),1900)}async function copy(text){if(!text){toast("No link available");return}try{await navigator.clipboard.writeText(text);toast("Link copied")}catch(e){const a=document.createElement("textarea");a.value=text;a.style.position="fixed";a.style.opacity="0";document.body.append(a);a.select();try{if(!document.execCommand("copy"))throw new Error("Copy unavailable");toast("Link copied")}catch(_){toast("Could not copy link")}a.remove()}}
function setTheme(theme){document.documentElement.dataset.theme=theme;try{localStorage.setItem(THEME_KEY,theme)}catch(e){}document.querySelector('meta[name="theme-color"]')?.setAttribute("content",theme==="dark"?"#0b0b0f":"#f2f2f7");const b=$("#theme-btn");if(b){b.innerHTML=theme==="dark"?'☼':'◐';b.setAttribute("aria-label",theme==="dark"?"Switch to light mode":"Switch to dark mode");b.title=theme==="dark"?"Light mode":"Dark mode"}}
function initTheme(){let theme=document.documentElement.dataset.theme||"light";try{theme=localStorage.getItem(THEME_KEY)||theme}catch(e){}setTheme(theme);const b=$("#theme-btn");if(b)b.addEventListener("click",()=>setTheme(document.documentElement.dataset.theme==="dark"?"light":"dark"));const menu=$("#menu-btn"),nav=$("#nav-links");if(menu&&nav)menu.addEventListener("click",()=>{const open=nav.classList.toggle("open");menu.setAttribute("aria-expanded",String(open))});document.addEventListener("keydown",e=>{if(e.key==="/"&&!/INPUT|TEXTAREA/.test(document.activeElement?.tagName||"")){$("#search")?.focus();e.preventDefault()}if(e.key==="Escape"&&nav?.classList.contains("open")){nav.classList.remove("open");menu?.setAttribute("aria-expanded","false");menu?.focus()}});document.addEventListener("click",e=>{if(menu&&nav?.classList.contains("open")&&!nav.contains(e.target)&&!menu.contains(e.target)){nav.classList.remove("open");menu.setAttribute("aria-expanded","false")}});document.documentElement.classList.add("theme-ready")}/* Toggle floating pill header without waiting for page initialization. */
(function(){
 let queued=false;
 const update=()=>{queued=false;document.documentElement.classList.toggle("header-scrolled",window.scrollY>12)};
 const onScroll=()=>{if(!queued){queued=true;requestAnimationFrame(update)}};
 window.addEventListener("scroll",onScroll,{passive:true});
 window.addEventListener("pageshow",update);
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",update,{once:true});
 update();
})();
window.ShortcutsApp={getItems,getItem,getVersion,getLegacyItem,safeURL,normalize,escape:esc,slug,categories,iconFor,fullURL,formatDate,getFavs,isFav,toggleFav,toast,copy,setTheme,initTheme,$};})();
