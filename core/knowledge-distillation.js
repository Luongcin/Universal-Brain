/* Universal Brain — Knowledge Distillation Engine v1.2.0
 * Turns curated knowledge units into reviewable records with explicit source provenance.
 * A source link is not proof of truth; this engine never verifies or trains model weights.
 */
(function(root){
"use strict";
const VERSION="1.2.0";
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
  if(x&&x.sourceRefs!==undefined){
   if(!Array.isArray(x.sourceRefs)||!x.sourceRefs.length)errors.push("Mục "+(i+1)+": sourceRefs phải là mảng không rỗng khi được khai báo.");
   else for(const source of x.sourceRefs){
    const valid=typeof source?.url==="string"&&/^https:\/\/[^\s/]+(?:\/[^\s]*)?$/i.test(source.url);
    if(!text(source.title)||!valid)errors.push("Mục "+(i+1)+": sourceRef cần tiêu đề và URL HTTPS hợp lệ.");
    if(source.reviewStatus&&source.reviewStatus!=="reference-only-not-content-verified")errors.push("Mục "+(i+1)+": gói seed không được tự nhận đã xác minh nội dung.");
   }
  }
  for(const q of (x&&Array.isArray(x.questions)?x.questions:[]))if(!text(q.question)||!text(q.expectedAnswer))errors.push("Mục "+(i+1)+": câu hỏi phải có câu hỏi và đáp án kỳ vọng.");
 }
 return {ok:errors.length===0,errors};
}
function recordsFrom(item,pkg,now){
 const id="ub-distill-v1-"+slug(item.id),questions=Array.isArray(item.questions)?item.questions:[],examples=Array.isArray(item.examples)?item.examples:[],prerequisites=Array.isArray(item.prerequisites)?item.prerequisites:[];
 const content=["KHÁI NIỆM: "+text(item.concept),"GIẢI THÍCH: "+text(item.explanation),examples.length?"VÍ DỤ:\n"+examples.map((v,i)=>(i+1)+". "+text(v)).join("\n"):"",Array.isArray(item.counterexamples)&&item.counterexamples.length?"PHẢN VÍ DỤ / TRƯỜNG HỢP BIÊN:\n"+item.counterexamples.map((v,i)=>(i+1)+". "+text(v)).join("\n"):"",Array.isArray(item.misconceptions)&&item.misconceptions.length?"NGỘ NHẬN CẦN TRÁNH:\n"+item.misconceptions.map((v,i)=>(i+1)+". "+text(v)).join("\n"):"",Array.isArray(item.applications)&&item.applications.length?"ỨNG DỤNG:\n"+item.applications.map((v,i)=>(i+1)+". "+text(v)).join("\n"):"",prerequisites.length?"KIẾN THỨC TIỀN ĐỀ: "+prerequisites.join("; "):"","PHẠM VI ÁP DỤNG: "+text(item.scope),"GIỚI HẠN / NGOẠI LỆ: "+text(item.limitations)].filter(Boolean).join("\n\n");
 const sourceRefs=Array.isArray(item.sourceRefs)?item.sourceRefs:[],sourceUrl=sourceRefs[0]&&sourceRefs[0].url||"";
 const teacherGenerated=!sourceRefs.length; const qualityStatus=text(item.qualityStatus)||(teacherGenerated?"needs-substantive-review":"needs-human-source-review"); const qualityIssues=Array.isArray(item.qualityIssues)?item.qualityIssues:[]; const provenance={status:teacherGenerated?"teacher-generated-not-source-verified":"reference-linked-not-content-verified",basis:teacherGenerated?"model-general-knowledge-synthesis":"external-reference-links",referenceCount:sourceRefs.length,reviewStatus:"unverified",verificationRequired:true,qualityStatus,qualityIssues};
 const evidence="Gói: "+text(pkg.title||pkg.packageId)+"\nNguồn tham khảo: "+(sourceRefs.length?sourceRefs.map(s=>text(s.title)+" — "+text(s.url)).join("; "):(item.sources||["Tổng hợp AI; cần kiểm chứng độc lập."]).join("; "));
 const knowledge={id,type:"knowledge",title:text(item.title),content,evidence,confidence:"unverified",verificationState:"unverified",source:teacherGenerated?"teacher-model-distillation:"+pkg.packageId:"knowledge-distillation:"+pkg.packageId,sourceRefs,sourceUrl,provenance,domain:text(item.domain),topic:text(item.topic),concept:text(item.concept),examples,prerequisites,scope:text(item.scope),limitations:text(item.limitations),relatedConcepts:Array.isArray(item.relatedConcepts)?item.relatedConcepts:[],qualityStatus,qualityIssues,learningQuestions:questions,tags:["distilled",slug(item.domain),slug(item.topic)].filter(Boolean),createdAt:now,updatedAt:now,schemaVersion:2,links:[],distillation:{engineVersion:VERSION,packageId:pkg.packageId,itemId:item.id,status:"draft",requiresReview:true}};
 const assessments=questions.map((q,i)=>({id:"ub-distill-q-v1-"+slug(item.id)+"-"+(i+1),type:"question",title:"Tự kiểm tra: "+text(item.title),content:"CÂU HỎI: "+text(q.question)+"\nĐÁP ÁN KỲ VỌNG: "+text(q.expectedAnswer)+"\n\nMục kiến thức: "+id+"\nLưu ý: đáp án kỳ vọng cần được rà soát; đây chưa phải kết quả chấm tự động.",evidence:"Sinh từ learning unit "+item.id+" trong gói "+pkg.packageId,confidence:"unverified",source:"knowledge-distillation-assessment:"+pkg.packageId,createdAt:now,updatedAt:now,schemaVersion:2,tags:["distilled-assessment",slug(item.domain)],links:[{id,relation:"tests"}],distillation:{engineVersion:VERSION,packageId:pkg.packageId,itemId:item.id,questionIndex:i,status:"draft",requiresReview:true}}));
 return [knowledge,...assessments];
}
function distill(pkg,existing,now){
 const check=validate(pkg);if(!check.ok)throw Error(check.errors.join(" "));
 const rows=Array.isArray(existing)?existing:[],ids=new Set(rows.map(r=>r.id)),records=pkg.items.flatMap(item=>recordsFrom(item,pkg,now||Date.now())),added=records.filter(r=>!ids.has(r.id));
 const referenced=pkg.items.filter(item=>Array.isArray(item.sourceRefs)&&item.sourceRefs.length).length;
 return {valid:true,total:records.length,knowledgeCount:pkg.items.length,assessmentCount:records.length-pkg.items.length,added,skipped:records.length-added.length,records,sourceAudit:{itemsWithReferences:referenced,itemsWithoutReferences:pkg.items.length-referenced,contentVerified:0,warning:"Các liên kết tham khảo chưa được đối chiếu với từng tuyên bố; không nâng trạng thái xác thực."}};
}
function selfTest(){
 const pkg={packageId:"test",items:[{id:"one",domain:"logic",topic:"test",title:"Test",concept:"Concept",explanation:"Explanation",scope:"Scope",limitations:"Limits",sourceRefs:[{title:"Reference",url:"https://example.org/ref",reviewStatus:"reference-only-not-content-verified"}],questions:[{question:"Q?",expectedAnswer:"A."}]}]};
 const a=validate(pkg),b=distill(pkg,[],1),c=distill(pkg,b.records,2),bad=validate({packageId:"bad",items:[{id:"x"}]}),badSource=validate({...pkg,items:[{...pkg.items[0],sourceRefs:[{title:"bad",url:"javascript:alert(1)"}]}]});
 return [
  {name:"Validate complete package",ok:a.ok},
  {name:"Create knowledge and quiz records",ok:b.added.length===2&&b.knowledgeCount===1&&b.assessmentCount===1},
  {name:"Stable IDs and idempotence",ok:c.added.length===0&&c.skipped===2},
  {name:"Reference links remain unverified",ok:b.added[0].sourceRefs.length===1&&b.added[0].provenance.status==="reference-linked-not-content-verified"&&b.added[0].confidence==="unverified"&&b.added[0].verificationState==="unverified"},
  {name:"Reject invalid source URLs",ok:!badSource.ok},
  {name:"Reject incomplete package",ok:!bad.ok}
 ];
}
root.UniversalBrainDistillation={VERSION,validate,distill,selfTest};
})(typeof window!=="undefined"?window:globalThis);
