export const CONFIG=Object.freeze({
 version:'sigma-goals-0.2.0-experimental',
 currentHalfLifeDays:90,previousHalfLifeDays:90,previousBaseWeight:.10,
 previousToCurrentCap:.15,
 regularizationCandidates:[.01,.05,.2,.5],
 fallbackRegularization:.05,
 gradientTolerance:1e-7,objectiveTolerance:1e-11,maxIterations:3000,
 lowEffectiveSample:8,beginningSeasonMaxGames:5,
 resultDelayHours:3,
});
