/* Universal Brain — Knowledge Graph Engine v1.0.0
 * Builds a transparent graph from stored knowledge; candidate links are not facts.
 */
(function(root){
"use strict";
function norm(s){return String(s||"").toLocaleLowerCase("vi").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").replace(/[^a-z0-9]+/g," ").trim();}
function terms(s){return [...new Set(norm(s).split(/\s+/).filter(x=>x.length>2))];}
function overlap(a,b){const A=new Set(terms(a)),B=new Set(terms(b));if(!A.size||!B.size)return 0;let n=0;for(const t of A)if(B.has(t))n++;return n/(A.size+B.size-n);}
function build(rows){
 const all=Array.isArray(rows)?rows:[],knowledge=all.filter(r=>r&&r.type==="knowledge"),questions=all.filter(r=>r&&r.type==="question"),nodes=knowledge.map(r=>({id:r.id,title:r.title||r.id,kind:"knowledge",domain:r.domain||"Chưa phân loại",topic:r.topic||"",confidence:r.confidence||"unverified"})).concat(questions.map(r=>({id:r.id,title:r.title||r.id,kind:"question",domain:"Câu hỏi",topic:"",confidence:r.confidence||"unverified"}))),edges=[],candidates=[];
 const byTitle=new Map();for(const k of knowledge){for(const key of [k.title,k.topic,k.concept])if(key)byTitle.set(norm(key),k);}
 for(const k of knowledge){for(const pre of (Array.isArray(k.prerequisites)?k.prerequisites:[])){const target=byTitle.get(norm(pre));if(target&&target.id!==k.id)edges.push({from:target.id,to:k.id,relation:"prerequisite",evidence:"Khớp tên tiền đề được khai báo trong bản ghi."});}}
 for(const q of questions)for(const l of (q.links||[]))if(l&&l.id&&knowledge.some(k=>k.id===l.id))edges.push({from:q.id,to:l.id,relation:"tests",evidence:"Liên kết tường minh trong bản ghi câu hỏi."});
 for(let i=0;i<knowledge.length;i++)for(let j=i+1;j<knowledge.length;j++){const a=knowledge[i],b=knowledge[j];if(a.domain!==b.domain){const score=overlap([a.title,a.topic,a.concept].join(" "),[b.title,b.topic,b.concept].join(" "));if(score>=0.25)candidates.push({from:a.id,to:b.id,score:Number(score.toFixed(2)),relation:"possible-cross-domain",status:"candidate"});}}
 return {nodes,edges,candidates:candidates.sort((a,b)=>b.score-a.score).slice(0,80),summary:{knowledge:knowledge.length,questions:questions.length,domains:new Set(knowledge.map(n=>n.domain||"Chưa phân loại")).size,explicitEdges:edges.length,crossDomainCandidates:candidates.length},warning:"Liên kết tiền đề dựa trên tên đã khai báo; liên kết liên lĩnh vực chỉ là gợi ý từ khóa, không chứng minh quan hệ khoa học."};
}
function selfTest(){const rows=[{id:"a",type:"knowledge",title:"Logic",topic:"Logic",domain:"Toán",prerequisites:[]},{id:"b",type:"knowledge",title:"Suy luận",topic:"Suy luận",domain:"AI",prerequisites:["Logic"]},{id:"q",type:"question",title:"Q",links:[{id:"b",relation:"tests"}]}];const g=build(rows);return [{name:"Tạo nút kiến thức và câu hỏi",ok:g.nodes.length===3&&g.nodes.filter(n=>n.kind==="knowledge").length===2&&g.nodes.filter(n=>n.kind==="question").length===1},{name:"Tạo cạnh tiền đề tường minh",ok:g.edges.some(e=>e.relation==="prerequisite"&&e.from==="a"&&e.to==="b")},{name:"Giữ liên kết câu hỏi",ok:g.edges.some(e=>e.relation==="tests")},{name:"Không gán ứng viên liên lĩnh vực thành sự thật",ok:g.candidates.every(c=>c.status==="candidate")}];}
root.UniversalBrainGraph=Object.freeze({VERSION:"1.0.0",build,selfTest});
})(typeof window!=="undefined"?window:globalThis);
