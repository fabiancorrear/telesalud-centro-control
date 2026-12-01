/* Telesalud · acceso seguro a datos agregados mediante Supabase; sin claves privadas en este archivo */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const PREF='telesalud-cloud-config-v1';
const safeTemplate=window.telesaludAPI.read();
let sb=null,user=null,revision=null,enabled=false,busy=false,dirty=false,epoch=0,timer=null;
const status=(value,klass='')=>{const e=$('syncStatus');e.textContent=value;e.className='sync-status '+klass};
const note=value=>$('cloudNotice').textContent=value;
const show=(id,on)=>$(id)?.classList.toggle('hidden',!on);
const save=(payload,filename)=>{
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=filename;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1500);
};
const take=()=>window.telesaludAPI.read();
const sdk=async()=>{
 if(window.supabase?.createClient)return;
 await new Promise((resolve,reject)=>{
 const script=document.createElement('script');
 script.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
 script.onload=()=>window.supabase?.createClient?resolve():reject(Error('SDK de Supabase no disponible'));
 script.onerror=()=>reject(Error('No se pudo cargar la librería de Supabase'));
 document.head.appendChild(script);
 });
};
const remote=async()=>{
 const {data,error}=await sb.from('telesalud_state').select('user_id,revision,payload,updated_at').eq('user_id',user.id).maybeSingle();
 if(error)throw error;
 return data;
};
const failure=err=>{
 enabled=false;dirty=true;
 status('⚠ Cambios locales sin sincronizar','error');
 note('La nube no confirmó los cambios: '+(err?.message||String(err))+'. Descarga un respaldo antes de cerrar.');
};
const synced=n=>{
 revision=n;enabled=true;dirty=false;
 status('☁ Sincronizado · versión '+n,'on');
 $('cloudInfo').textContent='Usuario: '+(user.email||'autenticado')+' · Revisión '+n;
 note('Datos sincronizados con la nube. Se guarda un historial de revisiones anteriores.');
};
const flush=async()=>{
 if(!enabled||!sb||!user||busy)return;
 busy=true;
 const before=revision,version=epoch,payload=take();
 status('☁ Guardando cambios…');
 try{
 const {data,error}=await sb.from('telesalud_state')
 .update({payload,revision:before+1}).eq('user_id',user.id).eq('revision',before)
 .select('revision').maybeSingle();
 if(error)throw error;
 if(!data)throw Error('Otra sesión cambió la revisión. Descarga tu respaldo antes de cargar la versión remota.');
 revision=data.revision;
 dirty=epoch!==version;
 status('☁ Sincronizado · versión '+revision,'on');
 if(!dirty)note('Guardado confirmado en la nube · revisión '+revision);
 }catch(err){failure(err)}
 finally{
 busy=false;
 if(dirty&&enabled){clearTimeout(timer);timer=setTimeout(flush,550)}
 }
};
const connected=async()=>{
 const row=await remote();
 show('cloudAuth',false);show('cloudReady',true);
 revision=row?.revision??null;
 $('cloudInfo').textContent='Usuario: '+(user.email||'autenticado')+' · '+(row?'Hay datos guardados':'No hay datos en la nube');
 if(row?.payload){
   window.telesaludAPI.load(row.payload);
   document.body.classList.remove('needs-auth');
   synced(row.revision);
   note('Se cargaron tus datos guardados desde Supabase. Los cambios futuros se sincronizarán.');
 }else{
   enabled=false;
   status('☁ Cuenta lista · falta importar respaldo');
   note('Importa el respaldo privado inicial desde Restaurar respaldo completo y después pulsa Subir mis datos locales.');
 }
};
const connect=async()=>{
 const url=$('cloudUrl').value.trim().replace(/\/$/,'');
 const key=$('cloudKey').value.trim();
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url))return note('Introduce la URL del proyecto Supabase (https://...supabase.co).');
 if(key.length<20||/service_role|secret/i.test(key))return note('Introduce únicamente la clave pública anon o publishable; nunca una clave secreta.');
 status('☁ Conectando…');
 try{
 await sdk();
 sb=window.supabase.createClient(url,key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
 localStorage.setItem(PREF,JSON.stringify({url,key}));
 const response=await sb.auth.getUser();
 user=response.data?.user||null;
 show('cloudAuth',!user);show('cloudReady',!!user);
 if(user)await connected();
 else{enabled=false;status('☁ Configuración lista · inicia sesión');note('Inicia sesión con tu cuenta Supabase para acceder a tus registros.')}
 }catch(err){sb=null;status('No conectado','error');note('Error al conectar: '+err.message)}
};
const authenticate=async signup=>{
 if(!sb)return note('Configura primero la URL y la clave pública.');
 const email=$('cloudEmail').value.trim(),password=$('cloudPassword').value;
 if(!/^\S+@\S+\.\S+$/.test(email)||password.length<10)return note('Correo válido y contraseña de al menos 10 caracteres.');
 try{
 const result=signup?await sb.auth.signUp({email,password}):await sb.auth.signInWithPassword({email,password});
 if(result.error)throw result.error;
 $('cloudPassword').value='';
 user=result.data.session?.user||null;
 if(!user)return note('Verifica el correo de confirmación y después inicia sesión.');
 await connected();
 }catch(err){note('Error de acceso: '+err.message)}
};
const upload=async()=>{
 if(!user||busy)return note('Inicia sesión antes de subir datos.');
 if(document.body.classList.contains('needs-auth'))return note('Primero restaura el respaldo privado inicial; la plantilla vacía no debe subirse.');
 if(!confirm('¿Subir a Supabase los datos que ves en este dispositivo?'))return;
 busy=true;
 try{
 const row=await remote(),payload=take();
 if(row){
  if(!confirm('Hay una versión #'+row.revision+' en la nube. ¿Reemplazarla por tus datos locales? El sistema conservará una revisión anterior.'))return;
  const {data,error}=await sb.from('telesalud_state').update({payload,revision:row.revision+1})
    .eq('user_id',user.id).eq('revision',row.revision).select('revision').maybeSingle();
  if(error)throw error;
  if(!data)throw Error('Hubo cambios simultáneos. Recarga desde la nube.');
  synced(data.revision);
 }else{
  const {data,error}=await sb.from('telesalud_state').insert({user_id:user.id,revision:1,payload}).select('revision').single();
  if(error)throw error;
  synced(data.revision);
 }
 }catch(err){failure(err)}
 finally{busy=false}
};
const load=async()=>{
 if(!user)return note('Inicia sesión primero.');
 try{
 const row=await remote();
 if(!row)return note('Aún no existen datos guardados en Supabase.');
 if(!confirm('¿Reemplazar los registros locales por el respaldo de la nube?'))return;
 save({exportedAt:new Date().toISOString(),...take()},'telesalud-previo-a-carga.json');
 window.telesaludAPI.load(row.payload);
 document.body.classList.remove('needs-auth');
 synced(row.revision);
 }catch(err){failure(err)}
};
const history=async()=>{
 if(!user)return;
 try{
 const {data,error}=await sb.from('telesalud_state_history').select('revision,saved_at')
   .eq('user_id',user.id).order('revision',{ascending:false}).limit(50);
 if(error)throw error;
 const target=$('cloudVersions');target.replaceChildren();
 if(!data?.length){target.textContent='Aún no hay revisiones anteriores.';return}
 for(const entry of data){
 const row=document.createElement('div');row.className='statline';
 const title=document.createElement('span');title.textContent='Versión '+entry.revision+' · '+new Date(entry.saved_at).toLocaleString('es-CL');
 const button=document.createElement('button');button.textContent='Descargar respaldo';
 button.onclick=async()=>{
 const result=await sb.from('telesalud_state_history').select('payload')
 .eq('user_id',user.id).eq('revision',entry.revision).single();
 if(result.error){note(result.error.message);return}
 save({exportedAt:new Date().toISOString(),revision:entry.revision,...result.data.payload},'telesalud-version-'+entry.revision+'.json');
 };
 row.append(title,button);target.append(row);
 }
 }catch(err){note('No fue posible consultar el historial: '+err.message)}
};
window.addEventListener('telesalud:changed',()=>{
 epoch++;dirty=true;
 if(!enabled){status('⚠ Cambios locales no sincronizados','error');return}
 clearTimeout(timer);timer=setTimeout(flush,850);
});
$('cloudBtn').onclick=()=>show('cloudPanel',true);
$('cloudClose').onclick=()=>show('cloudPanel',false);
$('cloudConnect').onclick=connect;
$('cloudLogin').onclick=()=>authenticate(false);
$('cloudRegister').onclick=()=>authenticate(true);
$('cloudUpload').onclick=upload;
$('cloudLoad').onclick=load;
$('cloudHistory').onclick=history;
$('cloudSignOut').onclick=async()=>{
 clearTimeout(timer);enabled=false;user=null;revision=null;
 if(sb)await sb.auth.signOut();
 window.telesaludAPI.load(safeTemplate);
 document.body.classList.add('needs-auth');
 show('cloudReady',false);show('cloudAuth',true);
 status('Sesión cerrada','');
 note('Sesión cerrada. Los datos en la nube permanecen protegidos.');
};
$('exportAllBtn').onclick=()=>save({exportedAt:new Date().toISOString(),...take()},'telesalud-respaldo-completo.json');
const importButton=document.createElement('button');importButton.type='button';importButton.textContent='↑ Restaurar respaldo completo';
const input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.hidden=true;
$('exportAllBtn').after(importButton,input);
importButton.onclick=()=>input.click();
input.onchange=async()=>{
 try{
 const file=input.files?.[0];if(!file)return;
 const content=JSON.parse(await file.text());
 if(!confirm('¿Importar el respaldo privado en este dispositivo?'))return;
 window.telesaludAPI.load(content);
 document.body.classList.remove('needs-auth');
 enabled=false;dirty=true;
 status('⚠ Respaldo restaurado · falta subir a la nube','error');
 note('El respaldo quedó cargado localmente. Pulsa Subir mis datos locales para sincronizarlo.');
 }catch(err){note('No se pudo restaurar el respaldo: '+err.message)}
 finally{input.value=''}
};
try{const config=JSON.parse(localStorage.getItem(PREF));if(config?.url&&config?.key){$('cloudUrl').value=config.url;$('cloudKey').value=config.key;connect()}}catch(e){note('Configura la nube para comenzar.')}
})();
