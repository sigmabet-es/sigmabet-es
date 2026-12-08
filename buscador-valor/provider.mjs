import {inScope} from './markets.mjs';
import {RULES} from './core.mjs';
export const REQUEST_COST=2;
export const SPORT='soccer_spain_la_liga';
export const BOOKMAKERS=['pinnacle','unibet_eu','williamhill','betclic_fr','betsson','marathonbet'];
const aliases={
 'athletic-club':['Athletic Bilbao','Athletic Club'], 'atletico-de-madrid':['Atletico Madrid','Atlético Madrid'], 'ca-osasuna':['Osasuna'], 'rcd-espanyol':['Espanyol'], 'fc-barcelona':['Barcelona'], 'getafe-cf':['Getafe'], 'malaga-cf':['Malaga','Málaga'], 'real-madrid':['Real Madrid'], 'rayo-vallecano':['Rayo Vallecano'], 'levante-ud':['Levante'], 'real-betis':['Real Betis'], 'real-sociedad':['Real Sociedad'], 'villarreal-cf':['Villarreal'], 'valencia-cf':['Valencia'], 'deportivo-alaves':['Alaves','Alavés'], 'elche-cf':['Elche'], 'celta':['Celta Vigo'], 'sevilla-fc':['Sevilla'], 'rc-deportivo':['Deportivo La Coruna','Deportivo La Coruña'], 'racing-club':['Racing Santander'], 'external-girona':['Girona'], 'ud-las-palmas':['Las Palmas'], 'cd-leganes':['Leganes'], 'external-mallorca':['Mallorca'], 'real-valladolid':['Valladolid']
};
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export function adaptOdds(events,fixtures,teams,receivedAt){
 if(!Array.isArray(events))throw Error('Respuesta de cuotas inválida');
 const lookup=new Map();for(const t of teams)for(const name of [t.name,...(aliases[t.id]||[])]){const key=norm(name);if(lookup.has(key)&&lookup.get(key)!==t.id)throw Error('Alias ambiguo');lookup.set(key,t.id);}
 const quotes=[],issues=[];for(const e of events){
 if(e.sport_key!==SPORT||Date.parse(e.commence_time)<=Date.parse(receivedAt))continue;
 const home=lookup.get(norm(e.home_team)),away=lookup.get(norm(e.away_team));
 const matches=fixtures.filter(m=>m.competitionId==='laliga'&&['programado','proximo'].includes(m.status)&&m.timeStatus!=='pending'&&m.homeTeamId===home&&m.awayTeamId===away&&Math.abs(Date.parse(m.startDate)-Date.parse(e.commence_time))<=300000);
 if(!home||!away||matches.length!==1){issues.push({eventId:e.id,reason:'Equipos u horario no coinciden de forma única; se excluye'});continue;}const match=matches[0];
 for(const b of e.bookmakers||[]){if(!BOOKMAKERS.includes(b.key))continue;for(const market of b.markets||[]){
 const capturedAt=market.last_update||b.last_update;if(!Number.isFinite(Date.parse(capturedAt))||Date.parse(capturedAt)>Date.parse(receivedAt)||Date.parse(capturedAt)>=Date.parse(match.startDate)){issues.push({eventId:e.id,bookmaker:b.key,reason:'Hora de proveedor inválida'});continue;}
 for(const o of market.outcomes||[]){let id=null;
 if(market.key==='h2h')id=o.name===e.home_team?'1':o.name===e.away_team?'2':o.name==='Draw'?'X':null;
 if(market.key==='spreads'&&o.point===-1.5)id=o.name===e.home_team?'h-1.5':o.name===e.away_team?'a-1.5':null;
 if(market.key==='totals'){if(o.name==='Over'&&[.5,1.5,2.5].includes(o.point))id='over'+o.point;if(o.name==='Under'&&[3.5,4.5].includes(o.point))id='under'+o.point;}
 if(!id||!inScope(id)||!Number.isFinite(o.price)||o.price<=1)continue;
 quotes.push({id:['toa',e.id,b.key,id,capturedAt,o.price].join(':'),matchId:match.id,market:id,line:market.key==='h2h'?null:String(o.point),odds:o.price,bookmaker:b.title||b.key,bookmakerKey:b.key,capturedAt,receivedAt,recordedAt:receivedAt,source:'https://the-odds-api.com/',provider:'the-odds-api',providerEventId:e.id,providerMarket:market.key,providerTeams:{home:e.home_team,away:e.away_team},providerStartDate:e.commence_time,commission:0,rules:RULES,rulesBasis:'LaLiga regular-time standardized full-game market; no period markets, exchanges or push lines'});
 }}}
 }return {quotes,issues};
}
export function collectionDecision(fixtures,ledger,now,{manual=false}={}){
 const month=now.slice(0,7),usage=ledger.month===month?ledger.reservedCredits:0;
 if(usage+REQUEST_COST>450)return {collect:false,reason:'Presupuesto mensual de seguridad agotado',month,usage};
 if(ledger.lastAttemptAt&&Date.parse(now)-Date.parse(ledger.lastAttemptAt)<(manual?1:ledger.lastOutcome==='error'?5:50)*60000)return {collect:false,reason:'Espera de seguridad entre consultas; aún no se repite la captura',month,usage};
 const imminent=fixtures.some(m=>m.competitionId==='laliga'&&['programado','proximo'].includes(m.status)&&m.timeStatus!=='pending'&&Date.parse(m.startDate)>Date.parse(now)&&Date.parse(m.startDate)<=Date.parse(now)+3*3600000);
 return {collect:imminent,reason:imminent?'Partido en próximas 3 horas':'Sin partidos confirmados en próximas 3 horas',month,usage};
}
