/* Universal Brain — bounded contextual BM25 retrieval.
 * Lexical relevance is a retrieval signal, never a truth or probability score.
 */
(function(root){
 "use strict";
 const VERSION="1.1.0";
 const STOP=new Set(["va","la","cua","cho","voi","mot","nhung","cac","trong","tren","duoi","khi","thi","ma","da","se","co","khong","toi","ban","nay","do","gi","nao","the","nhu","tu","den","ve","hay","can","duoc","ra","vao","tai","theo","neu","vi","de","hon","rat","nhieu","boi"]);
 function normalize(value){return String(value==null?"":value).toLocaleLowerCase("vi").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").replace(/[^a-z0-9]+/g," ").trim();}
 function tokenize(value){return normalize(value).split(/\s+/).filter(t=>t.length>1&&!STOP.has(t));}
 function counts(values){const out=new Map();for(const t of values)out.set(t,(out.get(t)||0)+1);return out;}
 function bounded(value,min,max,fallback){const n=Number(value);return Number.isFinite(n)?Math.max(min,Math.min(max,Math.floor(n))):fallback;}
 function epistemic(record,records){
  if(!record||record.type!=="knowledge")return {epistemicStatus:"not-knowledge",usableAsEvidence:false,epistemicWarning:"Không phải bản ghi tri thức."};
  const gate=root.UniversalBrainQualityGate;
  if(!gate)return {epistemicStatus:"unassessed",usableAsEvidence:false,epistemicWarning:"Cổng kiểm định chưa tải; không coi là tri thức đã xác minh."};
  const assessment=gate.assess(record,records);
  return {epistemicStatus:assessment.trainingEligible?"verified":"unverified",usableAsEvidence:assessment.trainingEligible,epistemicIssues:assessment.issues.map(x=>x.detail),epistemicWarning:assessment.warning};
 }
 function retrieve(query,records,options){
  const opts=options||{},terms=[...new Set(tokenize(query))];if(!terms.length)return [];
  const allowed=Array.isArray(opts.types)?new Set(opts.types.map(String)):null;
  const excluded=new Set(Array.isArray(opts.excludeIds)?opts.excludeIds:[]);
  const maxCandidates=bounded(opts.maxCandidates,20,10000,5000);
  const source=(Array.isArray(records)?records:[]).filter(r=>r&&r.type!=="conversation"&&!excluded.has(r.id)&&(!allowed||allowed.has(r.type))&&String(r.content||"").trim())
   .slice().sort((a,b)=>(Number(b.updatedAt||b.createdAt)||0)-(Number(a.updatedAt||a.createdAt)||0)).slice(0,maxCandidates);
  if(!source.length)return [];
  const docs=source.map(record=>{
   const title=tokenize(record.title),body=tokenize(record.content),evidence=tokenize(record.evidence),tags=tokenize(Array.isArray(record.tags)?record.tags.join(" "):"");
   const tfTitle=counts(title),tfBody=counts(body),tfEvidence=counts(evidence),tfTags=counts(tags);
   const length=title.length*2.5+body.length+evidence.length*.5+tags.length*2;
   const all=new Set([...title,...body,...evidence,...tags]);
   return {record,title,body,evidence,tags,tfTitle,tfBody,tfEvidence,tfTags,length,all};
  });
  const df=new Map();for(const doc of docs)for(const term of terms)if(doc.all.has(term))df.set(term,(df.get(term)||0)+1);
  const avgLength=docs.reduce((sum,doc)=>sum+doc.length,0)/Math.max(1,docs.length);
  const contextText=Array.isArray(opts.context)?opts.context.join(" "):String(opts.context||"");
  const contextTerms=new Set(tokenize(contextText));
  const now=Number(opts.now)||Date.now(),k1=1.2,b=.75;
  const ranked=docs.map(doc=>{
   let raw=0;const matched=[];
   for(const term of terms){
    const tf=(doc.tfTitle.get(term)||0)*2.5+(doc.tfBody.get(term)||0)+(doc.tfEvidence.get(term)||0)*.5+(doc.tfTags.get(term)||0)*2;
    if(!tf)continue;matched.push(term);
    const frequency=df.get(term)||0,idf=Math.log(1+(docs.length-frequency+.5)/(frequency+.5));
    const normLength=k1*(1-b+b*doc.length/Math.max(1,avgLength));
    raw+=idf*(tf*(k1+1))/(tf+normLength);
   }
   const phrase=normalize(query),titleText=normalize(doc.record.title),bodyText=normalize(doc.record.content);
   const titlePhrase=phrase.length>5&&titleText.includes(phrase),bodyPhrase=!titlePhrase&&phrase.length>8&&bodyText.includes(phrase);
   if(titlePhrase)raw+=.8;else if(bodyPhrase)raw+=.2;
   const contextualHits=matched.filter(t=>contextTerms.has(t)).length;
   const contextBoost=Math.min(.12,contextualHits*.025);
   const ageDays=Math.max(0,(now-Number(doc.record.updatedAt||doc.record.createdAt||now))/86400000);
   const recencyBoost=Math.min(.035,.035*Math.exp(-ageDays/90));
   const base=raw>0?raw/(raw+1.5):0;
   const relevance=Math.min(1,base+contextBoost+recencyBoost);
   return Object.assign({},doc.record,epistemic(doc.record,source),{
    relevance:Number(relevance.toFixed(4)),matchedTerms:matched,queryTerms:terms.length,retrievalMethod:"bm25",
    retrievalMeta:{titlePhrase,bodyPhrase,contextualHits,hasEvidence:!!String(doc.record.evidence||"").trim(),confidenceLabel:doc.record.confidence||"unverified",ageDays:Number(ageDays.toFixed(1))}
   });
  }).filter(r=>r.matchedTerms.length&&r.relevance>=(opts.threshold==null ? .015 : Number(opts.threshold)))
   .sort((a,b)=>b.relevance-a.relevance||(Number(b.updatedAt||b.createdAt)||0)-(Number(a.updatedAt||a.createdAt)||0));
  return ranked.slice(0,bounded(opts.limit,1,30,8));
 }
 function selfTest(){
  const rows=[
   {id:"memory",type:"knowledge",title:"Bộ nhớ thống nhất",content:"Lưu ký ức, truy xuất và liên kết tri thức.",evidence:"Tài liệu thiết kế"},
   {id:"browser",type:"knowledge",title:"Trình duyệt web",content:"Hiển thị trang và tải tài nguyên."},
   {id:"chat",type:"conversation",title:"Bộ nhớ",content:"Bộ nhớ hội thoại không phải tri thức"}
  ];
  const found=retrieve("bộ nhớ thống nhất",rows),filtered=retrieve("bộ nhớ",rows,{types:["memory"]});
  return [
   {name:"Xếp hạng nội dung liên quan cao hơn",ok:found.length>0&&found[0].id==="memory"},
   {name:"Không truy xuất hội thoại",ok:found.every(x=>x.type!=="conversation")},
   {name:"Ghi rõ phương pháp BM25 và provenance",ok:found.every(x=>x.retrievalMethod==="bm25"&&typeof x.retrievalMeta.hasEvidence==="boolean")},
   {name:"Lọc theo loại và giới hạn số lượng",ok:filtered.length===0&&retrieve("bộ nhớ thống nhất",rows,{limit:1}).length===1},
   {name:"Bỏ qua truy vấn rỗng",ok:retrieve("   ",rows).length===0},
   {name:"Không nâng nhãn confidence thành bằng chứng",ok:found[0].confidence===undefined||found[0].confidence==="unverified"||found[0].retrievalMeta.confidenceLabel===found[0].confidence}
  ];
 }
 root.UniversalBrainRetrieval=Object.freeze({VERSION,normalize,tokenize,retrieve,selfTest});
})(typeof window!=="undefined"?window:globalThis);
