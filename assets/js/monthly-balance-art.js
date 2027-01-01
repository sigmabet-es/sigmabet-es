(() => {
  const GREEN = '#00ff7f', WHITE = '#f2f5f3', MUTED = '#91a198';
  const format = (value, decimals = 2) => new Intl.NumberFormat('es-ES', {minimumFractionDigits: decimals, maximumFractionDigits: decimals}).format(value);
  const signed = value => `${value > 0 ? '+' : ''}${format(value)}`;
  const monthLabel = month => month.length === 4 ? month : new Intl.DateTimeFormat('es-ES',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(`${month}-01T12:00:00Z`));
  const monthNames = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  const render = async (data,{byMonth=false}={}) => {
    await document.fonts.ready;
    const canvas = document.createElement('canvas');
    // La banda DGOJ añade 270 px de alto para completar el PNG cuadrado.
    canvas.width = 1350;
    canvas.height = 1080;
    const left=64, right=canvas.width-left, inner=right-left;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Este navegador no permite generar imágenes.');
    const color = data.balance > 0 ? GREEN : data.balance < 0 ? '#ff717d' : WHITE;
    const write = (text,x,y,size=20,weight=500,fill=WHITE,align='left') => {ctx.textAlign=align;ctx.font = `${weight} ${size}px Manrope, system-ui, sans-serif`; ctx.fillStyle=fill; ctx.textBaseline='top'; ctx.fillText(String(text),x,y);};
    ctx.fillStyle='#090d0b'; ctx.fillRect(0,0,canvas.width,canvas.height);
    const glow = ctx.createRadialGradient(right,420,0,right,420,700); glow.addColorStop(0,data.balance < 0 ? '#ff617a16' : '#00ff7f18');glow.addColorStop(1,'#090d0b00');ctx.fillStyle=glow;ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.strokeStyle='#ffffff06'; ctx.lineWidth=1;
    for(let n=0;n<=canvas.width;n+=48){ctx.beginPath();ctx.moveTo(n,0);ctx.lineTo(n,canvas.height);ctx.moveTo(0,n);ctx.lineTo(canvas.width,n);ctx.stroke();}
    write('σ',64,49,60,800,GREEN);write('SigmaBet',119,63,29,750);write('REGISTRO PÚBLICO',right,69,21,600,MUTED,'right');
    ctx.fillStyle='#34453b';ctx.fillRect(64,131,inner,1);
    const footer=()=>{
      ctx.fillStyle='#34453b';ctx.fillRect(64,956,inner,1);
      write('sigmabet.es',66,983,23,750);
      write('No hay apuestas seguras. Los resultados pasados no garantizan resultados futuros.',66,1026,19,500,MUTED);
    };
    const annual=data.month.length===4;
    if(annual && byMonth){
      write('Mes a mes',64,170,56,750);
      write(data.month,right,170,56,750,WHITE,'right');
      data.monthlyBalances.forEach((amount,i)=>{
        const col=i%3, row=Math.floor(i/3);
        const x=left+(col+.5)*inner/3, top=290+row*154;
        const tone=amount===null?MUTED:amount>0?GREEN:amount<0?'#ff717d':WHITE;
        if(!col && row){
          ctx.fillStyle='#ffffff18';
          ctx.fillRect(64,top-29,inner,1);
        }
        write(monthNames[i],x,top,32,550,amount===null?MUTED:WHITE,'center');
        const text=amount===null?'—':signed(amount)+' u';
        let size=55;
        while(size>20){
          ctx.font=`750 ${size}px Manrope, system-ui, sans-serif`;
          if(ctx.measureText(text).width<=inner/3-38)break;
          size--;
        }
        write(text,x,top+43,size,750,tone,'center');
      });
      write('— Sin apuestas cerradas',canvas.width/2,900,23,500,MUTED,'center');
      footer();
      return canvas;
    }
    write(annual?'BALANCE ANUAL':'BALANCE MENSUAL',64,170,21,650,MUTED);
    const label=monthLabel(data.month);
    write(label.charAt(0).toUpperCase()+label.slice(1),64,203,48,700);
    const value=signed(data.balance);let size=132;
    ctx.font=`750 ${size}px Manrope, system-ui, sans-serif`;
    while(ctx.measureText(value+' u').width>inner && size>54){size-=2;ctx.font=`750 ${size}px Manrope, system-ui, sans-serif`;}
    write(`${value} u`,57,280,size,750,color);
    write('Resultado neto de apuestas cerradas',66,430,23,500,MUTED);
    // Evolución del periodo, anclada en cero y sin reutilizar el acumulado histórico.
    const x=66,y=500,w=inner-4,h=210;
    const low=Math.min(0,...data.points),high=Math.max(0,...data.points),span=high-low || 1;
    const py=value => y+18+(high-value)/span*(h-36);
    const zeroY=py(0);
    ctx.setLineDash([5,8]);ctx.strokeStyle='#a0b2a060';ctx.beginPath();ctx.moveTo(x,zeroY);ctx.lineTo(x+w,zeroY);ctx.stroke();ctx.setLineDash([]);
    write('0',38,zeroY-8,14,600,MUTED);
    const pts=data.points.map((value,i)=>[x+i/Math.max(1,data.points.length-1)*w,py(value)]);
    if(pts.length>1){
      // Recortar en el cero mantiene exacto el cambio de color, incluso entre apuestas.
      for (const positive of [true,false]) {
        const tone=positive?GREEN:'#ff717d';
        const top=positive?y:zeroY, bottom=positive?zeroY:y+h;
        if(bottom<=top)continue;
        ctx.save();ctx.beginPath();ctx.rect(x-8,top,w+16,bottom-top);ctx.clip();
        const area=ctx.createLinearGradient(0,zeroY,0,positive?y:y+h);
        area.addColorStop(0,tone+'00');area.addColorStop(1,tone+'32');
        ctx.beginPath();ctx.moveTo(pts[0][0],zeroY);pts.forEach(([a,b])=>ctx.lineTo(a,b));ctx.lineTo(pts.at(-1)[0],zeroY);ctx.closePath();ctx.fillStyle=area;ctx.fill();
        ctx.beginPath();pts.forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.strokeStyle=tone;ctx.lineWidth=4;ctx.lineJoin='round';ctx.stroke();
        ctx.restore();
      }
      // Los tramos exactamente a cero permanecen neutros.
      ctx.beginPath();
      pts.forEach(([a,b],i)=>{if(i && data.points[i]===0 && data.points[i-1]===0){ctx.moveTo(...pts[i-1]);ctx.lineTo(a,b);}});
      ctx.strokeStyle=MUTED;ctx.lineWidth=4;ctx.stroke();
      const last=pts.at(-1),lastValue=data.points.at(-1);ctx.beginPath();ctx.arc(last[0],last[1],6,0,Math.PI*2);ctx.fillStyle=lastValue>0?GREEN:lastValue<0?'#ff717d':WHITE;ctx.fill();
    }
    write(annual?'Inicio del año · 0 u':'Inicio del mes · 0 u',66,729,21,500,MUTED);
    write(`${data.settled} apuestas cerradas`,right,729,21,500,MUTED,'right');
    ctx.fillStyle='#34453b';ctx.fillRect(64,781,inner,1);
    const metrics=[
      {label:'YIELD',value:data.yield===null?'—':`${signed(data.yield)} %`,x:66,color},
      {label:'ACIERTO',value:data.hitRate===null?'—':`${format(data.hitRate,1)} %`,x:377,color:WHITE},
      {label:'GANADAS',value:data.wins,x:665,color:WHITE,dot:GREEN},
      {label:'PERDIDAS',value:data.losses,x:888,color:WHITE,dot:'#ff717d'},
      {label:'ANULADAS',value:data.voids,x:1110,color:WHITE,dot:MUTED},
    ];
    metrics.forEach(metric=>{
      let labelX=metric.x;
      if(metric.dot){ctx.beginPath();ctx.arc(metric.x+4,827,5,0,Math.PI*2);ctx.fillStyle=metric.dot;ctx.fill();labelX+=17;}
      write(metric.label,labelX,817,19,650,MUTED);
      write(metric.value,metric.x,848,43,700,metric.color);
    });
    const monthNote=data.pending?`${data.settled} apuestas liquidadas · ${data.pending} pendientes excluidas del balance`:`${data.settled} apuestas liquidadas · Resultados expresados en unidades`;
    write(monthNote,66,914,19,500,MUTED);
    footer();
    return canvas;
  };
  window.SigmaMonthlyArt={render,format,signed,monthLabel,monthNames};
})();
