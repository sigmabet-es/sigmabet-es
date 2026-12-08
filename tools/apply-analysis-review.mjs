import fs from 'node:fs';
const path='data/prepartido/laliga.json',review=JSON.parse(fs.readFileSync('data/prepartido/review-20261106.json')),data=JSON.parse(fs.readFileSync(path));
const names=Object.fromEntries(data.teams.map(t=>[t.name,t.id]));Object.assign(names,{'R. Racing Club':'racing-club','RC Deportivo':'rc-deportivo','RCD Espanyol de Barcelona':'rcd-espanyol','Málaga CF':'malaga-cf','Celta':'celta'});
let added=0,corrected=0;const mismatches=[];
for(const r of review.records){const home=names[r.home],away=names[r.away];const m=data.matches.find(m=>m.homeTeamId===home&&m.awayTeamId===away);if(!m)throw Error('Unmapped fixture '+r.home+' '+r.away);
 if(m.resultReviewAt===review.reviewedAt)continue;
 const previous=structuredClone(m);delete previous.resultVersions;
 const summer=r.date<'2026-10-25'?2:1;const startDate=new Date(r.date+'T'+r.timeMadrid+':00+'+String(summer).padStart(2,'0')+':00').toISOString();
 const finished=r.homeGoals!=null,changed=Date.parse(m.startDate)!==Date.parse(startDate)||finished&&(m.status!=='finalizado'||m.score?.home!==r.homeGoals||m.score?.away!==r.awayGoals)||!finished&&Date.parse(m.startDate)!==Date.parse(startDate);
 if(changed){if(m.status==='finalizado'&&finished&&(m.score?.home!==r.homeGoals||m.score?.away!==r.awayGoals))mismatches.push({id:m.id,before:m.score,after:{home:r.homeGoals,away:r.awayGoals}});
 m.resultVersions??=[];m.resultVersions.push({recordedAt:review.reviewedAt,previous,source:r.source});
 if(finished&&m.status!=='finalizado')added++;else corrected++;
 m.startDate=startDate;m.localDate=r.date;m.localTime=r.timeMadrid;m.timeStatus='confirmed';
 if(finished){m.status='finalizado';m.score={home:r.homeGoals,away:r.awayGoals};m.availableAt=review.reviewedAt;m.source='LALIGA · revisión manual de resultados';m.resultSource=r.source;m.availabilityBasis='recorded manual review; prior publication time unverified';}
 else{m.status='proximo';m.score=null;}
 }
 m.resultReviewAt=review.reviewedAt;m.resultReviewSource=r.source;
}
data.resultReview={at:review.reviewedAt,rounds:[1,11],newResults:added,otherCorrections:corrected,scoreDisagreements:mismatches,publicationTimeNotBackdated:true};fs.writeFileSync(path,JSON.stringify(data,null,2)+'\n');console.log(JSON.stringify(data.resultReview,null,2));
