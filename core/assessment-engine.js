/* Universal Brain — Adaptive Assessment Engine v1.1.0 */
(function(root){
"use strict";
function norm(s){return String(s||"").toLocaleLowerCase("vi").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").replace(/[^a-z0-9]+/g," ").trim();}
function terms(s){return [...new Set(norm(s).split(/\s+/).filter(x=>x.length>2))];}
function expectedFrom(r){const m=String(r&&r.content||"").match(/ĐÁP ÁN KỲ VỌNG:\s*([\s\S]*?)(?:\n\n|$)/i);return m?m[1].trim():"";}
function questionText(r){const m=String(r&&r.content||"").match(/CÂU HỎI:\s*([\s\S]*?)(?:\nĐÁP ÁN KỲ VỌNG:|$)/i);return m?m[1].trim():String(r&&r.title||"Câu hỏi");}
function evaluate(answer,expected){
 const a=terms(answer),e=terms(expected),aSet=new Set(a),eSet=new Set(e),matched=e.filter(t=>aSet.has(t)),recall=e.length?matched.length/e.length:0,precision=a.length?matched.length/a.length:0,f1=precision+recall?2*precision*recall/(precision+recall):0,exact=norm(answer)===norm(expected)&&!!norm(expected);
 return {coverage:Number(recall.toFixed(3)),precision:Number(precision.toFixed(3)),f1:Number(f1.toFixed(3)),matched:matched.length,expectedTerms:e.length,extraTerms:a.filter(t=>!eSet.has(t)).length,exact,signal:exact?"text-match":recall>=0.6?"possible-coverage":recall>=0.3?"partial-coverage":"low-coverage",warning:"Chỉ đo trùng từ và chuỗi; không xác nhận câu trả lời đúng về ngữ nghĩa."};
}
function questionState(question,attempts,now){
 const history=(Array.isArray(attempts)?attempts:[]).filter(a=>a&&a.questionId===question.id).sort((a,b)=>(Number(b.createdAt)||0)-(Number(a.createdAt)||0)),last=history[0]||null;let streak=0;
 for(const a of history){if(a.selfRating==="understood"&&Number(a.coverage)>=0.55)streak++;else break;}
 const nextReviewAt=last&&Number(last.nextReviewAt)>0?Number(last.nextReviewAt):0,due=!last||!nextReviewAt||nextReviewAt<=now;
 const priority=!last?70:last.selfRating==="review"?100:Number(last.coverage)<0.25?95:last.selfRating==="unsure"?85:Number(last.coverage)<0.55?78:last.selfRating==="understood"&&streak<2?65:45;
 return {id:question.id,attempts:history.length,lastAttemptAt:Number(last&&last.createdAt)||0,lastSelfRating:last&&last.selfRating||null,lastCoverage:last?Number(last.coverage)||0:null,streak,nextReviewAt,due,priority,mastered:streak>=2,history};
}
function nextQuestion(rows,options){
 const all=Array.isArray(rows)?rows:[],now=Number(options&&options.now)||Date.now(),attempts=all.filter(r=>r&&r.type==="assessment"),qs=all.filter(r=>r&&r.type==="question"&&expectedFrom(r)),states=qs.map(q=>({question:q,state:questionState(q,attempts,now)}));
 if(!states.length)return null;let pool=states.filter(x=>x.state.due);
 if(!pool.length)pool=states.slice().sort((a,b)=>a.state.nextReviewAt-b.state.nextReviewAt||a.state.attempts-b.state.attempts).slice(0,Math.max(1,Math.ceil(states.length/3)));
 pool.sort((a,b)=>b.state.priority-a.state.priority||a.state.attempts-b.state.attempts||(Number(a.question.createdAt)||0)-(Number(b.question.createdAt)||0));
 const c=pool[0],q=c.question,s=c.state;return {id:q.id,title:q.title,question:questionText(q),expectedAnswer:expectedFrom(q),knowledgeId:(q.links||[]).find(x=>x.relation==="tests")?.id||null,attempts:s.attempts,review:s,selectionReason:!s.attempts?"new-question":s.lastSelfRating==="review"?"user-requested-review":s.lastSelfRating==="unsure"?"uncertain-answer":s.lastCoverage<0.55?"low-coverage":"scheduled-review"};
}
function createAttempt(input,now){
 if(!input||!String(input.questionId||"").trim()||!String(input.answer||"").trim())throw Error("Cần chọn câu hỏi và nhập câu trả lời.");
 const time=Number(now)||Date.now(),score=evaluate(input.answer,input.expectedAnswer||""),rating=["understood","review","unsure"].includes(input.selfRating)?input.selfRating:"unsure",history=(Array.isArray(input.history)?input.history:[]).filter(a=>a&&a.questionId===input.questionId).sort((a,b)=>(Number(b.createdAt)||0)-(Number(a.createdAt)||0));
 let streak=0;for(const a of history){if(a.selfRating==="understood"&&Number(a.coverage)>=0.55)streak++;else break;}
 streak=rating==="understood"&&score.coverage>=0.55?streak+1:0;
 const days=[1,3,7,14,30],delay=rating==="review"?3600000:rating==="unsure"?28800000:score.coverage<0.3?14400000:score.coverage<0.55?43200000:days[Math.min(days.length-1,Math.max(0,streak-1))]*86400000;
 const id=String(input.id||("ub-assessment-"+String(input.questionId).replace(/[^a-zA-Z0-9_-]/g,"-")+"-"+time+"-"+Math.random().toString(36).slice(2,8)));
 return {id,type:"assessment",title:"Lượt luyện tập: "+String(input.question||"").slice(0,100),content:"CÂU HỎI: "+String(input.question||"")+"\nCÂU TRẢ LỜI: "+String(input.answer)+"\nĐÁP ÁN THAM CHIẾU: "+String(input.expectedAnswer||"")+"\nĐỘ BAO PHỦ TỪ KHÓA: "+Math.round(score.coverage*100)+"%",questionId:input.questionId,knowledgeId:input.knowledgeId||null,answer:String(input.answer),expectedAnswer:String(input.expectedAnswer||""),coverage:score.coverage,precision:score.precision,f1:score.f1,selfRating:rating,streak,nextReviewAt:time+delay,confidence:"unverified",source:"assessment-engine-adaptive-v1.1",createdAt:time,updatedAt:time,schemaVersion:2,links:[{id:input.questionId,relation:"attempted"},...(input.knowledgeId?[{id:input.knowledgeId,relation:"practiced"}]:[])],assessment:{signal:score.signal,warning:score.warning,requiresHumanReview:true,exactTextMatch:score.exact},schedule:{intervalMs:delay,streak,nextReviewAt:time+delay,rule:rating==="review"?"review-soon":rating==="unsure"?"uncertain-review":score.coverage<0.55?"low-coverage-review":"spaced-review"}};
}
function summarize(rows,now){
 const all=Array.isArray(rows)?rows:[],time=Number(now)||Date.now(),a=all.filter(r=>r&&r.type==="assessment"),qs=all.filter(r=>r&&r.type==="question"&&expectedFrom(r)),states=qs.map(q=>questionState(q,a,time)),mastered=states.filter(s=>s.mastered),needsReview=states.filter(s=>s.lastSelfRating==="review"||s.lastSelfRating==="unsure"||(s.lastCoverage!==null&&s.lastCoverage<0.55)),due=states.filter(s=>s.due);
 return {attempts:a.length,questionsAvailable:qs.length,questionsPracticed:states.filter(s=>s.attempts>0).length,mastered:mastered.length,needsReview:needsReview.length,due:due.length,upcoming:states.filter(s=>!s.due).length,understood:a.filter(x=>x.selfRating==="understood").length,review:a.filter(x=>x.selfRating==="review").length,unsure:a.filter(x=>x.selfRating==="unsure").length,warning:"Lịch ôn dựa trên tự đánh giá và tín hiệu từ khóa; đây không phải phép đo hiểu biết ngữ nghĩa."};
}
const CAPABILITY_LEVELS=Object.freeze({
 recall:{label:"Ghi nhớ",instruction:"Trình bày định nghĩa hoặc các ý cốt lõi từ trí nhớ.",rubric:["Nêu đúng khái niệm hoặc dữ kiện cốt lõi.","Không thêm chi tiết trái với kiến thức tham chiếu."]},
 explain:{label:"Giải thích",instruction:"Giải thích vì sao hoặc bằng cách nào khái niệm hoạt động; tự tạo một ví dụ và nêu giới hạn.",rubric:["Giải thích được cơ chế hoặc quan hệ, không chỉ nhắc lại định nghĩa.","Đưa ra ví dụ phù hợp và giải thích vì sao ví dụ minh họa khái niệm.","Nêu ít nhất một điều kiện, giới hạn hoặc trường hợp không áp dụng."]},
 transfer:{label:"Vận dụng",instruction:"Áp dụng nguyên tắc vào một tình huống mới; nêu giả định, cách làm và cách kiểm tra kết quả.",rubric:["Nhận diện đúng nguyên tắc liên quan trong tình huống mới.","Đề xuất cách áp dụng có các bước và giả định rõ ràng.","Nêu cách kiểm tra kết quả hoặc phản ví dụ có thể làm cách áp dụng thất bại."]}
});
function capabilityTask(question,level,scenario){
 const q=question||{},kind=CAPABILITY_LEVELS[level];if(!kind)throw Error("Cấp độ đánh giá không hợp lệ.");
 const base=questionText(q),caseText=String(scenario||"").trim();
 return {level,label:kind.label,sourceQuestionId:q.id||null,concept:base,scenario:level==="transfer"?(caseText||"Tạo một tình huống mới, khác ví dụ đã học, trong đó nguyên tắc này có thể áp dụng."):"",prompt:level==="recall"?"Không xem đáp án. "+kind.instruction+" Câu hỏi: "+base:level==="explain"?"Không chỉ chép định nghĩa. "+kind.instruction+" Câu hỏi: "+base: "Tình huống vận dụng mới: "+(caseText||"Hãy tự xây dựng tình huống khác ví dụ đã học.")+" Nguyên tắc cần vận dụng: "+base+" "+kind.instruction,rubric:kind.rubric.slice(),requiresHumanReview:true};
}
function evaluateCapability(input){
 const x=input||{},task=capabilityTask(x.question,x.level,x.scenario),answer=String(x.answer||"").trim();if(!answer)throw Error("Cần nhập câu trả lời để đánh giá.");
 const expected=String(x.expectedAnswer||expectedFrom(x.question)||""),lexical=expected?evaluate(answer,expected):null;
 return {level:task.level,label:task.label,answer,lexicalSignal:lexical?{coverage:lexical.coverage,precision:lexical.precision,warning:lexical.warning}:null,rubric:task.rubric.map((criterion,index)=>({id:task.level+"-"+(index+1),criterion,decision:"pending-human-review"})),status:"pending-human-review",requiresHumanReview:true,warning:"Phân loại ghi nhớ/giải thích/vận dụng chỉ xác định dạng nhiệm vụ. Tín hiệu từ khóa không chứng minh hiểu biết, khả năng chuyển giao hoặc tính đúng; cần người đánh giá xem câu trả lời theo rubric."};
}
function createCapabilityAttempt(input,now){
 const x=input||{},result=evaluateCapability(x),time=Number(now)||Date.now();
 return {id:String(x.id||("ub-capability-"+String(x.question&&x.question.id||"task").replace(/[^a-zA-Z0-9_-]/g,"-")+"-"+time)),type:"capability_assessment",title:"Đánh giá năng lực: "+result.label,content:"CẤP ĐỘ: "+result.label+"\nNHIỆM VỤ: "+capabilityTask(x.question,x.level,x.scenario).prompt+"\nCÂU TRẢ LỜI: "+result.answer,questionId:x.question&&x.question.id||null,knowledgeId:x.knowledgeId||x.question&&x.question.knowledgeId||null,level:result.level,answer:result.answer,scenario:String(x.scenario||""),rubric:result.rubric,status:result.status,confidence:"unverified",requiresHumanReview:true,createdAt:time,updatedAt:time,assessment:{lexicalSignal:result.lexicalSignal,warning:result.warning},links:x.question&&x.question.id?[{id:x.question.id,relation:"assesses-capability"}]:[]};
}
function reviewCapabilityAttempt(record,input,now){
 const source=record||{},x=input||{},allowed=new Set(["demonstrated","needs-practice","inconclusive"]);
 if(source.type!=="capability_assessment"||!Array.isArray(source.rubric))throw Error("Bản ghi đánh giá năng lực không hợp lệ.");
 const decisions=Array.isArray(x.decisions)?x.decisions:[];
 const mapped=source.rubric.map(item=>{
  const decision=decisions.find(d=>d&&d.id===item.id);
  const value=decision&&decision.decision;
  if(!allowed.has(value))throw Error("Mỗi tiêu chí cần được đánh giá: demonstrated, needs-practice hoặc inconclusive.");
  return {...item,decision:value,note:String(decision.note||"").trim()};
 });
 const values=mapped.map(x=>x.decision);
 const outcome=values.every(v=>v==="demonstrated")?"demonstrated":values.some(v=>v==="needs-practice")?"needs-practice":"inconclusive";
 const time=Number(now)||Date.now();
 return {...source,rubric:mapped,status:"human-reviewed",confidence:"human-reviewed",review:{outcome,note:String(x.note||"").trim(),reviewer:String(x.reviewer||"").trim()||"human-review",method:"human-review",reviewedAt:time},updatedAt:time};
}
function summarizeCapability(records){
 const rows=(Array.isArray(records)?records:[]).filter(r=>r&&r.type==="capability_assessment");
 const levels=["recall","explain","transfer"],stats={};
 for(const level of levels){
  const group=rows.filter(r=>r.level===level),reviewed=group.filter(r=>r.status==="human-reviewed"&&r.review&&r.review.outcome);
  stats[level]={total:group.length,pending:group.length-reviewed.length,reviewed:reviewed.length,demonstrated:reviewed.filter(r=>r.review.outcome==="demonstrated").length,needsPractice:reviewed.filter(r=>r.review.outcome==="needs-practice").length,inconclusive:reviewed.filter(r=>r.review.outcome==="inconclusive").length};
 }
 const priority=levels.slice().sort((a,b)=>{
  const x=stats[a],y=stats[b],xr=x.reviewed?x.needsPractice/x.reviewed:-1,yr=y.reviewed?y.needsPractice/y.reviewed:-1;
  return yr-xr||x.reviewed-y.reviewed||levels.indexOf(a)-levels.indexOf(b);
 });
 const target=priority.find(level=>stats[level].needsPractice>0)||levels.find(level=>stats[level].total===0)||levels.find(level=>stats[level].pending>0)||"recall";
 const recommendations={recall:"Ôn lại khái niệm và tự trình bày không nhìn đáp án.",explain:"Giải thích cơ chế bằng lời của mình, thêm ví dụ và nêu giới hạn.",transfer:"Thử áp dụng nguyên tắc vào một tình huống mới và kiểm tra phản ví dụ."};
 return {total:rows.length,levels:stats,nextFocus:target,recommendation:recommendations[target],basis:"Ưu tiên dựa trên các lượt được con người rà soát; lượt chưa rà soát không được tính là đạt hoặc chưa đạt.",warning:"Đây là tín hiệu lập kế hoạch học, không phải phép đo trí tuệ hay bằng chứng hiểu biết độc lập."};
}
function summarizeCapabilityByKnowledge(records,knowledgeRecords){
 const rows=(Array.isArray(records)?records:[]).filter(r=>r&&r.type==="capability_assessment");
 const knowledge=(Array.isArray(knowledgeRecords)?knowledgeRecords:[]).filter(r=>r&&r.type==="knowledge");
 const ids=[...new Set(rows.map(r=>r.knowledgeId).filter(Boolean))];
 return ids.map(id=>{
  const source=knowledge.find(k=>k.id===id),attempts=rows.filter(r=>r.knowledgeId===id),levels={};
  for(const level of ["recall","explain","transfer"]){
   const group=attempts.filter(r=>r.level===level),reviewed=group.filter(r=>r.status==="human-reviewed"&&r.review);
   levels[level]={attempts:group.length,reviewed:reviewed.length,demonstrated:reviewed.filter(r=>r.review.outcome==="demonstrated").length,needsPractice:reviewed.filter(r=>r.review.outcome==="needs-practice").length,pending:group.length-reviewed.length};
  }
  const weak=Object.keys(levels).filter(level=>levels[level].needsPractice>0).sort((a,b)=>levels[b].needsPractice-levels[a].needsPractice);
  const focus=weak[0]||["recall","explain","transfer"].find(level=>levels[level].attempts===0)||["recall","explain","transfer"].find(level=>levels[level].pending>0)||"recall";
  return {knowledgeId:id,title:source&&source.title||"Khái niệm "+id,levels,nextFocus:focus,status:weak.length?"needs-practice":attempts.some(r=>r.status!=="human-reviewed")?"pending-human-review":"reviewed-no-weakness-found",recommendation:({recall:"Ôn định nghĩa và tự nhớ lại không nhìn tài liệu.",explain:"Giải thích cơ chế bằng lời của mình, kèm ví dụ.",transfer:"Áp dụng vào tình huống mới và kiểm tra phản ví dụ."})[focus]};
 });
}
function selfTest(){
 const q={id:"q1",type:"question",title:"Tự kiểm tra",createdAt:1,content:"CÂU HỎI: Logic là gì?\nĐÁP ÁN KỲ VỌNG: Suy luận hợp lệ khi tiền đề đúng không thể dẫn đến kết luận sai.",links:[{id:"k1",relation:"tests"}]},expected=expectedFrom(q),e=evaluate(expected,expected);
 const first=createAttempt({id:"a1",questionId:"q1",question:"Logic là gì?",answer:expected,expectedAnswer:expected,knowledgeId:"k1",selfRating:"understood"},10),second=createAttempt({id:"a2",questionId:"q1",question:"Logic là gì?",answer:"Chưa hiểu",expectedAnswer:expected,selfRating:"review",history:[first]},20);
 const q2={id:"q2",type:"question",title:"Câu hỏi mới",createdAt:2,content:"CÂU HỎI: A?\nĐÁP ÁN KỲ VỌNG: A"},choose=nextQuestion([q,q2,first,second],{now:4000000}),summary=summarize([q,q2,first,second],30);
 const recall=capabilityTask(q,"recall"),explain=capabilityTask(q,"explain"),transfer=capabilityTask(q,"transfer","Một hệ thống mới cần áp dụng logic để kiểm tra dữ liệu.");
 const capability=createCapabilityAttempt({id:"cap-1",question:q,level:"transfer",scenario:"Một hệ thống mới cần áp dụng logic để kiểm tra dữ liệu.",answer:"Tôi sẽ xác định tiền đề, suy luận và kiểm tra phản ví dụ."},40);
 return [{name:"Tách câu hỏi và đáp án",ok:!!expected},
 {name:"Phân biệt ba cấp độ ghi nhớ, giải thích và vận dụng",ok:recall.level==="recall"&&explain.level==="explain"&&transfer.level==="transfer"&&recall.prompt!==explain.prompt&&explain.prompt!==transfer.prompt},
 {name:"Vận dụng được đặt trong tình huống mới",ok:transfer.scenario.includes("hệ thống mới")&&transfer.prompt.includes("áp dụng")},
 {name:"Đánh giá năng lực chờ người duyệt, không tự chấm ngữ nghĩa",ok:capability.status==="pending-human-review"&&capability.rubric.every(r=>r.decision==="pending-human-review")&&capability.confidence==="unverified"},
 {name:"Chỉ con người mới có thể hoàn tất rà soát năng lực",ok:(()=>{const reviewed=reviewCapabilityAttempt(capability,{reviewer:"tester",decisions:capability.rubric.map(r=>({id:r.id,decision:"demonstrated"}))},50);return reviewed.status==="human-reviewed"&&reviewed.review.outcome==="demonstrated"&&reviewed.confidence==="human-reviewed";})()},
 {name:"Phân tích lỗ hổng không coi lượt chờ duyệt là đạt",ok:(()=>{const summary=summarizeCapability([capability]);return summary.levels.transfer.pending===1&&summary.levels.transfer.demonstrated===0&&summary.nextFocus==="recall";})()},
 {name:"Gắn kết quả năng lực với từng khái niệm tri thức",ok:(()=>{const linked=createCapabilityAttempt({id:"linked",question:q,knowledgeId:"k1",level:"explain",answer:"Tôi giải thích."},45);const rows=summarizeCapabilityByKnowledge([linked],[{id:"k1",type:"knowledge",title:"Logic"}]);return linked.knowledgeId==="k1"&&rows.length===1&&rows[0].title==="Logic"&&rows[0].levels.explain.pending===1&&rows[0].status==="pending-human-review";})()},{name:"Tính precision/recall minh bạch",ok:e.coverage===1&&e.precision===1&&e.f1===1&&e.exact},{name:"Lịch ôn tăng dần theo tự đánh giá",ok:first.streak===1&&first.nextReviewAt>10},{name:"Ưu tiên câu người dùng yêu cầu ôn",ok:choose&&choose.id==="q1"&&choose.selectionReason==="user-requested-review"},{name:"Thống kê câu đã thử và cần ôn",ok:summary.questionsAvailable===2&&summary.questionsPracticed===1&&summary.needsReview===1},{name:"Không giả mạo chấm hiểu biết ngữ nghĩa",ok:first.assessment.warning.includes("ngữ nghĩa")}];
}
root.UniversalBrainAssessment=Object.freeze({VERSION:"1.2.0",expectedFrom,questionText,evaluate,questionState,nextQuestion,createAttempt,summarize,CAPABILITY_LEVELS,capabilityTask,evaluateCapability,createCapabilityAttempt,reviewCapabilityAttempt,summarizeCapability,summarizeCapabilityByKnowledge,selfTest});
})(typeof window!=="undefined"?window:globalThis);
