/* Universal Brain Memory Consolidation Engine.
 * Bounded candidate search; all merges and review actions require a human decision.
 */
(function(root){
 "use strict";
 const VERSION="1.3.0";
 const STOP=new Set(["va","la","cua","cho","voi","mot","nhung","cac","trong","tren","duoi","khi","thi","ma","da","se","co","khong","toi","ban","nay","do","gi","nao","the","nhu","tu","den","ve","hay","can","duoc","ra","vao","tai","theo","neu","vi","de","hon","rat","nhieu"]);
 function norm(v){return String(v||"").toLocaleLowerCase("vi").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").replace(/[^a-z0-9]+/g," ").trim();}
 function terms(v){return [...new Set(norm(v).split(/\s+/).filter(t=>t.length>2&&!STOP.has(t)))];}
 function overlap(a,b){const A=new Set(terms(a)),B=new Set(terms(b));if(!A.size||!B.size)return 0;let n=0;for(const t of A)if(B.has(t))n++;return n/(A.size+B.size-n);}
 function eligible(rows){return (Array.isArray(rows)?rows:[]).filter(r=>r&&r.id&&r.type!=="conversation"&&r.type!=="consolidation"&&r.type!=="assessment"&&String(r.content||"").trim());}
 function stableId(kind,ids){return "ub-consolidation-"+kind+"-"+ids.map(String).sort().join("-").replace(/[^a-zA-Z0-9_-]/g,"").slice(0,170);}
 function timestamp(v){if(v===undefined||v===null||v==="")return 0;if(typeof v==="number")return v<1e12?v*1000:v;const parsed=Date.parse(v);return Number.isFinite(parsed)?parsed:0;}
 function bounded(v,min,max,fallback){const n=Number(v);return Number.isFinite(n)?Math.max(min,Math.min(max,Math.floor(n))):fallback;}
 function duplicateCandidates(docs,maxPairs,maxTermFrequency){
  const index=new Map();
  docs.forEach((r,i)=>{for(const t of terms([r.title,r.content].join(" "))){if(!index.has(t))index.set(t,[]);index.get(t).push(i);}});
  const pairs=new Map();let checked=0,truncated=false;
  for(const [term,ids] of index){
   if(ids.length>maxTermFrequency)continue;
   for(let a=0;a<ids.length;a++)for(let b=a+1;b<ids.length;b++){
    const i=ids[a],j=ids[b],key=i+":"+j;
    if(pairs.has(key))continue;
    if(pairs.size>=maxPairs){truncated=true;break;}
    pairs.set(key,1);
   }
   if(truncated)break;
  }
  const out=[];for(const key of pairs.keys()){const [i,j]=key.split(":").map(Number);checked++;const a=docs[i],b=docs[j],score=overlap([a.title,a.content].join(" "),[b.title,b.content].join(" "));if(score>=.72)out.push({a,b,score});}
  return {out,checked,truncated};
 }
 function propose(rows,now,options){
  const opts=options||{},time=Number(now)||Date.now(),maxDocs=bounded(opts.maxDocuments,20,1500,600),maxPairs=bounded(opts.maxCandidatePairs,100,30000,10000),maxTermFrequency=bounded(opts.maxTermFrequency,2,250,60);
  const docs=eligible(rows).slice().sort((a,b)=>(Number(b.updatedAt||b.createdAt)||0)-(Number(a.updatedAt||a.createdAt)||0)).slice(0,maxDocs),found=duplicateCandidates(docs,maxPairs,maxTermFrequency),out=[],seen=new Set();
  for(const item of found.out){const ids=[item.a.id,item.b.id].sort(),id=stableId("duplicate",ids);if(!seen.has(id)){seen.add(id);out.push({id,type:"consolidation",proposalKind:"possible-duplicate",title:"Rà soát bản ghi có thể trùng",content:"Hai bản ghi có phần lớn từ khóa tương đồng ("+Math.round(item.score*100)+"%). Cần so sánh ngữ cảnh, thời điểm và nguồn trước khi quyết định.",sourceIds:ids,similarity:Number(item.score.toFixed(3)),status:"pending",confidence:"unverified",source:"memory-consolidation-engine",createdAt:time,updatedAt:time,schemaVersion:2});}}
  for(const r of docs){
   const due=timestamp(r.reviewAfter),until=timestamp(r.validUntil),expired=until>0&&until<=time,review=due>0&&due<=time;
   if(expired||review){const kind=expired?"validity-expired":"review-due",id=stableId(kind,[r.id]);if(!seen.has(id)){seen.add(id);out.push({id,type:"consolidation",proposalKind:kind,title:expired?"Kiểm tra thời hạn hiệu lực":"Đến hạn rà soát bản ghi",content:expired?"Bản ghi đã qua validUntil; điều này không tự chứng minh nội dung sai.":"Bản ghi đã đến reviewAfter; cần kiểm tra xem còn phù hợp không.",sourceIds:[r.id],status:"pending",confidence:"unverified",source:"memory-consolidation-engine",createdAt:time,updatedAt:time,schemaVersion:2});}}
  }
  const all=Array.isArray(rows)?rows:[],questions=new Map(all.filter(r=>r&&r.type==="question"&&r.id).map(r=>[r.id,r])),latest=new Map();
  for(const a of all.filter(r=>r&&r.type==="assessment"&&r.questionId&&Number(r.nextReviewAt)>0)){
   const old=latest.get(a.questionId);if(!old||Number(a.createdAt)>Number(old.createdAt))latest.set(a.questionId,a);
  }
  for(const [questionId,attempt] of latest){
   const question=questions.get(questionId),dueAt=Number(attempt.nextReviewAt);if(!question||dueAt>time)continue;
   const link=(question.links||[]).find(l=>l&&l.relation==="tests"&&l.id),ids=[questionId];if(link)ids.push(link.id);
   const id=stableId("spaced-review",[questionId,String(dueAt)]);
   if(!seen.has(id)){seen.add(id);out.push({id,type:"consolidation",proposalKind:"spaced-review-due",title:"Đến lịch ôn tập kiến thức",content:"Câu hỏi đã đến hạn ôn tập theo lịch ghi trong lượt luyện tập. Hãy trả lời lại và kiểm tra nguồn/đáp án tham chiếu.",sourceIds:ids,questionId,latestAttemptId:attempt.id,reviewDueAt:dueAt,status:"pending",confidence:"unverified",source:"assessment-spaced-review",createdAt:time,updatedAt:time,schemaVersion:2});}
  }
  return {proposals:out.slice(0,100),stats:{recordsConsidered:docs.length,duplicateCandidatesChecked:found.checked,duplicateMatches:found.out.length,spacedReviewsDue:out.filter(p=>p.proposalKind==="spaced-review-due").length,truncated:found.truncated||eligible(rows).length>docs.length}};
 }
 function assessMerge(proposal,records){
  if(!proposal||proposal.proposalKind!=="possible-duplicate")throw Error("Chỉ đề xuất trùng lặp mới được đánh giá gộp.");
  const byId=new Map((Array.isArray(records)?records:[]).map(r=>[String(r.id),r]));
  const ids=Array.isArray(proposal.sourceIds)?proposal.sourceIds:[];
  const sources=ids.map(id=>byId.get(String(id)));
  if(ids.length<2||sources.some(r=>!r))throw Error("Thiếu bản ghi nguồn; không thể tạo bản tổng hợp.");
  const domains=[...new Set(sources.map(r=>String(r.domain||"").trim()).filter(Boolean))];
  const confidence=[...new Set(sources.map(r=>String(r.confidence||"unverified")))];
  const warnings=[];
  const normalized=s=>String(s||"").toLocaleLowerCase("vi").normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").replace(/đ/g,"d");
  const bodies=sources.map(r=>normalized([r.title,r.content].join(" ")));
  const numberSets=bodies.map(s=>[...new Set((s.match(/\\b\\d+(?:[.,]\\d+)?\\b/g)||[]).map(x=>x.replace(",", ".")))].sort());
  const numericConflict=numberSets.length>1&&numberSets.some((set,i)=>numberSets.some((other,j)=>i!==j&&set.length&&other.length&&set.join(",")!==other.join(",")));
  const negations=bodies.map(s=>/\\b(khong|chua|never|not|no|without)\\b/.test(s));
  const polarityConflict=negations.some(Boolean)&&negations.some(x=>!x);
  const conflictSignals=[];
  if(numericConflict)conflictSignals.push("Các bản ghi chứa tập giá trị số khác nhau; cần xác định điều kiện đo/đơn vị trước khi tổng hợp.");
  if(polarityConflict)conflictSignals.push("Có dấu hiệu khác biệt về phủ định/khẳng định; cần đọc ngữ cảnh để tránh đảo nghĩa.");
  if(domains.length>1)conflictSignals.push("Các bản ghi thuộc nhiều lĩnh vực; có thể chỉ giống từ khóa, không phải cùng khái niệm.");
  if(confidence.length>1)conflictSignals.push("Mức confidence giữa các nguồn không đồng nhất; không được kế thừa mức cao hơn.");
  if(sources.some(r=>!String(r.evidence||r.sourceUrl||(Array.isArray(r.sourceRefs)&&r.sourceRefs.length)||"").trim()))conflictSignals.push("Ít nhất một nguồn thiếu xuất xứ/bằng chứng có thể truy nguyên.");
  if(sources.some(r=>r.verificationState==="verified"||r.confidence==="verified"))conflictSignals.push("Có ít nhất một nguồn mang nhãn verified; bản tổng hợp vẫn phải giữ trạng thái unverified.");
  if(conflictSignals.length)warnings.push(...conflictSignals);
  if(confidence.length>1)warnings.push("Mức confidence giữa các nguồn không đồng nhất; không được kế thừa mức cao hơn.");
  if(sources.some(r=>!String(r.evidence||r.sourceUrl||(Array.isArray(r.sourceRefs)&&r.sourceRefs.length)||"").trim()))warnings.push("Ít nhất một nguồn thiếu xuất xứ/bằng chứng có thể truy nguyên.");
  if(sources.some(r=>r.verificationState==="verified"||r.confidence==="verified"))warnings.push("Có ít nhất một nguồn mang nhãn verified; bản tổng hợp vẫn phải giữ trạng thái unverified.");
  return {sourceIds:sources.map(r=>r.id),sourceSnapshots:sources.map(r=>({id:r.id,title:r.title||"",domain:r.domain||"",confidence:r.confidence||"unverified",verificationState:r.verificationState||"unverified",hasEvidence:!!String(r.evidence||r.sourceUrl||(Array.isArray(r.sourceRefs)&&r.sourceRefs.length)||"").trim()})),warnings,conflictSignals,similarity:proposal.similarity||0,requiresHumanReview:true,automaticMerge:false};
 }
 function draftLesson(proposal,records){
  const audit=assessMerge(proposal,records),byId=new Map((Array.isArray(records)?records:[]).map(r=>[String(r.id),r])),sources=audit.sourceIds.map(id=>byId.get(String(id)));
  const snippets=sources.map((r,i)=>(i+1)+". "+(r.title||r.type)+": "+String(r.content||"").trim()).join("\n");
  const warningText=audit.warnings.length?"\n\nCẢNH BÁO CẦN RÀ SOÁT:\n- "+audit.warnings.join("\n- "):"";
  return {id:"ub-consolidated-lesson-"+proposal.id.replace(/^ub-consolidation-/,""),type:"knowledge",title:"Bản tổng hợp cần kiểm chứng: "+(sources[0].title||"các ký ức liên quan"),content:"Tóm tắt tham khảo từ các bản ghi nguồn, chưa được xác minh độc lập. Hãy biên tập nội dung trước khi sử dụng:\n"+snippets+warningText,evidence:"Tổng hợp từ ID: "+sources.map(r=>r.id).join(", "),source:"approved-memory-consolidation",confidence:"unverified",verificationState:"unverified",createdAt:Date.now(),updatedAt:Date.now(),schemaVersion:2,tags:["consolidated","needs-review"],links:sources.map(r=>({id:r.id,relation:"derived_from"})),consolidation:{proposalId:proposal.id,sourceIds:sources.map(r=>r.id),humanApproved:true,audit}};
 }
 function selfTest(){
  const rows=[{id:"a",type:"knowledge",title:"Bộ nhớ thống nhất",content:"Bộ nhớ lưu ký ức và liên kết tri thức",confidence:"unverified"},{id:"b",type:"knowledge",title:"Bộ nhớ và tri thức",content:"Lưu ký ức tri thức và liên kết bộ nhớ",confidence:"unverified"},{id:"c",type:"memory",title:"Hẹn kiểm tra",content:"Ghi chú rà soát",reviewAfter:10},{id:"q1",type:"question",title:"Câu hỏi ôn tập",content:"CÂU HỎI: A là gì?\nĐÁP ÁN KỲ VỌNG: A",links:[{id:"a",relation:"tests"}]},{id:"a1",type:"assessment",questionId:"q1",nextReviewAt:15,createdAt:1}];
  const run=propose(rows,20000),duplicate=run.proposals.find(p=>p.proposalKind==="possible-duplicate"),stale=run.proposals.find(p=>p.proposalKind==="review-due"),spaced=run.proposals.find(p=>p.proposalKind==="spaced-review-due"),lesson=duplicate?draftLesson(duplicate,rows):null;
  const large=Array.from({length:120},(_,i)=>({id:"r"+i,type:"knowledge",title:"Record "+i,content:"unique topic token"+i+" stable content"}));
  const boundedRun=propose(large,30,{maxDocuments:80,maxCandidatePairs:100});
  return [
   {name:"Phát hiện cặp có thể trùng",ok:!!duplicate},
   {name:"Chỉ rà soát khi có mốc thời hạn tường minh",ok:!!stale&&!propose(rows.filter(r=>r.id!=="c"),20000).proposals.some(p=>p.proposalKind==="review-due")},
   {name:"Tạo đề xuất ôn tập theo lịch assessment",ok:!!spaced&&spaced.sourceIds.includes("a")},
   {name:"Tổng hợp giữ ID nguồn",ok:!!lesson&&lesson.consolidation.sourceIds.length===2},
   {name:"Đánh giá gộp có kiểm soát và giữ trạng thái chưa xác minh",ok:!!lesson&&lesson.consolidation.audit.requiresHumanReview&&lesson.confidence==="unverified"&&lesson.consolidation.audit.automaticMerge===false},
   {name:"Từ chối gộp khi thiếu bản ghi nguồn",ok:(()=>{try{assessMerge(duplicate,rows.filter(r=>r.id!=="a"));return false;}catch(_){return true;}})()},
   {name:"Không tự thay đổi bản ghi nguồn",ok:rows[0].content==="Bộ nhớ lưu ký ức và liên kết tri thức"},
   {name:"ID đề xuất ổn định",ok:duplicate&&propose(rows,20000).proposals.some(p=>p.id===duplicate.id)},
   {name:"Giới hạn khối lượng xử lý",ok:boundedRun.stats.recordsConsidered===80&&boundedRun.stats.truncated===true}
  ];
 }
 root.UniversalBrainConsolidation=Object.freeze({VERSION,propose,assessMerge,draftLesson,selfTest});
})(typeof window!=="undefined"?window:globalThis);
