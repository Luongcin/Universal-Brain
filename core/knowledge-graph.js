/* Universal Brain — Knowledge Graph Engine v1.1.0
 * Builds a transparent graph from stored knowledge; candidate links are not facts.
 */
(function(root){
"use strict";
function norm(s){return String(s||"").toLocaleLowerCase("vi").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").replace(/[^a-z0-9]+/g," ").trim();}
function terms(s){return [...new Set(norm(s).split(/\s+/).filter(x=>x.length>2))];}
function overlap(a,b){const A=new Set(terms(a)),B=new Set(terms(b));if(!A.size||!B.size)return 0;let n=0;for(const t of A)if(B.has(t))n++;return n/(A.size+B.size-n);}
function bounded(value,min,max,fallback){const n=Number(value);return Number.isFinite(n)?Math.max(min,Math.min(max,Math.floor(n))):fallback;}
function build(rows,options){
 const all=Array.isArray(rows)?rows:[],opts=options||{},allKnowledge=all.filter(r=>r&&r.type==="knowledge"),allQuestions=all.filter(r=>r&&r.type==="question");
 const maxKnowledgeNodes=bounded(opts.maxKnowledgeNodes,1,1000,1000),maxQuestionNodes=bounded(opts.maxQuestionNodes,1,3000,maxKnowledgeNodes*3),maxCandidatePairs=bounded(opts.maxCandidatePairs,10,30000,9000);
 const knowledge=allKnowledge.slice().sort((a,b)=>(Number(b.updatedAt||b.createdAt)||0)-(Number(a.updatedAt||a.createdAt)||0)).slice(0,maxKnowledgeNodes);
 const knowledgeIds=new Set(knowledge.map(r=>r.id)),questions=allQuestions.filter(q=>(q.links||[]).some(l=>l&&knowledgeIds.has(l.id))).sort((a,b)=>(Number(b.updatedAt||b.createdAt)||0)-(Number(a.updatedAt||a.createdAt)||0)).slice(0,maxQuestionNodes);
 const nodes=knowledge.map(r=>({id:r.id,title:r.title||r.id,kind:"knowledge",domain:r.domain||"Chưa phân loại",topic:r.topic||"",confidence:r.confidence||"unverified"})).concat(questions.map(r=>({id:r.id,title:r.title||r.id,kind:"question",domain:"Câu hỏi",topic:"",confidence:r.confidence||"unverified"}))),edges=[],candidates=[];
 const byTitle=new Map();
 for(const k of knowledge)for(const key of [k.title,k.topic,k.concept]){const normalized=norm(key);if(!normalized)continue;if(!byTitle.has(normalized))byTitle.set(normalized,new Map());byTitle.get(normalized).set(k.id,k);}
 const uniqueTarget=label=>{const matches=byTitle.get(norm(label));return matches&&matches.size===1?[...matches.values()][0]:null;};
 for(const k of knowledge){for(const pre of (Array.isArray(k.prerequisites)?k.prerequisites:[])){const target=uniqueTarget(pre);if(target&&target.id!==k.id)edges.push({from:target.id,to:k.id,relation:"prerequisite",evidence:"Khớp duy nhất với tên tiền đề được khai báo trong bản ghi."});}}
 for(const k of knowledge){for(const name of (Array.isArray(k.relatedConcepts)?k.relatedConcepts:[])){const target=uniqueTarget(name);if(target&&target.id!==k.id&&!edges.some(e=>e.from===k.id&&e.to===target.id&&e.relation==="related"))edges.push({from:k.id,to:target.id,relation:"related",evidence:"Khớp duy nhất với tên liên kết tri thức được khai báo; đây là quan hệ liên quan, không hàm ý nhân quả hoặc tiên quyết."});}}
 for(const q of questions)for(const l of (q.links||[]))if(l&&l.id&&knowledge.some(k=>k.id===l.id))edges.push({from:q.id,to:l.id,relation:"tests",evidence:"Liên kết tường minh trong bản ghi câu hỏi."});
 let candidatePairsChecked=0,candidatePairsTruncated=false;
 outer: for(let i=0;i<knowledge.length;i++)for(let j=i+1;j<knowledge.length;j++){
  if(candidatePairsChecked>=maxCandidatePairs){candidatePairsTruncated=true;break outer;}
  candidatePairsChecked++;const a=knowledge[i],b=knowledge[j];
  if(a.domain!==b.domain){const score=overlap([a.title,a.topic,a.concept].join(" "),[b.title,b.topic,b.concept].join(" "));if(score>=0.25)candidates.push({from:a.id,to:b.id,score:Number(score.toFixed(2)),relation:"possible-cross-domain",status:"candidate"});}
 }
 const audits=[];
 const titleIndex=new Map();
 for(const k of knowledge)for(const value of [k.title,k.topic,k.concept]){const key=norm(value);if(!key)continue;if(!titleIndex.has(key))titleIndex.set(key,new Set());titleIndex.get(key).add(k.id);}
 for(const [key,ids] of titleIndex)if(ids.size>1)audits.push({kind:"ambiguous-concept-name",recordId:[...ids].sort().join(","),title:key,detail:"Tên khái niệm trùng ở nhiều bản ghi; liên kết theo tên có thể chọn nhầm. Cần xác nhận ID đích."});
 for(const k of knowledge){
  const missing=(Array.isArray(k.prerequisites)?k.prerequisites:[]).filter(pre=>!byTitle.has(norm(pre)));\n  const ambiguous=(Array.isArray(k.prerequisites)?k.prerequisites:[]).filter(pre=>(byTitle.get(norm(pre))?.size||0)>1);\n  const ambiguousRelated=(Array.isArray(k.relatedConcepts)?k.relatedConcepts:[]).filter(name=>(byTitle.get(norm(name))?.size||0)>1);
  if(missing.length)audits.push({kind:"unresolved-prerequisite",recordId:k.id,title:k.title,detail:"Chưa tìm thấy tiền đề: "+missing.join(", ")});
  if(ambiguous.length)audits.push({kind:"ambiguous-prerequisite",recordId:k.id,title:k.title,detail:"Tên tiền đề khớp nhiều bản ghi: "+ambiguous.join(", ")+". Cần chọn ID đích."});
  if(ambiguousRelated.length)audits.push({kind:"ambiguous-related-concept",recordId:k.id,title:k.title,detail:"Tên khái niệm liên quan khớp nhiều bản ghi: "+ambiguousRelated.join(", ")+". Không tự tạo cạnh."});
  const self=(Array.isArray(k.prerequisites)?k.prerequisites:[]).some(pre=>uniqueTarget(pre)?.id===k.id);
  if(self)audits.push({kind:"self-prerequisite",recordId:k.id,title:k.title,detail:"Khái niệm đang tự khai báo là tiền đề của chính nó; cần rà soát dữ liệu."});
  if(!String(k.evidence||k.source||"").trim())audits.push({kind:"missing-provenance",recordId:k.id,title:k.title,detail:"Thiếu nguồn hoặc xuất xứ có thể truy nguyên."});
  if(!questions.some(q=>(q.links||[]).some(l=>l&&l.id===k.id)))audits.push({kind:"missing-assessment",recordId:k.id,title:k.title,detail:"Chưa có câu hỏi liên kết kiểm tra kiến thức này."});
 }
 const prereqAdj=new Map(knowledge.map(k=>[k.id,[]]));
 for(const edge of edges)if(edge.relation==="prerequisite"&&prereqAdj.has(edge.from))prereqAdj.get(edge.from).push(edge.to);
 const color=new Map(),stack=[],cycleKeys=new Set();
 function visit(id){
  color.set(id,1);stack.push(id);
  for(const next of prereqAdj.get(id)||[]){
   if(color.get(next)===1){const start=stack.indexOf(next),path=stack.slice(start).concat(next),key=path.slice(0,-1).sort().join("|");if(!cycleKeys.has(key)){cycleKeys.add(key);audits.push({kind:"prerequisite-cycle",recordId:path.join(" -> "),title:"Chu trình tiền đề",detail:"Phát hiện chu trình khai báo: "+path.map(x=>{const n=knowledge.find(k=>k.id===x);return n&&n.title||x;}).join(" → ")+". Đây là lỗi cấu trúc cần rà soát, không tự xóa cạnh."});}}
   else if(!color.has(next))visit(next);
  }
  stack.pop();color.set(id,2);
 }
 for(const k of knowledge)if(!color.has(k.id))visit(k.id);
 const linkedKnowledge=new Set(edges.filter(e=>e.relation==="prerequisite").flatMap(e=>[e.from,e.to]));
 const isolated=knowledge.filter(k=>!linkedKnowledge.has(k.id)).map(k=>({kind:"isolated-knowledge",recordId:k.id,title:k.title,detail:"Chưa có cạnh tiền đề tường minh trong đồ thị hiện tại."}));
 audits.push(...isolated);
 const auditSummary={issues:audits.length,unresolvedPrerequisites:audits.filter(x=>x.kind==="unresolved-prerequisite").length,ambiguousPrerequisites:audits.filter(x=>x.kind==="ambiguous-prerequisite").length,ambiguousRelatedConcepts:audits.filter(x=>x.kind==="ambiguous-related-concept").length,missingProvenance:audits.filter(x=>x.kind==="missing-provenance").length,missingAssessment:audits.filter(x=>x.kind==="missing-assessment").length,isolatedKnowledge:isolated.length};
 return {nodes,edges,candidates:candidates.sort((a,b)=>b.score-a.score).slice(0,80),audits,auditSummary,truncated:allKnowledge.length>knowledge.length||allQuestions.length>questions.length||candidatePairsTruncated,limits:{maxKnowledgeNodes,maxQuestionNodes,maxCandidatePairs,candidatePairsChecked},summary:{knowledge:knowledge.length,questions:questions.length,totalKnowledge:allKnowledge.length,totalQuestions:allQuestions.length,domains:new Set(knowledge.map(n=>n.domain||"Chưa phân loại")).size,explicitEdges:edges.length,crossDomainCandidates:candidates.length},warning:"Liên kết tiền đề dựa trên tên đã khai báo; liên kết liên lĩnh vực chỉ là gợi ý từ khóa, không chứng minh quan hệ khoa học."};
}
function selfTest(){const rows=[{id:"a",type:"knowledge",title:"Logic",topic:"Logic",domain:"Toán",prerequisites:[]},{id:"b",type:"knowledge",title:"Suy luận",topic:"Suy luận",domain:"AI",prerequisites:["Logic"]},{id:"q",type:"question",title:"Q",links:[{id:"b",relation:"tests"}]}];const g=build(rows);  const many=Array.from({length:60},(_,i)=>({id:"many-"+i,type:"knowledge",title:"Khái niệm "+i,content:"Nội dung kiến thức "+i,domain:i%2?"A":"B",createdAt:i}));
  const limited=build(many,{maxKnowledgeNodes:20,maxCandidatePairs:25});
const cycle=build([{id:"cycle-a",type:"knowledge",title:"Nút A",prerequisites:["Nút B"]},{id:"cycle-b",type:"knowledge",title:"Nút B",prerequisites:["Nút A"]},{id:"amb-a",type:"knowledge",title:"Trùng tên"},{id:"amb-b",type:"knowledge",title:"Trùng tên"},{id:"amb-child",type:"knowledge",title:"Phụ thuộc mơ hồ",prerequisites:["Trùng tên"]}]);return [{name:"Tạo nút kiến thức và câu hỏi",ok:g.nodes.length===3&&g.nodes.filter(n=>n.kind==="knowledge").length===2&&g.nodes.filter(n=>n.kind==="question").length===1},{name:"Tạo cạnh tiền đề tường minh",ok:g.edges.some(e=>e.relation==="prerequisite"&&e.from==="a"&&e.to==="b")},{name:"Giữ liên kết câu hỏi",ok:g.edges.some(e=>e.relation==="tests")},{name:"Không gán ứng viên liên lĩnh vực thành sự thật",ok:g.candidates.every(c=>c.status==="candidate")},{name:"Kiểm toán phát hiện kiến thức thiếu câu hỏi",ok:g.audits.some(x=>x.kind==="missing-assessment"&&x.recordId==="a")},{name:"Tổng hợp số vấn đề nhất quán",ok:g.auditSummary.issues===g.audits.length},{name:"Giới hạn đồ thị và số cặp ứng viên",ok:limited.summary.knowledge===20&&limited.truncated&&limited.limits.candidatePairsChecked===25},{name:"Phát hiện chu trình tiền đề và tên khái niệm mơ hồ",ok:cycle.audits.some(x=>x.kind==="prerequisite-cycle")&&cycle.audits.some(x=>x.kind==="ambiguous-concept-name")&&cycle.audits.some(x=>x.kind==="ambiguous-prerequisite")&&!cycle.edges.some(e=>e.relation==="prerequisite"&&e.to==="amb-child")}];}
root.UniversalBrainGraph=Object.freeze({VERSION:"1.3.0",build,selfTest});
})(typeof window!=="undefined"?window:globalThis);
