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
 return {records:rows.length,withEvidence:rows.length-empty.length,withoutEvidence:empty.length,unverified:unverified.length,partial:partial.length,verifiedLabel:verifiedLabel.length,explicitConflicts:conflicts.length,conflicts,repeatedSources,sourceAssessments:rows.map(r=>assessSources(r,rows,{byId})),potentialContradictions:detectPotentialContradictions(rows),storedEvidenceComparison:compareStoredEvidence(rows),freshness:assessFreshness(rows),sourceLineage:auditSourceLineage(rows),claimEvidence:auditClaimEvidenceAcrossRecords(rows),claimEvidenceReviews:auditClaimEvidenceReviewsAcrossRecords(rows),sourceQuality:auditSourceQuality(rows),claimContextCoverage:auditClaimContextCoverage(rows),warning:"Nhãn xác thực và trường nguồn do dữ liệu/người dùng cung cấp; engine không kiểm tra độc lập nguồn, tính đúng hoặc tính độc lập của bằng chứng."};
}
function review(query,ranked,records){
 const byId=new Map((Array.isArray(records)?records:[]).map(r=>[r.id,r]));
 const items=(Array.isArray(ranked)?ranked:[]).slice(0,12).map(r=>{const evidence=text(r.evidence),links=(Array.isArray(r.links)?r.links:[]).filter(l=>l&&["possible_conflict","contradicts","supports"].includes(l.relation));return {id:r.id,title:r.title||r.id,type:r.type,confidence:r.confidence||"unverified",hasEvidence:!!evidence,evidence,sourceLabel:text(r.source)||"unspecified",sourceAssessment:assessSources(r,records,{byId}),relevance:Number(r.relevance)||0,explicitLinks:links.map(l=>({relation:l.relation,id:l.id,title:(byId.get(l.id)||{}).title||l.id})),status:links.some(l=>["possible_conflict","contradicts"].includes(l.relation))?"conflict-flagged":!evidence?"missing-evidence":(["verified","partial"].includes(r.confidence)?"human-labelled-review":"unverified")};});
 const conflicts=items.filter(x=>x.status==="conflict-flagged").length,withEvidence=items.filter(x=>x.hasEvidence).length,potentialContradictions=detectPotentialContradictions(records).candidates.filter(c=>c.recordIds.some(id=>items.some(item=>item.id===id)));
 return {query:text(query),items,summary:{retrieved:items.length,withEvidence,withoutEvidence:items.length-withEvidence,explicitConflictFlags:conflicts,potentialContradictions:potentialContradictions.length,coverage:items.length?Number((withEvidence/items.length).toFixed(2)):0},warning:"Có nguồn không đồng nghĩa nguồn đáng tin; thiếu liên kết mâu thuẫn không chứng minh không có mâu thuẫn."};
}
function sourceDomain(r){let raw=text(r&&(r.sourceUrl||r.url||r.uri||r.domain));if(!raw)return "";raw=raw.replace("https://","").replace("http://","").split("/")[0].split("?")[0].split("#")[0].split(":")[0].toLowerCase();if(raw.startsWith("www."))raw=raw.slice(4);return raw;}
function assessSources(record,records,options){
 const min=Math.max(2,Math.min(10,Number(options&&options.minIndependentSources)||2));
 const rows=Array.isArray(records)?records:[],index=options&&options.byId instanceof Map?options.byId:new Map(rows.filter(Boolean).map(r=>[String(r.id),r]));
 const candidates=[record].filter(Boolean);
 for(const link of (record&&Array.isArray(record.links)?record.links:[])){
  if(!link||link.relation!=="supports"||!link.id)continue;
  const target=index.get(String(link.id));if(target&&target!==record&&!candidates.some(r=>String(r.id)===String(target.id)))candidates.push(target);
 }
 const byDomain=new Map();
 for(const item of candidates){const domain=sourceDomain(item);if(!domain)continue;if(!byDomain.has(domain))byDomain.set(domain,[]);byDomain.get(domain).push(String(item.id||""));}
 const domains=[...byDomain.keys()];
 return {recordId:record&&record.id||null,independentSourceCandidates:domains.length,required:min,domains,sourceRecordIds:[...byDomain.values()].flat(),status:domains.length>=min?"multiple-domain-corroboration-candidate":"insufficient-independent-source-metadata",confidenceUnchanged:true,warning:"Khác miền nguồn chỉ là chỉ báo đa dạng nguồn; không chứng minh độc lập biên tập, độ tin cậy hoặc tính đúng."};
}
const SOURCE_QUALITY_FIELDS=["documentType","authorIdentity","authorExpertise","methodology","publicationDate","reproducibility","conflictsOfInterest","editorialProcess"];
function sourceQualityMetadata(source){
 const raw=source&&(source.qualityAssessment||source.sourceQuality||source.quality);
 return raw&&typeof raw==="object"?raw:{};
}
function assessSourceQuality(source){
 const metadata=sourceQualityMetadata(source),dimensions=SOURCE_QUALITY_FIELDS.map(field=>{
  const value=metadata[field],known=value!==undefined&&value!==null&&String(value).trim()!=="";
  const state=known?(metadata[field+"Status"]==="concern"?"concern":"documented"):"unknown";
  return {field,value:known?value:null,state};
 });
 const documented=dimensions.filter(x=>x.state==="documented").length,concerns=dimensions.filter(x=>x.state==="concern").length,unknown=dimensions.filter(x=>x.state==="unknown").length;
 const reviewer=text(metadata.reviewer),reviewedAt=metadata.reviewedAt??null,reviewNote=text(metadata.reviewNote);
 const reviewed=!!reviewer&&reviewedAt!==null&&!!reviewNote;
 return {sourceId:source&&(source.id||source.sourceId)||null,url:text(source&&(source.url||source.sourceUrl)),dimensions,documented,unknown,concerns,coverage:Number((documented/SOURCE_QUALITY_FIELDS.length).toFixed(2)),review:{reviewer,reviewedAt,note:reviewNote,complete:reviewed},profileStatus:concerns?"contains-documented-concerns":unknown?"incomplete-source-metadata":"metadata-complete",credibilityVerdict:"not-assessed",claimTruthVerdict:"not-assessed",warning:"Hồ sơ mô tả các thuộc tính nguồn đã khai báo, không phải điểm uy tín hay kết luận đúng/sai. 'Documented' chỉ có nghĩa trường dữ liệu đã được ghi; cần kiểm tra bằng tài liệu gốc."};
}
function auditSourceQuality(records){
 const items=[];
 for(const record of Array.isArray(records)?records:[]){
  const refs=Array.isArray(record&&record.sourceRefs)?record.sourceRefs:[];
  const candidates=[...(record&&record.sourceUrl?[{id:record.id,url:record.sourceUrl,qualityAssessment:record.sourceQuality||record.qualityAssessment}]:[]),...refs];
  for(const source of candidates){if(!source||!source.url)continue;items.push({recordId:record.id,...assessSourceQuality(source)});}
 }
 return {total:items.length,metadataComplete:items.filter(x=>x.profileStatus==="metadata-complete").length,incomplete:items.filter(x=>x.profileStatus==="incomplete-source-metadata").length,withConcerns:items.filter(x=>x.profileStatus==="contains-documented-concerns").length,reviewComplete:items.filter(x=>x.review.complete).length,items,warning:"Không cộng gộp thành điểm uy tín. Thiếu thông tin không đồng nghĩa nguồn kém; có thông tin không chứng minh thông tin đó đúng. Độ tin cậy nguồn và độ đúng của claim được đánh giá riêng."};
}
function claimText(r){return text([r&&r.title,r&&r.content].filter(Boolean).join(" "));}
function claimTokens(v){const stop=new Set(["la","cua","va","trong","voi","cac","mot","nhung","duoc","cho","khi","thi","theo","tu","den","nay","do","co","the","se","da","rat","ve","tai","giua","hon","nhu"]);return [...new Set(norm(v).split(/\s+/).filter(x=>x.length>1&&!stop.has(x)))];}
function polarity(v){const value=" "+norm(v)+" ";const negatives=["khong","chua","chang","never","not","no","without","cannot","cant"];return negatives.some(x=>value.includes(" "+x+" "))?"negative":"affirmative";}
function detectPotentialContradictions(records,options){
 const rows=(Array.isArray(records)?records:[]).filter(r=>r&&["knowledge","memory","skill","reflection"].includes(r.type)&&claimText(r));
 const max=Math.max(10,Math.min(500,Number(options&&options.maxPairs)||180)),threshold=Math.max(.45,Math.min(.9,Number(options&&options.overlapThreshold)||.62)),candidates=[];let checked=0,truncated=false;
 for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
  if(checked>=max){truncated=true;break;}checked++;
  const a=rows[i],b=rows[j],ta=claimTokens(claimText(a)),tb=claimTokens(claimText(b));if(ta.length<3||tb.length<3)continue;
  const set=new Set(tb),common=ta.filter(x=>set.has(x)),score=common.length/(new Set([...ta,...tb]).size||1);
  if(score<threshold||polarity(claimText(a))===polarity(claimText(b)))continue;
  const context=compareClaimContext(a,b);
  candidates.push({recordIds:[a.id,b.id],titles:[a.title||a.id,b.title||b.id],overlap:Number(score.toFixed(3)),signals:{sharedTerms:common,polarity:[polarity(claimText(a)),polarity(claimText(b))]},context,status:context.differences.length?"contextual-difference-needs-review":"possible-contradiction-needs-human-review",method:"lexical-overlap-plus-negation-and-explicit-context",verdict:"undetermined",warning:"Phát hiện dựa trên từ khóa và dấu hiệu phủ định; khác điều kiện/phạm vi/thời điểm có thể giải thích khác biệt. Không tự kết luận."});
 }
 return {candidates,checkedPairs:checked,truncated,threshold,warning:"Đây là bộ phát hiện ứng viên mâu thuẫn, không phải bộ hiểu ngữ nghĩa; không tự gắn nhãn đúng/sai và không sửa bản ghi."};
}
function storedEvidenceText(r){return text(r&&(r.sourceExcerpt||r.evidenceContent||r.sourceSnapshot||r.quotedText||r.excerpt));}
function compareStoredEvidence(records,options){
 const rows=(Array.isArray(records)?records:[]).filter(r=>r&&claimText(r)),threshold=Math.max(.45,Math.min(.9,Number(options&&options.overlapThreshold)||.62)),checked=[],missing=[];
 for(const r of rows){
  const excerpt=storedEvidenceText(r);if(!excerpt){missing.push(r.id);continue;}
  const claim=claimText(r),a=claimTokens(claim),b=claimTokens(excerpt),set=new Set(b),shared=a.filter(x=>set.has(x)),score=shared.length/(new Set([...a,...b]).size||1);
  const opposite=polarity(claim)!==polarity(excerpt);
  const sourceContext=r.sourceContext&&typeof r.sourceContext==="object"?compareClaimContext(r,{...r,...r.sourceContext}):null;
  const mismatch=score>=threshold&&opposite,contextual=!!(mismatch&&sourceContext&&sourceContext.differences.length);
  checked.push({recordId:r.id,source:sourceDomain(r)||text(r.source)||"unspecified",overlap:Number(score.toFixed(3)),sharedTerms:shared,polarity:{claim:polarity(claim),excerpt:polarity(excerpt)},context:sourceContext,status:contextual?"source-mismatch-may-be-contextual":mismatch?"possible-source-claim-mismatch":"no-strong-mismatch-signal",verdict:"undetermined"});
 }
 return {checked,missingExcerptRecordIds:missing,threshold,warning:"Chỉ đối chiếu đoạn trích đã lưu trong bản ghi; không tải hoặc xác minh trang nguồn trực tiếp. Không tìm thấy dấu hiệu mâu thuẫn không đồng nghĩa nguồn đã xác nhận tuyên bố."};
}

