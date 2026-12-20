/* Universal Brain — Cognitive Cycle Audit.
 * Checks data flow and provenance invariants; never upgrades truth labels.
 */
(function(root){
 "use strict";
 const text=v=>String(v==null?"":v).trim();
 function audit(records,cycle){
  const rows=Array.isArray(records)?records:[],r=cycle||{},c=r.cognition||{},retrieved=Array.isArray(c.retrieved)?c.retrieved:[],stages=Array.isArray(r.stages)?r.stages:[],byId=new Map(rows.filter(x=>x&&x.id).map(x=>[x.id,x]));
  const checks=[];
  function add(id,name,ok,detail){checks.push({id,name,ok:!!ok,detail});}
  add("input","Đầu vào được giữ nguyên",!!text(r.input),"Câu hỏi phải tồn tại trong kết quả vòng nhận thức.");
  add("retrieval","Không truy xuất hội thoại như kiến thức",retrieved.every(x=>x.type!=="conversation"),"Hội thoại được tách khỏi kho ký ức kiến thức.");
  add("stage-count","Đủ 10 giai đoạn điều phối",stages.length===10,"Số giai đoạn hiện có: "+stages.length+".");
  add("stage-availability","Không thiếu module bắt buộc",stages.length===10&&stages.every(x=>x.status!=="unavailable"),"Module không tải được phải hiện là lỗi, không được coi là hoàn tất.");
  add("evidence-alignment","Rà soát bằng chứng khớp kết quả truy xuất",!!r.evidence&&Number(r.evidence.summary.retrieved)===retrieved.length,"Số bản ghi rà soát phải khớp số bản ghi được truy xuất.");
  add("metacognition-alignment","Tự đánh giá dùng cùng tập kết quả",!!r.metacognition&&Number(r.metacognition.metrics.retrieved)===retrieved.length,"Siêu nhận thức phải đánh giá đúng số ký ức được truy xuất.");
  add("approval","Kế hoạch yêu cầu phê duyệt",!!r.plan&&r.plan.requiresApproval===true,"Không tự thực thi kế hoạch hoặc tạo tác động bên ngoài.");
  const feedback=rows.filter(x=>x&&x.type==="experience"&&x.episode&&["helpful","incorrect"].includes(x.episode.userRating));
  const danglingFeedback=feedback.filter(x=>(x.links||[]).some(l=>l&&l.relation==="feedback_for"&&!byId.has(l.id)));
  add("feedback-provenance","Liên kết phản hồi còn nguyên nguồn",danglingFeedback.length===0,"Phản hồi: "+feedback.length+"; liên kết hội thoại bị thiếu: "+danglingFeedback.length+".");
  const lessons=rows.filter(x=>x&&x.lesson&&x.lesson.status==="proposal-needs-review");
  const unsafeLessons=lessons.filter(x=>x.confidence!=="unverified"||x.lesson.approved!==false||(x.links||[]).filter(l=>l&&l.relation==="derived_from_experience").length<2);
  add("lesson-governance","Bài học giữ trạng thái đề xuất và nguồn gốc",unsafeLessons.length===0,"Bài học cần chưa kiểm chứng, chưa duyệt và ít nhất hai liên kết phản hồi.");
  const brokenMemoryLinks=rows.filter(x=>x&&Array.isArray(x.links)).flatMap(x=>x.links.filter(l=>l&&l.id&&!byId.has(l.id)).map(l=>({from:x.id,to:l.id})));
  add("link-integrity","Không có liên kết bộ nhớ hỏng",brokenMemoryLinks.length===0,"Liên kết không tìm thấy đích: "+brokenMemoryLinks.length+".");
  return {version:"1.0.0",passed:checks.filter(x=>x.ok).length,total:checks.length,ok:checks.every(x=>x.ok),checks,metrics:{records:rows.length,retrieved:retrieved.length,feedback:feedback.length,lessons:lessons.length,brokenMemoryLinks:brokenMemoryLinks.length},warning:"Kiểm toán xác nhận luồng dữ liệu và quy tắc an toàn; không chứng minh câu trả lời đúng hoặc suy luận ngữ nghĩa."};
 }
 function selfTest(){
  const rows=[{id:"u",type:"conversation",role:"assistant"},{id:"f1",type:"experience",episode:{userRating:"incorrect"},links:[{id:"u",relation:"feedback_for"}]},{id:"f2",type:"experience",episode:{userRating:"incorrect"}},{id:"l",type:"skill",confidence:"unverified",lesson:{status:"proposal-needs-review",approved:false},links:[{id:"f1",relation:"derived_from_experience"},{id:"f2",relation:"derived_from_experience"}]}];
  const stages=["input","memory-retrieval","associations","evidence-review","world-model-and-reasoning","learning-analysis","experience-feedback","metacognition","planning","evaluation"].map(name=>({name,status:"complete"}));
  const cycle={input:"câu hỏi",stages,cognition:{retrieved:[{id:"k",type:"knowledge"}]},evidence:{summary:{retrieved:1}},metacognition:{metrics:{retrieved:1}},plan:{requiresApproval:true}};
  const result=audit(rows,cycle);
  const bad=audit(rows,{...cycle,stages:stages.slice(1)});
  return [{name:"Kiểm tra toàn bộ giai đoạn",ok:result.ok&&result.passed===result.total},{name:"Phát hiện giai đoạn bị thiếu",ok:!bad.ok&&bad.checks.some(x=>x.id==="stage-count")},{name:"Giữ hội thoại ngoài truy xuất kiến thức",ok:result.checks.find(x=>x.id==="retrieval").ok},{name:"Bảo toàn nguồn phản hồi và phê duyệt bài học",ok:result.checks.find(x=>x.id==="feedback-provenance").ok&&result.checks.find(x=>x.id==="lesson-governance").ok}];
 }
 const api=Object.freeze({VERSION:"1.0.0",audit,selfTest});
 root.UniversalBrainCycleAudit=api;
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:globalThis);
