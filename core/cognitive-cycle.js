/* Universal Brain — Unified Cognitive Cycle v1.0.0 */
(function(root){
"use strict";
const text=v=>String(v==null?"":v).trim();
function run(query,records,options){
 const q=text(query),rows=Array.isArray(records)?records:[],opts=options||{};if(!q)throw Error("Cần có đầu vào cho vòng nhận thức.");
 const limit=Math.max(1,Math.min(10,Number(opts.limit)||6)),core=root.UniversalBrainCore;if(!core)throw Error("Lõi nhận thức chưa tải.");
 const cognition=core.process(q,rows,{limit,now:opts.now});
 const world=root.UniversalBrainWorld?root.UniversalBrainWorld.analyze(q,rows):null,graph=root.UniversalBrainGraph?root.UniversalBrainGraph.build(rows):null;
 const evidence=root.UniversalBrainEvidence?root.UniversalBrainEvidence.review(q,cognition.retrieved,rows):null,evidenceAudit=root.UniversalBrainEvidence?root.UniversalBrainEvidence.audit(rows):null;
 const learning=root.UniversalBrainLearning?root.UniversalBrainLearning.analyze(rows):null,plan=root.UniversalBrainPlanning?root.UniversalBrainPlanning.plan(q,rows):null;
 const assessment=root.UniversalBrainAssessment?root.UniversalBrainAssessment.summarize(rows,Number(opts.now)||Date.now()):null;
 const stages=[{name:"input",status:"complete"},{name:"memory-retrieval",status:cognition.retrieved.length?"complete":"insufficient"},{name:"associations",status:"complete"},{name:"evidence-review",status:evidence?"complete":"unavailable"},{name:"world-model",status:world?"complete":"unavailable"},{name:"learning-analysis",status:learning?"complete":"unavailable"},{name:"planning",status:plan?"draft-only":"unavailable"},{name:"evaluation",status:assessment?"complete":"unavailable"}],nextActions=[];
 if(!cognition.retrieved.length)nextActions.push("Bổ sung dữ liệu hoặc nguồn liên quan cho câu hỏi này.");
 if(evidence&&evidence.summary.withoutEvidence)nextActions.push("Tìm và lưu nguồn cụ thể cho các bản ghi liên quan đang thiếu bằng chứng.");
 if(evidence&&evidence.summary.explicitConflictFlags)nextActions.push("Đọc hai phía của các liên kết mâu thuẫn đã khai báo trước khi kết luận.");
 if(graph&&graph.auditSummary&&graph.auditSummary.unresolvedPrerequisites)nextActions.push("Rà soát tiền đề chưa khớp bản ghi kiến thức.");
 if(graph&&graph.auditSummary&&graph.auditSummary.missingAssessment)nextActions.push("Tạo câu hỏi kiểm tra cho kiến thức chưa có bài luyện tập.");
 if(assessment&&assessment.needsReview)nextActions.push("Ưu tiên ôn lại câu hỏi có tự đánh giá cần ôn hoặc tín hiệu bao phủ thấp.");
 if(!nextActions.length)nextActions.push("Đối chiếu nội dung với nguồn độc lập và kiểm tra phạm vi áp dụng.");
 const status=!cognition.retrieved.length?"insufficient-memory":(evidence&&(evidence.summary.withoutEvidence||evidence.summary.explicitConflictFlags)||cognition.reflection.confidence!=="moderate")?"review-required":"ready-for-human-review";
 return {version:"1.0.0",input:q,createdAt:Number(opts.now)||Date.now(),status,stages,cognition,world,graph,evidence,evidenceAudit,learning,plan,assessment,nextActions,warning:"Vòng nhận thức điều phối thuật toán cục bộ có giới hạn; không có xác minh web, hiểu ngữ nghĩa tổng quát, suy luận nhân quả hoặc hành động tự động."};
}
function selfTest(){
 const rows=[{id:"k1",type:"knowledge",title:"Bộ nhớ thống nhất",content:"Lưu ký ức và tri thức",evidence:"Tài liệu thiết kế",confidence:"verified",createdAt:1,links:[]}],r=run("bộ nhớ thống nhất",rows,{now:100});
 return [{name:"Điều phối truy xuất và phản tư",ok:!!r.cognition&&r.cognition.retrieved.length>0},{name:"Tích hợp rà soát bằng chứng",ok:!!r.evidence&&r.evidence.summary.retrieved>0},{name:"Có trạng thái minh bạch",ok:["insufficient-memory","review-required","ready-for-human-review"].includes(r.status)},{name:"Có các giai đoạn và hành động tiếp theo",ok:r.stages.length===8&&r.nextActions.length>0},{name:"Không tuyên bố tự xác minh hoặc tự thực thi",ok:r.warning.includes("không có xác minh web")&&r.plan&&r.plan.requiresApproval===true}];
}
root.UniversalBrainCycle=Object.freeze({VERSION:"1.0.0",run,selfTest});
})(typeof window!=="undefined"?window:globalThis);
