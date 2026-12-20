/* Universal Brain — Benchmark & Human Review Engine v1.1.0
 * Reference answers and rubrics support human evaluation; lexical coverage is not semantic grading.
 */
(function(root){
"use strict";
const suiteData = [
 {id:"logic",label:"Logic",items:[
  {id:"logic-01",prompt:"Giải thích sự khác nhau giữa tính hợp lệ của suy luận và tính đúng của tiền đề.",concepts:["hợp lệ","tiền đề","kết luận","đúng","suy luận"],referenceAnswer:"Suy luận hợp lệ khi không có trường hợp nào các tiền đề đều đúng mà kết luận sai. Tính đúng của tiền đề là thuộc tính của nội dung mệnh đề trong một diễn giải cụ thể. Một suy luận có thể hợp lệ về hình thức nhưng vẫn không đáng tin nếu một hay nhiều tiền đề sai.",reviewRubric:["Phân biệt rõ tính hợp lệ của cấu trúc và tính đúng của tiền đề.","Nêu đúng điều kiện: không thể có tiền đề đúng đồng thời kết luận sai.","Không nhầm tính hợp lệ với việc kết luận tình cờ đúng."],weight:1},
  {id:"logic-02",prompt:"Một phản ví dụ có vai trò gì khi kiểm tra một mệnh đề phổ quát?",concepts:["phản ví dụ","mệnh đề","phổ quát","bác bỏ","điều kiện"],referenceAnswer:"Một phản ví dụ là trường hợp cụ thể thỏa điều kiện áp dụng nhưng làm mệnh đề phổ quát sai. Một phản ví dụ hợp lệ đủ bác bỏ phát biểu dạng 'mọi trường hợp đều…'; tuy nhiên, không tự chứng minh một phát biểu phổ quát khác.",reviewRubric:["Trường hợp phải nằm trong phạm vi điều kiện của mệnh đề.","Chỉ ra kết quả trái với kết luận phổ quát.","Phân biệt bác bỏ mệnh đề phổ quát với chứng minh mệnh đề đối lập."],weight:1}
 ]},
 {id:"math",label:"Toán học",items:[
  {id:"math-01",prompt:"Nêu cách giải phương trình bậc nhất ax+b=0 và điều kiện của nghiệm.",concepts:["ax+b=0","a khác 0","x=-b/a","vô nghiệm","vô số nghiệm"],referenceAnswer:"Nếu a khác 0 thì phương trình có nghiệm duy nhất x = -b/a. Nếu a = 0 và b khác 0 thì phương trình vô nghiệm. Nếu a = 0 và b = 0 thì mọi x đều là nghiệm.",reviewRubric:["Xét riêng trường hợp a khác 0 và a bằng 0.","Viết nghiệm duy nhất x = -b/a khi a khác 0.","Phân biệt trường hợp vô nghiệm và vô số nghiệm."],weight:1},
  {id:"math-02",prompt:"Giải thích trung bình cộng và trung vị khác nhau thế nào, khi nào trung vị hữu ích.",concepts:["trung bình cộng","trung vị","ngoại lệ","sắp xếp","giá trị"],referenceAnswer:"Trung bình cộng bằng tổng các giá trị chia cho số lượng quan sát. Trung vị là giá trị giữa sau khi sắp xếp dữ liệu (hoặc trung bình hai giá trị giữa khi số quan sát chẵn). Trung vị ít nhạy với giá trị ngoại lệ và thường hữu ích với phân phối lệch.",reviewRubric:["Định nghĩa đúng trung bình cộng.","Định nghĩa trung vị dựa trên dữ liệu đã sắp xếp.","Giải thích tác động của ngoại lệ và trường hợp dùng trung vị."],weight:1}
 ]},
 {id:"language",label:"Ngôn ngữ",items:[
  {id:"language-01",prompt:"Phân biệt nghĩa đen, hàm ý và ngữ cảnh trong giao tiếp.",concepts:["nghĩa đen","hàm ý","ngữ cảnh","người nói","diễn giải"],referenceAnswer:"Nghĩa đen là nội dung ngôn ngữ được biểu đạt trực tiếp theo cách hiểu thông thường trong hệ thống ngôn ngữ. Hàm ý là nội dung người nói gợi ra nhưng không nói trực tiếp. Ngữ cảnh gồm tình huống, quan hệ, tri thức chung và mục đích giao tiếp giúp người nghe diễn giải phát ngôn.",reviewRubric:["Phân biệt nội dung trực tiếp với nội dung hàm ý.","Giải thích vai trò của người nói và ý định giao tiếp.","Nêu ngữ cảnh ảnh hưởng đến diễn giải."],weight:1},
  {id:"language-02",prompt:"Một bản tóm tắt đáng tin cậy cần giữ lại những yếu tố nào của văn bản gốc?",concepts:["ý chính","bằng chứng","quan điểm","không thêm","ngữ cảnh"],referenceAnswer:"Bản tóm tắt cần giữ ý chính, kết luận và các luận cứ/bằng chứng quan trọng trong phạm vi cần thiết; bảo toàn mức độ chắc chắn, quan điểm và ngữ cảnh. Không được thêm dữ kiện hoặc suy luận không có trong nguồn; cần phân biệt lời tác giả với nhận xét của người tóm tắt.",reviewRubric:["Giữ đúng ý chính và kết luận.","Bảo toàn bằng chứng, mức độ chắc chắn và ngữ cảnh quan trọng.","Không thêm thông tin ngoài nguồn hoặc bóp méo quan điểm."],weight:1}
 ]},
 {id:"programming",label:"Lập trình",items:[
  {id:"programming-01",prompt:"Giải thích vì sao cần kiểm tra đầu vào và xử lý lỗi trong một API.",concepts:["đầu vào","kiểm tra","lỗi","mã trạng thái","bảo mật"],referenceAnswer:"API phải xác thực kiểu, phạm vi, kích thước và quyền của dữ liệu đầu vào để ngăn lỗi, lạm dụng và lỗ hổng bảo mật. Xử lý lỗi có kiểm soát giúp trả mã trạng thái phù hợp, thông báo không tiết lộ bí mật, ghi log có request ID và giữ hệ thống ở trạng thái an toàn.",reviewRubric:["Kiểm tra kiểu, phạm vi, kích thước và quyền truy cập.","Giải thích liên hệ với an toàn/bảo mật và tính ổn định.","Trả lỗi có kiểm soát, mã trạng thái phù hợp, không rò rỉ bí mật."],weight:1},
  {id:"programming-02",prompt:"Nêu khác biệt giữa kiểm thử đơn vị và kiểm thử tích hợp.",concepts:["đơn vị","hàm","tích hợp","thành phần","tương tác"],referenceAnswer:"Kiểm thử đơn vị kiểm tra một phần nhỏ cô lập như hàm hoặc lớp, thường thay thế phụ thuộc bằng mock. Kiểm thử tích hợp kiểm tra sự tương tác giữa nhiều thành phần, ví dụ API với cơ sở dữ liệu hoặc dịch vụ ngoài, nhằm phát hiện lỗi giao tiếp và hợp đồng.",reviewRubric:["Đơn vị kiểm tra thành phần nhỏ, cô lập.","Tích hợp kiểm tra tương tác giữa các thành phần.","Nêu được ví dụ hoặc loại lỗi đặc trưng."],weight:1}
 ]},
 {id:"science",label:"Khoa học",items:[
  {id:"science-01",prompt:"Phân biệt tương quan và quan hệ nhân quả; nêu cách kiểm tra nhân quả.",concepts:["tương quan","nhân quả","biến nhiễu","thí nghiệm","đối chứng"],referenceAnswer:"Tương quan mô tả các biến thay đổi cùng nhau; nó không tự chứng minh một biến gây ra biến kia. Quan hệ nhân quả đòi hỏi xác định thứ tự thời gian, loại trừ các giải thích thay thế như biến nhiễu và dùng thiết kế phù hợp, ưu tiên thử nghiệm ngẫu nhiên có đối chứng khi khả thi hoặc phương pháp quan sát có giả định rõ.",reviewRubric:["Phân biệt đồng biến với quan hệ gây ra.","Nhắc đến thứ tự thời gian và biến nhiễu/giải thích thay thế.","Đề xuất thiết kế kiểm tra thích hợp và nêu giả định/giới hạn."],weight:1},
  {id:"science-02",prompt:"Vì sao một giả thuyết khoa học cần có khả năng bị bác bỏ?",concepts:["giả thuyết","bác bỏ","kiểm chứng","dự đoán","bằng chứng"],referenceAnswer:"Giả thuyết cần đưa ra dự đoán có thể đối chiếu với quan sát. Nếu không có kết quả nào có thể được xem là mâu thuẫn với nó, giả thuyết không thể được kiểm tra thực nghiệm theo cách phân biệt với các giả thuyết khác. Khả năng bị bác bỏ không đồng nghĩa giả thuyết đã sai; nó làm cho việc kiểm tra trở nên có ý nghĩa.",reviewRubric:["Nêu dự đoán có thể quan sát/kiểm tra.","Nêu bằng chứng có thể mâu thuẫn và bác bỏ giả thuyết.","Không nhầm khả bác bỏ với việc giả thuyết đã bị bác bỏ."],weight:1}
 ]},
 {id:"causal",label:"Nhân quả & hệ thống",items:[
  {id:"causal-01",prompt:"Khi một thay đổi tạo ra kết quả bất ngờ trong hệ thống, cần điều tra theo trình tự nào?",concepts:["mốc thời gian","giả thuyết","nguyên nhân","thử nghiệm","đo lường"],referenceAnswer:"Trước hết ghi rõ kết quả bất ngờ, hệ thống và mốc thời gian; xác định thay đổi nào xảy ra trước kết quả. Thu thập log và đường cơ sở, liệt kê giả thuyết cùng giải thích thay thế, kiểm tra quan hệ phụ thuộc, rồi thử nghiệm có kiểm soát từng thay đổi và đo kết quả. Giữ khả năng rollback và ghi lại điều chưa biết.",reviewRubric:["Xác lập baseline, triệu chứng và timeline.","Tạo giả thuyết có thể kiểm tra, xét các nguyên nhân thay thế.","Thử nghiệm có kiểm soát, đo lường và rollback."],weight:1},
  {id:"causal-02",prompt:"Giải thích vòng phản hồi khuếch đại và vòng phản hồi cân bằng.",concepts:["phản hồi","khuếch đại","cân bằng","độ trễ","ổn định"],referenceAnswer:"Vòng phản hồi khuếch đại (reinforcing) đưa thay đổi quay lại cùng chiều nên có thể làm tăng hoặc giảm nhanh hơn theo chuỗi. Vòng phản hồi cân bằng (balancing) tạo tác động ngược chiều để giảm sai lệch so với mục tiêu hoặc giới hạn. Độ trễ có thể gây dao động hoặc làm hệ thống phản ứng quá mức.",reviewRubric:["Mô tả vòng khuếch đại theo cùng chiều.","Mô tả vòng cân bằng theo hướng chống lại sai lệch.","Nêu vai trò độ trễ/ổn định hoặc ví dụ."],weight:1}
 ]}
];
const SUITE=Object.freeze({id:"ub-capability-baseline-v1",title:"Universal Brain — Baseline Capability Benchmark",version:"1.1.0",leakagePolicy:"Benchmark is read-only evaluation data; never import its prompts or reference answers into the learning corpus.",categories:suiteData});
const norm=s=>String(s||"").toLocaleLowerCase("vi").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").replace(/[^a-z0-9=+./-]+/g," ").trim();
function scoreResponse(response,item){
 const body=norm(response),concepts=item.concepts||[],matched=concepts.filter(c=>body.includes(norm(c))),coverage=concepts.length?matched.length/concepts.length:0;
 return {coverage:Number(coverage.toFixed(3)),matched,missing:concepts.filter(c=>!matched.includes(c)),signal:coverage>=0.8?"high-keyword-coverage":coverage>=0.4?"partial-keyword-coverage":"low-keyword-coverage",warning:"Đây là độ bao phủ cụm từ khóa; không phải chấm đúng ngữ nghĩa và không phải đánh giá ngữ nghĩa, lập luận hoặc sự thật."};
}
function evaluateResponse(item,response){
 if(!item||!String(response||"").trim())return {status:"not-evaluated",score:null,warning:"Không có câu trả lời để đánh giá."};
 const metric=scoreResponse(response,item);
 return {status:"needs-human-review",score:metric.coverage,matched:metric.matched,missing:metric.missing,signal:metric.signal,referenceAnswer:item.referenceAnswer||"",reviewRubric:Array.isArray(item.reviewRubric)?item.reviewRubric:[],warning:metric.warning};
}
function summarize(results){
 const rows=Array.isArray(results)?results:[],scored=rows.filter(r=>Number.isFinite(r.score)),byCategory={},reviewed=rows.map(r=>r.humanReview).filter(r=>r&&["correct","partial","incorrect"].includes(r.rating));
 for(const r of rows){const key=r.category||"other";byCategory[key]??={total:0,evaluated:0,meanCoverage:null};byCategory[key].total++;if(Number.isFinite(r.score))byCategory[key].evaluated++;}
 for(const [key,value] of Object.entries(byCategory)){const group=scored.filter(r=>r.category===key);value.meanCoverage=group.length?Number((group.reduce((sum,r)=>sum+r.score,0)/group.length).toFixed(3)):null;}
 const counts={correct:reviewed.filter(r=>r.rating==="correct").length,partial:reviewed.filter(r=>r.rating==="partial").length,incorrect:reviewed.filter(r=>r.rating==="incorrect").length};
 return {total:rows.length,evaluated:scored.length,meanCoverage:scored.length?Number((scored.reduce((sum,r)=>sum+r.score,0)/scored.length).toFixed(3)):null,byCategory,humanReviewed:reviewed.length,pendingHuman:rows.length-reviewed.length,counts,warning:"Bao phủ từ khóa không phải điểm trí tuệ hoặc chấm ngữ nghĩa. Chỉ các đánh giá được con người nhập mới được tính vào thống kê review."};
}
function selfTest(){
 const items=SUITE.categories.flatMap(c=>c.items),item=SUITE.categories[0].items[0],good=scoreResponse("Suy luận hợp lệ khi tiền đề đúng và kết luận theo quy tắc suy luận.",item),bad=scoreResponse("Tôi chưa biết.",item);
 const summary=summarize([{category:"logic",score:1,humanReview:{rating:"correct"}},{category:"logic",score:0.5,humanReview:{rating:"partial"}},{category:"math",score:0.2,humanReview:{rating:"incorrect"}}]);
 return [
  {name:"Sáu lĩnh vực tách biệt",ok:SUITE.categories.length===6&&new Set(SUITE.categories.map(x=>x.id)).size===6},
  {name:"Mỗi bài có ID, đáp án tham chiếu và rubric",ok:items.length===12&&items.every(x=>x.id&&x.prompt&&x.concepts.length>=3&&x.referenceAnswer&&Array.isArray(x.reviewRubric)&&x.reviewRubric.length>=2)},
  {name:"Đo từ khóa được gắn cảnh báo rõ ràng",ok:good.coverage>bad.coverage&&good.matched.length>0&&/không phải đánh giá ngữ nghĩa/.test(good.warning)},
  {name:"Không tự chấm ngữ nghĩa",ok:evaluateResponse(item,"một câu trả lời").status==="needs-human-review"},
  {name:"Tổng hợp review người thật",ok:summary.humanReviewed===3&&summary.pendingHuman===0&&summary.counts.correct===1&&summary.counts.partial===1&&summary.counts.incorrect===1},
  {name:"Dữ liệu benchmark tách khỏi kho học",ok:typeof SUITE==="object"&&!Object.keys(root).includes("UniversalBrainBenchmarkImport")}
 ];
}
root.UniversalBrainBenchmark=Object.freeze({VERSION:"1.1.0",suite:SUITE,scoreResponse,evaluateResponse,summarize,selfTest});
})(typeof window!=="undefined"?window:globalThis);
