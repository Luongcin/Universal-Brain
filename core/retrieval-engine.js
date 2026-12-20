/* Lightweight BM25 retrieval for the unified memory store.
 * Lexical retrieval only: it does not create semantic embeddings.
 */
(function(root){
 "use strict";
 const VERSION="1.0.0";
 const STOP=new Set(["va","la","cua","cho","voi","mot","nhung","cac","trong","tren","duoi","khi","thi","ma","da","se","co","khong","toi","ban","nay","do","gi","nao","the","nhu","tu","den","ve","hay","can","duoc","ra","vao","tai","theo","neu","vi","de","hon","rat","nhieu","boi"]);
 function normalize(value){
  return String(value==null?"":value).toLocaleLowerCase("vi").normalize("NFD")
   .replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").replace(/[^a-z0-9]+/g," ").trim();
 }
 function tokenize(value){
  return normalize(value).split(/\s+/).filter(token=>token.length>1&&!STOP.has(token));
 }
 function counts(values){
  const out=new Map();for(const token of values)out.set(token,(out.get(token)||0)+1);return out;
 }
 function retrieve(query,records,options){
  const opts=options||{},queryTerms=[...new Set(tokenize(query))];
  if(!queryTerms.length)return [];
  const source=(Array.isArray(records)?records:[]).filter(r=>r&&r.type!=="conversation"&&String(r.content||"").trim());
  if(!source.length)return [];
  const docs=source.map(record=>{
   const title=tokenize(record.title),body=tokenize(record.content),evidence=tokenize(record.evidence);
   const tags=tokenize(Array.isArray(record.tags)?record.tags.join(" "):"");
   const tfTitle=counts(title),tfBody=counts(body),tfEvidence=counts(evidence),tfTags=counts(tags);
   const length=title.length*2.5+body.length+evidence.length*0.5+tags.length*2;
   const all=new Set([...title,...body,...evidence,...tags]);
   return {record,title,body,evidence,tags,tfTitle,tfBody,tfEvidence,tfTags,length,all};
  });
  const df=new Map();
  for(const doc of docs)for(const term of queryTerms)if(doc.all.has(term))df.set(term,(df.get(term)||0)+1);
  const avgLength=docs.reduce((sum,doc)=>sum+doc.length,0)/Math.max(1,docs.length);
  const k1=1.2,b=0.75,now=Number(opts.now)||Date.now();
  const ranked=docs.map(doc=>{
   let raw=0;const matched=[];
   for(const term of queryTerms){
    const tf=(doc.tfTitle.get(term)||0)*2.5+(doc.tfBody.get(term)||0)+(doc.tfEvidence.get(term)||0)*0.5+(doc.tfTags.get(term)||0)*2;
    if(!tf)continue;
    matched.push(term);
    const documentFrequency=df.get(term)||0;
    const idf=Math.log(1+(docs.length-documentFrequency+0.5)/(documentFrequency+0.5));
    const norm=k1*(1-b+b*doc.length/Math.max(1,avgLength));
    raw+=idf*(tf*(k1+1))/(tf+norm);
   }
   const phrase=normalize(query),titleText=normalize(doc.record.title),bodyText=normalize(doc.record.content);
   if(phrase.length>5&&titleText.includes(phrase))raw+=0.8;
   else if(phrase.length>8&&bodyText.includes(phrase))raw+=0.2;
   const ageDays=Math.max(0,(now-Number(doc.record.updatedAt||doc.record.createdAt||now))/86400000);
   const recency=1+Math.min(0.05,0.05*Math.exp(-ageDays/60));
   const relevance=Math.min(1,(raw/(raw+1.5))*recency);
   return Object.assign({},doc.record,{relevance:Number(relevance.toFixed(4)),matchedTerms:matched,queryTerms:queryTerms.length,retrievalMethod:"bm25"});
  }).filter(record=>record.matchedTerms.length&&record.relevance>=(opts.threshold==null?0.015:Number(opts.threshold)))
   .sort((a,b)=>b.relevance-a.relevance||(Number(b.updatedAt||b.createdAt)||0)-(Number(a.updatedAt||a.createdAt)||0));
  return ranked.slice(0,Math.max(1,Math.min(30,Number(opts.limit)||8)));
 }
 function selfTest(){
  const rows=[
   {id:"memory",type:"knowledge",title:"Bộ nhớ thống nhất",content:"Lưu ký ức, truy xuất và liên kết tri thức.",evidence:"Tài liệu thiết kế"},
   {id:"browser",type:"knowledge",title:"Trình duyệt web",content:"Hiển thị trang và tải tài nguyên."},
   {id:"chat",type:"conversation",title:"Bộ nhớ",content:"Bộ nhớ hội thoại không phải tri thức"}
  ];
  const found=retrieve("bộ nhớ thống nhất",rows);
  return [
   {name:"Xếp hạng nội dung liên quan cao hơn",ok:found.length>0&&found[0].id==="memory"},
   {name:"Không truy xuất hội thoại",ok:found.every(x=>x.type!=="conversation")},
   {name:"Ghi rõ phương pháp BM25",ok:found.every(x=>x.retrievalMethod==="bm25")},
   {name:"Bỏ qua truy vấn rỗng",ok:retrieve("   ",rows).length===0}
  ];
 }
 root.UniversalBrainRetrieval=Object.freeze({VERSION,normalize,tokenize,retrieve,selfTest});
})(typeof globalThis!=="undefined"?globalThis:this);
