/* Universal Brain — Unified Cognitive Cycle v1.3.0 */
(function(root){
 "use strict";
 const text=v=>String(v==null?"":v).trim();
 function run(query,records,options){
  const q=text(query),rows=Array.isArray(records)?records:[],opts=options||{};if(!q)throw Error("Cần có đầu vào cho vòng nhận thức.");
  const platform=root.UniversalBrainPlatform?root.UniversalBrainPlatform.profile(opts.environment||root):{tier:"balanced",limits:{retrievalLimit:8,maxCandidates:3500,maxGraphNodes:150,maxReasoningNodes:48,maxConsolidationDocuments:550,maxCandidatePairs:9000}};
  const budget=platform.limits||{},limit=Math.max(1,Math.min(Number(opts.limit)||budget.retrievalLimit||8,budget.retrievalLimit||8)),core=root.UniversalBrainCore;if(!core)throw Error("Lõi nhận thức chưa tải.");
  const cognition=core.process(q,rows,{limit,now:opts.now,maxCandidates:budget.maxCandidates});
  const world=root.UniversalBrainWorld?root.UniversalBrainWorld.analyze(q,rows,{limit,maxCandidates:budget.maxCandidates,maxNodes:budget.maxGraphNodes,maxReasoningNodes:budget.maxReasoningNodes}):null;
  const graph=root.UniversalBrainGraph?root.UniversalBrainGraph.build(rows,{maxKnowledgeNodes:budget.maxGraphNodes||80,maxQuestionNodes:(budget.maxGraphNodes||80)*3,maxCandidatePairs:budget.maxCandidatePairs||3500}):null;
  const evidence=root.UniversalBrainEvidence?root.UniversalBrainEvidence.review(q,cognition.retrieved,rows):null;
  const evidenceAudit=root.UniversalBrainEvidence?root.UniversalBrainEvidence.audit(rows):null;
  const storedEvidenceComparison=evidenceAudit&&evidenceAudit.storedEvidenceComparison?evidenceAudit.storedEvidenceComparison:null;
  const potentialContradictions=evidenceAudit&&evidenceAudit.potentialContradictions?evidenceAudit.potentialContradictions:null;
  const freshness=evidenceAudit&&evidenceAudit.freshness?evidenceAudit.freshness:null;
  const sourceLineage=evidenceAudit&&evidenceAudit.sourceLineage?evidenceAudit.sourceLineage:null;
  const claimEvidence=evidenceAudit&&evidenceAudit.claimEvidence?evidenceAudit.claimEvidence:null;
  const claimEvidenceReviews=evidenceAudit&&evidenceAudit.claimEvidenceReviews?evidenceAudit.claimEvidenceReviews:null;
  const sourceQuality=evidenceAudit&&evidenceAudit.sourceQuality?evidenceAudit.sourceQuality:null;
  const claimEvidenceConsensus=root.UniversalBrainEvidence?root.UniversalBrainEvidence.auditClaimEvidenceConsensus(rows):null;
  const claimContextCoverage=evidenceAudit&&evidenceAudit.claimContextCoverage?evidenceAudit.claimContextCoverage:null;
  const lessonImpacts=root.UniversalBrainExperience?rows.filter(r=>r&&r.lesson&&r.lesson.approved).map(r=>root.UniversalBrainExperience.evaluateLessonImpact(r,rows)).slice(0,20):[];
  const learning=root.UniversalBrainLearning?root.UniversalBrainLearning.analyze(rows):null;
  const plan=root.UniversalBrainPlanning?root.UniversalBrainPlanning.plan(q,rows):null;
  const assessment=root.UniversalBrainAssessment?root.UniversalBrainAssessment.summarize(rows,Number(opts.now)||Date.now()):null;
  const experience=root.UniversalBrainExperience?root.UniversalBrainExperience.summarize(rows):null;
  const reasoning=world&&world.reasoning?world.reasoning:null;
  const metacognition=root.UniversalBrainMetacognition?root.UniversalBrainMetacognition.analyze({cognition,evidence,reasoning,feedback:experience}):null;
  const stages=[
   {name:"input",status:"complete"},
   {name:"memory-retrieval",status:cognition.retrieved.length?"complete":"insufficient"},
   {name:"associations",status:"complete"},
   {name:"evidence-review",status:evidence?"complete":"unavailable"},
   {name:"world-model-and-reasoning",status:world?"complete":"unavailable"},
   {name:"learning-analysis",status:learning?"complete":"unavailable"},
   {name:"experience-feedback",status:experience?"complete":"unavailable"},
   {name:"metacognition",status:metacognition?"complete":"unavailable"},
   {name:"planning",status:plan?"draft-only":"unavailable"},
   {name:"evaluation",status:assessment?"complete":"unavailable"}
  ];
  const nextActions=[];
  if(!cognition.retrieved.length)nextActions.push("Bổ sung dữ liệu hoặc nguồn liên quan; thử cách diễn đạt khác hoặc làm rõ câu hỏi.");
  if(evidence&&evidence.summary.withoutEvidence)nextActions.push("Tìm và lưu nguồn cụ thể cho các bản ghi liên quan đang thiếu bằng chứng.");
  if(evidence&&evidence.summary.explicitConflictFlags)nextActions.push("Đọc hai phía của các liên kết mâu thuẫn đã khai báo trước khi kết luận.");
  if(potentialContradictions&&potentialContradictions.candidates.length)nextActions.push("Rà soát "+potentialContradictions.candidates.length+" cặp nội dung có dấu hiệu phủ định trái chiều; phân biệt mâu thuẫn thực với khác biệt điều kiện/phạm vi/thời điểm.");
  if(claimEvidence&&claimEvidence.unlinkedClaims)nextActions.push("Gắn nguồn tham chiếu cụ thể cho "+claimEvidence.unlinkedClaims+" tuyên bố đang thiếu liên kết bằng chứng; liên kết không đồng nghĩa đã được nguồn hỗ trợ.");
  if(claimEvidence&&claimEvidence.brokenReferences)nextActions.push("Sửa "+claimEvidence.brokenReferences+" liên kết bằng chứng trỏ tới sourceRef không tồn tại.");
  if(claimEvidenceReviews&&claimEvidenceReviews.incompleteReviews)nextActions.push("Hoàn thiện "+claimEvidenceReviews.incompleteReviews+" nhãn rà soát bằng chứng còn thiếu nguồn, loại quan hệ, người rà soát, ghi chú hoặc thời điểm.");
  if(sourceLineage&&sourceLineage.sharedCanonicalUrls.length)nextActions.push("Rà soát "+sourceLineage.sharedCanonicalUrls.length+" nhóm URL nguồn trùng; không tính các bản ghi này là xác nhận độc lập.");
  if(claimEvidenceConsensus&&(claimEvidenceConsensus.withContradictions||claimEvidenceConsensus.withDirectSupport))nextActions.push("Đối chiếu hồ sơ từng claim: "+claimEvidenceConsensus.withDirectSupport+" claim có nhãn hỗ trợ trực tiếp và "+claimEvidenceConsensus.withContradictions+" claim có nhãn phản bác; đây là nhãn người rà soát, chưa phải kết luận đúng/sai.");
  if(claimContextCoverage&&(claimContextCoverage.contextMismatchClaims||claimContextCoverage.incompleteContextClaims||claimContextCoverage.unlinked))nextActions.push("Rà soát ngữ cảnh bằng chứng: "+claimContextCoverage.contextMismatchClaims+" claim có khác biệt ngữ cảnh và "+claimContextCoverage.incompleteContextClaims+" claim thiếu trường ngữ cảnh nguồn; không tự kết luận đúng/sai.");
  if(sourceQuality&&sourceQuality.incomplete)nextActions.push("Bổ sung hồ sơ thuộc tính nguồn còn thiếu cho "+sourceQuality.incomplete+" nguồn; không coi thiếu dữ liệu là nguồn kém.");
  if(sourceQuality&&sourceQuality.withConcerns)nextActions.push("Rà soát "+sourceQuality.withConcerns+" nguồn có thuộc tính đáng quan ngại đã được ghi nhận; kiểm tra tài liệu gốc và xung đột lợi ích.");
  if(sourceLineage&&sourceLineage.sharedRoots&&sourceLineage.sharedRoots.length)nextActions.push("Rà soát "+sourceLineage.sharedRoots.length+" nhóm bản ghi cùng gốc trích dẫn khai báo; tránh đếm bản dẫn xuất là xác nhận độc lập.");
  if(sourceLineage&&sourceLineage.missingParents&&sourceLineage.missingParents.length)nextActions.push("Khôi phục hoặc sửa "+sourceLineage.missingParents.length+" liên kết lineage thiếu bản ghi cha.");
  if(sourceLineage&&sourceLineage.cycles&&sourceLineage.cycles.length)nextActions.push("Sửa "+sourceLineage.cycles.length+" chu trình lineage; chuỗi nguồn không thể xác định gốc khi có vòng lặp.");
  if(freshness&&freshness.flagged)nextActions.push("Rà soát "+freshness.flagged+" bản ghi đã hết validUntil, đến reviewAfter hoặc vượt chính sách tuổi dữ liệu do chính bản ghi khai báo.");
  if(lessonImpacts.some(x=>x.signal==="negative-association"))nextActions.push("Rà soát bài học có tín hiệu phản hồi sau áp dụng kém hơn trước; chưa thể kết luận quan hệ nhân quả.");
  if(reasoning&&reasoning.contradicting.length)nextActions.push("So sánh từng bản ghi ủng hộ và phản bác theo điều kiện, thời điểm và phạm vi.");
  if(graph&&graph.auditSummary&&graph.auditSummary.unresolvedPrerequisites)nextActions.push("Rà soát tiền đề chưa khớp bản ghi kiến thức.");
  if(graph&&graph.auditSummary&&graph.auditSummary.ambiguousPrerequisites)nextActions.push("Chọn ID đích cho các tiền đề có tên trùng; đồ thị đã chủ động không tạo cạnh mơ hồ.");
  if(graph&&graph.auditSummary&&graph.auditSummary.ambiguousRelatedConcepts)nextActions.push("Rà soát các tên khái niệm liên quan bị trùng trước khi tạo cạnh liên kết.");
  if(graph&&graph.auditSummary&&graph.auditSummary.missingAssessment)nextActions.push("Tạo câu hỏi kiểm tra cho kiến thức chưa có bài luyện tập.");
  if(assessment&&assessment.needsReview)nextActions.push("Ưu tiên ôn lại câu hỏi có tự đánh giá cần ôn hoặc tín hiệu bao phủ thấp.");
  if(metacognition)for(const item of metacognition.strategies.slice(0,3))if(!nextActions.some(s=>s===item.action))nextActions.push(item.action);
  if(!nextActions.length)nextActions.push("Đối chiếu nội dung với nguồn độc lập và kiểm tra phạm vi áp dụng.");
  const status=!cognition.retrieved.length?"insufficient-memory":(evidence&&(evidence.summary.withoutEvidence||evidence.summary.explicitConflictFlags)||cognition.reflection.confidence!=="moderate")?"review-required":"ready-for-human-review";
  return {version:"1.9.0",input:q,createdAt:Number(opts.now)||Date.now(),status,stages,cognition,world,graph,evidence,evidenceAudit,storedEvidenceComparison,potentialContradictions,freshness,sourceLineage,claimEvidence,claimEvidenceReviews,sourceQuality,claimEvidenceConsensus,claimContextCoverage,lessonImpacts,learning,experience,metacognition,plan,assessment,platform,nextActions,warning:"Vòng nhận thức điều phối thuật toán cục bộ có giới hạn; không có xác minh web, hiểu ngữ nghĩa tổng quát, suy luận nhân quả hoặc hành động tự động."};
 }
 function selfTest(){
  const rows=[{id:"k1",type:"knowledge",title:"Bộ nhớ thống nhất",content:"Lưu ký ức và tri thức",evidence:"Tài liệu thiết kế",confidence:"verified",createdAt:1,links:[]}],r=run("bộ nhớ thống nhất",rows,{now:100,environment:{navigator:{deviceMemory:2,hardwareConcurrency:2,maxTouchPoints:1}}});
  return [
   {name:"Điều phối truy xuất và phản tư",ok:!!r.cognition&&r.cognition.retrieved.length>0},
   {name:"Tích hợp rà soát bằng chứng",ok:!!r.evidence&&r.evidence.summary.retrieved>0},
   {name:"Có trạng thái minh bạch",ok:["insufficient-memory","review-required","ready-for-human-review"].includes(r.status)},
   {name:"Có đủ các giai đoạn nhận thức",ok:r.stages.length===10&&r.stages.some(s=>s.name==="metacognition")},
   {name:"Có mô hình thế giới và reasoning",ok:!!r.world&&!!r.world.reasoning&&r.world.reasoning.verdict==="undetermined"},
   {name:"Có chiến lược tự đánh giá",ok:!!r.metacognition&&r.metacognition.strategies.length>0},
   {name:"Thích nghi ngân sách phần cứng",ok:r.platform.tier==="conservative"&&r.platform.limits.maxCandidates<3500},
   {name:"Không tuyên bố tự xác minh hoặc tự thực thi",ok:r.warning.includes("không có xác minh web")&&r.plan&&r.plan.requiresApproval===true}
  ];
 }
 root.UniversalBrainCycle=Object.freeze({VERSION:"1.9.0",run,selfTest});
})(typeof window!=="undefined"?window:globalThis);
