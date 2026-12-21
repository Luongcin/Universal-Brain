/* Universal Brain Core — one local database, backward-compatible schema upgrade. */
"use strict";
const DB_NAME="universal-brain-v03", DB_VERSION=2, STORE="records";
const $=id=>document.getElementById(id); let db=null, dbReady=null;
// Safari/iOS private contexts can deny Web Storage. Keep the UI bootable with a volatile fallback.
const volatileStorage=new Map();
function storageGet(area,key){try{const value=window[area].getItem(key);if(value!==null)volatileStorage.set(area+":"+key,value);return value??volatileStorage.get(area+":"+key)??null;}catch(_){return volatileStorage.get(area+":"+key)??null;}}
function storageSet(area,key,value){const text=String(value);volatileStorage.set(area+":"+key,text);try{window[area].setItem(key,text);}catch(_){} }
function storageRemove(area,key){volatileStorage.delete(area+":"+key);try{window[area].removeItem(key);}catch(_){} }
const labels={memory:"Ký ức",question:"Tò mò",reflection:"Phản tư",knowledge:"Kiến thức",skill:"Kỹ năng",experience:"Trải nghiệm",prediction:"Dự đoán",outcome:"Kết quả đánh giá",assessment:"Lượt luyện tập",conversation:"Hội thoại",consolidation:"Đề xuất củng cố",benchmark_run:"Lượt benchmark"};
const confidence={unverified:"Chưa kiểm chứng",partial:"Kiểm tra một phần",verified:"Đã kiểm chứng trong phạm vi ghi rõ"};
function uid(){return crypto.randomUUID?crypto.randomUUID():"ub-"+Date.now()+"-"+Math.random().toString(16).slice(2);}
function openDB(){return new Promise((resolve,reject)=>{if(!("indexedDB" in window)){reject(Error("Trình duyệt hiện tại không hỗ trợ IndexedDB."));return;}const r=indexedDB.open(DB_NAME,DB_VERSION);r.onupgradeneeded=()=>{const d=r.result;let s;if(!d.objectStoreNames.contains(STORE))s=d.createObjectStore(STORE,{keyPath:"id"});else s=r.transaction.objectStore(STORE);if(!s.indexNames.contains("type"))s.createIndex("type","type",{unique:false});if(!s.indexNames.contains("createdAt"))s.createIndex("createdAt","createdAt",{unique:false});};r.onsuccess=()=>{db=r.result;db.onversionchange=()=>{db.close();db=null;};resolve(db);};r.onerror=()=>reject(r.error||Error("Không thể mở cơ sở dữ liệu."));r.onblocked=()=>say("status","Cơ sở dữ liệu đang bị một tab khác giữ. Hãy đóng các tab Universal Brain khác rồi tải lại.");});}
function ready(){if(db)return Promise.resolve(db);if(!dbReady)dbReady=openDB().catch(e=>{dbReady=null;throw e;});return dbReady;}
function transact(mode,action){return ready().then(database=>new Promise((resolve,reject)=>{let tx;try{tx=database.transaction(STORE,mode);const req=action(tx.objectStore(STORE));let result;req.onsuccess=()=>{result=req.result;};req.onerror=()=>reject(req.error||Error("Thao tác cơ sở dữ liệu thất bại."));tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error||Error("Không thể hoàn tất giao dịch lưu dữ liệu."));tx.onabort=()=>reject(tx.error||Error("Giao dịch đã bị hủy."));}catch(e){reject(e);}}));}
async function all(){return transact("readonly",s=>s.getAll());}
function admitKnowledge(record,rows){
 if(!record||record.type!=="knowledge"||!window.UniversalBrainQualityGate)return record;
 const admitted=window.UniversalBrainQualityGate.admit(record,rows);
 if(admitted.assessment&&admitted.assessment.hardBlocked){
  const codes=admitted.assessment.issues.filter(x=>x.severity==="block").map(x=>x.code).join(", ");
  throw Error("Từ chối lưu kiến thức sai cấu trúc: "+codes);
 }
 return admitted.record;
}
async function put(record){
 const rows=record&&record.type==="knowledge"?await all():[];
 const next=admitKnowledge(record,rows);
 return transact("readwrite",s=>s.put(next));
}
async function putMany(records){
 const batch=Array.isArray(records)?records:[];
 if(!batch.length)return 0;
 const current=await all(),context=[...current,...batch];
 const safeBatch=batch.map(record=>admitKnowledge(record,context));
 return ready().then(database=>new Promise((resolve,reject)=>{
  const tx=database.transaction(STORE,"readwrite"),store=tx.objectStore(STORE);
  for(const record of safeBatch)store.add(record);
  tx.oncomplete=()=>resolve(safeBatch.length);
  tx.onerror=()=>reject(tx.error||Error("Không thể nhập lô dữ liệu."));
  tx.onabort=()=>reject(tx.error||Error("Giao dịch nhập dữ liệu đã bị hủy."));
 }));
}
async function remove(id){return transact("readwrite",s=>s.delete(id));}
async function upsertMany(records){
 const batch=Array.isArray(records)?records:[];
 if(!batch.length)return 0;
 const current=await all(),context=[...current,...batch],safeBatch=batch.map(record=>admitKnowledge(record,context));
 return ready().then(database=>new Promise((resolve,reject)=>{
  const tx=database.transaction(STORE,"readwrite"),store=tx.objectStore(STORE);
  for(const record of safeBatch)store.put(record);
  tx.oncomplete=()=>resolve(safeBatch.length);
  tx.onerror=()=>reject(tx.error||Error("Không thể hợp nhất dữ liệu đồng bộ."));
  tx.onabort=()=>reject(tx.error||Error("Giao dịch hợp nhất dữ liệu đã bị hủy."));
 }));
}
function normalize(s){return String(s||"").toLocaleLowerCase("vi").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d");}
function tokens(s){return [...new Set(normalize(s).split(/[^a-z0-9]+/).filter(x=>x.length>1))];}
function similarity(a,b){const A=tokens(a),B=new Set(tokens(b));if(!A.length)return 0;return A.filter(x=>B.has(x)).length/A.length;}
function safeText(tag,text,cls){const el=document.createElement(tag);el.textContent=text||"";if(cls)el.className=cls;return el;}
function say(id,msg){const el=$(id);if(el)el.textContent=msg;}
async function refreshCapabilityPanel(rows){
 const summaryHost=$("capabilityReviewSummary"),queue=$("capabilityReviewQueue"),engine=window.UniversalBrainAssessment;
 if(!summaryHost||!queue||!engine)return;
 const summary=engine.summarizeCapability(rows);
 summaryHost.replaceChildren();
 summaryHost.append(safeText("strong","Lỗ hổng học tập · "+summary.total+" lượt đánh giá"));
 for(const level of ["recall","explain","transfer"]){
  const s=summary.levels[level],label=engine.CAPABILITY_LEVELS[level].label;
  summaryHost.append(safeText("p",label+": "+s.reviewed+" đã rà soát · "+s.needsPractice+" cần luyện · "+s.pending+" chờ rà soát"));
 }
 summaryHost.append(safeText("p","Ưu tiên tiếp theo: "+engine.CAPABILITY_LEVELS[summary.nextFocus].label+". "+summary.recommendation));
 summaryHost.append(safeText("p",summary.basis+" "+summary.warning,"muted"));
 const conceptHost=$("capabilityKnowledgeMap");
 if(conceptHost){conceptHost.replaceChildren();const mapped=engine.summarizeCapabilityByKnowledge(rows,rows);conceptHost.append(safeText("strong","Năng lực theo khái niệm · "+mapped.length));for(const item of mapped.slice(0,20)){const card=document.createElement("article");card.className="record";card.append(safeText("strong",item.title));for(const level of ["recall","explain","transfer"]){const s=item.levels[level];card.append(safeText("p",engine.CAPABILITY_LEVELS[level].label+": "+s.demonstrated+" đạt · "+s.needsPractice+" cần luyện · "+s.pending+" chờ rà soát"));}card.append(safeText("p","Trọng tâm tiếp theo: "+engine.CAPABILITY_LEVELS[item.nextFocus].label+". "+item.recommendation));conceptHost.append(card);}if(!mapped.length)conceptHost.append(safeText("p","Chưa có đánh giá nào liên kết với khái niệm tri thức. Các đánh giá mới sẽ tự liên kết nếu câu hỏi có knowledgeId."));}
 queue.replaceChildren();
 const pending=rows.filter(r=>r.type==="capability_assessment"&&r.status!=="human-reviewed").slice(0,12);
 if(!pending.length){queue.append(safeText("p","Không có lượt đánh giá năng lực nào đang chờ rà soát."));return;}
 queue.append(safeText("strong","Hàng đợi rà soát · "+pending.length+" lượt gần nhất"));
 for(const record of pending){
  const card=document.createElement("article");card.className="record";
  card.append(safeText("strong",record.title||"Đánh giá năng lực"));
  card.append(safeText("p",String(record.content||"").slice(0,1000),"muted"));
  const controls=[];
  for(const item of record.rubric||[]){
   const line=document.createElement("div");line.className="field";
   line.append(safeText("label",item.criterion));
   const select=document.createElement("select");
   for(const option of [{value:"inconclusive",label:"Chưa đủ căn cứ"},{value:"demonstrated",label:"Đã thể hiện"},{value:"needs-practice",label:"Cần luyện thêm"}])select.append(new Option(option.label,option.value));
   line.append(select);card.append(line);controls.push({id:item.id,select});
  }
  const note=document.createElement("textarea");note.rows=2;note.placeholder="Ghi chú rà soát (không bắt buộc)";
  const submit=safeText("button","Lưu kết quả rà soát","secondary");
  submit.onclick=async()=>{
   submit.disabled=true;
   try{
    const latest=(await all()).find(r=>r.id===record.id&&r.type==="capability_assessment");
    if(!latest)throw Error("Không tìm thấy lượt đánh giá.");
    const reviewed=engine.reviewCapabilityAttempt(latest,{reviewer:"human-review",note:note.value,decisions:controls.map(x=>({id:x.id,decision:x.select.value}))});
    await put(reviewed);await refresh();say("capabilityStatus","Đã lưu kết quả rà soát của con người: "+({demonstrated:"Đã thể hiện", "needs-practice":"Cần luyện thêm",inconclusive:"Chưa đủ căn cứ"}[reviewed.review.outcome])+".");
   }catch(e){say("capabilityStatus","Không lưu được kết quả: "+e.message);submit.disabled=false;}
  };
  card.append(note,submit);queue.append(card);
 }
}
async function refreshKnowledgeGapPanel(rows){
 const engine=window.UniversalBrainKnowledgeGaps,summaryHost=$("knowledgeGapSummary"),queue=$("knowledgeGapQueue");
 if(!engine||!summaryHost||!queue)return;
 const report=engine.analyze(rows);
 summaryHost.replaceChildren();
 summaryHost.append(safeText("p","Khái niệm: "+report.knowledgeCount+" · Có câu hỏi liên kết: "+report.linkedConcepts+" · Đề xuất khoảng trống: "+report.proposals.length));
 summaryHost.append(safeText("p","Thiếu bằng chứng: "+report.counts.missingEvidence+" · Tiền đề chưa khớp: "+report.counts.unresolvedPrerequisites+" · Thiếu câu hỏi: "+report.counts.missingAssessments+" · Đánh giá năng lực cần xử lý: "+report.counts.capabilityReviews));
 summaryHost.append(safeText("p",report.warning,"muted"));
 queue.replaceChildren();
 const pathStates=report.learningPathCounts||{};
 queue.append(safeText("strong","Lộ trình theo tiền đề · "+report.learningPath.length+" khái niệm"));
 queue.append(safeText("p","Sẵn sàng: "+(pathStates.ready||0)+" · Cần luyện: "+(pathStates["needs-practice"]||0)+" · Chờ đánh giá: "+(pathStates.unassessed||0)+" · Bị chặn: "+(pathStates.blocked||0)+" · Tiền đề mơ hồ/thiếu: "+(pathStates["unresolved-prerequisite"]||0)+" · Chu trình: "+(pathStates["cycle-blocked"]||0)+" · Đã thể hiện: "+(pathStates.demonstrated||0)));
 queue.append(safeText("p",report.learningPathWarning||"","muted"));
 for(const item of report.learningPath.slice(0,30)){
  const card=document.createElement("article");card.className="record";
  const labels={ready:"Có thể học", "needs-practice":"Cần luyện thêm",unassessed:"Chờ đánh giá", "partially-demonstrated":"Mới đạt một phần cấp độ",inconclusive:"Chưa đủ căn cứ",blocked:"Bị chặn bởi tiền đề", "unresolved-prerequisite":"Tiền đề thiếu hoặc mơ hồ","cycle-blocked":"Chu trình tiền đề lỗi",demonstrated:"Đã thể hiện qua rà soát"};
  card.append(safeText("strong",item.title+" · "+(labels[item.status]||item.status)));
  if(item.blockedBy.length)card.append(safeText("p","Cần hoàn thành trước: "+item.blockedBy.map(x=>x.title+" ("+x.state+")").join(", ")));
  if(item.unresolvedPrerequisites.length)card.append(safeText("p","Chưa tìm thấy: "+item.unresolvedPrerequisites.join(", ")));
  if(item.ambiguousPrerequisites.length)card.append(safeText("p","Tên tiền đề mơ hồ: "+item.ambiguousPrerequisites.join(", ")));
  queue.append(card);
 }
 if(!report.roadmap.length){queue.append(safeText("p","Chưa phát hiện khoảng trống theo các quy tắc cấu trúc hiện tại."));return;}
 queue.append(safeText("strong","Lộ trình học ưu tiên · "+report.roadmap.length+" bước"));
 if(report.nextTask)queue.append(safeText("p","Việc nên xử lý tiếp: "+report.nextTask.title+" — "+report.nextTask.details));
 for(const task of report.roadmap.slice(0,30)){
  const card=document.createElement("article");card.className="record";
  card.append(safeText("strong",task.step+". "+task.title));
  card.append(safeText("p",({"missing-evidence":"Bổ sung và rà soát bằng chứng","unresolved-prerequisite":"Giải quyết kiến thức tiền đề","missing-assessment":"Tạo bài kiểm tra","pending-capability-review":"Rà soát đánh giá năng lực","capability-needs-practice":"Luyện tập năng lực còn yếu"})[task.proposalKind]||task.proposalKind));
  card.append(safeText("p",task.details));
  card.append(safeText("p","Trạng thái: "+task.status+(task.saved?" · đã lưu":" · chưa lưu")));
  if(!task.saved){
   const save=safeText("button","Lưu bước này vào bộ nhớ","secondary");
   save.onclick=async()=>{save.disabled=true;try{if((await all()).some(r=>r.id===task.id)){say("status","Bước này đã tồn tại.");return;}const now=Date.now();await put({...task,createdAt:now,updatedAt:now});await refresh();say("status","Đã lưu bước lộ trình; kiến thức gốc không bị thay đổi.");}catch(e){save.disabled=false;say("status","Không lưu được: "+e.message);}};
   card.append(save);
  }else{
   const select=document.createElement("select");
   for(const [value,label] of [["proposed","Đề xuất"],["accepted","Đã chấp nhận"],["in-progress","Đang thực hiện"],["completed","Đã hoàn thành"],["dismissed","Bỏ qua"]])select.append(new Option(label,value));
   select.value=task.status;
   select.onchange=async()=>{try{const current=(await all()).find(r=>r.id===task.id);if(!current)return;await put(engine.updateTaskStatus(current,select.value,Date.now()));await refresh();say("status","Đã cập nhật trạng thái bước lộ trình.");}catch(e){select.value=task.status;say("status","Không cập nhật được trạng thái: "+e.message);}};
   card.append(select);
  }
  queue.append(card);
 }
}

async function refresh(){const rows=(await all()).sort((a,b)=>(b.updatedAt||b.createdAt||0)-(a.updatedAt||a.createdAt||0));for(const t of ["memory","question","reflection","knowledge"])$(t+"Count").textContent=rows.filter(x=>x.type===t).length;refreshCapabilityPanel(rows);refreshKnowledgeGapPanel(rows);render(rows);}
function refreshPredictionPanel(rows){
 const select=$("predictionSelect");if(!select||!window.UniversalBrainPrediction)return;
 const summary=window.UniversalBrainPrediction.summarize(rows),completed=new Set(rows.filter(r=>r.type==="outcome"&&r.outcome).map(r=>r.outcome.predictionId)),pending=rows.filter(r=>r.type==="prediction"&&!completed.has(r.id));
 select.replaceChildren();select.append(new Option("Chọn dự đoán cần đánh giá",""));for(const p of pending)select.append(new Option((p.goal||p.title||p.id).slice(0,100),p.id));
 const box=$("predictionSummary");if(box){box.replaceChildren();box.append(safeText("p","Tổng dự đoán: "+summary.totalPredictions+" · Đã đánh giá: "+summary.totalEvaluations+" · Đang chờ: "+summary.pending));box.append(safeText("p","Đạt: "+summary.counts.matched+" · Một phần: "+summary.counts.partial+" · Không đạt: "+summary.counts.missed+" · Chưa rõ: "+summary.counts.unknown));box.append(safeText("p",summary.score===null?"Chưa đủ kết quả để tính điểm.":"Điểm đánh giá do người dùng ghi nhận: "+Math.round(summary.score*100)+"% ("+summary.scoredCount+" lượt có chấm điểm)."));box.append(safeText("p",summary.warning,"muted"));}
}
function renderBenchmarkRecord(record,host){
 if(!record||!Array.isArray(record.results)){host.textContent="Không tìm thấy kết quả benchmark hợp lệ.";return;}
 host.replaceChildren();
 const summary=window.UniversalBrainBenchmark.summarize(record.results);
 host.append(safeText("strong","Lượt benchmark · "+(summary.evaluated||0)+"/"+summary.total+" bài · bao phủ từ khóa "+(summary.meanCoverage===null?"—":Math.round(summary.meanCoverage*100)+"%")));
 host.append(safeText("p","Con người đã rà soát: "+summary.humanReviewed+"/"+summary.total+" · Đạt: "+summary.counts.correct+" · Một phần: "+summary.counts.partial+" · Chưa đạt: "+summary.counts.incorrect+" · Chờ: "+summary.pendingHuman,"muted"));
 for(const category of window.UniversalBrainBenchmark.suite.categories){
  const group=record.results.filter(x=>x.category===category.id);
  if(!group.length)continue;
  host.append(safeText("strong",category.label));
  for(const item of group){
   const card=document.createElement("article");
   card.append(safeText("strong",item.prompt));
   card.append(safeText("p","Phản hồi của hệ thống: "+String(item.response||"").slice(0,1400),"muted"));
   card.append(safeText("p","Đáp án tham chiếu: "+String(item.referenceAnswer||"")));
   card.append(safeText("p","Rubric rà soát: "+(item.reviewRubric||[]).join(" · "),"muted"));
   card.append(safeText("small","Bao phủ từ khóa: "+(item.score===null?"—":Math.round(item.score*100)+"%")+" · Đã ghép: "+(item.matched||[]).join(", ")+" · Thiếu: "+(item.missing||[]).join(", "),"muted"));
   const current=item.humanReview;
   card.append(safeText("p",current?"Đánh giá con người: "+({correct:"Đạt",partial:"Một phần",incorrect:"Chưa đạt"}[current.rating]||current.rating)+" · "+(current.note||"Không có ghi chú"):"Chưa được con người đánh giá.","muted"));
   const actions=document.createElement("div");actions.className="actions";
   for(const choice of [{rating:"correct",label:"Đạt"},{rating:"partial",label:"Một phần"},{rating:"incorrect",label:"Chưa đạt"}]){
    const button=safeText("button",choice.label,"secondary");button.type="button";
    button.onclick=async()=>{
     let note="";if(choice.rating==="incorrect"||current)note=prompt("Ghi chú rà soát (bắt buộc với 'Chưa đạt'):")||"";
     if(choice.rating==="incorrect"&&!note.trim())return;
     button.disabled=true;
     try{
      const rows=await all(),saved=rows.find(r=>r.id===record.id&&r.type==="benchmark_run");
      if(!saved)throw Error("Không tìm thấy lượt benchmark đã lưu.");
      const target=saved.results.find(r=>r.id===item.id);if(!target)throw Error("Không tìm thấy bài kiểm tra.");
      target.humanReview={rating:choice.rating,note:note.trim(),reviewedAt:Date.now(),method:"human-review"};
      saved.summary=window.UniversalBrainBenchmark.summarize(saved.results);saved.updatedAt=Date.now();
      await put(saved);await refresh();const latest=(await all()).find(r=>r.id===saved.id);renderBenchmarkRecord(latest,$("benchmarkResults"));
      say("benchmarkStatus","Đã lưu đánh giá con người. Điểm bao phủ từ khóa không bị thay đổi.");
     }catch(error){button.disabled=false;say("benchmarkStatus","Không lưu được đánh giá: "+error.message);}
    };
    actions.append(button);
   }
   card.append(actions);host.append(card);
  }
 }
 host.append(safeText("p",summary.warning,"muted"));
}
function refreshBenchmarkPanel(rows){
 const host=$("benchmarkOverview");if(!host)return;
 const runs=rows.filter(r=>r.type==="benchmark_run").sort((x,y)=>(y.createdAt||0)-(x.createdAt||0));
 host.replaceChildren();
 if(!runs.length){host.append(safeText("p","Chưa có lượt đánh giá. Bộ benchmark gồm 12 bài ở 6 lĩnh vực, có đáp án tham chiếu và rubric rà soát thủ công.","hint"));return;}
 const latest=runs[0],summary=window.UniversalBrainBenchmark.summarize(latest.results||[]);
 host.append(safeText("strong","Lần chạy gần nhất · "+new Date(latest.createdAt).toLocaleString("vi-VN")));
 host.append(safeText("p","Độ bao phủ từ khóa: "+(summary.meanCoverage===null?"Chưa có":Math.round(summary.meanCoverage*100)+"%")+" · Con người đã rà soát: "+summary.humanReviewed+"/"+summary.total+" · Đạt "+summary.counts.correct+" / Một phần "+summary.counts.partial+" / Chưa đạt "+summary.counts.incorrect));
 host.append(safeText("p","Các lượt đã lưu: "+runs.length+" · Chế độ: "+(latest.mode||"local-heuristic")));
 const open=safeText("button","Mở và rà soát kết quả gần nhất","secondary");open.onclick=()=>renderBenchmarkRecord(latest,$("benchmarkResults"));host.append(open);
 host.append(safeText("p",summary.warning,"muted"));
}
function refreshConsolidationPanel(rows){
 const host=$("consolidationResults");if(!host||!window.UniversalBrainConsolidation)return;
 const proposals=rows.filter(r=>r.type==="consolidation").sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));host.replaceChildren();
 if(!proposals.length){host.append(safeText("p","Chưa có đề xuất. Nhấn quét để rà soát bộ nhớ.","hint"));return;}
 for(const p of proposals){
  const card=document.createElement("article");card.append(safeText("strong",p.title||"Đề xuất rà soát"),safeText("span",p.status==="pending"?"Chờ duyệt":p.status==="approved"?"Đã rà soát":"Đã bỏ qua","tag"),safeText("p",p.content||""));
  const sources=(p.sourceIds||[]).map(id=>rows.find(r=>r.id===id)).filter(Boolean);for(const source of sources)card.append(safeText("p","Nguồn: "+(source.title||source.id)+" · "+String(source.content||"").slice(0,240),"muted"));
  if(p.status==="pending"){
   if(p.proposalKind==="possible-duplicate"){
    try{const audit=window.UniversalBrainConsolidation.assessMerge(p,rows);card.append(safeText("p",audit.warnings.length?"Cảnh báo: "+audit.warnings.join(" · "):"Chưa phát hiện cảnh báo cấu trúc; vẫn cần đối chiếu nội dung và nguồn.","muted"));}catch(error){card.append(safeText("p","Không đủ dữ liệu nguồn để đánh giá gộp: "+error.message,"muted"));}
    const approve=safeText("button","Duyệt và tạo bản tổng hợp","secondary");
    approve.onclick=async()=>{approve.disabled=true;try{const current=await all(),proposal=current.find(r=>r.id===p.id&&r.type==="consolidation");if(!proposal||proposal.status!=="pending")throw Error("Đề xuất không còn ở trạng thái chờ.");const lesson=window.UniversalBrainConsolidation.draftLesson(proposal,current);if(!current.some(r=>r.id===lesson.id))await put(lesson);proposal.status="approved";proposal.updatedAt=Date.now();proposal.approvedRecordId=lesson.id;await put(proposal);await refresh();say("consolidationStatus","Đã tạo bản tổng hợp mới. Ký ức nguồn giữ nguyên; bản tổng hợp vẫn chưa kiểm chứng.");}catch(e){approve.disabled=false;say("consolidationStatus","Không thể duyệt: "+e.message);}};
    card.append(approve);
   }else if(p.proposalKind==="spaced-review-due"){
    const review=safeText("button","Mở câu hỏi ôn tập","secondary");
    review.onclick=async()=>{try{showNextPracticeQuestion(await all());$("practiceQuestion").scrollIntoView({behavior:"smooth",block:"center"});}catch(e){say("practiceStatus","Không mở được lượt ôn tập: "+e.message);}};
    card.append(review);
   }else{
    const mark=safeText("button","Đánh dấu đã rà soát","secondary");
    mark.onclick=async()=>{try{p.status="approved";p.reviewedAt=Date.now();p.updatedAt=p.reviewedAt;await put(p);await refresh();say("consolidationStatus","Đã đánh dấu đã rà soát; dữ liệu nguồn không thay đổi.");}catch(e){say("consolidationStatus","Không thể cập nhật: "+e.message);}};
    card.append(mark);
   }
   const dismiss=safeText("button","Bỏ qua đề xuất","delete");
   dismiss.onclick=async()=>{try{p.status="dismissed";p.updatedAt=Date.now();await put(p);await refresh();say("consolidationStatus","Đã bỏ qua đề xuất; bản ghi nguồn không thay đổi.");}catch(e){say("consolidationStatus","Không thể cập nhật: "+e.message);}};
   card.append(dismiss);
  }
  host.append(card);
 }
}
function refreshExperiencePanel(rows){
 const lifecycle=window.UniversalBrainRuntime&&window.UniversalBrainRuntime.experienceLifecycle?window.UniversalBrainRuntime.experienceLifecycle(rows):null;
 const summary=lifecycle&&lifecycle.summary?lifecycle.summary:(window.UniversalBrainExperience?window.UniversalBrainExperience.summarize(rows):null);
 const stats=$("experienceSummary"),host=$("experienceProposals");if(!stats||!host||!summary)return;
 stats.replaceChildren();stats.append(safeText("p","Phản hồi đã lưu: "+summary.total+" · Hữu ích: "+summary.helpful+" · Chưa đúng: "+summary.incorrect));
 if(lifecycle&&lifecycle.metrics)stats.append(safeText("p","Bài học đã lưu: "+lifecycle.metrics.savedLessons+" · Đã duyệt quy trình: "+lifecycle.metrics.approvedLessons+" · Cần rà soát lại: "+lifecycle.metrics.lessonsFlaggedForReview+" · Đủ tín hiệu để người duyệt xem: "+lifecycle.metrics.readyForHumanReview));
 if(lifecycle&&lifecycle.nextActions.length)stats.append(safeText("p","Việc tiếp theo: "+lifecycle.nextActions.join(" · "),"muted"));
 stats.append(safeText("p",summary.warning,"muted"));host.replaceChildren();
 const saved=rows.filter(r=>r.type==="skill"&&r.source==="experience-pattern-proposal").sort((a,b)=>(b.updatedAt||b.createdAt||0)-(a.updatedAt||a.createdAt||0));
 for(const lesson of saved){
  const card=document.createElement("article"),audit=window.UniversalBrainExperience.evaluateLessonProposal(lesson,rows),monitor=window.UniversalBrainExperience.evaluateLessonMonitoring(lesson,rows);
  card.append(safeText("strong",lesson.title||"Bài học từ trải nghiệm"),safeText("span",lesson.lesson&&lesson.lesson.status||"proposal-needs-review","tag"),safeText("p",lesson.content||""));
  card.append(safeText("p","Bằng chứng hợp lệ: "+audit.counts.valid+"/"+audit.counts.linked+" · Chưa đúng: "+audit.counts.incorrect+" · Hữu ích: "+audit.counts.helpful,"muted"));
  card.append(safeText("p","Theo dõi phản hồi khi có trong ngữ cảnh: "+monitor.uses+" lượt · "+monitor.incorrect+" chưa đúng · "+monitor.helpful+" hữu ích · "+(monitor.needsReview?"CẦN RÀ SOÁT":monitor.sampleSufficient?"Đang theo dõi":"Chưa đủ mẫu"),monitor.needsReview?"warning":"muted"));
  const impact=lifecycle&&lifecycle.savedLessons.find(x=>x.id===lesson.id)?.impact;
  if(impact)card.append(safeText("p","So sánh trước/sau: "+(impact.baseline.helpfulRate===null?"chưa có mẫu":Math.round(impact.baseline.helpfulRate*100)+"% hữu ích")+" → "+(impact.afterContext.helpfulRate===null?"chưa có mẫu":Math.round(impact.afterContext.helpfulRate*100)+"% hữu ích")+" · "+impact.signal+" · Quan hệ nhân quả: chưa xác lập.","muted"));
  if(audit.issues.length)card.append(safeText("p","Cần chú ý: "+audit.issues.map(x=>x.code).join(", "),"muted"));
  else card.append(safeText("p","Đủ điều kiện chuyển tới người duyệt; chưa xác minh sự thật.","muted"));
  if(monitor.needsReview&&lesson.lesson&&lesson.lesson.approved===true){
   const reopen=safeText("button","Tạm ngưng áp dụng và mở rà soát","secondary");
   reopen.onclick=async()=>{const note=prompt("Ghi chú vì sao cần rà soát lại bài học:");if(!note||!note.trim())return;reopen.disabled=true;try{const current=await all(),target=current.find(x=>x.id===lesson.id);if(!target)throw Error("Không tìm thấy bài học.");const updated=window.UniversalBrainExperience.reviewLessonProposal(target,"reopen-review",note);await put(updated);await refresh();say("status","Đã tạm ngưng bài học khỏi trạng thái được duyệt và mở lại rà soát.");}catch(err){reopen.disabled=false;say("status","Không thể mở rà soát: "+err.message);}};card.append(reopen);
  }
  if(!lesson.lesson||!lesson.lesson.review){
   for(const choice of [{decision:"approve",label:"Duyệt hướng dẫn"},{decision:"reject",label:"Từ chối"},{decision:"request-more-evidence",label:"Yêu cầu thêm bằng chứng"}]){
    const b=safeText("button",choice.label,"secondary");
    b.disabled=choice.decision==="approve"&&!audit.eligibleForHumanReview;
    b.onclick=async()=>{const note=prompt("Ghi chú bắt buộc cho quyết định này:");if(!note||!note.trim())return;b.disabled=true;try{const current=await all(),target=current.find(x=>x.id===lesson.id);if(!target)throw Error("Không tìm thấy bài học.");const checked=window.UniversalBrainExperience.evaluateLessonProposal(target,current);if(choice.decision==="approve"&&!checked.eligibleForHumanReview)throw Error("Bằng chứng chưa đạt điều kiện duyệt.");const reviewed=window.UniversalBrainExperience.reviewLessonProposal(target,choice.decision,note);await put(reviewed);await refresh();say("status","Đã lưu quyết định duyệt. Nhãn sự thật vẫn là chưa kiểm chứng.");}catch(e){b.disabled=false;say("status","Không thể lưu quyết định: "+e.message);}};
    card.append(b);
   }
  }else card.append(safeText("p","Đã có quyết định: "+lesson.lesson.review.decision+" · "+lesson.lesson.review.reviewerNote,"muted"));
  host.append(card);
 }
 for(const proposal of summary.lessonProposals){
  const card=document.createElement("article");card.append(safeText("strong","Đề xuất mới · "+proposal.feedbackCount+" phản hồi"),safeText("p",proposal.prompt),safeText("p",proposal.incorrect+" chưa đúng · "+proposal.helpful+" hữu ích","muted"));
  const exists=rows.some(r=>r.id===proposal.id),button=safeText("button",exists?"Đã lưu bản nháp":"Lưu bài học để rà soát","secondary");button.disabled=exists;
  button.onclick=async()=>{button.disabled=true;try{const current=await all();if(!current.some(r=>r.id===proposal.id))await put(window.UniversalBrainExperience.createLessonProposal(proposal));await refresh();say("status","Đã lưu bài học đề xuất ở trạng thái chưa kiểm chứng. Ký ức và phản hồi gốc được giữ nguyên.");}catch(e){button.disabled=false;say("status","Không lưu được bài học: "+e.message);}};
  card.append(button);host.append(card);
 }
 if(!saved.length&&!summary.lessonProposals.length)host.append(safeText("p","Chưa đủ phản hồi tương tự để đề xuất bài học. Cần ít nhất hai lượt và tín hiệu chưa đúng nhiều hơn hữu ích.","hint"));
}
async function reviewKnowledgeRecord(record,decision,rows){
 if(!record||record.type!=="knowledge")throw Error("Chỉ rà soát bản ghi kiến thức.");
 const reviewer=prompt("Người rà soát (tên hoặc mã định danh):","Chủ dự án");
 if(!reviewer||!reviewer.trim())return;
 const note=prompt("Ghi chú: đã đối chiếu điều gì, nguồn nào hỗ trợ nội dung và giới hạn còn lại?","");
 if(!note||!note.trim())return;
 const labels={approve:"Đánh dấu đã rà soát (chưa đủ điều kiện huấn luyện)",verify:"Xác minh nội dung (chỉ chọn sau khi đã đối chiếu nguồn)", "needs-evidence":"Yêu cầu bổ sung bằng chứng",reject:"Từ chối bản ghi"};
 if(!confirm(labels[decision]+"? Hệ thống chỉ lưu khai báo của người rà soát, không tự xác minh sự thật."))return;
 const gate=window.UniversalBrainQualityGate;
 if(!gate)throw Error("Cổng kiểm định chưa tải.");
 const updated=gate.recordReview(record,decision,reviewer.trim(),note.trim(),Date.now());
 const audit=gate.assess(updated,rows);
 if(decision==="verify"&&!audit.verified)throw Error("Chưa thể xác minh: "+audit.issues.map(x=>x.detail).join(" "));
 await put(updated);await refresh();
 say("status",decision==="verify"?"Đã lưu xác nhận do con người khai báo. Đây không phải xác minh độc lập của hệ thống.": "Đã lưu quyết định rà soát; bản ghi gốc được giữ nguyên trong lịch sử.");
}

