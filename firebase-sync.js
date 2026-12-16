/* Telesalud-VH | Firebase Authentication + Cloud Firestore
 * El objeto firebaseConfig es público. NO incluir credenciales de servidor.
 * Datos: workspaces/vistahermosa, acceso: access/{uid} (creado desde Firebase Console).
 */
(() => {
"use strict";
const CONFIG = Object.freeze({
  apiKey:"AIzaSyBGM_wLgX_VeRvlooh02tLGF2s5CVIMKis",
  authDomain:"telesalud-vh.firebaseapp.com",
  projectId:"telesalud-vh",
  storageBucket:"telesalud-vh.firebasestorage.app",
  messagingSenderId:"301976115079",
  appId:"1:301976115079:web:bc906ad232aa07c7962522"
});
const $=id=>document.getElementById(id);
const notice=m=>{const e=$("cloudNotice");if(e)e.textContent=m};
const status=(m,t="")=>{const e=$("syncStatus");e.textContent=m;e.className="sync-status "+t};
const visible=(id,v)=>$(id)?.classList.toggle("hidden",!v);
const gate=v=>document.body.classList.toggle("needs-auth",v);
const initial=window.telesaludAPI.read();
let auth,db,currentUser=null,unsubscribe=null,version=null,active=false,dirty=false,
  saving=false,conflict=false,epoch=0,timer=null,ignoreFirst=false,requestId=0;
const bytes=x=>new TextEncoder().encode(JSON.stringify(x)).length;
function validate(p){
  if(!p||p.schemaVersion!==1||!Array.isArray(p.operational?.snapshots)||!p.operational.snapshots.length||
     !p.operational.other||!p.demand?.demand||!p.demand?.management||!Array.isArray(p.months))
    throw Error("JSON inválido: falta algún componente del respaldo completo (schemaVersion 1).");
  if(!p.operational.snapshots.every(s=>/^\d{4}-\d\d-\d\d$/.test(s.date)&&s.revision?.length===11&&s.agenda?.length===11))
    throw Error("El respaldo contiene cortes operativos inválidos.");
  if(bytes(p)>850000)throw Error("El respaldo excede el tamaño seguro para un documento de Firestore.");
  return structuredClone(p);
}
// Firestore no admite listas dentro de listas. El JSON local mantiene las parejas originales.
function toCloud(p){
  return {...p,months:p.months.map(([month,total])=>({month,total}))};
}
function fromCloud(p){
  return validate({...p,months:p.months.map(row=>Array.isArray(row)?row:[row.month,row.total])});
}
function download(p,name){
  const u=URL.createObjectURL(new Blob([JSON.stringify(p,null,2)],{type:"application/json"}));
  const a=document.createElement("a");a.href=u;a.download=name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(u),2000);
}
const pack=()=>validate(window.telesaludAPI.read());
const backup=n=>download({exportedAt:new Date().toISOString(),...pack()},"Telesalud-VH-"+n+".json");
const state=()=>db.collection("workspaces").doc("vistahermosa");
const info=()=>{$("cloudInfo").textContent="Sesión: "+(currentUser?.email||"autorizada")+" · versión "+(version??"sin importar")};
function stop(err,isConflict=false){
  active=false;conflict=isConflict;dirty=true;clearTimeout(timer);
  status(isConflict?"⚠ Conflicto: conservar respaldo local":"⚠ Cambios sin confirmar","error");
  notice((err?.message||String(err))+". Descarga un respaldo antes de cerrar o actualizar.");
}
function endListener(){if(unsubscribe){unsubscribe();unsubscribe=null}}
function receive(doc){
  if(doc.metadata.hasPendingWrites)return;
  if(!doc.exists){
    if(doc.metadata.fromCache || !currentUser)return;
    if(!dirty){
      version=null;active=false;info();gate(false);
      status("☁ Sin datos en Firebase · carga inicial pendiente");
      notice("Tu cuenta está autorizada. Puedes cerrar este panel para explorar el dashboard vacío. Para cargar datos, usa «Restaurar JSON privado» y luego «Carga inicial a Firebase».");
    }
    return;
  }
  const d=doc.data();if(!Number.isInteger(d.revision)||!d.payload)return stop(Error("Documento remoto incompatible"));
  if(saving)return;
  if(dirty){if(version!==null&&d.revision!==version)stop(Error("Otro dispositivo actualizó el registro a versión "+d.revision),true);return;}
  if(active&&version===d.revision)return;
  try{
    const p=fromCloud(d.payload);
    window.telesaludAPI.load(p);
    version=d.revision;active=true;conflict=false;gate(false);info();
    status("☁ Sincronizado · versión "+version,"on");
    notice("Conexión en tiempo real activa. Las modificaciones de otros dispositivos se actualizarán automáticamente.");
  }catch(e){stop(e)}
}
function listen(){
  endListener();
  unsubscribe=state().onSnapshot({includeMetadataChanges:true},receive,err=>{
    active=false;status("⚠ Firestore sin conexión o permiso","error");
    notice(err.message+". Revisa la base Firestore, las reglas y la autorización access/UID.");
  });
}
async function save(){
  if(!active||!currentUser||!dirty||saving||conflict)return;
  saving=true;clearTimeout(timer);
  const captured=epoch,prior=version;
  let p;
  try{p=pack()}catch(e){saving=false;return stop(e)}
  status("☁ Guardando cambios…");
  try{
    const next=await db.runTransaction(async tx=>{
      const ref=state(),before=await tx.get(ref);
      if(!before.exists||before.data().revision!==prior)throw Error("Conflicto de edición: el registro cambió en otro dispositivo.");
      const rev=prior+1;
      const hist=ref.collection("history").doc(String(prior).padStart(10,"0"));
      tx.set(hist,{revision:prior,payload:before.data().payload,savedAt:firebase.firestore.FieldValue.serverTimestamp(),savedBy:currentUser.uid});
      tx.update(ref,{revision:rev,payload:toCloud(p),updatedAt:firebase.firestore.FieldValue.serverTimestamp(),updatedBy:currentUser.uid});
      return rev;
    });
    version=next;dirty=epoch!==captured;
    if(!dirty){active=true;status("☁ Guardado · versión "+next,"on");notice("Cambios confirmados en Firebase.");}
  }catch(e){stop(e,/conflicto|permission-denied|already-exists/i.test(e.message))}
  finally{saving=false;if(active&&dirty&&!conflict)timer=setTimeout(save,900)}
}
async function uploadInitial(){
  if(!currentUser||saving)return notice("Inicia sesión primero.");
  if(!dirty)return notice("Primero restaura el respaldo histórico privado; no se subirá una plantilla vacía.");
  let p;try{p=pack()}catch(e){return notice(e.message)}
  if(!confirm("¿Subir por primera vez este respaldo a Firestore? No se sobrescribirá un respaldo remoto existente."))return;
  saving=true;
  try{
    await db.runTransaction(async tx=>{
      const ref=state(),old=await tx.get(ref);
      if(old.exists)throw Error("Ya existe información en la nube. No se sobrescribió. Usa «Recargar desde Firebase».");
      tx.set(ref,{revision:1,payload:toCloud(p),updatedAt:firebase.firestore.FieldValue.serverTimestamp(),updatedBy:currentUser.uid});
    });
    version=1;active=true;dirty=false;conflict=false;gate(false);info();
    status("☁ Respaldo inicial guardado · versión 1","on");
    notice("Carga inicial confirmada. Los próximos cambios se sincronizarán automáticamente.");
  }catch(e){stop(e)}
  finally{saving=false}
}
async function reload(){
  if(!currentUser)return notice("Debes iniciar sesión.");
  if(dirty){if(!confirm("Hay cambios locales. Se descargará un respaldo antes de recuperar la nube. ¿Continuar?"))return;backup("antes-de-recargar")}
  try{
    const doc=await state().get({source:"server"});
    if(!doc.exists)return notice("Aún no hay respaldo inicial en Firebase.");
    const p=fromCloud(doc.data().payload);window.telesaludAPI.load(p);
    version=doc.data().revision;dirty=false;conflict=false;active=true;gate(false);info();
    status("☁ Sincronizado · versión "+version,"on");notice("Datos cargados desde Firebase.");
  }catch(e){notice("No se pudo recuperar la nube: "+e.message)}
}
async function history(){
  if(!currentUser)return;
  const box=$("cloudVersions");box.textContent="Cargando versiones…";
  try{
    const result=await state().collection("history").orderBy("revision","desc").limit(30).get();
    box.replaceChildren();
    if(result.empty){box.textContent="No hay revisiones anteriores.";return}
    result.forEach(x=>{
      const row=document.createElement("div"),label=document.createElement("span"),btn=document.createElement("button");
      row.className="statline";label.textContent="Versión "+x.data().revision;
      btn.textContent="Descargar JSON";btn.onclick=()=>download(fromCloud(x.data().payload),"Telesalud-VH-version-"+x.data().revision+".json");
      row.append(label,btn);box.append(row);
    });
  }catch(e){box.textContent="Error: "+e.message}
}
function updateAuthUI(signed){
  visible("cloudAuth",!signed);visible("cloudReady",signed);
  $("cloudSignOut").disabled=!signed;
}
async function authorizedUser(u){
  const doc=await db.collection("access").doc(u.uid).get({source:"server"});
  if(!doc.exists||doc.data().active!==true)throw Error("Usuario sin autorización. En Firestore crea access/"+u.uid+" con campo active=true (booleano).");
}
async function googleLogin(){
  const button=$("cloudGoogle"),label=button.querySelector("span");
  button.disabled=$("cloudLogin").disabled=true;
  label.textContent="Conectando con Google…";
  notice("Elige tu cuenta en la ventana de Google.");
  try{
    const provider=new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({prompt:"select_account"});
    await auth.signInWithPopup(provider);
    $("cloudPassword").value="";
  }catch(e){
    const messages={
      "auth/popup-blocked":"Permite las ventanas emergentes para este sitio y vuelve a intentarlo.",
      "auth/popup-closed-by-user":"Se cerró la ventana de Google. Puedes volver a intentarlo.",
      "auth/unauthorized-domain":"El administrador debe autorizar este dominio en Firebase Authentication.",
      "auth/operation-not-allowed":"El acceso con Google no está habilitado en Firebase.",
      "auth/network-request-failed":"Revisa tu conexión y vuelve a intentarlo.",
      "auth/account-exists-with-different-credential":"Esta cuenta usa otro método de acceso. Prueba con correo y contraseña."
    };
    notice(messages[e.code]||"No se pudo acceder con Google. Inténtalo de nuevo.");
  }finally{
    label.textContent="Acceder con Google";
    button.disabled=$("cloudLogin").disabled=false;
  }
}
async function login(){
  const email=$("cloudEmail").value.trim(),pass=$("cloudPassword").value;
  if(!email||!pass)return notice("Escribe tu correo y contraseña de Firebase Authentication.");
  try{await auth.signInWithEmailAndPassword(email,pass);$("cloudPassword").value=""}
  catch(e){notice("No se pudo iniciar sesión: "+e.message)}
}
function restore(){
  if(!currentUser)return notice("Inicia sesión antes de importar datos privados.");
  const input=document.createElement("input");input.type="file";input.accept=".json,application/json";
  input.onchange=async()=>{
    try{
      const file=input.files?.[0];if(!file)return;
      const p=validate(JSON.parse(await file.text()));
      const existing=await state().get({source:"server"});
      if(existing.exists)return notice("Ya hay datos en la nube. La importación inicial se bloqueó para evitar sobrescribirlos.");
      if(!confirm("¿Cargar este respaldo en el navegador antes de subirlo a Firebase?"))return;
      window.telesaludAPI.load(p);dirty=true;active=false;conflict=false;gate(false);
      status("⚠ Respaldo local: falta subirlo","error");
      notice("JSON restaurado. Ahora pulsa «Carga inicial a Firebase».");
    }catch(e){notice("Error al importar: "+e.message)}
  };
  input.hidden=true;
  input.addEventListener("cancel",()=>input.remove(),{once:true});
  input.addEventListener("change",()=>input.remove(),{once:true});
  document.body.append(input);
  input.click();
}
async function loadSdk(){
  const paths=["firebase-app-compat.js","firebase-auth-compat.js","firebase-firestore-compat.js"];
  for(const file of paths)await new Promise((resolve,reject)=>{
    const s=document.createElement("script");
    s.src="https://www.gstatic.com/firebasejs/11.10.0/"+file;
    s.onload=resolve;s.onerror=()=>reject(Error("No se pudo cargar "+file));
    document.head.append(s);
  });
}
function bind(){
  $("cloudBtn").onclick=()=>visible("cloudPanel",true);
  $("cloudClose").onclick=()=>visible("cloudPanel",false);
  $("cloudGoogle").onclick=googleLogin;
  $("cloudLogin").onclick=login;
  $("cloudSignOut").onclick=async()=>{
    if(dirty){if(!confirm("Hay cambios sin sincronizar. Se descargará un respaldo. ¿Cerrar sesión?"))return;backup("antes-de-salir")}
    clearTimeout(timer);endListener();await auth.signOut();
  };
  $("cloudLoad").onclick=reload;$("cloudUpload").onclick=uploadInitial;
  $("cloudHistory").onclick=history;
  $("exportAllBtn").onclick=()=>backup("completo");
  const importBtn=document.createElement("button");
  importBtn.type="button";importBtn.textContent="↑ Restaurar JSON privado";
  $("exportAllBtn").after(importBtn);importBtn.onclick=restore;
  window.addEventListener("telesalud:changed",()=>{
    epoch++;dirty=true;
    if(!currentUser){status("⚠ Sin sesión autorizada","error");return}
    if(conflict){status("⚠ Conflicto: descarga un respaldo","error");return}
    if(active){clearTimeout(timer);timer=setTimeout(save,800)}
    else status("⚠ Cambios locales: aún sin subir","error");
  });
}
async function main(){
  bind();gate(true);visible("cloudPanel",true);
  status("☁ Conectando con Firebase…");
  try{
    await loadSdk();
    const app=firebase.apps.length?firebase.app():firebase.initializeApp(CONFIG);
    auth=app.auth();db=app.firestore();
    auth.onAuthStateChanged(async u=>{
      const myRequest=++requestId;
      clearTimeout(timer);endListener();currentUser=u;active=false;version=null;dirty=false;conflict=false;
      updateAuthUI(!!u);
      visible("cloudReady",false);
      $("cloudGoogle").disabled=false;
      if(!u){
        window.telesaludAPI.load(initial);gate(true);
        status("☁ Firebase conectado · inicia sesión");
        notice("Si tu cuenta aún no tiene acceso, solicita autorización al administrador.");
        return;
      }
      gate(true);status("☁ Verificando permisos…");
      try{
        await authorizedUser(u);if(myRequest!==requestId)return;
        visible("cloudReady",true);
        notice("Acceso autorizado. Consultando datos del centro de control…");info();listen();
      }catch(e){if(myRequest===requestId){status("⚠ Acceso no autorizado","error");notice(e.message)}}
    },err=>{status("⚠ Error de autenticación","error");notice(err.message)});
  }catch(e){status("⚠ Firebase no disponible","error");notice("No se pudo iniciar Firebase: "+e.message)}
}
main();
})();