function contextValue(r,key){
 const aliases={time:["timeContext","validAt","asOf","effectiveDate","publishedAt","sourcePublishedAt"],geography:["geography","region","country","location"],unit:["unit","measurementUnit"],population:["population","targetPopulation","sample"],definition:["definition","termDefinition"],scope:["scope","conditions","condition","applicability"],version:["version","modelVersion","standardVersion"]};
 for(const k of aliases[key]){const v=r&&r[k];if(v!==undefined&&v!==null&&String(v).trim())return String(v).trim();}
 return "";
}
function compareClaimContext(a,b){
 const dimensions=["time","geography","unit","population","definition","scope","version"],differences=[],shared=[];
 for(const key of dimensions){const av=contextValue(a,key),bv=contextValue(b,key);if(av&&bv){if(norm(av)!==norm(bv))differences.push({dimension:key,a:av,b:bv});else shared.push(key);}else if(av||bv)shared.push({dimension:key,status:"only-one-record-specifies-context"});}
 return {dimensionsCompared:dimensions,differences,shared,interpretation:differences.length?"May be a contextual difference, not a direct contradiction":"No explicit context difference detected; this does not prove equivalent scope"};
}
function compareEvidencePair(a,b){
 if(!a||!b||String(a.id)===String(b.id))throw Error("Cần hai bản ghi khác nhau để đối chiếu.");
 const context=compareClaimContext(a,b),da=sourceDomain(a),db=sourceDomain(b),sameDomain=!!da&&!!db&&da===db;
 const ta=claimTokens(claimText(a)),tb=claimTokens(claimText(b)),set=new Set(tb),shared=ta.filter(x=>set.has(x)),overlap=shared.length/(new Set([...ta,...tb]).size||1);
 const timeA=timestamp(a.sourcePublishedAt||a.publishedAt||a.updatedAt),timeB=timestamp(b.sourcePublishedAt||b.publishedAt||b.updatedAt);
 const temporalGapMs=timeA&&timeB?Math.abs(timeA-timeB):null;
 const scopeDiff=context.differences.map(x=>x.dimension);
 let disposition="needs-human-review";
 if(scopeDiff.length)disposition="contextual-difference-candidate";
 else if(sameDomain)disposition="same-domain-not-independent";
 return {recordIds:[a.id,b.id],sources:[da||"unspecified",db||"unspecified"],sameDomain,sourceIndependence:"not-established",claimOverlap:Number(overlap.toFixed(3)),sharedTerms:shared,context,temporalGapMs,contextDimensionsDiffer:scopeDiff,disposition,verdict:"undetermined",confidenceUnchanged:true,warning:"Đối chiếu cấu trúc và từ khóa không chứng minh hai nguồn độc lập hoặc xác định tuyên bố nào đúng."};
}
function timestamp(value){
 if(value===undefined||value===null||value==="")return 0;
 if(typeof value==="number")return value<1e12?value*1000:value;
 const parsed=Date.parse(value);return Number.isFinite(parsed)?parsed:0;
}
function assessFreshness(records,options){
 const now=Number(options&&options.now)||Date.now(),rows=Array.isArray(records)?records:[],items=[];
 for(const r of rows){
  if(!r||!["knowledge","memory","skill","reflection"].includes(r.type))continue;
  const validUntil=timestamp(r.validUntil),reviewAfter=timestamp(r.reviewAfter),observed=timestamp(r.sourcePublishedAt||r.publishedAt||r.sourceUpdatedAt||r.updatedAt||r.createdAt);
  const maxAge=Number(r.freshnessPolicy&&r.freshnessPolicy.maxAgeMs)||0,signals=[];
  if(validUntil&&validUntil<=now)signals.push("explicit-valid-until-expired");
  if(reviewAfter&&reviewAfter<=now)signals.push("review-date-due");
  if(maxAge>0&&observed&&now-observed>maxAge)signals.push("record-exceeds-declared-max-age");
  if(signals.length)items.push({recordId:r.id,signals,observedAt:observed||null,validUntil:validUntil||null,reviewAfter:reviewAfter||null,ageMs:observed?Math.max(0,now-observed):null,status:"stale-or-review-due",truthStatusUnchanged:true});
 }
 return {checkedAt:now,flagged:items.length,items,policy:"Only explicit validUntil/reviewAfter or record-declared freshnessPolicy.maxAgeMs is used; no universal age threshold.",warning:"Cũ hoặc đến hạn rà soát không đồng nghĩa sai; bản ghi không có chính sách thời hạn không bị tự gắn là cũ."};
}


