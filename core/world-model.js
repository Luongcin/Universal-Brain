/* Universal Brain World Model & Hypothesis Lab
 * Builds a bounded, evidence-labelled snapshot from existing memory records.
 * Hypotheses remain proposals. This module does not establish causality or truth.
 */
(function(root){
 "use strict";
 function text(v){return String(v==null?"":v).trim();}
 function tokens(v){return [...new Set((window.UniversalBrainCore?window.UniversalBrainCore.tokenize(v):text(v).toLowerCase().split(/\s+/)).filter(Boolean))];}
 function overlap(a,b){const A=new Set(tokens(a)),B=new Set(tokens(b));if(!A.size||!B.size)return 0;let n=0;for(const t of A)if(B.has(t))n++;return n/(A.size+B.size-n);}
 function buildWorld(records,options){
  const rows=(Array.isArray(records)?records:[]).filter(r=>r&&r.type!=="conversation"&&text(r.content));
  const max=Math.max(1,Math.min(250,Number(options&&options.maxNodes)||180));
  const selected=rows.slice().sort((a,b)=>(Number(b.updatedAt||b.createdAt)||0)-(Number(a.updatedAt||a.createdAt)||0)).slice(0,max);
  const ids=new Set(selected.map(r=>r.id));
  const nodes=selected.map(r=>({
   id:r.id,label:text(r.title)||text(r.content).slice(0,90),kind:r.type||"unknown",
   confidence:r.confidence||"unverified",source:text(r.source)||"unspecified",
   hasEvidence:!!text(r.evidence),createdAt:Number(r.createdAt)||null,updatedAt:Number(r.updatedAt)||null
  }));
  const edges=[];
  for(const r of selected)for(const link of (Array.isArray(r.links)?r.links:[])){
   if(link&&ids.has(link.id))edges.push({from:r.id,to:link.id,relation:text(link.relation)||"related",weight:Number(link.score)||null});
  }
  const byType={};for(const n of nodes)byType[n.kind]=(byType[n.kind]||0)+1;
  return {version:"1.0.0",nodes,edges,summary:{nodeCount:nodes.length,edgeCount:edges.length,byType,isolatedNodes:nodes.filter(n=>!edges.some(e=>e.from===n.id||e.to===n.id)).length},limitations:["Đồ thị phản ánh những gì đã lưu, không phải bản sao đầy đủ của thế giới thực.","Liên kết không chứng minh quan hệ nhân quả.","Chỉ xét tối đa "+max+" bản ghi gần đây trong lần dựng này."]};
 }
 function proposeHypotheses(query,records,options){
  const q=text(query),rows=(Array.isArray(records)?records:[]).filter(r=>r&&r.type!=="conversation"&&text(r.content));
  const ranked=window.UniversalBrainCore?window.UniversalBrainCore.retrieve(q,rows,{limit:Math.min(8,Number(options&&options.limit)||6)}):rows.slice(0,6).map(r=>Object.assign({},r,{relevance:overlap(q,[r.title,r.content].join(" "))})).sort((a,b)=>b.relevance-a.relevance).slice(0,6);
  return ranked.filter(r=>r.relevance>=0.12).slice(0,5).map((r,i)=>{
   const links=Array.isArray(r.links)?r.links:[];
   const supporting=links.filter(l=>l.relation==="supports").map(l=>l.id);
   const opposing=links.filter(l=>l.relation==="possible_conflict"||l.relation==="contradicts").map(l=>l.id);
   return {
    id:"hyp-"+String(r.id),rank:i+1,statement:"Giả thuyết cần kiểm tra: nội dung bản ghi “"+(text(r.title)||text(r.content).slice(0,100))+"” có thể liên quan đến câu hỏi “"+q.slice(0,180)+"”.",
    originRecordId:r.id,relevance:Number(r.relevance.toFixed(3)),recordConfidence:r.confidence||"unverified",
    supportingRecordIds:supporting,opposingRecordIds:opposing,
    testPlan:["Xác định thuật ngữ và phạm vi của giả thuyết.","Tìm bằng chứng độc lập có thể ủng hộ và phản bác.","Kiểm tra điều kiện, thời điểm và trường hợp ngoại lệ.","Chỉ cập nhật trạng thái sau khi lưu kết quả kiểm tra và nguồn."],
    status:"proposed-not-tested"
   };
  });
 }
 function evaluateHypotheses(hypotheses,records){
  const byId=new Map((Array.isArray(records)?records:[]).map(r=>[r.id,r]));
  return (Array.isArray(hypotheses)?hypotheses:[]).map(h=>{
   const supporting=(h.supportingRecordIds||[]).map(id=>byId.get(id)).filter(Boolean);
   const opposing=(h.opposingRecordIds||[]).map(id=>byId.get(id)).filter(Boolean);
   const origin=byId.get(h.originRecordId);
   const evidence=[origin,...supporting,...opposing].filter(Boolean);
   const independent=evidence.filter(r=>text(r.evidence));
   const verified=evidence.filter(r=>r.confidence==="verified");
   return Object.assign({},h,{assessment:{
    supportingCount:supporting.length,opposingCount:opposing.length,
    evidenceCount:independent.length,verifiedCount:verified.length,
    verdict:"undetermined",
    explanation:opposing.length?"Có liên kết phản bác tiềm năng; cần đọc và đối chiếu bản ghi gốc.":independent.length?"Có nguồn/bằng chứng được ghi kèm nhưng chưa đủ để xác nhận giả thuyết.":"Chưa có bằng chứng được ghi kèm; giả thuyết vẫn chưa được kiểm tra."
   }});
  });
 }
 function analyze(query,records){
  const world=buildWorld(records),hypotheses=proposeHypotheses(query,records),assessments=evaluateHypotheses(hypotheses,records);
  return {world,hypotheses:assessments,mode:"evidence-bounded-world-model",warning:"Không suy ra quan hệ nhân quả từ tương quan hoặc liên kết ký ức."};
 }
 function selfTest(){
  const rows=[
   {id:"w1",type:"knowledge",title:"Nhiệt độ ảnh hưởng tốc độ",content:"Nhiệt độ và tốc độ phản ứng",evidence:"Nguồn thử nghiệm A",confidence:"partial",createdAt:10,links:[{id:"w2",relation:"supports"}]},
   {id:"w2",type:"knowledge",title:"Thử nghiệm độc lập",content:"Đo tốc độ phản ứng",evidence:"Nguồn thử nghiệm B",confidence:"verified",createdAt:11,links:[{id:"w1",relation:"possible_conflict"}]},
   {id:"w3",type:"memory",title:"Ghi nhận khác",content:"Một trải nghiệm khác",confidence:"unverified",createdAt:12}
  ];
  const world=buildWorld(rows),hyp=proposeHypotheses("nhiệt độ tốc độ phản ứng",rows),checked=evaluateHypotheses(hyp,rows);
  return [
   {name:"Dựng nút từ ký ức",ok:world.summary.nodeCount===3},
   {name:"Dựng cạnh từ liên kết",ok:world.edges.some(e=>e.from==="w1"&&e.to==="w2")},
   {name:"Tạo giả thuyết có nguồn gốc",ok:hyp.length>0&&!!hyp[0].originRecordId},
   {name:"Không tự kết luận đúng sai",ok:checked.every(h=>h.assessment.verdict==="undetermined")},
   {name:"Đếm bằng chứng được ghi",ok:checked.every(h=>typeof h.assessment.evidenceCount==="number")}
  ];
 }
 root.UniversalBrainWorld=Object.freeze({buildWorld,proposeHypotheses,evaluateHypotheses,analyze,selfTest});
})(window);
