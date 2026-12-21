"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const {webcrypto}=require("node:crypto");
const backup=require("../core/backup-engine.js");
const root=path.resolve(__dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
const context=vm.createContext({console,Date,Math,Set,Map,Array,Object,String,Number,RegExp,Error,JSON,URL});
context.window=context;context.globalThis=context;
const modules=[
 "core/backup-engine.js","core/retrieval-engine.js","core/platform-adapter.js","core/cognitive-core.js","core/learning-engine.js","core/world-model.js",
 "core/experience-loop.js","core/metacognition-engine.js","core/planning-engine.js","core/prediction-engine.js",
 "core/memory-consolidation.js","core/knowledge-distillation.js",
 "core/assessment-engine.js","core/knowledge-quality-gate.js","core/knowledge-gap-engine.js","core/knowledge-graph.js","core/evidence-engine.js","core/cognitive-cycle.js","core/cycle-audit.js","core/benchmark-engine.js","core/universal-brain-runtime.js"
];
for(const file of modules)vm.runInContext(read(file),context,{filename:file});
const engines=[
 ["UniversalBrainRetrieval","Truy xuất BM25"],
 ["UniversalBrainPlatform","Bộ điều hợp thiết bị"],
 ["UniversalBrainMetacognition","Siêu nhận thức"],
 ["UniversalBrainCore","Lõi nhận thức"],
 ["UniversalBrainLearning","Học tập"],
 ["UniversalBrainWorld","Mô hình thế giới"],
 ["UniversalBrainExperience","Vòng trải nghiệm"],
 ["UniversalBrainPlanning","Lập kế hoạch"],
 ["UniversalBrainPrediction","Dự đoán"],
 ["UniversalBrainConsolidation","Củng cố trí nhớ"],
 ["UniversalBrainDistillation","Chưng cất kiến thức"],
 ["UniversalBrainAssessment","Luyện tập"],
 ["UniversalBrainKnowledgeGaps","Phát hiện khoảng trống tri thức"],
 ["UniversalBrainGraph","Đồ thị kiến thức"],
 ["UniversalBrainEvidence","Rà soát bằng chứng"],
 ["UniversalBrainCycle","Vòng nhận thức"],
 ["UniversalBrainCycleAudit","Kiểm toán vòng nhận thức"],
 ["UniversalBrainRuntime","Bộ điều phối thống nhất"]
];
test("all cognitive engines expose passing self-tests",()=>{
 for(const [key,label] of engines){
  const engine=context[key];assert.ok(engine,label+" missing");
  const checks=engine.selfTest();assert.ok(Array.isArray(checks)&&checks.length,label+" has no tests");
  for(const item of checks)assert.equal(item.ok,true,label+": "+item.name);
 }
});
test("knowledge roadmap preserves explicit human progress states",()=>{
 const engine=context.UniversalBrainKnowledgeGaps;
 const k={id:"roadmap-k",type:"knowledge",title:"Roadmap concept",confidence:"unverified",evidence:"",prerequisites:[],links:[]};
 const initial=engine.analyze([k]);
 assert.ok(initial.roadmap.length>0);
 assert.equal(initial.nextTask.id,initial.roadmap[0].id);
 const saved={...initial.roadmap[0],status:"in-progress"};
 const next=engine.analyze([k,saved]);
 assert.equal(next.roadmap.find(x=>x.id===saved.id).status,"in-progress");
 const completed=engine.updateTaskStatus(saved,"completed",500);
 assert.equal(completed.status,"completed");
 assert.equal(completed.autoApplied,false);
});
test("learning path orders concepts by explicit prerequisites and human-reviewed mastery",()=>{
 const engine=context.UniversalBrainKnowledgeGaps;
 const base={id:"path-base",type:"knowledge",title:"Nền tảng",prerequisites:[]};
 const advanced={id:"path-advanced",type:"knowledge",title:"Nâng cao",prerequisites:["Nền tảng"]};
 const q={id:"path-q",type:"question",links:[{id:"path-base",relation:"tests"}]};
 const pending={id:"path-pending",type:"capability_assessment",questionId:"path-q",status:"pending-human-review",level:"explain"};
 const blocked=engine.analyze([base,advanced,q,pending]);
 assert.equal(blocked.learningPath.find(x=>x.knowledgeId==="path-base").status,"ready");
 assert.equal(blocked.learningPath.find(x=>x.knowledgeId==="path-advanced").status,"blocked");
 const human=["recall","explain","transfer"].map(level=>({...pending,id:"path-reviewed-"+level,level,status:"human-reviewed",review:{outcome:"demonstrated",reviewedAt:200}}));
 const opened=engine.analyze([base,advanced,q,...human]);
 assert.equal(opened.learningPath.find(x=>x.knowledgeId==="path-base").status,"demonstrated");
 assert.equal(opened.learningPath.find(x=>x.knowledgeId==="path-advanced").status,"ready");
 const partial=engine.analyze([base,advanced,q,human[0]]);
 assert.equal(partial.learningPath.find(x=>x.knowledgeId==="path-base").status,"partially-demonstrated");
 assert.equal(partial.learningPath.find(x=>x.knowledgeId==="path-advanced").status,"blocked");
 const selfRated={...pending,id:"self-rated",status:"pending-human-review",selfRating:"understood"};
 assert.notEqual(engine.analyze([base,advanced,q,selfRated]).learningPath.find(x=>x.knowledgeId==="path-base").status,"demonstrated");
 const cycle=engine.analyze([{id:"cycle-x",type:"knowledge",title:"X",prerequisites:["Y"]},{id:"cycle-y",type:"knowledge",title:"Y",prerequisites:["X"]}]);
 assert.ok(cycle.learningPath.every(x=>x.status==="cycle-blocked"));
 const duplicate=engine.analyze([{id:"dup-x",type:"knowledge",title:"Trùng"},{id:"dup-y",type:"knowledge",title:"Trùng"},{id:"dup-z",type:"knowledge",title:"Phụ thuộc",prerequisites:["Trùng"]}]);
 assert.equal(duplicate.learningPath.find(x=>x.knowledgeId==="dup-z").status,"unresolved-prerequisite");
});
test("knowledge gap engine discovers missing evidence, prerequisites and assessments",()=>{
 const engine=context.UniversalBrainKnowledgeGaps;
 const knowledge={id:"k-gap",type:"knowledge",title:"Cơ sở logic",content:"Khái niệm logic",confidence:"unverified",prerequisites:["Tập hợp"],links:[]};
 const question={id:"q-gap",type:"question",title:"Logic là gì?",links:[{id:"k-gap",relation:"tests"}]};
 const pending={id:"cap-gap",type:"capability_assessment",questionId:"q-gap",level:"explain",status:"pending-human-review"};
 const report=engine.analyze([knowledge,question,pending]);
 assert.equal(report.knowledgeCount,1);
 assert.equal(report.linkedConcepts,1);
 assert.equal(report.counts.missingEvidence,1);
 assert.equal(report.counts.unresolvedPrerequisites,1);
 assert.equal(report.counts.capabilityReviews,1);
 assert.ok(report.proposals.every(p=>p.status==="proposed"&&p.autoApplied===false));
 const reviewed=engine.analyze([{...knowledge,confidence:"human-reviewed",evidence:"Đã rà soát" }]);
 assert.equal(reviewed.counts.missingAssessments,1);
});
test("curriculum package validates provenance and is idempotent",()=>{
 const pkg=JSON.parse(read("knowledge/seed-foundations-v1.json"));
 const engine=context.UniversalBrainDistillation;
 assert.equal(engine.validate(pkg).ok,true);
 const questionCount=pkg.items.reduce((n,item)=>n+(Array.isArray(item.questions)?item.questions.length:0),0);
 assert.ok(pkg.items.length>=500);
 assert.equal(new Set(pkg.items.map(item=>item.id)).size,pkg.items.length);
 const linked=pkg.items.filter(item=>Array.isArray(item.sourceRefs)&&item.sourceRefs.length>0);
 const generated=pkg.items.filter(item=>item.provenance&&item.provenance.kind==="teacher-generated");
 assert.ok(linked.length>0&&generated.length>0);
 assert.ok(linked.every(item=>item.sourceRefs.every(source=>source.url.startsWith("https://")&&source.reviewStatus==="reference-only-not-content-verified")));
 assert.ok(generated.every(item=>item.provenance.externalReferences===false&&item.provenance.verificationState==="unverified"));
 const first=engine.distill(pkg,[],123);
 assert.equal(first.knowledgeCount,pkg.items.length);
 assert.equal(first.sourceAudit.itemsWithReferences,linked.length);
 assert.equal(first.sourceAudit.contentVerified,0);
 assert.ok(first.records.filter(r=>r.type==="knowledge").every(r=>r.confidence==="unverified"&&r.verificationState==="unverified"&&["reference-linked-not-content-verified","teacher-generated-not-source-verified"].includes(r.provenance.status)));
 assert.equal(first.assessmentCount,questionCount);
 const second=engine.distill(pkg,first.records,456);
 assert.equal(second.added.length,0);
 assert.equal(second.skipped,first.records.length);
});
test("knowledge graph reports all current knowledge domains, not the question node type",()=>{
 const pkg=JSON.parse(read("knowledge/seed-foundations-v1.json"));
 const questionCount=pkg.items.reduce((n,item)=>n+(Array.isArray(item.questions)?item.questions.length:0),0);
 const records=context.UniversalBrainDistillation.distill(pkg,[],123).records;
 const graph=context.UniversalBrainGraph.build(records);
 assert.equal(graph.summary.knowledge,pkg.items.length);
 assert.equal(graph.summary.questions,questionCount);
 assert.equal(graph.summary.domains,new Set(pkg.items.map(item=>item.domain)).size);
 assert.ok(graph.summary.domains>=25);
 assert.ok(graph.nodes.some(n=>n.kind==="question"));
});
test("browser app and backend scripts parse",()=>{
 new vm.Script(read("app.js"),{filename:"app.js"});
 new vm.Script(read("api/chat.js"),{filename:"api/chat.js"});
 new vm.Script(read("api/sync.js"),{filename:"api/sync.js"});
 new vm.Script(read("api/health.js"),{filename:"api/health.js"});
 new vm.Script(read("sw.js"),{filename:"sw.js"});
});
test("every local script referenced by the page exists",()=>{
 const html=read("index.html");
 const scripts=[...html.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1].split("?")[0]);
 for(const file of scripts)assert.ok(fs.existsSync(path.join(root,file)),file+" missing");
});
test("offline shell references only files that exist",()=>{
 const sw=read("sw.js");
 const block=sw.match(/const APP_FILES=\[([^\]]+)\]/);
 assert.ok(block,"APP_FILES missing");
 const files=[...block[1].matchAll(/"([^"]+)"/g)].map(m=>m[1]);
 for(const file of files){const rel=file.replace(/^\.\//,"");assert.ok(fs.existsSync(path.join(root,rel))||file==="./",file+" missing");}
});
test("backup engine validates SHA-256, accepts legacy files and imports additively",async()=>{
 const records=[{id:"a",type:"knowledge",title:"A",content:"Alpha",confidence:"unverified",createdAt:1},{id:"b",type:"memory",title:"B",content:"Beta",confidence:"partial",createdAt:2}];
 const payload=await backup.createBackup(records,{crypto:webcrypto,database:"universal-brain-v03",schemaVersion:2});
 assert.equal(payload.formatVersion,2);
 const checked=await backup.validateBackup(payload,{crypto:webcrypto});
 assert.equal(checked.integrity,"verified");assert.equal(checked.records.length,2);
 const tampered=structuredClone(payload);tampered.records[0].content="changed";
 await assert.rejects(()=>backup.validateBackup(tampered,{crypto:webcrypto}),/checksum|SHA-256/i);
 const legacy=await backup.validateBackup({records,recordCount:2},{crypto:webcrypto});
 assert.equal(legacy.integrity,"legacy-unverified");
 const plan=backup.planImport(records,[{id:"a",type:"knowledge",content:"keep"}],2);
 assert.equal(plan.added.length,1);assert.equal(plan.skippedExisting,1);assert.equal(plan.added[0].id,"b");
 assert.throws(()=>backup.planImport([{id:"dup",type:"memory",content:"1"},{id:"dup",type:"memory",content:"2"}],[],2),/ID trùng/i);
});
test("backup import is additive and uses non-overwriting add()",()=>{
 const app=read("app.js");
 assert.match(app,/async function putMany\(records\)/);
 assert.match(app,/store\.add\(record\)/);
 assert.match(app,/UniversalBrainBackup\.validateBackup/);
 assert.match(app,/store\.add\(record\)/);
});

test("PWA manifest and offline assets are valid JSON and present",()=>{
 const manifest=JSON.parse(read("manifest.webmanifest"));
 assert.equal(manifest.start_url,"./");
 assert.ok(manifest.icons.some(x=>fs.existsSync(path.join(root,x.src))));
 assert.ok(read("index.html").includes('rel="manifest"'));
});


test("knowledge graph audit identifies missing prerequisites, provenance and assessment coverage",()=>{
 const rows=[
  {id:"k1",type:"knowledge",title:"Kiến thức A",domain:"A",prerequisites:["Khái niệm chưa có"],confidence:"unverified"},
  {id:"k2",type:"knowledge",title:"Kiến thức B",domain:"B",prerequisites:[],evidence:"Nguồn được ghi",confidence:"unverified"},
  {id:"q2",type:"question",title:"Câu hỏi B",content:"CÂU HỎI: B là gì?\\nĐÁP ÁN KỲ VỌNG: B",links:[{id:"k2",relation:"tests"}]}
 ];
 const graph=context.UniversalBrainGraph.build(rows);
 assert.ok(graph.audits.some(x=>x.kind==="unresolved-prerequisite"&&x.recordId==="k1"));
 assert.ok(graph.audits.some(x=>x.kind==="missing-provenance"&&x.recordId==="k1"));
 assert.ok(graph.audits.some(x=>x.kind==="missing-assessment"&&x.recordId==="k1"));
 assert.equal(graph.auditSummary.issues,graph.audits.length);
});
test("practice and graph panels are wired to the existing unified store",()=>{
 const app=read("app.js"),html=read("index.html");
 assert.match(app,/UniversalBrainAssessment\.createAttempt/);
 assert.match(app,/UniversalBrainGraph\.build/);
 assert.match(app,/await put\(record\)/);
 assert.match(html,/id="practiceQuestion"/);
 assert.match(html,/id="knowledgeGraphResult"/);
 assert.match(app,/DB_NAME="universal-brain-v03"/);
});


test("capability assessment separates recall explanation and transfer with human-review gates",()=>{
 const engine=context.UniversalBrainAssessment;
 const q={id:"cap-q",type:"question",title:"Logic",content:"CÂU HỎI: Logic là gì?\\nĐÁP ÁN KỲ VỌNG: Suy luận hợp lệ khi tiền đề đúng không thể dẫn đến kết luận sai."};
 const recall=engine.capabilityTask(q,"recall"),explain=engine.capabilityTask(q,"explain"),transfer=engine.capabilityTask(q,"transfer","Một API mới cần kiểm tra tính hợp lệ của dữ liệu đầu vào.");
 assert.notEqual(recall.prompt,explain.prompt);
 assert.notEqual(explain.prompt,transfer.prompt);
 assert.match(transfer.prompt,/API mới/);
 const record=engine.createCapabilityAttempt({id:"cap-attempt",question:q,level:"transfer",scenario:"Một API mới cần kiểm tra tính hợp lệ của dữ liệu đầu vào.",answer:"Xác định tiền đề, kiểm tra điều kiện và thử phản ví dụ."},100);
 assert.equal(record.type,"capability_assessment");
 assert.equal(record.status,"pending-human-review");
 assert.equal(record.confidence,"unverified");
 assert.equal(record.rubric.length,3);
 assert.ok(record.rubric.every(item=>item.decision==="pending-human-review"));
 assert.match(record.assessment.warning,/không chứng minh hiểu biết/);
 assert.throws(()=>engine.capabilityTask(q,"memorize"),/không hợp lệ/);
});
test("capability assessment maps evidence to individual knowledge concepts",()=>{
 const engine=context.UniversalBrainAssessment;
 const question={id:"concept-q",type:"question",title:"Logic",content:"CÂU HỎI: Logic là gì?\\nĐÁP ÁN KỲ VỌNG: Logic là phương pháp suy luận hợp lệ.",knowledgeId:"logic-knowledge"};
 const pending=engine.createCapabilityAttempt({id:"concept-attempt",question,level:"transfer",answer:"Tôi áp dụng logic vào tình huống mới."},100);
 const map=engine.summarizeCapabilityByKnowledge([pending],[{id:"logic-knowledge",type:"knowledge",title:"Khái niệm logic"}]);
 assert.equal(pending.knowledgeId,"logic-knowledge");
 assert.equal(map.length,1);
 assert.equal(map[0].title,"Khái niệm logic");
 assert.equal(map[0].levels.transfer.pending,1);
 assert.equal(map[0].status,"pending-human-review");
 assert.equal(map[0].nextFocus,"recall");
});
test("human capability reviews feed a transparent learning-gap summary",()=>{
 const engine=context.UniversalBrainAssessment;
 const q={id:"gap-q",type:"question",title:"Logic",content:"CÂU HỎI: Logic là gì?\\nĐÁP ÁN KỲ VỌNG: Logic là phương pháp suy luận hợp lệ."};
 const pending=engine.createCapabilityAttempt({id:"gap-pending",question:q,level:"explain",answer:"Logic là phương pháp suy luận."},100);
 const otherPending=engine.createCapabilityAttempt({id:"gap-pending-2",question:q,level:"recall",answer:"Logic là phương pháp suy luận."},110);
 const reviewed=engine.reviewCapabilityAttempt(pending,{reviewer:"reviewer",note:"Cần thêm ví dụ",decisions:pending.rubric.map((r,i)=>({id:r.id,decision:i===0?"needs-practice":"demonstrated"}))},200);
 assert.equal(reviewed.status,"human-reviewed");
 assert.equal(reviewed.review.outcome,"needs-practice");
 const summary=engine.summarizeCapability([otherPending,reviewed]);
 assert.equal(summary.total,2);
 assert.equal(summary.levels.explain.pending,0);
 assert.equal(summary.levels.recall.pending,1);
 assert.equal(summary.levels.explain.needsPractice,1);
 assert.equal(summary.nextFocus,"explain");
 assert.match(summary.recommendation,/cơ chế/);
 assert.throws(()=>engine.reviewCapabilityAttempt(pending,{decisions:[]},300),/Mỗi tiêu chí/);
});
test("adaptive assessment prioritizes weak answers and schedules review",()=>{
 const engine=context.UniversalBrainAssessment;
 const q={id:"qweak",type:"question",title:"Weak",createdAt:1,content:"CÂU HỎI: A?\nĐÁP ÁN KỲ VỌNG: Đây là câu trả lời tham chiếu đầy đủ."};
 const fresh={id:"qnew",type:"question",title:"Fresh",createdAt:2,content:"CÂU HỎI: B?\nĐÁP ÁN KỲ VỌNG: B"};
 const weak={id:"a1",type:"assessment",questionId:"qweak",coverage:0.1,selfRating:"review",createdAt:5,nextReviewAt:10};
 const selected=engine.nextQuestion([q,fresh,weak],{now:20});
 assert.equal(selected.id,"qweak");
 assert.equal(selected.selectionReason,"user-requested-review");
 const attempt=engine.createAttempt({id:"a2",questionId:"qweak",answer:"cần học lại",expectedAnswer:"đáp án tham chiếu",selfRating:"review",history:[weak]},30);
 assert.ok(attempt.nextReviewAt>30);
 assert.equal(attempt.schedule.rule,"review-soon");
});
test("evidence engine reports provenance without changing verification labels",()=>{
 const e=context.UniversalBrainEvidence,rows=[{id:"x",type:"knowledge",title:"X",confidence:"unverified",evidence:"A"},{id:"y",type:"knowledge",title:"Y",confidence:"verified",evidence:"A"}];
 const audit=e.audit(rows),review=e.review("X",rows,rows);
 assert.equal(audit.withEvidence,2);
 assert.equal(audit.repeatedSources.length,1);
 assert.equal(rows[0].confidence,"unverified");
 assert.match(review.warning,/Có nguồn không đồng nghĩa nguồn đáng tin/);
});
test("unified cognitive cycle combines local stages and bounded next actions",()=>{
 const cycle=context.UniversalBrainCycle,rows=[{id:"k1",type:"knowledge",title:"Bộ nhớ",content:"Lưu trữ ký ức",evidence:"Tài liệu",confidence:"verified",createdAt:1,links:[]}];
 const result=cycle.run("bộ nhớ",rows,{now:100});
 assert.ok(result.cognition.retrieved.length);
 assert.ok(result.evidence&&result.world&&result.graph&&result.plan);
 assert.equal(result.stages.length,10);
 assert.ok(result.nextActions.length);
 assert.match(result.warning,/không có xác minh web/);
});
test("world-model reasoning enforces node and edge budgets on dense graphs",()=>{
 const engine=context.UniversalBrainWorld;
 const rows=Array.from({length:40},(_,i)=>({id:"dense-"+i,type:"knowledge",title:"Dense node "+i,content:"dense graph node "+i,confidence:"unverified",links:Array.from({length:40},(_,j)=>({id:"dense-"+j,relation:j%2?"related":"supports"}))}));
 const result=engine.reason("dense graph",rows,{maxReasoningNodes:8,limit:8});
 assert.ok(result.limits.visitedRelated<=8);
 assert.ok(result.limits.classifiedNodes<=8);
 assert.ok(result.limits.maxIndexedEdges<=64);
 assert.equal(result.verdict,"undetermined");
});
test("experience feedback classifies error causes and creates targeted review guidance",()=>{
 const engine=context.UniversalBrainExperience;
 const a=engine.createFeedback({id:"cause-1",rating:"incorrect",prompt:"Tính toán chi phí",answer:"Kết quả sai",errorCategory:"calculation",correction:"Tính lại theo đơn vị đúng"});
 const b=engine.createFeedback({id:"cause-2",rating:"incorrect",prompt:"Tính toán chi phí",answer:"Vẫn sai",errorCategory:"calculation"});
 const summary=engine.summarize([a,b]);
 assert.equal(summary.lessonProposals.length,1);
 const proposal=engine.createLessonProposal(summary.lessonProposals[0],100);
 assert.equal(proposal.lesson.dominantErrorCategory,"calculation");
 assert.match(proposal.content,/Tính lại độc lập/);
 assert.equal(proposal.confidence,"unverified");
 assert.equal(engine.createFeedback({id:"cause-3",rating:"incorrect",prompt:"p",answer:"a",errorCategory:"unknown"}).episode.errorCategory,"other");
});
test("experience-to-learning loop stores feedback, proposes a lesson, and retrieves it later",()=>{
 const experience=context.UniversalBrainExperience,retrieval=context.UniversalBrainRetrieval,audit=context.UniversalBrainCycleAudit,cycle=context.UniversalBrainCycle;
 const prompt="Kiểm tra logic bằng nguồn đáng tin cậy";
 const rows=[
  {id:"conversation-1",type:"conversation",role:"assistant",content:"Trả lời lần một"},
  {id:"conversation-2",type:"conversation",role:"assistant",content:"Trả lời lần hai"},
  {id:"conversation-3",type:"conversation",role:"assistant",content:"Trả lời lần ba"}
 ];
 const first=experience.createFeedback({id:"experience-1",rating:"incorrect",prompt,answer:"Trả lời lần một",conversationId:"conversation-1"});
 rows.push(first);
 assert.equal(experience.summarize(rows).lessonProposals.length,0,"Một phản hồi chưa đủ để tạo bài học");
 const second=experience.createFeedback({id:"experience-2",rating:"incorrect",prompt,answer:"Trả lời lần hai",conversationId:"conversation-2"});
 const third=experience.createFeedback({id:"experience-3",rating:"helpful",prompt,answer:"Trả lời lần ba",conversationId:"conversation-3"});
 rows.push(second,third);
 const summary=experience.summarize(rows);
 assert.equal(summary.total,3);
 assert.equal(summary.lessonProposals.length,1);
 const lesson=experience.createLessonProposal(summary.lessonProposals[0],100);
 rows.push(lesson);
 assert.equal(lesson.confidence,"unverified");
 assert.equal(lesson.lesson.approved,false);
 assert.equal(lesson.links.length,3);
 const found=retrieval.retrieve(prompt,rows,{limit:10});
 assert.ok(found.some(record=>record.id===lesson.id),"Bài học đề xuất phải có thể được truy xuất trong lần xử lý sau");
 assert.ok(found.every(record=>record.type!=="conversation"),"Hội thoại thô không được đưa vào kho tri thức truy xuất");
 const result=cycle.run(prompt,rows,{now:100,environment:{navigator:{deviceMemory:2,hardwareConcurrency:2,maxTouchPoints:1}}});
 const report=audit.audit(rows,result);
 assert.equal(report.ok,true,JSON.stringify(report.checks));
 assert.equal(rows.find(record=>record.id===lesson.id).lesson.approved,false,"Vòng học không được tự phê duyệt bài học");
 assert.equal(rows.find(record=>record.id===lesson.id).confidence,"unverified","Vòng học không được tự xác minh bài học");
});
test("integrated cognitive cycle passes data-flow audit with all local engines loaded",()=>{
 const audit=context.UniversalBrainCycleAudit,cycle=context.UniversalBrainCycle;
 const rows=[{id:"k1",type:"knowledge",title:"Bộ nhớ thống nhất",content:"Lưu trữ ký ức",evidence:"Tài liệu thiết kế",confidence:"unverified",createdAt:1,links:[]}];
 const result=cycle.run("bộ nhớ thống nhất",rows,{now:100,environment:{navigator:{deviceMemory:2,hardwareConcurrency:2,maxTouchPoints:1}}});
 const report=audit.audit(rows,result);
 assert.equal(report.ok,true,JSON.stringify(report.checks));
 assert.equal(report.passed,report.total);
 assert.equal(rows[0].confidence,"unverified");
 assert.equal(result.plan.requiresApproval,true);
});
test("new cognitive modules are loaded and cached for offline use",()=>{
 const html=read("index.html"),sw=read("sw.js");
 for(const f of ["core/retrieval-engine.js","core/platform-adapter.js","core/metacognition-engine.js","core/evidence-engine.js","core/cognitive-cycle.js","core/cycle-audit.js","core/benchmark-engine.js"])assert.ok(html.includes(f),f+" missing from HTML");
 for(const f of ["./core/retrieval-engine.js","./core/platform-adapter.js","./core/metacognition-engine.js","./core/evidence-engine.js","./core/cognitive-cycle.js","./core/cycle-audit.js","./core/benchmark-engine.js"])assert.ok(sw.includes(f),f+" missing from offline cache");
 assert.match(html,/assessment-engine\.js\?v=20261221assessment2/);
 assert.match(sw,/ub-shell-v[0-9]+/);
 assert.ok(sw.includes("./core/backup-engine.js"));
});
test("browser startup tolerates unavailable Safari Web Storage",()=>{
 const app=read("app.js");
 assert.match(app,/function storageGet\(area,key\)/);
 assert.match(app,/function storageSet\(area,key,value\)/);
 assert.match(app,/function storageRemove\(area,key\)/);
 assert.match(app,/volatileStorage=new Map\(\)/);
 assert.doesNotMatch(app,/localStorage\.(getItem|setItem|removeItem)|sessionStorage\.(getItem|setItem|removeItem)/);
 assert.match(app,/dataset\.ubAppReady="true"/);
});

test("practice UI passes assessment history into adaptive scheduler",()=>{
 const app=read("app.js");
 assert.match(app,/historyRows\.filter\(r=>r\.type==="assessment"\)/);
 assert.match(app,/record\.nextReviewAt/);
 assert.match(app,/UniversalBrainCycle\.run/);
});

test("benchmark suite stays separate from the learning corpus and evaluates transparently",()=>{
 const engine=context.UniversalBrainBenchmark;assert.ok(engine);
 const suite=engine.suite;assert.equal(suite.categories.length,6);
 assert.equal(suite.categories.reduce((n,c)=>n+c.items.length,0),12);
 const allIds=suite.categories.flatMap(c=>c.items.map(x=>x.id));assert.equal(new Set(allIds).size,allIds.length);
 const good=engine.evaluateResponse(suite.categories[0].items[0],"Suy luận hợp lệ: tiền đề đúng, kết luận đúng theo quy tắc suy luận.");
 assert.ok(good.score>0);assert.equal(good.status,"needs-human-review");
 assert.match(good.warning,/không phải chấm đúng ngữ nghĩa/);
 assert.equal(engine.summarize([{category:"logic",score:1}]).meanCoverage,1);
 assert.ok(engine.selfTest().every(x=>x.ok));
});
test("benchmark questions are not imported by knowledge distillation",()=>{
 const pkg=JSON.parse(read("knowledge/seed-foundations-v1.json"));
 const benchmark=context.UniversalBrainBenchmark.suite;
 const ids=new Set(pkg.items.map(x=>x.id));
 for(const category of benchmark.categories)for(const item of category.items)assert.equal(ids.has(item.id),false);
 const source=read("app.js");assert.match(source,/type===\"benchmark_run\"/);
});

test("six completion layers are active in the same browser app",()=>{
 const html=read("index.html"),app=read("app.js"),sw=read("sw.js");
 for(const file of ["core/retrieval-engine.js","core/platform-adapter.js","core/metacognition-engine.js"])assert.ok(html.includes(file)&&sw.includes("./"+file),file+" must load and cache offline");
 assert.match(app,/UniversalBrainExperience\.createLessonProposal/);
 assert.match(app,/UniversalBrainMetacognition/);
 assert.match(app,/UniversalBrainPlatform\.profile/);
 assert.match(app,/UniversalBrainRetrieval\.retrieve/);
 assert.match(app,/UniversalBrainConsolidation\.propose/);
 assert.ok(html.includes('id="experienceProposals"'));
 assert.ok(html.includes('id="deviceProfile"'));
});
test("encrypted backup round-trips and rejects wrong passphrases",async()=>{
 const records=[{id:"private-1",type:"memory",title:"Private",content:"Nội dung riêng tư",confidence:"unverified"}];
 const envelope=await backup.createEncryptedBackup(records,{crypto:webcrypto,database:"universal-brain-v03",schemaVersion:2,passphrase:"correct horse battery"});
 assert.equal(envelope.encrypted,true);assert.equal(envelope.encryption.algorithm,"AES-256-GCM");
 await assert.rejects(()=>backup.decryptBackup(envelope,"wrong password",{crypto:webcrypto}),/mật khẩu sai|thay đổi/i);
 const payload=await backup.decryptBackup(envelope,"correct horse battery",{crypto:webcrypto});
 const checked=await backup.validateBackup(payload,{crypto:webcrypto});
 assert.equal(checked.integrity,"verified");assert.equal(checked.records[0].content,records[0].content);
});
test("BM25 retrieval excludes conversations and preserves provenance labels",()=>{
 const rows=[{id:"a",type:"knowledge",title:"Bộ nhớ",content:"Lưu ký ức",evidence:"Nguồn A",confidence:"unverified"},{id:"b",type:"knowledge",title:"Trí tuệ nhân tạo",content:"Mô hình học máy",confidence:"verified"},{id:"c",type:"conversation",title:"Bộ nhớ",content:"private chat"}];
 const direct=context.UniversalBrainRetrieval.retrieve("bộ nhớ",rows,{limit:5});
 assert.ok(direct.length);assert.ok(direct.every(x=>x.type!=="conversation"&&x.retrievalMethod==="bm25"));
 assert.equal(direct[0].id,"a");assert.equal(direct[0].retrievalMeta.hasEvidence,true);
});
test("world reasoning separates support and contradiction relations",()=>{
 const rows=[{id:"a",type:"knowledge",title:"A",content:"nhiệt độ tốc độ phản ứng",links:[{id:"b",relation:"supports"}]},{id:"b",type:"knowledge",title:"B",content:"nhiệt độ tốc độ phản ứng",links:[{id:"a",relation:"possible_conflict"}]}];
 const result=context.UniversalBrainWorld.reason("nhiệt độ tốc độ phản ứng",rows);
 assert.ok(result.supporting.length>0);assert.ok(result.contradicting.length>0);assert.equal(result.verdict,"undetermined");
});
test("metacognition recommends review strategies without automatic changes",()=>{
 const result=context.UniversalBrainMetacognition.analyze({cognition:{retrieved:[{relevance:.1,confidence:"unverified"}]},evidence:{summary:{withoutEvidence:1,explicitConflictFlags:1}},feedback:{incorrect:4,helpful:1}});
 assert.ok(result.issues.some(x=>x.id==="conflicting-memory"));
 assert.ok(result.strategies.some(x=>x.id==="feedback-review"));
 assert.equal(result.governance.automaticChanges,0);
});
test("platform adapter creates bounded profiles without fingerprinting devices",()=>{
 const low=context.UniversalBrainPlatform.profile({navigator:{deviceMemory:2,hardwareConcurrency:2,maxTouchPoints:5}});
 const high=context.UniversalBrainPlatform.profile({navigator:{deviceMemory:16,hardwareConcurrency:12}});
 assert.equal(low.tier,"conservative");assert.equal(high.tier,"high");
 assert.ok(low.limits.maxCandidatePairs<high.limits.maxCandidatePairs);
 assert.equal(low.deviceIdentity,"not-collected");assert.equal(low.crossDeviceSync,"not-configured");
});
test("consolidation search is bounded and adds due spaced-review proposals",()=>{
 const rows=[{id:"q",type:"question",title:"Q",content:"CÂU HỎI: Q?\\nĐÁP ÁN KỲ VỌNG: A",links:[{id:"k",relation:"tests"}]},{id:"k",type:"knowledge",title:"K",content:"A"},{id:"a",type:"assessment",questionId:"q",nextReviewAt:10,createdAt:1},...Array.from({length:140},(_,i)=>({id:"x"+i,type:"knowledge",title:"Unique "+i,content:"Unrelated term "+i}))];
 const report=context.UniversalBrainConsolidation.propose(rows,20,{maxDocuments:70,maxCandidatePairs:60});
 assert.ok(report.proposals.some(p=>p.proposalKind==="spaced-review-due"));
 assert.equal(report.stats.recordsConsidered,70);assert.equal(report.stats.truncated,true);
});

test("experience lesson quality gate checks provenance, thresholds, recency and human review",()=>{
 const e=context.UniversalBrainExperience;
 const a=e.createFeedback({id:"quality-a",rating:"incorrect",prompt:"Kiểm tra nguồn và lập luận",answer:"A"});
 const b=e.createFeedback({id:"quality-b",rating:"incorrect",prompt:"Kiểm tra nguồn và lập luận",answer:"B"});
 const c=e.createFeedback({id:"quality-c",rating:"helpful",prompt:"Kiểm tra nguồn và lập luận",answer:"C"});
 a.createdAt=900;b.createdAt=950;c.createdAt=980;
 const proposal=e.createLessonProposal({key:"quality",prompt:"Kiểm tra nguồn và lập luận",evidenceIds:[a.id,b.id,c.id],feedbackCount:3,incorrect:2,helpful:1},1000);
 const good=e.evaluateLessonProposal(proposal,[a,b,c],{now:1000,minFeedback:3});
 assert.equal(good.eligibleForHumanReview,true);
 assert.equal(good.counts.incorrect,2);
 const missing=e.evaluateLessonProposal(proposal,[a,b],{now:1000,minFeedback:3});
 assert.equal(missing.eligibleForHumanReview,false);
 assert.ok(missing.issues.some(x=>x.code==="missing-source-records"));
 const stale=e.evaluateLessonProposal(proposal,[Object.assign({},a,{createdAt:1}),Object.assign({},b,{createdAt:1}),Object.assign({},c,{createdAt:1})],{now:200*86400000,minFeedback:3,maxAgeDays:180});
 assert.equal(stale.eligibleForHumanReview,false);
 const approved=e.reviewLessonProposal(proposal,"approve","Đã kiểm tra và chấp nhận hướng dẫn quy trình",1100);
 assert.equal(approved.lesson.approved,true);
 assert.equal(approved.lesson.status,"human-approved-process-guidance");
 assert.equal(approved.confidence,"unverified","Duyệt quy trình không đồng nghĩa xác minh sự thật");
 assert.equal(proposal.lesson.approved,false,"Bản đề xuất gốc phải bất biến");
 assert.throws(()=>e.reviewLessonProposal(proposal,"approve",""),/ghi chú/);
});

test("lesson monitoring requires a meaningful sample and supports safe human reopening",()=>{
 const e=context.UniversalBrainExperience,lesson={id:"lesson-monitor",lesson:{approved:true,status:"human-approved-process-guidance"},confidence:"unverified"};
 const one=e.createFeedback({id:"monitor-1",rating:"incorrect",prompt:"p",answer:"a",contextLessonIds:[lesson.id]});
 assert.equal(e.evaluateLessonMonitoring(lesson,[one]).needsReview,false);
 const rows=[one,e.createFeedback({id:"monitor-2",rating:"incorrect",prompt:"p",answer:"b",contextLessonIds:[lesson.id]}),e.createFeedback({id:"monitor-3",rating:"incorrect",prompt:"p",answer:"c",contextLessonIds:[lesson.id]})];
 const audit=e.evaluateLessonMonitoring(lesson,rows);
 assert.equal(audit.sampleSufficient,true);assert.equal(audit.needsReview,true);
 const reopened=e.reviewLessonProposal(lesson,"reopen-review","Ba phản hồi sau khi xuất hiện trong ngữ cảnh đều chưa đúng",200);
 assert.equal(reopened.lesson.approved,false);assert.equal(reopened.lesson.status,"flagged-for-review");
 assert.equal(reopened.confidence,"unverified");
});
test("feedback links only lessons included in the actual prompt context",()=>{
 const app=read("app.js");
 assert.match(app,/contextLessonIds/);
 assert.match(app,/const contextRecords=integrated\?integrated\.cycle\.cognition\.retrieved/);
 assert.match(app,/contextLessonIds=contextRecords\.filter\(r=>r\.type==="skill"/);
 assert.match(app,/included_in_context/);
 assert.doesNotMatch(app,/relation:"used_lesson"/);
});


test("evidence source diversity counts distinct domains only and never upgrades truth labels",()=>{
 const engine=context.UniversalBrainEvidence;
 const a={id:"source-a",type:"knowledge",title:"Claim",confidence:"unverified",sourceUrl:"https://www.alpha.example/article",links:[{id:"source-b",relation:"supports"},{id:"source-c",relation:"supports"}]};
 const b={id:"source-b",type:"knowledge",title:"Claim copy",confidence:"unverified",sourceUrl:"https://www.alpha.example/another"};
 const c={id:"source-c",type:"knowledge",title:"Claim mirror",confidence:"unverified",sourceUrl:"https://beta.example/report"};
 const same=engine.assessSources(a,[a,b]);
 assert.equal(same.independentSourceCandidates,1,"same domain must not count twice");
 assert.equal(same.status,"insufficient-independent-source-metadata");
 const diverse=engine.assessSources(a,[a,b,c]);
 assert.equal(diverse.independentSourceCandidates,2);
 assert.equal(diverse.status,"multiple-domain-corroboration-candidate");
 assert.equal(diverse.confidenceUnchanged,true);
 assert.equal(a.confidence,"unverified");
 assert.match(diverse.warning,/không chứng minh độc lập/);
});

test("evidence engine flags possible lexical contradictions without deciding truth",()=>{
 const e=context.UniversalBrainEvidence;
 const rows=[
  {id:"claim-yes",type:"knowledge",title:"Nước sôi ở 100 độ C",content:"Nước sôi ở 100 độ C trong điều kiện áp suất chuẩn",confidence:"unverified"},
  {id:"claim-no",type:"knowledge",title:"Nước không sôi ở 100 độ C",content:"Nước không sôi ở 100 độ C trong điều kiện áp suất chuẩn",confidence:"unverified"}
 ];
 const result=e.detectPotentialContradictions(rows);
 assert.equal(result.candidates.length,1);
 assert.equal(result.candidates[0].status,"possible-contradiction-needs-human-review");
 assert.equal(result.candidates[0].verdict,"undetermined");
 assert.equal(rows[0].confidence,"unverified");
 assert.equal(rows[1].confidence,"unverified");
 assert.match(result.warning,/không phải bộ hiểu ngữ nghĩa/);
});

test("lesson impact compares pre-context baseline with post-context feedback without causal claims",()=>{
 const e=context.UniversalBrainExperience;
 const before=[
  e.createFeedback({id:"impact-b1",rating:"incorrect",prompt:"p",answer:"a"}),
  e.createFeedback({id:"impact-b2",rating:"incorrect",prompt:"p",answer:"b"}),
  e.createFeedback({id:"impact-b3",rating:"helpful",prompt:"p",answer:"c"})
 ];
 const lesson={id:"impact-lesson",evidenceIds:before.map(x=>x.id),lesson:{review:{reviewedAt:100}}};
 const after=[
  e.createFeedback({id:"impact-a1",rating:"helpful",prompt:"p",answer:"d",contextLessonIds:[lesson.id]}),
  e.createFeedback({id:"impact-a2",rating:"helpful",prompt:"p",answer:"e",contextLessonIds:[lesson.id]}),
  e.createFeedback({id:"impact-a3",rating:"helpful",prompt:"p",answer:"f",contextLessonIds:[lesson.id]})
 ];
 after.forEach((x,i)=>x.createdAt=110+i);
 const result=e.evaluateLessonImpact(lesson,[...before,...after],{minSample:3});
 assert.equal(result.sampleSufficient,true);
 assert.equal(result.baseline.incorrectRate,0.667);
 assert.equal(result.afterContext.helpfulRate,1);
 assert.equal(result.signal,"positive-association");
 assert.equal(result.causalConclusion,"not-established");
 assert.match(result.warning,/không chứng minh bài học gây ra thay đổi/i);
});

test("stored source excerpts are compared with claims without asserting truth",()=>{
 const e=context.UniversalBrainEvidence;
 const rows=[
  {id:"stored-claim",type:"knowledge",title:"Nước sôi ở 100 độ C trong điều kiện áp suất chuẩn",content:"Nước sôi ở 100 độ C trong điều kiện áp suất chuẩn",sourceExcerpt:"Nước không sôi ở 100 độ C trong điều kiện áp suất chuẩn",sourceUrl:"https://source.example/page",confidence:"unverified"},
  {id:"no-excerpt",type:"knowledge",title:"Một tuyên bố khác",content:"Nội dung khác",confidence:"unverified"}
 ];
 const result=e.compareStoredEvidence(rows);
 assert.equal(result.checked.length,1);
 assert.equal(result.checked[0].status,"possible-source-claim-mismatch");
 assert.equal(result.checked[0].verdict,"undetermined");
 assert.equal(result.missingExcerptRecordIds.join(","),"no-excerpt");
 assert.equal(rows[0].confidence,"unverified");
 assert.match(result.warning,/không tải hoặc xác minh trang nguồn trực tiếp/);
});

test("evidence review distinguishes explicit context differences from unresolved contradictions",()=>{
 const e=context.UniversalBrainEvidence;
 const a={id:"scope-a",type:"knowledge",title:"Nước sôi ở 100 độ C",content:"Nước sôi ở 100 độ C trong điều kiện áp suất chuẩn",scope:"áp suất chuẩn",confidence:"unverified"};
 const b={id:"scope-b",type:"knowledge",title:"Nước không sôi ở 100 độ C",content:"Nước không sôi ở 100 độ C trong điều kiện áp suất chuẩn",scope:"áp suất thấp trên núi",confidence:"unverified"};
 const result=e.detectPotentialContradictions([a,b]);
 assert.equal(result.candidates.length,1);
 assert.equal(result.candidates[0].status,"contextual-difference-needs-review");
 assert.equal(result.candidates[0].context.differences[0].dimension,"scope");
 assert.equal(result.candidates[0].verdict,"undetermined");
 assert.equal(a.confidence,"unverified");
 assert.equal(b.confidence,"unverified");
});
test("freshness review uses only explicit validity and declared age policies",()=>{
 const e=context.UniversalBrainEvidence,now=2000000000000;
 const rows=[
  {id:"expired",type:"knowledge",validUntil:now-1000,confidence:"unverified"},
  {id:"review-due",type:"knowledge",reviewAfter:now-1000,confidence:"unverified"},
  {id:"declared-age",type:"knowledge",updatedAt:now-10000,freshnessPolicy:{maxAgeMs:5000},confidence:"unverified"},
  {id:"no-policy",type:"knowledge",updatedAt:now-999999999,confidence:"unverified"}
 ];
 const result=e.assessFreshness(rows,{now});
 assert.equal(result.flagged,3);
 assert.deepEqual(Array.from(result.items.map(x=>x.recordId)),["expired","review-due","declared-age"]);
 assert.equal(result.items.every(x=>x.truthStatusUnchanged),true);
 assert.equal(rows.every(x=>x.confidence==="unverified"),true);
 assert.match(result.warning,/không đồng nghĩa sai/);
});
test("quality gate does not treat an explicitly scoped difference as an unresolved contradiction",()=>{
 const gate=context.UniversalBrainQualityGate;
 const a={id:"scoped-a",type:"knowledge",title:"Nước sôi ở 100 độ C",content:"Nước sôi ở 100 độ C",scope:"áp suất chuẩn",evidence:"Recorded source evidence",sourceUrl:"https://example.org/a",sourceExcerpt:"Nước sôi ở 100 độ C",provenance:{status:"reference-linked-not-content-verified",basis:"reference",reviewStatus:"unverified"},confidence:"unverified",verificationState:"unverified",qualityStatus:"draft"};
 const b={id:"scoped-b",type:"knowledge",title:"Nước không sôi ở 100 độ C",content:"Nước không sôi ở 100 độ C",scope:"áp suất thấp",confidence:"unverified"};
 const reviewed=gate.recordReview(a,"verify","Reviewer A","Verified only for standard atmospheric pressure.",100);
 const result=gate.assess(reviewed,[reviewed,b]);
 assert.equal(result.contextualDifferenceCount,1);
 assert.equal(result.unresolvedContradictionCount,0);
 assert.equal(result.conflict,false);
 assert.equal(result.trainingEligible,true);
});
test("quality gate still blocks an unresolved polarity conflict",()=>{
 const gate=context.UniversalBrainQualityGate;
 const a={id:"unresolved-a",type:"knowledge",title:"Nước sôi ở 100 độ C",content:"Nước sôi ở 100 độ C trong điều kiện xác định",evidence:"Recorded source evidence",sourceUrl:"https://example.org/a",sourceExcerpt:"Nước sôi ở 100 độ C trong điều kiện xác định",provenance:{status:"reference-linked-not-content-verified",basis:"reference",reviewStatus:"unverified"},confidence:"unverified",verificationState:"unverified",qualityStatus:"draft"};
 const b={id:"unresolved-b",type:"knowledge",title:"Nước không sôi ở 100 độ C",content:"Nước không sôi ở 100 độ C trong điều kiện xác định",confidence:"unverified"};
 const reviewed=gate.recordReview(a,"verify","Reviewer A","Reviewed cited source and exact scope.",100);
 const result=gate.assess(reviewed,[reviewed,b]);
 assert.equal(result.unresolvedContradictionCount,1);
 assert.equal(result.conflict,true);
 assert.equal(result.trainingEligible,false);
});
test("stored excerpt mismatch is marked contextual when source context differs",()=>{
 const e=context.UniversalBrainEvidence;
 const row={id:"context-source",type:"knowledge",title:"Nước sôi ở 100 độ C",content:"Nước sôi ở 100 độ C",sourceExcerpt:"Nước không sôi ở 100 độ C",sourceContext:{scope:"áp suất thấp"},scope:"áp suất chuẩn",confidence:"unverified"};
 const result=e.compareStoredEvidence([row]);
 assert.equal(result.checked[0].status,"source-mismatch-may-be-contextual");
 assert.equal(result.checked[0].verdict,"undetermined");
 assert.equal(row.confidence,"unverified");
});
test("knowledge graph applies bounded work budgets and evidence audit indexes support links",()=>{
 const graph=context.UniversalBrainGraph,evidence=context.UniversalBrainEvidence;
 const rows=Array.from({length:60},(_,i)=>({id:"bounded-"+i,type:"knowledge",title:"Concept "+i,content:"Shared concept content "+i,domain:i%2?"A":"B",sourceUrl:"https://domain"+(i%3)+".example/page",createdAt:i,links:[]}));
 const limited=graph.build(rows,{maxKnowledgeNodes:20,maxCandidatePairs:25});
 assert.equal(limited.summary.knowledge,20);
 assert.equal(limited.summary.totalKnowledge,60);
 assert.equal(limited.limits.candidatePairsChecked,25);
 assert.equal(limited.truncated,true);
 const a={id:"src-a",type:"knowledge",title:"Claim",content:"A claim",sourceUrl:"https://alpha.example",confidence:"unverified",links:[{id:"src-b",relation:"supports"}]};
 const b={id:"src-b",type:"knowledge",title:"Support",content:"Supporting claim",sourceUrl:"https://beta.example",confidence:"unverified"};
 const audited=evidence.audit([a,b]);
 assert.equal(audited.sourceAssessments[0].independentSourceCandidates,2);
 assert.equal(a.confidence,"unverified");
 assert.equal(b.confidence,"unverified");
});

test("knowledge graph retains explicit related-concept links without treating them as prerequisites",()=>{
 const graph=context.UniversalBrainGraph;
 const rows=[
  {id:"related-a",type:"knowledge",title:"Khái niệm A",domain:"A",relatedConcepts:["Khái niệm B"],confidence:"unverified"},
  {id:"related-b",type:"knowledge",title:"Khái niệm B",domain:"B",confidence:"unverified"}
 ];
 const result=graph.build(rows);
 assert.ok(result.edges.some(edge=>edge.from==="related-a"&&edge.to==="related-b"&&edge.relation==="related"));
 assert.ok(!result.edges.some(edge=>edge.from==="related-b"&&edge.to==="related-a"&&edge.relation==="prerequisite"));
});

test("seed curriculum related concepts become explicit graph edges",()=>{
 const pkg=JSON.parse(read("knowledge/seed-foundations-v1.json"));
 const records=context.UniversalBrainDistillation.distill(pkg,[],123).records;
 const graph=context.UniversalBrainGraph.build(records,{maxKnowledgeNodes:1000,maxCandidatePairs:9000});
 const declared=pkg.items.filter(item=>Array.isArray(item.relatedConcepts)&&item.relatedConcepts.length);
 const relatedEdges=graph.edges.filter(edge=>edge.relation==="related");
 assert.ok(declared.length>=400,"curriculum should contain broad explicit concept links");
 assert.ok(relatedEdges.length>0,"declared concept links should resolve into graph edges");
 assert.ok(relatedEdges.every(edge=>graph.nodes.some(node=>node.id===edge.from)&&graph.nodes.some(node=>node.id===edge.to)));
 assert.ok(!relatedEdges.some(edge=>edge.relation==="prerequisite"),"related links must not be reclassified as prerequisites");
});
test("new sync, backend health, benchmark human-review UI is wired",()=>{
 const html=read("index.html"),app=read("app.js"),benchmark=read("core/benchmark-engine.js");
 for(const id of ["syncPassphrase","syncNowBtn","syncStatus","checkAiBackend"])assert.ok(html.includes('id="'+id+'"'),id+" missing");
 assert.match(app,/createEncryptedBackup\(merged\.records/);
 assert.match(app,/UniversalBrainSync\/v1/);
 assert.match(app,/checkBackendHealth/);
 assert.match(app,/humanReview=\{rating:choice\.rating/);
 assert.match(benchmark,/referenceAnswer/);
 assert.match(benchmark,/reviewRubric/);
 assert.match(app,/gate\.recordReview\(record,decision/);
 assert.doesNotMatch(app,/sourceRefs\.map\(source=>\(\{\.\.\.source,reviewStatus:"content-verified"/);
});


test("knowledge distillation preserves quality review flags and unverified status",()=>{
 const engine=context.UniversalBrainDistillation;
 const pkg={packageId:"quality-test",items:[{id:"micro-quality",domain:"logic",topic:"logic",title:"Micro quality",concept:"Generic concept",explanation:"Generic explanation",scope:"Scope",limitations:"Limits",qualityStatus:"needs-substantive-review",qualityIssues:["Needs a concrete definition"],questions:[]}]};
 const result=engine.distill(pkg,[],123);
 const record=result.added.find(x=>x.type==="knowledge");
 assert.equal(record.qualityStatus,"needs-substantive-review");
 assert.deepEqual(record.qualityIssues,["Needs a concrete definition"]);
 assert.equal(record.confidence,"unverified");
 assert.equal(record.verificationState,"unverified");
 assert.equal(record.provenance.qualityStatus,"needs-substantive-review");
});


test("distillation retains substantive knowledge sections for counterexamples misconceptions and applications",()=>{
 const engine=context.UniversalBrainDistillation;
 const item={id:"deep-unit",domain:"reasoning",topic:"reasoning",title:"Deep unit",concept:"A precise definition.",explanation:"A mechanism-specific explanation.",examples:["A concrete example."],counterexamples:["A boundary case."],misconceptions:["A common misconception."],applications:["A practical use."],prerequisites:["Prerequisite concept"],scope:"Scope",limitations:"Limit",questions:[]};
 const result=engine.distill({packageId:"deep-test",items:[item]},[],123);
 const record=result.added.find(x=>x.type==="knowledge");
 assert.match(record.content,/PHẢN VÍ DỤ \/ TRƯỜNG HỢP BIÊN/);
 assert.match(record.content,/NGỘ NHẬN CẦN TRÁNH/);
 assert.match(record.content,/ỨNG DỤNG/);
 assert.match(record.content,/A boundary case/);
 assert.match(record.content,/A common misconception/);
 assert.match(record.content,/A practical use/);
 assert.equal(record.confidence,"unverified");
});


test("duplicate consolidation flags numeric and polarity conflicts without merging sources",()=>{
 const engine=context.UniversalBrainConsolidation;
 const rows=[
  {id:"claim-a",type:"knowledge",title:"Ngưỡng nhiệt độ",content:"Ngưỡng nhiệt độ là 100 độ, không vượt quá giới hạn.",domain:"physics",confidence:"unverified",evidence:"source A"},
  {id:"claim-b",type:"knowledge",title:"Ngưỡng nhiệt độ",content:"Ngưỡng nhiệt độ là 120 độ, vượt quá giới hạn.",domain:"physics",confidence:"unverified",evidence:"source B"}
 ];
 const proposal={id:"possible",proposalKind:"possible-duplicate",sourceIds:["claim-a","claim-b"],similarity:0.8};
 const audit=engine.assessMerge(proposal,rows);
 assert.ok(audit.conflictSignals.some(x=>/giá trị số/.test(x)));
 assert.ok(audit.conflictSignals.some(x=>/phủ định/.test(x)));
 assert.equal(audit.automaticMerge,false);
 const draft=engine.draftLesson(proposal,rows);
 assert.equal(draft.confidence,"unverified");
 assert.equal(draft.verificationState,"unverified");
 assert.deepEqual(draft.links.map(x=>x.id).sort(),["claim-a","claim-b"]);
 assert.ok(rows.every(x=>x.type==="knowledge"));
});


test("knowledge graph audits prerequisite cycles and ambiguous concept names without rewriting records",()=>{
 const graph=context.UniversalBrainGraph;
 const rows=[
  {id:"cycle-a",type:"knowledge",title:"Nút A",prerequisites:["Nút B"],confidence:"unverified"},
  {id:"cycle-b",type:"knowledge",title:"Nút B",prerequisites:["Nút A"],confidence:"unverified"},
  {id:"same-a",type:"knowledge",title:"Khái niệm trùng",confidence:"unverified"},
  {id:"same-b",type:"knowledge",title:"Khái niệm trùng",confidence:"unverified"}
 ];
 const report=graph.build(rows);
 assert.ok(report.audits.some(item=>item.kind==="prerequisite-cycle"));
 assert.ok(report.audits.some(item=>item.kind==="ambiguous-concept-name"));
 assert.equal(report.edges.filter(edge=>edge.relation==="prerequisite").length,2);
 assert.ok(rows.every(row=>row.confidence==="unverified"));
});


test("knowledge quality gate blocks unverified records and requires explicit human verification",()=>{
 const gate=context.UniversalBrainQualityGate;
 const source={id:"quality-gate-a",type:"knowledge",title:"Scoped claim",content:"A claim with stated scope",evidence:"Recorded source evidence",sourceUrl:"https://example.org/claim",sourceExcerpt:"Recorded source evidence",provenance:{status:"reference-linked-not-content-verified",basis:"reference",reviewStatus:"unverified"},confidence:"unverified",verificationState:"unverified",qualityStatus:"draft",links:[]};
 const initial=gate.assess(source,[source]);
 assert.equal(initial.proposedStatus,"candidate");assert.equal(initial.trainingEligible,false);
 const missing=gate.assess({id:"missing",type:"knowledge",content:"Claim"},[]);
 assert.ok(missing.issues.some(x=>x.code==="missing-provenance"));
 assert.ok(missing.issues.some(x=>x.code==="missing-valid-https-source"));
 const human=gate.recordReview(source,"approve","Reviewer A","Checked scope and source evidence.",10);
 assert.equal(gate.assess(human,[human]).trainingEligible,false);
 const verified=gate.recordReview(source,"verify","Reviewer A","Compared the exact claim with the cited source and documented scope.",11);
 const final=gate.assess(verified,[verified]);assert.equal(final.verified,true);assert.equal(final.trainingEligible,true);
 assert.equal(source.qualityStatus,"draft");assert.equal(source.confidence,"unverified");assert.equal(source.qualityReview,undefined);
 const conflict=gate.assess({...source,links:[{id:"other",relation:"contradicts"}]},[source]);
 assert.equal(conflict.proposedStatus,"needs-review");assert.equal(conflict.trainingEligible,false);
 assert.equal(verified.qualityAudit.length,1);
});


test("quality review UI exposes reasons and routes every decision through the quality gate",()=>{
 const app=read("app.js");
 assert.match(app,/reviewKnowledgeRecord\(record,decision,rows\)/);
 assert.match(app,/assessment\.issues\.map/);
 assert.match(app,/assessment\.trainingEligible/);
 assert.match(app,/\["approve","Đã rà soát"\]/);
 assert.match(app,/\["verify","Xác minh nội dung"\]/);
 assert.match(app,/\["needs-evidence","Cần thêm bằng chứng"\]/);
 assert.match(app,/\["reject","Từ chối"\]/);
 assert.match(app,/gate\.recordReview\(record,decision/);
 assert.doesNotMatch(app,/verifyKnowledgeSources\(r\)/);
 const html=read("index.html");assert.match(html,/app\.js\?v=20261221[a-zA-Z0-9]+/);
 const styles=read("styles.css");assert.match(styles,/\.quality-review/);
});


test("quality gate is enforced on memory writes and seed records cannot bypass it",()=>{
 const gate=context.UniversalBrainQualityGate;
 const imported=context.UniversalBrainDistillation.distill({packageId:"admission",items:[{id:"seed-no-source",domain:"core",topic:"test",title:"Seed without external source",concept:"Concept",explanation:"Explanation",scope:"Scope",limitations:"Limits",sources:["AI synthesis"]}]},[],100).records.find(r=>r.type==="knowledge");
 const admittedImport=gate.admit(imported,[imported]);assert.equal(admittedImport.assessment.trainingEligible,false);assert.equal(admittedImport.record.qualityStatus,"needs-review");
 const claimed={...imported,id:"claimed-verified",confidence:"verified",verificationState:"verified"};const blocked=gate.admit(claimed,[claimed]);assert.equal(blocked.record.confidence,"unverified");assert.equal(blocked.record.verificationState,"unverified");
 const reviewable={...imported,evidence:"Specific evidence recorded",sourceUrl:"https://example.org/source",provenance:{status:"reference-linked-not-content-verified",basis:"reference",reviewStatus:"unverified"}};
 const reviewed=gate.recordReview(reviewable,"verify","Reviewer","Compared claim and source, documented scope.",200);const admittedReview=gate.admit(reviewed,[reviewed]);assert.equal(admittedReview.assessment.trainingEligible,true);
 const app=read("app.js");assert.match(app,/admitKnowledge\(record,rows\)/);assert.match(app,/source-candidate/);
});


test("all knowledge persistence paths pass through quality admission",()=>{
 const app=read("app.js");
 assert.match(app,/async function put\(record\)[\s\S]*?admitKnowledge\(record,rows\)/);
 assert.match(app,/async function upsertMany\(records\)[\s\S]*?admitKnowledge\(record,context\)/);
 assert.match(app,/const candidate=\{\.\.\.fresh,id:fresh\.id\+"-source-candidate"/);
});


test("retrieval and reflection distinguish stored confidence from verified knowledge",()=>{
 const core=context.UniversalBrainCore;
 const record={id:"untrusted-verified-label",type:"knowledge",title:"Verified label only",content:"This is a stored claim.",evidence:"Some note",confidence:"verified",verificationState:"verified",provenance:{status:"reference-linked",basis:"claimed"},sourceUrl:"https://example.org",qualityStatus:"verified"};
 const result=core.process("stored claim", [record]);
 assert.equal(result.retrieved[0].epistemicStatus,"unverified");assert.equal(result.retrieved[0].usableAsEvidence,false);
 assert.equal(result.reflection.verifiedCoverage,0);assert.ok(result.reflection.gaps.some(x=>x.includes("cổng kiểm định")));
 assert.equal(result.epistemicSummary.unverifiedKnowledge,1);
});


test("evidence pair comparison preserves uncertainty and detects contextual differences",()=>{
 const e=context.UniversalBrainEvidence;
 const a={id:"pair-a",type:"knowledge",title:"Alpha beta gamma",sourceUrl:"https://one.example/a",scope:"in vitro",confidence:"unverified"};
 const b={id:"pair-b",type:"knowledge",title:"Alpha beta gamma",sourceUrl:"https://two.example/b",scope:"in vivo",confidence:"unverified"};
 const result=e.compareEvidencePair(a,b);
 assert.equal(result.disposition,"contextual-difference-candidate");
 assert.deepEqual(Array.from(result.contextDimensionsDiffer),["scope"]);
 assert.equal(result.sourceIndependence,"not-established");
 assert.equal(result.verdict,"undetermined");
 assert.equal(a.confidence,"unverified");
 assert.equal(b.confidence,"unverified");
});
test("same-domain sources are not counted as independent corroboration",()=>{
 const e=context.UniversalBrainEvidence;
 const rows=[{id:"same-a",type:"knowledge",sourceUrl:"https://publisher.example/a",links:[{id:"same-b",relation:"supports"}]},{id:"same-b",type:"knowledge",sourceUrl:"https://publisher.example/b"}];
 const result=e.assessSources(rows[0],rows);
 assert.equal(result.independentSourceCandidates,1);
 assert.equal(result.status,"insufficient-independent-source-metadata");
});
test("freshness policy flags explicit expiry but never changes truth labels",()=>{
 const e=context.UniversalBrainEvidence,now=2000000000000;
 const rows=[{id:"expired",type:"knowledge",validUntil:now-1000,confidence:"verified"},{id:"no-policy",type:"knowledge",updatedAt:1,confidence:"unverified"}];
 const result=e.assessFreshness(rows,{now});
 assert.equal(result.flagged,1);
 assert.equal(result.items[0].recordId,"expired");
 assert.equal(rows[0].confidence,"verified");
 assert.equal(rows[1].confidence,"unverified");
});


test("memory consolidation parses ISO review and expiry timestamps",()=>{
 const engine=context.UniversalBrainConsolidation;
 const now=Date.parse("2026-12-21T12:00:00.000Z");
 const rows=[
  {id:"iso-expired",type:"knowledge",title:"Expired",content:"Content",validUntil:"2026-12-20T12:00:00.000Z"},
  {id:"iso-review",type:"knowledge",title:"Review",content:"Content",reviewAfter:"2026-12-20T12:00:00.000Z"}
 ];
 const result=engine.propose(rows,now);
 assert.ok(result.proposals.some(p=>p.proposalKind==="validity-expired"&&p.sourceIds[0]==="iso-expired"));
 assert.ok(result.proposals.some(p=>p.proposalKind==="review-due"&&p.sourceIds[0]==="iso-review"));
});


test("claim-level evidence audit reports missing and broken references without verifying claims",()=>{
 const e=context.UniversalBrainEvidence;
 const record={id:"claim-record",type:"knowledge",confidence:"unverified",sourceRefs:[{id:"src-1",url:"https://example.org/a",title:"A"}],claims:[
  {id:"claim-a",text:"Claim A",evidenceRefs:["src-1"]},
  {id:"claim-b",text:"Claim B"},
  {id:"claim-c",text:"Claim C",evidenceRefs:["missing-source"]}
 ]};
 const report=e.auditClaimEvidence(record);
 assert.equal(report.linked,1);
 assert.equal(report.unlinked,1);
 assert.equal(report.brokenReferences,1);
 assert.equal(report.claims[0].verification,"not-assessed");
 assert.equal(record.confidence,"unverified");
});
test("source lineage normalizes tracking parameters but does not infer copying",()=>{
 const e=context.UniversalBrainEvidence;
 const rows=[
  {id:"lineage-a",type:"knowledge",sourceUrl:"https://example.org/article?utm_source=news"},
  {id:"lineage-b",type:"knowledge",sourceRefs:[{id:"s2",url:"https://example.org/article#section",title:"Article"}]}
 ];
 const report=e.auditSourceLineage(rows);
 assert.equal(report.sharedCanonicalUrls.length,1);
 assert.equal(report.sharedCanonicalUrls[0].status,"shared-canonical-url");
 assert.match(report.warning,/không tự kết luận sao chép/);
 assert.equal(report.declaredDerivations.length,0);
});
test("cognitive cycle surfaces claim evidence and source lineage audits",()=>{
 const cycle=context.UniversalBrainCycle;
 const rows=[{id:"cycle-claim",type:"knowledge",title:"Claim alpha beta",content:"A claim",claims:[{id:"c1",text:"A claim"}],sourceRefs:[],confidence:"unverified",evidence:"notes"}];
 const result=cycle.run("Claim alpha beta",rows,{now:100});
 assert.ok(result.claimEvidence);
 assert.equal(result.claimEvidence.unlinkedClaims,1);
 assert.ok(result.sourceLineage);
 assert.ok(result.nextActions.some(x=>x.includes("thiếu liên kết bằng chứng")));
});

test("claim evidence review labels validate human metadata without semantic verification",()=>{
 const e=context.UniversalBrainEvidence;
 const record={id:"review-label-record",type:"knowledge",confidence:"unverified",sourceRefs:[{id:"src-a",url:"https://example.org/a"},{id:"src-b",url:"https://example.org/b"}],claims:[
  {id:"claim-direct",text:"A claim",evidenceRefs:["src-a"],evidenceReviews:[{sourceRefId:"src-a",relation:"direct-support",reviewer:"Reviewer A",note:"Compared exact wording and scope.",reviewedAt:"2026-12-21T10:00:00Z"}]},
  {id:"claim-topic",text:"Another claim",evidenceReviews:[{sourceRefId:"src-b",relation:"topical-mention"}]},
  {id:"claim-derived",text:"Derived claim",evidenceReviews:[{sourceRefId:"missing",relation:"derived-citation",reviewer:"Reviewer B",note:"Citation chain requires review.",reviewedAt:123}]}
 ]};
 const report=e.auditClaimEvidenceReviews(record);
 assert.equal(report.totalReviews,3);
 assert.equal(report.completeReviews,1);
 assert.equal(report.incompleteReviews,2);
 assert.equal(report.relationCounts["direct-support"],1);
 assert.ok(report.claims[1].reviews[0].issues.includes("missing-reviewer"));
 assert.ok(report.claims[2].reviews[0].issues.includes("unknown-source-ref-id"));
 assert.equal(record.confidence,"unverified");
 assert.match(report.warning,/không tự phân loại ngữ nghĩa/);
});
test("evidence audit and cognitive cycle expose human claim-review coverage",()=>{
 const e=context.UniversalBrainEvidence,cycle=context.UniversalBrainCycle;
 const row={id:"review-cycle",type:"knowledge",title:"Claim alpha beta",content:"Claim alpha beta",sourceRefs:[{id:"s1",url:"https://example.org"}],claims:[{id:"c1",text:"Claim alpha beta",evidenceReviews:[{sourceRefId:"s1",relation:"insufficient",reviewer:"R",note:"Not enough evidence.",reviewedAt:100}]}],confidence:"unverified"};
 const audit=e.audit([row]);
 assert.equal(audit.claimEvidenceReviews.completeReviews,1);
 const result=cycle.run("Claim alpha beta",[row],{now:100});
 assert.equal(result.claimEvidenceReviews.completeReviews,1);
 assert.equal(row.confidence,"unverified");
});

test("source lineage traces transitive roots and flags missing parents and cycles",()=>{
 const e=context.UniversalBrainEvidence;
 const rows=[
  {id:"root-a",type:"knowledge",sourceUrl:"https://origin.example/source"},
  {id:"derived-b",type:"knowledge",derivedFrom:["root-a"]},
  {id:"derived-c",type:"knowledge",sourceLineage:[{recordId:"derived-b"}]},
  {id:"derived-d",type:"knowledge",derivedFrom:["root-a"]},
  {id:"orphan",type:"knowledge",derivedFrom:["not-present"]},
  {id:"cycle-x",type:"knowledge",derivedFrom:["cycle-y"]},
  {id:"cycle-y",type:"knowledge",derivedFrom:["cycle-x"]}
 ];
 const report=e.auditSourceLineage(rows);
 const c=report.ancestry.find(x=>x.recordId==="derived-c");
 assert.deepEqual(Array.from(c.rootRecordIds),["root-a"]);
 assert.equal(c.status,"derived-from-declared-root");
 assert.ok(report.sharedRoots.some(x=>x.rootRecordId==="root-a"&&x.count>=3));
 assert.equal(report.missingParents.length,1);
 assert.equal(report.cycles.length,1);
 assert.ok(report.ancestry.find(x=>x.recordId==="cycle-x").hasLineageCycle);
 assert.equal(rows[0].confidence,undefined);
});
test("evidence audit reports shared declared ancestry without claiming independent corroboration",()=>{
 const e=context.UniversalBrainEvidence;
 const report=e.audit([
  {id:"primary",type:"knowledge"},
  {id:"copy-a",type:"knowledge",derivedFrom:["primary"]},
  {id:"copy-b",type:"knowledge",derivedFrom:["primary"]}
 ]);
 assert.equal(report.sourceLineage.sharedRoots.length,1);
 assert.match(report.sourceLineage.warning,/không chứng minh/);
});

test("source quality profile separates documented metadata from credibility and claim truth",()=>{
 const e=context.UniversalBrainEvidence;
 const source={id:"quality-src",url:"https://journal.example/paper",qualityAssessment:{
  documentType:"peer-reviewed research article",
  authorIdentity:"Named authors listed",
  authorExpertise:"Affiliations recorded",
  methodology:"Methods section available",
  publicationDate:"2025-05-01",
  reproducibility:"Dataset and protocol linked",
  conflictsOfInterest:"No conflict statement located",
  editorialProcess:"Journal peer review",
  reviewer:"Reviewer Q",reviewedAt:"2026-12-21T11:00:00Z",reviewNote:"Metadata checked against article page.",
  conflictsOfInterestStatus:"concern"
 }};
 const report=e.assessSourceQuality(source);
 assert.equal(report.documented,7);
 assert.equal(report.concerns,1);
 assert.equal(report.unknown,0);
 assert.equal(report.profileStatus,"contains-documented-concerns");
 assert.equal(report.review.complete,true);
 assert.equal(report.credibilityVerdict,"not-assessed");
 assert.equal(report.claimTruthVerdict,"not-assessed");
});
test("source quality audit keeps missing metadata distinct from source weakness",()=>{
 const e=context.UniversalBrainEvidence;
 const rows=[{id:"r1",type:"knowledge",sourceRefs:[{id:"known",url:"https://a.example",qualityAssessment:{documentType:"report"}},{id:"unknown",url:"https://b.example"}]}];
 const report=e.audit(rows).sourceQuality;
 assert.equal(report.total,2);
 assert.equal(report.incomplete,2);
 assert.equal(report.withConcerns,0);
 assert.equal(report.items[1].unknown,8);
 assert.match(report.warning,/Thiếu thông tin không đồng nghĩa nguồn kém/);
});
test("cognitive cycle exposes source quality metadata coverage without changing confidence",()=>{
 const e=context.UniversalBrainEvidence,cycle=context.UniversalBrainCycle;
 const row={id:"quality-cycle",type:"knowledge",title:"Source quality test",content:"A claim",confidence:"unverified",sourceRefs:[{id:"s1",url:"https://source.example",qualityAssessment:{documentType:"technical report"}}]};
 const result=cycle.run("Source quality test",[row],{now:100});
 assert.ok(result.sourceQuality);
 assert.equal(result.sourceQuality.total,1);
 assert.equal(row.confidence,"unverified");
});


test("claim evidence consensus separates human support and contradiction labels without inferring independence",()=>{
 const e=context.UniversalBrainEvidence;
 const rows=[
  {id:"origin",type:"knowledge"},
  {id:"claim-holder",type:"knowledge",confidence:"unverified",sourceRefs:[
   {id:"src-a",url:"https://one.example/a"},
   {id:"src-b",url:"https://two.example/b",derivedFrom:["origin"]},
   {id:"src-c",url:"https://three.example/c",derivedFrom:["origin"]},
   {id:"src-d",url:"https://four.example/d"}
  ],claims:[{id:"claim-1",text:"A carefully scoped claim",evidenceReviews:[
   {sourceRefId:"src-a",relation:"direct-support",reviewer:"Reviewer A",note:"Compared source and scope.",reviewedAt:10},
   {sourceRefId:"src-b",relation:"direct-support",reviewer:"Reviewer B",note:"Reviewed cited source.",reviewedAt:11},
   {sourceRefId:"src-c",relation:"derived-citation",reviewer:"Reviewer C",note:"Citation derives from origin.",reviewedAt:12},
   {sourceRefId:"src-d",relation:"contradicts",reviewer:"Reviewer D",note:"Source states a conflicting result.",reviewedAt:13}
  ]}]}
 ];
 const report=e.auditClaimEvidenceConsensus(rows),profile=report.profiles[0];
 assert.equal(profile.directSupportSourceRefs,2);
 assert.equal(profile.derivedCitationSourceRefs,1);
 assert.equal(profile.contradictingSourceRefs,1);
 assert.equal(profile.status,"mixed-human-review-signals");
 assert.equal(profile.sourceIndependence,"not-established");
 assert.equal(profile.independentSourceCount,null);
 assert.equal(profile.declaredSharedAncestry.length,1);
 assert.equal(profile.verification,"not-assessed");
 assert.equal(rows[1].confidence,"unverified");
});
test("cognitive cycle exposes claim consensus without promoting knowledge",()=>{
 const cycle=context.UniversalBrainCycle;
 const row={id:"consensus-cycle",type:"knowledge",title:"Consensus claim",content:"A claim",confidence:"unverified",sourceRefs:[{id:"s1",url:"https://source.example"}],claims:[{id:"c1",text:"A claim",evidenceReviews:[{sourceRefId:"s1",relation:"direct-support",reviewer:"R",note:"Reviewed exact claim.",reviewedAt:10}]}]};
 const result=cycle.run("Consensus claim",[row],{now:100});
 assert.equal(result.claimEvidenceConsensus.withDirectSupport,1);
 assert.equal(row.confidence,"unverified");
});


test("claim context coverage detects scope mismatch and missing metadata without promoting truth",()=>{
 const engine=context.UniversalBrainEvidence;
 const rows=[{id:"ctx-record",type:"knowledge",confidence:"unverified",sourceRefs:[
  {id:"ctx-good",url:"https://good.example",context:{geography:"Vietnam",population:"adults",scope:"clinical"}},
  {id:"ctx-mismatch",url:"https://other.example",context:{geography:"Canada",population:"adults",scope:"clinical"}},
  {id:"ctx-incomplete",url:"https://third.example",context:{geography:"Vietnam"}}
 ],claims:[{id:"ctx-claim",text:"A scoped claim",context:{geography:"Vietnam",population:"adults",scope:"clinical"},evidenceRefs:["ctx-good","ctx-mismatch","ctx-incomplete"]}]}];
 const report=engine.auditClaimContextCoverage(rows),profile=report.profiles[0];
 assert.equal(profile.contextMismatchSources,1);
 assert.equal(profile.missingContextFields,2);
 assert.equal(profile.status,"context-mismatch-needs-review");
 assert.equal(profile.verification,"not-assessed");
 assert.equal(rows[0].confidence,"unverified");
 assert.equal(report.contextMismatchClaims,1);
});
test("claim context coverage flags unlinked and broken evidence references",()=>{
 const report=context.UniversalBrainEvidence.auditClaimContextCoverage([
  {id:"ctx-unlinked",claims:[{id:"a",text:"No linked sources"}]},
  {id:"ctx-broken",sourceRefs:[],claims:[{id:"b",text:"Broken",context:{scope:"x"},evidenceRefs:["missing"]}]}
 ]);
 assert.equal(report.unlinked,1);
 assert.equal(report.profiles[1].status,"broken-source-reference");
});

test("knowledge admission gate blocks malformed records and quarantines incomplete evidence",()=>{
 const gate=context.UniversalBrainQualityGate;
 const malformed=gate.assess({id:"bad-record",type:"knowledge",title:"",content:""},[]);
 assert.equal(malformed.hardBlocked,true);
 assert.ok(malformed.issues.some(x=>x.code==="missing-title"));
 assert.ok(malformed.issues.some(x=>x.code==="missing-content"));
 const incomplete=gate.assess({id:"unverified-record",type:"knowledge",title:"A",content:"Claim"},[]);
 assert.equal(incomplete.proposedStatus,"needs-review");
 assert.equal(incomplete.trainingEligible,false);
 assert.ok(incomplete.issues.some(x=>x.code==="missing-valid-https-source"));
});
test("knowledge admission gate flags exact duplicates without merging and audits broken claim links",()=>{
 const gate=context.UniversalBrainQualityGate;
 const base={id:"duplicate-base",type:"knowledge",title:"Same title",content:"Same content",evidence:"Recorded",sourceUrl:"https://example.org/source",provenance:{status:"reference-linked",basis:"source reference"},claims:[{id:"claim-a",text:"Claim text",evidenceRefs:["missing-ref"]}],sourceRefs:[]};
 const result=gate.assess({...base,id:"duplicate-copy"},[base]);
 assert.deepEqual(Array.from(result.duplicateCandidateIds),["duplicate-base"]);
 assert.ok(result.issues.some(x=>x.code==="broken-claim-source-reference"));
 assert.equal(result.proposedStatus,"needs-review");
});
test("all knowledge persistence paths apply the admission gate",()=>{
 const app=read("app.js");
 assert.match(app,/async function put\(record\)[\s\S]*admitKnowledge/);
 assert.match(app,/async function putMany\(records\)[\s\S]*admitKnowledge/);
 assert.match(app,/async function upsertMany\(records\)[\s\S]*admitKnowledge/);
});

test("malformed knowledge is rejected before writes across all persistence entry points",()=>{
 const app=read("app.js");
 assert.match(app,/function admitKnowledge\(record,rows\)[\s\S]*assessment\.hardBlocked[\s\S]*Từ chối lưu kiến thức sai cấu trúc/);
 assert.match(app,/async function put\(record\)[\s\S]*admitKnowledge\(record,rows\)/);
 assert.match(app,/async function putMany\(records\)[\s\S]*admitKnowledge\(record,context\)/);
 assert.match(app,/async function upsertMany\(records\)[\s\S]*admitKnowledge\(record,context\)/);
});

test("knowledge graph source contains no escaped statement separators",()=>{
 const source=read("core/knowledge-graph.js");
 assert.equal(source.includes("\\n  const ambiguous"),false);
 assert.equal(source.includes("\\n  const ambiguousRelated"),false);
});
test("one runtime orchestrates the cognitive modules without mutating memory",()=>{
 const runtime=context.UniversalBrainRuntime;
 assert.ok(runtime);
 const records=[{id:"runtime-fixture",type:"memory",title:"Unified brain memory",content:"Shared retrieval and evidence review",evidence:"Fixture evidence",confidence:"unverified",createdAt:Date.now(),links:[]}];
 const before=JSON.stringify(records);
 const result=runtime.think("unified brain memory",records,{limit:4,now:Date.now(),environment:{navigator:{deviceMemory:2,hardwareConcurrency:2,maxTouchPoints:1}}});
 assert.ok(result.cycle&&result.cycle.cognition);
 assert.ok(result.cycle.evidence);
 assert.ok(result.cycle.learning);
 assert.ok(result.audit);
 assert.equal(JSON.stringify(records),before);
 assert.equal(result.governance.automaticKnowledgePromotion,false);
 const app=read("app.js");
 assert.match(app,/async function callRemoteModel\(query,rows,integrated\)/);
 assert.match(app,/function localReply\(query,rows,integrated\)/);
 assert.match(app,/const integrated=window\.UniversalBrainRuntime\?window\.UniversalBrainRuntime\.think\(query,rows/);
 assert.match(app,/callRemoteModel\(query,rows,integrated\)/);
 assert.match(app,/localReply\(query,rows,integrated\)/);
});
test("runtime status reports one local store and explicit module availability",()=>{
 const status=context.UniversalBrainRuntime.status([{id:"a",type:"memory"},{id:"b",type:"knowledge",title:"Unverified",content:"No evidence"}]);
 assert.equal(status.storage.records,2);
 assert.equal(status.storage.counts.memory,1);
 assert.equal(status.storage.counts.knowledge,1);
 assert.equal(status.architecture,"one-runtime-one-record-store-many-cognitive-modules");
 assert.equal(status.knowledgeGovernance.automaticTruthPromotion,false);
 assert.equal(status.missingModules.length,0);
});


test("runtime experience lifecycle traces feedback to reviewable lessons and monitoring",()=>{
 const runtime=context.UniversalBrainRuntime,experience=context.UniversalBrainExperience;
 const feedback=[
  experience.createFeedback({id:"life-a",rating:"incorrect",prompt:"Explain source verification in the same way",answer:"A",errorCategory:"source-quality"}),
  experience.createFeedback({id:"life-b",rating:"incorrect",prompt:"Please explain source verification in the same way",answer:"B",errorCategory:"source-quality"})
 ];
 const lifecycle=runtime.experienceLifecycle(feedback,{minFeedback:2});
 assert.equal(lifecycle.available,true);
 assert.equal(lifecycle.feedback.incorrect,2);
 assert.equal(lifecycle.proposals.length,1);
 assert.equal(lifecycle.proposals[0].proposal.lesson.approved,false);
 assert.equal(lifecycle.governance.automaticLessonApproval,false);
 assert.equal(lifecycle.governance.automaticWeightUpdate,false);
 assert.equal(feedback[0].confidence,"unverified");
});
test("runtime human review wrapper preserves unverified truth status",()=>{
 const runtime=context.UniversalBrainRuntime,experience=context.UniversalBrainExperience;
 const a=experience.createFeedback({id:"review-life-a",rating:"incorrect",prompt:"A repeated issue",answer:"A"});
 const b=experience.createFeedback({id:"review-life-b",rating:"incorrect",prompt:"A repeated issue",answer:"B"});
 const cluster=experience.summarize([a,b]).lessonProposals[0];
 const proposal=experience.createLessonProposal(cluster,100);
 const reviewed=runtime.reviewExperienceLesson(proposal,"request-more-evidence","Need a concrete example.",[a,b],{now:200});
 assert.equal(reviewed.lesson.approved,false);
 assert.equal(reviewed.confidence,"unverified");
 assert.equal(reviewed.lesson.review.decision,"request-more-evidence");
});


test("canonical source URLs normalize trailing slashes and tracking parameters",()=>{
 const engine=context.UniversalBrainEvidence;
 assert.equal(engine.canonicalSourceUrl("https://Example.org/article/?utm_source=mail&id=7#part"),"https://example.org/article?id=7");
 assert.equal(engine.canonicalSourceUrl("javascript:alert(1)"),"");
});
test("experience dashboard uses unified lifecycle and reports non-causal impact",()=>{
 const app=read("app.js");
 assert.match(app,/window\.UniversalBrainRuntime&&window\.UniversalBrainRuntime\.experienceLifecycle\?window\.UniversalBrainRuntime\.experienceLifecycle\(rows\)/);
 assert.match(app,/Quan hệ nhân quả: chưa xác lập/);
});


test("runtime refuses lesson approval below the feedback evidence threshold",()=>{
 const runtime=context.UniversalBrainRuntime,experience=context.UniversalBrainExperience;
 const a=experience.createFeedback({id:"guard-a",rating:"incorrect",prompt:"Repeated review issue",answer:"A"});
 const b=experience.createFeedback({id:"guard-b",rating:"incorrect",prompt:"Repeated review issue",answer:"B"});
 const proposal=experience.createLessonProposal(experience.summarize([a,b]).lessonProposals[0],100);
 assert.throws(()=>runtime.reviewExperienceLesson(proposal,"approve","Reviewed", [a,b],{now:200}),/Chưa đủ bằng chứng phản hồi/);
});


test("evidence engine source has no escaped newline statement separator",()=>{
 const source=read("core/evidence-engine.js");
 assert.equal(source.includes("\\n\\nfunction auditClaimEvidenceConsensus"),false);
 assert.match(source,/function auditClaimEvidenceConsensus\(/);
});