function canonicalSourceUrl(value){
 const raw=text(value);if(!raw)return "";
 try{
  const u=new URL(raw);if(!["http:","https:"].includes(u.protocol))return "";
  u.hash="";for(const key of [...u.searchParams.keys()])if(/^(utm_.+|fbclid|gclid|mc_cid|mc_eid|ref_src|source)$/i.test(key))u.searchParams.delete(key);
  u.hostname=u.hostname.toLowerCase();u.pathname=u.pathname.replace(/\/+$/,"")||"/";
  const pairs=[...u.searchParams.entries()].sort((a,b)=>a[0].localeCompare(b[0])||a[1].localeCompare(b[1]));u.search="";for(const [k,v] of pairs)u.searchParams.append(k,v);
  return u.toString();
 }catch(_){return "";}
}
function sourceEntries(r){
 const out=[],refs=Array.isArray(r&&r.sourceRefs)?r.sourceRefs:[];
 if(r&&r.sourceUrl)out.push({id:r.id||null,url:r.sourceUrl,kind:"primary"});
 for(const ref of refs)if(ref&&ref.url)out.push({id:ref.id||ref.sourceId||null,url:ref.url,kind:"reference"});
 return out.map(x=>({...x,canonicalUrl:canonicalSourceUrl(x.url)})).filter(x=>x.canonicalUrl);
}
function auditSourceLineage(records){
 const rows=(Array.isArray(records)?records:[]).filter(r=>r&&r.id),byUrl=new Map(),byId=new Map(rows.map(r=>[String(r.id),r])),parents=new Map(),declaredDerivations=[],missingParents=[];
 for(const r of rows){
  for(const src of sourceEntries(r)){if(!byUrl.has(src.canonicalUrl))byUrl.set(src.canonicalUrl,[]);byUrl.get(src.canonicalUrl).push({recordId:r.id,sourceId:src.id,kind:src.kind});}
  const refs=[...(Array.isArray(r.derivedFrom)?r.derivedFrom:[]),...(Array.isArray(r.sourceLineage)?r.sourceLineage:[])],ids=[];
  for(const ref of refs){const id=typeof ref==="string"?ref:ref&&String(ref.recordId||ref.id||"");if(!id)continue;ids.push(id);const exists=byId.has(id);declaredDerivations.push({recordId:r.id,derivedFrom:id,parentExists:exists,status:exists?"declared-derivation":"missing-parent-record"});if(!exists)missingParents.push({recordId:r.id,missingParentId:id});}
  parents.set(String(r.id),[...new Set(ids)]);
 }
 const sharedCanonicalUrls=[...byUrl.entries()].filter(([,items])=>new Set(items.map(x=>String(x.recordId))).size>1).map(([url,items])=>({canonicalUrl:url,records:[...new Set(items.map(x=>x.recordId))],occurrences:items.length,status:"shared-canonical-url",interpretation:"Nhiều bản ghi trỏ cùng URL chuẩn; không chứng minh chúng sao chép nội dung hoặc xác nhận lẫn nhau."}));
 const cycles=[],cycleKeys=new Set(),state=new Map(),stack=[];
 function visit(id){
  state.set(id,1);stack.push(id);
  for(const parent of parents.get(id)||[]){
   if(!byId.has(parent))continue;
   if(state.get(parent)===1){const at=stack.indexOf(parent),path=[...stack.slice(at),parent],key=path.join("->");if(!cycleKeys.has(key)){cycleKeys.add(key);cycles.push({recordIds:path,status:"lineage-cycle-needs-repair"});}}
   else if(!state.get(parent))visit(parent);
  }
  stack.pop();state.set(id,2);
 }
 for(const id of byId.keys())if(!state.get(id))visit(id);
 function rootsOf(id,seen=new Set()){
  if(seen.has(id))return {roots:[],cycle:true};seen.add(id);
  const ps=(parents.get(id)||[]).filter(x=>byId.has(x));
  if(!ps.length)return {roots:[id],cycle:false};
  const roots=[];let cyclesSeen=false;
  for(const p of ps){const found=rootsOf(p,new Set(seen));roots.push(...found.roots);if(found.cycle)cyclesSeen=true;}
  return {roots:[...new Set(roots)],cycle:cyclesSeen};
 }
 const ancestry=rows.map(r=>{const found=rootsOf(String(r.id));return {recordId:r.id,declaredParentIds:parents.get(String(r.id))||[],rootRecordIds:found.roots,rootCount:found.roots.length,hasLineageCycle:found.cycle,status:found.cycle?"cycle-needs-review":found.roots.length===1&&found.roots[0]!==String(r.id)?"derived-from-declared-root":found.roots.length>1?"multiple-declared-roots":"root-or-no-parent-declared"};});
 const rootGroups=new Map();
 for(const item of ancestry)for(const root of item.rootRecordIds){if(!rootGroups.has(root))rootGroups.set(root,new Set());rootGroups.get(root).add(String(item.recordId));}
 const sharedRoots=[...rootGroups.entries()].filter(([,ids])=>ids.size>1).map(([rootRecordId,ids])=>({rootRecordId,descendantRecordIds:[...ids],count:ids.size,status:"shared-declared-ancestry",warning:"Các bản ghi cùng gốc lineage khai báo không được tính là xác nhận độc lập."}));
 return {sharedCanonicalUrls,declaredDerivations,missingParents,cycles,ancestry,sharedRoots,recordsWithSources:rows.filter(r=>sourceEntries(r).length).length,warning:"Lineage chỉ dựa trên quan hệ derivedFrom/sourceLineage do dữ liệu khai báo. Chuỗi thiếu cha hoặc có chu trình cần rà soát; cùng gốc không chứng minh độc lập và không tự kết luận sao chép; cũng không xác định tính đúng hay độc lập biên tập."};
}
const EVIDENCE_RELATIONS=new Set(["direct-support","topical-mention","contradicts","insufficient","derived-citation"]);
function auditClaimEvidenceReviews(record){
 const claims=Array.isArray(record&&record.claims)?record.claims:[],refs=Array.isArray(record&&record.sourceRefs)?record.sourceRefs:[],refIds=new Set(refs.map(x=>x&&String(x.id||x.sourceId||"")).filter(Boolean));
 const items=claims.map((claim,index)=>{
  const reviews=Array.isArray(claim&&claim.evidenceReviews)?claim.evidenceReviews:[];
  const checked=reviews.map((review,reviewIndex)=>{
   const sourceRefId=text(review&&(review.sourceRefId||review.sourceId||review.refId)),relation=text(review&&review.relation),reviewer=text(review&&review.reviewer),note=text(review&&review.note),reviewedAt=review&&review.reviewedAt;
   const issues=[];
   if(!sourceRefId)issues.push("missing-source-ref-id");
   else if(!refIds.has(sourceRefId))issues.push("unknown-source-ref-id");
   if(!EVIDENCE_RELATIONS.has(relation))issues.push("invalid-relation");
   if(!reviewer)issues.push("missing-reviewer");
   if(!note)issues.push("missing-review-note");
   if(reviewedAt===undefined||reviewedAt===null||reviewedAt==="")issues.push("missing-review-timestamp");
   return {reviewIndex,sourceRefId,relation,reviewer,reviewedAt:reviewedAt??null,complete:issues.length===0,issues,classification:"human-review-label"};
  });
  return {claimId:String(claim&&claim.id||"claim-"+(index+1)),reviewCount:checked.length,completeReviews:checked.filter(x=>x.complete).length,incompleteReviews:checked.filter(x=>!x.complete).length,reviews:checked};
 });
 const all=items.flatMap(x=>x.reviews);
 const counts={};for(const relation of EVIDENCE_RELATIONS)counts[relation]=all.filter(x=>x.complete&&x.relation===relation).length;
 return {recordId:record&&record.id||null,claims:items,totalReviews:all.length,completeReviews:all.filter(x=>x.complete).length,incompleteReviews:all.filter(x=>!x.complete).length,relationCounts:counts,needsHumanReview:all.some(x=>!x.complete),warning:"Các nhãn direct-support/topical-mention/contradicts/insufficient/derived-citation là đánh giá do con người khai báo. Engine chỉ kiểm tra cấu trúc, không tự phân loại ngữ nghĩa, xác minh nguồn hoặc nâng trạng thái chân lý."};
}
function auditClaimEvidenceReviewsAcrossRecords(records){
 const items=(Array.isArray(records)?records:[]).filter(r=>r&&Array.isArray(r.claims)&&r.claims.some(c=>c&&Array.isArray(c.evidenceReviews)&&c.evidenceReviews.length)).map(auditClaimEvidenceReviews);
 return {records:items.length,totalReviews:items.reduce((n,x)=>n+x.totalReviews,0),completeReviews:items.reduce((n,x)=>n+x.completeReviews,0),incompleteReviews:items.reduce((n,x)=>n+x.incompleteReviews,0),relationCounts:Object.fromEntries([...EVIDENCE_RELATIONS].map(k=>[k,items.reduce((n,x)=>n+x.relationCounts[k],0)])),items,warning:"Tổng hợp nhãn rà soát của con người; không phải kết quả fact-check tự động."};
}
function auditClaimEvidence(record){
 const claims=Array.isArray(record&&record.claims)?record.claims:[],refs=Array.isArray(record&&record.sourceRefs)?record.sourceRefs:[],refIds=new Set(refs.map(x=>x&&String(x.id||x.sourceId||"")).filter(Boolean));
 const seen=new Set(),items=claims.map((claim,index)=>{
  const id=String(claim&&claim.id||"claim-"+(index+1)),duplicateId=seen.has(id);seen.add(id);
  const links=Array.isArray(claim&&claim.evidenceRefs)?claim.evidenceRefs:Array.isArray(claim&&claim.sourceRefIds)?claim.sourceRefIds:[];
  const ids=links.map(x=>String(x&&typeof x==="object"?(x.sourceId||x.id||""):x)).filter(Boolean),missing=ids.filter(x=>!refIds.has(x));
  return {claimId:id,text:text(claim&&claim.text),hasText:!!text(claim&&claim.text),evidenceRefIds:ids,linkedEvidenceCount:ids.length,missingEvidenceRefIds:missing,duplicateClaimId:duplicateId,status:duplicateId?"duplicate-claim-id":!text(claim&&claim.text)?"missing-claim-text":!ids.length?"unlinked-claim":missing.length?"broken-evidence-reference":"linked-to-recorded-source",verification:"not-assessed"};
 });
 return {recordId:record&&record.id||null,claims:items,total:items.length,linked:items.filter(x=>x.status==="linked-to-recorded-source").length,unlinked:items.filter(x=>x.status==="unlinked-claim").length,brokenReferences:items.filter(x=>x.status==="broken-evidence-reference").length,duplicateIds:items.filter(x=>x.duplicateClaimId).length,warning:"Liên kết claim với sourceRef chỉ chứng minh cấu trúc tham chiếu tồn tại; không chứng minh nguồn thực sự hỗ trợ claim."};
}
function auditClaimEvidenceAcrossRecords(records){
 const items=(Array.isArray(records)?records:[]).filter(r=>r&&Array.isArray(r.claims)&&r.claims.length).map(auditClaimEvidence);
 return {records:items.length,totalClaims:items.reduce((n,x)=>n+x.total,0),linkedClaims:items.reduce((n,x)=>n+x.linked,0),unlinkedClaims:items.reduce((n,x)=>n+x.unlinked,0),brokenReferences:items.reduce((n,x)=>n+x.brokenReferences,0),items,warning:"Coverage là độ đầy đủ liên kết dữ liệu, không phải đánh giá ngữ nghĩa về mức độ bằng chứng hỗ trợ tuyên bố."};
}
function auditClaimEvidenceConsensus(records){
 const rows=(Array.isArray(records)?records:[]).filter(r=>r&&Array.isArray(r.claims)&&r.claims.length);
 const lineage=auditSourceLineage(records),ancestry=new Map(lineage.ancestry.map(x=>[String(x.recordId),x]));
 const profiles=[];
 for(const record of rows){
  const refs=Array.isArray(record.sourceRefs)?record.sourceRefs:[];
  const refMap=new Map(refs.filter(Boolean).map(ref=>[String(ref.id||ref.sourceId||""),ref]));
  for(const claim of record.claims){
   if(!claim)continue;
   const reviews=(Array.isArray(claim.evidenceReviews)?claim.evidenceReviews:[]).filter(review=>{
    const id=text(review&&(review.sourceRefId||review.sourceId||review.refId));
    return id&&refMap.has(id)&&EVIDENCE_RELATIONS.has(text(review.relation))&&text(review.reviewer)&&text(review.note)&&review.reviewedAt!==undefined&&review.reviewedAt!==null&&review.reviewedAt!=="";
   });
   const bySource=new Map();
   for(const review of reviews){
    const id=text(review.sourceRefId||review.sourceId||review.refId),ref=refMap.get(id);
    if(!bySource.has(id))bySource.set(id,{sourceRefId:id,relations:[],url:canonicalSourceUrl(ref.url||ref.sourceUrl),declaredRoots:[]});
    const item=bySource.get(id);item.relations.push(text(review.relation));
    const parents=[...(Array.isArray(ref.derivedFrom)?ref.derivedFrom:[]),...(Array.isArray(ref.sourceLineage)?ref.sourceLineage:[])];
    for(const parent of parents){const parentId=typeof parent==="string"?parent:text(parent&&(parent.recordId||parent.id));if(!parentId)continue;const parentAncestry=ancestry.get(parentId);if(parentAncestry)item.declaredRoots.push(...parentAncestry.rootRecordIds);else item.declaredRoots.push(parentId);}
   }
   const sources=[...bySource.values()],rootGroups=new Map();
   for(const source of sources)for(const root of new Set(source.declaredRoots)){if(!rootGroups.has(root))rootGroups.set(root,[]);rootGroups.get(root).push(source.sourceRefId);}
   const sharedRoots=[...rootGroups.entries()].filter(([,ids])=>new Set(ids).size>1).map(([rootRecordId,ids])=>({rootRecordId,sourceRefIds:[...new Set(ids)]}));
   const count=relation=>sources.filter(s=>s.relations.includes(relation)).length;
   const direct=count("direct-support"),contradicts=count("contradicts"),topical=count("topical-mention"),insufficient=count("insufficient"),derived=count("derived-citation");
   profiles.push({recordId:record.id,claimId:String(claim.id||"claim"),claimText:text(claim.text),reviewedSourceCount:sources.length,directSupportSourceRefs:direct,contradictingSourceRefs:contradicts,topicalMentionSourceRefs:topical,insufficientSourceRefs:insufficient,derivedCitationSourceRefs:derived,declaredSharedAncestry:sharedRoots,sourceIndependence:"not-established",independentSourceCount:null,declaredRootCount:new Set(sources.flatMap(s=>s.declaredRoots)).size,unlinkedLineageSourceRefs:sources.filter(s=>!s.declaredRoots.length).map(s=>s.sourceRefId),status:direct&&contradicts?"mixed-human-review-signals":contradicts?"human-labelled-contradiction":direct?"human-labelled-support":"no-direct-support-review",verification:"not-assessed",confidenceUnchanged:true});
  }
 }
 return {claims:profiles.length,withDirectSupport:profiles.filter(x=>x.directSupportSourceRefs).length,withContradictions:profiles.filter(x=>x.contradictingSourceRefs).length,mixedSignals:profiles.filter(x=>x.status==="mixed-human-review-signals").length,profiles,warning:"Chỉ tổng hợp nhãn review đầy đủ do con người khai báo. Không suy ra độc lập từ domain/URL khác nhau; lineage khai báo chỉ phát hiện gốc chung đã biết. Không tính số nguồn thành sự thật, không nâng confidence hoặc verification."};
}

