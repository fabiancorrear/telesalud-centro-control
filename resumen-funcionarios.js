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
    return {date:row.date,revision:row.revision,agenda:row.agenda,profiles:other.profiles||[],
      schedule:other.toSchedule||[],pendingClosure:other.pendingClosure,
      previousDifference:other.previousDifference,prior:prior,
      hasNoData:row.revision.every(x=>x.count==null)&&row.agenda.every(x=>x.count==null),
      isSharedOther:row.date!==snapshots[snapshots.length-1].date
    };
  }
  function numberCell(n){return n==null?'<span class="rf-na">S/D</span>':escapeHTML(fmt(n))}
  function moduleTable(m,type){
    const rows=m[type],title=type==="revision"?"MÓDULO PENDIENTES POR PRESTADOR · PENDIENTES DE REVISAR":"MÓDULO DERIVADAS POR PRESTADOR · PENDIENTES DE AGENDAR";
    const total=sumKnown(rows),missing=missingCount(rows),note=missing?"* Total parcial; "+missing+" estamento(s) sin dato.":"Total completo";
    return '<section class="rf-section"><div class="rf-section-title">'+title+'</div>'+
      '<div class="rf-scroll"><table class="rf-table rf-wide"><thead><tr><th>REVISIÓN '+escapeHTML(formatDate(m.date))+'</th>'+
      names.map(n=>'<th>'+escapeHTML(n.toUpperCase())+'</th>').join('')+'<th class="rf-total">TOTAL</th></tr></thead>'+
      '<tbody><tr><th>NÚMERO TOTAL</th>'+rows.map(x=>'<td>'+numberCell(x.count)+'</td>').join('')+
      '<td class="rf-total">'+fmt(total)+(missing?"*":"")+'</td></tr><tr><th>FECHA MÁS ANTIGUA</th>'+
      rows.map(x=>'<td>'+escapeHTML(x.count===0?"—":formatDate(x.oldest))+'</td>').join('')+
      '<td class="rf-total">—</td></tr></tbody></table></div><div class="rf-caption">'+escapeHTML(note)+'</div></section>';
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
    return '<section class="rf-lower">'+
      '<div class="rf-section rf-profile"><div class="rf-section-title">MÓDULO DE DERIVACIÓN</div>'+
      '<table class="rf-table"><thead><tr><th>PERFIL</th><th>SOLICITUDES</th><th>FECHA MÁS ANTIGUA</th></tr></thead><tbody>'+
      profileList.map((n,i)=>'<tr><th>'+escapeHTML(n.toUpperCase())+'</th><td>'+numberCell(profiles[i].count)+'</td><td>'+
      escapeHTML(profiles[i].count===0?"—":formatDate(profiles[i].oldest))+'</td></tr>').join('')+
      '<tr class="rf-total"><th>TOTAL</th><td>'+fmt(sum)+(partial?"*":"")+'</td><td>—</td></tr></tbody></table></div>'+
      '<div class="rf-kpi-group"><div class="rf-kpi"><span>TOTAL SOLICITUDES PENDIENTES DE CIERRE</span><strong>'+escapeHTML(closure)+'</strong></div>'+
      '<div class="rf-kpi"><span>DIFERENCIA PERÍODO ANTERIOR (VALOR REGISTRADO)</span><strong>'+escapeHTML(diff)+'</strong></div></div>'+
      '<div class="rf-section rf-schedule"><div class="rf-section-title">OTROS PENDIENTES DE AGENDAR</div>'+
      '<table class="rf-table"><thead><tr><th>TOMA DE MUESTRAS</th><th class="rf-priority">MORBILIDAD PRIORIDAD 1</th><th>MORBILIDAD GENERAL</th></tr></thead>'+
      '<tbody><tr>'+schedule.map(x=>'<td>'+numberCell(x.count)+'</td>').join('')+'</tr>'+
      '<tr>'+schedule.map(x=>'<td>'+escapeHTML(x.count===0?"—":formatDate(x.oldest))+'</td>').join('')+'</tr></tbody></table>'+
      '</div></section>';
  }
  function htmlFor(m){
    return '<div class="rf-report" id="rfPrintable">'+
      '<div class="rf-heading"><div><div class="rf-brand">CESFAM VISTA HERMOSA · TELESALUD</div><h2>Resumen de pendientes por prestador</h2></div><div class="rf-date">'+
      escapeHTML(prettyDate(m.date))+'</div></div>'+
      (m.hasNoData?'<div class="rf-warning">Este corte no contiene cantidades informadas; no corresponde enviar un resumen con datos vacíos como si fueran cero.</div>':'')+
      moduleTable(m,"revision")+moduleTable(m,"agenda")+otherTable(m)+
      '<div class="rf-legend"><strong>S/D</strong> = sin dato informado; <strong>0</strong> = cero pendientes; <strong>—</strong> = no aplica. '+
      'La fecha más antigua corresponde al registro pendiente más antiguo informado. '+
      (m.isSharedOther?'Los indicadores de derivación y otros módulos son los valores globales vigentes, no un corte histórico independiente. ':'')+
      'Resumen generado con el estado del dashboard en la fecha seleccionada. No incluye datos identificables de pacientes.</div></div>';
  }
  function lines(m){
    const body=['TELESALUD · CESFAM VISTA HERMOSA','RESUMEN DE PENDIENTES · '+formatDate(m.date),''];
    for(const [kind,title] of [["revision","PENDIENTES DE REVISAR"],["agenda","PENDIENTES DE AGENDAR"]]){
      body.push(title);
      m[kind].forEach((r,i)=>body.push(names[i]+': '+fmt(r.count)+' | Más antigua: '+(r.count===0?"—":formatDate(r.oldest))));
      body.push('TOTAL'+(missingCount(m[kind])?" PARCIAL":"")+': '+fmt(sumKnown(m[kind])),'');
    }
    body.push('MÓDULO DE DERIVACIÓN');
    m.profiles.forEach(r=>body.push((r.name||"Perfil")+': '+fmt(r.count)+' | Más antigua: '+formatDate(r.oldest)));
    body.push('Pendientes de cierre: '+fmt(m.pendingClosure));
    body.push('Diferencia período anterior (registrada): '+fmt(m.previousDifference));
    body.push('OTROS PENDIENTES DE AGENDAR');
    m.schedule.forEach(r=>body.push((r.name||"Módulo")+': '+fmt(r.count)));
    body.push('','S/D = sin dato. Totales parciales cuando faltan estamentos.');
    if(m.isSharedOther)body.push('Otros módulos: cifras globales vigentes (no específicas del corte histórico).');
    return body.join('\n');
  }
  function render(){
    const m=buildModel();if(!m)return '<div class="notice">No hay cortes operativos disponibles.</div>';
    return '<div class="rf-actions"><div><h2>Resumen para funcionarios</h2><p>Selecciona la fecha de corte superior. Este resumen se genera automáticamente con los registros existentes.</p></div>'+
      '<div class="rf-buttons"><button type="button" id="rfCopy" class="primary">Copiar para compartir</button>'+
      '<button type="button" id="rfCopyImage">Copiar imagen</button>'+
      '<button type="button" id="rfPng">Descargar imagen PNG</button>'+
      '<button type="button" id="rfPrint">Imprimir / Guardar PDF</button></div></div>'+htmlFor(m);
  }
  function drawImage(m){
    // El PNG se compone directamente en canvas, sin servicios ni recursos externos.
    const W=2200,scale=1,margin=42,contentW=W-2*margin;
    const blocks=[{type:"header",height:120}];
    for(const type of ["revision","agenda"])blocks.push({type,height:248});
    blocks.push({type:"others",height:420},{type:"footer",height:116});
    const H=blocks.reduce((a,b)=>a+b.height,0)+2*margin;
    const c=document.createElement("canvas");c.width=W;c.height=H;
    const ctx=c.getContext("2d");if(!ctx)throw Error("Canvas no disponible");
    let y=margin;
    const rectangle=(x,yy,w,h,fill,stroke="#9eacb6")=>{ctx.fillStyle=fill;ctx.fillRect(x,yy,w,h);ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.strokeRect(x+.5,yy+.5,w-1,h-1)};
    const writing=(txt,x,yy,max,px=20,bold=false,color="#243549",center=false)=>{
      ctx.font=(bold?"700 ":"400 ")+px+"px Arial, sans-serif";ctx.fillStyle=color;ctx.textBaseline="middle";
      let t=String(txt);while(ctx.measureText(t).width>max&&t.length>3)t=t.slice(0,-2)+"…";
      ctx.textAlign=center?"center":"left";ctx.fillText(t,x,yy);ctx.textAlign="left";
    };
    rectangle(margin,y,contentW,105,"#e8f2f8");
    writing("CESFAM VISTA HERMOSA · TELESALUD",margin+20,y+28,1150,22,true,"#197388");
    writing("RESUMEN DE PENDIENTES POR PRESTADOR",margin+20,y+75,1600,36,true);
    writing(formatDate(m.date),W-margin-210,y+75,200,23,true);y+=120;
    const module=(type,title)=>{
      rectangle(margin,y,contentW,45,"#e3f0f7");
      writing(title,margin+14,y+24,contentW-20,25,true);
      y+=48;
      const first=270,col=(contentW-first-128)/11, tot=128, head=58,rowH=50;
      rectangle(margin,y,first,head,"#f1f5f9");
      writing("REVISIÓN "+formatDate(m.date),margin+8,y+head/2,first-16,20,true);
      names.forEach((n,i)=>{let x=margin+first+i*col;rectangle(x,y,col,head,"#f1f5f9");writing(n.toUpperCase(),x+col/2,y+head/2,col-8,14,true,"#243549",true)});
      rectangle(margin+first+11*col,y,tot,head,"#daeaf2");
      writing("TOTAL",margin+first+11*col+tot/2,y+head/2,tot-8,20,true,"#243549",true);
      y+=head;
      for(const [field,label] of [["count","NÚMERO TOTAL"],["oldest","FECHA MÁS ANTIGUA"]]){
        rectangle(margin,y,first,rowH,"#f1f5f9");writing(label,margin+9,y+rowH/2,first-12,18,true);
        m[type].forEach((r,i)=>{let x=margin+first+i*col;rectangle(x,y,col,rowH,"#fff");writing(field==="count"?fmt(r.count):(r.count===0?"—":formatDate(r.oldest)),x+col/2,y+rowH/2,col-6,15,field==="count","#243549",true)});
        rectangle(margin+first+11*col,y,tot,rowH,"#eef5f9");
        writing(field==="count"?fmt(sumKnown(m[type]))+(missingCount(m[type])?"*":""):"—",margin+first+11*col+tot/2,y+rowH/2,tot-8,20,true,"#243549",true);
        y+=rowH;
      }
      y+=42;
    };
    module("revision","MÓDULO PENDIENTES POR PRESTADOR · PENDIENTES DE REVISAR");
    module("agenda","MÓDULO DERIVADAS POR PRESTADOR · PENDIENTES DE AGENDAR");
    const panelW=(contentW-40)/3;
    rectangle(margin,y,panelW,45,"#dfeef7");writing("MÓDULO DE DERIVACIÓN",margin+12,y+23,panelW-24,23,true);
    const profileNames=["Supervisor","Triagista","Gestor","Administrativo"];
    profileNames.forEach((n,i)=>{
      let z=y+45+i*62;rectangle(margin,z,panelW,62,i%2===0?"#fff":"#f7fbfd");
      let r=m.profiles.find(p=>p.name?.toLowerCase()===n.toLowerCase());
      writing(n.toUpperCase(),margin+12,z+19,panelW/2,17,true);
      writing(fmt(r?.count),margin+panelW/2+10,z+19,100,20,true);
      writing(formatDate(r?.oldest),margin+panelW/2+10,z+44,200,16);
    });
    const start2=margin+panelW+20;
    rectangle(start2,y,panelW,104,"#f4f8fb");writing("SOLICITUDES PENDIENTES DE CIERRE",start2+14,y+27,panelW-28,19,true);
    writing(fmt(m.pendingClosure),start2+16,y+69,panelW-40,39,true);
    rectangle(start2,y+116,panelW,104,"#ecf7e8");writing("DIFERENCIA PERÍODO ANTERIOR",start2+14,y+143,panelW-28,19,true);
    writing(fmt(m.previousDifference),start2+16,y+185,panelW-40,39,true);
    const start3=start2+panelW+20;
    rectangle(start3,y,panelW,45,"#dfeef7");writing("OTROS PENDIENTES DE AGENDAR",start3+12,y+23,panelW-24,20,true);
    m.schedule.forEach((r,i)=>{
      const z=y+45+i*69;rectangle(start3,z,panelW,69,i===1?"#ffebeb":"#f7fbfd");
      writing((r.name||"").toUpperCase(),start3+12,z+21,panelW-135,16,true);
      writing(fmt(r.count),start3+panelW-115,z+34,95,28,true);
    });
    y+=420;
    writing("S/D = sin dato  ·  0 = cero pendientes  ·  — = no aplica.  Totales parciales si faltan registros.",margin,y+18,contentW-20,21,false,"#56697a");
    if(m.isSharedOther)writing("Los datos de otros módulos son globales, no históricos para esta fecha de corte.",margin,y+51,contentW-20,20,false,"#a25416");
    if(m.hasNoData)writing("ADVERTENCIA: corte sin cantidades informadas.",margin,y+82,contentW-20,21,true,"#aa293a");
    return c;
  }
  function wire(){
    const m=buildModel();if(!m)return;
    id("rfCopy").onclick=async()=>{
      try{
        const html='<div>'+htmlFor(m)+'</div>';
        if(navigator.clipboard?.write&&window.ClipboardItem){
          const htmlBlob=new Blob([html],{type:"text/html"});
          const textBlob=new Blob([lines(m)],{type:"text/plain"});
          await navigator.clipboard.write([new ClipboardItem({"text/html":htmlBlob,"text/plain":textBlob})]);
        }else if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(lines(m));
        else{const ta=document.createElement("textarea");ta.value=lines(m);document.body.append(ta);ta.select();document.execCommand("copy");ta.remove()}
        alert("Resumen copiado. Pégalo en correo, Word o mensajería.");
      }catch(err){alert("No se pudo copiar automáticamente. Usa «Descargar imagen PNG» o la opción PDF.")}
    };
    id("rfCopyImage").onclick=async()=>{
      try{
        if(!navigator.clipboard?.write||!window.ClipboardItem)throw Error("Este navegador no permite copiar imágenes directamente.");
        const canvas=drawImage(m);
        const blob=await new Promise((resolve,reject)=>canvas.toBlob(v=>v?resolve(v):reject(Error("No se generó la imagen")),"image/png"));
        await navigator.clipboard.write([new ClipboardItem({"image/png":blob})]);
        alert("Imagen del resumen copiada. Pégala en WhatsApp, correo o documento.");
      }catch(e){alert("No se pudo copiar la imagen: "+e.message+". Usa «Descargar imagen PNG».")}
    };
    id("rfPng").onclick=()=>{
      try{
        const c=drawImage(m),a=document.createElement("a");a.download="Telesalud-VH-resumen-"+m.date+".png";
        a.href=c.toDataURL("image/png");a.click();
      }catch(e){alert("No se pudo generar el PNG: "+e.message)}
    };
    id("rfPrint").onclick=()=>window.print();
  }
  window.resumenFuncionarios={render,wire,buildModel,lines,drawImage};
})();