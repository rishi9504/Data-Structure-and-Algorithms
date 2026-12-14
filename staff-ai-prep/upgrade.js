// V2 views extend the existing curriculum instead of replacing it.
const oldRender=render;
const tabsV2=[["todayReview","Due reviews"],["academy","AI & LLD"],["cases","Design cases"],["labs","Engineering lab"],["portfolio","Portfolio"],["myNotes","My notes"],["mastery","Mastery"]];
let category="AI fundamentals",queryV2="",openV2=new Set();
const entryMap=()=>state.entries||(state.entries={});
const getEntry=id=>Object.hasOwn(entryMap(),id)?entryMap()[id]:{};
function setEntry(id,title){if(!Object.hasOwn(entryMap(),id))entryMap()[id]={title,notes:"",level:0,history:[]};return entryMap()[id];}
function localDay(d=new Date()){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")}
function dueDate(days){const d=new Date();d.setDate(d.getDate()+days);return localDay(d)}
const levels=["Not studied","Understood","With hints","Independent","Retained"];
const grades=[["Forgot",1,0],["Hard",3,2],["Good",7,3],["Easy",21,4]];
function grade(id,title,rating){
 const item=setEntry(id,title),g=grades[rating];
 const previous=item.level||0;
 item.level=rating===0?1:rating===1?2:rating===2?3:(previous>=3&&item.history?.length?4:3);
 item.due=dueDate(rating===3&&item.level===3?7:g[1]);
 (item.history||(item.history=[])).push({date:localDay(),rating:g[0],level:item.level});
 save();render();
}
const markup=(id,title)=>{const e=getEntry(id);return '<div class="v2task"><details data-v2open="'+esc(id)+'" '+(openV2.has(id)?"open":"")+'><summary>My notes &amp; mastery · '+esc(levels[e.level||0])+(e.notes?" · note saved":"")+'</summary><textarea class="v2notes" maxlength="15000" data-v2note="'+esc(id)+'" data-v2title="'+esc(title)+'" placeholder="Personal notes, code, mistakes, architecture decisions…">'+esc(e.notes||"")+'</textarea><div class="v2review">'+levels.map((l,i)=>'<button class="btn" data-v2level="'+i+'" data-v2id="'+esc(id)+'" data-v2title="'+esc(title)+'" aria-pressed="'+((e.level||0)===i)+'">'+l+'</button>').join("")+'</div><div class="v2review"><span class="v2meta">Recall result:</span>'+grades.map((g,i)=>'<button class="btn" data-v2grade="'+i+'" data-v2id="'+esc(id)+'" data-v2title="'+esc(title)+'">'+g[0]+'</button>').join("")+'</div><div class="v2meta">'+(e.due?"Next review "+esc(e.due)+" · ":"")+(e.history?.length||0)+' attempts</div></details></div>'};
function taskIdentity(wi,di,tk,it){
 const o=dayObj(wi,di)[tk];
 if(it.p&&it.p.s!=="neetcode-150")return ["problem:"+it.p.s,it.p.n];
 if(it.id==="L"){const nf=noteFor(tk,wi,di);if(nf)return ["topic:"+tk+":"+nf.key,nf.n.t];}
 return ["task:"+iid(wi,di,tk,it.id),it.p?it.p.n:o.h+" — "+it.t.slice(0,100)];
}
function allEntries(){
 const map=new Map();
 const add=(id,title,detail,recall,loc)=>{if(!map.has(id))map.set(id,{id,title,detail,recall,loc})};
 DAYS.forEach(({wi,di})=>TRACKS.forEach(tr=>items(wi,di,tr.k).forEach(it=>{const [id,title]=taskIdentity(wi,di,tr.k,it);add(id,title,it.p?"Solve from a blank file. State pattern, invariant, complexity and tests.":dayObj(wi,di)[tr.k].n,"Explain without notes, then verify.",{wi,di});})));
 for(const [name,rows] of Object.entries(EXTRA))rows.forEach((r,i)=>add("extra:"+name+":"+i,r[0],r[1],r[2],null));
 CASES.forEach((r,i)=>add("case:"+i,r[0],r.slice(1,5).join("\n"),r[5],null));
 return map;
}
const catalog=allEntries();
function noteCard(id,title,body,prompt){return '<article class="v2card"><h3>'+esc(title)+'</h3><p>'+esc(body)+'</p><details><summary>Active recall challenge</summary><p>'+esc(prompt)+'</p></details>'+markup(id,title)+'</article>'}
function view(title,body){return '<main class="v2wrap"><h2>'+esc(title)+'</h2>'+body+'</main>'}
function rowList(name){return (EXTRA[name]||[]).map((r,i)=>noteCard("extra:"+name+":"+i,...r)).join("")}
function renderV2(){
 const tab=state.tab,entries=entryMap(),now=localDay();
 if(tab==="academy")return view("AI & low-level design",'<p>Rotate these modules into existing study blocks; do not add them all on top of the 150-minute day.</p><div class="v2nav">'+["AI fundamentals","Agentic AI","AI evaluation","Low-level design"].map(n=>'<button class="btn" data-v2category="'+esc(n)+'" '+(n===category?'aria-pressed="true"':'')+'>'+esc(n)+'</button>').join("")+'</div>'+rowList(category));
 if(tab==="labs")return view("Engineering lab",'<p>Time-box small implementations; first attempt without AI-generated code, then use AI to review. Save code and test findings as notes.</p>'+rowList("Engineering labs"));
 if(tab==="portfolio")return view("My engineering portfolio",'<p>Write only sanitized information. Prepare 2-, 5- and 15-minute explanations, real metrics, alternatives and lessons.</p>'+rowList("Portfolio"));
 if(tab==="cases")return view("System design case studies",'<p>Reference outlines, not exhaustive designs. Attempt the architecture first; expand the reference afterward.</p>'+CASES.map((r,i)=>'<article class="v2card"><h3>'+esc(r[0])+'</h3><details><summary>Reference design and follow-ups</summary>'+["Scope and scale","Architecture","API and data model","Deep dives","Interview probes"].map((h,j)=>'<h4>'+h+'</h4><p>'+esc(r[j+1])+'</p>').join("")+'</details>'+markup("case:"+i,r[0])+'</article>').join(""));
 if(tab==="todayReview"){
   const due=Object.entries(entries).filter(([id,e])=>e.due&&e.due<=now).sort((a,b)=>a[1].due.localeCompare(b[1].due));
   return view("Due reviews",'<p>'+due.length+' due or overdue · review from memory, then rate the result. Schedules are based on actual attempts.</p>'+ (due.length?due.map(([id,e])=>{const c=catalog.get(id);return '<article class="v2card"><h3>'+esc(e.title||id)+'</h3><p>'+esc(c?.recall||"Explain or implement from memory.")+'</p>'+(c?.loc?'<button class="btn" data-v2jump="'+c.loc.wi+'.'+c.loc.di+'">Open original lesson</button>':"")+(c?'<details><summary>Reveal reference hint</summary><p>'+esc(c.detail)+'</p></details>':"")+markup(id,e.title||id)+'</article>'}).join(""):'<p>Nothing due. Rate a studied topic or coding problem to schedule its first review.</p>'));
 }
 if(tab==="myNotes"){
  const q=queryV2.toLowerCase(),all=Object.entries(entries).filter(([id,e])=>e.notes&&((e.title||id)+" "+e.notes).toLowerCase().includes(q));
  return view("My notes",'<input class="v2search" id="v2search" placeholder="Search notes and code" value="'+esc(queryV2)+'"><p>'+all.length+' matching notes</p>'+all.map(([id,e])=>'<article class="v2card"><h3>'+esc(e.title||id)+'</h3>'+markup(id,e.title||id)+'</article>').join(""));
 }
 if(tab==="mastery"){
  let bins=[0,0,0,0,0];catalog.forEach((c,id)=>bins[getEntry(id).level||0]++);
  const percent=Math.round(bins.reduce((n,c,i)=>n+c*i,0)/(Math.max(catalog.size,1)*4)*100);
  return view("Mastery dashboard",'<p>Weighted mastery: <b>'+percent+'%</b> across '+catalog.size+' unique study items. This is self-assessed, not an interview score.</p>'+bins.map((n,i)=>'<div class="v2card"><b>'+levels[i]+'</b> · '+n+'<div class="pbar"><i style="width:'+100*n/Math.max(catalog.size,1)+'%"></i></div></div>').join("")+'<p>Mark retained only after independent spaced recall or a variation. Use original Overview for checklist completion.</p>');
 }
}
function decorate(){
 const header=document.querySelector("header");
 if(!document.getElementById("accountBar")){
  const bar=document.createElement("div");bar.id="accountBar";
  bar.innerHTML='<b>'+esc(BOOT.username)+'</b><span id="syncStatus">'+(dirty?"Unsaved changes":"Saved")+'</span><button class="btn" id="v2retry">Save now</button><button class="btn" id="v2export">Export JSON</button><label class="btn">Import JSON<input id="v2import" type="file" accept=".json,application/json" hidden></label><form method="post" action="/logout" id="v2logout"><input type="hidden" name="csrf" value="'+esc(BOOT.csrf)+'"><button class="btn">Sign out</button></form>';
  header.appendChild(bar);
 }
 const nav=document.getElementById("tabs");
 nav.insertAdjacentHTML("beforeend",tabsV2.map(([k,n])=>'<button data-v2tab="'+k+'" class="'+(state.tab===k?"on":"")+'">'+n+'</button>').join(""));
 if(state.tab==="plan"){
  const wi=state.w,di=state.d;
  document.querySelectorAll(".grid > section.card").forEach((section,i)=>{
   const tr=TRACKS[i];if(!tr)return;
   section.querySelectorAll(".items li").forEach((li,j)=>{const it=items(wi,di,tr.k)[j];if(!it)return;const [id,title]=taskIdentity(wi,di,tr.k,it);const el=document.createElement("div");el.style.width="100%";el.innerHTML=markup(id,title);li.appendChild(el)});
  });
  const main=document.querySelector("main"),rec=WEEK_EXTRA[wi];if(main&&rec){const r=EXTRA[rec[0]][rec[1]];main.insertAdjacentHTML("beforeend",'<section class="v2card"><h3>Weekly AI / engineering focus</h3><p>Replace part of an existing study block with this topic.</p>'+noteCard("extra:"+rec[0]+":"+rec[1],...r)+'</section>')}
 }
 if(state.tab==="library"){
  const keys=Object.keys({code:CODE,des:DES,beh:BEH}[lib.tk]).filter(k=>!lib.q||JSON.stringify(({code:CODE,des:DES,beh:BEH}[lib.tk])[k]).toLowerCase().includes(lib.q.toLowerCase()));
  document.querySelectorAll("main > details.nt").forEach((el,i)=>{const k=keys[i];if(k)el.insertAdjacentHTML("beforeend",markup("topic:"+lib.tk+":"+k,({code:CODE,des:DES,beh:BEH}[lib.tk])[k].t))});
 }
 if(state.tab==="revision"){
   document.querySelectorAll(".rcard").forEach((el,i)=>{const h=el.querySelector("h4")?.textContent||"Revision note";const c=[...catalog.values()].find(x=>x.title===h);el.insertAdjacentHTML("beforeend",markup(c?.id||"revision:"+h,h))});
 }
 if(state.tab==="resources"){
   document.querySelectorAll(".ritem").forEach(el=>{const title=el.querySelectorAll("span")[1]?.textContent||el.href;el.insertAdjacentHTML("afterend",markup("resource:"+el.href,title))});
 }
}
render=function(){oldRender();if(tabsV2.some(([k])=>k===state.tab))document.getElementById("app").innerHTML=renderV2();decorate()};
function exportState(){const url=URL.createObjectURL(new Blob([JSON.stringify({schema:2,username:BOOT.username,state},null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="staff-prep-"+BOOT.username+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function cleanImport(input){
 const src=input.state||input;
 if(!src||typeof src!=="object"||Array.isArray(src))throw Error("Invalid backup");
 const obj=v=>v&&typeof v==="object"&&!Array.isArray(v);
 const allowed={...defaults,done:{},flag:{},notes:{},open:{},entries:{},tab:"plan",w:0,d:0};
 if(typeof src.start==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(src.start))allowed.start=src.start;
 for(const k of ["done","flag","open","notes"])if(obj(src[k]))for(const [id,v] of Object.entries(src[k])){
   if(!/^\d+\.\d+\.(code|des|beh)(\.(L|D|P\d+))?$/.test(id))continue;
   if(k==="notes"&&typeof v==="string")allowed[k][id]=v.slice(0,15000);else if(k!=="notes"&&v===1)allowed[k][id]=1;
 }
 if(obj(src.entries))for(const [id,e] of Object.entries(src.entries)){
   if(!obj(e)||!id.includes(":")||id.length>600||["__proto__","constructor","prototype"].includes(id))continue;
   const level=Number.isInteger(e.level)&&e.level>=0&&e.level<=4?e.level:0;
   allowed.entries[id]={title:String(e.title||id).slice(0,500),notes:typeof e.notes==="string"?e.notes.slice(0,15000):"",level,due:typeof e.due==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(e.due)?e.due:null,history:Array.isArray(e.history)?e.history.filter(h=>obj(h)&&typeof h.date==="string"&&grades.some(g=>g[0]===h.rating)).slice(-500).map(h=>({date:h.date.slice(0,10),rating:h.rating})):[]};
 }
 return allowed;
}
document.addEventListener("click",e=>{
 const t=e.target.closest("[data-v2tab],[data-v2category],[data-v2level],[data-v2grade],[data-v2jump],#v2retry,#v2export");if(!t)return;
 if(t.id==="v2retry"){flushState();return}
 if(t.id==="v2export"){exportState();return}
 if(t.dataset.v2tab){state.tab=t.dataset.v2tab;save();render();window.scrollTo(0,0)}
 else if(t.dataset.v2category){category=t.dataset.v2category;render()}
 else if(t.dataset.v2jump){const [w,d]=t.dataset.v2jump.split(".").map(Number);state.tab="plan";state.w=w;state.d=d;save();render()}
 else if(t.dataset.v2level!==undefined){const item=setEntry(t.dataset.v2id,t.dataset.v2title);item.level=+t.dataset.v2level;if(item.level>0&&!item.due)item.due=dueDate(1);if(item.level===0)item.due=null;save();render()}
 else if(t.dataset.v2grade!==undefined)grade(t.dataset.v2id,t.dataset.v2title,+t.dataset.v2grade);
});
document.addEventListener("toggle",e=>{const id=e.target.dataset?.v2open;if(id){if(e.target.open)openV2.add(id);else openV2.delete(id)}},true);
document.addEventListener("input",e=>{
 if(e.target.dataset.v2note){setEntry(e.target.dataset.v2note,e.target.dataset.v2title).notes=e.target.value;save()}
 if(e.target.id==="v2search"){queryV2=e.target.value;const p=e.target.selectionStart;render();const el=document.getElementById("v2search");el.focus();el.setSelectionRange(p,p)}
});
document.addEventListener("change",async e=>{
 if(e.target.id==="v2import"&&e.target.files[0]){
  try{const file=e.target.files[0];if(file.size>3*1024*1024)throw Error("File too large");const input=JSON.parse(await file.text());if(input.username&&input.username!==BOOT.username)throw Error("This backup belongs to another account");const imported=cleanImport(input);if(confirm("Replace your current study data with this backup? Export first if needed.")){state=imported;save();render()}}
  catch(err){alert(err.message)}finally{e.target.value=""}
 }
});
document.addEventListener("submit",e=>{if(e.target.id==="v2logout"&&(dirty||saving)){e.preventDefault();if(saving){alert("A save is still in progress.");return}if(confirm("Unsaved changes. Export JSON first, or discard unsaved changes and sign out?")){dirty=false;clearTimeout(timer);e.target.submit()}}});
render();
