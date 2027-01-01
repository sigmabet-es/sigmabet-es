import {cardModel, dateKey, dateLabel, number, status, units} from './publication.mjs';

function lines(ctx, value, width) {
  const result = [];
  for (const paragraph of value.split(/\r?\n/)) {
    let line = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      if (line && ctx.measureText(line + ' ' + word).width > width) {
        result.push(line);
        line = '';
      }
      for (const char of (line ? ' ' : '') + word) {
        if (ctx.measureText(line + char).width > width) {
          result.push(line);
          line = '';
        }
        line += char;
      }
    }
    if (line) result.push(line);
  }
  return result;
}

// El lienzo solo ocupa el 80 % superior. composeNotice añade la banda completa.
export async function drawBet(row) {
  await document.fonts.ready;
  const model = cardModel(row);
  const css = getComputedStyle(document.documentElement);
  const token = key => css.getPropertyValue('--sb-' + key).trim();
  const white = token('text'), muted = '#aab3ae', green = '#49f597';
  const colors = {win:green, loss:token('red'), pending:'#d6dcda', void:muted};
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const font = (size, weight = 500, family = 'font') => {
    ctx.font = `${weight} ${size}px ${token(family)}`;
    ctx.letterSpacing = (family === 'title' ? -.035 * size : 0) + 'px';
  };
  const measure = (str, width, size, weight, family) => {
    font(size, weight, family);
    return lines(ctx, str, width);
  };
  const left = 88, right = 992, inner = right-left;
  const balance = model.metrics.find(m=>m.state);
  const result = model.state === 'void' ? model.label + ' · ' + balance.value : balance?.value || model.label;
  const resultSize = balance && model.state !== 'void' ? 50 : 34;
  font(resultSize,700,'title');
  const metaWidth = inner-ctx.measureText(result).width-36;
  if (metaWidth < 180) throw new Error('Revisa la longitud del balance.');
  const meta = measure([model.league,model.date].filter(Boolean).join(' · '),metaWidth,31,500);
  const metaHeight = Math.max(60,meta.length*41);
  const fixtures = model.match.split(/\s+\+\s+/);
  const titleSize = fixtures.length > 1 ? 53 : 64;
  const lineHeight = Math.ceil(titleSize*1.17);
  const match = fixtures.flatMap(game=>measure(game,inner,titleSize,750,'title'));
  const marked = model.parts.some(part=>['win','loss'].includes(part.state));
  const pickX = left+(marked ? 50 : 0);
  const parts = model.parts.map(part=>({...part,
    lines:measure(part.text,right-pickX-(part.state==='void'?160:0),39,500)
  }));
  const metrics = model.metrics.filter(m=>!m.state).map(m=>{
    const value = m.old ? m.old+' → '+m.value : m.value;
    font(46,700);
    const width = Math.max(200,ctx.measureText(value).width);
    if(width>inner) throw new Error('Revisa la longitud de las estadísticas.');
    return {...m,width};
  });
  const groups = [[]];
  let used = 0;
  for(const metric of metrics){
    if(used+metric.width>inner){ groups.push([]); used=0; }
    groups.at(-1).push(metric);
    used+=metric.width+32;
  }
  const top = 158;
  const titleY = top+48+metaHeight+44;
  const picksY = titleY+match.length*lineHeight+27;
  const divider = picksY+parts.reduce((sum,p)=>sum+p.lines.length*52+12,0)+36;
  const bottom = divider+38+groups.length*122+14;
  canvas.width = 1080;
  canvas.height = Math.ceil((bottom+112)/4)*4;
  if(canvas.height>3200) throw new Error('Demasiadas líneas para una imagen legible. Acorta las selecciones.');
  const draw = (str,x,y,size,weight,color=white,family='font',align='left')=>{
    font(size,weight,family);
    ctx.textBaseline='middle'; ctx.fillStyle=color; ctx.textAlign=align;
    ctx.fillText(str,x,y);
    return ctx.measureText(str).width;
  };
  const rule = (x,y,w,h=2,color='#ffffff20')=>{
    ctx.fillStyle=color; ctx.fillRect(x,y,w,h);
  };
  rule(0,0,1080,canvas.height,'#090b0b');
  draw('σ',42,72,88,800,green,'title');
  draw('SigmaBet',111,79,53,800,white,'title');
  draw('sigmabet.es',1038,81,31,600,muted,'font','right');

  // Misma base, dirección y paradas que las tarjetas del registro.
  const tint = {win:'24 211 119',loss:'255 75 105'}[model.state] || '162 175 168';
  const wash = ctx.createLinearGradient(36,0,1044,0);
  for(const [stop,alpha] of [[0,.145],[.12,.09],[.29,.036],[.47,.009],[.64,0]]){
    wash.addColorStop(stop,`rgb(${tint} / ${alpha})`);
  }
  const edge = ctx.createLinearGradient(36,0,1044,0);
  edge.addColorStop(0,`rgb(${tint} / .28)`);
  edge.addColorStop(.4,'#282e2b'); edge.addColorStop(1,'#232825');
  ctx.beginPath(); ctx.roundRect(36,top,1008,bottom-top,36);
  ctx.fillStyle='#101312'; ctx.fill(); ctx.fillStyle=wash; ctx.fill();
  ctx.strokeStyle=edge; ctx.lineWidth=3; ctx.stroke();

  const mid = top+48+metaHeight/2;
  meta.forEach((line,i)=>draw(line,left,mid+(i-(meta.length-1)/2)*41,31,500,muted));
  draw(result,right,mid,resultSize,700,colors[model.state],'title','right');
  match.forEach((line,i)=>{
    let x=left;
    for(const text of line.split(/(\bvs\b\.?)/i)){
      const vs=/^vs\.?$/i.test(text);
      x+=draw(text,x,titleY+(i+.5)*lineHeight,vs?titleSize*.8:titleSize,vs?500:750,vs?muted:white,'title');
    }
  });
  let y=picksY;
  for(const part of parts){
    const isVoid = part.state==='void';
    if(marked && ['win','loss'].includes(part.state)){
      const cy=y+25;
      ctx.beginPath();
      if(part.state==='win'){
        ctx.moveTo(left+2,cy);ctx.lineTo(left+11,cy+9);ctx.lineTo(left+29,cy-10);
      }else{
        ctx.moveTo(left+5,cy-10);ctx.lineTo(left+25,cy+10);
        ctx.moveTo(left+5,cy+10);ctx.lineTo(left+25,cy-10);
      }
      ctx.strokeStyle=colors[part.state];ctx.lineWidth=5;ctx.lineCap=ctx.lineJoin='round';ctx.stroke();
    }
    if(isVoid) draw('Anulada',right,y+26,29,500,muted,'font','right');
    for(const line of part.lines){
      const width=draw(line,pickX,y+26,39,500,isVoid?muted:'#ced6d2');
      if(isVoid)rule(pickX,y+26,width,3,muted);
      y+=52;
    }
    y+=12;
  }
  rule(left,divider,inner);
  y=divider+38;
  for(const group of groups){
    const gap=(inner-group.reduce((sum,m)=>sum+m.width,0))/Math.max(1,group.length-1);
    let x=left;
    for(const m of group){
      draw(m.label,x,y+17,29,500,muted);
      if(m.old){
        const width=draw(m.old,x,y+78,46,700,muted);
        rule(x,y+78,width,3,muted);
        draw(' → '+m.value,x+width,y+78,46,700);
      }else draw(m.value,x,y+78,46,700);
      x+=m.width+gap;
    }
    y+=122;
  }
  draw('Más datos. Menos fe.',540,bottom+57,30,550,muted,'font','center');
  canvas.setAttribute('aria-label',[model.date,model.league,model.match,model.label,...model.parts.map(p=>p.text),...model.metrics.map(m=>m.label+' '+m.value)].join(' · '));
  return canvas;
}

