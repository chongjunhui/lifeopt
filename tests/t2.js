const E = require('../src/engine.js');
const W = (p)=>{const o={};E.OBJ.forEach((k,i)=>o[k]=E.PRESETS[p].w[i]);return o;};
const base = { age:22,target:70,background:'middle',education:'undergraduate',employment:'student',family:'none',health:'none',support:'strong',living:'moderate',savings:5000,income:1500,essential:1250,debt:12000,weights:W('career') };
let seed=7; const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
for (const [name,cfg] of [['career',base],['rel',{...base,weights:W('relationships')}],['B',{...base,background:'low',family:'parents',weights:W('career')}]]) {
  const P=E.plan(cfg,{maxIter:300}); const {ctx,st0,grid,res}=P; const n=res.n;
  const scr={a:E.scratchState(),b:E.scratchState(),out:new Float64Array(6)};
  const norm=(()=>{let s=0;for(let p=0;p<grid.T;p++)s+=Math.exp(-E.K.discount*(grid.ages[p]-grid.ages[0]))*grid.dt;return s;})();
  const Z0=E.tailZ(ctx,grid,0,st0,res.X,0,n,scr)/norm;
  let best=Z0, tries=0, improved=0;
  for(let t=0;t<4000;t++){
    const X=Float64Array.from(res.X);
    // random feasible perturbation of a random period block, via projecting
    const p=Math.floor(rnd()*n), o=p*E.NB, mag=0.3+rnd()*1.5;
    for(let i=0;i<12;i++) X[o+i]+= (rnd()-0.5)*(i<8?mag:0.2);
    // project
    const b=res.bnds[p];
    // simple projection replicate through engine's optimise internals not exposed -> use bounds clamp + renormalise via tiny iterative
    for(let rep=0;rep<30;rep++){ let s=0; for(let i=0;i<8;i++){X[o+i]=Math.min(b.ub[i],Math.max(b.lb[i],X[o+i]));s+=X[o+i];} const d=(24-s)/8; for(let i=0;i<8;i++)X[o+i]+=d; let f=0; for(let i=8;i<12;i++){X[o+i]=Math.min(b.ub[i],Math.max(b.lb[i],X[o+i]));f+=X[o+i];} const df=(1-f)/4; for(let i=8;i<12;i++)X[o+i]+=df; }
    let ok=true; for(let i=0;i<12;i++) if(X[o+i]<b.lb[i]-1e-3||X[o+i]>b.ub[i]+1e-3) ok=false;
    let s=0;for(let i=0;i<8;i++)s+=X[o+i]; if(Math.abs(s-24)>1e-3) ok=false;
    let f=0;for(let i=8;i<12;i++)f+=X[o+i]; if(Math.abs(f-1)>1e-3) ok=false;
    if(!ok) continue; tries++;
    const Z=E.tailZ(ctx,grid,0,st0,X,0,n,scr)/norm; if(Z>Z0+1e-6){improved++; if(Z>best)best=Z;}
  }
  console.log(name,'Z0',Z0.toFixed(5),'feasible tries',tries,'improving perturbations',improved,'best',best.toFixed(5), 'gain%',((best-Z0)/Z0*100).toFixed(3));
}