function render(rows){
 const q=$("searchInput").value.trim(),type=$("filterType").value,host=$("records");
 const visible=rows.filter(r=>(type==="all"||r.type===type)&&(!q||similarity(q,[r.title,r.content,r.evidence,r.source].join(" "))>0));
 host.replaceChildren();
 if(!visible.length)host.append(safeText("p","Chưa có bản ghi phù hợp.","hint"));
 else for(const r of visible){
  const card=document.createElement("article"),head=document.createElement("div");head.className="recordHead";
  head.append(safeText("strong",r.title||"(Không có tiêu đề)"),safeText("span",labels[r.type]||r.type,"tag"));
  card.append(head,safeText("p",r.content||""));
  if(r.evidence)card.append(safeText("p","Bằng chứng/nguồn: "+r.evidence,"muted"));
  if(r.type==="knowledge"){
   const gate=window.UniversalBrainQualityGate,assessment=gate?gate.assess(r,rows):null;
   const reviewBox=document.createElement("section");reviewBox.className="quality-review";
   reviewBox.append(safeText("strong","Kiểm định chất lượng: "+(assessment?assessment.proposedStatus:"chưa sẵn sàng")));
   if(assessment){
    const reasons=document.createElement("ul");
    const items=assessment.issues.map(x=>x.detail);
    assessment.checks.filter(x=>!x.passed).forEach(x=>items.push("Thiếu điều kiện: "+x.name));
    if(assessment.conflict)items.push("Có "+assessment.unresolvedContradictionCount+" cặp mâu thuẫn chưa giải thích được — cần đối chiếu thủ công.");
    if(assessment.contextualDifferenceCount)items.push(assessment.contextualDifferenceCount+" cặp có khác biệt ngữ cảnh được khai báo; khác biệt này không tự động bị coi là mâu thuẫn.");
    for(const candidate of (assessment.contextualDifferences||[]))for(const difference of (candidate.context&&candidate.context.differences||[]))items.push("Khác "+difference.dimension+": "+difference.a+" ↔ "+difference.b);
    if(!items.length)items.push("Đã đủ metadata cơ bản; chưa có xác minh sự thật tự động.");
    for(const item of [...new Set(items)])reasons.append(safeText("li",item));
    reviewBox.append(reasons,safeText("small",assessment.trainingEligible?"Đủ điều kiện huấn luyện theo khai báo rà soát của con người.":"Chưa đủ điều kiện huấn luyện. "+assessment.warning,"muted"));
   }
   if(Array.isArray(r.sourceRefs)&&r.sourceRefs.length){
    const sourceBox=document.createElement("div");sourceBox.append(safeText("strong","Nguồn tham khảo"));
    for(const source of r.sourceRefs){
     if(source&&typeof source.url==="string"&&/^https:\/\//i.test(source.url)){
      const link=safeText("a",source.title||source.url,"muted");link.href=source.url;link.target="_blank";link.rel="noopener noreferrer";sourceBox.append(link);
     }else sourceBox.append(safeText("span","Nguồn thiếu URL HTTPS hợp lệ — không được dùng làm căn cứ xác minh.","muted"));
     sourceBox.append(safeText("small",source&&source.reviewStatus==="content-verified"?" · Người rà soát đã khai báo đối chiếu":" · Chưa đối chiếu","muted"));
    }
    reviewBox.append(sourceBox);
   }
   if(r.qualityReview)reviewBox.append(safeText("small","Lần rà soát gần nhất: "+r.qualityReview.decision+" · "+r.qualityReview.reviewer+" · "+new Date(r.qualityReview.reviewedAt||Date.now()).toLocaleString("vi-VN"),"muted"));
   const actions=document.createElement("div");actions.className="actions";
   for(const [decision,label] of [["approve","Đã rà soát"],["verify","Xác minh nội dung"],["needs-evidence","Cần thêm bằng chứng"],["reject","Từ chối"]]){
    const button=safeText("button",label,"secondary");button.type="button";
    if(decision==="verify"&&assessment&&(!assessment.checks.every(x=>x.passed)||assessment.conflict))button.disabled=true;
    button.onclick=async()=>{button.disabled=true;try{await reviewKnowledgeRecord(r,decision,rows);}catch(e){say("status","Không lưu được rà soát: "+e.message);}finally{button.disabled=false;}};
    actions.append(button);
   }
   reviewBox.append(actions);card.append(reviewBox);
  }
  card.append(safeText("small",(confidence[r.confidence]||confidence.unverified)+" · "+new Date(r.createdAt||Date.now()).toLocaleString("vi-VN"),"muted"));
  const del=safeText("button","Xóa bản ghi","delete");del.onclick=async()=>{if(confirm("Xóa bản ghi này?")){try{await remove(r.id);await refresh();}catch(e){say("status","Không thể xóa: "+e.message);}}};
  card.append(del);host.append(card);
 }
 refreshPredictionPanel(rows);refreshConsolidationPanel(rows);refreshPracticePanel(rows);refreshBenchmarkPanel(rows);refreshExperiencePanel(rows);
}

