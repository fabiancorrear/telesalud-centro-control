/* Telesalud-VH · Resumen compacto para funcionarios
   Lee el estado del dashboard; no guarda ni modifica datos ni Firestore.
   Sin dependencias externas. */
(function () {
  "use strict";
  const names = ["Matrona","Dental","Medicina","Enfermería","Nutrición","Kinesiología","Terapia ocupacional","Psicólogo","Asistente social","TENS","Podología"];
  const id = x => document.getElementById(x);
  const escapeHTML = x => String(x == null ? "" : x).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const fmt = x => x == null ? "S/D" : Number(x).toLocaleString("es-CL");
  const formatDate = x => x && /^\d{4}-\d\d-\d\d$/.test(x) ? x.substring(8,10)+"."+x.substring(5,7)+"."+x.substring(0,4) : "S/D";
  const prettyDate = x => x ? new Date(x+"T12:00:00").toLocaleDateString("es-CL",{day:"2-digit",month:"long",year:"numeric"}) : "—";
  const monthName = x => x ? new Date(x+"T12:00:00").toLocaleDateString("es-CL",{month:"long",year:"numeric"}).toUpperCase() : "SIN FECHA";
  const sumKnown = rows => rows.reduce((acc,r)=>acc+(Number.isInteger(r.count)&&r.count>=0?r.count:0),0);
  const missingCount = rows => rows.filter(r=>r.count==null).length;
  const own = (o,p) => Object.prototype.hasOwnProperty.call(o,p);
  function buildModel(){
    const all=window.telesaludAPI.read();
    const snapshots=all.operational.snapshots.slice().sort((a,b)=>a.date.localeCompare(b.date));
    const selected=id("fechaCorte")?.value || snapshots[snapshots.length-1]?.date;
    const row=snapshots.find(s=>s.date===selected)||snapshots[snapshots.length-1];
    if(!row)return null;
    const other=all.operational.other||{};
    const prior=snapshots.filter(s=>s.date<row.date).slice(-1)[0]||null;
    return {latest:snapshots.at(-1).date,date:row.date,revision:row.revision,agenda:row.agenda,profiles:other.profiles||[],
      schedule:other.toSchedule||[],pendingClosure:other.pendingClosure,
      previousDifference:other.previousDifference,prior:prior,
      hasNoData:row.revision.every(x=>x.count==null)&&row.agenda.every(x=>x.count==null),
      isSharedOther:row.date!==snapshots[snapshots.length-1].date
    };
  }
  function oldest(rows){
    const dates=rows.filter(r=>r.count>0 && /^\d{4}-\d{2}-\d{2}$/.test(r.oldest) && !isNaN(Date.parse(r.oldest)) && new Date(r.oldest).toISOString().slice(0,10)===r.oldest).map(r=>r.oldest);
    return dates.length?formatDate(dates.sort()[0]):rows.length&&rows.every(r=>r.count===0)?'—':'S/D';
  }
  function elapsed(rows,cut){
    const start=oldest(rows);
    if(start==='—'||start==='S/D')return start;
    const days=(Date.parse(cut)-Date.parse(start.split('.').reverse().join('-')))/86400000;
    return Number.isInteger(days)&&days>=0?days+(days===1?' día':' días'):'S/D';
  }
  const lights=[
    {bg:'#d9f6e6',fg:'#075537',label:'Verde · 0 a 29 días',dot:'🟢'},
    {bg:'#ffedaf',fg:'#704500',label:'Amarillo · 30 a 59 días',dot:'🟡'},
    {bg:'#ffdadf',fg:'#941831',label:'Rojo · 60 días o más',dot:'🔴'}
  ];
  function signal(value){
    if(!/^\d+ días?$/.test(value))return null;
    const n=parseInt(value,10);
    return lights[n>=60?2:n>=30?1:0];
  }
  function ageCell(rows,cut,total=false){
    const value=elapsed(rows,cut),tone=signal(value);
    const style=tone?' style="background-color:'+tone.bg+';color:'+tone.fg+';font-weight:800" title="'+tone.label+'"':' style="background-color:#f2f5f8;color:#536579"';
    return '<td class="rf-age'+(total?' rf-total':'')+'"'+style+'>'+value+'</td>';
  }
  function ageLegend(){
    return '<div class="rf-lights"><strong>Antigüedad</strong>'+lights.map(t=>'<span style="background-color:'+t.bg+';color:'+t.fg+'">'+t.label+'</span>').join('')+'</div>';
  }
  const dated=(rows,cut)=>oldest(rows)+' · '+(signal(elapsed(rows,cut))?.dot||'')+' '+elapsed(rows,cut);
  const aggregate=rows=>missingCount(rows)===rows.length?'S/D':fmt(sumKnown(rows))+(missingCount(rows)?'*':'');
  function numberCell(n){return n==null?'<span class="rf-na">S/D</span>':escapeHTML(fmt(n))}
  function moduleTable(m,type){
    const rows=m[type],title=type==="revision"?"Pendientes de revisar por prestador":"Pendientes de agendar por prestador";
    const total=sumKnown(rows),missing=missingCount(rows),note=missing?"* Total parcial; "+missing+" estamento(s) sin dato.":"Total completo";
    return '<section class="rf-section"><div class="rf-section-title">'+title+'</div>'+
      '<div class="rf-scroll"><table class="rf-table rf-wide"><thead><tr><th>REVISIÓN '+escapeHTML(formatDate(m.date))+'</th>'+
      names.map(n=>'<th>'+escapeHTML(n)+'</th>').join('')+'<th class="rf-total">TOTAL</th></tr></thead>'+
      '<tbody><tr><th>NÚMERO TOTAL</th>'+rows.map(x=>'<td>'+numberCell(x.count)+'</td>').join('')+
      '<td class="rf-total">'+(missing===rows.length?"S/D":fmt(total)+(missing?"*":""))+'</td></tr><tr><th>FECHA MÁS ANTIGUA</th>'+
      rows.map(x=>'<td>'+escapeHTML(x.count===0?"—":formatDate(x.oldest))+'</td>').join('')+
      '<td class="rf-total">'+oldest(rows)+'</td></tr>'+
      '<tr class="rf-days"><th>DÍAS TRANSCURRIDOS</th>'+rows.map(r=>ageCell([r],m.date)).join('')+ageCell(rows,m.date,true)+'</tr></tbody></table></div><div class="rf-caption">'+escapeHTML(note)+'</div></section>';
  }
  function otherTable(m){
    const profileList=["Supervisor","Triagista","Gestor","Administrativo"];
    const scheduleList=["Toma de muestras","Morbilidad prioridad 1","Morbilidad general"];
    const find=(arr,name)=>arr.find(r=>r.name?.toLowerCase()===name.toLowerCase())||{count:null,oldest:null};
    const profiles=profileList.map(name=>find(m.profiles,name));
    const schedule=scheduleList.map(name=>find(m.schedule,name));
    const partial=missingCount(profiles),sum=sumKnown(profiles);
    const closure=m.pendingClosure==null?"S/D":fmt(m.pendingClosure);
    const diff=m.previousDifference==null?"S/D":fmt(m.previousDifference);
    const stamp=rows=>oldest(rows)+'</td>'+ageCell(rows,m.latest);
    return (m.isSharedOther?'<p class="rf-asof">Indicadores globales al '+formatDate(m.latest)+'</p>':'')+'<section class="rf-lower">'+
      '<div class="rf-section rf-profile"><div class="rf-section-title">Módulo de derivación</div>'+
      '<table class="rf-table"><thead><tr><th>PERFIL</th><th>SOLICITUDES</th><th>FECHA MÁS ANTIGUA</th><th>Días</th></tr></thead><tbody>'+
      profileList.map((n,i)=>'<tr><th>'+escapeHTML(n)+'</th><td>'+numberCell(profiles[i].count)+'</td><td>'+
      stamp([profiles[i]])+'</tr>').join('')+
      '<tr class="rf-total"><th>TOTAL</th><td>'+(partial===profiles.length?"S/D":fmt(sum)+(partial?"*":""))+'</td><td>'+stamp(profiles)+'</tr></tbody></table></div>'+
      '<div class="rf-kpi-group"><div class="rf-kpi"><span>Solicitudes pendientes de cierre</span><strong>'+escapeHTML(closure)+'</strong></div>'+
      '<div class="rf-kpi"><span>Diferencia con el período anterior</span><strong>'+escapeHTML(diff)+'</strong></div></div>'+
      '<div class="rf-section rf-schedule"><div class="rf-section-title">Otros pendientes de agendar</div>'+
      '<table class="rf-table"><thead><tr><th>Prestación</th><th>Solicitudes</th><th>Fecha más antigua</th><th>Días</th></tr></thead><tbody>'+
      schedule.map((r,i)=>'<tr><th class="'+(i===1?'rf-priority':'')+'">'+scheduleList[i]+'</th><td>'+numberCell(r.count)+'</td><td>'+stamp([r])+'</tr>').join('')+
      '<tr class="rf-total"><th>Total</th><td>'+aggregate(schedule)+'</td><td>'+stamp(schedule)+'</tr></tbody></table>'+
      '</div></section>';
  }
  function htmlFor(m){
    return '<div class="rf-report" id="rfPrintable">'+
      '<div class="rf-heading"><div><div class="rf-brand">CESFAM VISTA HERMOSA · TELESALUD</div><h2>Consolidado de Gestión</h2></div><div class="rf-date">'+
      escapeHTML(prettyDate(m.date))+'</div></div>'+
      (m.hasNoData?'<div class="rf-warning">Este corte no contiene cantidades informadas; no corresponde enviar un resumen con datos vacíos como si fueran cero.</div>':'')+
      ageLegend()+moduleTable(m,"revision")+moduleTable(m,"agenda")+otherTable(m)+
      '<div class="rf-legend"><strong>S/D</strong> = sin dato informado; <strong>0</strong> = cero pendientes en cantidad; <strong>—</strong> = no aplica. '+
      '* Total parcial. '+
      (m.isSharedOther?'Los indicadores de derivación y otros módulos son los valores globales vigentes, no un corte histórico independiente. ':'')+
      'Los días se cuentan desde la solicitud pendiente más antigua hasta el corte indicado. El mismo día cuenta como 0 días.</div></div>';
  }
  function lines(m){
    const body=['TELESALUD · CESFAM VISTA HERMOSA','CONSOLIDADO DE GESTIÓN · '+formatDate(m.date),''];
    for(const [kind,title] of [["revision","PENDIENTES DE REVISAR"],["agenda","PENDIENTES DE AGENDAR"]]){
      body.push(title);
      m[kind].forEach((r,i)=>body.push(names[i]+': '+fmt(r.count)+' | Más antigua: '+dated([r],m.date)));
      body.push('TOTAL'+(missingCount(m[kind])?" PARCIAL":"")+': '+aggregate(m[kind])+' | Más antigua: '+dated(m[kind],m.date),'');
    }
    if(m.isSharedOther)body.push('Indicadores globales al '+formatDate(m.latest));
    body.push('MÓDULO DE DERIVACIÓN');
    m.profiles.forEach(r=>body.push((r.name||"Perfil")+': '+fmt(r.count)+' | Más antigua: '+dated([r],m.latest)));
    body.push('Total derivación: '+aggregate(m.profiles)+' | Más antigua: '+dated(m.profiles,m.latest));
    body.push('Pendientes de cierre: '+fmt(m.pendingClosure));
    body.push('Diferencia período anterior (registrada): '+fmt(m.previousDifference));
    body.push('OTROS PENDIENTES DE AGENDAR');
    m.schedule.forEach(r=>body.push((r.name||"Módulo")+': '+fmt(r.count)+' | Más antigua: '+dated([r],m.latest)));
    body.push('Total otros pendientes: '+aggregate(m.schedule)+' | Más antigua: '+dated(m.schedule,m.latest));
    body.push('','S/D = sin dato. Totales parciales cuando faltan estamentos.');
    if(m.isSharedOther)body.push('Otros módulos: cifras globales vigentes (no específicas del corte histórico).');
    body.push(lights.map(t=>t.dot+' '+t.label).join('  '));
    return body.join('\n');
  }
  function render(){
    const m=buildModel();if(!m)return '<div class="notice">No hay cortes operativos disponibles.</div>';
    return '<div class="rf-actions"><div><p>Elige la fecha de corte arriba y copia el consolidado para compartirlo.</p></div>'+
      '<div class="rf-buttons"><button type="button" id="rfCopy" >Copiar texto y tabla</button>'+
      '<button type="button" id="rfCopyImage" class="primary">Copiar imagen</button>'+
      '<button type="button" id="rfPng">Descargar imagen PNG</button>'+
      '<button type="button" id="rfPrint">Imprimir / Guardar PDF</button></div></div><div role="status" id="rfMessage"></div>'+htmlFor(m);
  }
  function drawImage(m){
    const c=document.createElement('canvas');
    c.width=2400;c.height=m.isSharedOther||m.hasNoData?1176:1126;
    const ctx=c.getContext('2d');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
    const ink='#15374b',blue='#e5f1f7',teal='#096978';
    function cell(x,y,w,h,label,bg='#fff',size=22,color=ink,bold=false){
      const tone=signal(String(label));
      if(tone){bg=tone.bg;color=tone.fg;bold=true}
      else if(label==='S/D'||label==='—'){bg='#f2f5f8';color='#536579'}
      ctx.fillStyle=bg;ctx.fillRect(x,y,w,h);
      ctx.strokeStyle='#adc3ce';ctx.strokeRect(x+.5,y+.5,w-1,h-1);
      const parts=String(label).split('|');
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;
      ctx.font=(bold?'bold ':'')+size+'px '+getComputedStyle(document.body).fontFamily;
      parts.forEach((part,i)=>ctx.fillText(part,x+w/2,y+h/2+(i-(parts.length-1)/2)*(size+2),w-16));
    }
    const date=r=>r?.count===0?'—':formatDate(r?.oldest);
    const total=aggregate;
    cell(32,24,596,72,'CESFAM VISTA HERMOSA · TELESALUD',teal,24,'white',true);
    cell(628,24,1180,72,'CONSOLIDADO DE GESTIÓN',ink,34,'white',true);
    cell(1808,24,560,72,'CORTE  '+formatDate(m.date),teal,28,'white',true);
    for(const [i,rows] of [m.revision,m.agenda].entries()){
      const y=116+i*298;
      cell(32,y,2336,48,(i?'PENDIENTES DE AGENDAR':'PENDIENTES DE REVISAR')+' POR PRESTADOR · '+monthName(m.date),blue,23,ink,true);
      const headers=['PRESTADOR',...names.map(n=>n.toUpperCase().replace(' ','|')),'TOTAL'];
      headers.forEach((name,k)=>{
        const x=k?280+(k-1)*174:32,w=k?174:248,r=rows[k-1],bg=k===12?blue:'#fff';
        cell(x,y+48,w,66,name,k===12?teal:'#f2f6f8',19,k===12?'white':ink,true);
        cell(x,y+114,w,56,k===0?'NÚMERO TOTAL':k===12?total(rows):fmt(r.count),bg,k?27:19,ink,true);
        cell(x,y+170,w,54,k===0?'FECHA MÁS ANTIGUA':k===12?oldest(rows):date(r),bg,k?21:18,k===12?teal:ink,!k||k===12);
        cell(x,y+224,w,48,!k?'DÍAS TRANSCURRIDOS':elapsed(k===12?rows:[r],m.date),k===12?teal:'#ecf7fa',k?22:18,k===12?'white':teal,true);
      });
    }
    ctx.translate(0,96);
    cell(32,616,810,50,'MÓDULO DE DERIVACIÓN',teal,23,'white',true);
    function grid(x,widths,y,values,bg,size,bold){
      values.forEach((v,i)=>{cell(x,y,widths[i],48,v,bg,size,ink,bold);x+=widths[i]});
    }
    const profile=(y,...args)=>grid(32,[265,165,240,140],y,...args);
    profile(666,['PERFIL','SOLICITUDES','FECHA MÁS ANTIGUA','DÍAS'],blue,19,true);
    m.profiles.forEach((r,i)=>profile(714+i*48,[r.name.toUpperCase(),fmt(r.count),date(r),elapsed([r],m.latest)],'#fff',21,false));
    profile(906,['TOTAL',total(m.profiles),oldest(m.profiles),elapsed(m.profiles,m.latest)],blue,22,true);
    ['SOLICITUDES PENDIENTES|DE CIERRE','DIFERENCIA CON EL|PERÍODO ANTERIOR'].forEach((v,i)=>{
      cell(866,616+i*176,400,148,v,blue,22,ink,true);
      cell(1266,616+i*176,210,148,fmt(i?m.previousDifference:m.pendingClosure),i?'#def3d5':'#f3fafb',38,ink,true);
    });
    cell(1500,616,868,50,'OTROS PENDIENTES DE AGENDAR',teal,22,'white',true);
    grid(1500,[365,110,243,150],666,['PRESTACIÓN','TOTAL','FECHA MÁS ANTIGUA','DÍAS'],blue,19,true);
    m.schedule.forEach((r,i)=>grid(1500,[365,110,243,150],714+i*48,[r.name.toUpperCase(),fmt(r.count),date(r),elapsed([r],m.latest)],/prioridad/i.test(r.name)?'#ffe1df':'#fff',21,false));
    grid(1500,[365,110,243,150],858,['TOTAL',total(m.schedule),oldest(m.schedule),elapsed(m.schedule,m.latest)],blue,22,true);
    lights.forEach((t,i)=>cell(32+i*440,970,440,44,t.label,t.bg,20,t.fg,true));
    cell(1352,970,1016,44,'S/D = sin dato   ·   — = no aplica   ·   * Total parcial','#f2f6f8',20);
    if(m.isSharedOther||m.hasNoData)cell(32,1014,2336,48,(m.hasNoData?'Corte sin cantidades informadas. ':'')+(m.isSharedOther?'Derivación, cierre y otros pendientes al '+formatDate(m.latest)+'.':''),'#fff2dd',21);
    return c;
  }
  function notify(message){id('rfMessage').textContent=message}
  function wire(){
    const m=buildModel();if(!m)return;
    id("rfCopy").onclick=async()=>{
      try{
        const original=id('rfPrintable'),clone=original.cloneNode(true);
        const nodes=original.querySelectorAll('*');
        clone.querySelectorAll('*').forEach((el,i)=>{
          const st=getComputedStyle(nodes[i]);
          for(const prop of ['font-family','background-color','color','font-size','font-weight','text-align','padding','border','border-collapse'])el.style.setProperty(prop,st.getPropertyValue(prop));
        });
        const html=clone.outerHTML;
        if(navigator.clipboard?.write&&window.ClipboardItem){
          const htmlBlob=new Blob([html],{type:"text/html"});
          const textBlob=new Blob([lines(m)],{type:"text/plain"});
          await navigator.clipboard.write([new ClipboardItem({"text/html":htmlBlob,"text/plain":textBlob})]);
        }else if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(lines(m));
        else{const ta=document.createElement("textarea");ta.value=lines(m);document.body.append(ta);ta.select();document.execCommand("copy");ta.remove()}
        notify("Resumen copiado. Pégalo en correo, Word o mensajería.");
      }catch(err){notify("No se pudo copiar automáticamente. Usa «Descargar imagen PNG» o la opción PDF.")}
    };
    id("rfCopyImage").onclick=async()=>{
      try{
        if(!navigator.clipboard?.write||!window.ClipboardItem)throw Error("Este navegador no permite copiar imágenes directamente.");
        const canvas=drawImage(m);
        const blob=await new Promise((resolve,reject)=>canvas.toBlob(v=>v?resolve(v):reject(Error("No se generó la imagen")),"image/png"));
        await navigator.clipboard.write([new ClipboardItem({"image/png":blob})]);
        notify("Imagen del resumen copiada. Pégala en WhatsApp, correo o documento.");
      }catch(e){notify("No se pudo copiar la imagen: "+e.message+". Usa «Descargar imagen PNG».")}
    };
    id("rfPng").onclick=()=>{
      try{
        const c=drawImage(m),a=document.createElement("a");a.download="Telesalud-VH-resumen-"+m.date+".png";
        a.href=c.toDataURL("image/png");a.click();
      }catch(e){notify("No se pudo generar el PNG: "+e.message)}
    };
    id("rfPrint").onclick=()=>window.print();
  }
  window.resumenFuncionarios={render,wire,buildModel,lines,drawImage};
})();