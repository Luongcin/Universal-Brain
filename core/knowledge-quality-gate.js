/* Universal Brain — Knowledge Quality Gate v2.0.0
 * Deterministic admission checks. Never fetches sources or asserts truth.
 */
(function(root){
"use strict";
const VERSION="2.0.0";
const text=v=>typeof v==="string"?v.trim():"";
const allowed=["draft","candidate","needs-review","human-reviewed","verified","rejected"];
function httpsUrl(value){try{const u=new URL(text(value));return u.protocol==="https:"&&!!u.hostname;}catch(_){return false;}}
function fingerprint(r){return [text(r&&r.type).toLowerCase(),text(r&&r.title).toLocaleLowerCase(),text(r&&r.content).toLocaleLowerCase()].join("\u241f");}
function assess(record,records,options){
 const r=record&&typeof record==="object"?record:{},rows=Array.isArray(records)?records:[],issues=[],checks=[];
 const add=(code,detail,severity="review")=>issues.push({code,detail,severity});
 const refs=Array.isArray(r.sourceRefs)?r.sourceRefs:[],sourceUrl=text(r.sourceUrl),validRefs=refs.filter(s=>s&&httpsUrl(s.url));
 const hasProvenance=!!(r.provenance&&typeof r.provenance==="object"&&text(r.provenance.status)&&text(r.provenance.basis));
 const hasEvidence=!!text(r.evidence),hasExcerpt=!!text(r.sourceExcerpt||r.evidenceContent||r.sourceSnapshot||r.quotedText||r.excerpt);
 const structural=[];
 if(!text(r.id))structural.push("missing-id");
 if(text(r.type)!=="knowledge")structural.push("invalid-type");
 if(!text(r.title))structural.push("missing-title");
 if(!text(r.content))structural.push("missing-content");
 for(const code of structural)add(code,"Bản ghi thiếu trường cấu trúc bắt buộc hoặc loại dữ liệu không hợp lệ.","block");
 checks.push({name:"structure",passed:structural.length===0});
 checks.push({name:"provenance",passed:hasProvenance});
 checks.push({name:"evidence",passed:hasEvidence});
 checks.push({name:"https-source",passed:(validRefs.length>0||httpsUrl(sourceUrl))&&(!refs.length||validRefs.length===refs.length)});
 if(!hasProvenance)add("missing-provenance","Thiếu trạng thái và căn cứ provenance có cấu trúc.");
 if(!hasEvidence)add("missing-evidence","Thiếu mô tả bằng chứng hoặc nguồn.");
 if(!validRefs.length&&!httpsUrl(sourceUrl))add("missing-valid-https-source","Cần ít nhất một URL HTTPS hợp lệ; nhãn nguồn dạng chữ không thay thế URL.");
 if(refs.some(s=>!s||!text(s.title)||!httpsUrl(s.url)))add("invalid-source-reference","Có sourceRef thiếu tiêu đề hoặc URL HTTPS hợp lệ.");
 if(hasProvenance&&r.provenance.reviewStatus==="content-verified"&&(!text(r.provenance.reviewer)||!text(r.provenance.reviewNote)))add("incomplete-content-review","Nhãn content-verified cần người rà soát và ghi chú.");
 const duplicateRows=rows.filter(x=>x&&x.id!==r.id&&fingerprint(x)===fingerprint(r));
 if(duplicateRows.length)add("exact-duplicate-candidate","Nội dung và tiêu đề trùng chính xác với bản ghi khác; không tự gộp.", "review");
 const claims=Array.isArray(r.claims)?r.claims:[],refIds=new Set(refs.map(x=>x&&String(x.id||x.sourceId||"")).filter(Boolean));
 const brokenClaimRefs=claims.flatMap(c=>(Array.isArray(c&&c.evidenceRefs)?c.evidenceRefs:Array.isArray(c&&c.sourceRefIds)?c.sourceRefIds:[]).map(x=>String(x&&typeof x==="object"?(x.sourceRefId||x.sourceId||x.id||""):x)).filter(id=>!refIds.has(id)));
 if(claims.some(c=>!text(c&&c.text)))add("claim-missing-text","Có claim thiếu nội dung.");
 if(claims.some(c=>!(Array.isArray(c&&c.evidenceRefs)?c.evidenceRefs:Array.isArray(c&&c.sourceRefIds)?c.sourceRefIds:[]).length))add("claim-without-evidence-link","Có claim chưa liên kết nguồn.");
 if(brokenClaimRefs.length)add("broken-claim-source-reference","Claim trỏ tới sourceRef không tồn tại.");
 const quality=claims.length&&root.UniversalBrainEvidence&&typeof root.UniversalBrainEvidence.auditClaimContextCoverage==="function"?root.UniversalBrainEvidence.auditClaimContextCoverage([r]):null;
 if(quality&&quality.profiles.some(p=>p.status==="context-mismatch-needs-review"))add("claim-source-context-mismatch","Ngữ cảnh claim và nguồn có điểm khác biệt cần rà soát.");
 if(quality&&quality.profiles.some(p=>p.status==="incomplete-context-metadata"))add("claim-source-context-incomplete","Thiếu metadata ngữ cảnh ở claim hoặc nguồn.");
 const conflictLinks=(Array.isArray(r.links)?r.links:[]).filter(l=>l&&["possible_conflict","contradicts"].includes(l.relation));
 const detectedCandidates=rows.length&&root.UniversalBrainEvidence&&typeof root.UniversalBrainEvidence.detectPotentialContradictions==="function"?root.UniversalBrainEvidence.detectPotentialContradictions([r,...rows.filter(x=>x&&x.id!==r.id)],{maxPairs:180}).candidates.filter(c=>c.recordIds.includes(r.id)):[];
 const detected=detectedCandidates.filter(c=>c.status==="possible-contradiction-needs-human-review");
 const contextualDifferences=detectedCandidates.filter(c=>c.status==="contextual-difference-needs-review");
 if(conflictLinks.length)add("explicit-conflict","Có liên kết mâu thuẫn được khai báo; giữ chờ rà soát.");
 if(detected.length)add("possible-lexical-contradiction","Có dấu hiệu mâu thuẫn cần con người đọc nội dung gốc.");
 const conflict=conflictLinks.length>0||detected.length>0;
 const status=text(r.qualityStatus)||"draft";
 const reviewed=!!(r.qualityReview&&text(r.qualityReview.reviewer)&&text(r.qualityReview.note)&&["approve","verify"].includes(r.qualityReview.decision));
 const hardBlocked=structural.length>0;
 const verified=status==="verified"&&reviewed&&r.qualityReview.decision==="verify"&&hasProvenance&&r.provenance.reviewStatus==="content-verified"&&text(r.provenance.reviewer)&&text(r.provenance.reviewNote)&&hasEvidence&&(validRefs.length>0||httpsUrl(sourceUrl))&&!conflict&&!hardBlocked;
 const trainingEligible=verified&&r.verificationState==="verified"&&r.confidence==="verified";
 let proposed=status;
 if(status==="draft"&&checks.every(x=>x.passed))proposed="candidate";
 if(!checks.every(x=>x.passed)||conflict||issues.some(x=>x.severity==="review"))proposed="needs-review";
 if(reviewed&&r.qualityReview.decision==="approve"&&!conflict&&!hardBlocked)proposed="human-reviewed";
 if(verified)proposed="verified";
 if(status==="rejected")proposed="rejected";
 return {recordId:r.id||null,currentStatus:allowed.includes(status)?status:"draft",proposedStatus:proposed,issues,checks,hardBlocked,duplicateCandidateIds:duplicateRows.map(x=>x.id),conflict,unresolvedContradictionCount:detected.length,contextualDifferenceCount:contextualDifferences.length,reviewed,verified,trainingEligible,sourceReferenceCount:refs.length,validHttpsReferenceCount:validRefs.length,sourceExcerptPresent:hasExcerpt,claimCount:claims.length,brokenClaimReferenceCount:brokenClaimRefs.length,warning:"Cổng kiểm tra cấu trúc, nguồn, claim, ngữ cảnh và tín hiệu rủi ro. Bản ghi thiếu bằng chứng được giữ ở trạng thái chưa kiểm chứng; trùng lặp chỉ là ứng viên, không tự gộp. Không tải nguồn, không xác minh sự thật hoặc chứng minh nguồn độc lập."};
}
function admit(record,records){
 if(!record||typeof record!=="object"||record.type!=="knowledge")return {record,assessment:null};
 const copy=JSON.parse(JSON.stringify(record)),assessment=assess(copy,records);
 copy.qualityStatus=assessment.proposedStatus;
 copy.qualityIssues=assessment.issues.map(x=>({code:x.code,detail:x.detail,severity:x.severity}));
 copy.qualityGate={version:VERSION,checkedAt:Date.now(),trainingEligible:assessment.trainingEligible,conflict:assessment.conflict,hardBlocked:assessment.hardBlocked,duplicateCandidateIds:assessment.duplicateCandidateIds};
 if(!assessment.trainingEligible&&(copy.confidence==="verified"||copy.verificationState==="verified")){
  copy.qualityAudit=Array.isArray(copy.qualityAudit)?copy.qualityAudit.slice():[];
  copy.qualityAudit.push({decision:"blocked-unverified-claim",at:Date.now(),reason:"Quality gate did not authorize training eligibility."});
  copy.confidence="unverified";copy.verificationState="unverified";delete copy.verifiedAt;
 }
 return {record:copy,assessment};
}
function recordReview(record,decision,reviewer,note,now){
 if(!record||typeof record!=="object"||!record.id)throw Error("Thiếu bản ghi có ID.");
 if(!["approve","verify","needs-evidence","reject"].includes(decision))throw Error("Quyết định rà soát không hợp lệ.");
 reviewer=text(reviewer);note=text(note);if(!reviewer||!note)throw Error("Cần người rà soát và ghi chú bằng chứng/phạm vi.");
 const copy=JSON.parse(JSON.stringify(record)),time=Number(now)||Date.now();
 copy.qualityReview={decision,reviewer,note,reviewedAt:time,version:VERSION};
 copy.qualityStatus=decision==="verify"?"verified":decision==="approve"?"human-reviewed":decision==="reject"?"rejected":"needs-review";
 copy.qualityIssues=Array.isArray(copy.qualityIssues)?copy.qualityIssues.slice():[];
 if(decision==="verify"){copy.provenance=Object.assign({},copy.provenance||{},{reviewStatus:"content-verified",reviewer,reviewNote:note,reviewedAt:time});copy.verificationState="verified";copy.confidence="verified";}
 else if(decision==="approve")copy.provenance=Object.assign({},copy.provenance||{},{reviewStatus:"human-reviewed",reviewer,reviewNote:note,reviewedAt:time});
 copy.updatedAt=time;copy.qualityAudit=Array.isArray(copy.qualityAudit)?copy.qualityAudit.concat([copy.qualityReview]):[copy.qualityReview];return copy;
}
function selfTest(){
 const base={id:"gate-test",type:"knowledge",title:"Claim",content:"A carefully scoped claim",evidence:"Source passage recorded",sourceUrl:"https://example.org/claim",sourceExcerpt:"Source passage recorded",provenance:{status:"reference-linked-not-content-verified",basis:"reference",reviewStatus:"unverified"},confidence:"unverified",verificationState:"unverified",qualityStatus:"draft",links:[]};
 const ready=assess(base,[base]),missing=assess({id:"missing",type:"knowledge",content:"x"},[]),reviewed=recordReview(base,"verify","Reviewer","Compared claim with cited source and recorded scope.",100),approved=assess(reviewed,[reviewed]),conflicted=assess({...base,links:[{id:"other",relation:"contradicts"}]},[base]),duplicate=assess({...base,id:"duplicate"},[base]);
 return [
 {name:"Complete source metadata advances only to candidate",ok:ready.proposedStatus==="candidate"&&!ready.trainingEligible},
 {name:"Missing provenance and HTTPS source are blocked",ok:missing.issues.some(x=>x.code==="missing-provenance")&&missing.issues.some(x=>x.code==="missing-valid-https-source")},
 {name:"Human verification requires reviewer and note",ok:approved.verified&&approved.trainingEligible},
 {name:"Conflict holds record for review",ok:conflicted.conflict&&conflicted.proposedStatus==="needs-review"&&!conflicted.trainingEligible},
 {name:"Exact duplicate is flagged, never merged",ok:duplicate.duplicateCandidateIds.includes("gate-test")&&duplicate.proposedStatus==="needs-review"},
 {name:"Review preserves original source record",ok:base.qualityStatus==="draft"&&base.confidence==="unverified"&&!base.qualityReview&&reviewed.sourceUrl===base.sourceUrl},
 {name:"Review audit trail is retained",ok:reviewed.qualityAudit.length===1&&reviewed.qualityAudit[0].decision==="verify"}
 ];
}
root.UniversalBrainQualityGate=Object.freeze({VERSION,assess,admit,recordReview,selfTest});
})(typeof window!=="undefined"?window:globalThis);