function draftText(){return [$("recordTitle").value,$("recordContent").value,$("recordEvidence").value].join(" ").trim();}
function analyzeDraft(rows){
 const draft=draftText();
 if(!draft)return {ranked:[],duplicate:null,conflicts:[]};
 const ranked=rows.map(r=>({...r,match:similarity(draft,[r.title,r.content,r.evidence].join(" "))}))
  .filter(r=>r.match>=0.2).sort((x,y)=>y.match-x.match).slice(0,8);
 const duplicate=ranked.find(r=>r.match>=0.82)||null;
 const contrast=/(khong|sai|nguoc lai|trai voi|phan bac|mau thuan)/.test(normalize(draft));
 const conflicts=contrast?ranked.filter(r=>r.match>=0.34).slice(0,3):[];
 return {ranked,duplicate,conflicts};
}
function showDraftAnalysis(result){
 const out=$("learningResult");out.replaceChildren();out.classList.remove("empty");
 if(!result.ranked.length){out.append(safeText("p","Chưa có bản ghi liên quan đủ mức khớp từ khóa. Hệ thống không tự kết luận đây là kiến thức mới."));return;}
 if(result.duplicate)out.append(safeText("p","Có thể trùng với: "+(result.duplicate.title||result.duplicate.content)+" ("+Math.round(result.duplicate.match*100)+"%). Hãy kiểm tra trước khi lưu.","muted"));
 else out.append(safeText("p","Chưa phát hiện bản ghi trùng rõ rệt theo ngưỡng từ khóa.","muted"));
 out.append(safeText("p","Bản ghi liên quan:","muted"));
 for(const r of result.ranked.slice(0,5))out.append(safeText("p","• ["+(labels[r.type]||r.type)+"] "+(r.title||r.content)+" — khớp "+Math.round(r.match*100)+"%"));
 if(result.conflicts.length)out.append(safeText("p","Có dấu hiệu cần người dùng kiểm tra mâu thuẫn; đây chỉ là cảnh báo từ từ khóa, không phải kết luận: "+result.conflicts.map(r=>r.title||r.content).join("; "),"muted"));
 out.append(safeText("p","Độ khớp chỉ dựa trên từ khóa. Hệ thống không xác minh sự thật, không tự tăng độ tin cậy và chưa có suy luận ngữ nghĩa.","muted"));
}
$("analyzeBtn").onclick=async()=>{try{if(!draftText()){say("learningResult","Nhập nội dung trước khi phân tích.");return;}showDraftAnalysis(analyzeDraft(await all()));}catch(e){say("learningResult","Không thể phân tích: "+e.message);}};

