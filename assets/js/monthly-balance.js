(() => {
  const root=document.querySelector('[data-monthly-studio]');if(!root)return;
  const $=selector=>root.querySelector(selector), data=window.SigmaMonthlyData, art=window.SigmaMonthlyArt;
  const year=$('[data-year]'),month=$('[data-month]'),download=$('[data-download]'),status=$('[data-art-status]'),feed=$('[data-feed-status]'),preview=$('[data-preview]');
  const dgoj = import('/admin/aviso-dgoj/art.mjs');
  let rows=[],available=[],canvas=null,revision=0,loadRevision=0,stale=false;
  const annual=()=>root.dataset.period==='anual';
  const period=()=>annual()?year.value:month.value;
  let layout='evolucion';
  const byMonth=()=>annual() && layout==='meses';
  root.querySelectorAll('[data-layout]').forEach(button=>button.addEventListener('click',()=>{
    if(layout===button.dataset.layout)return;
    layout=button.dataset.layout;
    root.querySelectorAll('[data-layout]').forEach(item=>item.setAttribute('aria-pressed',String(item.dataset.layout===layout)));
    if(!year.disabled)render({imageOnly:true});
  }));
  const setMode=mode=>{
    root.dataset.period=mode;
    $('[data-annual-formats]').hidden=!annual();
    $('[data-heading]').textContent=mode;
    $('[data-month-field]').hidden=annual();
    root.querySelectorAll('[data-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mode===mode)));
  };
  setMode(new URLSearchParams(location.search).get('periodo')==='anual'?'anual':'mensual');
  root.querySelectorAll('[data-mode]').forEach(button=>button.addEventListener('click',()=>{
    setMode(button.dataset.mode);
    const url=new URL(location.href);
    if(annual())url.searchParams.set('periodo','anual');
    else url.searchParams.delete('periodo');
    history.replaceState(null,'',url);
    if(!year.disabled)render();
  }));
  const currentMonth=()=>{
    const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Atlantic/Canary',year:'numeric',month:'2-digit'}).formatToParts(new Date());
    return `${parts.find(p=>p.type==='year').value}-${parts.find(p=>p.type==='month').value}`;
  };
  const clear=message=>{window.SigmaMonthlyTelegram?.update(null);revision++;canvas=null;download.disabled=true;preview.replaceChildren();const p=document.createElement('p');p.textContent=message;preview.append(p);status.textContent=message;root.querySelectorAll('[data-summary]').forEach(el=>{el.textContent='—';el.className='';});};
  const render=async({imageOnly=false}={})=>{
    const version=++revision;canvas=null;download.disabled=true;
    if(!period()){clear('No hay periodos disponibles en el registro.');return;}
    try{
      const summary=data.summarize(rows,period());
      $('[data-period-label]').textContent=annual()?'Año '+period():art.monthLabel(period()).replace(/^./,c=>c.toUpperCase());
      const provisional=summary.month>=currentMonth().slice(0,summary.month.length) || summary.pending>0 || stale;
      for(const key of ['balance','yield','settled','pending']){
        const el=$(`[data-summary="${key}"]`),value=summary[key];
        el.textContent=key==='balance'?`${art.signed(value)} u`:key==='yield'?(value===null?'—':`${art.signed(value)} %`):value;
        el.className=['balance','yield'].includes(key)?(value>0?'positive':value<0?'negative':''):'';
      }
      $('[data-month-note]').textContent=summary.issues.length?summary.issues.join(' '):!summary.settled?'Este periodo todavía no tiene apuestas cerradas.':`${provisional?'Balance provisional.':'Periodo cerrado.'} ${summary.pending?'Las apuestas pendientes quedan fuera del balance.':''} ${!summary.stakeComplete?'Falta stake válido en alguna apuesta: el yield no se mostrará.':''}`;
      if(summary.issues.length){clear('Corrige los datos señalados antes de generar la imagen.');return;}
      if(!summary.settled){clear('Este periodo todavía no tiene apuestas cerradas.');return;}
      if(!imageOnly)window.SigmaMonthlyTelegram?.update(summary,{provisional});
      status.textContent='Generando imagen…';
      const raw=await art.render(summary,{byMonth:byMonth()});
      if(version!==revision)return;
      const {composeNotice,publicationId}=await dgoj;
      const next=await composeNotice(raw,await publicationId(byMonth()?'balance-mes-a-mes':'balance-'+root.dataset.period, summary));
      if(version!==revision)return;
      canvas=next;canvas.setAttribute('role','img');canvas.setAttribute('aria-label',`Balance de ${art.monthLabel(summary.month)}: ${art.signed(summary.balance)} unidades. ${summary.wins} ganadas, ${summary.losses} perdidas y ${summary.voids} anuladas.`);
      if(byMonth()){
        const months=summary.monthlyBalances.map((amount,i)=>art.monthNames[i]+' '+(amount===null?'sin apuestas cerradas':art.signed(amount)+' u'));
        canvas.setAttribute('aria-label',`Resultados de ${summary.month}. `+months.join('. '));
      }
      preview.replaceChildren(canvas);download.disabled=false;status.textContent=provisional?'Imagen lista · Balance provisional.':'Imagen lista para descargar.';
    }catch(error){if(version===revision)clear(error.message || 'No se pudo generar la imagen.');}
  };
  const updateMonths=preferred=>{
    const keys=available.filter(key=>key.startsWith(year.value+'-'));
    month.replaceChildren(...keys.map(key=>new Option(new Intl.DateTimeFormat('es-ES',{month:'long',timeZone:'UTC'}).format(new Date(key+'-01T12:00:00Z')),key)));
    if(keys.includes(preferred))month.value=preferred;
    month.disabled=!keys.length;render();
  };
  const populate=(nextRows,message,isStale=false)=>{
    const preferred=month.value;rows=nextRows;stale=isStale;available=data.months(rows);
    const years=[...new Set(available.map(key=>key.slice(0,4)))];year.replaceChildren(...years.map(value=>new Option(value,value)));year.disabled=!years.length;
    if(preferred && available.includes(preferred))year.value=preferred.slice(0,4);
    feed.textContent=message;updateMonths(preferred);
  };
  const fetchData=async(url,json=false)=>{
    const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw new Error('No se pudo cargar el registro.');
    return json?response.json():response.text();
  };
  const load=async()=>{
    const version=++loadRevision;clear('Cargando el registro…');year.disabled=month.disabled=true;$('[data-reload]').disabled=true;feed.textContent='Actualizando datos…';
    try{
      let nextRows,message,isStale=false;
      try{
        const result=await fetchData('/api/registro',true);
        if(!Array.isArray(result.rows) || result.source==='error')throw new Error('Respuesta no válida');
        nextRows=result.rows;isStale=result.source==='stale';message=isStale?'Se usa la última copia disponible del registro. El balance será provisional.':'Registro actualizado desde la web.';
      }catch{
        nextRows=data.parseCsv(await fetchData(root.dataset.sheetUrl));message='Registro actualizado desde la hoja de apuestas.';
      }
      if(version!==loadRevision)return;populate(nextRows,message,isStale);
    }catch{
      if(version!==loadRevision)return;rows=[];available=[];year.replaceChildren(new Option('Sin datos',''));month.replaceChildren(new Option('Sin datos',''));clear('No se pudo cargar el registro. Puedes importar el CSV.');feed.textContent='Conexión no disponible. Importa el CSV de la hoja de apuestas.';
    }finally{if(version===loadRevision)$('[data-reload]').disabled=false;}
  };
  year.addEventListener('change',()=>updateMonths());month.addEventListener('change',render);$('[data-reload]').addEventListener('click',load);
  $('[data-csv-file]').addEventListener('change',async event=>{
    const file=event.target.files[0];if(!file)return;
    const version=++loadRevision;rows=[];available=[];year.disabled=month.disabled=true;clear('Importando CSV…');$('[data-reload]').disabled=false;
    try{const imported=data.parseCsv(await file.text());if(version!==loadRevision)return;populate(imported,`CSV importado: ${file.name}. Comprueba que sea la versión más reciente.`);}
    catch(error){if(version===loadRevision){clear(error.message);feed.textContent='No se pudo importar el archivo. Revisa que sea el CSV de apuestas.';}}
    finally{event.target.value='';}
  });
  download.addEventListener('click',async()=>{
    if(!canvas)return;const target=canvas,selectedPeriod=period()+(byMonth()?'-mes-a-mes':'');download.disabled=true;
    try{
      await (await dgoj).finalizeNotice(target);
      const blob=await new Promise(resolve=>target.toBlob(resolve,'image/png'));if(!blob)throw new Error('PNG vacío');
      const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=`sigmabet-balance-${selectedPeriod}.png`;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
      if(canvas===target)status.textContent='Imagen descargada.';
    }catch{if(canvas===target)status.textContent='No se pudo descargar. Vuelve a intentarlo.';}
    finally{download.disabled=!canvas;}
  });
  load();
})();
