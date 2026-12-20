/* Universal Brain Prediction & Evaluation Engine
 * Immutable prediction records and separately recorded observed outcomes.
 * Scores come from explicit human-labelled criteria, never keyword similarity.
 */
(function(root){
 "use strict";
 function clean(v,n){return String(v==null?"":v).trim().slice(0,n||3000);}
 function createPrediction(input){
  const goal=clean(input&&input.goal,1000),expected=clean(input&&input.expected,3000),criterion=clean(input&&input.criterion,2000);
  if(!goal||!expected||!criterion)throw Error("Cần nhập mục tiêu, kết quả dự kiến và tiêu chí kiểm tra.");
  const now=Date.now();
  return {id:input.id,type:"prediction",title:"Dự đoán: "+goal.slice(0,140),content:"Kết quả dự kiến: "+expected,goal,expected,criterion,category:clean(input.category,100)||"general",evidence:clean(input.source,2000),source:"prediction-engine",confidence:"unverified",status:"pending",createdAt:now,updatedAt:now,schemaVersion:2,tags:["prediction","pending"],links:[],prediction:{version:1,locked:true,recordedBeforeOutcome:true}};
 }
 function createOutcome(input){
  const p=input&&input.prediction,status=input&&input.status,observed=clean(input&&input.observed,3000);
  if(!p||p.type!=="prediction"||p.status!=="pending")throw Error("Chỉ có thể đánh giá một dự đoán đang chờ kết quả.");
  if(!observed)throw Error("Cần ghi kết quả quan sát được.");
  if(!["matched","partial","missed","unknown"].includes(status))throw Error("Trạng thái đánh giá không hợp lệ.");
  if(status!=="unknown"&&!clean(input.evidence,2000))throw Error("Cần ghi nguồn hoặc bằng chứng cho đánh giá.");
  const now=Date.now();
  return {id:input.id,type:"outcome",title:"Kết quả đánh giá: "+clean(p.goal,120),content:"Kết quả quan sát: "+observed,evidence:clean(input.evidence,2000),source:"prediction-evaluation",confidence:status==="unknown"?"unverified":"partial",createdAt:now,updatedAt:now,schemaVersion:2,tags:["outcome",status],links:[{id:p.id,relation:"evaluates_prediction",createdAt:now}],outcome:{predictionId:p.id,status,observed,criterion:p.criterion,reviewer:"user",reviewedAt:now,score:status==="matched"?1:status==="partial"?0.5:status==="missed"?0:null}};
 }
 function summarize(records){
  const rows=Array.isArray(records)?records:[];
  const predictions=rows.filter(r=>r&&r.type==="prediction");
  const outcomes=rows.filter(r=>r&&r.type==="outcome"&&r.outcome);
  const byId=new Map(predictions.map(p=>[p.id,p]));
  const evaluated=outcomes.map(o=>({outcome:o,prediction:byId.get(o.outcome.predictionId)})).filter(x=>x.prediction);
  const scored=evaluated.filter(x=>x.outcome.outcome.score!==null);
  const score=scored.length?scored.reduce((n,x)=>n+x.outcome.outcome.score,0)/scored.length:null;
  const counts={matched:0,partial:0,missed:0,unknown:0};
  for(const x of evaluated)counts[x.outcome.outcome.status]=(counts[x.outcome.outcome.status]||0)+1;
  const pending=predictions.filter(p=>!outcomes.some(o=>o.outcome.predictionId===p.id));
  return {totalPredictions:predictions.length,totalEvaluations:evaluated.length,pending:pending.length,counts,score:score===null?null:Number(score.toFixed(3)),scoredCount:scored.length,unmatchedOutcomes:outcomes.filter(o=>!byId.has(o.outcome.predictionId)).length,warning:"Điểm chỉ phản ánh nhãn đánh giá do người dùng ghi nhận, không phải độ chính xác khách quan. Dự đoán và kết quả gốc được giữ riêng để kiểm toán."};
 }
 function selfTest(){
  const p=createPrediction({id:"pred-test",goal:"Dự án chạy ổn định",expected:"Đạt kiểm thử",criterion:"Toàn bộ kiểm thử đạt"});
  const o=createOutcome({id:"out-test",prediction:p,observed:"Kiểm thử đạt một phần",status:"partial",evidence:"Báo cáo kiểm thử"});
  const s=summarize([p,o]);
  return [
   {name:"Lưu dự đoán trước kết quả",ok:p.status==="pending"&&p.prediction.recordedBeforeOutcome},
   {name:"Giữ dự đoán bất biến và tách kết quả",ok:o.type==="outcome"&&p.status==="pending"&&o.links[0].id===p.id},
   {name:"Chấm theo nhãn người đánh giá",ok:o.outcome.score===0.5&&s.score===0.5},
   {name:"Không chấm khi thiếu bằng chứng",ok:(()=>{try{createOutcome({id:"bad",prediction:p,observed:"Có",status:"matched"});return false;}catch(e){return true;}})()},
   {name:"Đếm dự đoán đang chờ",ok:s.pending===0&&s.totalPredictions===1}
  ];
 }
 root.UniversalBrainPrediction=Object.freeze({createPrediction,createOutcome,summarize,selfTest});
})(window);
