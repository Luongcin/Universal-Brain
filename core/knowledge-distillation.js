/* Universal Brain — Knowledge Distillation Engine v1.1.0
 * Turns curated knowledge units into reviewable knowledge and assessment records.
 * This stores a curriculum; it does not train model weights or verify truth.
 */
(function(root){
"use strict";
const VERSION="1.1.0";
const slug=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const text=v=>typeof v==="string"?v.trim():"";
function validate(pkg){
 const errors=[];
 if(!pkg||typeof pkg!=="object")return {ok:false,errors:["Gói dữ liệu phải là object."]};
 if(!text(pkg.packageId))errors.push("Thiếu packageId.");
 if(!Array.isArray(pkg.items)||!pkg.items.length)errors.push("Gói phải có items không rỗng.");
 const seen=new Set();
 for(const [i,x] of (Array.isArray(pkg.items)?pkg.items:[]).entries()){
  for(const k of ["id","domain","topic","title","concept","explanation","scope","limitations"])if(!text(x&&x[k]))errors.push("Mục "+(i+1)+": thiếu "+k+".");
  if(x&&x.id){if(seen.has(x.id))errors.push("ID trùng trong gói: "+x.id);seen.add(x.id);}
  if(x&&x.questions!==undefined&&!Array.isArray(x.questions))errors.push("Mục "+(i+1)+": questions phải là mảng.");
  for(const q of (x&&Array.isArray(x.questions)?x.questions:[]))if(!text(q.question)||!text(q.expectedAnswer))errors.push("Mục "+(i+1)+": câu hỏi phải có câu hỏi và đáp án kỳ vọng.");
 }
 return {ok:errors.length===0,errors};
}
function recordsFrom(item,pkg,now){
 const id="ub-distill-v1-"+slug(item.id),questions=Array.isArray(item.questions)?item.questions:[],examples=Array.isArray(item.examples)?item.examples:[],prerequisites=Array.isArray(item.prerequisites)?item.prerequisites:[];
 const content=["KHÁI NIỆM: "+text(item.concept),"GIẢI THÍCH: "+text(item.explanation),examples.length?"VÍ DỤ:\n"+examples.map((v,i)=>(i+1)+". "+text(v)).join("\n"):"",prerequisites.length?"KIẾN THỨC TIỀN ĐỀ: "+prerequisites.join("; "):"","PHẠM VI ÁP DỤNG: "+text(item.scope),"GIỚI HẠN / NGOẠI LỆ: "+text(item.limitations)].filter(Boolean).join("\n\n");
 const knowledge={id,type:"knowledge",title:text(item.title),content,evidence:"Gói: "+text(pkg.title||pkg.packageId)+"\nNguồn: "+(item.sources||["Tổng hợp AI; cần kiểm chứng độc lập."]).join("; "),confidence:"unverified",verificationState:"unverified",source:"knowledge-distillation:"+pkg.packageId,domain:text(item.domain),topic:text(item.topic),concept:text(item.concept),examples,prerequisites,scope:text(item.scope),limitations:text(item.limitations),learningQuestions:questions,tags:["distilled",slug(item.domain),slug(item.topic)].filter(Boolean),createdAt:now,updatedAt:now,schemaVersion:2,links:[],distillation:{engineVersion:VERSION,packageId:pkg.packageId,itemId:item.id,status:"draft",requiresReview:true}};
 const assessments=questions.map((q,i)=>({id:"ub-distill-q-v1-"+slug(item.id)+"-"+(i+1),type:"question",title:"Tự kiểm tra: "+text(item.title),content:"CÂU HỎI: "+text(q.question)+"\nĐÁP ÁN KỲ VỌNG: "+text(q.expectedAnswer)+"\n\nMục kiến thức: "+id+"\nLưu ý: đáp án kỳ vọng cần được rà soát; đây chưa phải kết quả chấm tự động.",evidence:"Sinh từ learning unit "+item.id+" trong gói "+pkg.packageId,confidence:"unverified",source:"knowledge-distillation-assessment:"+pkg.packageId,createdAt:now,updatedAt:now,schemaVersion:2,tags:["distilled-assessment",slug(item.domain)],links:[{id,relation:"tests"}],distillation:{engineVersion:VERSION,packageId:pkg.packageId,itemId:item.id,questionIndex:i,status:"draft",requiresReview:true}}));
 return [knowledge,...assessments];
}
function distill(pkg,existing,now){
 const check=validate(pkg);if(!check.ok)throw Error(check.errors.join(" "));
 const rows=Array.isArray(existing)?existing:[],ids=new Set(rows.map(r=>r.id)),records=pkg.items.flatMap(item=>recordsFrom(item,pkg,now||Date.now())),added=records.filter(r=>!ids.has(r.id));
 return {valid:true,total:records.length,knowledgeCount:pkg.items.length,assessmentCount:records.length-pkg.items.length,added,skipped:records.length-added.length,records};
}
function selfTest(){
 const pkg={packageId:"test",items:[{id:"one",domain:"logic",topic:"test",title:"Test",concept:"Concept",explanation:"Explanation",scope:"Scope",limitations:"Limits",questions:[{question:"Q?",expectedAnswer:"A."}]}]};
 const a=validate(pkg),b=distill(pkg,[],1),c=distill(pkg,b.records,2),bad=validate({packageId:"bad",items:[{id:"x"}]});
 return [{name:"Validate complete package",ok:a.ok},{name:"Create knowledge and quiz records",ok:b.added.length===2&&b.knowledgeCount===1&&b.assessmentCount===1},{name:"Stable IDs and idempotence",ok:c.added.length===0&&c.skipped===2},{name:"Reject incomplete package",ok:!bad.ok}];
}
root.UniversalBrainDistillation={VERSION,validate,distill,selfTest};
})(typeof window!=="undefined"?window:globalThis);
