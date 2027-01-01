export function resultBreakdown({counts, total}) {
  return [['win','Ganadas'], ['void','Anuladas'], ['loss','Perdidas']]
    .filter(([key]) => key !== 'void' || counts.void > 0)
    .map(([key,label]) => ({
      key, label, count:counts[key], share:total ? counts[key]/total : 0
    }));
}

export function registrySummary(rows, finalBalance) {
  const counts = {win:0,loss:0,void:0};
  let balance = 0, stake = 0, odds = 0;
  for (const row of rows) {
    if (row.state === 'pending') continue;
    counts[row.state]++;
    stake += row.stake;
    odds += row.odd;
    balance += row.profit;
  }
  const decided = counts.win + counts.loss, total = decided + counts.void;
  if (total && Number.isFinite(finalBalance)) balance = finalBalance;
  return {
    counts,total,balance,stake,
    hit:decided ? counts.win/decided : null, yield:stake ? balance/stake : null,
    avgStake:total ? stake/total : null, avgOdd:total ? odds/total : null
  };
}

// Cada fila llega normalizada. Las apuestas del mismo día conservan el orden del gráfico.
export function registryStats(rows, finalBalance) {
  const ordered = rows.filter(r => r.state !== 'pending').sort((a,b) => a.day - b.day);
  const summary = registrySummary(ordered, finalBalance);
  const ranges = [
    {label:'Menos de 1,50', limit:1.5}, {label:'1,50 – 1,74', limit:1.75},
    {label:'1,75 – 1,99', limit:2}, {label:'2,00 – 2,49', limit:2.5},
    {label:'2,50 o más', limit:Infinity}
  ].map(range => ({...range,count:0}));
  const months = new Map(), competitions = new Map();
  let balance = 0, peak = 0, low = 0, drawdown = 0;
  let previous, run = 0, wins = 0, losses = 0;
  for (const [i,row] of ordered.entries()) {
    ranges.find(range => row.odd < range.limit).count++;
    balance += row.profit;
    if (i === ordered.length - 1 && Number.isFinite(finalBalance)) balance = finalBalance;
    peak = Math.max(peak,balance);
    low = Math.min(low,balance);
    drawdown = Math.max(drawdown,peak-balance);
    if (row.state !== 'void') {
      run = previous === row.state ? run + 1 : 1;
      previous = row.state;
      if (previous === 'win') wins = Math.max(wins,run);
      else losses = Math.max(losses,run);
    }
    months.set(row.month,(months.get(row.month) || 0) + row.profit);
    for (const name of row.leagues) {
      const group = competitions.get(name) || {name,count:0,balance:0,stake:0};
      group.count++;
      group.balance += row.profit;
      group.stake += row.stake;
      competitions.set(name,group);
    }
  }
  const monthly = [...months.values()].map(n => Math.round(n*100));
  return {
    ...summary,peak,low,drawdown,wins,losses,ranges,
    positive:monthly.filter(n => n>0).length, negative:monthly.filter(n => n<0).length,
    competitions:[...competitions.values()].sort((a,b) => b.count-a.count || a.name.localeCompare(b.name,'es'))
  };
}

// Intervalo inclusivo hasta hoy, con días de calendario locales para evitar saltos por horario de verano.
export function registryPeriod(key, today = new Date()) {
  const months = new Map([['1m',1],['3m',3],['6m',6],['1y',12]]);
  if (key !== '7d' && !months.has(key)) return null;
  const year = today.getFullYear(), month = today.getMonth(), day = today.getDate();
  const start = new Date(year, month, day - 6);
  if (key !== '7d') {
    const target = month - months.get(key);
    const last = new Date(year, target + 1, 0).getDate();
    start.setFullYear(year, target, Math.min(day,last) + 1);
  }
  const pad = n => String(n).padStart(2,'0');
  const iso = d => [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
  return {from:iso(start),to:iso(today)};
}
