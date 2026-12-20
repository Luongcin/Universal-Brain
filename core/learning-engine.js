/* Universal Brain Learning Engine
 * Finds repeated patterns and proposes consolidation; never rewrites memory automatically.
 */
(function(root){
 "use strict";
 const stop=new Set(["va","la","cua","cho","voi","mot","nhung","cac","trong","tren","duoi","khi","thi","ma","da","se","co","khong","toi","ban","nay","do","gi","nao","the","nhu","tu","den","ve","hay","can","duoc","ra","vao","tai","theo","neu","vi","de","hon","rat","nhieu"]);
 function norm(v){return String(v||"").toLocaleLowerCase("vi").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").replace(/[^a-z0-9]+/g," ").trim();}
 function terms(v){return [...new Set(norm(v).split(/\s+/).filter(x=>x.length>2&&!stop.has(x)))];}
 function eligible(rows){return (Array.isArray(rows)?rows:[]).filter(r=>r&&r.type!=="conversation"&&String(r.content||"").trim());}
 function discoverPatterns(rows,limit){
  const docs=eligible(rows), df=new Map(), samples=new Map();
  for(const r of docs){const ts=terms([r.title,r.content,r.tags||[]].join(" "));for(const t of ts){df.set(t,(df.get(t)||0)+1);if(!samples.has(t))samples.set(t,[]);samples.get(t).push(r);}}
  return [...df.entries()].filter(([t,n])=>n>=2).map(([term,count])=>({term,count,coverage:Number((count/Math.max(1,docs.length)).toFixed(2)),recordIds:samples.get(term).slice(0,5).map(r=>r.id),titles:samples.get(term).slice(0,3).map(r=>r.title||r.type),status:"recurring-pattern-not-verified"}))
   .sort((a,b)=>b.count-a.count||a.term.localeCompare(b.term)).slice(0,Math.max(1,Math.min(12,Number(limit)||6)));
 }
 function overlap(a,b){
  const A=new Set(terms([a.title,a.content].join(" "))),B=new Set(terms([b.title,b.content].join(" ")));
  if(!A.size||!B.size)return 0;let n=0;for(const x of A)if(B.has(x))n++;
  return n/(A.size+B.size-n);
 }
 function proposeConsolidation(rows){
  const docs=eligible(rows),out=[];
  for(let i=0;i<docs.length;i++)for(let j=i+1;j<docs.length;j++){
   const similarity=overlap(docs[i],docs[j]);
   if(similarity>=0.72)out.push({leftId:docs[i].id,rightId:docs[j].id,similarity:Number(similarity.toFixed(3)),action:"review-possible-duplicate",autoApplied:false});
   if(out.length>=20)return out;
  }
  return out;
 }
 function analyze(rows){return {patterns:discoverPatterns(rows),consolidation:proposeConsolidation(rows),recordsAnalyzed:eligible(rows).length,mode:"candidate-discovery-only"};}
 function selfTest(){
  const rows=[
   {id:"x",type:"knowledge",title:"Bộ nhớ tri thức",content:"Bộ nhớ lưu tri thức và liên kết"},
   {id:"y",type:"knowledge",title:"Liên kết tri thức",content:"Tri thức được lưu trong bộ nhớ"},
   {id:"z",type:"memory",title:"Trải nghiệm khác",content:"Một ghi nhận riêng biệt"}
  ];
  const result=analyze(rows);
  return [
   {name:"Phát hiện khái niệm lặp",ok:result.patterns.some(p=>p.term==="tri"||p.term==="thuc"||p.term==="bo")},
   {name:"Không tự sửa ký ức",ok:result.consolidation.every(p=>p.autoApplied===false)},
   {name:"Loại hội thoại khỏi học mẫu",ok:analyze(rows.concat([{id:"c",type:"conversation",content:"tri thức bộ nhớ"}])).recordsAnalyzed===3}
  ];
 }
 root.UniversalBrainLearning=Object.freeze({discoverPatterns,proposeConsolidation,analyze,selfTest});
})(window);
