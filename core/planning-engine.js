/* Universal Brain Planning Engine
 * Produces bounded, reviewable plans. It never executes actions.
 */
(function(root){
 "use strict";
 function clean(v,n){return String(v==null?"":v).trim().slice(0,n||500);}
 function words(v){return [...new Set(clean(v,3000).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").split(/[^a-z0-9]+/).filter(x=>x.length>1))];}
 function score(a,b){const A=new Set(words(a)),B=new Set(words(b));if(!A.size||!B.size)return 0;let n=0;for(const x of A)if(B.has(x))n++;return n/(A.size+B.size-n);}
 function plan(goal,records,options){
  const g=clean(goal,1000);if(!g)throw Error("Cần có mục tiêu để lập kế hoạch.");
  const rows=(Array.isArray(records)?records:[]).filter(r=>r&&r.type!=="conversation"&&clean(r.content));
  const matches=rows.map(r=>({record:r,score:score(g,[r.title,r.content,r.evidence].join(" "))})).filter(x=>x.score>=0.08).sort((a,b)=>b.score-a.score).slice(0,5);
  const steps=[
   {id:"clarify",title:"Làm rõ mục tiêu và tiêu chí thành công",purpose:"Chuyển mục tiêu thành kết quả có thể quan sát.",preconditions:["Mục tiêu và phạm vi được xác định"],risk:"Thấp",reversible:true,approval:"Không cần phê duyệt hành động bên ngoài"},
   {id:"evidence",title:"Kiểm tra thông tin và điều kiện hiện tại",purpose:"Đối chiếu ký ức liên quan với nguồn và thời điểm.",preconditions:["Có quyền truy cập nguồn cần thiết"],risk:"Thấp",reversible:true,approval:"Cần quyền truy cập phù hợp nếu dùng nguồn ngoài"},
   {id:"design",title:"Lập phương án và phương án dự phòng",purpose:"So sánh lựa chọn, chi phí, phụ thuộc và rủi ro.",preconditions:["Có tiêu chí thành công","Đã xác định giới hạn nguồn lực"],risk:"Trung bình",reversible:true,approval:"Người dùng rà soát phương án"},
   {id:"review",title:"Rà soát an toàn và xin phép",purpose:"Xác định hành động nào có tác động bên ngoài và cần phê duyệt.",preconditions:["Có danh sách hành động cụ thể"],risk:"Tùy hành động",reversible:true,approval:"Bắt buộc xin phép trước hành động bên ngoài"},
   {id:"execute",title:"Thực hiện từng bước được phê duyệt",purpose:"Chỉ thực hiện hành động đã được cho phép; ghi lại kết quả quan sát.",preconditions:["Đã được phê duyệt","Điều kiện tiên quyết đạt"],risk:"Tùy hành động",reversible:false,approval:"Không tự động thực hiện; cần phê duyệt rõ ràng"},
   {id:"evaluate",title:"So sánh kết quả với dự đoán",purpose:"Ghi nhận sai lệch, sự cố, nguồn và bài học đề xuất.",preconditions:["Có kết quả quan sát được"],risk:"Thấp",reversible:true,approval:"Người dùng xác nhận dữ liệu kết quả"}
  ];
  return {id:"plan-"+Date.now().toString(36),goal:g,createdAt:Date.now(),status:"draft-needs-review",steps,relatedMemory:matches.map(x=>({id:x.record.id,title:clean(x.record.title||x.record.content,160),relevance:Number(x.score.toFixed(3)),confidence:x.record.confidence||"unverified",source:x.record.source||"unspecified"})),predictions:[{outcome:"Mục tiêu có thể đạt nếu các điều kiện tiên quyết được đáp ứng.",status:"unverified"},{outcome:"Nguồn lực và thời gian thực tế có thể khác ước lượng.",status:"uncertain"}],risks:["Mục tiêu có thể chưa đủ rõ hoặc đo lường được.","Ký ức liên quan có thể lỗi thời hoặc chưa kiểm chứng.","Hành động bên ngoài có thể gây tác động khó hoàn tác."],constraints:["Không tự thực thi hành động.","Không tự gửi dữ liệu ra ngoài.","Không tự thay đổi hoặc ghi đè ký ức.","Dừng và yêu cầu phê duyệt nếu có tác động bên ngoài."],requiresApproval:true,execution:"not-started",warning:"Đây là bản nháp kế hoạch được tạo theo mẫu, không phải bảo đảm thành công hay đánh giá chuyên gia."};
 }
 function evaluatePrediction(predicted,observed){
  const p=clean(predicted,2000),o=clean(observed,2000);if(!p||!o)throw Error("Cần có dự đoán và kết quả quan sát.");
  const similarity=score(p,o);
  return {predicted:p,observed:o,lexicalOverlap:Number(similarity.toFixed(3)),status:"needs-human-review",note:"Độ trùng từ khóa không đo được độ đúng của dự đoán. Cần người dùng đối chiếu tiêu chí và bằng chứng.",recordAs:"experience"};
 }
 function selfTest(){
  const p=plan("Xây dựng ứng dụng an toàn",[{id:"m1",type:"knowledge",title:"Lập kế hoạch an toàn",content:"Kiểm tra rủi ro và phê duyệt",confidence:"unverified"}]);
  const e=evaluatePrediction("Hoàn thành đúng hạn","Hoàn thành trễ");
  return [
   {name:"Tạo kế hoạch có mục tiêu",ok:p.goal==="Xây dựng ứng dụng an toàn"&&p.steps.length>=5},
   {name:"Gắn ký ức liên quan",ok:p.relatedMemory.some(x=>x.id==="m1")},
   {name:"Bắt buộc phê duyệt",ok:p.requiresApproval&&p.execution==="not-started"},
   {name:"Không tự thực thi",ok:p.steps.some(x=>x.id==="execute"&&x.approval.includes("Không tự động"))},
   {name:"Đánh giá dự đoán có giới hạn",ok:e.status==="needs-human-review"&&e.lexicalOverlap>=0}
  ];
 }
 root.UniversalBrainPlanning=Object.freeze({plan,evaluatePrediction,selfTest});
})(window);
