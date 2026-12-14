// Private server state. No browser-wide storage or cross-account cache.
const defaults={done:{},flag:{},notes:{},open:{},start:null,tab:"plan",w:0,d:0,map:"code",entries:{}};
let state=Object.assign({},defaults,BOOT.state);
let version=BOOT.version, dirty=false, saving=false, blocked=false, timer;
function syncStatus(text){const el=document.getElementById("syncStatus");if(el)el.textContent=text;}
async function flushState(){
  if(saving||!dirty||blocked)return;
  clearTimeout(timer);saving=true;dirty=false;syncStatus("Saving…");
  try{
    const response=await fetch("/api/state",{method:"PUT",headers:{"Content-Type":"application/json","X-CSRF-Token":BOOT.csrf},body:JSON.stringify({state,version})});
    if(!response.ok){
      if(response.status===409||response.status===401||response.status===403)blocked=true;
      throw Error(response.status===409?"Conflict: export your changes, then reload":response.status===401||response.status===403?"Session expired: export changes, sign in again":"Save failed — retry");
    }
    version=(await response.json()).version;syncStatus("Saved");
  }catch(err){dirty=true;syncStatus(err.message||"Save failed — retry");}
  finally{saving=false;if(dirty&&!blocked&&navigator.onLine) { /* Do not loop on persistent errors. User can retry. */ }}
  if(!dirty)return;
  // A new edit may have arrived during a successful request.
}
const store={set(){dirty=true;syncStatus("Unsaved changes");clearTimeout(timer);timer=setTimeout(async()=>{await flushState();if(dirty&&!blocked&&!saving&&document.getElementById("syncStatus")?.textContent==="Saved")await flushState()},500)}};
window.addEventListener("beforeunload",e=>{if(dirty||saving){e.preventDefault();e.returnValue=""}});
window.addEventListener("online",()=>{if(!blocked)flushState()});
