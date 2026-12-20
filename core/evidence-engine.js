/* Universal Brain — Evidence Review Engine v1.0.0 */
(function(root){
"use strict";
const text=v=>String(v==null?"":v).trim();
function norm(v){return text(v).toLocaleLowerCase("vi").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").replace(/[^a-z0-9]+/g," ").trim();}
function audit(records){
 const rows=(Array.isArray(records)?records:[]).filter(r=>r&&["knowledge","memory","skill","reflection"].includes(r.type));
 const empty=rows.filter(r=>!text(r.evidence)),unverified=rows.filter(r=>!r.confidence||r.confidence==="unverified"),partial=rows.filter(r=>r.confidence==="partial"),verifiedLabel=rows.filter(r=>r.confidence==="verified"),conflicts=[],seen=new Set(),byId=new Map(rows.map(r=>[r.id,r]));
 for(const r of rows)for(const l of (Array.isArray(r.links)?r.links:[])){if(!l||!l.id||!["possible_conflict","contradicts"].includes(l.relation))continue;const k=[String(r.id),String(l.id)].sort().join("::");if(!seen.has(k)){seen.add(k);conflicts.push({from:r.id,to:l.id,relation:l.relation,sourceExists:byId.has(l.id)});}}
 const groups=new Map();for(const r of rows){const k=norm(r.evidence);if(k){if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r.id);}}
 const repeatedSources=[...groups.entries()].filter(([,ids])=>ids.length>1).map(([source,ids])=>({source,recordIds:ids,count:ids.length}));
 return {records:rows.length,withEvidence:rows.length-empty.length,withoutEvidence:empty.length,unverified:unverified.length,partial:partial.length,verifiedLabel:verifiedLabel.length,explicitConflicts:conflicts.length,conflicts,repeatedSources,warning:"Nhãn xác thực và trường nguồn do dữ liệu/người dùng cung cấp; engine không kiểm tra độc lập nguồn, tính đúng hoặc tính độc lập của bằng chứng."};
}
function review(query,ranked,records){
 const byId=new Map((Array.isArray(records)?records:[]).map(r=>[r.id,r]));
 const items=(Array.isArray(ranked)?ranked:[]).slice(0,12).map(r=>{const evidence=text(r.evidence),links=(Array.isArray(r.links)?r.links:[]).filter(l=>l&&["possible_conflict","contradicts","supports"].includes(l.relation));return {id:r.id,title:r.title||r.id,type:r.type,confidence:r.confidence||"unverified",hasEvidence:!!evidence,evidence,sourceLabel:text(r.source)||"unspecified",relevance:Number(r.relevance)||0,explicitLinks:links.map(l=>({relation:l.relation,id:l.id,title:(byId.get(l.id)||{}).title||l.id})),status:links.some(l=>["possible_conflict","contradicts"].includes(l.relation))?"conflict-flagged":!evidence?"missing-evidence":(["verified","partial"].includes(r.confidence)?"human-labelled-review":"unverified")};});
 const conflicts=items.filter(x=>x.status==="conflict-flagged").length,withEvidence=items.filter(x=>x.hasEvidence).length;
 return {query:text(query),items,summary:{retrieved:items.length,withEvidence,withoutEvidence:items.length-withEvidence,explicitConflictFlags:conflicts,coverage:items.length?Number((withEvidence/items.length).toFixed(2)):0},warning:"Có nguồn không đồng nghĩa nguồn đáng tin; thiếu liên kết mâu thuẫn không chứng minh không có mâu thuẫn."};
}
function selfTest(){
 const rows=[{id:"a",type:"knowledge",title:"A",evidence:"Tài liệu X",confidence:"unverified",links:[{id:"b",relation:"possible_conflict"}]},{id:"b",type:"knowledge",title:"B",evidence:"Tài liệu X",confidence:"verified"},{id:"c",type:"memory",title:"C",confidence:"unverified"}],a=audit(rows),r=review("A",[Object.assign({},rows[0],{relevance:.8}),rows[2]],rows);
 return [{name:"Đếm nguồn có và thiếu",ok:a.withEvidence===2&&a.withoutEvidence===1},{name:"Phát hiện mâu thuẫn được khai báo",ok:a.explicitConflicts===1&&r.summary.explicitConflictFlags===1},{name:"Gắn nhãn nguồn lặp, không coi là độc lập",ok:a.repeatedSources.length===1&&a.repeatedSources[0].count===2},{name:"Không tự đổi trạng thái xác thực",ok:rows[0].confidence==="unverified"&&rows[1].confidence==="verified"},{name:"Cảnh báo giới hạn",ok:a.warning.length>0&&r.warning.length>0}];
}
root.UniversalBrainEvidence=Object.freeze({VERSION:"1.0.0",audit,review,selfTest});
})(typeof window!=="undefined"?window:globalThis);