// El día es el de la columna Fecha de Tracking, sin convertirlo a la zona del navegador.
export function dailyResults(rows, date) {
  const entries = rows.filter(row => dateKey(row.fecha) === date);
  const counts = {win:0, loss:0, void:0, pending:0};
  let balance = 0;
  for (const row of entries) {
    const state = status(row.resultado);
    counts[state]++;
    if (state === 'pending') continue;
    const profit = number(row.profit);
    if (state !== 'void' && (!String(row.profit ?? '').trim() || !Number.isFinite(profit))) {
      throw new Error('Falta el balance de ' + row.partido + '. Revisa la columna de beneficio en Tracking.');
    }
    if (state !== 'void') balance += profit;
  }
  const settled = entries.length - counts.pending;
  return {date, counts, settled, balance: settled ? Number(balance.toFixed(8)) : null, cards: entries.map(cardModel)};
}

export async function drawDailyResults(day) {
  await document.fonts.ready;
  if (!day.cards.length) throw new Error('No hay apuestas para esta fecha.');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const css = getComputedStyle(document.documentElement);
  const token = key => css.getPropertyValue('--sb-' + key).trim();
  const white = token('text'), muted = '#b7bdb9', green = token('green');
  const colors = {win:green, loss:token('red'), pending:token('pending'), void:muted};
  const font = (size,weight) => {
    const heading = weight >= 700;
    ctx.font = weight + ' ' + size + 'px ' + token(heading ? 'title' : 'font');
    ctx.letterSpacing = (heading ? -size*.03 : 0) + 'px';
  };
  const width = (text,size,weight) => {
    font(size,weight);
    return ctx.measureText(text).width;
  };
  const write = (str,x,y,size,weight=500,color=white,align='left') => {
    font(size,weight);
    ctx.fillStyle=color;
    ctx.textBaseline='middle';
    ctx.textAlign=align;
    ctx.fillText(str,x,y);
    return ctx.measureText(str).width;
  };
  const rule = (x,y,w,h=2) => {
    ctx.fillStyle='#ffffff1a';
    ctx.fillRect(x,y,w,h);
  };
  const stats = [['win','ganada'],['loss','perdida'],['void','anulada'],['pending','pendiente']]
    .filter(([key])=>day.counts[key])
    .map(([key,label])=>({color:colors[key],text:day.counts[key]+' '+label+(day.counts[key]===1?'':'s')}));
  const count = day.cards.length===1 ? '1 apuesta' : day.cards.length+' apuestas';
  const summary = [[{text:count,color:white}]];
  let used=width(count,28,500);
  for (const stat of stats) {
    const w=width(stat.text,28,500);
    if (used+50+w>742) { summary.push([]); used=0; }
    summary.at(-1).push(stat);
    used+=w+50;
  }
  const start = 260+summary.length*40;
  const list = day.cards.map(card=>{
    const result = ['pending','void'].includes(card.state) ? card.label : card.metrics.find(m=>m.state).value;
    const available=908-width(result,38,700)-36;
    if (available<180) throw new Error('Revisa la longitud del balance.');
    font(39,700);
    const title=card.match.split(/\s+\+\s+/).flatMap(match=>lines(ctx,match,available));
    font(30,500);
    const selection=lines(ctx,card.parts.map(p=>p.text+(p.state==='void'?' (anulada)':'')).join(' + '),908);
    const metrics=[[]];
    let rowWidth=0;
    for (const m of card.metrics.filter(m=>!m.state)) {
      const w=width(m.label,27,500)+12+width(m.value,29,600);
      if (w>908) throw new Error('Revisa la longitud de las estadísticas.');
      if (rowWidth+w>908) { metrics.push([]); rowWidth=0; }
      metrics.at(-1).push(m);
      rowWidth+=w+60;
    }
    const height=106+title.length*48+selection.length*40+metrics.length*38;
    return {card,title,selection,metrics,result,height};
  });
  const height=Math.ceil((start+list.reduce((sum,item)=>sum+item.height+18,0)+78)/4)*4;
  if (height>3200) throw new Error('El resumen supera la altura legible de una imagen. Descarga las apuestas por separado.');
  canvas.width=1080; canvas.height=height;
  ctx.fillStyle=token('bg'); ctx.fillRect(0,0,1080,height);
  write('σ',48,60,78,800,green);
  write('SigmaBet',110,66,46,800);
  write(dateLabel(day.date),1028,66,30,500,muted,'right');
  rule(52,119,976);
  write('Resultados del día',52,187,58,750);
  const amount=day.balance==null?'—':units(day.balance);
  write(amount,1028,187,62,750,day.balance>0?green:day.balance<0?colors.loss:white,'right');
  write(day.counts.pending?'Balance parcial':'Balance neto',1028,244,27,500,muted,'right');
  summary.forEach((row,i)=>{
    let x=54;
    for (const item of row) {
      if (x>54) { rule(x+24,231+i*40,2,26); x+=50; }
      x+=write(item.text,x,244+i*40,28,500,item.color);
    }
  });
  let y=start;
  for (const {card,title,selection,metrics,result,height:h} of list) {
    const accent=colors[card.state];
    const bg=ctx.createLinearGradient(52,0,1028,0);
    bg.addColorStop(0,card.state==='void'?'#222422':token(card.state+'-start'));
    bg.addColorStop(.8,'#121514');
    ctx.beginPath(); ctx.roundRect(52,y,976,h,24);
    ctx.fillStyle=bg; ctx.fill();
    ctx.strokeStyle=accent; ctx.lineWidth=2; ctx.globalAlpha=.18; ctx.stroke(); ctx.globalAlpha=1;
    let pos=y+28;
    write(result,994,pos+24,38,700,accent,'right');
    for (const line of title) { write(line,86,pos+24,39,700); pos+=48; }
    pos+=9;
    for (const line of selection) { write(line,86,pos+20,30,500,'#ced6d2'); pos+=40; }
    rule(86,pos+21,908);
    pos+=43;
    for (const row of metrics) {
      let x=86;
      for (const m of row) {
        if (x>86) { rule(x+29,pos+5,2,28); x+=60; }
        x+=write(m.label,x,pos+19,27,500,muted)+12;
        x+=write(m.value,x,pos+19,29,600);
      }
      pos+=38;
    }
    y+=h+18;
  }
  write('Más datos. Menos fe.',54,height-46,27,500,muted);
  write('sigmabet.es',1028,height-46,27,600,green,'right');
  return canvas;
}
