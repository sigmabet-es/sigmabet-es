export const TIME_ZONE='Atlantic/Canary';
export function dayKey(value){const parts=new Intl.DateTimeFormat('en-GB',{timeZone:TIME_ZONE,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(value));return ['year','month','day'].map(t=>parts.find(p=>p.type===t).value).join('-');}
export function isPrematch(match,now=Date.now()){return ['programado','proximo'].includes(match.status)&&match.timeStatus!=='pending'&&Date.parse(match.startDate)>Number(now);}
export function agenda(rows,now=Date.now()){
 const today=dayKey(now),tomorrow=dayKey(Number(now)+86400000);
 const sorted=rows.slice().sort((a,b)=>Date.parse(a.startDate)-Date.parse(b.startDate));
 return [{label:'Hoy',day:today,matches:sorted.filter(r=>dayKey(r.startDate)===today)},{label:'Mañana',day:tomorrow,matches:sorted.filter(r=>dayKey(r.startDate)===tomorrow)}];
}
