"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const root=path.resolve(__dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
const context=vm.createContext({console,Date,Math,Set,Map,Array,Object,String,Number,RegExp,Error,JSON});
context.window=context;context.globalThis=context;
const modules=[
 "core/cognitive-core.js","core/learning-engine.js","core/world-model.js",
 "core/experience-loop.js","core/planning-engine.js","core/prediction-engine.js",
 "core/memory-consolidation.js","core/knowledge-distillation.js",
 "core/assessment-engine.js","core/knowledge-graph.js"
];
for(const file of modules)vm.runInContext(read(file),context,{filename:file});
const engines=[
 ["UniversalBrainCore","Lõi nhận thức"],
 ["UniversalBrainLearning","Học tập"],
 ["UniversalBrainWorld","Mô hình thế giới"],
 ["UniversalBrainExperience","Vòng trải nghiệm"],
 ["UniversalBrainPlanning","Lập kế hoạch"],
 ["UniversalBrainPrediction","Dự đoán"],
 ["UniversalBrainConsolidation","Củng cố trí nhớ"],
 ["UniversalBrainDistillation","Chưng cất kiến thức"],
 ["UniversalBrainAssessment","Luyện tập"],
 ["UniversalBrainGraph","Đồ thị kiến thức"]
];
test("all cognitive engines expose passing self-tests",()=>{
 for(const [key,label] of engines){
  const engine=context[key];assert.ok(engine,label+" missing");
  const checks=engine.selfTest();assert.ok(Array.isArray(checks)&&checks.length,label+" has no tests");
  for(const item of checks)assert.equal(item.ok,true,label+": "+item.name);
 }
});
test("curriculum package validates and is idempotent",()=>{
 const pkg=JSON.parse(read("knowledge/seed-foundations-v1.json"));
 const engine=context.UniversalBrainDistillation;
 assert.equal(engine.validate(pkg).ok,true);
 assert.equal(pkg.items.length,48);
 const first=engine.distill(pkg,[],123);
 assert.equal(first.knowledgeCount,48);
 assert.ok(first.assessmentCount>=48);
 const second=engine.distill(pkg,first.records,456);
 assert.equal(second.added.length,0);
 assert.equal(second.skipped,first.records.length);
});
test("knowledge graph reports 12 knowledge domains, not the question node type",()=>{
 const pkg=JSON.parse(read("knowledge/seed-foundations-v1.json"));
 const records=context.UniversalBrainDistillation.distill(pkg,[],123).records;
 const graph=context.UniversalBrainGraph.build(records);
 assert.equal(graph.summary.knowledge,48);
 assert.equal(graph.summary.questions,48);
 assert.equal(graph.summary.domains,12);
 assert.ok(graph.nodes.some(n=>n.kind==="question"));
});
test("browser app and backend scripts parse",()=>{
 new vm.Script(read("app.js"),{filename:"app.js"});
 new vm.Script(read("api/chat.js"),{filename:"api/chat.js"});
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
test("backup import is additive and uses non-overwriting add()",()=>{
 const app=read("app.js");
 assert.match(app,/async function putMany\(records\)/);
 assert.match(app,/store\.add\(record\)/);
 assert.match(app,/if\(known\.has\(id\)\|\|seen\.has\(id\)\)continue/);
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
