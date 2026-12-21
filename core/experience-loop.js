/* Universal Brain Experience Loop.
 * User feedback becomes a proposal only; it never silently rewrites knowledge or model weights.
 */
(function(root){
 "use strict";
 function clean(v,max){return String(v==null?"":v).trim().slice(0,max||4000);}
 function norm(v){return clean(v,3000).toLocaleLowerCase("vi").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").replace(/[^a-z0-9]+/g," ").trim();}
 function terms(v){return [...new Set(norm(v).split(/\s+/).filter(x=>x.length>2))];}
 function similarity(a,b){const A=new Set(terms(a)),B=new Set(terms(b));if(!A.size||!B.size)return 0;let n=0;for(const x of A)if(B.has(x))n++;return n/(A.size+B.size-n);}
 function hash(v){let h=2166136261;for(const ch of String(v)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return (h>>>0).toString(36);}
 const ERROR_CATEGORIES=new Set(["factual","reasoning","missing-context","outdated","source-quality","instruction-following","calculation","other","unspecified"]);
 function createFeedback(input){
  const now=Date.now(),rating=input&&input.rating;if(rating!=="helpful"&&rating!=="incorrect")throw Error("Phản hồi không hợp lệ.");
  const requestedCategory=clean(input&&input.errorCategory,40)||"unspecified",errorCategory=ERROR_CATEGORIES.has(requestedCategory)?requestedCategory:"other";
  const correction=clean(input&&input.correction,3000),expectedAnswer=clean(input&&input.expectedAnswer,3000);
  return {id:input.id,type:"experience",title:rating==="helpful"?"Phản hồi: câu trả lời hữu ích":"Phản hồi: câu trả lời cần sửa",content:clean(input.feedback,2000)||(rating==="helpful"?"Người dùng đánh dấu câu trả lời hữu ích.":"Người dùng đánh dấu câu trả lời chưa đúng."),evidence:clean(input.evidence,2000),source:"user-feedback",confidence:"unverified",createdAt:now,updatedAt:now,schemaVersion:2,tags:["experience","feedback"],episode:{input:clean(input.prompt,3000),errorCategory,correction,expectedAnswer,predictedOutcome:"Hệ thống dự kiến câu trả lời sẽ hỗ trợ yêu cầu.",action:"generate-response",observedOutcome:clean(input.answer,4000),outcomeStatus:"user-rated",userRating:rating,predictionError:rating==="incorrect"?"negative-feedback":"positive-feedback",lessonStatus:"proposed"},links:[...(input.conversationId?[{id:input.conversationId,relation:"feedback_for",createdAt:now}]:[]),...[...new Set((Array.isArray(input.contextLessonIds)?input.contextLessonIds:Array.isArray(input.appliedLessonIds)?input.appliedLessonIds:[]).map(String))].map(id=>({id,relation:"feedback_after_lesson_context",createdAt:now}))],contextLessonIds:[...new Set((Array.isArray(input.contextLessonIds)?input.contextLessonIds:Array.isArray(input.appliedLessonIds)?input.appliedLessonIds:[]).map(String))],appliedLessonIds:[...new Set((Array.isArray(input.contextLessonIds)?input.contextLessonIds:Array.isArray(input.appliedLessonIds)?input.appliedLessonIds:[]).map(String))]};
 }
 function summarize(records,options){
  const max=Math.max(20,Math.min(1000,Number(options&&options.maxFeedback)||600)),rows=(Array.isArray(records)?records:[]).filter(r=>r&&r.type==="experience"&&r.episode&&["helpful","incorrect"].includes(r.episode.userRating)).sort((a,b)=>(Number(a.createdAt)||0)-(Number(b.createdAt)||0)).slice(-max);
  const helpful=rows.filter(r=>r.episode.userRating==="helpful").length,incorrect=rows.filter(r=>r.episode.userRating==="incorrect").length,clusters=[];
  for(const row of rows){
   const prompt=clean(row.episode.input,3000);if(!prompt)continue;
   let best=null,bestScore=0;for(const c of clusters){const score=similarity(prompt,c.prompt);if(score>bestScore){best=c;bestScore=score;}}
   if(best&&bestScore>=(Number(options&&options.clusterThreshold)||.62)){best.feedback.push(row);best.helpful+=row.episode.userRating==="helpful"?1:0;best.incorrect+=row.episode.userRating==="incorrect"?1:0;}
   else clusters.push({prompt,feedback:[row],helpful:row.episode.userRating==="helpful"?1:0,incorrect:row.episode.userRating==="incorrect"?1:0,key:hash(norm(prompt))});
  }
  const lessonProposals=clusters.filter(c=>c.feedback.length>=2&&c.incorrect>c.helpful).map(c=>{
   const categoryCounts={};for(const item of c.feedback){const category=ERROR_CATEGORIES.has(item.episode.errorCategory)?item.episode.errorCategory:"unspecified";categoryCounts[category]=(categoryCounts[category]||0)+1;}
   const dominantCategory=Object.entries(categoryCounts).sort((a,b)=>b[1]-a[1])[0];
   return ({id:"ub-experience-lesson-"+c.key,key:c.key,prompt:c.prompt,evidenceIds:c.feedback.map(r=>r.id),feedbackCount:c.feedback.length,helpful:c.helpful,incorrect:c.incorrect,status:"proposal-needs-review",errorCategoryCounts:categoryCounts,dominantErrorCategory:dominantCategory?dominantCategory[0]:"unspecified",statement:"Có phản hồi chưa hài lòng lặp lại với nhóm yêu cầu tương tự; cần kiểm tra quy trình trả lời và nguồn trước khi thay đổi hành vi."});});
  return {total:rows.length,helpful,incorrect,clusters:clusters.map(c=>({key:c.key,prompt:c.prompt,feedbackCount:c.feedback.length,helpful:c.helpful,incorrect:c.incorrect})),lessonProposals,warning:"Phản hồi chủ quan là tín hiệu học tập, không phải bằng chứng độc lập về sự thật. Bài học cần được rà soát và vẫn bắt đầu ở trạng thái chưa kiểm chứng."};
 }
 function createLessonProposal(cluster,now){
  if(!cluster||!Array.isArray(cluster.evidenceIds)||cluster.evidenceIds.length<2||Number(cluster.incorrect)<=Number(cluster.helpful))throw Error("Chưa đủ tín hiệu phản hồi để tạo đề xuất bài học.");
  const time=Number(now)||Date.now(),ids=[...new Set(cluster.evidenceIds.map(String))],categoryCounts=cluster.errorCategoryCounts&&typeof cluster.errorCategoryCounts==="object"?cluster.errorCategoryCounts:{},dominantCategory=ERROR_CATEGORIES.has(cluster.dominantErrorCategory)?cluster.dominantErrorCategory:"unspecified";
  const remediation={factual:"Đối chiếu từng khẳng định với nguồn có thể kiểm tra.",reasoning:"Viết rõ tiền đề, bước suy luận và thử phản ví dụ.", "missing-context":"Hỏi làm rõ dữ kiện còn thiếu trước khi kết luận.",outdated:"Kiểm tra ngày cập nhật và ưu tiên nguồn hiện hành.", "source-quality":"Đánh giá thẩm quyền, tính độc lập và phương pháp của nguồn.", "instruction-following":"Đối chiếu đầu ra với từng yêu cầu và ràng buộc.",calculation:"Tính lại độc lập và kiểm tra đơn vị, giả định.",other:"Phân tích ví dụ lỗi cụ thể trước khi đề xuất thay đổi.",unspecified:"Phân loại nguyên nhân sau khi xem lại câu trả lời và phản hồi."}[dominantCategory];
  return {id:"ub-experience-lesson-"+String(cluster.key||hash(norm(cluster.prompt))),evidenceIds:ids,type:"skill",title:"Bài học đề xuất từ phản hồi lặp lại",content:"Nhóm yêu cầu: "+clean(cluster.prompt,1000)+"\n\nTín hiệu: "+cluster.incorrect+" phản hồi chưa đúng và "+cluster.helpful+" phản hồi hữu ích trong "+ids.length+" lượt.\n\nNguyên nhân lỗi nổi bật: " + dominantCategory + "\nHướng khắc phục cần kiểm tra: " + remediation + "\n\nĐề xuất chung: rà soát nguồn, yêu cầu làm rõ khi thiếu ngữ cảnh, nêu mức độ không chắc chắn và kiểm tra câu trả lời trước khi gửi. Đây là giả thuyết cải tiến quy trình, không phải sự thật đã xác nhận.",evidence:"Feedback record IDs: "+ids.join(", "),source:"experience-pattern-proposal",confidence:"unverified",createdAt:time,updatedAt:time,schemaVersion:2,tags:["experience-derived","needs-review","not-verified"],links:ids.map(id=>({id,relation:"derived_from_experience"})),lesson:{status:"proposal-needs-review",feedbackCount:ids.length,helpful:Number(cluster.helpful)||0,incorrect:Number(cluster.incorrect)||0,errorCategoryCounts:categoryCounts,dominantErrorCategory:dominantCategory,approved:false}};
 }

 function evaluateLessonProposal(proposal,records,options){
  const opts=options||{},all=Array.isArray(records)?records:[],byId=new Map(all.filter(Boolean).map(r=>[String(r.id),r]));
  const ids=[...new Set((proposal&&Array.isArray(proposal.evidenceIds)?proposal.evidenceIds:[]).map(String))],linked=ids.map(id=>byId.get(id)).filter(Boolean);
  const valid=linked.filter(r=>r.type==="experience"&&r.episode&&["helpful","incorrect"].includes(r.episode.userRating));
  const incorrect=valid.filter(r=>r.episode.userRating==="incorrect").length,helpful=valid.length-incorrect;
  const missing=ids.length-linked.length,invalid=linked.length-valid.length,now=Number(opts.now)||Date.now(),latest=Math.max(0,...valid.map(r=>Number(r.createdAt)||0)),ageDays=latest?Math.max(0,(now-latest)/86400000):null;
  const min= Math.max(2,Math.min(20,Number(opts.minFeedback)||3)),issues=[];
  if(missing)issues.push({code:"missing-source-records",count:missing});
  if(invalid)issues.push({code:"invalid-feedback-records",count:invalid});
  if(valid.length<min)issues.push({code:"insufficient-feedback",count:valid.length,required:min});
  if(incorrect<=helpful)issues.push({code:"feedback-not-predominantly-negative",incorrect,helpful});
  if(ageDays!==null&&ageDays>Math.max(1,Number(opts.maxAgeDays)||180))issues.push({code:"stale-feedback",ageDays:Number(ageDays.toFixed(1))});
  const integrity=ids.length>0&&missing===0&&invalid===0,eligible=integrity&&valid.length>=min&&incorrect>helpful&&!(ageDays!==null&&ageDays>Math.max(1,Number(opts.maxAgeDays)||180));
  return {proposalId:proposal&&proposal.id||null,eligibleForHumanReview:eligible,integrity,counts:{linked:ids.length,valid:valid.length,missing,invalid,incorrect,helpful},ageDays:ageDays===null?null:Number(ageDays.toFixed(1)),issues,recommendation:eligible?"ready-for-human-review":"collect-or-repair-evidence",warning:"Đây chỉ là kiểm tra tính toàn vẹn và tín hiệu phản hồi; không xác định nội dung bài học đúng hay sai và không tự phê duyệt."};
 }
 function reviewLessonProposal(proposal,decision,reviewerNote,now){
  if(!proposal||!proposal.lesson)throw Error("Thiếu bài học cần duyệt.");
  if(!["approve","reject","request-more-evidence","reopen-review"].includes(decision))throw Error("Quyết định duyệt không hợp lệ.");
  const note=clean(reviewerNote,1000);if(!note)throw Error("Cần ghi chú của người duyệt để lưu quyết định.");
  const time=Number(now)||Date.now(),status=decision==="approve"?"human-approved-process-guidance":decision==="reject"?"human-rejected":decision==="reopen-review"?"flagged-for-review":"needs-more-evidence";
  return Object.assign({},proposal,{updatedAt:time,lesson:Object.assign({},proposal.lesson,{status,approved:decision==="approve",review:{decision,reviewerNote:note,reviewedAt:time},reviewHistory:[...(Array.isArray(proposal.lesson.reviewHistory)?proposal.lesson.reviewHistory:proposal.lesson.review?[proposal.lesson.review]:[]),{decision,reviewerNote:note,reviewedAt:time}]}),tags:[...new Set([...(proposal.tags||[]).filter(t=>!["needs-review","human-approved","human-rejected"].includes(t)),decision==="approve"?"human-approved":decision==="reject"?"human-rejected":"needs-review"])],confidence:"unverified"});
 }

 function evaluateLessonMonitoring(proposal,records,options){
  const opts=options||{},all=Array.isArray(records)?records:[],uses=all.filter(r=>r&&r.type==="experience"&&r.episode&&(Array.isArray(r.contextLessonIds)?r.contextLessonIds:Array.isArray(r.appliedLessonIds)?r.appliedLessonIds:[]).includes(String(proposal&&proposal.id)));
  const incorrect=uses.filter(r=>r.episode.userRating==="incorrect").length,helpful=uses.filter(r=>r.episode.userRating==="helpful").length,minUses=Math.max(2,Math.min(20,Number(opts.minUses)||3)),sampleSufficient=uses.length>=minUses;
  const needsReview=sampleSufficient&&incorrect>helpful;
  const status=needsReview?"flagged-for-review":sampleSufficient?"monitoring":uses.length?"collecting-feedback":"not-yet-in-context";
  return {lessonId:proposal&&proposal.id||null,uses:uses.length,incorrect,helpful,minUses,sampleSufficient,needsReview,status,recommendation:needsReview?"human-review-required":sampleSufficient?"continue-monitoring":"collect-more-feedback",warning:"Đếm phản hồi chỉ là tín hiệu. Chỉ đánh dấu cần rà soát khi có ít nhất "+minUses+" lượt; không tự kết luận bài học sai, không tự sửa hoặc xóa nội dung."};
 }
 function evaluateLessonImpact(proposal,records,options){
  const all=Array.isArray(records)?records:[],opts=options||{},byId=new Map(all.filter(Boolean).map(r=>[String(r.id),r]));
  const baselineIds=[...new Set((proposal&&Array.isArray(proposal.evidenceIds)?proposal.evidenceIds:[]).map(String))];
  const baseline=baselineIds.map(id=>byId.get(id)).filter(r=>r&&r.type==="experience"&&r.episode&&["helpful","incorrect"].includes(r.episode.userRating));
  const reviewedAt=Number(proposal&&proposal.lesson&&proposal.lesson.review&&proposal.lesson.review.reviewedAt)||0;
  const after=all.filter(r=>r&&r.type==="experience"&&r.episode&&(Array.isArray(r.contextLessonIds)?r.contextLessonIds:Array.isArray(r.appliedLessonIds)?r.appliedLessonIds:[]).includes(String(proposal&&proposal.id))&&(!reviewedAt||(Number(r.createdAt)||0)>=reviewedAt)&&["helpful","incorrect"].includes(r.episode.userRating));
  const stats=rows=>{const helpful=rows.filter(r=>r.episode.userRating==="helpful").length,incorrect=rows.length-helpful;return {sample:rows.length,helpful,incorrect,helpfulRate:rows.length?Number((helpful/rows.length).toFixed(3)):null,incorrectRate:rows.length?Number((incorrect/rows.length).toFixed(3)):null};};
  const before=stats(baseline),post=stats(after),min=Math.max(2,Math.min(20,Number(opts.minSample)||3)),sufficient=before.sample>=min&&post.sample>=min;
  const delta=sufficient?Number((post.helpfulRate-before.helpfulRate).toFixed(3)):null;
  return {lessonId:proposal&&proposal.id||null,baseline:before,afterContext:post,reviewedAt:reviewedAt||null,minimumSamplePerPeriod:min,sampleSufficient:sufficient,helpfulRateDelta:delta,signal:!sufficient?"insufficient-sample":delta>0?"positive-association":delta<0?"negative-association":"no-observed-change",causalConclusion:"not-established",warning:"So sánh mô tả trước/sau trên phản hồi người dùng; nhóm mẫu có thể khác nhau và không kiểm soát yếu tố gây nhiễu. Không chứng minh bài học gây ra thay đổi."};
 }
 function summarizeLessons(records){const result=summarize(records);return {totalFeedback:result.total,helpful:result.helpful,incorrect:result.incorrect,proposals:result.lessonProposals,warning:result.warning};}
 function selfTest(){
  const a=createFeedback({id:"exp-1",rating:"incorrect",prompt:"Kiểm tra logic bằng nguồn đáng tin cậy",answer:"Kết quả",conversationId:"c1",errorCategory:"calculation"});
  const b=createFeedback({id:"exp-2",rating:"incorrect",prompt:"Hãy kiểm tra logic bằng nguồn đáng tin cậy",answer:"Kết quả khác",errorCategory:"calculation"});
  const c=createFeedback({id:"exp-3",rating:"helpful",prompt:"Một chủ đề không liên quan",answer:"Ổn"});
  const s=summarize([a,b,c]),proposal=s.lessonProposals[0],lesson=proposal?createLessonProposal(proposal,100):null;
  return [
   {name:"Tạo episode có đầu vào và kết quả",ok:a.episode.input.includes("logic")&&a.episode.observedOutcome==="Kết quả"},
   {name:"Gắn phản hồi người dùng và phân loại lỗi",ok:a.episode.userRating==="incorrect"&&a.episode.errorCategory==="calculation"},
   {name:"Nhóm các yêu cầu tương tự",ok:s.clusters.some(x=>x.feedbackCount===2)},
   {name:"Chỉ đề xuất bài học khi tín hiệu lặp lại",ok:!!proposal&&proposal.incorrect>proposal.helpful},
   {name:"Bài học không được tự xác minh",ok:!!lesson&&lesson.confidence==="unverified"&&lesson.lesson.approved===false},
   {name:"Phân loại lỗi được tổng hợp thành hướng kiểm tra",ok:!!lesson&&lesson.lesson.dominantErrorCategory==="calculation"&&lesson.content.includes("Tính lại độc lập")},
   {name:"Bảo toàn nguồn phản hồi",ok:lesson&&lesson.links.length===2},
   {name:"Bản học giữ ID bằng chứng để kiểm định",ok:!!lesson&&lesson.evidenceIds.length===2},
   {name:"Thiếu bằng chứng không đủ điều kiện duyệt",ok:!!lesson&&!evaluateLessonProposal(lesson,[a,b],{minFeedback:3}).eligibleForHumanReview},
   {name:"Ghi nhận bài học được áp dụng trong phản hồi",ok:createFeedback({id:"exp-use",rating:"incorrect",prompt:"p",answer:"a",appliedLessonIds:["lesson-1"]}).appliedLessonIds[0]==="lesson-1"},
   {name:"Mẫu nhỏ chưa kích hoạt cảnh báo",ok:!evaluateLessonMonitoring({id:"lesson-1"},[createFeedback({id:"exp-use-2",rating:"incorrect",prompt:"p",answer:"a",contextLessonIds:["lesson-1"]})]).needsReview},
   {name:"Đủ ba phản hồi chưa đúng mới kích hoạt rà soát",ok:evaluateLessonMonitoring({id:"lesson-1"},["a","b","c"].map(id=>createFeedback({id:"exp-use-"+id,rating:"incorrect",prompt:"p",answer:"a",contextLessonIds:["lesson-1"]}))).needsReview},
   {name:"Mở lại rà soát tạm ngưng bài học đã duyệt",ok:(()=>{const approved=reviewLessonProposal(lesson,"approve","Đã rà soát",10),reopened=reviewLessonProposal(approved,"reopen-review","Có tín hiệu chưa đúng sau khi đưa vào ngữ cảnh",11);return approved.lesson.approved&&!reopened.lesson.approved&&reopened.lesson.reviewHistory.length===2;})()}
  ];
 }
 root.UniversalBrainExperience=Object.freeze({ERROR_CATEGORIES:[...ERROR_CATEGORIES],createFeedback,summarize,summarizeLessons,createLessonProposal,evaluateLessonProposal,reviewLessonProposal,evaluateLessonMonitoring,evaluateLessonImpact,selfTest});
})(typeof window!=="undefined"?window:globalThis);
