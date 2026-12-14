// Server is the source of truth; optimistic versioning prevents stale overwrites.
const defaults={done:{},flag:{},notes:{},open:{},start:null,tab:"plan",w:0,d:0,map:"code",entries:{}};
let state=Object.assign({},defaults,BOOT.state);
let version=BOOT.version,dirty=false,saving=false,blocked=false,timer;
function syncStatus(text){const el=document.getElementById("syncStatus");if(el)el.textContent=text;}
async function flushState(){
  if(saving||!dirty||blocked)return;
  clearTimeout(timer);saving=true;dirty=false;syncStatus("Saving…");
  let ok=false;
  try{
    const response=await fetch("/api/state",{method:"PUT",headers:{"Content-Type":"application/json","X-CSRF-Token":BOOT.csrf},body:JSON.stringify({state,version})});
    if(!response.ok){
      if([409,401,403].includes(response.status))blocked=true;
      throw Error(response.status===409?"Conflict: export your changes, then reload":[401,403].includes(response.status)?"Session expired: export changes, sign in again":"Save failed — retry");
    }
    version=(await response.json()).version;ok=true;syncStatus(dirty?"Unsaved changes":"Saved");
  }catch(err){dirty=true;syncStatus(err.message||"Save failed — retry");}
  finally{saving=false;}
  if(ok&&dirty&&!blocked)await flushState();
}
const store={set(){dirty=true;if(blocked){syncStatus("Sync blocked — export changes before reloading");return}syncStatus("Unsaved changes");clearTimeout(timer);timer=setTimeout(flushState,500)}};
window.addEventListener("beforeunload",e=>{if(dirty||saving){e.preventDefault();e.returnValue=""}});
window.addEventListener("online",()=>{if(!blocked)flushState()});
