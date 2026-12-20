/* Universal Brain Metacognition Engine.
 * Diagnoses process quality and suggests strategies; does not grant itself authority or execute changes.
 */
(function(root){
 "use strict";
 const text=v=>String(v==null?"":v).trim();
 function analyze(input){
  const x=input||{},c=x.cognition||{},retrieved=Array.isArray(c.retrieved)?c.retrieved:[],reflection=c.reflection||{},evidence=x.evidence||{},summary=evidence.summary||{},reasoning=x.reasoning||{},feedback=x.feedback||{},issues=[],strategies=[];
  const top=Number(retrieved[0]&&retrieved[0].relevance)||0,missingEvidence=Number(summary.withoutEvidence)||0,conflicts=Number(summary.explicitConflictFlags)||Number(reasoning.contradicting&&reasoning.contradicting.length)||0;
  if(!retrieved.length)issues.push({id:"no-memory",severity:"high",detail:"Không tìm thấy ký ức đủ liên quan."});
  else if(top<.18)issues.push({id:"weak-retrieval",severity:"medium",detail:"Kết quả đầu có độ liên quan thấp."});
  if(retrieved.length&&missingEvidence>0)issues.push({id:"weak-provenance",severity:"medium",detail:missingEvidence+" bản ghi truy xuất thiếu trường nguồn."});
  if(conflicts>0)issues.push({id:"conflicting-memory",severity:"high",detail:conflicts+" liên kết mâu thuẫn hoặc phản bác cần đối chiếu."});
  if(retrieved.some(r=>!r.confidence||r.confidence==="unverified"))issues.push({id:"unverified-memory",severity:"medium",detail:"Có ký ức chưa kiểm chứng trong kết quả."});
  const incorrect=Number(feedback.incorrect)||0,helpful=Number(feedback.helpful)||0;
  if(incorrect>=2&&incorrect>helpful)issues.push({id:"repeated-negative-feedback",severity:"high",detail:"Phản hồi chưa đúng lặp lại nhiều hơn phản hồi hữu ích."});
  if(!retrieved.length){strategies.push({id:"broaden-retrieval",action:"Mở rộng từ khóa hoặc nêu thuật ngữ đồng nghĩa.",reversible:true});strategies.push({id:"clarify-input",action:"Hỏi làm rõ phạm vi, thời điểm hoặc ý định trước khi kết luận.",reversible:true});}
  if(retrieved.length&&top<.35)strategies.push({id:"compare-alternatives",action:"So sánh nhiều cách diễn đạt và kiểm tra kết quả truy xuất đứng đầu.",reversible:true});
  if(missingEvidence>0)strategies.push({id:"source-audit",action:"Ưu tiên tìm nguồn gốc và bằng chứng cho từng bản ghi; không nâng confidence tự động.",reversible:true});
  if(conflicts>0)strategies.push({id:"contrastive-review",action:"Đặt các bản ghi ủng hộ và phản bác cạnh nhau, so sánh điều kiện và thời điểm.",reversible:true});
  if(incorrect>=2&&incorrect>helpful)strategies.push({id:"feedback-review",action:"Tạo đề xuất cải tiến quy trình trả lời; chỉ áp dụng sau khi người dùng duyệt và kiểm tra.",reversible:true});
  if(!strategies.length)strategies.push({id:"independent-check",action:"Kiểm tra kết luận với nguồn độc lập và kiểm tra ngoại lệ.",reversible:true});
  const stance=!retrieved.length?"insufficient-context":conflicts||missingEvidence?"cautious-review":issues.some(i=>i.severity==="high")?"review-required":"tentative";
  return {version:"1.0.0",stance,issues,strategies,metrics:{retrieved:retrieved.length,topRelevance:Number(top.toFixed(4)),missingEvidence,conflictFlags:conflicts,feedbackHelpful:helpful,feedbackIncorrect:incorrect},governance:{automaticChanges:0,sourceRecordsModified:false,requiresHumanApproval:true},warning:"Đây là tự đánh giá quy trình dựa trên tín hiệu cấu trúc, từ khóa và phản hồi người dùng; không phải đánh giá hiểu biết ngữ nghĩa hoặc sự thật khách quan."};
 }
 function selfTest(){
  const weak=analyze({cognition:{retrieved:[],reflection:{confidence:"insufficient"}},evidence:{summary:{}},feedback:{}}),conflict=analyze({cognition:{retrieved:[{relevance:.7,confidence:"unverified"}]},evidence:{summary:{withoutEvidence:1,explicitConflictFlags:1}},feedback:{incorrect:3,helpful:1}});
  return [
   {name:"Nhận diện thiếu ký ức",ok:weak.issues.some(x=>x.id==="no-memory")},
   {name:"Đề xuất làm rõ và mở rộng",ok:weak.strategies.some(x=>x.id==="clarify-input")&&weak.strategies.some(x=>x.id==="broaden-retrieval")},
   {name:"Nhận diện mâu thuẫn và thiếu nguồn",ok:conflict.issues.some(x=>x.id==="conflicting-memory")&&conflict.issues.some(x=>x.id==="weak-provenance")},
   {name:"Học từ phản hồi lặp lại",ok:conflict.strategies.some(x=>x.id==="feedback-review")},
   {name:"Không tự sửa dữ liệu",ok:conflict.governance.automaticChanges===0&&conflict.governance.sourceRecordsModified===false}
  ];
 }
 root.UniversalBrainMetacognition=Object.freeze({VERSION:"1.0.0",analyze,selfTest});
})(typeof window!=="undefined"?window:globalThis);
