/* Universal Brain — Knowledge Gap Engine v1.3.0
 * Structural learning paths from explicit prerequisites; human review gates mastery.
 */
(function(root){
"use strict";
const text=v=>String(v==null?"":v).trim();
const norm=s=>text(s).toLocaleLowerCase("vi").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").replace(/[^a-z0-9]+/g," ").trim();
function linkedKnowledgeId(question,knowledge){
 const links=Array.isArray(question&&question.links)?question.links:[];
 const found=links.find(l=>l&&l.relation==="tests"&&knowledge.has(String(l.id)));
 return found?String(found.id):null;
}
function learningPath(knowledge,questions,attempts){
 const byId=new Map(knowledge.map(k=>[String(k.id),k])),index=new Map();
 for(const k of knowledge)for(const label of [k.title,k.topic,k.concept]){const key=norm(label);if(!key)continue;if(!index.has(key))index.set(key,new Set());index.get(key).add(String(k.id));}
 const prereqs=new Map(),unresolved=new Map(),ambiguous=new Map();
 for(const k of knowledge){
  const ids=new Set(),missing=[],unclear=[];
  for(const label of Array.isArray(k.prerequisites)?k.prerequisites:[]){
   const matches=index.get(norm(label));
   if(!matches||!matches.size)missing.push(text(label));
   else if(matches.size>1)unclear.push(text(label));
   else {const id=[...matches][0];if(id!==String(k.id))ids.add(id);else unclear.push(text(label));}
  }
  prereqs.set(String(k.id),[...ids]);unresolved.set(String(k.id),missing);ambiguous.set(String(k.id),unclear);
 }
 const cycleNodes=new Set(),color=new Map(),stack=[];
 function visit(id){
  color.set(id,1);stack.push(id);
  for(const p of prereqs.get(id)||[]){
   if(color.get(p)===1){const at=stack.indexOf(p);for(const member of stack.slice(at))cycleNodes.add(member);}
   else if(!color.has(p))visit(p);
  }
  stack.pop();color.set(id,2);
 }
 for(const k of knowledge){const id=String(k.id);if(!color.has(id))visit(id);}
 const mastery=new Map();
 for(const a of attempts){
  if(a.type!=="capability_assessment"||a.status!=="human-reviewed"||!a.review)continue;
  let id=a.knowledgeId;
  if(!id&&a.questionId){const q=questions.find(x=>String(x.id)===String(a.questionId));id=linkedKnowledgeId(q,byId);}
  if(!id||!byId.has(String(id)))continue;
  const level=["recall","explain","transfer"].includes(a.level)?a.level:"unknown";
  if(!mastery.has(String(id)))mastery.set(String(id),new Map());
  const levels=mastery.get(String(id)),old=levels.get(level),time=Number(a.review&&a.review.reviewedAt||a.updatedAt||a.createdAt)||0;
  if(!old||time>old.time)levels.set(level,{outcome:a.review.outcome,time});
 }
 const state=new Map();
 for(const k of knowledge){
  const levels=mastery.get(String(k.id))||new Map(),outcomes=["recall","explain","transfer"].map(level=>levels.get(level)?.outcome||null);
  const demonstrated=outcomes.filter(x=>x==="demonstrated").length,hasPractice=outcomes.includes("needs-practice"),hasReview=outcomes.some(Boolean);
  state.set(String(k.id),{mastery:hasPractice?"needs-practice":demonstrated===3?"demonstrated":demonstrated>0?"partially-demonstrated":hasReview?"inconclusive":"unassessed",levels:Object.fromEntries(["recall","explain","transfer"].map(level=>[level,levels.get(level)?.outcome||"unassessed"]))});
 }
 const rows=knowledge.map(k=>{
  const id=String(k.id),required=prereqs.get(id)||[],missing=unresolved.get(id)||[],unclear=ambiguous.get(id)||[];
  const masteryState=state.get(id),blockers=required.filter(p=>state.get(p)?.mastery!=="demonstrated").map(p=>({id:p,title:byId.get(p)?.title||p,state:state.get(p)?.mastery||"unassessed"}));
  let status=masteryState.mastery;
  if(cycleNodes.has(id))status="cycle-blocked";
  else if(missing.length||unclear.length)status="unresolved-prerequisite";
  else if(status!=="demonstrated"&&blockers.length)status="blocked";
  else if(status==="unassessed")status="ready";
  return {knowledgeId:id,title:k.title||id,domain:k.domain||"Chưa phân loại",status,mastery:state.get(id),prerequisiteIds:required,blockedBy:blockers,unresolvedPrerequisites:missing,ambiguousPrerequisites:unclear,cycleBlocked:cycleNodes.has(id),assessmentLevels:masteryState.levels};
 });
 const rank={"ready":0,"needs-practice":1,"partially-demonstrated":2,"unassessed":3,"inconclusive":4,"blocked":5,"unresolved-prerequisite":6,"cycle-blocked":7,"demonstrated":8};
 rows.sort((a,b)=>rank[a.status]-rank[b.status]||a.title.localeCompare(b.title,"vi"));
 return {items:rows,counts:Object.fromEntries(["ready","needs-practice","partially-demonstrated","unassessed","inconclusive","blocked","unresolved-prerequisite","cycle-blocked","demonstrated"].map(s=>[s,rows.filter(x=>x.status===s).length])),warning:"Chỉ khi cả ba cấp độ recall, explain và transfer đều được con người rà soát với outcome=demonstrated mới tính là đã thể hiện đầy đủ. Không dùng điểm từ khóa hoặc tự đánh giá để xác nhận mastery; chu trình và tiền đề mơ hồ không được tự sửa."};
}
function analyze(records){
 const rows=Array.isArray(records)?records.filter(Boolean):[],knowledge=rows.filter(r=>r.type==="knowledge"),questions=rows.filter(r=>r.type==="question"),attempts=rows.filter(r=>r.type==="assessment"||r.type==="capability_assessment"),byId=new Map(rows.map(r=>[String(r.id),r])),knowledgeById=new Map(knowledge.map(r=>[String(r.id),r])),questionsByKnowledge=new Map();
 for(const q of questions){const id=linkedKnowledgeId(q,knowledgeById);if(id){if(!questionsByKnowledge.has(id))questionsByKnowledge.set(id,[]);questionsByKnowledge.get(id).push(q);}}
 const proposals=[];
 function add(kind,record,details,priority){proposals.push({id:"ub-gap-"+kind+"-"+String(record.id).replace(/[^a-zA-Z0-9_-]/g,"-"),type:"knowledge_gap",proposalKind:kind,knowledgeId:record.id,title:record.title||record.id,priority,details,status:"proposed",autoApplied:false,createdAt:0,links:[{id:record.id,relation:"reviews-gap-for"}]});}
 for(const k of knowledge){
  if(!text(k.evidence)||k.confidence==="unverified")add("missing-evidence",k,"Thiếu bằng chứng đã được rà soát. Tìm nguồn sơ cấp phù hợp, ghi rõ phạm vi và để người rà soát đối chiếu từng tuyên bố.",1);
  const prereqs=Array.isArray(k.prerequisites)?k.prerequisites:[];
  const matches=label=>knowledge.filter(x=>[x.title,x.topic,x.concept].some(value=>norm(value)===norm(label)));
  const missing=prereqs.filter(p=>matches(p).length===0),ambiguous=prereqs.filter(p=>matches(p).length>1);
  if(missing.length)add("unresolved-prerequisite",k,"Chưa tìm thấy bản ghi cho tiền đề: "+missing.join("; ")+". Xác định ID hoặc tạo đề xuất học riêng; không tự giả định tiền đề đã tồn tại.",2);
  if(ambiguous.length)add("ambiguous-prerequisite",k,"Tên tiền đề khớp nhiều bản ghi: "+ambiguous.join("; ")+". Cần người rà soát chọn ID đích chính xác; không tự nối cạnh.",2);
  if(!(questionsByKnowledge.get(k.id)||[]).length)add("missing-assessment",k,"Chưa có câu hỏi liên kết trực tiếp với khái niệm này. Soạn câu hỏi nhớ lại, giải thích và vận dụng; cần rà soát đáp án trước khi dùng.",3);
 }
 for(const attempt of attempts.filter(r=>r.type==="capability_assessment")){
  let id=attempt.knowledgeId;
  if(!id&&attempt.questionId){const q=byId.get(String(attempt.questionId));id=linkedKnowledgeId(q,knowledgeById);}
  const k=id&&knowledgeById.get(String(id));if(!k)continue;
  if(attempt.status!=="human-reviewed"||!attempt.review){add("pending-capability-review",k,"Có lượt đánh giá năng lực chưa được con người rà soát ("+(attempt.level||"chưa rõ cấp độ")+"). Đọc câu trả lời và đánh giá từng tiêu chí; không xem tín hiệu từ khóa là kết quả.",0);continue;}
  if(attempt.review.outcome==="needs-practice")add("capability-needs-practice",k,"Rà soát cho thấy cần luyện "+(attempt.level||"năng lực")+". Tạo nhiệm vụ mới ở đúng cấp độ và đánh giá lại bằng rubric.",0);
 }
 const unique=new Map();for(const p of proposals)if(!unique.has(p.id))unique.set(p.id,p);
 const result=[...unique.values()].sort((a,b)=>a.priority-b.priority||a.title.localeCompare(b.title)).slice(0,120);
 const rank={"pending-capability-review":0,"capability-needs-practice":0,"unresolved-prerequisite":1,"ambiguous-prerequisite":1,"missing-evidence":2,"missing-assessment":3};
 const roadmap=result.map(p=>({...p,stage:rank[p.proposalKind]===0?"review-and-practice":rank[p.proposalKind]===1?"prerequisites":rank[p.proposalKind]===2?"evidence":"assessment",blockedBy:[]})).sort((a,b)=>rank[a.proposalKind]-rank[b.proposalKind]||a.title.localeCompare(b.title)).map((p,index)=>({...p,step:index+1}));
 const persisted=new Map(rows.filter(r=>r.type==="knowledge_gap").map(r=>[r.id,r]));
 const roadmapState=roadmap.map(task=>{const saved=persisted.get(task.id);return {...task,status:saved&&["accepted","in-progress","completed","dismissed"].includes(saved.status)?saved.status:"proposed",saved:!!saved,updatedAt:saved&&saved.updatedAt||null};});
 const nextTask=roadmapState.find(task=>task.status==="proposed"||task.status==="in-progress")||null;
 const path=learningPath(knowledge,questions,attempts);
 return {knowledgeCount:knowledge.length,questionCount:questions.length,linkedConcepts:questionsByKnowledge.size,proposals:result,roadmap:roadmapState,nextTask,learningPath:path.items,learningPathCounts:path.counts,learningPathWarning:path.warning,counts:{missingEvidence:result.filter(p=>p.proposalKind==="missing-evidence").length,unresolvedPrerequisites:result.filter(p=>p.proposalKind==="unresolved-prerequisite").length,ambiguousPrerequisites:result.filter(p=>p.proposalKind==="ambiguous-prerequisite").length,missingAssessments:result.filter(p=>p.proposalKind==="missing-assessment").length,capabilityReviews:result.filter(p=>p.proposalKind==="pending-capability-review"||p.proposalKind==="capability-needs-practice").length},warning:"Đây là phát hiện cấu trúc và đề xuất học, không phải kiểm chứng sự thật. Nội dung, nguồn và đáp án phải được rà soát trước khi chấp nhận."};
}
function updateTaskStatus(task,decision,now){
 if(!task||task.type!=="knowledge_gap"||!["accepted","in-progress","completed","dismissed"].includes(decision))throw Error("Trạng thái đề xuất không hợp lệ.");
 return {...task,status:decision,updatedAt:Number(now)||Date.now(),autoApplied:false};
}
function selfTest(){
 const k={id:"k1",type:"knowledge",title:"Logic",content:"Khái niệm logic",confidence:"unverified",prerequisites:["Ký hiệu học"],links:[]},q={id:"q1",type:"question",title:"Logic?",links:[{id:"k1",relation:"tests"}]},cap={id:"a1",type:"capability_assessment",questionId:"q1",level:"explain",status:"pending-human-review"};
 const r=analyze([k,q,cap]),k2={...k,id:"k2",confidence:"human-reviewed",evidence:"Nguồn sơ cấp đã rà soát",prerequisites:[],links:[]},r2=analyze([k2]);
 const path=analyze([{id:"base",type:"knowledge",title:"Nền tảng",prerequisites:[]},{id:"advanced",type:"knowledge",title:"Nâng cao",prerequisites:["Nền tảng"]}]);
 const reviewed=analyze([{id:"base",type:"knowledge",title:"Nền tảng",prerequisites:[]},{id:"advanced",type:"knowledge",title:"Nâng cao",prerequisites:["Nền tảng"]},{id:"qbase",type:"question",links:[{id:"base",relation:"tests"}]},...["recall","explain","transfer"].map(level=>({id:"human-"+level,type:"capability_assessment",questionId:"qbase",status:"human-reviewed",review:{outcome:"demonstrated"},level}))]);
 const cyc=analyze([{id:"ca",type:"knowledge",title:"A",prerequisites:["B"]},{id:"cb",type:"knowledge",title:"B",prerequisites:["A"]}]);
 const ambiguous=analyze([{id:"dupe1",type:"knowledge",title:"Trùng"},{id:"dupe2",type:"knowledge",title:"Trùng"},{id:"child",type:"knowledge",title:"Con",prerequisites:["Trùng"]}]);
 return [{name:"Phát hiện thiếu bằng chứng và tiền đề",ok:r.counts.missingEvidence===1&&r.counts.unresolvedPrerequisites===1},{name:"Nhận diện câu hỏi liên kết và lượt năng lực chờ duyệt",ok:r.linkedConcepts===1&&r.counts.capabilityReviews===1&&r.proposals.some(p=>p.proposalKind==="pending-capability-review")},{name:"Phát hiện khái niệm chưa có câu hỏi đánh giá",ok:r2.counts.missingAssessments===1},{name:"Chỉ tạo đề xuất, không tự sửa bản ghi",ok:r.proposals.every(p=>p.autoApplied===false&&p.status==="proposed")},{name:"Tạo lộ trình có thứ tự và trạng thái lưu riêng",ok:r.roadmap.length>0&&r.roadmap.length===r.proposals.length&&r.roadmap.every((p,i)=>Number(p.step)===i+1&&p.status==="proposed"&&p.autoApplied===false)},{name:"Chỉ thay đổi trạng thái khi có quyết định tường minh",ok:updateTaskStatus(r.roadmap[0],"accepted",123).status==="accepted"},{name:"Giữ cảnh báo không xác minh sự thật",ok:r.warning.includes("không phải kiểm chứng")},{name:"Tiền đề chưa đạt chặn khái niệm nâng cao",ok:path.learningPath.find(x=>x.knowledgeId==="advanced").status==="blocked"},{name:"Chỉ con người xác nhận mới mở khóa tiền đề",ok:reviewed.learningPath.find(x=>x.knowledgeId==="advanced").status==="ready"&&reviewed.learningPath.find(x=>x.knowledgeId==="base").mastery.mastery==="demonstrated"},{name:"Chu trình tiền đề bị chặn, không tự sửa",ok:cyc.learningPath.every(x=>x.status==="cycle-blocked")},{name:"Tên tiền đề trùng bị đánh dấu mơ hồ",ok:ambiguous.learningPath.find(x=>x.knowledgeId==="child").status==="unresolved-prerequisite"}];
}
root.UniversalBrainKnowledgeGaps=Object.freeze({VERSION:"1.3.0",analyze,updateTaskStatus,selfTest});
})(typeof window!=="undefined"?window:globalThis);
