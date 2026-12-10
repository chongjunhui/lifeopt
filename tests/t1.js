const E = require('../src/engine.js');
const W = (p)=>{const o={};E.OBJ.forEach((k,i)=>o[k]=E.PRESETS[p].w[i]);return o;};
const base = { age:22,target:70,background:'middle',education:'undergraduate',employment:'student',family:'none',health:'none',support:'strong',living:'moderate',savings:5000,income:1500,essential:1250,debt:12000,weights:W('career') };
function show(name,cfg){
  const t=Date.now(); const P=E.plan(cfg); const s=P.summary;
  console.log('\n==',name,'Z=',P.Z.toFixed(4),'iters',P.iterations,(Date.now()-t)+'ms');
  console.log(' hours', E.ACT.map(a=>a+':'+s.hours[a].toFixed(1)).join(' '));
  console.log(' fin  ', Object.entries(s.fin).map(([k,v])=>k+':'+Math.round(v)).join(' '));
  console.log(' outAvg', E.OBJ.map((k,i)=>k+':'+(s.outAvg[i]*100).toFixed(0)).join(' '));
  const c=P.curves; const L=c.ages.length-1;
  console.log(' end NW',Math.round(c.wealth[L]),' C',c.indices.career[L],'R',c.indices.relationships[L],'S',c.indices.wellbeing[L],'H',c.indices.happiness[L],'F',c.indices.freedom[L]);
  console.log(' ms', P.milestones.map(m=>m.age.toFixed(0)+':'+m.title).join(' | '));
  return P;
}
const A = show('A career',base);
show('A relationships',{...base,weights:W('relationships')});
show('A wealth',{...base,weights:W('wealth')});
show('A wellbeing',{...base,weights:W('wellbeing')});
const B = show('B constrained',{...base,background:'low',family:'parents',support:'moderate',savings:2000,income:1200,essential:1150,debt:21000});
show('C pro',{age:40,target:80,background:'middle',education:'postgraduate',employment:'employed',family:'both',health:'none',support:'moderate',living:'moderate',savings:180000,income:6400,essential:3400,debt:60000,weights:{wealth:30,career:25,relationships:90,wellbeing:85,happiness:60,freedom:80}});
