/* Universal Brain Memory Consolidation Engine
 * Creates reviewable proposals; source memories are immutable and never auto-merged.
 */
(function(root){
 "use strict";
 const VERSION="1.0.0";
 const STOP=new Set(["va","la","cua","cho","voi","mot","nhung","cac","trong","tren","duoi","khi","thi","ma","da","se","co","khong","toi","ban","nay","do","gi","nao","the","nhu","tu","den","ve","hay","can","duoc","ra","vao","tai","theo","neu","vi","de","hon","rat","nhieu","duoc"]);
 function norm(v){return String(v||"").toLocaleLowerCase("vi").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").replace(/[^a-z0-9]+/g," ").trim();}
 function terms(v){return [...new Set(norm(v).split(/\s+/).filter(t=>t.length>2&&!STOP.has(t)))];}
 function overlap(a,b){const A=new Set(terms(a)),B=new Set(terms(b));if(!A.size||!B.size)return 0;let n=0;for(const t of A)if(B.has(t))n++;return n/(A.size+B.size-n);}
 function eligible(rows){return (Array.isArray(rows)?rows:[]).filter(r=>r&&r.id&&r.type!=="conversation"&&r.type!=="consolidation"&&String(r.content||"").trim());}
 function stableId(kind,ids){return "ub-consolidation-"+kind+"-"+ids.slice().sort().join("-").replace(/[^a-zA-Z0-9_-]/g,"").slice(0,150);}
 function propose(rows,now){
  const docs=eligible(rows),out=[],seen=new Set(),time=Number(now)||Date.now();
  for(let i=0;i<docs.length;i++)for(let j=i+1;j<docs.length;j++){
   const a=docs[i],b=docs[j],score=overlap([a.title,a.content].join(" "),[b.title,b.content].join(" "));
   if(score>=0.72){const ids=[a.id,b.id].sort(),id=stableId("duplicate",ids);if(!seen.has(id)){seen.add(id);out.push({id,type:"consolidation",proposalKind:"possible-duplicate",title:"Rà soát bản ghi có thể trùng",content:"Hai bản ghi có phần lớn từ khóa tương đồng ("+Math.round(score*100)+"%). Cần so sánh ngữ cảnh, thời điểm và nguồn trước khi quyết định.",sourceIds:ids,similarity:Number(score.toFixed(3)),status:"pending",confidence:"unverified",source:"memory-consolidation-engine",createdAt:time,updatedAt:time,schemaVersion:2});}}
  }
  for(const r of docs){
   const due=Number(r.reviewAfter||0),until=Number(r.validUntil||0),expired=until>0&&until<=time,review=due>0&&due<=time;
   if(expired||review){const kind=expired?"validity-expired":"review-due",id=stableId(kind,[r.id]);if(!seen.has(id)){seen.add(id);out.push({id,type:"consolidation",proposalKind:kind,title:expired?"Kiểm tra thời hạn hiệu lực":"Đến hạn rà soát bản ghi",content:expired?"Bản ghi đã qua validUntil; điều này không tự chứng minh nội dung sai.":"Bản ghi đã đến reviewAfter; cần kiểm tra xem còn phù hợp không.",sourceIds:[r.id],status:"pending",confidence:"unverified",source:"memory-consolidation-engine",createdAt:time,updatedAt:time,schemaVersion:2});}}
  }
  return out.slice(0,60);
 }
 function draftLesson(proposal,records){
  const byId=new Map((Array.isArray(records)?records:[]).map(r=>[r.id,r]));
  const sources=(proposal.sourceIds||[]).map(id=>byId.get(id)).filter(Boolean);
  if(!sources.length)throw Error("Không tìm thấy bản ghi nguồn còn tồn tại.");
  if(proposal.proposalKind!=="possible-duplicate")throw Error("Chỉ đề xuất trùng lặp mới có thể tạo bản ghi tổng hợp.");
  const snippets=sources.map((r,i)=>(i+1)+". "+(r.title||r.type)+": "+String(r.content||"").trim()).join("\n");
  return {id:"ub-consolidated-lesson-"+proposal.id.replace(/^ub-consolidation-/,""),type:"knowledge",title:"Bản tổng hợp cần kiểm chứng: "+(sources[0].title||"các ký ức liên quan"),content:"Tóm tắt tham khảo từ các bản ghi nguồn, chưa được xác minh độc lập. Hãy biên tập nội dung trước khi sử dụng:\n"+snippets,evidence:"Tổng hợp từ ID: "+sources.map(r=>r.id).join(", "),source:"approved-memory-consolidation",confidence:"unverified",createdAt:Date.now(),updatedAt:Date.now(),schemaVersion:2,tags:["consolidated","needs-review"],links:sources.map(r=>({id:r.id,relation:"derived_from"})),consolidation:{proposalId:proposal.id,sourceIds:sources.map(r=>r.id),humanApproved:true}};
 }
 function selfTest(){
  const rows=[{id:"a",type:"knowledge",title:"Bộ nhớ thống nhất",content:"Bộ nhớ lưu ký ức và liên kết tri thức",confidence:"unverified"},{id:"b",type:"knowledge",title:"Bộ nhớ và tri thức",content:"Lưu ký ức tri thức và liên kết bộ nhớ",confidence:"unverified"},{id:"c",type:"memory",title:"Hẹn kiểm tra",content:"Ghi chú rà soát",reviewAfter:10}];
  const proposals=propose(rows,20),duplicate=proposals.find(p=>p.proposalKind==="possible-duplicate"),stale=proposals.find(p=>p.proposalKind==="review-due");
  const lesson=duplicate?draftLesson(duplicate,rows):null;
  return [{name:"Phát hiện cặp có thể trùng",ok:!!duplicate},{name:"Chỉ rà soát khi có mốc thời hạn tường minh",ok:!!stale&&!propose(rows.filter(r=>r.id!=="c"),20).some(p=>p.proposalKind==="review-due")},{name:"Tổng hợp giữ ID nguồn",ok:!!lesson&&lesson.consolidation.sourceIds.length===2},{name:"Không tự thay đổi bản ghi nguồn",ok:rows[0].content==="Bộ nhớ lưu ký ức và liên kết tri thức"},{name:"ID đề xuất ổn định",ok:duplicate&&propose(rows,20).some(p=>p.id===duplicate.id)}];
 }
 root.UniversalBrainConsolidation=Object.freeze({VERSION,propose,draftLesson,selfTest});
})(window);
