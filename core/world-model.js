/* Universal Brain World Model & Bounded Reasoning.
 * Graph edges are user/data-declared relations, not proof of causality or truth.
 */
(function(root){
 "use strict";
 function text(v){return String(v==null?"":v).trim();}
 function tokens(v){return [...new Set((root.UniversalBrainCore?root.UniversalBrainCore.tokenize(v):text(v).toLowerCase().split(/\s+/)).filter(Boolean))];}
 function overlap(a,b){const A=new Set(tokens(a)),B=new Set(tokens(b));if(!A.size||!B.size)return 0;let n=0;for(const t of A)if(B.has(t))n++;return n/(A.size+B.size-n);}
 function buildWorld(records,options){
  const rows=(Array.isArray(records)?records:[]).filter(r=>r&&r.type!=="conversation"&&text(r.content));
  const max=Math.max(1,Math.min(250,Number(options&&options.maxNodes)||180));
  const selected=rows.slice().sort((a,b)=>(Number(b.updatedAt||b.createdAt)||0)-(Number(a.updatedAt||a.createdAt)||0)).slice(0,max);
  const ids=new Set(selected.map(r=>r.id));
  const nodes=selected.map(r=>({id:r.id,label:text(r.title)||text(r.content).slice(0,90),kind:r.type||"unknown",confidence:r.confidence||"unverified",source:text(r.source)||"unspecified",hasEvidence:!!text(r.evidence),createdAt:Number(r.createdAt)||null,updatedAt:Number(r.updatedAt)||null}));
  const edges=[];
  for(const r of selected)for(const link of (Array.isArray(r.links)?r.links:[])){
   if(link&&ids.has(link.id))edges.push({from:r.id,to:link.id,relation:text(link.relation)||"related",weight:Number(link.score)||null});
  }
  const byType={};for(const n of nodes)byType[n.kind]=(byType[n.kind]||0)+1;
  return {version:"1.1.0",nodes,edges,summary:{nodeCount:nodes.length,edgeCount:edges.length,byType,isolatedNodes:nodes.filter(n=>!edges.some(e=>e.from===n.id||e.to===n.id)).length},limitations:["Đồ thị phản ánh những gì đã lưu, không phải bản sao đầy đủ của thế giới thực.","Liên kết không chứng minh quan hệ nhân quả.","Chỉ xét tối đa "+max+" bản ghi gần đây trong lần dựng này."]};
 }
 function retrieve(query,rows,options){
  if(root.UniversalBrainRetrieval)return root.UniversalBrainRetrieval.retrieve(query,rows,{limit:Math.min(12,Number(options&&options.limit)||8),maxCandidates:options&&options.maxCandidates,now:options&&options.now});
  return root.UniversalBrainCore?root.UniversalBrainCore.retrieve(query,rows,{limit:Math.min(12,Number(options&&options.limit)||8)}):[];
 }
 function proposeHypotheses(query,records,options){
  const q=text(query),rows=(Array.isArray(records)?records:[]).filter(r=>r&&r.type!=="conversation"&&text(r.content));
  return retrieve(q,rows,options).filter(r=>r.relevance>=.12).slice(0,5).map((r,i)=>{
   const links=Array.isArray(r.links)?r.links:[];
   const supporting=links.filter(l=>l.relation==="supports").map(l=>l.id),opposing=links.filter(l=>["possible_conflict","contradicts"].includes(l.relation)).map(l=>l.id);
   return {id:"hyp-"+String(r.id),rank:i+1,statement:"Giả thuyết cần kiểm tra: nội dung bản ghi “"+(text(r.title)||text(r.content).slice(0,100))+"” có thể liên quan đến câu hỏi “"+q.slice(0,180)+"”.",originRecordId:r.id,relevance:Number(r.relevance.toFixed(3)),recordConfidence:r.confidence||"unverified",supportingRecordIds:supporting,opposingRecordIds:opposing,testPlan:["Xác định thuật ngữ và phạm vi của giả thuyết.","Tìm bằng chứng độc lập có thể ủng hộ và phản bác.","Kiểm tra điều kiện, thời điểm và trường hợp ngoại lệ.","Chỉ cập nhật trạng thái sau khi lưu kết quả kiểm tra và nguồn."],status:"proposed-not-tested"};
  });
 }
 function evaluateHypotheses(hypotheses,records){
  const byId=new Map((Array.isArray(records)?records:[]).map(r=>[r.id,r]));
  return (Array.isArray(hypotheses)?hypotheses:[]).map(h=>{
   const supporting=(h.supportingRecordIds||[]).map(id=>byId.get(id)).filter(Boolean),opposing=(h.opposingRecordIds||[]).map(id=>byId.get(id)).filter(Boolean),origin=byId.get(h.originRecordId);
   const evidence=[origin,...supporting,...opposing].filter(Boolean),withSource=evidence.filter(r=>text(r.evidence)),labelled=evidence.filter(r=>r.confidence==="verified");
   return Object.assign({},h,{assessment:{supportingCount:supporting.length,opposingCount:opposing.length,evidenceCount:withSource.length,verifiedLabelCount:labelled.length,verdict:"undetermined",explanation:opposing.length?"Có liên kết phản bác tiềm năng; cần đọc và đối chiếu bản ghi gốc.":withSource.length?"Có nguồn/bằng chứng được ghi kèm nhưng chưa đủ để xác nhận giả thuyết.":"Chưa có bằng chứng được ghi kèm; giả thuyết vẫn chưa được kiểm tra."}});
  });
 }
 function reason(query,records,options){
  const rows=(Array.isArray(records)?records:[]).filter(r=>r&&r.id&&r.type!=="conversation"&&text(r.content));
  const maxNodes=Math.max(8,Math.min(120,Number(options&&options.maxReasoningNodes)||48));
  const seeds=retrieve(query,rows,{limit:Math.min(8,Number(options&&options.limit)||6),maxCandidates:options&&options.maxCandidates});
  const byId=new Map(rows.map(r=>[r.id,r])),outgoingIndex=new Map(),incomingIndex=new Map();
  let indexedEdges=0;const maxIndexedEdges=Math.max(32,maxNodes*8);
  for(const r of rows){
   for(const l of (Array.isArray(r.links)?r.links:[])){
    if(!l||!l.id||indexedEdges>=maxIndexedEdges)continue;
    const edge={from:r.id,to:l.id,relation:text(l.relation)||"related"};
    if(!outgoingIndex.has(String(r.id)))outgoingIndex.set(String(r.id),[]);
    if(!incomingIndex.has(String(l.id)))incomingIndex.set(String(l.id),[]);
    outgoingIndex.get(String(r.id)).push(edge);incomingIndex.get(String(l.id)).push(edge);indexedEdges++;
   }
   if(indexedEdges>=maxIndexedEdges)break;
  }
  const seen=new Set(seeds.map(s=>s.id)),queue=seeds.slice(0,4).map(s=>({id:s.id,depth:0,path:[]})),related=[];
  while(queue.length&&related.length<maxNodes){
   const current=queue.shift();if(current.depth>=2)continue;
   const outgoing=outgoingIndex.get(String(current.id))||[],incoming=incomingIndex.get(String(current.id))||[];
   for(const edge of outgoing.concat(incoming)){
    if(related.length>=maxNodes)break;
    const id=edge.from===current.id?edge.to:edge.from;if(seen.has(id))continue;
    const record=byId.get(id);if(!record)continue;seen.add(id);
    const item={record,depth:current.depth+1,relation:edge.relation,path:current.path.concat([edge])};
    related.push(item);queue.push({id,depth:item.depth,path:item.path});
   }
  }
  const supportRelations=new Set(["supports","support","evidence_for"]),contradictRelations=new Set(["contradicts","possible_conflict","opposes","refutes"]);
  const seedIds=new Set(seeds.map(x=>x.id)),classified=[],edgeSeen=new Set();
  for(const item of related){const key=[item.path.map(e=>e.from+">"+e.to+":"+e.relation).join("|"),item.record.id].join("::");if(!edgeSeen.has(key)){edgeSeen.add(key);classified.push(item);}}
  for(const seed of seeds){
   if(classified.length>=maxNodes)break;
   const source=byId.get(seed.id);if(!source)continue;
   for(const link of (Array.isArray(source.links)?source.links:[])){
    if(classified.length>=maxNodes)break;
    const target=byId.get(link&&link.id);if(!target)continue;
    const relation=text(link.relation)||"related";
    const key=source.id+">"+target.id+":"+relation;if(edgeSeen.has(key))continue;edgeSeen.add(key);
    classified.push({record:target,depth:1,relation,path:[{from:source.id,to:target.id,relation}]});
   }
  }
  const supporting=[],contradicting=[],other=[];
  for(const item of classified){if(supportRelations.has(item.relation))supporting.push(item);else if(contradictRelations.has(item.relation))contradicting.push(item);else other.push(item);}
  const missingSource=seeds.filter(r=>!text(r.evidence)).map(r=>r.id);
  const result={
   query:text(query),seeds:seeds.map(r=>({id:r.id,title:r.title||r.id,relevance:r.relevance,confidence:r.confidence||"unverified",hasEvidence:!!text(r.evidence)})),
   supporting:supporting.map(x=>({id:x.record.id,title:x.record.title||x.record.id,relation:x.relation,depth:x.depth,path:x.path})),
   contradicting:contradicting.map(x=>({id:x.record.id,title:x.record.title||x.record.id,relation:x.relation,depth:x.depth,path:x.path})),
   related:other.slice(0,20).map(x=>({id:x.record.id,title:x.record.title||x.record.id,relation:x.relation,depth:x.depth})),
   gaps:{noRetrievedMemory:seeds.length===0,missingSourceIds:missingSource,explicitContradictions:contradicting.length,unresolvedSeedIds:seeds.filter(s=>!rows.some(r=>(r.links||[]).some(l=>l&&l.id===s.id))).map(s=>s.id)},
   steps:["Truy xuất các ký ức khớp với câu hỏi.","Mở rộng tối đa hai bước qua liên kết đã lưu.","Tách riêng liên kết ủng hộ, phản bác và liên quan khác.","Đánh dấu phần thiếu nguồn và mâu thuẫn chưa giải quyết.","Giữ kết luận ở trạng thái chưa xác định cho tới khi có kiểm tra độc lập."],
   verdict:"undetermined",limits:{maxReasoningNodes:maxNodes,maxIndexedEdges,visitedRelated:related.length,classifiedNodes:classified.length,seedCount:seedIds.size},
   warning:"Đây là suy luận cấu trúc có giới hạn từ quan hệ đã lưu; không chứng minh tính đúng, quan hệ nhân quả hay sự độc lập của nguồn."
  };
  return result;
 }
 function analyze(query,records,options){
  const world=buildWorld(records,{maxNodes:options&&options.maxNodes}),hypotheses=evaluateHypotheses(proposeHypotheses(query,records,options),records);
  return {world,hypotheses,reasoning:reason(query,records,options),mode:"bounded-evidence-world-model",warning:"Không suy ra quan hệ nhân quả từ tương quan hoặc liên kết ký ức."};
 }
 function selfTest(){
  const rows=[
   {id:"w1",type:"knowledge",title:"Nhiệt độ ảnh hưởng tốc độ",content:"Nhiệt độ và tốc độ phản ứng",evidence:"Nguồn thử nghiệm A",confidence:"partial",createdAt:10,links:[{id:"w2",relation:"supports"}]},
   {id:"w2",type:"knowledge",title:"Thử nghiệm phản bác",content:"Đo tốc độ phản ứng ở điều kiện khác",evidence:"Nguồn thử nghiệm B",confidence:"verified",createdAt:11,links:[{id:"w1",relation:"possible_conflict"}]},
   {id:"w3",type:"memory",title:"Ghi nhận khác",content:"Một trải nghiệm khác",confidence:"unverified",createdAt:12}
  ];
  const world=buildWorld(rows),hyp=proposeHypotheses("nhiệt độ tốc độ phản ứng",rows),checked=evaluateHypotheses(hyp,rows),reasoned=reason("nhiệt độ tốc độ phản ứng",rows);
  return [
   {name:"Dựng nút từ ký ức",ok:world.summary.nodeCount===3},
   {name:"Dựng cạnh từ liên kết",ok:world.edges.some(e=>e.from==="w1"&&e.to==="w2")},
   {name:"Tạo giả thuyết có nguồn gốc",ok:hyp.length>0&&!!hyp[0].originRecordId},
   {name:"Không tự kết luận đúng sai",ok:checked.every(h=>h.assessment.verdict==="undetermined")},
   {name:"Đếm bằng chứng được ghi",ok:checked.every(h=>typeof h.assessment.evidenceCount==="number")},
   {name:"Tách liên kết hỗ trợ và mâu thuẫn",ok:reasoned.supporting.length>0&&reasoned.contradicting.length>0},
   {name:"Giới hạn số bước suy luận",ok:reasoned.related.length<=48&&reasoned.verdict==="undetermined"},
   {name:"Giới hạn mở rộng và lập chỉ mục cạnh",ok:reasoned.limits.visitedRelated<=48&&reasoned.limits.classifiedNodes<=48&&reasoned.limits.maxIndexedEdges===384}
  ];
 }
 root.UniversalBrainWorld=Object.freeze({buildWorld,proposeHypotheses,evaluateHypotheses,reason,analyze,selfTest});
})(typeof window!=="undefined"?window:globalThis);