$("saveBtn").onclick=async()=>{const button=$("saveBtn");const title=$("recordTitle").value.trim(),content=$("recordContent").value.trim();if(!content){say("saveStatus","Hãy nhập nội dung trước khi lưu.");return;}button.disabled=true;say("saveStatus","Đang lưu vào bộ nhớ…");try{const now=Date.now();const existing=await all();const draft=analyzeDraft(existing);const links=draft.ranked.filter(r=>r.match>=0.34).slice(0,5).map(r=>({id:r.id,relation:"related",score:Number(r.match.toFixed(3)),createdAt:now}));if(draft.conflicts.length)for(const r of draft.conflicts){const link=links.find(x=>x.id===r.id);if(link)link.relation="possible_conflict";else links.push({id:r.id,relation:"possible_conflict",score:Number(r.match.toFixed(3)),createdAt:now});}const type=$("recordType").value;const record={id:uid(),type,title,content,evidence:$("recordEvidence").value.trim(),confidence:type==="knowledge"?"unverified":$("recordConfidence").value,verificationState:"unverified",provenance:type==="knowledge"?{status:"user-submitted-not-content-verified",basis:"user-entry",reviewStatus:"unverified"}:undefined,qualityStatus:type==="knowledge"?"needs-review":undefined,source:"user",createdAt:now,updatedAt:now,schemaVersion:2,tags:[],links};await put(record);await refresh();$("recordTitle").value=$("recordContent").value=$("recordEvidence").value="";say("saveStatus","Đã lưu thành công; đã liên kết "+links.length+" bản ghi liên quan (nếu có). Mọi liên kết mâu thuẫn chỉ là cảnh báo cần kiểm tra.");say("learningResult","Bản ghi đã được lưu. Phân tích lần nữa sau khi nhập trải nghiệm tiếp theo.");}catch(e){say("saveStatus","LƯU THẤT BẠI: "+(e&&e.message?e.message:String(e))+". Dữ liệu nhập vẫn được giữ; hãy sao chép nội dung trước khi tải lại.");}finally{button.disabled=false;}};
$("thinkBtn").onclick=async()=>{
 const q=$("query").value.trim();if(!q){say("thinkResult","Nhập một vấn đề hoặc tình huống trước.");return;}
 try{
  const rows=await all(),cycle=window.UniversalBrainCycle?window.UniversalBrainCycle.run(q,rows,{limit:8}):null,result=cycle?cycle.cognition:window.UniversalBrainCore.process(q,rows,{limit:8});
  const out=$("thinkResult");out.classList.remove("empty");out.replaceChildren();
  out.append(safeText("p","Kết quả truy xuất có xếp hạng — điểm liên quan không phải xác suất đúng.","muted"));
  if(cycle){out.append(safeText("strong","Vòng nhận thức thống nhất · "+cycle.status));out.append(safeText("p","Các giai đoạn: "+cycle.stages.map(s=>s.name+" ("+s.status+")").join(" · "),"muted"));if(cycle.evidence)out.append(safeText("p","Rà soát bằng chứng: "+cycle.evidence.summary.withEvidence+"/"+cycle.evidence.summary.retrieved+" bản ghi có trường nguồn; "+cycle.evidence.summary.explicitConflictFlags+" cờ mâu thuẫn đã khai báo.","muted"));for(const action of cycle.nextActions)out.append(safeText("p","Bước tiếp theo: "+action,"muted"));}
  if(!result.retrieved.length)out.append(safeText("p","Chưa tìm thấy ký ức phù hợp."));
  for(const r of result.retrieved)out.append(safeText("p","• ["+(labels[r.type]||r.type)+"] "+(r.title||r.content)+" — "+Math.round(r.relevance*100)+"% · "+(r.type==="knowledge"?(r.epistemicStatus==="verified"&&r.usableAsEvidence?"ĐÃ QUA CỔNG KIỂM ĐỊNH":"CHƯA XÁC MINH"):confidence[r.confidence]||confidence.unverified)));
  if(result.associated.length){out.append(safeText("strong","Mở rộng qua liên kết"));for(const r of result.associated)out.append(safeText("p","↳ "+(r.title||r.content)+" · "+(r.association.relation||"related")));}
  out.append(safeText("strong","Phản tư"));out.append(safeText("p",result.reflection.conclusion));
  for(const gap of result.reflection.gaps)out.append(safeText("p","• "+gap,"muted"));
  if(result.curiosity.length){out.append(safeText("strong","Câu hỏi tò mò được đề xuất"));for(const question of result.curiosity)out.append(safeText("p","? "+question));}
  if(window.UniversalBrainPlanning){
   const draft=window.UniversalBrainPlanning.plan(q,rows);
   out.append(safeText("strong","Bản nháp kế hoạch (chưa thực thi)"));
   out.append(safeText("p","Mục tiêu: "+draft.goal));
   for(const step of draft.steps)out.append(safeText("p",(step.id==="execute"?"⛔ ":"• ")+step.title+" — "+step.purpose+" | Phê duyệt: "+step.approval));
   out.append(safeText("p","Rủi ro: "+draft.risks.join(" · "),"muted"));
   out.append(safeText("p",draft.warning,"muted"));
  }
  if(window.UniversalBrainWorld){
   const model=window.UniversalBrainWorld.analyze(q,rows);
   out.append(safeText("strong","Mô hình thế giới từ bộ nhớ"));
   out.append(safeText("p",model.world.summary.nodeCount+" nút · "+model.world.summary.edgeCount+" liên kết · "+model.world.summary.isolatedNodes+" nút cô lập. Đây là cấu trúc bộ nhớ, không phải mô hình đầy đủ của thế giới."));
   if(model.hypotheses.length){
    out.append(safeText("strong","Giả thuyết cần kiểm tra"));
    for(const h of model.hypotheses.slice(0,4)){
     out.append(safeText("p",h.statement));
     out.append(safeText("p",h.assessment.explanation+" Trạng thái: chưa xác định.","muted"));
     out.append(safeText("p","Kế hoạch: "+h.testPlan.join(" → "),"muted"));
    }
   }else out.append(safeText("p","Chưa đủ ký ức liên quan để hình thành giả thuyết có nguồn gốc."));
  }
 }catch(e){say("thinkResult","Không thể truy xuất bộ nhớ: "+e.message);}
};
$("savePredictionBtn").onclick=async()=>{const btn=$("savePredictionBtn");btn.disabled=true;try{const rec=window.UniversalBrainPrediction.createPrediction({id:uid(),goal:$("predictionGoal").value,expected:$("predictionExpected").value,criterion:$("predictionCriterion").value,category:$("predictionCategory").value,source:$("predictionSource").value});await put(rec);$("predictionGoal").value=$("predictionExpected").value=$("predictionCriterion").value=$("predictionSource").value="";await refresh();say("predictionStatus","Đã lưu dự đoán ở trạng thái chờ. Kết quả chưa được ghi trước.");}catch(e){say("predictionStatus","Không lưu được dự đoán: "+e.message);}finally{btn.disabled=false;}};
$("saveOutcomeBtn").onclick=async()=>{const btn=$("saveOutcomeBtn");btn.disabled=true;try{const rows=await all(),id=$("predictionSelect").value,p=rows.find(r=>r.id===id&&r.type==="prediction");if(!p)throw Error("Hãy chọn một dự đoán đang chờ.");if(rows.some(r=>r.type==="outcome"&&r.outcome&&r.outcome.predictionId===id))throw Error("Dự đoán này đã được đánh giá.");const rec=window.UniversalBrainPrediction.createOutcome({id:uid(),prediction:p,observed:$("observedOutcome").value,status:$("outcomeStatus").value,evidence:$("outcomeEvidence").value});await put(rec);$("observedOutcome").value=$("outcomeEvidence").value="";await refresh();say("predictionStatus","Đã lưu kết quả riêng và liên kết với dự đoán gốc.");}catch(e){say("predictionStatus","Không lưu được kết quả: "+e.message);}finally{btn.disabled=false;}};
$("searchInput").oninput=async()=>{try{render(await all());}catch(e){say("status","Lỗi đọc bộ nhớ: "+e.message);}};$("filterType").onchange=async()=>{try{render(await all());}catch(e){say("status","Lỗi đọc bộ nhớ: "+e.message);}};
$("exportBtn").onclick=async()=>{
 try{
  const records=await all();
  if(!window.UniversalBrainBackup)throw Error("Backup Engine chưa tải.");
  const passphrase=$("backupPassphrase")?$("backupPassphrase").value:"";
  const options={database:DB_NAME,schemaVersion:DB_VERSION,passphrase};
  const payload=passphrase?await window.UniversalBrainBackup.createEncryptedBackup(records,options):await window.UniversalBrainBackup.createBackup(records,options);
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download=(passphrase?"universal-brain-encrypted-backup-":"universal-brain-backup-")+new Date().toISOString().slice(0,10)+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  if($("backupPassphrase"))$("backupPassphrase").value="";
  say("status","Đã xuất "+records.length+" bản ghi"+(passphrase?" và mã hóa AES-256-GCM":" kèm SHA-256, không mã hóa")+". Hãy giữ mật khẩu riêng nếu đã mã hóa.");
 }catch(e){say("status","Không thể xuất bản sao lưu: "+e.message);}
};
$("importFile").onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 try{
  if(file.size>20*1024*1024)throw Error("File vượt giới hạn 20 MB.");
  if(!window.UniversalBrainBackup)throw Error("Backup Engine chưa tải.");
  let parsed=JSON.parse(await file.text());
  if(parsed&&parsed.encrypted){const passphrase=$("backupPassphrase")?$("backupPassphrase").value:"";if(!passphrase)throw Error("File backup được mã hóa. Hãy nhập mật khẩu trước khi khôi phục.");parsed=await window.UniversalBrainBackup.decryptBackup(parsed,passphrase);}
  const checked=await window.UniversalBrainBackup.validateBackup(parsed);
  const current=await all();
  const plan=window.UniversalBrainBackup.planImport(checked.records,current,DB_VERSION);
  if(!plan.added.length){say("status","Bản sao lưu hợp lệ; không có bản ghi mới. Đã bỏ qua "+plan.skippedExisting+" ID đã tồn tại.");return;}
  await putMany(plan.added);
  await refresh();
  const integrity=checked.integrity==="verified"?"SHA-256 hợp lệ": "bản sao lưu cũ không có checksum";
  say("status","Đã nhập an toàn "+plan.added.length+" bản ghi ("+integrity+"); bỏ qua "+plan.skippedExisting+" ID đã có. Dữ liệu hiện tại không bị ghi đè.");
  refreshStorageHealth();
 }catch(err){say("status","Không thể nhập JSON; không có bản ghi nào được thêm: "+err.message);}
 finally{e.target.value="";if($("backupPassphrase"))$("backupPassphrase").value="";}
};
async function seedStarterKnowledge(){
 const existing=await all();
 const existingIds=new Set(existing.map(record=>record.id));
 const now=Date.now();
 const rows=[
 ["knowledge","Universal Brain là gì","Universal Brain là kiến trúc phần mềm thử nghiệm gồm bộ nhớ thống nhất, mô-đun nhận thức và bộ điều hợp thiết bị. Chưa phải trí tuệ tổng quát hay hệ thống có ý thức.","Phạm vi dự án; cần kiểm thử thực tế."],
 ["knowledge","Một bộ não – nhiều cơ thể","Tách lõi nhận thức và dữ liệu khỏi lớp thiết bị. Điện thoại, máy tính và máy chủ là môi trường chạy khác nhau, cùng sử dụng một vòng đời dữ liệu.","Nguyên tắc kiến trúc dự án."],
 ["knowledge","Bộ nhớ thống nhất","Mỗi bản ghi cần ID ổn định, loại, nội dung, thời điểm, nguồn, độ tin cậy, trạng thái xác thực, thẻ và liên kết. Migration phải giữ dữ liệu cũ.","Đề xuất schema; cần kiểm thử."],
 ["knowledge","Dữ liệu không tự động là sự thật","Một bản ghi được lưu không có nghĩa là đúng. Phải giữ nguồn và mức xác thực; không biến giả thuyết thành sự thật chỉ vì được lặp lại.","Nguyên tắc quản trị tri thức."],
 ["knowledge","Vòng học từ trải nghiệm","Tiếp nhận đầu vào, lưu dấu vết, liên kết ký ức, tạo giả thuyết, kiểm tra bằng bằng chứng và cập nhật độ tin cậy. Thiếu kiểm chứng thì giữ trạng thái giả thuyết.","Mô hình quy trình đề xuất."],
 ["knowledge","Truy xuất ký ức","Cần xét mức liên quan, thời gian, nguồn và ngữ cảnh. Khớp từ khóa chỉ là tín hiệu tìm kiếm, không chứng minh tính đúng hoặc quan hệ nhân quả.","Giới hạn tìm kiếm từ khóa."],
 ["knowledge","Mô hình thế giới","Biểu diễn thực thể, trạng thái, quan hệ và quy luật giả định. Mỗi quan hệ cần nguồn và độ tin cậy; mô hình phải sửa được khi có bằng chứng mới.","Mục tiêu phát triển; chưa triển khai đầy đủ."],
 ["knowledge","Suy luận nhân quả","Tương quan không chứng minh nhân quả. Cần giả thuyết rõ, xét biến gây nhiễu, dữ liệu phù hợp và kiểm tra phản thực hoặc thử nghiệm khi khả thi.","Nguyên tắc phương pháp luận."],
 ["knowledge","Lập kế hoạch an toàn","Trước hành động cần xác định mục tiêu, điều kiện, rủi ro, quyền được cấp và cách hoàn tác. Hành động có tác động bên ngoài cần phê duyệt phù hợp.","Nguyên tắc an toàn."],
 ["knowledge","Tự đánh giá có kiểm soát","Đánh giá bằng bài kiểm thử lặp lại: độ chính xác, ổn định, truy xuất nguồn, chi phí và tỷ lệ lỗi. Không tự tuyên bố tiến bộ nếu chưa có benchmark.","Đề xuất đánh giá."],
 ["knowledge","Tiến hóa kiến trúc an toàn","Thay đổi phải qua sandbox, kiểm thử, benchmark, phê duyệt, triển khai có kiểm soát và rollback. Không tự ghi đè mã production.","Quy tắc phát triển bắt buộc."],
 ["knowledge","Bảo vệ dữ liệu","Cần sao lưu định kỳ, thử khôi phục, giới hạn quyền truy cập và không lưu mật khẩu hay khóa API trong bản ghi kiến thức thông thường.","Nguyên tắc bảo mật."],
 ["knowledge","Giới hạn GitHub Pages","GitHub Pages chỉ phục vụ nội dung tĩnh; không tự cung cấp backend, suy luận mô hình, tác vụ nền hoặc đồng bộ đám mây.","Giới hạn nền tảng."],
 ["knowledge","Giới hạn IndexedDB","Dữ liệu trình duyệt có thể bị xóa hoặc thu hồi. Không coi IndexedDB là bản sao lưu duy nhất; cần xuất JSON và lưu ngoài trình duyệt.","Khuyến nghị sao lưu."],
 ["knowledge","Quản lý tài nguyên thích nghi","Ưu tiên tác vụ theo mức cần thiết, giới hạn CPU/RAM/pin và hoãn việc không cấp thiết. Tối ưu không loại bỏ nhu cầu tính toán vật lý.","Mục tiêu tối ưu hóa."],
 ["reflection","Phân biệt dữ liệu thật và mô phỏng","Mọi nguồn phải gắn nhãn dữ liệu thật, thử nghiệm, mô phỏng hoặc suy diễn. Không trình bày dữ liệu mô phỏng như dữ liệu thực.","Quy tắc provenance."],
 ["reflection","Phân biệt lưu trữ và học","Lưu bản ghi chỉ chứng minh dữ liệu đã được lưu. Chỉ gọi là học khi có cơ chế truy xuất hoặc cập nhật biểu diễn/hành vi và có kiểm thử đo lường.","Tiêu chí đánh giá tiến bộ."],
 ["question","Đo lường việc học như thế nào?","Cần bài kiểm thử trước và sau, dữ liệu đánh giá độc lập và tiêu chí thành công định lượng; lưu kết quả để so sánh giữa phiên bản.","Câu hỏi nghiên cứu mở."],
 ["question","Khi nào giảm trọng số ký ức?","Cần chính sách xử lý thông tin lỗi thời, mâu thuẫn, trùng lặp hoặc bị bác bỏ, đồng thời giữ lịch sử nguồn gốc để kiểm toán.","Câu hỏi thiết kế bộ nhớ."],
 ["question","Phát hiện dữ liệu mô phỏng ra sao?","Ghi provenance gồm endpoint, thời điểm, môi trường/chain, trạng thái phản hồi, dấu hiệu mock và kiểm tra chéo. Thiếu bằng chứng thì đánh dấu chưa xác thực.","Câu hỏi kỹ thuật cần triển khai."]
 ];
 let added=0;
 for(const [type,title,content,evidence] of rows){
  const id="ub-starter-"+normalize(title).replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
  if(existingIds.has(id))continue;
  await put({id,type,title,content,evidence,confidence:"unverified",source:"starter-knowledge-pack",createdAt:now,updatedAt:now,schemaVersion:2,tags:["starter","foundational"],links:[]});
  added++;
 }
 return added;
}


