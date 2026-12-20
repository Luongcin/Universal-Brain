/* Universal Brain Experience Loop
 * Stores user-confirmed feedback and proposes lessons without rewriting memory.
 */
(function(root){
 "use strict";
 function clean(v,max){return String(v==null?"":v).trim().slice(0,max||4000);}
 function createFeedback(input){
  const now=Date.now(),rating=input&&input.rating;
  if(rating!=="helpful"&&rating!=="incorrect")throw Error("Phản hồi không hợp lệ.");
  return {
   id:input.id,type:"experience",title:rating==="helpful"?"Phản hồi: câu trả lời hữu ích":"Phản hồi: câu trả lời cần sửa",
   content:clean(input.feedback,2000)|| (rating==="helpful"?"Người dùng đánh dấu câu trả lời hữu ích.":"Người dùng đánh dấu câu trả lời chưa đúng."),
   evidence:clean(input.evidence,2000),source:"user-feedback",confidence:"unverified",
   createdAt:now,updatedAt:now,schemaVersion:2,tags:["experience","feedback"],
   episode:{input:clean(input.prompt,3000),predictedOutcome:"Hệ thống dự kiến câu trả lời sẽ hỗ trợ yêu cầu.",action:"generate-response",observedOutcome:clean(input.answer,4000),outcomeStatus:"user-rated",userRating:rating,predictionError:rating==="incorrect"?"negative-feedback":rating==="helpful"?"positive-feedback":"unknown",lessonStatus:"proposed"},
   links:input.conversationId?[{id:input.conversationId,relation:"feedback_for",createdAt:now}]:[]
  };
 }
 function summarize(records){
  const rows=(Array.isArray(records)?records:[]).filter(r=>r&&r.type==="experience"&&r.episode&&r.episode.userRating);
  const helpful=rows.filter(r=>r.episode.userRating==="helpful").length,incorrect=rows.filter(r=>r.episode.userRating==="incorrect").length;
  const byPrompt=new Map();
  for(const r of rows){const key=clean(r.episode.input,180).toLowerCase();if(!key)continue;const x=byPrompt.get(key)||{prompt:r.episode.input,count:0,helpful:0,incorrect:0};x.count++;x[r.episode.userRating]++;byPrompt.set(key,x);}
  const lessons=[...byPrompt.values()].filter(x=>x.count>=2&&x.incorrect>x.helpful).map(x=>({statement:"Cần rà soát cách xử lý yêu cầu tương tự: "+clean(x.prompt,140),evidenceCount:x.count,helpful:x.helpful,incorrect:x.incorrect,status:"proposal-needs-review"}));
  return {total:rows.length,helpful,incorrect,lessons,warning:"Phản hồi chủ quan là tín hiệu học tập, không phải bằng chứng độc lập về sự thật."};
 }
 function selfTest(){
  const a=createFeedback({id:"exp-test",rating:"incorrect",prompt:"Kiểm tra",answer:"Kết quả",conversationId:"c1"});
  const s=summarize([a]);
  return [
   {name:"Tạo episode có đầu vào và kết quả",ok:a.episode.input==="Kiểm tra"&&a.episode.observedOutcome==="Kết quả"},
   {name:"Gắn phản hồi người dùng",ok:a.episode.userRating==="incorrect"},
   {name:"Giữ bài học ở trạng thái đề xuất",ok:a.episode.lessonStatus==="proposed"},
   {name:"Tổng hợp tín hiệu phản hồi",ok:s.total===1&&s.incorrect===1}
  ];
 }
 root.UniversalBrainExperience=Object.freeze({createFeedback,summarize,selfTest});
})(window);
