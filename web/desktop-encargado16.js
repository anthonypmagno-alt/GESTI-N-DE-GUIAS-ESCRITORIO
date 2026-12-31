// Vista de consulta independiente de las fuentes, guardados y revisiones del administrador.
(()=>{
 const get=k=>document.getElementById('enc'+k);
 const lab=window.GestionLocalAnalysis12;
 const fmt=n=>Number(n||0).toLocaleString('es-PE');
 const groups=[
  ['No devuelto',['enColaLarga','h360NoDevuelto','h576a600NoDevuelto','h720NoDevuelto']],
  ['Por devolver',['enColaLargaDevuelto','h360PorDevolver','h576a600PorDevolver','h720PorDevolver']],
  ['En el PDV',['brechaMenor48EnPDV','brecha48a120','brecha96a120','mayor144EnPDV']],
  ['No llegados',['brechaMenor48NoLlegado','brecha48NoLlegado','brecha96NoLlegado','mayor144NoLlegado']],
  ['Salidos del PDV',['brechaMenor48Salida','brecha48Salida','brecha96Salida','brecha120Salida']]
 ];
 let version=0,active=false,entries=[],points=[],filtered=[],page=0,timer;
 const element=(tag,title,cls='')=>{const x=document.createElement(tag);x.textContent=title??'';x.className=cls;return x};
 const cell=(tr,tag,label,cls='',cols=1,rows=1)=>{const e=element(tag,label,cls);e.colSpan=cols;e.rowSpan=rows;tr.append(e);return e};
 const action=(tr,name,fn,cls='',description='')=>{
   const td=cell(tr,'td','',cls),b=element('button',name);
   if(description){b.title=description;b.setAttribute('aria-label',description)}
   b.type='button';b.onclick=fn;td.append(b)
 };
 function header(){
   const table=get('Table');table.replaceChildren();
   const h=table.createTHead(),a=h.insertRow(),b=h.insertRow(),c=h.insertRow();
   cell(a,'th','PDV','fixed16',1,3);
   cell(a,'th','Cola larga','cola16',8);cell(a,'th','Brecha de trazabilidad','br16',12);
   cell(a,'th','Guías','',1,3);
   for(const [i,[label,list]] of groups.entries()){
     cell(b,'th',label,'',4);
     list.forEach((k,j)=>{
       const short=(i<2?['<168','<360','<600','≥600']:['<48','48–96','96–120','≥120'])[j];
       cell(c,'th',short,'n16-'+j).title=lab.labels[k]
     })
   }
 }
 function fill(name,placeholder,choices,value=''){
   const s=get(name);s.replaceChildren(new Option(placeholder,''));
   for(const x of [...new Set(choices.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es')))s.add(new Option(x,x));
   if([...s.options].some(o=>o.value===value))s.value=value;
 }
 function list(){
   const area=get('Area').value;
   fill('Pdv','Todos los PDV',points.filter(p=>!area||p.area===area).map(p=>p.pdv),get('Pdv').value);
 }
 function detail(){
   const size=75,pages=Math.max(1,Math.ceil(filtered.length/size));
   get('Prev').disabled=page<=0;get('Next').disabled=page>=pages-1;
   get('Page').textContent=fmt(filtered.length)+' registros · '+(page+1)+' de '+pages;
   const rows=document.createDocumentFragment();
   for(const x of filtered.slice(page*size,(page+1)*size)){
     const tr=element('tr');
     for(const v of [x.guia,x.pdv,x.area,x.tipo,x.empleadoEntrega,[...new Set(String(x.actualizacion||x.escaneo||'').split('\n').map(v=>v.trim()).filter(Boolean))].join('\n')])cell(tr,'td',v||'—');
     rows.append(tr)
   }
   if(!filtered.length)cell(rows.appendChild(element('tr')),'td','No hay guías para esta selección.','',6);
   get('Detail').replaceChildren(rows);
 }
 function filter(){
   if(!active)return;
   clearTimeout(timer);
   const area=get('Area').value,pdv=get('Pdv').value,prefix=get('Search').value,category=get('Type').value;
   const r=lab.select(entries,{area,pdv,prefix,category});page=0;filtered=r.rows;
   const table=get('Table'),map=new Map(r.summary.map(x=>[x.pdv,x]));
   table.tBodies[0]?.remove();const body=table.createTBody();
   let visible=points.filter(p=>(!area||area===p.area)&&(!pdv||p.pdv===pdv)&&(map.has(p.pdv)||pdv||(!category&&!prefix&&p.pdv==='JUNIN.CEDIS')));
   visible.sort((a,b)=>a.area.localeCompare(b.area,'es')||a.pdv.localeCompare(b.pdv,'es'));
   let last=null;
   for(const p of visible){
     if(last!==p.area){last=p.area;cell(body.insertRow(),'th',[p.region,p.area].filter(Boolean).join(' · ')||'Sin área','group16',22)}
     const row=map.get(p.pdv)||{unique:0},tr=body.insertRow();
     const select=k=>{get('Pdv').value=p.pdv;get('Type').value=k;filter();get('DetailTitle').scrollIntoView({block:'nearest'})};
     action(tr,p.pdv,()=>select(''),'fixed16','Ver todas las guías de '+p.pdv);
     for(const [,keys] of groups)keys.forEach((k,i)=>{
       const cls='n16-'+i;
       if(row[k])action(tr,fmt(row[k]),()=>select(k),cls,p.pdv+' · '+lab.labels[k]+' · '+fmt(row[k]));
       else cell(tr,'td','',cls)
     });
     cell(tr,'td',fmt(row.unique),'total16');
   }
   if(!visible.length)cell(body.insertRow(),'td','Sin resultados con estos filtros.','',22);
   get('Count').textContent=fmt(new Set(filtered.map(x=>x.guia)).size)+' guías únicas · '+fmt(map.size)+' PDV con casos';
   get('Hint').textContent=!pdv&&!prefix&&!category&&!map.has('JUNIN.CEDIS')&&visible.some(p=>p.pdv==='JUNIN.CEDIS')?'Tienes acceso a JUNIN.CEDIS. La publicación actual no tiene casos visibles para este centro.':pdv&&!filtered.length?'Tienes acceso a '+pdv+'. No hay casos visibles con estos filtros.':category==='brechaNoLlegadoSinFecha'?'Los casos sin fecha están incluidos en el detalle y el total de guías.':'Los rangos están en horas. Pulsa una cifra para ver las guías.';
   detail()
 }
 function blank(){
   clearTimeout(timer);entries=[];points=[];filtered=[];page=0;
   get('Data').hidden=true;get('Table').replaceChildren();get('Detail').replaceChildren();
   for(const key of ['Area','Pdv','Type'])get(key).replaceChildren();
   for(const key of ['Search'])get(key).value='';
   for(const key of ['Count','Page','Hint','Status'])get(key).textContent='';
 }
 async function refresh(){
   const id=++version;blank();get('Refresh').disabled=true;
   const msg=get('Status');msg.textContent='Consultando tus PDV autorizados…';msg.classList.remove('error16');
   try{
     const r=await window.consultarEncargado16();
     if(id!==version||!active)return;
     entries=r.entries;points=r.puntos;
     const stamp=new Date(r.fecha);
     msg.textContent='Revisión '+r.revision+(r.fecha&&Number.isFinite(+stamp)?' · '+stamp.toLocaleString('es-PE',{timeZone:'America/Lima'})+' (Perú)':'')+' · '+fmt(points.length)+' PDV autorizados';
     header();fill('Area','Todas las áreas',points.map(x=>x.area));list();
     const s=get('Type');
     for(const [k,v] of Object.entries({'':'Todos los casos',salida:'Salidos del PDV',cola:'Cola larga',crit:'Críticos',prev:'Preventivos',info:'Informativos',...lab.labels}))s.add(new Option(v,k));
     get('Data').hidden=false;filter()
   }catch(e){
     if(id!==version)return;
     blank();msg.classList.add('error16');msg.textContent=e?.message||'No se pudo consultar. Pulsa Actualizar.';
   }finally{if(id===version)get('Refresh').disabled=false}
 }
 function close(){
   version++;active=false;blank();get('Account').textContent='';get('Root').hidden=true;
 }
 function open(session){
   if(session?.rol!=='ENCARGADO')return;
   document.getElementById('login').classList.add('hidden');
   document.getElementById('app').classList.add('hidden');
   document.getElementById('contrasena').value='';
   active=true;get('Root').hidden=false;get('Account').textContent=session.usuario+' · ENCARGADO';
   get('Area').onchange=()=>{list();filter()};get('Pdv').onchange=get('Type').onchange=filter;
   get('Search').oninput=()=>{clearTimeout(timer);timer=setTimeout(filter,130)};
   get('Clear').onclick=()=>{get('Area').value='';list();get('Pdv').value=get('Type').value=get('Search').value='';filter()};
   get('Refresh').onclick=refresh;get('Prev').onclick=()=>{if(page>0){page--;detail()}};
   get('Next').onclick=()=>{if((page+1)*75<filtered.length){page++;detail()}};
   get('Exit').onclick=()=>{
     close();token='';sesion=null;sessionStorage.removeItem('tokenGuiasSupabaseReplica');
     const finish=()=>location.reload();
     google.script.run.withSuccessHandler(finish).withFailureHandler(finish).cerrarSesion()
   };
   refresh()
 }
 window.ConsultaGestion16={open,close};
})();