async function runDiagnostics(){
 const out=$("diagnosticResult");out.replaceChildren();out.classList.remove("empty");
 const results=[];const check=(name,ok,detail)=>results.push({name,ok,detail});
 try{
  await ready();check("Kết nối IndexedDB",true,"Mở được "+DB_NAME+" · schema v"+DB_VERSION);
  const rows=await all();check("Đọc dữ liệu",true,rows.length+" bản ghi đọc được");
  const ids=new Set();let duplicateIds=0,missingContent=0,unknownTypes=0,invalidConfidence=0,brokenLinks=0;
  for(const r of rows){if(ids.has(r.id))duplicateIds++;ids.add(r.id);if(!String(r.content||"").trim())missingContent++;if(!labels[r.type])unknownTypes++;if(!confidence[r.confidence])invalidConfidence++;}
  for(const r of rows)for(const link of (Array.isArray(r.links)?r.links:[]))if(link&&link.id&&!ids.has(link.id))brokenLinks++;
  check("ID bản ghi",duplicateIds===0,duplicateIds?duplicateIds+" ID trùng":"Không phát hiện ID trùng");
  check("Nội dung",missingContent===0,missingContent?missingContent+" bản ghi thiếu nội dung":"Các bản ghi đều có nội dung");
  check("Loại và độ tin cậy",unknownTypes===0&&invalidConfidence===0,(unknownTypes+invalidConfidence)+" trường cần rà soát");
  check("Liên kết bộ nhớ",brokenLinks===0,brokenLinks?brokenLinks+" liên kết không tìm thấy đích":"Không phát hiện liên kết hỏng");
  if(window.UniversalBrainRetrieval){
   const retrieval=window.UniversalBrainRetrieval.selfTest();
   for(const item of retrieval)check("Truy xuất BM25 · "+item.name,item.ok,item.ok?"Đạt":"Không đạt");
  } else check("Truy xuất BM25",false,"Không tải được core/retrieval-engine.js");
  if(window.UniversalBrainCore){
   const cognitive=window.UniversalBrainCore.selfTest();
   for(const item of cognitive)check("Nhận thức · "+item.name,item.ok,item.ok?"Đạt":"Không đạt");
  } else check("Lõi nhận thức",false,"Không tải được core/cognitive-core.js");
  if(window.UniversalBrainLearning){
   const learning=window.UniversalBrainLearning.selfTest();
   for(const item of learning)check("Học tập · "+item.name,item.ok,item.ok?"Đạt":"Không đạt");
  } else check("Learning Engine",false,"Không tải được core/learning-engine.js");
  if(window.UniversalBrainWorld){
   const world=window.UniversalBrainWorld.selfTest();
   for(const item of world)check("Thế giới & giả thuyết · "+item.name,item.ok,item.ok?"Đạt":"Không đạt");
  } else check("World Model",false,"Không tải được core/world-model.js");
  if(window.UniversalBrainExperience){const exp=window.UniversalBrainExperience.selfTest();for(const item of exp)check("Vòng trải nghiệm · "+item.name,item.ok,item.ok?"Đạt":"Không đạt");}else check("Experience Loop",false,"Không tải được core/experience-loop.js");
  if(window.UniversalBrainPlanning){const planning=window.UniversalBrainPlanning.selfTest();for(const item of planning)check("Lập kế hoạch · "+item.name,item.ok,item.ok?"Đạt":"Không đạt");}else check("Planning Engine",false,"Không tải được core/planning-engine.js");
   if(window.UniversalBrainPrediction){const prediction=window.UniversalBrainPrediction.selfTest();for(const item of prediction)check("Dự đoán & đánh giá · "+item.name,item.ok,item.ok?"Đạt":"Không đạt");}else check("Prediction Engine",false,"Không tải được core/prediction-engine.js");
  if(window.UniversalBrainConsolidation){const consolidation=window.UniversalBrainConsolidation.selfTest();for(const item of consolidation)check("Củng cố trí nhớ · "+item.name,item.ok,item.ok?"Đạt":"Không đạt");}else check("Memory Consolidation Engine",false,"Không tải được core/memory-consolidation.js");
  if(window.UniversalBrainDistillation){const distillation=window.UniversalBrainDistillation.selfTest();for(const item of distillation)check("Chưng cất kiến thức · "+item.name,item.ok,item.ok?"Đạt":"Không đạt");}else check("Knowledge Distillation Engine",false,"Không tải được core/knowledge-distillation.js");
  if(window.UniversalBrainAssessment){const assessment=window.UniversalBrainAssessment.selfTest();for(const item of assessment)check("Luyện tập · "+item.name,item.ok,item.ok?"Đạt":"Không đạt");}else check("Assessment Engine",false,"Không tải được core/assessment-engine.js");
  if(window.UniversalBrainGraph){const graph=window.UniversalBrainGraph.selfTest();for(const item of graph)check("Đồ thị kiến thức · "+item.name,item.ok,item.ok?"Đạt":"Không đạt");}else check("Knowledge Graph Engine",false,"Không tải được core/knowledge-graph.js");
  if(window.UniversalBrainEvidence){const evidence=window.UniversalBrainEvidence.selfTest();for(const item of evidence)check("Bằng chứng · "+item.name,item.ok,item.ok?"Đạt":"Không đạt");}else check("Evidence Engine",false,"Không tải được core/evidence-engine.js");
  if(window.UniversalBrainCycle){const cycle=window.UniversalBrainCycle.selfTest();for(const item of cycle)check("Vòng nhận thức · "+item.name,item.ok,item.ok?"Đạt":"Không đạt");}else check("Cognitive Cycle",false,"Không tải được core/cognitive-cycle.js");
  if(window.UniversalBrainMetacognition){const meta=window.UniversalBrainMetacognition.selfTest();for(const item of meta)check("Siêu nhận thức · "+item.name,item.ok,item.ok?"Đạt":"Không đạt");}else check("Metacognition Engine",false,"Không tải được core/metacognition-engine.js");
  if(window.UniversalBrainPlatform){const platform=window.UniversalBrainPlatform.selfTest();for(const item of platform)check("Thích nghi thiết bị · "+item.name,item.ok,item.ok?"Đạt":"Không đạt");}else check("Platform Adapter",false,"Không tải được core/platform-adapter.js");
  if(window.UniversalBrainBenchmark){const benchmark=window.UniversalBrainBenchmark.selfTest();for(const item of benchmark)check("Benchmark · "+item.name,item.ok,item.ok?"Đạt":"Không đạt");}else check("Benchmark Engine",false,"Không tải được core/benchmark-engine.js");
  if(window.UniversalBrainCycleAudit){const auditTests=window.UniversalBrainCycleAudit.selfTest();for(const item of auditTests)check("Kiểm toán vòng nhận thức · "+item.name,item.ok,item.ok?"Đạt":"Không đạt");const auditRows=await all(),auditCycle=window.UniversalBrainCycle.run("kiểm tra bộ nhớ và trải nghiệm",auditRows,{limit:6}),audit=window.UniversalBrainCycleAudit.audit(auditRows,auditCycle);for(const item of audit.checks)check("Luồng dữ liệu · "+item.name,item.ok,item.detail);}else check("Kiểm toán vòng nhận thức",false,"Không tải được core/cycle-audit.js");
  const testId="ub-diagnostic-"+uid(),now=Date.now();
  try{await put({id:testId,type:"memory",title:"Diagnostic temporary record",content:"Temporary read write test",confidence:"unverified",createdAt:now,updatedAt:now,schemaVersion:DB_VERSION,source:"diagnostic"});const got=await transact("readonly",s=>s.get(testId));check("Ghi và đọc thử",!!got&&got.id===testId,got?"Ghi/đọc thành công":"Không đọc lại được bản ghi thử");}
  finally{await remove(testId);}
  check("Xóa bản ghi thử",true,"Đã dọn bản ghi kiểm tra tạm");
  check("Giới hạn chế độ cục bộ",true,"Truy xuất theo từ khóa; chưa có mô hình AI tích hợp hoặc xác minh sự thật độc lập.");
 }catch(e){check("Kiểm tra hệ thống",false,e&&e.message?e.message:String(e));}
 for(const r of results){const p=document.createElement("p");p.textContent=(r.ok?"✓ ":"✕ ")+r.name+" — "+r.detail;p.className=r.ok?"diag-ok":"diag-bad";out.append(p);}
 const passed=results.filter(r=>r.ok).length;const summary=document.createElement("strong");summary.textContent="Kết quả: "+passed+"/"+results.length+" mục đạt.";out.prepend(summary);
}
async function importKnowledgePackage(){
 if(!window.UniversalBrainDistillation)throw Error("Knowledge Distillation Engine chưa tải.");
 const response=await fetch("knowledge/seed-foundations-v1.json",{cache:"no-store"});if(!response.ok)throw Error("Không tải được gói kiến thức (HTTP "+response.status+").");
 const pkg=await response.json(),before=await all(),result=window.UniversalBrainDistillation.distill(pkg,before,Date.now());
 for(const record of result.added)await put(record);
 const existingById=new Map(before.map(r=>[r.id,r]));let sourceMetadataPatched=0;
 // Never overwrite an existing record with seed provenance. Add a separate, reviewable candidate.
 for(const fresh of result.records.filter(r=>r.type==="knowledge"&&r.sourceRefs&&r.sourceRefs.length)){
  const old=existingById.get(fresh.id);
  if(old&&(!Array.isArray(old.sourceRefs)||!old.sourceRefs.length)){
   const candidate={...fresh,id:fresh.id+"-source-candidate",title:"Bổ sung nguồn cần rà soát: "+fresh.title,derivedFromId:old.id,qualityStatus:"needs-review",confidence:"unverified",verificationState:"unverified",createdAt:Date.now(),updatedAt:Date.now(),tags:[...(fresh.tags||[]),"source-metadata-candidate"]};
   if(!existingById.has(candidate.id)){await put(candidate);sourceMetadataPatched++;}
  }
 }
 await refresh();
 const message="Nạp mới "+result.added.filter(r=>r.type==="knowledge").length+" kiến thức; cập nhật nguồn tham khảo cho "+sourceMetadataPatched+" bản ghi cũ; "+result.added.filter(r=>r.type==="question").length+" câu hỏi mới; bỏ qua "+result.skipped+" bản ghi đã có.";
 say("distillationStatus",message+" "+result.sourceAudit.itemsWithReferences+"/"+result.knowledgeCount+" mục có liên kết tham khảo; nội dung vẫn CHƯA KIỂM CHỨNG.");
 const box=$("distillationOverview");if(box)box.textContent="Gói: "+pkg.title+" · "+result.knowledgeCount+" kiến thức · "+result.assessmentCount+" câu hỏi · "+result.sourceAudit.itemsWithReferences+" mục có nguồn tham khảo · 0 mục tự xác minh · Bản ghi mới: "+result.added.length;
 return {...result,sourceMetadataPatched};
}
$("distillStarterBtn").onclick=async()=>{const btn=$("distillStarterBtn");btn.disabled=true;say("distillationStatus","Đang nạp và kiểm tra gói kiến thức…");try{await importKnowledgePackage();}catch(e){say("distillationStatus","Nạp thất bại: "+e.message);}finally{btn.disabled=false;}};
$("scanConsolidationBtn").onclick=async()=>{const btn=$("scanConsolidationBtn");btn.disabled=true;say("consolidationStatus","Đang rà soát bản ghi…");try{const rows=await all(),limits=window.UniversalBrainPlatform?window.UniversalBrainPlatform.profile(window).limits:{},report=window.UniversalBrainConsolidation.propose(rows,Date.now(),{maxDocuments:limits.maxConsolidationDocuments,maxCandidatePairs:limits.maxCandidatePairs}),found=report.proposals,existing=new Set(rows.filter(r=>r.type==="consolidation").map(r=>r.id));let added=0;for(const p of found)if(!existing.has(p.id)){await put(p);added++;}await refresh();say("consolidationStatus","Đã rà soát "+report.stats.recordsConsidered+" bản ghi; kiểm tra "+report.stats.duplicateCandidatesChecked+" cặp ứng viên; thêm "+added+" đề xuất (trùng: "+report.stats.duplicateMatches+", đến hạn ôn: "+report.stats.spacedReviewsDue+"). "+(report.stats.truncated?"Đã giới hạn khối lượng theo thiết bị. ":"")+"Không tự gộp hoặc xóa ký ức.");}catch(e){say("consolidationStatus","Quét thất bại: "+e.message);}finally{btn.disabled=false;}};

