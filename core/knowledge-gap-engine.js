/* Universal Brain — Knowledge Gap Engine v1.2.0
 * Detects missing links, evidence, prerequisites and assessments. Proposals only; never invents or verifies facts.
 */
(function(root){
"use strict";
const text=v=>String(v==null?"":v).trim();
function linkedKnowledgeId(question,knowledge){
 const links=Array.isArray(question&&question.links)?question.links:[];
 const found=links.find(l=>l&&l.relation==="tests"&&knowledge.has(String(l.id)));
 return found?String(found.id):null;
}
function analyze(records){
 const rows=Array.isArray(records)?records.filter(Boolean):[],knowledge=rows.filter(r=>r.type==="knowledge"),questions=rows.filter(r=>r.type==="question"),attempts=rows.filter(r=>r.type==="assessment"||r.type==="capability_assessment"),byId=new Map(rows.map(r=>[String(r.id),r])),knowledgeById=new Map(knowledge.map(r=>[String(r.id),r])),questionsByKnowledge=new Map();
 for(const q of questions){const id=linkedKnowledgeId(q,knowledgeById);if(id){if(!questionsByKnowledge.has(id))questionsByKnowledge.set(id,[]);questionsByKnowledge.get(id).push(q);}}
 const proposals=[];
 function add(kind,record,details,priority){proposals.push({id:"ub-gap-"+kind+"-"+String(record.id).replace(/[^a-zA-Z0-9_-]/g,"-"),type:"knowledge_gap",proposalKind:kind,knowledgeId:record.id,title:record.title||record.id,priority,details,status:"proposed",autoApplied:false,createdAt:0,links:[{id:record.id,relation:"reviews-gap-for"}]});}
 for(const k of knowledge){
  if(!text(k.evidence)||k.confidence==="unverified")add("missing-evidence",k,"Thiếu bằng chứng đã được rà soát. Tìm nguồn sơ cấp phù hợp, ghi rõ phạm vi và để người rà soát đối chiếu từng tuyên bố.",1);
  const prereqs=Array.isArray(k.prerequisites)?k.prerequisites:[];
  const missing=prereqs.filter(p=>!knowledgeById.has(String(p))&&!knowledge.some(x=>text(x.title).toLocaleLowerCase("vi")===text(p).toLocaleLowerCase("vi")||text(x.concept).toLocaleLowerCase("vi")===text(p).toLocaleLowerCase("vi")));
  if(missing.length)add("unresolved-prerequisite",k,"Chưa tìm thấy bản ghi cho tiền đề: "+missing.join("; ")+". Xác định ID hoặc tạo đề xuất học riêng; không tự giả định tiền đề đã tồn tại.",2);
  if(!(questionsByKnowledge.get(k.id)||[]).length)add("missing-assessment",k,"Chưa có câu hỏi liên kết trực tiếp với khái niệm này. Soạn câu hỏi nhớ lại, giải thích và vận dụng; cần rà soát đáp án trước khi dùng.",3);
 }
 const capability=attempts.filter(r=>r.type==="capability_assessment");
 for(const attempt of capability){
  let id=attempt.knowledgeId;
  if(!id&&attempt.questionId){const q=byId.get(String(attempt.questionId));id=linkedKnowledgeId(q,knowledgeById);}
  const k=id&&knowledgeById.get(String(id));if(!k)continue;
  if(attempt.status!=="human-reviewed"||!attempt.review){add("pending-capability-review",k,"Có lượt đánh giá năng lực chưa được con người rà soát ("+(attempt.level||"chưa rõ cấp độ")+"). Đọc câu trả lời và đánh giá từng tiêu chí; không xem tín hiệu từ khóa là kết quả.",0);continue;}
  if(attempt.review.outcome==="needs-practice")add("capability-needs-practice",k,"Rà soát cho thấy cần luyện "+(attempt.level||"năng lực")+". Tạo nhiệm vụ mới ở đúng cấp độ và đánh giá lại bằng rubric.",0);
 }
 const unique=new Map();for(const p of proposals)if(!unique.has(p.id))unique.set(p.id,p);
 const result=[...unique.values()].sort((a,b)=>a.priority-b.priority||a.title.localeCompare(b.title)).slice(0,120);
 const rank={"pending-capability-review":0,"capability-needs-practice":0,"unresolved-prerequisite":1,"missing-evidence":2,"missing-assessment":3};
 const roadmap=result.map(p=>({...p,stage:rank[p.proposalKind]===0?"review-and-practice":rank[p.proposalKind]===1?"prerequisites":rank[p.proposalKind]===2?"evidence":"assessment",blockedBy:[]})).sort((a,b)=>rank[a.proposalKind]-rank[b.proposalKind]||a.title.localeCompare(b.title)).map((p,index)=>({...p,step:index+1}));
 const persisted=new Map(rows.filter(r=>r.type==="knowledge_gap").map(r=>[r.id,r]));
 const roadmapState=roadmap.map(task=>{const saved=persisted.get(task.id);return {...task,status:saved&&["accepted","in-progress","completed","dismissed"].includes(saved.status)?saved.status:"proposed",saved:!!saved,updatedAt:saved&&saved.updatedAt||null};});
 const nextTask=roadmapState.find(task=>task.status==="proposed"||task.status==="in-progress")||null;
 return {knowledgeCount:knowledge.length,questionCount:questions.length,linkedConcepts:questionsByKnowledge.size,proposals:result,roadmap:roadmapState,nextTask,counts:{missingEvidence:result.filter(p=>p.proposalKind==="missing-evidence").length,unresolvedPrerequisites:result.filter(p=>p.proposalKind==="unresolved-prerequisite").length,missingAssessments:result.filter(p=>p.proposalKind==="missing-assessment").length,capabilityReviews:result.filter(p=>p.proposalKind==="pending-capability-review"||p.proposalKind==="capability-needs-practice").length},warning:"Đây là phát hiện cấu trúc và đề xuất học, không phải kiểm chứng sự thật. Nội dung, nguồn và đáp án phải được rà soát trước khi chấp nhận."};
}
function updateTaskStatus(task,decision,now){
 if(!task||task.type!=="knowledge_gap"||!["accepted","in-progress","completed","dismissed"].includes(decision))throw Error("Trạng thái đề xuất không hợp lệ.");
 return {...task,status:decision,updatedAt:Number(now)||Date.now(),autoApplied:false};
}
function selfTest(){
 const k={id:"k1",type:"knowledge",title:"Logic",content:"Khái niệm logic",confidence:"unverified",prerequisites:["Ký hiệu học"],links:[]},q={id:"q1",type:"question",title:"Logic?",links:[{id:"k1",relation:"tests"}]},cap={id:"a1",type:"capability_assessment",questionId:"q1",level:"explain",status:"pending-human-review"};
 const r=analyze([k,q,cap]),k2={...k,id:"k2",confidence:"human-reviewed",evidence:"Nguồn sơ cấp đã rà soát",prerequisites:[],links:[]},r2=analyze([k2]);
 return [{name:"Phát hiện thiếu bằng chứng và tiền đề",ok:r.counts.missingEvidence===1&&r.counts.unresolvedPrerequisites===1},{name:"Nhận diện câu hỏi liên kết và lượt năng lực chờ duyệt",ok:r.linkedConcepts===1&&r.counts.capabilityReviews===1&&r.proposals.some(p=>p.proposalKind==="pending-capability-review")},{name:"Phát hiện khái niệm chưa có câu hỏi đánh giá",ok:r2.counts.missingAssessments===1},{name:"Chỉ tạo đề xuất, không tự sửa bản ghi",ok:r.proposals.every(p=>p.autoApplied===false&&p.status==="proposed")},
 {name:"Tạo lộ trình có thứ tự và trạng thái lưu riêng",ok:r.roadmap.length>0&&r.roadmap.length===r.proposals.length&&r.roadmap.every((p,i)=>Number(p.step)===i+1&&p.status==="proposed"&&p.autoApplied===false)},
 {name:"Chỉ thay đổi trạng thái khi có quyết định tường minh",ok:updateTaskStatus(r.roadmap[0],"accepted",123).status==="accepted"},{name:"Giữ cảnh báo không xác minh sự thật",ok:r.warning.includes("không phải kiểm chứng")}];
}
root.UniversalBrainKnowledgeGaps=Object.freeze({VERSION:"1.2.0",analyze,updateTaskStatus,selfTest});
})(typeof window!=="undefined"?window:globalThis);
