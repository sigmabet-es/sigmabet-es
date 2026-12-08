// Scope of new searches. Archived predictions retain their original markets.
export const MARKET_SCOPE='requested-2026-11-07';
export const MARKET_FAMILIES=[
 {id:'win',label:'Equipo gana',model:true,automatic:true,detail:'Victoria local o visitante; el empate no es una selección.'},
 {id:'double',label:'Equipo gana o empata',model:true,automatic:false,detail:'Local o empate / visitante o empate. Cuotas manuales o CSV por ahora.'},
 {id:'goals',label:'Total goles',model:true,automatic:true,detail:'Más/menos en las líneas binarias implementadas, cuando haya cuota.'},
 {id:'team-goals',label:'Goles por equipo',model:true,automatic:false,detail:'Más/menos del local o visitante. Cuotas manuales o CSV por ahora.'},
 {id:'corners',label:'Total córners',model:false,automatic:false,detail:'No evaluable: pendiente de modelo específico de córners y cuotas compatibles.'},
 {id:'team-corners',label:'Córners por equipo',model:false,automatic:false,detail:'No evaluable: pendiente de modelo por equipo y cuotas compatibles.'},
 {id:'keeper-saves',label:'Paradas portero',model:false,automatic:false,detail:'No evaluable: faltan datos por portero, titularidad/minutos, reglas y modelo específico.'}
];
export function marketFamily(id){
 if(['1','2'].includes(id))return 'win';
 if(['1X','X2'].includes(id))return 'double';
 if(/^(?:over|under)\d+\.5$/.test(id))return 'goals';
 if(/^[ha](?:over|under)\d+\.5$/.test(id))return 'team-goals';
 return null;
}
export const inScope=id=>marketFamily(id)!==null;
