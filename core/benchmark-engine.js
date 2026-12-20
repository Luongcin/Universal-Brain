/* Universal Brain — Benchmark & Capability Evaluation Engine v1.0.0
 * The benchmark corpus is deliberately separate from the learning/memory store.
 * Scores measure lexical evidence coverage, not semantic correctness or intelligence.
 */
(function(root){
"use strict";
const SUITE=Object.freeze({
 id:"ub-capability-baseline-v1",
 title:"Universal Brain — Baseline Capability Benchmark",
 version:"1.0.0",
 leakagePolicy:"Benchmark items are read-only evaluation data and must never be imported into the knowledge store.",
 categories:[
  {id:"logic",label:"Logic",items:[
   {id:"logic-01",prompt:"Giải thích sự khác nhau giữa tính hợp lệ của suy luận và tính đúng của tiền đề.",concepts:["hợp lệ","tiền đề","kết luận","đúng","suy luận"],weight:1},
   {id:"logic-02",prompt:"Một phản ví dụ có vai trò gì khi kiểm tra một mệnh đề phổ quát?",concepts:["phản ví dụ","mệnh đề","phổ quát","bác bỏ","điều kiện"],weight:1}
  ]},
  {id:"math",label:"Toán học",items:[
   {id:"math-01",prompt:"Nêu cách giải phương trình bậc nhất ax+b=0 và điều kiện của nghiệm.",concepts:["ax+b=0","a khác 0","x=-b/a","vô nghiệm","vô số nghiệm"],weight:1},
   {id:"math-02",prompt:"Giải thích trung bình cộng và trung vị khác nhau thế nào, khi nào trung vị hữu ích.",concepts:["trung bình cộng","trung vị","ngoại lệ","sắp xếp","giá trị"],weight:1}
  ]},
  {id:"language",label:"Ngôn ngữ",items:[
   {id:"language-01",prompt:"Phân biệt nghĩa đen, hàm ý và ngữ cảnh trong giao tiếp.",concepts:["nghĩa đen","hàm ý","ngữ cảnh","người nói","diễn giải"],weight:1},
   {id:"language-02",prompt:"Một bản tóm tắt đáng tin cậy cần giữ lại những yếu tố nào của văn bản gốc?",concepts:["ý chính","bằng chứng","quan điểm","không thêm","ngữ cảnh"],weight:1}
  ]},
  {id:"programming",label:"Lập trình",items:[
   {id:"programming-01",prompt:"Giải thích vì sao cần kiểm tra đầu vào và xử lý lỗi trong một API.",concepts:["đầu vào","kiểm tra","lỗi","mã trạng thái","bảo mật"],weight:1},
   {id:"programming-02",prompt:"Nêu khác biệt giữa kiểm thử đơn vị và kiểm thử tích hợp.",concepts:["đơn vị","hàm","tích hợp","thành phần","tương tác"],weight:1}
  ]},
  {id:"science",label:"Khoa học",items:[
   {id:"science-01",prompt:"Phân biệt tương quan và quan hệ nhân quả; nêu cách kiểm tra nhân quả.",concepts:["tương quan","nhân quả","biến nhiễu","thí nghiệm","đối chứng"],weight:1},
   {id:"science-02",prompt:"Vì sao một giả thuyết khoa học cần có khả năng bị bác bỏ?",concepts:["giả thuyết","bác bỏ","kiểm chứng","dự đoán","bằng chứng"],weight:1}
  ]},
  {id:"causal",label:"Nhân quả & hệ thống",items:[
   {id:"causal-01",prompt:"Khi một thay đổi tạo ra kết quả bất ngờ trong hệ thống, cần điều tra theo trình tự nào?",concepts:["mốc thời gian","giả thuyết","nguyên nhân","thử nghiệm","đo lường"],weight:1},
   {id:"causal-02",prompt:"Giải thích vòng phản hồi khuếch đại và vòng phản hồi cân bằng.",concepts:["phản hồi","khuếch đại","cân bằng","độ trễ","ổn định"],weight:1}
  ]}
 ]
});
const norm=s=>String(s||"").toLocaleLowerCase("vi").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").replace(/[^a-z0-9=+./-]+/g," ").trim();
function scoreResponse(response,item){
 const body=norm(response),concepts=item.concepts||[],matched=concepts.filter(c=>body.includes(norm(c))),coverage=concepts.length?matched.length/concepts.length:0;
 return {coverage:Number(coverage.toFixed(3)),matched,missing:concepts.filter(c=>!matched.includes(c)),signal:coverage>=0.8?"high-keyword-coverage":coverage>=0.4?"partial-keyword-coverage":"low-keyword-coverage",warning:"Đây là độ bao phủ cụm từ khóa, không phải chấm đúng ngữ nghĩa, lập luận hay độ chính xác sự thật."};
}
function evaluateResponse(item,response){
 if(!item||!String(response||"").trim())return {status:"not-evaluated",score:null,warning:"Không có câu trả lời để đánh giá."};
 const metric=scoreResponse(response,item);
 return {status:"needs-human-review",score:metric.coverage,matched:metric.matched,missing:metric.missing,signal:metric.signal,warning:metric.warning};
}
function summarize(results){
 const rows=Array.isArray(results)?results:[],scored=rows.filter(r=>Number.isFinite(r.score)),byCategory={};
 for(const r of rows){const key=r.category||"other";byCategory[key]??={total:0,evaluated:0,meanCoverage:null};byCategory[key].total++;if(Number.isFinite(r.score))byCategory[key].evaluated++;}
 for(const [key,v] of Object.entries(byCategory)){const a=scored.filter(r=>r.category===key);v.meanCoverage=a.length?Number((a.reduce((s,r)=>s+r.score,0)/a.length).toFixed(3)):null;}
 return {total:rows.length,evaluated:scored.length,meanCoverage:scored.length?Number((scored.reduce((s,r)=>s+r.score,0)/scored.length).toFixed(3)):null,byCategory,warning:"Benchmark cục bộ hiện đo mức bao phủ cụm từ khóa trong phản hồi; không được diễn giải là điểm trí tuệ hay độ đúng ngữ nghĩa."};
}
function selfTest(){
 const item=SUITE.categories[0].items[0],good=scoreResponse("Suy luận hợp lệ khi tiền đề đúng và kết luận theo quy tắc suy luận.",item),bad=scoreResponse("Tôi chưa biết.",item),summary=summarize([{category:"logic",score:1},{category:"math",score:0.5}]);
 return [
  {name:"Bộ benchmark có sáu lĩnh vực tách biệt",ok:SUITE.categories.length===6&&new Set(SUITE.categories.map(x=>x.id)).size===6},
  {name:"Mỗi bài có ID ổn định và tiêu chí",ok:SUITE.categories.every(c=>c.items.length===2&&c.items.every(x=>x.id&&x.prompt&&x.concepts.length>=3))},
  {name:"Chấm độ bao phủ từ khóa minh bạch",ok:good.coverage>bad.coverage&&good.matched.length>0},
  {name:"Kết quả luôn yêu cầu rà soát của con người",ok:evaluateResponse(item,"một câu trả lời").status==="needs-human-review"},
  {name:"Tổng hợp theo lĩnh vực",ok:summary.total===2&&summary.byCategory.logic.meanCoverage===1&&summary.byCategory.math.meanCoverage===0.5},
  {name:"Không có API ghi benchmark vào bộ nhớ học",ok:typeof SUITE==="object"&&!Object.keys(root).includes("UniversalBrainBenchmarkImport")}
 ];
}
root.UniversalBrainBenchmark=Object.freeze({VERSION:"1.0.0",suite:SUITE,scoreResponse,evaluateResponse,summarize,selfTest});
})(typeof window!=="undefined"?window:globalThis);