let currentPracticeQuestion=null;
function refreshPracticePanel(rows){
 if(!window.UniversalBrainAssessment)return;
 const summary=window.UniversalBrainAssessment.summarize(rows),box=$("practiceSummary");
 if(box){box.replaceChildren();box.append(safeText("p","Lượt luyện tập: "+summary.attempts+" · Câu trong giáo trình: "+summary.questionsAvailable+" · Câu đã thử: "+summary.questionsPracticed));box.append(safeText("p","Đã nắm theo tự đánh giá: "+summary.mastered+" · Cần ôn: "+summary.needsReview+" · Đến hạn: "+summary.due));box.append(safeText("p",summary.warning,"muted"));}
 if(!currentPracticeQuestion||!rows.some(r=>r.id===currentPracticeQuestion.id&&r.type==="question"))showNextPracticeQuestion(rows);
}
function showNextPracticeQuestion(rows){
 const data=rows||[];currentPracticeQuestion=window.UniversalBrainAssessment?window.UniversalBrainAssessment.nextQuestion(data):null;
 const host=$("practiceQuestion");if(!host)return;host.replaceChildren();
 if(!currentPracticeQuestion){host.append(safeText("p","Chưa có câu hỏi hợp lệ. Hãy nạp gói kiến thức nền tảng trước.","hint"));return;}
 host.append(safeText("small","Câu hỏi · "+currentPracticeQuestion.title,"muted"),safeText("p",currentPracticeQuestion.question));
 $("practiceAnswer").value="";say("practiceStatus","Số lượt đã thử: "+currentPracticeQuestion.attempts+" · Lý do chọn: "+({ "new-question":"Câu mới","user-requested-review":"Bạn đã yêu cầu ôn lại","uncertain-answer":"Câu trả lời trước chưa chắc","low-coverage":"Thiếu ý theo tín hiệu từ khóa","scheduled-review":"Đến lịch ôn"}[currentPracticeQuestion.selectionReason]||"Lịch ôn thích ứng")+".");
}
$("nextPracticeBtn").onclick=async()=>{try{showNextPracticeQuestion(await all());}catch(e){say("practiceStatus","Không tải được câu hỏi: "+e.message);}};
$("submitPracticeBtn").onclick=async()=>{
 const btn=$("submitPracticeBtn");if(!currentPracticeQuestion){say("practiceStatus","Chưa có câu hỏi để làm.");return;}
 btn.disabled=true;
 try{
  const answer=$("practiceAnswer").value.trim();if(!answer)throw Error("Hãy nhập câu trả lời trước.");
  const historyRows=await all();const record=window.UniversalBrainAssessment.createAttempt({id:uid(),questionId:currentPracticeQuestion.id,question:currentPracticeQuestion.question,answer,expectedAnswer:currentPracticeQuestion.expectedAnswer,knowledgeId:currentPracticeQuestion.knowledgeId,selfRating:$("practiceSelfRating").value,history:historyRows.filter(r=>r.type==="assessment")});
  await put(record);const score=Math.round(record.coverage*100);
  const host=$("practiceQuestion");host.replaceChildren(safeText("small","Đã lưu lượt luyện tập · Bao phủ từ khóa "+score+"%","muted"),safeText("p","Câu hỏi: "+currentPracticeQuestion.question),safeText("p","Đáp án tham chiếu: "+currentPracticeQuestion.expectedAnswer),safeText("p","Mức tự đánh giá: "+({understood:"Đã hiểu",review:"Cần ôn tập",unsure:"Chưa chắc"}[record.selfRating]||"Chưa rõ")),safeText("p","Lưu ý: "+record.assessment.warning,"muted"));
  await refresh();say("practiceStatus","Đã lưu. Lịch ôn gợi ý tiếp theo: "+new Date(record.nextReviewAt).toLocaleString("vi-VN")+". Tín hiệu từ khóa và tự đánh giá không chứng minh đã hiểu.");
 }catch(e){say("practiceStatus","Chưa lưu được: "+e.message);}finally{btn.disabled=false;}
};
$("saveCapabilityBtn").onclick=async()=>{
 const btn=$("saveCapabilityBtn");if(!currentPracticeQuestion){say("capabilityStatus","Chưa có câu hỏi. Hãy nạp kiến thức nền tảng và chọn câu hỏi trước.");return;}
 btn.disabled=true;
 try{
  const answer=$("practiceAnswer").value.trim();if(!answer)throw Error("Hãy nhập câu trả lời trước khi lưu đánh giá năng lực.");
  const record=window.UniversalBrainAssessment.createCapabilityAttempt({id:uid(),question:currentPracticeQuestion,level:$("capabilityLevel").value,scenario:$("capabilityScenario").value,answer,expectedAnswer:currentPracticeQuestion.expectedAnswer,knowledgeId:currentPracticeQuestion.knowledgeId});
  await put(record);
  const host=$("practiceQuestion");host.append(safeText("p","Đã lưu đánh giá cấp độ "+record.level+" · "+record.rubric.length+" tiêu chí chờ người đánh giá.","muted"));
  await refresh();say("capabilityStatus","Đã lưu riêng đánh giá "+record.title+". Không tự chấm đúng/sai; rubric và câu trả lời được giữ để rà soát.");
 }catch(e){say("capabilityStatus","Chưa lưu được: "+e.message);}finally{btn.disabled=false;}
};
$("buildKnowledgeGraphBtn").onclick=async()=>{
 const btn=$("buildKnowledgeGraphBtn"),host=$("knowledgeGraphResult");btn.disabled=true;host.replaceChildren();
 try{
  const rows=await all(),limits=window.UniversalBrainPlatform?window.UniversalBrainPlatform.profile(window).limits:{maxGraphNodes:80,maxCandidatePairs:3500},g=window.UniversalBrainGraph.build(rows,{maxKnowledgeNodes:limits.maxGraphNodes,maxQuestionNodes:limits.maxGraphNodes*3,maxCandidatePairs:limits.maxCandidatePairs}),s=g.summary;
  host.append(safeText("p","Nút kiến thức: "+s.knowledge+"/"+s.totalKnowledge+" · Câu hỏi: "+s.questions+"/"+s.totalQuestions+" · Lĩnh vực: "+s.domains+" · Liên kết tường minh: "+s.explicitEdges+" · Gợi ý liên lĩnh vực: "+s.crossDomainCandidates));
  const audit=g.auditSummary;
  host.append(safeText("strong","Kiểm toán độ bao phủ kiến thức"));
  if(g.truncated)host.append(safeText("p","Đồ thị đã giới hạn theo ngân sách thiết bị; dữ liệu gốc không bị cắt hoặc xóa. Có thể tăng ngân sách khi chạy trên phần cứng mạnh hơn.","muted"));
  host.append(safeText("p","Vấn đề cần rà soát: "+audit.issues+" · Thiếu tiền đề: "+audit.unresolvedPrerequisites+" · Thiếu nguồn: "+audit.missingProvenance+" · Thiếu câu hỏi: "+audit.missingAssessment+" · Kiến thức cô lập: "+audit.isolatedKnowledge));
  for(const issue of g.audits.slice(0,30))host.append(safeText("p","["+issue.kind+"] "+issue.title+" — "+issue.detail,"muted"));
  if(g.audits.length>30)host.append(safeText("p","Còn "+(g.audits.length-30)+" vấn đề chưa hiển thị; dữ liệu gốc không bị thay đổi.","muted"));
  const domains=new Map();for(const n of g.nodes.filter(x=>x.kind==="knowledge"))domains.set(n.domain,(domains.get(n.domain)||0)+1);
  host.append(safeText("strong","Phân bố theo lĩnh vực"));for(const [domain,count] of domains)host.append(safeText("p",domain+": "+count+" mục"));
  host.append(safeText("strong","Các liên kết tiền đề đã khai báo"));const pre=g.edges.filter(e=>e.relation==="prerequisite");
  if(!pre.length)host.append(safeText("p","Chưa tìm thấy tiền đề khớp tên với kiến thức hiện có.","muted"));
  for(const e of pre.slice(0,20)){const a=g.nodes.find(n=>n.id===e.from),b=g.nodes.find(n=>n.id===e.to);host.append(safeText("p",(a?a.title:e.from)+" → "+(b?b.title:e.to),"muted"));}
  host.append(safeText("strong","Gợi ý kết nối liên lĩnh vực cần rà soát"));for(const c of g.candidates.slice(0,12)){const a=g.nodes.find(n=>n.id===c.from),b=g.nodes.find(n=>n.id===c.to);host.append(safeText("p",(a?a.title:c.from)+" ↔ "+(b?b.title:c.to)+" · khớp từ khóa "+Math.round(c.score*100)+"% · CHƯA XÁC NHẬN","muted"));}
  host.append(safeText("p",g.warning,"muted"));say("practiceStatus","Đã phân tích đồ thị từ bộ nhớ hiện có; không thay đổi dữ liệu.");
 }catch(e){host.append(safeText("p","Không thể phân tích: "+e.message));}finally{btn.disabled=false;}
};


async function runCapabilityBenchmark(){
 const btn=$("runBenchmarkBtn"),host=$("benchmarkResults");
 if(!window.UniversalBrainBenchmark){say("benchmarkStatus","Benchmark Engine chưa tải.");return;}
 btn.disabled=true;host.replaceChildren();say("benchmarkStatus","Đang chạy 12 bài kiểm tra cục bộ…");
 try{
  const allRows=await all(),rows=allRows.filter(r=>!["conversation","benchmark_run","assessment","outcome"].includes(r.type));
  const suite=window.UniversalBrainBenchmark.suite,results=[];
  for(const category of suite.categories)for(const item of category.items){
   let response="";try{response=localReply(item.prompt,rows);}catch(e){response="Không tạo được phản hồi cục bộ: "+e.message;}
   const evaluated=window.UniversalBrainBenchmark.evaluateResponse(item,response);
   results.push({id:item.id,category:category.id,categoryLabel:category.label,prompt:item.prompt,response,referenceAnswer:item.referenceAnswer,reviewRubric:item.reviewRubric,score:evaluated.score,status:evaluated.status,matched:evaluated.matched||[],missing:evaluated.missing||[],signal:evaluated.signal||"not-evaluated",warning:evaluated.warning,humanReview:null});
  }
  const summary=window.UniversalBrainBenchmark.summarize(results),now=Date.now();
  const record={id:"ub-benchmark-"+now+"-"+uid(),type:"benchmark_run",title:"Benchmark cục bộ "+new Date(now).toLocaleString("vi-VN"),content:"Đánh giá "+summary.evaluated+"/"+summary.total+" bài; bao phủ từ khóa trung bình "+(summary.meanCoverage===null?"chưa có":Math.round(summary.meanCoverage*100)+"%")+".",summary,results,mode:"local-heuristic",suiteId:suite.id,suiteVersion:suite.version,confidence:"unverified",source:"benchmark-engine-v1.1.0",createdAt:now,updatedAt:now,schemaVersion:DB_VERSION,links:[]};
  await put(record);renderBenchmarkRecord(record,host);say("benchmarkStatus","Đã lưu lượt benchmark cùng đáp án tham chiếu và rubric. Hãy tự rà soát từng bài; không có máy chấm ngữ nghĩa tự động.");
  await refresh();
 }catch(e){say("benchmarkStatus","Benchmark thất bại: "+e.message);}
 finally{btn.disabled=false;}
}
$("runBenchmarkBtn").onclick=runCapabilityBenchmark;

$("diagnoseBtn").onclick=runDiagnostics;

(async()=>{try{await ready();const added=await seedStarterKnowledge();await refresh();try{await importKnowledgePackage();}catch(distillError){say("distillationStatus","Chưa tự nạp được gói kiến thức: "+distillError.message+"; bạn có thể thử nút nạp khi có mạng.");}await runDiagnostics();say("status",added?"Đã tự nạp "+added+" kiến thức nền tảng ban đầu vào bộ nhớ. Bộ chưng cất cũng đã tự chạy nếu có mạng. DB: "+DB_NAME+" · schema v2.":"Đã kiểm tra bộ nhớ hiện có; dữ liệu cũ không bị ghi đè. Bộ chưng cất tự nạp nội dung mới nếu có mạng. DB: "+DB_NAME+" · schema v2.");}catch(e){say("status","LỖI MỞ BỘ NHỚ: "+e.message);say("saveStatus","Chưa kết nối được cơ sở dữ liệu: "+e.message);}})();

/* Secure remote model gateway. API secrets remain on the backend. */
const AI_ENDPOINT_KEY = "ub-ai-endpoint";
const AI_TOKEN_KEY = "ub-ai-access-token";
function getAiEndpoint(){ return (storageGet("localStorage",AI_ENDPOINT_KEY) || "").trim(); }
function initAiSettings(){
  const field=$("aiEndpoint"), saved=getAiEndpoint();
  if(field) field.value=saved;
  $("aiAccessToken").value=storageGet("sessionStorage",AI_TOKEN_KEY)||"";
  if(saved) say("aiConnectionStatus","Đã lưu backend. Gửi tin nhắn để kiểm tra kết nối.");
  $("saveAiEndpoint").onclick=()=>{
    let value=field.value.trim();
    while(value.endsWith("/")) value=value.slice(0,-1);
    let valid=false;
    try { const parsed=new URL(value); valid=parsed.protocol==="https:" && parsed.pathname==="/api/chat" && !parsed.search && !parsed.hash; } catch {}
    if(value&&!valid){ say("aiConnectionStatus","Địa chỉ phải có dạng https://ten-du-an.vercel.app/api/chat"); return; }
    const token=$("aiAccessToken").value.trim();
    if(value&&!token){ say("aiConnectionStatus","Hãy nhập mã truy cập trùng với UB_ACCESS_TOKEN trên Vercel."); return; }
    if(value){ storageSet("localStorage",AI_ENDPOINT_KEY,value); storageSet("sessionStorage",AI_TOKEN_KEY,token); }
    else { storageRemove("localStorage",AI_ENDPOINT_KEY); storageRemove("sessionStorage",AI_TOKEN_KEY); }
    say("aiConnectionStatus",value?"Đã lưu cấu hình backend trên thiết bị.":"Đã xóa cấu hình backend.");
  };
 const checkButton=$("checkAiBackend");if(checkButton)checkButton.onclick=checkBackendHealth;
}

async function checkBackendHealth(){
 const button=$("checkAiBackend");if(button)button.disabled=true;
 try{
  const endpoint=getAiEndpoint(),token=storageGet("sessionStorage",AI_TOKEN_KEY)||"";
  if(!endpoint)throw Error("Hãy lưu địa chỉ backend trước.");
  if(!token)throw Error("Thiếu mã truy cập trong phiên này. Hãy nhập lại mã backend rồi lưu.");
  const url=new URL(endpoint);url.pathname=url.pathname.replace(/\/api\/chat$/,"/api/health");url.search="";url.hash="";
  const response=await fetch(url.toString(),{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+token},body:"{}"});
  const data=await response.json().catch(()=>({}));
  const names={accessToken:"Mã truy cập",modelApiKey:"Khóa mô hình",modelName:"Tên mô hình",redisUrl:"Địa chỉ Redis",redisToken:"Mã Redis",redisReachable:"Kết nối Redis",modelReachable:"Kết nối mô hình"};
  const status=Object.entries(data.checks||{}).map(([key,value])=>(value?"✓ ":"✕ ")+(names[key]||key)).join(" · ");
  say("aiConnectionStatus",(data.ready?"Backend hoạt động đầy đủ. ":"Backend chưa sẵn sàng. ")+(status||data.error||"Không nhận được kết quả kiểm tra.")+" "+(data.note||""));
  if(!response.ok&&!data.checks)throw Error(data.error||("HTTP "+response.status));
 }catch(e){say("aiConnectionStatus","Kiểm tra backend thất bại: "+e.message);}
 finally{if(button)button.disabled=false;}
}

