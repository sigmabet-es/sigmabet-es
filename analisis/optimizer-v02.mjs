const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),maxAbs=a=>Math.max(...a.map(Math.abs));
export function minimize(objective,initial,options={}){
 const {maxIterations=3000,gradientTolerance=1e-7,objectiveTolerance=1e-11}=options;
 let x=initial.slice(),state=objective(x),change=Infinity,history=[],iterations=0,converged=false,reason='maximum_iterations';const trace=[];
 for(;iterations<maxIterations;iterations++){
 const norm=maxAbs(state.gradient);if(norm<=gradientTolerance&&change<=objectiveTolerance){converged=true;reason='gradient_and_objective';break;}
 const q=state.gradient.slice(),alpha=[];
 for(let i=history.length-1;i>=0;i--){const h=history[i];alpha[i]=h.rho*dot(h.s,q);for(let j=0;j<q.length;j++)q[j]-=alpha[i]*h.y[j];}
 const last=history.at(-1),scale=last?dot(last.s,last.y)/dot(last.y,last.y):1;let direction=q.map(v=>v*scale);
 for(let i=0;i<history.length;i++){const h=history[i],beta=h.rho*dot(h.y,direction);for(let j=0;j<direction.length;j++)direction[j]+=h.s[j]*(alpha[i]-beta);}
 direction=direction.map(v=>-v);if(dot(direction,state.gradient)>=0){direction=state.gradient.map(v=>-v);history=[];}
 const slope=dot(state.gradient,direction);let step=1,next,nextX,accepted=false;
 for(let k=0;k<45;k++){nextX=x.map((v,i)=>v+step*direction[i]);next=objective(nextX);if(Number.isFinite(next.value)&&next.value<=state.value+1e-4*step*slope+4*Number.EPSILON*Math.max(1,Math.abs(state.value))){accepted=true;break;}step*=.5;}
 if(!accepted){reason='line_search_failed';break;}
 const s=nextX.map((v,i)=>v-x[i]),y=next.gradient.map((v,i)=>v-state.gradient[i]),sy=dot(s,y);if(sy>1e-24){history.push({s,y,rho:1/sy});if(history.length>10)history.shift();}
 change=Math.abs(next.value-state.value)/Math.max(1,Math.abs(state.value));x=nextX;state=next;
 if(iterations%20===0)trace.push({iteration:iterations+1,objective:state.value,gradientInfinityNorm:maxAbs(state.gradient),relativeObjectiveChange:change});
 }
 return {x,diagnostics:{converged,reason,iterations,objective:state.value,gradientInfinityNorm:maxAbs(state.gradient),relativeObjectiveChange:Number.isFinite(change)?change:null,gradientTolerance,objectiveTolerance,maxIterations,trace}};
}
