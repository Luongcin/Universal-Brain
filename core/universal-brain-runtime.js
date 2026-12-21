/* Universal Brain — Unified Runtime Orchestrator v1.1.0
 * One orchestration boundary for the existing local-first cognitive modules.
 * No module here independently stores data or silently promotes knowledge.
 */
(function(root){
 "use strict";
 const VERSION="1.1.0";
 const MODULES=[
  ["UniversalBrainPlatform","device adaptation"],
  ["UniversalBrainQualityGate","knowledge admission"],
  ["UniversalBrainRetrieval","memory retrieval"],
  ["UniversalBrainCore","cognitive core"],
  ["UniversalBrainEvidence","evidence review"],
  ["UniversalBrainBenchmark","benchmark evaluation"],
  ["UniversalBrainLearning","learning analysis"],
  ["UniversalBrainWorld","world model"],
  ["UniversalBrainGraph","knowledge graph"],
  ["UniversalBrainKnowledgeGaps","knowledge-gap roadmap"],
  ["UniversalBrainExperience","experience feedback"],
  ["UniversalBrainMetacognition","metacognition"],
  ["UniversalBrainPlanning","planning"],
  ["UniversalBrainPrediction","prediction"],
  ["UniversalBrainConsolidation","memory consolidation"],
  ["UniversalBrainDistillation","knowledge distillation"],
  ["UniversalBrainAssessment","capability assessment"],
  ["UniversalBrainCycle","cognitive cycle"],
  ["UniversalBrainCycleAudit","cycle audit"],
  ["UniversalBrainBackup","backup and restore"]
 ];
 const text=v=>String(v==null?"":v).trim();
 function status(records){
  const rows=Array.isArray(records)?records:[];
  const modules=MODULES.map(([key,label])=>({key,label,available:!!root[key]}));
  const counts={};for(const r of rows)if(r&&r.type)counts[r.type]=(counts[r.type]||0)+1;
  const platform=root.UniversalBrainPlatform?root.UniversalBrainPlatform.profile(root):null;
  const knowledge=rows.filter(r=>r&&r.type==="knowledge");
  return {version:VERSION,architecture:"one-runtime-one-record-store-many-cognitive-modules",ready:modules.every(m=>m.available),modules,missingModules:modules.filter(m=>!m.available).map(m=>m.key),storage:{mode:"local-first-indexeddb",records:rows.length,counts},knowledgeGovernance:{total:knowledge.length,verifiedForEvidence:knowledge.filter(r=>r.qualityGate&&r.qualityGate.trainingEligible===true).length,needsReview:knowledge.filter(r=>!r.qualityStatus||r.qualityStatus==="needs-review"||r.qualityStatus==="draft").length,malformed:knowledge.filter(r=>r.qualityGate&&r.qualityGate.hardBlocked===true).length,automaticTruthPromotion:false},platform,warning:"Runtime điều phối mã hiện có; IndexedDB vẫn là kho dữ liệu cục bộ trên từng thiết bị. Đồng bộ đa thiết bị và mô hình nền tảng độc lập chưa được tạo ra chỉ bằng lớp điều phối."};
 }
 function think(query,records,options){
  const q=text(query),rows=Array.isArray(records)?records:[],opts=options||{};
  if(!q)throw Error("Cần nội dung đầu vào.");
  if(!root.UniversalBrainCycle)throw Error("Unified Cognitive Cycle chưa tải.");
  const cycle=root.UniversalBrainCycle.run(q,rows,opts);
  const audit=root.UniversalBrainCycleAudit?root.UniversalBrainCycleAudit.audit(rows,cycle):null;
  const capability=root.UniversalBrainAssessment?root.UniversalBrainAssessment.summarize(rows,Number(opts.now)||Date.now()):null;
  const health=status(rows);
  return {version:VERSION,cycle,audit,capability,health,governance:{sourceRecordsModified:false,automaticKnowledgePromotion:false,automaticConsolidation:false,externalActions:false},warning:"Một lần chạy điều phối các mô-đun cục bộ; kết quả vẫn bị giới hạn bởi dữ liệu, thuật toán và bằng chứng hiện có."};
 }
 function admit(record,records){
  if(!root.UniversalBrainQualityGate)throw Error("Knowledge Quality Gate chưa tải.");
  const result=root.UniversalBrainQualityGate.admit(record,Array.isArray(records)?records:[]);
  if(result.assessment&&result.assessment.hardBlocked)throw Error("Bản ghi sai cấu trúc: "+result.assessment.issues.filter(x=>x.severity==="block").map(x=>x.code).join(", "));
  return result;
 }
 function feedback(input){
  if(!root.UniversalBrainExperience)throw Error("Experience Loop chưa tải.");
  return root.UniversalBrainExperience.createFeedback(input);
 }
 function learning(records){return root.UniversalBrainLearning?root.UniversalBrainLearning.analyze(Array.isArray(records)?records:[]):null;}
 function experienceLifecycle(records,options){
  const rows=Array.isArray(records)?records:[],opts=options||{},engine=root.UniversalBrainExperience;
  if(!engine)return {available:false,warning:"Experience Loop chưa tải."};
  const summary=engine.summarize(rows,opts),saved=rows.filter(r=>r&&r.type==="skill"&&r.source==="experience-pattern-proposal"&&r.lesson).sort((a,b)=>(Number(b.updatedAt||b.createdAt)||0)-(Number(a.updatedAt||a.createdAt)||0)).slice(0,100);
  const lessons=saved.map(lesson=>({id:lesson.id,title:lesson.title||"",review:engine.evaluateLessonProposal(lesson,rows,opts),monitoring:engine.evaluateLessonMonitoring(lesson,rows,opts),impact:engine.evaluateLessonImpact(lesson,rows,opts),approved:lesson.lesson.approved===true}));
  const proposals=summary.lessonProposals.map(cluster=>{
   const draft=engine.createLessonProposal(cluster,Number(opts.now)||Date.now());
   return {id:draft.id,proposal:draft,review:engine.evaluateLessonProposal(draft,rows,opts)};
  });
  const approved=lessons.filter(x=>x.approved).length,flagged=lessons.filter(x=>x.monitoring.needsReview).length;
  return {available:true,summary,feedback:{total:summary.total,helpful:summary.helpful,incorrect:summary.incorrect},proposals,savedLessons:lessons,metrics:{savedLessons:lessons.length,approvedLessons:approved,lessonsFlaggedForReview:flagged,readyForHumanReview:proposals.filter(x=>x.review.eligibleForHumanReview).length},learning:opts.includeDiagnostics===true?learning(rows):null,consolidation:opts.includeDiagnostics===true?consolidation(rows,opts):null,governance:{feedbackIsNotTruth:true,automaticLessonApproval:false,automaticKnowledgePromotion:false,automaticWeightUpdate:false},nextActions:[...(proposals.length?["Rà soát các đề xuất bài học từ phản hồi lặp lại."]:[]),...(flagged?["Tạm ngưng và rà soát bài học có tín hiệu phản hồi xấu."]:[]),...(summary.total?[]:["Thu thập phản hồi có ngữ cảnh sau mỗi câu trả lời."])],warning:summary.warning};
 }
 function reviewExperienceLesson(proposal,decision,note,records,options){
  if(!root.UniversalBrainExperience)throw Error("Experience Loop chưa tải.");
  if(decision==="approve"){
   const audit=root.UniversalBrainExperience.evaluateLessonProposal(proposal,Array.isArray(records)?records:[],options||{});
   if(!audit.eligibleForHumanReview)throw Error("Chưa đủ bằng chứng phản hồi để duyệt hướng dẫn: "+audit.issues.map(x=>x.code).join(", "));
  }
  return root.UniversalBrainExperience.reviewLessonProposal(proposal,decision,note,Number(options&&options.now)||Date.now());
 }
 function consolidation(records,options){return root.UniversalBrainConsolidation?root.UniversalBrainConsolidation.propose(Array.isArray(records)?records:[],options):null;}
 function distill(pkg,existing,now){
  if(!root.UniversalBrainDistillation)throw Error("Knowledge Distillation chưa tải.");
  return root.UniversalBrainDistillation.distill(pkg,Array.isArray(existing)?existing:[],now);
 }
 function backup(records,options){
  if(!root.UniversalBrainBackup)throw Error("Backup Engine chưa tải.");
  return root.UniversalBrainBackup.createBackup(Array.isArray(records)?records:[],options||{});
 }
 function selfTest(){
  const available=MODULES.filter(([key])=>!!root[key]).length;
  const missing=MODULES.length-available;
  const cycle=root.UniversalBrainCycle&&root.UniversalBrainCycle.selfTest();
  const audit=root.UniversalBrainCycleAudit&&root.UniversalBrainCycleAudit.selfTest();
  const sample=[{id:"runtime-memory",type:"memory",title:"Runtime integration",content:"Unified memory retrieval test",evidence:"local test fixture",confidence:"unverified",createdAt:Date.now(),links:[]}];
  let run=null,runError=null;try{run=think("unified memory retrieval",sample,{limit:3,now:Date.now(),environment:{navigator:{deviceMemory:2,hardwareConcurrency:2,maxTouchPoints:1}}});}catch(e){runError=text(e&&e.message||e);}
  return [
   {name:"All registered cognitive modules are loaded",ok:missing===0,detail:missing?String(missing)+" module(s) missing":"All "+MODULES.length+" modules available"},
   {name:"Unified cognitive cycle passes its own checks",ok:!!cycle&&cycle.every(x=>x.ok),detail:cycle?cycle.filter(x=>!x.ok).map(x=>x.name).join(", ")||"Cycle checks passed":"Cycle unavailable"},
   {name:"Cycle data-flow audit passes",ok:!!audit&&audit.every(x=>x.ok),detail:audit?audit.filter(x=>!x.ok).map(x=>x.name).join(", ")||"Audit checks passed":"Audit unavailable"},
   {name:"Runtime executes retrieval, evidence, learning and audit together",ok:!!run&&!!run.cycle.cognition&&!!run.cycle.evidence&&!!run.cycle.learning&&!!run.audit,detail:run?"Integrated pipeline returned all required outputs":runError||"Runtime unavailable"},
   {name:"Runtime does not mutate source memory or auto-promote truth",ok:sample[0].title==="Runtime integration"&&sample[0].confidence==="unverified"&&!!run&&!run.governance.automaticKnowledgePromotion,detail:"Read-only orchestration and no automatic truth promotion"},
   {name:"Experience lifecycle exposes feedback, review and monitoring without approval",ok:(()=>{if(!root.UniversalBrainExperience)return false;const a=root.UniversalBrainExperience.createFeedback({id:"runtime-exp-a",rating:"incorrect",prompt:"Repeated runtime feedback issue",answer:"A"}),b=root.UniversalBrainExperience.createFeedback({id:"runtime-exp-b",rating:"incorrect",prompt:"Repeated runtime feedback issue",answer:"B"}),life=experienceLifecycle([a,b],{minFeedback:2});return life.available&&life.proposals.length===1&&life.governance.automaticLessonApproval===false&&life.proposals[0].proposal.lesson.approved===false;})(),detail:"Repeated feedback becomes a review proposal only"}
  ];
 }
 root.UniversalBrainRuntime=Object.freeze({VERSION,MODULES,status,think,admit,feedback,learning,experienceLifecycle,reviewExperienceLesson,consolidation,distill,backup,selfTest});
})(typeof window!=="undefined"?window:globalThis);
