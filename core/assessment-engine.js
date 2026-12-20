/* Universal Brain — Assessment Engine v1.0.0
 * Deterministic practice support; lexical coverage is not semantic grading.
 */
(function(root){
"use strict";
function norm(s){return String(s||"").toLocaleLowerCase("vi").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").replace(/[^a-z0-9]+/g," ").trim();}
function terms(s){return [...new Set(norm(s).split(/\s+/).filter(x=>x.length>2))];}
function expectedFrom(r){const m=String(r&&r.content||"").match(/ĐÁP ÁN KỲ VỌNG:\s*([\s\S]*?)(?:\n\n|$)/i);return m?m[1].trim():"";}
function questionText(r){const m=String(r&&r.content||"").match(/CÂU HỎI:\s*([\s\S]*?)(?:\nĐÁP ÁN KỲ VỌNG:|$)/i);return m?m[1].trim():String(r&&r.title||"Câu hỏi");}
function evaluate(answer,expected){
 const a=new Set(terms(answer)),e=terms(expected),matched=e.filter(t=>a.has(t));
 const coverage=e.length?matched.length/e.length:0;
 return {coverage:Number(coverage.toFixed(3)),matched:matched.length,expectedTerms:e.length,signal:coverage>=0.6?"possible-coverage":coverage>=0.3?"partial-coverage":"low-coverage",warning:"Điểm chỉ đo độ trùng từ khóa; không xác nhận câu trả lời đúng về ngữ nghĩa."};
}
function nextQuestion(rows){
 const qs=(Array.isArray(rows)?rows:[]).filter(r=>r&&r.type==="question"&&expectedFrom(r));
 const attempts=(Array.isArray(rows)?rows:[]).filter(r=>r&&r.type==="assessment");
 const counts=new Map();for(const a of attempts)counts.set(a.questionId,(counts.get(a.questionId)||0)+1);
 qs.sort((a,b)=>(counts.get(a.id)||0)-(counts.get(b.id)||0)||(a.createdAt||0)-(b.createdAt||0));
 const q=qs[0];return q?{id:q.id,title:q.title,question:questionText(q),expectedAnswer:expectedFrom(q),knowledgeId:(q.links||[]).find(x=>x.relation==="tests")?.id||null,attempts:counts.get(q.id)||0}:null;
}
function createAttempt(input,now){
 if(!input||!String(input.questionId||"").trim()||!String(input.answer||"").trim())throw Error("Cần chọn câu hỏi và nhập câu trả lời.");
 const score=evaluate(input.answer,input.expectedAnswer||"");
 return {id:"ub-assessment-"+String(input.questionId).replace(/[^a-zA-Z0-9_-]/g,"-")+"-"+(Number(now)||Date.now()),type:"assessment",title:"Lượt luyện tập: "+String(input.question||"").slice(0,100),content:"CÂU HỎI: "+String(input.question||"")+"\nCÂU TRẢ LỜI: "+String(input.answer)+"\nĐÁP ÁN THAM CHIẾU: "+String(input.expectedAnswer||"")+"\nĐỘ BAO PHỦ TỪ KHÓA: "+Math.round(score.coverage*100)+"%",questionId:input.questionId,knowledgeId:input.knowledgeId||null,answer:String(input.answer),expectedAnswer:String(input.expectedAnswer||""),coverage:score.coverage,selfRating:input.selfRating||"unsure",confidence:"unverified",source:"assessment-engine-lexical-v1",createdAt:Number(now)||Date.now(),updatedAt:Number(now)||Date.now(),schemaVersion:2,links:[{id:input.questionId,relation:"attempted"},...(input.knowledgeId?[{id:input.knowledgeId,relation:"practiced"}]:[])],assessment:{signal:score.signal,warning:score.warning,requiresHumanReview:true}};
}
function summarize(rows){const a=(Array.isArray(rows)?rows:[]).filter(r=>r&&r.type==="assessment");return {attempts:a.length,questionsPracticed:new Set(a.map(x=>x.questionId)).size,understood:a.filter(x=>x.selfRating==="understood").length,review:a.filter(x=>x.selfRating==="review").length};}
function selfTest(){
 const q={id:"q1",type:"question",title:"Tự kiểm tra",content:"CÂU HỎI: Logic là gì?\nĐÁP ÁN KỲ VỌNG: Suy luận hợp lệ khi tiền đề đúng không thể dẫn đến kết luận sai.",links:[{id:"k1",relation:"tests"}]};
 const e=evaluate("Suy luận hợp lệ khi tiền đề đúng không thể dẫn đến kết luận sai.","Suy luận hợp lệ khi tiền đề đúng không thể dẫn đến kết luận sai.");
 const next=nextQuestion([q]),record=createAttempt({questionId:"q1",question:next.question,answer:"Suy luận hợp lệ",expectedAnswer:next.expectedAnswer,knowledgeId:"k1",selfRating:"review"},5);
 return [{name:"Tách câu hỏi và đáp án tham chiếu",ok:!!next&&next.expectedAnswer.length>0},{name:"Độ bao phủ từ khóa nằm trong khoảng hợp lệ",ok:e.coverage>=0&&e.coverage<=1},{name:"Tạo lượt luyện tập có liên kết nguồn",ok:record.type==="assessment"&&record.links.length===2},{name:"Thống kê lượt luyện tập",ok:summarize([record]).attempts===1}];
}
root.UniversalBrainAssessment=Object.freeze({VERSION:"1.0.0",expectedFrom,questionText,evaluate,nextQuestion,createAttempt,summarize,selfTest});
})(typeof window!=="undefined"?window:globalThis);
