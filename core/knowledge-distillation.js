/* Universal Brain — Knowledge Distillation Engine v1.0.0
 * Converts curated, attributable learning units into reviewable memory records.
 * It stores knowledge; it does not train model weights or verify truth.
 */
(function(root){
"use strict";
const VERSION="1.0.0";
const slug=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const text=v=>typeof v==="string"?v.trim():"";
function validate(pkg){
 const errors=[];
 if(!pkg||typeof pkg!=="object")return {ok:false,errors:["Gói dữ liệu phải là object."]};
 if(!text(pkg.packageId))errors.push("Thiếu packageId.");
 if(!Array.isArray(pkg.items)||!pkg.items.length)errors.push("Gói phải có items không rỗng.");
 const seen=new Set();
 for(const [i,x] of (Array.isArray(pkg.items)?pkg.items:[]).entries()){
  const required=["id","domain","topic","title","concept","explanation","scope","limitations"];
  for(const k of required)if(!text(x&&x[k]))errors.push("Mục "+(i+1)+": thiếu "+k+".");
  if(x&&x.id){if(seen.has(x.id))errors.push("ID trùng trong gói: "+x.id);seen.add(x.id);}
  if(x&&x.questions!==undefined&&!Array.isArray(x.questions))errors.push("Mục "+(i+1)+": questions phải là mảng.");
 }
 return {ok:errors.length===0,errors};
}
function recordFrom(item,pkg,now){
 const questions=Array.isArray(item.questions)?item.questions:[];
 const examples=Array.isArray(item.examples)?item.examples:[];
 const prerequisites=Array.isArray(item.prerequisites)?item.prerequisites:[];
 const content=[
  "KHÁI NIỆM: "+text(item.concept),
  "GIẢI THÍCH: "+text(item.explanation),
  examples.length?"VÍ DỤ:\n"+examples.map((v,i)=>(i+1)+". "+text(v)).join("\n"):"",
  prerequisites.length?"KIẾN THỨC TIỀN ĐỀ: "+prerequisites.join("; "):"",
  "PHẠM VI ÁP DỤNG: "+text(item.scope),
  "GIỚI HẠN / NGOẠI LỆ: "+text(item.limitations),
  questions.length?"CÂU HỎI TỰ KIỂM TRA:\n"+questions.map((q,i)=>(i+1)+". "+text(q.question)+"\n   Đáp án kỳ vọng: "+text(q.expectedAnswer)).join("\n"):""
 ].filter(Boolean).join("\n\n");
 return {id:"ub-distill-v1-"+slug(item.id),type:"knowledge",title:text(item.title),content,evidence:"Nguồn gói: "+text(pkg.title||pkg.packageId)+(item.sources&&item.sources.length?"\nNguồn tham khảo: "+item.sources.join("; "):"\nNguồn: nội dung giáo trình nền tảng do Universal Brain cung cấp; cần đối chiếu nguồn độc lập."),confidence:"unverified",verificationState:"unverified",source:"knowledge-distillation:"+pkg.packageId,domain:text(item.domain),topic:text(item.topic),concept:text(item.concept),examples,prerequisites,scope:text(item.scope),limitations:text(item.limitations),learningQuestions:questions,tags:["distilled",slug(item.domain),slug(item.topic)].filter(Boolean),createdAt:now,updatedAt:now,schemaVersion:2,links:[],distillation:{engineVersion:VERSION,packageId:pkg.packageId,itemId:item.id,status:"draft",requiresReview:true}};
}
function distill(pkg,existing,now){
 const check=validate(pkg);if(!check.ok)throw Error(check.errors.join(" "));
 const rows=Array.isArray(existing)?existing:[],ids=new Set(rows.map(r=>r.id));
 const records=pkg.items.map(item=>recordFrom(item,pkg,now||Date.now()));
 const fresh=records.filter(r=>!ids.has(r.id));
 return {valid:true,total:records.length,added:fresh,skipped:records.length-fresh.length,records};
}
function selfTest(){
 const pkg={packageId:"test",items:[{id:"one",domain:"logic",topic:"test",title:"Test",concept:"Concept",explanation:"Explanation",scope:"Scope",limitations:"Limits",questions:[]}]};
 const a=validate(pkg),b=distill(pkg,[],1),c=distill(pkg,b.records,2);
 const bad=validate({packageId:"bad",items:[{id:"x"}]});
 return [{name:"Validate package",ok:a.ok},{name:"Create structured record",ok:b.added.length===1&&b.added[0].confidence==="unverified"},{name:"Stable ID / idempotence",ok:c.added.length===0&&c.skipped===1},{name:"Reject incomplete item",ok:!bad.ok}];
}
root.UniversalBrainDistillation={VERSION,validate,distill,selfTest};
})(typeof window!=="undefined"?window:globalThis);
