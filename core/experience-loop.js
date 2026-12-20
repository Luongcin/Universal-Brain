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
 function createFeedback(input){
  const now=Date.now(),rating=input&&input.rating;if(rating!=="helpful"&&rating!=="incorrect")throw Error("Phản hồi không hợp lệ.");
  return {id:input.id,type:"experience",title:rating==="helpful"?"Phản hồi: câu trả lời hữu ích":"Phản hồi: câu trả lời cần sửa",content:clean(input.feedback,2000)||(rating==="helpful"?"Người dùng đánh dấu câu trả lời hữu ích.":"Người dùng đánh dấu câu trả lời chưa đúng."),evidence:clean(input.evidence,2000),source:"user-feedback",confidence:"unverified",createdAt:now,updatedAt:now,schemaVersion:2,tags:["experience","feedback"],episode:{input:clean(input.prompt,3000),predictedOutcome:"Hệ thống dự kiến câu trả lời sẽ hỗ trợ yêu cầu.",action:"generate-response",observedOutcome:clean(input.answer,4000),outcomeStatus:"user-rated",userRating:rating,predictionError:rating==="incorrect"?"negative-feedback":"positive-feedback",lessonStatus:"proposed"},links:input.conversationId?[{id:input.conversationId,relation:"feedback_for",createdAt:now}]:[]};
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
  const lessonProposals=clusters.filter(c=>c.feedback.length>=2&&c.incorrect>c.helpful).map(c=>({id:"ub-experience-lesson-"+c.key,key:c.key,prompt:c.prompt,evidenceIds:c.feedback.map(r=>r.id),feedbackCount:c.feedback.length,helpful:c.helpful,incorrect:c.incorrect,status:"proposal-needs-review",statement:"Có phản hồi chưa hài lòng lặp lại với nhóm yêu cầu tương tự; cần kiểm tra quy trình trả lời và nguồn trước khi thay đổi hành vi."}));
  return {total:rows.length,helpful,incorrect,clusters:clusters.map(c=>({key:c.key,prompt:c.prompt,feedbackCount:c.feedback.length,helpful:c.helpful,incorrect:c.incorrect})),lessonProposals,warning:"Phản hồi chủ quan là tín hiệu học tập, không phải bằng chứng độc lập về sự thật. Bài học cần được rà soát và vẫn bắt đầu ở trạng thái chưa kiểm chứng."};
 }
 function createLessonProposal(cluster,now){
  if(!cluster||!Array.isArray(cluster.evidenceIds)||cluster.evidenceIds.length<2||Number(cluster.incorrect)<=Number(cluster.helpful))throw Error("Chưa đủ tín hiệu phản hồi để tạo đề xuất bài học.");
  const time=Number(now)||Date.now(),ids=[...new Set(cluster.evidenceIds.map(String))];
  return {id:"ub-experience-lesson-"+String(cluster.key||hash(norm(cluster.prompt))),type:"skill",title:"Bài học đề xuất từ phản hồi lặp lại",content:"Nhóm yêu cầu: "+clean(cluster.prompt,1000)+"\n\nTín hiệu: "+cluster.incorrect+" phản hồi chưa đúng và "+cluster.helpful+" phản hồi hữu ích trong "+ids.length+" lượt.\n\nĐề xuất: rà soát nguồn, yêu cầu làm rõ khi thiếu ngữ cảnh, nêu mức độ không chắc chắn và kiểm tra câu trả lời trước khi gửi. Đây là giả thuyết cải tiến quy trình, không phải sự thật đã xác nhận.",evidence:"Feedback record IDs: "+ids.join(", "),source:"experience-pattern-proposal",confidence:"unverified",createdAt:time,updatedAt:time,schemaVersion:2,tags:["experience-derived","needs-review","not-verified"],links:ids.map(id=>({id,relation:"derived_from_experience"})),lesson:{status:"proposal-needs-review",feedbackCount:ids.length,helpful:Number(cluster.helpful)||0,incorrect:Number(cluster.incorrect)||0,approved:false}};
 }
 function summarizeLessons(records){const result=summarize(records);return {totalFeedback:result.total,helpful:result.helpful,incorrect:result.incorrect,proposals:result.lessonProposals,warning:result.warning};}
 function selfTest(){
  const a=createFeedback({id:"exp-1",rating:"incorrect",prompt:"Kiểm tra logic bằng nguồn đáng tin cậy",answer:"Kết quả",conversationId:"c1"});
  const b=createFeedback({id:"exp-2",rating:"incorrect",prompt:"Hãy kiểm tra logic bằng nguồn đáng tin cậy",answer:"Kết quả khác"});
  const c=createFeedback({id:"exp-3",rating:"helpful",prompt:"Một chủ đề không liên quan",answer:"Ổn"});
  const s=summarize([a,b,c]),proposal=s.lessonProposals[0],lesson=proposal?createLessonProposal(proposal,100):null;
  return [
   {name:"Tạo episode có đầu vào và kết quả",ok:a.episode.input.includes("logic")&&a.episode.observedOutcome==="Kết quả"},
   {name:"Gắn phản hồi người dùng",ok:a.episode.userRating==="incorrect"},
   {name:"Nhóm các yêu cầu tương tự",ok:s.clusters.some(x=>x.feedbackCount===2)},
   {name:"Chỉ đề xuất bài học khi tín hiệu lặp lại",ok:!!proposal&&proposal.incorrect>proposal.helpful},
   {name:"Bài học không được tự xác minh",ok:!!lesson&&lesson.confidence==="unverified"&&lesson.lesson.approved===false},
   {name:"Bảo toàn nguồn phản hồi",ok:lesson&&lesson.links.length===2}
  ];
 }
 root.UniversalBrainExperience=Object.freeze({createFeedback,summarize,summarizeLessons,createLessonProposal,selfTest});
})(typeof window!=="undefined"?window:globalThis);