async function callRemoteModel(query,rows,integrated){
  const endpoint=getAiEndpoint();
  if(!endpoint) return null;
  integrated=integrated||(window.UniversalBrainRuntime?window.UniversalBrainRuntime.think(query,rows,{limit:12,environment:window}):null);
  const limits=window.UniversalBrainPlatform?window.UniversalBrainPlatform.profile(window).limits:{maxCandidates:3500};
  const ranked=integrated?integrated.cycle.cognition.retrieved:(window.UniversalBrainRetrieval?window.UniversalBrainRetrieval.retrieve(query,rows,{limit:12,maxCandidates:limits.maxCandidates}):rows.filter(r=>r.type!=="conversation").map(r=>({...r,relevance:similarity(query,[r.title,r.content,r.evidence].join(" "))})).filter(r=>r.relevance>=0.12).sort((a,b)=>b.relevance-a.relevance).slice(0,12));
  const memory=ranked.map(r=>({type:r.type,title:r.title,content:r.content,evidence:r.evidence,confidence:r.confidence,source:r.source,relevance:r.relevance}));
  const history=(await all()).filter(r=>r.type==="conversation"&&r.threadId===currentThread)
    .sort((a,b)=>a.createdAt-b.createdAt).slice(-17,-1)
    .map(r=>({role:r.role,content:r.content}));
  const token=storageGet("sessionStorage",AI_TOKEN_KEY)||"";
  const response=await fetch(endpoint,{
    method:"POST",
    headers:{"Content-Type":"application/json","Authorization":"Bearer "+token},
    body:JSON.stringify({message:query,history,memory})
  });
  let data={}; try{data=await response.json();}catch{}
  if(!response.ok) throw Error(data.error||("Backend trả về HTTP "+response.status));
  if(typeof data.reply!=="string"||!data.reply.trim()) throw Error("Backend không trả về nội dung phản hồi hợp lệ.");
  return data.reply;
}
try{initAiSettings();}catch(error){say("aiConnectionStatus","Không khởi tạo được cấu hình AI: "+error.message);}
if($("syncNowBtn"))$("syncNowBtn").onclick=syncNow;

// Installable/offline shell. User records remain in the same on-device IndexedDB.
async function refreshStorageHealth(){
 const host=$("storageHealth"),device=$("deviceProfile"),platform=window.UniversalBrainPlatform;
 if(!platform){if(host)host.textContent="Không tải được bộ điều hợp thiết bị; hãy sao lưu JSON định kỳ.";return;}
 const profile=platform.profile(window),health=await platform.storageHealth(window);
 const runtime=window.UniversalBrainRuntime?window.UniversalBrainRuntime.status(await all()):null;
 if(device)device.textContent="Bộ điều phối: "+(runtime?(runtime.modules.length-runtime.missingModules.length)+"/"+runtime.modules.length+" mô-đun đã nạp":"chưa khả dụng")+" · Chế độ xử lý: "+profile.tier+" ("+profile.profileReason+") · CPU trình duyệt báo cáo: "+profile.logicalCores+" lõi · RAM trình duyệt công bố: "+(profile.memoryGiB?profile.memoryGiB+" GiB":"không công bố")+" · Ngân sách truy xuất: "+profile.limits.maxCandidates+" bản ghi · Đồ thị: "+profile.limits.maxGraphNodes+" nút · Củng cố: "+profile.limits.maxConsolidationDocuments+" mục · Dữ liệu: IndexedDB cục bộ · Đồng bộ nhiều thiết bị: chỉ khi backend được cấu hình. "+profile.warning;
 if(!host)return;
 if(!health.supported){host.textContent=health.warning;return;}
 const mb=n=>Number.isFinite(n)?(n/1024/1024).toFixed(1)+" MB":"không rõ";
 host.textContent=(health.persistent===true?"Lưu trữ persistent đã được cấp":health.persistent===false?"Lưu trữ persistent chưa được cấp":"Không xác định trạng thái persistent")+" · Đang dùng "+mb(health.usage)+" / "+mb(health.quota)+". "+health.warning;
}

async function syncNamespace(passphrase){
 if(!window.crypto||!window.crypto.subtle)throw Error("Thiết bị không hỗ trợ Web Crypto.");
 const bytes=new TextEncoder().encode("UniversalBrainSync/v1\u0000"+passphrase);
 const digest=await window.crypto.subtle.digest("SHA-256",bytes);
 return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
}
function syncApiUrl(){
 const endpoint=getAiEndpoint();if(!endpoint)throw Error("Cần lưu địa chỉ backend trước.");
 const url=new URL(endpoint);if(!/\/api\/chat$/.test(url.pathname))throw Error("Địa chỉ backend phải kết thúc bằng /api/chat.");
 url.pathname=url.pathname.replace(/\/api\/chat$/,"/api/sync");url.search="";url.hash="";return url.toString();
}
async function syncRequest(url,token,body){
 const response=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+token},body:JSON.stringify(body)});
 const data=await response.json().catch(()=>({}));
 if(!response.ok){const error=Error(data.error||("Lỗi đồng bộ HTTP "+response.status));error.status=response.status;error.currentVersion=data.currentVersion;throw error;}
 return data;
}
async function mergeSyncRecords(localRows,remoteRows){
 const local=Array.isArray(localRows)?localRows:[],remote=Array.isArray(remoteRows)?remoteRows:[];
 const merged=new Map(remote.map(r=>[r.id,r])),conflicts=[];
 for(const localRecord of local){
  const remoteRecord=merged.get(localRecord.id);
  if(!remoteRecord){merged.set(localRecord.id,localRecord);continue;}
  const localHash=await window.UniversalBrainBackup.sha256(localRecord),remoteHash=await window.UniversalBrainBackup.sha256(remoteRecord);
  if(localHash===remoteHash)continue;
  const localTime=Number(localRecord.updatedAt||localRecord.createdAt||0),remoteTime=Number(remoteRecord.updatedAt||remoteRecord.createdAt||0);
  const winner=localTime>remoteTime?localRecord:remoteTime>localTime?remoteRecord:(localHash.localeCompare(remoteHash)<=0?localRecord:remoteRecord);
  merged.set(localRecord.id,winner);
  const variants=[{hash:localHash,record:localRecord},{hash:remoteHash,record:remoteRecord}].sort((a,b)=>a.hash.localeCompare(b.hash));
  const conflictId="ub-sync-conflict-"+(await window.UniversalBrainBackup.sha256({id:localRecord.id,variantHashes:variants.map(v=>v.hash)})).slice(0,40);
  const baseTitle=String([localRecord.title,remoteRecord.title].filter(Boolean).sort()[0]||localRecord.id).slice(0,140);
  const stableTime=Math.max(localTime,remoteTime);
  const conflict={id:conflictId,type:"reflection",title:"Xung đột đồng bộ cần rà soát: "+baseTitle,
   content:"Hai thiết bị đã sửa cùng một bản ghi với nội dung khác nhau. Bản có updatedAt mới hơn được giữ trong ID gốc; nếu thời điểm bằng nhau, chọn theo mã nội dung ổn định. Hai phiên bản đầy đủ được lưu để so sánh. Không tự kết luận phiên bản nào đúng.",
   confidence:"unverified",verificationState:"unverified",source:"multi-device-sync-conflict",conflictOf:localRecord.id,
   conflictVariants:{versionA:variants[0].record,versionB:variants[1].record},createdAt:stableTime,updatedAt:stableTime,schemaVersion:DB_VERSION,links:[{id:localRecord.id,relation:"possible_conflict"}]};
  merged.set(conflictId,conflict);conflicts.push(conflictId);
 }
 const rows=[...merged.values()].sort((a,b)=>(a.createdAt||0)-(b.createdAt||0));
 return {records:rows,conflicts,localCount:local.length,remoteCount:remote.length};
}
async function syncNow(){
 const button=$("syncNowBtn"),field=$("syncPassphrase");if(button)button.disabled=true;
 try{
  const passphrase=String(field&&field.value||"");
  if(passphrase.length<20)throw Error("Mật khẩu đồng bộ phải có ít nhất 20 ký tự. Không dùng lại mật khẩu tài khoản.");
  const url=syncApiUrl(),token=storageGet("sessionStorage",AI_TOKEN_KEY)||"";
  if(!token)throw Error("Thiếu mã truy cập backend trong phiên này. Hãy lưu lại trong mục Kết nối mô hình AI.");
  if(!window.UniversalBrainBackup)throw Error("Backup Engine chưa tải.");
  const syncId=await syncNamespace(passphrase),localRows=await all();
  if(localRows.length>10000)throw Error("Vượt giới hạn 10.000 bản ghi của đồng bộ.");
  let attempt=0;
  while(attempt<3){
   attempt++;
   const remote=await syncRequest(url,token,{action:"get",syncId});
   const version=Number(remote.version)||0;let remoteRows=[];
   if(remote.payload){
    const decoded=await window.UniversalBrainBackup.decryptBackup(remote.payload,passphrase);
    remoteRows=(await window.UniversalBrainBackup.validateBackup(decoded)).records;
   }
   const merged=await mergeSyncRecords(localRows,remoteRows);
   const encrypted=await window.UniversalBrainBackup.createEncryptedBackup(merged.records,{database:DB_NAME,schemaVersion:DB_VERSION,passphrase});
   try{
    const saved=await syncRequest(url,token,{action:"put",syncId,expectedVersion:version,payload:encrypted});
    await upsertMany(merged.records);await refresh();await refreshStorageHealth();
    say("syncStatus","Đồng bộ thành công · phiên bản máy chủ "+saved.version+" · "+merged.records.length+" bản ghi chung · "+merged.conflicts.length+" xung đột giữ lại để rà soát."+(attempt>1?" · Đã tự hòa giải thay đổi đồng thời.":""));
    return;
   }catch(error){if(error.status!==409||attempt>=3)throw error;}
  }
  throw Error("Có thay đổi đồng thời liên tục; chưa ghi đè dữ liệu. Hãy đồng bộ lại.");
 }catch(error){say("syncStatus","Đồng bộ chưa hoàn tất: "+error.message);}
 finally{if(field)field.value="";if(button)button.disabled=false;}
}

function initOfflineSupport(){
 const state=$("runtimeStatus");
 const update=()=>{if(state)state.textContent=navigator.onLine?"Đang trực tuyến · bộ nhớ lưu trên thiết bị":"Ngoại tuyến · ứng dụng dùng dữ liệu đã lưu trên thiết bị";};
 window.addEventListener("online",update);window.addEventListener("offline",update);update();
 refreshStorageHealth();
 if("storage" in navigator&&navigator.storage&&navigator.storage.persist){
  navigator.storage.persist().then(async granted=>{
   const host=$("storageHealth");
   if(host&&granted)host.textContent="Trình duyệt đã cấp persistent storage. "+host.textContent;
   else if(host)host.textContent="Trình duyệt chưa cấp persistent storage. Hãy xuất và lưu backup bên ngoài thiết bị. "+host.textContent;
  }).catch(()=>{});
 }
 if("serviceWorker" in navigator&&location.protocol==="https:"){
  navigator.serviceWorker.register("./sw.js",{scope:"./"}).then(()=>{if(state)state.textContent+=" · hỗ trợ ngoại tuyến";}).catch(()=>{if(state)state.textContent+=" · chưa bật cache ngoại tuyến";});
 }
}
try{initOfflineSupport();}catch(error){const status=$("runtimeStatus");if(status)status.textContent="Một số chức năng ngoại tuyến chưa khởi tạo: "+error.message;}
if($("refreshDeviceProfile"))$("refreshDeviceProfile").onclick=()=>refreshStorageHealth().catch(error=>say("storageHealth","Không kiểm tra được thiết bị: "+error.message));

