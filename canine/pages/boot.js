// Register before mounting the editor. Avoid reloading an edited page.
let edited=false;
addEventListener('input',()=>{edited=true},{once:true});
function isolate(){
  if(!edited && !crossOriginIsolated && navigator.serviceWorker.controller &&
      !sessionStorage.getItem('wb-coi-reloaded')){
    sessionStorage.setItem('wb-coi-reloaded','1');
    location.reload();
  }
}
window.coi={coepCredentialless:()=>false,doReload:isolate,quiet:true};
if(window.crossOriginIsolated)sessionStorage.removeItem('wb-coi-reloaded');
else if(navigator.serviceWorker){
  navigator.serviceWorker.addEventListener('controllerchange',isolate,{once:true});
  navigator.serviceWorker.ready.then(isolate);
}