function auditClaimContextCoverage(records){
 const dimensions=["time","geography","unit","population","definition","scope","version"],profiles=[];
 for(const record of Array.isArray(records)?records:[]){
  if(!record||!Array.isArray(record.claims))continue;
  const refs=Array.isArray(record.sourceRefs)?record.sourceRefs:[];
  const refMap=new Map(refs.filter(Boolean).map(ref=>[String(ref.id||ref.sourceId||""),ref]));
  for(const claim of record.claims){
   if(!claim)continue;
   const claimContext=claim.context&&typeof claim.context==="object"?{...claim,...claim.context}:claim;
   const specified=dimensions.filter(key=>!!contextValue(claimContext,key));
   const links=Array.isArray(claim.evidenceRefs)?claim.evidenceRefs:Array.isArray(claim.sourceRefIds)?claim.sourceRefIds:[];
   const ids=[...new Set(links.map(x=>String(x&&typeof x==="object"?(x.sourceRefId||x.sourceId||x.id||""):x)).filter(Boolean))];
   const checks=ids.map(sourceRefId=>{
    const ref=refMap.get(sourceRefId);
    if(!ref)return {sourceRefId,exists:false,missingContext:specified,differences:[],status:"broken-source-reference"};
    const sourceContext=ref.context&&typeof ref.context==="object"?{...ref,...ref.context}:ref;
    const missingContext=specified.filter(key=>!contextValue(sourceContext,key));
    const comparison=compareClaimContext(claimContext,sourceContext);
    return {sourceRefId,exists:true,missingContext,differences:comparison.differences,status:comparison.differences.length?"context-mismatch-needs-review":missingContext.length?"source-context-incomplete":"context-compatible-or-unspecified"};
   });
   const mismatches=checks.filter(x=>x.differences.length).length,missing=checks.reduce((n,x)=>n+x.missingContext.length,0);
   const denominator=checks.length*specified.length,matched=checks.reduce((n,x)=>n+specified.filter(key=>!x.missingContext.includes(key)&&!x.differences.some(d=>d.dimension===key)).length,0);
   profiles.push({recordId:record.id,claimId:String(claim.id||"claim"),claimText:text(claim.text),claimContextDimensions:specified,linkedSourceCount:ids.length,checkedSourceCount:checks.length,contextCoverage:denominator?Number((matched/denominator).toFixed(3)):0,missingContextFields:missing,contextMismatchSources:mismatches,checks,status:!ids.length?"unlinked-claim":checks.some(x=>!x.exists)?"broken-source-reference":mismatches?"context-mismatch-needs-review":missing?"incomplete-context-metadata":"context-checked-no-explicit-mismatch",verification:"not-assessed",confidenceUnchanged:true});
  }
 }
 return {claims:profiles.length,unlinked:profiles.filter(x=>x.status==="unlinked-claim").length,contextMismatchClaims:profiles.filter(x=>x.contextMismatchSources).length,incompleteContextClaims:profiles.filter(x=>x.missingContextFields).length,profiles,warning:"Đối chiếu chỉ dựa trên trường ngữ cảnh được khai báo. Thiếu trường không chứng minh sai; không có khác biệt được phát hiện không chứng minh nguồn hỗ trợ claim. Không tự xác minh hoặc nâng confidence."};
}
function selfTest(){
 const rows=[{id:"a",type:"knowledge",title:"A",evidence:"Tài liệu X",confidence:"unverified",links:[{id:"b",relation:"possible_conflict"}]},{id:"b",type:"knowledge",title:"B",evidence:"Tài liệu X",confidence:"verified"},{id:"c",type:"memory",title:"C",confidence:"unverified"}],a=audit(rows),r=review("A",[Object.assign({},rows[0],{relevance:.8}),rows[2]],rows);
 return [{name:"Đếm nguồn có và thiếu",ok:a.withEvidence===2&&a.withoutEvidence===1},{name:"Phát hiện mâu thuẫn được khai báo",ok:a.explicitConflicts===1&&r.summary.explicitConflictFlags===1},{name:"Gắn nhãn nguồn lặp, không coi là độc lập",ok:a.repeatedSources.length===1&&a.repeatedSources[0].count===2},{name:"Không tự đổi trạng thái xác thực",ok:rows[0].confidence==="unverified"&&rows[1].confidence==="verified"},{name:"Cảnh báo giới hạn",ok:a.warning.length>0&&r.warning.length>0},{name:"Không tự nhận định tính độc lập nguồn",ok:compareEvidencePair({id:"p1",type:"knowledge",title:"Claim alpha beta",sourceUrl:"https://a.example/x"},{id:"p2",type:"knowledge",title:"Claim alpha beta",sourceUrl:"https://a.example/y"}).sourceIndependence==="not-established"},{name:"Khác phạm vi được phân loại là ứng viên ngữ cảnh",ok:compareEvidencePair({id:"p3",type:"knowledge",title:"Claim alpha beta",scope:"in vitro"},{id:"p4",type:"knowledge",title:"Claim alpha beta",scope:"in vivo"}).disposition==="contextual-difference-candidate"},{name:"Chuẩn hóa URL loại bỏ tham số theo dõi",ok:canonicalSourceUrl("https://example.com/article?utm_source=x#top")===canonicalSourceUrl("https://example.com/article")},{name:"Claim không có nguồn được gắn cờ chưa liên kết",ok:auditClaimEvidence({id:"c1",claims:[{id:"claim-1",text:"A"}],sourceRefs:[]}).unlinked===1}];
}
root.UniversalBrainEvidence=Object.freeze({VERSION:"1.8.0",audit,review,assessSources,detectPotentialContradictions,compareStoredEvidence,compareClaimContext,compareEvidencePair,canonicalSourceUrl,auditSourceLineage,auditClaimEvidence,auditClaimEvidenceAcrossRecords,auditClaimEvidenceReviews,auditClaimEvidenceReviewsAcrossRecords,auditClaimEvidenceConsensus,auditClaimContextCoverage,assessSourceQuality,auditSourceQuality,assessFreshness,selfTest});
})(typeof window!=="undefined"?window:globalThis);