/* Chat-first interface: remote AI when configured, local memory fallback otherwise. */
let currentThread=storageGet("localStorage","ub-current-thread")||uid();
storageSet("localStorage","ub-current-thread",currentThread);
function addChatBubble(role,content,stamp,messageId,feedbackContext){
 const host=$("chatMessages"),wrap=document.createElement("article");wrap.className="message "+(role==="user"?"user-message":"assistant-message");
 const avatar=document.createElement("div");avatar.className="message-avatar";avatar.textContent=role==="user"?"B":"U";
 const body=document.createElement("div");body.className="message-body";const who=document.createElement("div");who.className="message-who";who.textContent=role==="user"?"Bạn":"Universal Brain";
 const txt=document.createElement("div");txt.className="message-text";txt.textContent=content;body.append(who,txt);if(stamp)body.append(safeText("small",new Date(stamp).toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit"}),"message-time"));if(role==="assistant"&&messageId&&feedbackContext){const actions=document.createElement("div");actions.className="experience-feedback";for(const item of [{rating:"helpful",label:"Hữu ích"},{rating:"incorrect",label:"Chưa đúng"}]){const b=safeText("button",item.label,"secondary");b.type="button";b.onclick=async()=>{b.disabled=true;try{const rec=window.UniversalBrainExperience.createFeedback({id:uid(),rating:item.rating,prompt:feedbackContext.prompt,answer:content,conversationId:messageId,contextLessonIds:feedbackContext.contextLessonIds||feedbackContext.appliedLessonIds||[]});await put(rec);b.textContent="Đã ghi nhận";await refresh();say("status","Đã lưu phản hồi vào bộ nhớ trải nghiệm. Bài học chỉ được đề xuất khi có đủ tín hiệu.");}catch(e){b.disabled=false;say("status","Không lưu được phản hồi: "+e.message);}};actions.append(b);}body.append(actions);}wrap.append(avatar,body);host.append(wrap);host.scrollTop=host.scrollHeight;
}
async function refreshConversationList(){
 const host=$("conversationList");if(!host)return;
 const query=($("historySearch")?.value||"").trim().toLocaleLowerCase("vi");
 const rows=(await all()).filter(r=>r.type==="conversation"&&r.threadId);
 const threads=new Map();
 for(const row of rows){
  let thread=threads.get(row.threadId);
  if(!thread){thread={id:row.threadId,title:"Cuộc trò chuyện mới",updatedAt:0,count:0,firstAt:Infinity};threads.set(row.threadId,thread);}
  thread.count++;
  if(row.role==="user"&&row.createdAt<thread.firstAt){thread.title=row.content||thread.title;thread.firstAt=row.createdAt||0;}
  thread.updatedAt=Math.max(thread.updatedAt,row.createdAt||0);
 }
 const list=[...threads.values()].sort((a,b)=>b.updatedAt-a.updatedAt).filter(t=>t.title.toLocaleLowerCase("vi").includes(query));
 host.replaceChildren();
 if(!list.length){host.append(safeText("p",query?"Không tìm thấy cuộc trò chuyện phù hợp.":"Chưa có cuộc trò chuyện.","history-empty"));return;}
 for(const thread of list.slice(0,60)){
  const button=document.createElement("button");button.type="button";button.className="history-item"+(thread.id===currentThread?" active":"");
  if(thread.id===currentThread)button.setAttribute("aria-current","page");
  const title=safeText("span",thread.title.replace(/\s+/g," ").trim().slice(0,68)||"Cuộc trò chuyện mới","history-title");
  const meta=safeText("small",new Date(thread.updatedAt).toLocaleDateString("vi-VN",{day:"2-digit",month:"2-digit"})+" · "+thread.count+" tin nhắn","history-meta");
  button.append(title,meta);button.onclick=async()=>{currentThread=thread.id;storageSet("localStorage","ub-current-thread",currentThread);setAppView("chat");await loadThread();await refreshConversationList();};
  host.append(button);
 }
}
async function loadThread(){
 const rows=(await all()).filter(r=>r.type==="conversation"&&r.threadId===currentThread).sort((a,b)=>a.createdAt-b.createdAt);
 $("chatMessages").replaceChildren();$("welcome").hidden=rows.length>0;
 for(const r of rows){const previous=rows.filter(x=>x.role==="user"&&x.createdAt<=r.createdAt).slice(-1)[0];addChatBubble(r.role||"assistant",r.content,r.createdAt,r.id,r.role==="assistant"&&previous?{prompt:previous.content,contextLessonIds:Array.isArray(r.contextLessonIds)?r.contextLessonIds:Array.isArray(r.appliedLessonIds)?r.appliedLessonIds:[]}:null);}
}
function localReply(query,rows,integrated){
 if(!window.UniversalBrainCore)return "Lõi nhận thức chưa tải được. Hãy kiểm tra core/cognitive-core.js.";
 integrated=integrated||(window.UniversalBrainRuntime?window.UniversalBrainRuntime.think(query,rows,{limit:6,environment:window}):null);
 const cycle=integrated?integrated.cycle:(window.UniversalBrainCycle?window.UniversalBrainCycle.run(query,rows,{limit:6}):null);
 const cycleAudit=integrated?integrated.audit:(cycle&&window.UniversalBrainCycleAudit?window.UniversalBrainCycleAudit.audit(rows,cycle):null);
 const result=cycle?cycle.cognition:window.UniversalBrainCore.process(query,rows,{limit:6});
 const ranked=result.retrieved,associated=result.associated,reflection=result.reflection;
 if(!ranked.length)return "Chưa tìm thấy ký ức đủ liên quan trong bộ nhớ hiện tại.\n\n"+reflection.conclusion+"\n\nViệc nên làm tiếp:\n"+(cycle?cycle.nextActions:["Bổ sung dữ liệu và nguồn liên quan."]).map(x=>"• "+x).join("\n")+"\n\nĐây là chế độ xử lý biểu tượng cục bộ, không phải mô hình ngôn ngữ lớn.";
 const learning=cycle?cycle.learning:(window.UniversalBrainLearning?window.UniversalBrainLearning.analyze(rows):null);
 const primary=ranked.map((r,i)=>(i+1)+". "+(r.title||"Không có tiêu đề")+" — "+(labels[r.type]||r.type)+" | liên quan "+Math.round(r.relevance*100)+"% | "+(r.epistemicStatus==="verified"&&r.usableAsEvidence?"ĐÃ QUA CỔNG KIỂM ĐỊNH":r.type==="knowledge"?"CHƯA XÁC MINH · KHÔNG DÙNG LÀM BẰNG CHỨNG":(confidence[r.confidence]||confidence.unverified))+"\n"+String(r.content||"").slice(0,460)).join("\n\n");
 const linked=associated.length?"\n\nKý ức liên kết:\n"+associated.map(r=>"• "+(r.title||r.content)+" ("+(r.association.relation||"related")+")").join("\n"):"";
 const gaps=reflection.gaps.length?"\n\nĐiểm còn thiếu:\n"+reflection.gaps.map(x=>"• "+x).join("\n"):"";
 const patterns=learning&&learning.patterns.length?"\n\nMẪU LẶP LẠI TRONG KÝ ỨC (chưa phải sự thật đã xác minh):\n"+learning.patterns.slice(0,4).map(p=>"• "+p.term+" — xuất hiện trong "+p.count+" bản ghi").join("\n"):"";
 const proposals=learning&&learning.consolidation.length?"\n\nĐề xuất rà soát trùng lặp: "+learning.consolidation.length+" cặp (chưa tự gộp).":"";
 const world=cycle?cycle.world:(window.UniversalBrainWorld?window.UniversalBrainWorld.analyze(query,rows):null);
 const plan=cycle?cycle.plan:(window.UniversalBrainPlanning?window.UniversalBrainPlanning.plan(query,rows):null);
 const worldSummary=world?"\n\nMÔ HÌNH THẾ GIỚI (ảnh chụp từ bộ nhớ): "+world.world.summary.nodeCount+" nút, "+world.world.summary.edgeCount+" liên kết. Đây không phải mô hình đầy đủ của thực tế.":"";
 const hypotheses=world&&world.hypotheses.length?"\n\nGIẢ THUYẾT CHỜ KIỂM TRA:\n"+world.hypotheses.slice(0,3).map(h=>"• "+h.statement+"\n  "+h.assessment.explanation+"\n  Kiểm tra: "+h.testPlan.slice(0,2).join(" / ")).join("\n"):"";
 const evidence=cycle&&cycle.evidence?cycle.evidence:null;
 const storedCheck=cycle&&cycle.storedEvidenceComparison?cycle.storedEvidenceComparison:null;
 const contextualCount=cycle&&cycle.potentialContradictions?cycle.potentialContradictions.candidates.filter(x=>x.status==="contextual-difference-needs-review").length:0;
 const freshnessCount=cycle&&cycle.freshness?cycle.freshness.flagged:0;
 const evidenceText=evidence?"\n\nRÀ SOÁT BẰNG CHỨNG: "+evidence.summary.withEvidence+"/"+evidence.summary.retrieved+" bản ghi liên quan có trường nguồn; "+evidence.summary.explicitConflictFlags+" liên kết mâu thuẫn được khai báo.\n"+(storedCheck?storedCheck.checked.filter(x=>x.status==="possible-source-claim-mismatch").length+" đoạn trích có dấu hiệu trái với tuyên bố; "+storedCheck.checked.filter(x=>x.status==="source-mismatch-may-be-contextual").length+" đoạn trích có thể khác do ngữ cảnh; "+storedCheck.missingExcerptRecordIds.length+" bản ghi chưa lưu đoạn trích nguồn.\n"+storedCheck.warning+"\n":"")+"Phân biệt ngữ cảnh: "+contextualCount+" cặp có khác biệt điều kiện/phạm vi/thời điểm được khai báo; đến hạn rà soát/hết hiệu lực: "+freshnessCount+" bản ghi.\n"+evidence.warning:"";
 const cycleText=cycle?"\n\nVÒNG NHẬN THỨC: "+cycle.status+"\nCác bước: "+cycle.stages.map(s=>s.name+"="+s.status).join(", ")+"\nKiểm toán luồng: "+(cycleAudit?cycleAudit.passed+"/"+cycleAudit.total+" mục đạt":"không khả dụng")+"\nViệc nên làm tiếp:\n"+cycle.nextActions.slice(0,4).map(x=>"• "+x).join("\n"):"";
 const meta=cycle&&cycle.metacognition?cycle.metacognition:null;const metaText=meta?"\n\nTỰ ĐÁNH GIÁ QUY TRÌNH: "+meta.stance+"\n"+meta.issues.map(x=>"• "+x.detail).join("\n")+"\nChiến lược đề xuất:\n"+meta.strategies.slice(0,3).map(x=>"• "+x.action).join("\n"):"";
 const curiosity=result.curiosity.length?"\n\nCâu hỏi hệ thống đề xuất:\n"+result.curiosity.map(x=>"• "+x).join("\n"):"";
 const planText=plan?"\n\nBẢN NHÁP KẾ HOẠCH (CHƯA THỰC THI):\n"+plan.steps.map((s,i)=>(i+1)+". "+s.title+" — "+s.purpose).join("\n")+"\nPhê duyệt bắt buộc: "+plan.requiresApproval+"\n"+plan.warning:"";
 return "KẾT QUẢ VÒNG NHẬN THỨC CỤC BỘ\n\n"+primary+linked+"\n\nPHẢN TƯ\n"+reflection.conclusion+"\nMức tin cậy tham chiếu: "+reflection.confidence+" · Bao phủ bằng chứng đã ghi: "+Math.round(reflection.evidenceCoverage*100)+"%"+gaps+patterns+proposals+worldSummary+hypotheses+evidenceText+cycleText+metaText+planText+curiosity+"\n\nGiới hạn: truy xuất, liên kết và phân tích được thực hiện bằng quy tắc cục bộ; không có xác minh sự thật độc lập, hiểu ngữ nghĩa tổng quát hoặc thực thi hành động.";
}
async function sendChat(){
 const input=$("chatInput"),query=input.value.trim();if(!query)return;
 const btn=$("sendChatBtn");btn.disabled=true;input.value="";$("welcome").hidden=true;
 const now=Date.now();addChatBubble("user",query,now);
 try{
  await put({id:uid(),type:"conversation",role:"user",threadId:currentThread,title:"Tin nhắn người dùng",content:query,confidence:"unverified",source:"chat-ui",createdAt:now,updatedAt:now,schemaVersion:2,links:[]});
  const rows=await all();
  const integrated=window.UniversalBrainRuntime?window.UniversalBrainRuntime.think(query,rows,{limit:12,environment:window}):null;
  let reply,source="remote-ai";try{reply=await callRemoteModel(query,rows,integrated);if(reply===null){reply=localReply(query,rows,integrated);source="local-retrieval";}}catch(remoteError){reply=localReply(query,rows,integrated)+"\n\nBackend AI hiện không khả dụng: "+remoteError.message+". Đây là phản hồi cục bộ từ bộ nhớ và quy tắc, không phải câu trả lời từ mô hình ngôn ngữ lớn.";source="local-fallback";}const when=Date.now();
  const contextRecords=integrated?integrated.cycle.cognition.retrieved:(window.UniversalBrainRetrieval?window.UniversalBrainRetrieval.retrieve(query,rows,{limit:12}):[]);
  const contextLessonIds=contextRecords.filter(r=>r.type==="skill"&&r.source==="experience-pattern-proposal"&&r.lesson&&r.lesson.approved===true).map(r=>r.id);
  const assistantId=uid();await put({id:assistantId,type:"conversation",role:"assistant",threadId:currentThread,title:"Phản hồi Universal Brain",content:reply,confidence:"unverified",source,contextLessonIds,appliedLessonIds:contextLessonIds,links:contextLessonIds.map(id=>({id,relation:"included_in_context",createdAt:when}))});
  addChatBubble("assistant",reply,when,assistantId,{prompt:query,contextLessonIds});await refreshConversationList();
 }catch(e){addChatBubble("assistant","Không thể truy cập bộ nhớ: "+e.message,Date.now());}
 finally{btn.disabled=false;input.focus();}
}
$("sendChatBtn").onclick=sendChat;
$("chatInput").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendChat();}});
$("newChatBtn").onclick=$("topNewChat").onclick=()=>{setAppView("chat");currentThread=uid();storageSet("localStorage","ub-current-thread",currentThread);$("chatMessages").replaceChildren();$("welcome").hidden=false;refreshConversationList();$("chatInput").focus();};
$("historySearch").addEventListener("input",refreshConversationList);
$("historyRefresh").onclick=refreshConversationList;
document.querySelectorAll(".suggestion").forEach(b=>b.onclick=()=>{$("chatInput").value=b.dataset.prompt;sendChat();});
function setAppView(view){
 const valid=["chat","memory","settings"];if(!valid.includes(view))view="chat";
 document.body.dataset.view=view;
 const advanced=$("advancedTools"),panels=[...advanced.querySelectorAll(".panel")],memoryPanel=$("records")?.closest(".panel");
 advanced.open=view!=="chat";
 panels.forEach(panel=>{panel.hidden=view==="memory"&&panel!==memoryPanel;});
 $("statsPanel")?.toggleAttribute("hidden",view==="chat");
 const labels={chat:["Trò chuyện","Không gian hội thoại của Universal Brain"],memory:["Bộ nhớ thống nhất","Quản lý ký ức, kiến thức và trải nghiệm"],settings:["Công cụ & cài đặt","Cấu hình, học tập, chẩn đoán và sao lưu"]};
 $("topTitle").textContent=labels[view][0];$("topSubtitle").textContent=labels[view][1];
 for(const [id,key] of [["chatNav","chat"],["memoryNav","memory"],["settingsNav","settings"]]){
  const button=$(id),active=key===view;button.classList.toggle("active",active);
  if(active)button.setAttribute("aria-current","page");else button.removeAttribute("aria-current");
 }
 $("sidebar").classList.remove("sidebar-open");
 $("menuBtn").setAttribute("aria-expanded","false");
 // The control center is a sibling below .app-shell, not inside the chat viewport.
 // Scroll to the actual destination; scrolling to page top made Memory/Settings
 // appear unresponsive because their panels remained below the fold.
 if(view==="chat"){
  window.scrollTo({top:0,behavior:"smooth"});
  $("chatInput").focus({preventScroll:true});
 }else{
  requestAnimationFrame(()=>advanced.scrollIntoView({behavior:"smooth",block:"start"}));
 }
}
$("menuBtn").onclick=()=>{const open=$("sidebar").classList.toggle("sidebar-open");$("menuBtn").setAttribute("aria-expanded",String(open));};
$("settingsNav").onclick=()=>setAppView("settings");
$("memoryNav").onclick=()=>setAppView("memory");
$("chatNav").onclick=()=>setAppView("chat");
document.documentElement.dataset.ubAppReady="true";
document.addEventListener("keydown",event=>{if(event.key==="Escape"){$("sidebar").classList.remove("sidebar-open");$("menuBtn").setAttribute("aria-expanded","false");}});
document.addEventListener("click",event=>{if(window.matchMedia("(max-width: 700px)").matches&&$("sidebar").classList.contains("sidebar-open")&&!$("sidebar").contains(event.target)&&!$("menuBtn").contains(event.target)){$("sidebar").classList.remove("sidebar-open");$("menuBtn").setAttribute("aria-expanded","false");}});
setAppView("chat");
window.addEventListener("error",event=>{const status=$("runtimeStatus");if(status)status.textContent="Lỗi JavaScript: "+(event.message||"không rõ")+" · dòng "+(event.lineno||"?");});
window.addEventListener("unhandledrejection",event=>{const status=$("runtimeStatus");if(status)status.textContent="Lỗi tác vụ nền: "+(event.reason&&event.reason.message||String(event.reason||"không rõ"));});
(async()=>{try{await ready();await loadThread();await refreshConversationList();}catch(e){addChatBubble("assistant","Chưa thể mở bộ nhớ: "+e.message,Date.now());}})();
