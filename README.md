# Universal Brain Core

**Một bộ não – Nhiều cơ thể – Một vòng đời phát triển.**

Universal Brain Core là nguyên mẫu local-first để lưu trải nghiệm, câu hỏi, phản tư, kiến thức và kỹ năng trong **một cơ sở dữ liệu IndexedDB thống nhất**.

## Cập nhật và bảo toàn dữ liệu
- Giữ nguyên repository, nhánh `main` và tên cơ sở dữ liệu `universal-brain-v03`.
- Schema được nâng từ version 1 lên version 2 **ngay trong database hiện tại**; không tạo database mới theo từng lần cập nhật.
- Các bản ghi cũ trong store `records` được giữ nguyên. Trường mới được bổ sung khi nhập JSON.
- Không tự xóa database cũ hoặc dữ liệu người dùng.
- Trước mọi nâng cấp lớn, dùng **Xuất bản sao lưu** và lưu JSON ngoài trình duyệt.
- Có thể nhập JSON 0.1/0.2/0.3 theo kiểu hợp nhất cộng thêm: giữ ID gốc, chỉ thêm ID chưa tồn tại và bỏ qua ID trùng. Nhập sao lưu không ghi đè bản ghi đang có.
- Dữ liệu cục bộ trên trình duyệt/thiết bị; GitHub Pages chỉ phân phối file tĩnh, không cung cấp backend hay đồng bộ đám mây.

## Lõi nhận thức cục bộ (v1.0.0)

Tệp `core/cognitive-core.js` cung cấp các mô-đun thuần, chạy ngay trên thiết bị:
- Chuẩn hóa và tách từ tiếng Việt; xếp hạng ký ức theo tiêu đề, nội dung, nguồn, thẻ và độ mới.
- Mở rộng truy xuất qua các liên kết đã lưu trong cùng kho dữ liệu.
- Phản tư về độ bao phủ bằng chứng, trạng thái kiểm chứng và liên kết mâu thuẫn tiềm năng.
- Đề xuất câu hỏi tò mò khi thiếu dữ liệu hoặc bằng chứng.\n- Phát hiện khái niệm lặp lại qua nhiều bản ghi và đề xuất cặp có thể trùng để người dùng rà soát; không tự gộp hay ghi đè ký ức.
- Tự kiểm tra các chức năng cốt lõi khi chạy chẩn đoán.

Đây là nhận thức biểu tượng/heuristic có giới hạn, không phải LLM, không tự thu thập sự thật và không chứng minh được nhân quả. Điểm liên quan không phải xác suất đúng.

## Mô hình thế giới và phòng thí nghiệm giả thuyết (v1.0.0)

Tệp `core/world-model.js` tạo ảnh chụp đồ thị từ các bản ghi hiện có: nút là ký ức/kiến thức/kỹ năng, cạnh lấy từ `links`, có đếm loại nút và nút cô lập. Đây là mô hình cấu trúc của bộ nhớ, không phải mô phỏng thế giới vật lý.

Mô-đun đề xuất giả thuyết gắn với bản ghi nguồn, hiển thị liên kết ủng hộ/phản bác và đưa ra kế hoạch kiểm tra. Bộ đánh giá chỉ đếm nguồn/bằng chứng đã lưu; hiện luôn giữ kết luận `undetermined`, không tự tuyên bố giả thuyết đúng. Không suy ra nhân quả từ tương quan.

## Vòng nhận thức hiện có
1. Ghi nhận trải nghiệm, câu hỏi, phản tư, kiến thức hoặc kỹ năng.
2. Lưu trong một kho dữ liệu có cấu trúc: ID, loại, thời gian, nội dung, nguồn/bằng chứng, độ tin cậy, schema version.
3. Truy xuất bản ghi liên quan bằng độ trùng từ khóa.
4. Người dùng đối chiếu bối cảnh, bằng chứng và quyết định có áp dụng hay không.
5. Xuất/nhập JSON để sao lưu và chuyển dữ liệu giữa thiết bị.

## Tự chẩn đoán hệ thống
- Khi khởi động, ứng dụng tự kiểm tra kết nối/đọc/ghi IndexedDB, ID, nội dung, loại, độ tin cậy và liên kết.
- Bài kiểm tra ghi/đọc/xóa sử dụng một bản ghi tạm có tiền tố diagnostic và dọn ngay sau kiểm tra; không dùng dữ liệu người dùng làm dữ liệu thử.
- Kết quả kiểm tra hiển thị trong giao diện; đây là kiểm tra cấu trúc và thao tác cục bộ, không chứng minh chất lượng suy luận.

## Giới hạn trung thực
Đây **chưa phải AGI hay mô hình AI độc lập**. Phiên bản này không có LLM tích hợp, không huấn luyện trọng số, không tự xác minh web, không có suy luận nhân quả, không tự chạy hành động và không tự đồng bộ nhiều thiết bị. Truy xuất hiện tại dựa trên từ khóa; điểm khớp không phải xác suất đúng. Nhãn “đã kiểm chứng” do người dùng chọn và phải giới hạn theo bằng chứng đã ghi.

## An toàn và phát triển tiếp
Các khả năng tự sửa mã hoặc tự cài module trong tương lai phải đi qua đề xuất → sandbox cô lập → kiểm thử/đánh giá → người dùng phê duyệt → áp dụng → có rollback. Không cho phép hệ thống tự ghi đè production code.

## Chạy
Mở GitHub Pages của repository. Trình duyệt cần hỗ trợ IndexedDB. iOS Safari có thể dọn dữ liệu website; hãy xuất JSON định kỳ và lưu trong ứng dụng Tệp.


## Kết nối mô hình AI qua backend Vercel
- Frontend GitHub Pages không chứa khóa API. Backend Node.js nằm trong `api/chat.js`.
- Trên Vercel, import repository này và đặt các biến môi trường `OPENAI_API_KEY`, `OPENAI_MODEL`, `UB_ACCESS_TOKEN`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`; có thể đặt `OPENAI_BASE_URL` nếu dùng endpoint tương thích OpenAI. Upstash Redis REST là kho dùng chung để áp dụng rate limit giữa các instance serverless; gateway từ chối gọi model nếu kho này thiếu hoặc không khả dụng. `UB_ACCESS_TOKEN` là mã truy cập tự tạo, dùng cùng mã trong phần cài đặt của ứng dụng.
- Sau khi deploy backend, nhập URL đầy đủ `https://TEN-DU-AN.vercel.app/api/chat` trong mục **Kết nối mô hình AI** của ứng dụng.
- Không bao giờ đưa khóa API vào GitHub, app.js, localStorage hoặc trình duyệt.
- Nếu chưa cấu hình backend, ứng dụng tiếp tục dùng chế độ truy xuất bộ nhớ cục bộ. Nếu backend lỗi, ứng dụng hiển thị lỗi thay vì giả vờ đã suy luận bằng AI.


## Vòng học từ trải nghiệm và phản hồi (v1.0.0)

Tệp `core/experience-loop.js` tạo cấu trúc episode cho phản hồi do người dùng chủ động đánh dấu ở mỗi câu trả lời:
- Lưu yêu cầu đầu vào, kết quả phản hồi, hành động tạo câu trả lời và đánh giá hữu ích/chưa đúng.
- Gắn phản hồi với hội thoại gốc bằng liên kết `feedback_for`.
- Tổng hợp số lượng phản hồi và chỉ đưa ra đề xuất rà soát khi một nhóm yêu cầu có ít nhất hai phản hồi, trong đó tín hiệu chưa đúng nhiều hơn hữu ích.
- Không tự sửa ký ức, không tự thay đổi trọng số mô hình và không coi đánh giá chủ quan là sự thật độc lập.

Các bản ghi trải nghiệm dùng chung IndexedDB `universal-brain-v03`, store `records`, không tạo database mới. Phản hồi chỉ được lưu khi người dùng nhấn nút **Hữu ích** hoặc **Chưa đúng** dưới câu trả lời.


## Planning Engine — lập kế hoạch an toàn (v1.0.0)

Tệp `core/planning-engine.js` tạo bản nháp kế hoạch có mục tiêu, bước, điều kiện tiên quyết, rủi ro, khả năng hoàn tác, ký ức liên quan và trạng thái phê duyệt.
- Truy xuất ký ức liên quan theo độ trùng từ khóa; điểm này không phải xác suất đúng.
- Có bước rà soát và xin phép trước mọi hành động có tác động bên ngoài.
- Không thực thi hành động, không gửi dữ liệu ra ngoài và không tự ghi đè ký ức.
- Hàm đánh giá dự đoán/kết quả chỉ tính độ trùng từ khóa tham khảo và luôn yêu cầu người dùng rà soát; không tự chấm độ đúng.
- Tích hợp vào truy xuất nâng cao và phản hồi cục bộ; bổ sung tự kiểm tra trong chẩn đoán.

Đây là bộ lập kế hoạch theo mẫu có giới hạn, chưa phải tác nhân tự trị hay bộ lập kế hoạch dựa trên mô hình thế giới đầy đủ.


## Prediction & Evaluation Engine — dự đoán và đo lường kết quả (v1.0.0)

Tệp `core/prediction-engine.js` bổ sung vòng đánh giá dự đoán:
- Lưu mục tiêu, kết quả dự kiến, tiêu chí kiểm tra, nhóm và cơ sở dự đoán trước khi biết kết quả.
- Khi có quan sát, lưu bản ghi `outcome` riêng, liên kết về dự đoán gốc; không sửa nội dung dự đoán đã ghi.
- Người dùng đánh giá theo tiêu chí đã đặt: đạt (1), một phần (0.5), không đạt (0), hoặc chưa đủ dữ liệu (không tính điểm).
- Tổng hợp số dự đoán, kết quả và điểm trung bình trên những lượt có đánh giá; điểm phản ánh nhãn do người dùng ghi nhận, không phải độ chính xác khách quan.
- Yêu cầu bằng chứng với các nhãn đạt/một phần/không đạt; giao diện chặn đánh giá một dự đoán nhiều lần.
- Cùng sử dụng IndexedDB `universal-brain-v03` và store `records`; không tạo database mới.

Đây là nền tảng đo lường có kiểm soát. Hệ thống chưa tự xác minh kết quả bên ngoài và chưa tự cập nhật chiến lược dựa trên điểm số.


## Memory Consolidation Engine — củng cố trí nhớ (v1.0.0)

Tệp `core/memory-consolidation.js` rà soát kho bản ghi hiện có và tạo đề xuất:
- Phát hiện cặp bản ghi có thể trùng dựa trên độ giao nhau từ khóa; đây là heuristic, không hiểu ngữ nghĩa và không kết luận hai bản ghi thực sự giống nhau.
- Chỉ đánh dấu đến hạn rà soát khi bản ghi có trường `reviewAfter` hoặc `validUntil` rõ ràng. Tuổi của bản ghi đơn thuần không bị xem là dấu hiệu lỗi thời.
- Đề xuất tổng hợp mới có trích ID nguồn. Khi người dùng duyệt, hệ thống tạo một bản ghi kiến thức mới ở trạng thái chưa kiểm chứng; bản ghi gốc vẫn nguyên vẹn.
- Có thể bỏ qua đề xuất mà không sửa bản ghi nguồn. ID đề xuất ổn định để quét lại không tạo bản sao.
- Dùng chung IndexedDB `universal-brain-v03`, store `records`; không tạo cơ sở dữ liệu hay ứng dụng mới.

Đây là công cụ rà soát có kiểm soát, không phải tự học ngữ nghĩa hay tự xác minh sự thật. Việc duyệt chỉ xác nhận người dùng cho phép tạo bản tổng hợp, không làm nội dung trở thành sự thật đã kiểm chứng.


## Knowledge Distillation Engine — nạp và chưng cất kiến thức (v1.1.0)

Tệp `core/knowledge-distillation.js` (engine v1.2.0) kiểm tra schema và chuyển các learning unit có cấu trúc thành bản ghi kiến thức trong cùng IndexedDB `universal-brain-v03`, store `records`:
- Kiểm tra ID, lĩnh vực, chủ đề, khái niệm, giải thích, phạm vi và giới hạn; từ chối gói thiếu trường bắt buộc.
- Lưu ví dụ, kiến thức tiền đề, câu hỏi/đáp án tự kiểm tra, nguồn tham khảo, provenance và phiên bản engine.
- ID ổn định giúp nạp lặp không tạo bản sao; bản ghi có sẵn không bị ghi đè.
- Mọi mục mới bắt đầu ở trạng thái `unverified`; phải đối chiếu nguồn độc lập trước khi đánh dấu đã kiểm chứng.
- Gói `knowledge/seed-foundations-v1.json` hiện có 1.000 đơn vị thuộc 29 lĩnh vực: 153 mục có liên kết tham khảo nhưng chưa đối chiếu nội dung và 847 mục do mô hình giáo viên tổng hợp không gắn nguồn ngoài; toàn bộ đều chưa được thẩm định độc lập.
- Nút **Nạp bộ kiến thức nền tảng** tải gói tĩnh từ repository và hợp nhất vào kho hiện tại; không tạo database hoặc ứng dụng mới.

Đây là chưng cất nội dung thành tri thức có cấu trúc để truy xuất và tự kiểm tra, **không phải huấn luyện trọng số mô hình**. Nguồn trong gói đầu tiên là chỉ dẫn/tài liệu giáo trình theo lĩnh vực, chưa phải trích dẫn ấn bản cụ thể; vì vậy mọi mục đều chưa kiểm chứng. Engine chưa hiểu ngữ nghĩa sâu; câu hỏi được lưu làm curriculum và được đưa vào mô-đun luyện tập bên dưới. Việc nạp không huấn luyện trọng số mô hình.


### Mở rộng giáo trình và câu hỏi tự kiểm tra (Knowledge Distillation Engine v1.1.0)

Gói nền tảng hiện có 1.000 learning units trong 29 lĩnh vực. Mỗi learning unit có thêm một bản ghi `question` cho từng câu hỏi/đáp án kỳ vọng. Bản ghi câu hỏi liên kết về kiến thức gốc bằng quan hệ `tests`. Nạp lặp là idempotent theo ID ổn định; không ghi đè bản ghi đã tồn tại. Câu hỏi là tài liệu luyện tập, chưa phải hệ thống chấm tự động và chưa chứng minh mô hình đã học/hiểu.


## Assessment Engine — luyện tập và tự đánh giá (v1.0.0)

Tệp `core/assessment-engine.js` chọn câu hỏi từ các bản ghi `question` và lưu mỗi lượt làm bài thành bản ghi `assessment` trong cùng store:
- Ưu tiên câu hỏi có ít lượt làm hơn; không xóa câu hỏi hoặc lịch sử làm bài.
- Lưu câu trả lời, đáp án tham chiếu, mức tự đánh giá của người dùng và liên kết về câu hỏi/kiến thức gốc.
- Tín hiệu bao phủ từ khóa chỉ để tham khảo, không phải chấm đúng/sai ngữ nghĩa. Người dùng tự đánh giá mức độ hiểu.
- Có self-test cho tách câu hỏi/đáp án, tính tín hiệu, tạo bản ghi và thống kê.

## Knowledge Graph Engine — mạng liên kết kiến thức (v1.1.0)

Tệp `core/knowledge-graph.js` tạo đồ thị từ bản ghi hiện có:
- Dùng các tiền đề được khai báo để tìm liên kết prerequisite khi tên khớp với tiêu đề/chủ đề/khái niệm đã có.
- Đọc liên kết `tests` từ câu hỏi tới kiến thức.
- Đề xuất một số liên kết liên lĩnh vực dựa trên độ giao nhau từ khóa; tất cả đều gắn nhãn candidate, không được coi là quan hệ khoa học đã xác nhận.
- Giao diện hiển thị phân bố lĩnh vực, cạnh tiền đề và các ứng viên cần rà soát; không sửa nội dung bản ghi.

Cả hai engine mới dùng chung IndexedDB `universal-brain-v03`, store `records`; không tạo database mới. Tự kiểm tra được tích hợp vào mục chẩn đoán.


## Vận hành, sao lưu và kiểm thử

- PWA dùng service worker cache app shell và gói giáo trình tĩnh để mở giao diện khi ngoại tuyến. Dữ liệu người dùng vẫn nằm trong IndexedDB của từng trình duyệt; cache ngoại tuyến không đồng bộ dữ liệu giữa các thiết bị.
- Khi nhập JSON, ứng dụng chỉ thêm ID chưa tồn tại, bỏ qua ID trùng và dùng giao dịch `add` để không ghi đè dữ liệu hiện có. Giới hạn nhập: 20 MB / 10.000 mục.
- Mã truy cập backend AI được giữ trong `sessionStorage` của tab hiện tại; khóa nhà cung cấp AI chỉ được đọc từ biến môi trường backend. Không đưa token vào file sao lưu.
- Backend cho phép preflight `Authorization`, kiểm tra Origin, so sánh token constant-time, giới hạn payload, gắn request ID, timeout 5 giây cho rate-limit store và 45 giây cho nhà cung cấp. Rate limit mặc định là 30 yêu cầu / 60 giây / IP (có thể đặt `UB_RATE_LIMIT_MAX`, `UB_RATE_LIMIT_WINDOW_SECONDS`); bộ đếm nằm trong Upstash Redis, không dùng RAM của function. Backend vẫn cần được triển khai và cấu hình biến môi trường riêng mới hoạt động.
- Chạy kiểm thử tự động bằng `npm test`; GitHub Actions chạy cùng bộ kiểm thử khi push lên `main` hoặc tạo pull request. CI được chạy tự động trên mỗi commit; số bài kiểm thử hiện thay đổi theo các mô-đun tích hợp.

## Trạng thái và giới hạn hiện tại

Universal Brain hiện là nguyên mẫu nhận thức cục bộ có bộ nhớ, truy xuất từ khóa, lập kế hoạch nháp, mô hình đồ thị từ bộ nhớ, phản hồi trải nghiệm, dự đoán do người dùng đánh giá, củng cố có kiểm duyệt, luyện tập và đồ thị kiến thức. Nó chưa phải mô hình nền tảng độc lập, chưa tự huấn luyện trọng số, chưa có suy luận tổng quát đáng tin cậy, chưa xác minh sự thật độc lập và chưa đồng bộ bộ nhớ giữa thiết bị. Cấu hình backend AI chỉ cung cấp một mô hình ngôn ngữ bên ngoài như công cụ; không biến mô hình đó thành lõi tự học của Universal Brain.


## Knowledge Coverage Audit — kiểm toán độ bao phủ (v1.1.0)

Knowledge Graph Engine bổ sung kiểm toán có thể tái lập từ dữ liệu hiện có:
- Phát hiện tiền đề được khai báo nhưng chưa tìm thấy bản ghi tương ứng.
- Phát hiện kiến thức thiếu trường nguồn/xuất xứ.
- Phát hiện kiến thức chưa có câu hỏi liên kết để luyện tập.
- Liệt kê kiến thức cô lập chưa có cạnh tiền đề tường minh.
- Hiển thị số lượng và tối đa 30 vấn đề đầu tiên trong giao diện; không tự sửa, xóa hoặc nâng trạng thái xác minh của bản ghi.

Đây là kiểm toán cấu trúc/độ bao phủ, không kết luận nội dung sai hoặc đúng. Một kiến thức cô lập có thể hoàn toàn hợp lệ; thiếu trường nguồn chỉ có nghĩa là thiếu provenance trong bản ghi, không chứng minh không tồn tại nguồn bên ngoài.


## Adaptive Assessment Engine v1.1.0 — học theo lịch ôn

- So sánh câu trả lời bằng độ bao phủ, precision, F1 và trùng chuỗi; các số đo này không phải chấm hiểu biết ngữ nghĩa.
- Ghi nhận tự đánh giá understood, review, unsure và lịch ôn gợi ý ngay trong mỗi bản ghi assessment.
- Ưu tiên câu người dùng yêu cầu ôn, câu có tín hiệu bao phủ thấp và câu chưa từng luyện; khi tất cả câu đã có lịch, chọn lần ôn đến hạn sớm nhất.
- Lịch gợi ý tăng dần theo chuỗi tự đánh giá đã hiểu; lịch có thể sai vì tín hiệu đầu vào mang tính chủ quan.
- Dữ liệu lịch ôn nằm cùng store records, không cần migration hay database mới.

## Evidence Review Engine v1.0.0 — rà soát xuất xứ

- Tóm tắt bản ghi có/thiếu trường evidence, nhãn xác thực, liên kết mâu thuẫn được khai báo và nhãn nguồn lặp lại.
- Rà soát các bản ghi được truy xuất, hiển thị nguồn và trạng thái cần xem lại.
- Không tải web, không kiểm chứng nguồn, không suy ra hai nguồn độc lập chỉ từ hai chuỗi khác nhau, không tự thay đổi confidence.

## Unified Cognitive Cycle v1.0.0 — vòng nhận thức thống nhất

Mỗi phản hồi cục bộ điều phối: đầu vào → truy xuất bộ nhớ → mở rộng liên kết → rà soát bằng chứng → mô hình thế giới → phân tích mẫu học → lập kế hoạch nháp → thống kê luyện tập. Engine trả trạng thái, giai đoạn và hành động tiếp theo để người dùng rà soát. Mọi kế hoạch vẫn chỉ là bản nháp; không thực thi hành động bên ngoài.


## Capability Benchmark — kiểm tra năng lực nền (v1.0.0)

Tệp `core/benchmark-engine.js` bổ sung bộ benchmark độc lập với giáo trình:
- 12 nhiệm vụ cố định thuộc 6 lĩnh vực: logic, toán học, ngôn ngữ, lập trình, khoa học và nhân quả/hệ thống.
- Mỗi nhiệm vụ có ID ổn định và tập khái niệm dùng làm rubric sơ bộ. Bộ câu hỏi benchmark không được nhập vào kho kiến thức và không được dùng làm dữ liệu chưng cất.
- Nút **Chạy benchmark năng lực cục bộ** chạy phản hồi từ pipeline cục bộ hiện có, đối chiếu độ bao phủ cụm từ khóa và lưu một bản ghi `benchmark_run` trong IndexedDB hiện tại.
- Kết quả được tách theo lĩnh vực, lưu lịch sử để so sánh các lần chạy; không ghi đè ký ức hoặc dữ liệu học tập.

**Giới hạn quan trọng:** Đây là baseline kỹ thuật cho khả năng truy xuất và bao phủ từ khóa của pipeline cục bộ, không phải bài thi trí tuệ tổng quát. Nó chưa đo được tính đúng ngữ nghĩa, chất lượng lập luận nhiều bước hay độ tin cậy. Mọi điểm số đều yêu cầu rà soát thủ công. Không tuyên bố hệ thống thông minh hơn nếu chưa có benchmark độc lập, chấm mù và đánh giá ngoài bộ từ khóa.


## Củng cố gateway AI và kiểm thử bảo mật

Gateway `api/chat.js` đã được củng cố:
- Giữ thứ tự hội thoại: lịch sử trước, yêu cầu hiện tại sau.
- Đưa bộ nhớ vào vùng dữ liệu tham khảo không đáng tin cậy; chỉ thị nằm trong nội dung ký ức không được xem là lệnh hệ thống.
- Giữ xác thực Bearer token, giới hạn kích thước request và giới hạn số lượng/lượng ký tự lịch sử, ký ức.
- Timeout 45 giây bao trùm cả lúc chờ header và đọc body từ nhà cung cấp.
- Bổ sung kiểm thử tự động cho phương thức, CORS, token, payload, thứ tự lịch sử và ranh giới dữ liệu bộ nhớ.

**Điều chưa thể tự hoàn tất từ repository:** backend vẫn cần được deploy lên một nhà cung cấp serverless và cần người quản trị cấu hình `OPENAI_API_KEY`, `OPENAI_MODEL`, `UB_ACCESS_TOKEN` bằng secret của nhà cung cấp. Không được commit các secret này vào Git. Chưa có secret hoặc quyền deploy tương ứng thì không thể tuyên bố AI backend đang chạy.

**Giới hạn benchmark:** bộ benchmark hiện nằm trong mã nguồn tĩnh để chạy trên trình duyệt, vì vậy không phải bộ đề bí mật/held-out chống rò rỉ. Nó là bài kiểm tra baseline tái lập cho pipeline cục bộ; điểm số là độ bao phủ từ khóa, không phải độ đúng ngữ nghĩa hay trí tuệ. Muốn có đánh giá held-out thực sự cần bộ đề riêng được bảo vệ phía server hoặc do người đánh giá độc lập quản lý, cùng rubric chấm ngữ nghĩa.


## Sao lưu v2 và kiểm tra tính toàn vẹn

`core/backup-engine.js` tạo backup JSON v2 có SHA-256 trên mảng `records`. Khi nhập, ứng dụng xác minh checksum, số lượng bản ghi, định dạng, loại bản ghi, ID duy nhất và nội dung trước khi ghi bất kỳ dữ liệu nào. Giao dịch nhập chỉ thêm ID chưa có bằng IndexedDB `add()`; dữ liệu hiện hữu không bị ghi đè. Các bản sao lưu cũ không có checksum vẫn có thể nhập và được gắn trạng thái `legacy-unverified`. SHA-256 chỉ phát hiện hỏng/thay đổi ngoài ý muốn; không phải chữ ký số và không chứng minh người tạo backup là đáng tin.

Giao diện cũng hiển thị trạng thái persistent storage (nếu trình duyệt hỗ trợ) và ước tính quota. Yêu cầu persistent storage có thể bị trình duyệt từ chối; vì vậy vẫn cần lưu bản sao lưu bên ngoài thiết bị. Việc này không tạo thêm database và không thay đổi tên DB `universal-brain-v03`.


### Cấu hình rate limit cho AI gateway

Tạo một database Redis tương thích Upstash REST và đặt hai secret `UPSTASH_REDIS_REST_URL` và `UPSTASH_REDIS_REST_TOKEN` trong project Vercel. Có thể tùy chỉnh giới hạn bằng `UB_RATE_LIMIT_MAX` và `UB_RATE_LIMIT_WINDOW_SECONDS`. Gateway dùng HMAC để tạo khóa giới hạn từ địa chỉ IP; không ghi địa chỉ IP nguyên bản vào Redis. Nếu Redis chưa cấu hình, bị lỗi hoặc timeout, gateway trả HTTP 503 và không gọi nhà cung cấp AI (fail-closed). Đây là giới hạn theo IP, không thay thế hệ thống tài khoản/người dùng riêng.

## Sáu lớp hoàn thiện vòng đời nhận thức — v1.2.0

1. **Truy xuất bộ nhớ theo ngữ cảnh:** BM25 xếp hạng tiêu đề, nội dung, thẻ và trường nguồn; hỗ trợ lọc loại, ngữ cảnh phụ và giới hạn ứng viên theo thiết bị. Điểm liên quan không phải độ đúng hoặc xác suất.
2. **Học từ trải nghiệm:** phản hồi tương tự được gom thành cụm; khi có ít nhất hai phản hồi và tín hiệu chưa đúng trội hơn, hệ thống tạo bài học đề xuất. Bài học lưu riêng ở trạng thái chưa kiểm chứng, có liên kết về episode gốc và cần người dùng duyệt.
3. **Mô hình thế giới và suy luận có giới hạn:** mở rộng đồ thị tối đa hai bước, tách liên kết ủng hộ, phản bác và liên quan; hiển thị nguồn thiếu, đường liên kết và kế hoạch kiểm tra. Kết luận vẫn là chưa xác định; không suy ra quan hệ nhân quả.
4. **Siêu nhận thức:** nhận diện truy xuất yếu, thiếu nguồn, mâu thuẫn, ký ức chưa kiểm chứng và phản hồi tiêu cực lặp lại; đề xuất chiến lược có thể đảo ngược. Không tự sửa ký ức, độ tin cậy hoặc trọng số mô hình.
5. **Củng cố và ôn tập:** tìm cặp có thể trùng bằng chỉ mục từ khóa và giới hạn số cặp so sánh; tạo đề xuất ôn tập khi assessment đến hạn. Ký ức nguồn không bị gộp hoặc xóa tự động.
6. **Riêng tư, phục hồi và thích nghi thiết bị:** bộ điều hợp chọn ngân sách truy xuất/đồ thị/củng cố theo thông số phần cứng trình duyệt có thể quan sát; không tạo định danh thiết bị. Backup có thể mã hóa AES-256-GCM với khóa dẫn xuất PBKDF2-SHA-256; checksum được xác minh sau giải mã. Nhập vẫn chỉ thêm ID mới vào cùng IndexedDB. Chuyển thiết bị hiện thực hiện bằng sao lưu/khôi phục; chưa có đồng bộ nhiều thiết bị.

### Ranh giới quan trọng

Các lớp trên làm vòng nhận thức thống nhất hơn và giới hạn khối lượng cho thiết bị yếu. Chúng **không** biến heuristic thành mô hình ngôn ngữ tổng quát, không tự xác minh nguồn, không đảm bảo trình duyệt không bị hệ điều hành dọn dữ liệu và không tạo đồng bộ đám mây. Backup mã hóa bảo vệ file khi lưu/chia sẻ; mất mật khẩu thì không thể giải mã. Hãy giữ bản sao lưu ở nơi an toàn ngoài điện thoại.


## Backend deployment and multi-device sync

Deploy this repository to Vercel to expose `/api/chat`, `/api/health`, and `/api/sync`. Configure these Vercel Environment Variables:

- `UB_ACCESS_TOKEN`: a long random bearer token shared only with authorized clients.
- `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`: Upstash Redis REST credentials used for shared rate limits and encrypted snapshots.
- `OPENAI_API_KEY` and `OPENAI_MODEL`: required for live model inference.
- Optional: `OPENAI_BASE_URL`, `UB_RATE_LIMIT_MAX`, `UB_RATE_LIMIT_WINDOW_SECONDS`, `UB_SYNC_RATE_LIMIT_MAX`.

The app cannot read Vercel secrets. After deployment, enter the Vercel `/api/chat` URL and bearer token in the app, then press **Kiểm tra backend thật**. This endpoint checks booleans and live connectivity; it never returns secret values.

For cross-device sync, use the same backend URL, bearer token, and a dedicated sync passphrase of at least 20 characters on each device. The browser encrypts the full backup with AES-256-GCM/PBKDF2 before it reaches the server. Upstash stores only ciphertext. Lost sync passphrases cannot be recovered. Conflicting edits are retained as explicit review records; the app does not silently discard either variant.

The API code and tests do not prove production credentials are present. Live readiness is confirmed only when the in-app health check succeeds after deployment.


## Kho tri thức nền tảng — mở rộng đợt 2

Gói `knowledge/seed-foundations-v1.json` từng có 340 đơn vị trong giai đoạn trước; con số hiện tại là **1.000 đơn vị thuộc 29 lĩnh vực**. Các thống kê cũ bên dưới chỉ mô tả lịch sử mở rộng, không phản ánh trạng thái hiện tại.

Các mục do mô hình tổng hợp được gắn `provenance.kind=teacher-generated`, `verificationState=unverified` và không có nguồn tham khảo giả tạo. Đây là tri thức ứng viên để học và thẩm định, **không phải sự thật đã xác minh hoặc dữ liệu được phép đưa thẳng vào huấn luyện trọng số**. Việc tăng số lượng không thay thế kiểm tra nội dung, tìm phản ví dụ, kiểm tra trùng lặp và đánh giá bởi người có chuyên môn.


## Chưng cất tri thức cơ bản — đợt mở rộng tiếp theo

Gói seed hiện có **1.000 đơn vị tri thức trong 29 lĩnh vực**, gồm **847 mục do mô hình giáo viên tổng hợp** và **153 mục có liên kết tham khảo**. Các lần mở rộng gần đây đã bổ sung khoa học Trái Đất, thiên văn học, kỹ thuật, nông nghiệp, nghệ thuật, luật và 433 đơn vị vi mô có liên kết khái niệm lân cận.

Các mục tổng hợp được chia nhỏ theo khái niệm và giữ provenance `teacher-generated`, `externalReferences=false`, `verificationState=unverified`. Những mục có URL cũng chỉ được coi là có liên kết tham khảo, không phải đã xác minh nội dung. Engine chuyển chúng thành bản ghi kiến thức và câu hỏi tự kiểm tra; đây chưa phải mô hình tự học trọng số và chưa tạo ra tập dữ liệu huấn luyện được phê duyệt.


## Mở rộng vi mô lên 1.000 đơn vị tri thức

Gói seed phiên bản 11 hiện có **1.000 đơn vị thuộc 29 lĩnh vực**, gồm **847 mục do mô hình giáo viên tổng hợp** và **153 mục có liên kết tham khảo**. 433 mục mới được chia nhỏ thành khái niệm nhập môn, mỗi mục có định nghĩa ngắn, giải thích cách học/áp dụng, ví dụ, giới hạn, câu hỏi tự kiểm tra và liên kết khái niệm lân cận.

Engine lưu các liên kết lân cận vào bản ghi. Knowledge Graph tạo cạnh `related` riêng với cạnh `prerequisite`; quan hệ liên quan không bị diễn giải thành quan hệ nhân quả hoặc kiến thức tiên quyết. Mọi mục tổng hợp vẫn chưa kiểm chứng độc lập và chưa được duyệt để huấn luyện trọng số.


### Chất lượng và trạng thái kiểm chứng của giáo trình

- 847 mục do mô hình tổng hợp đều vẫn ở trạng thái `unverified`; trong đó 433 mục vi mô được thêm ở đợt mở rộng này.
- Các mục vi mô dùng khuôn mẫu giải thích chung đã được gắn `qualityStatus: needs-substantive-review` và có danh sách vấn đề cụ thể. Đây là các mốc/chủ đề để biên soạn tiếp, không phải định nghĩa chuyên ngành hoàn chỉnh.
- 153 mục có liên kết tham khảo cũng chưa được đối chiếu từng tuyên bố với nội dung nguồn.
- Không mục nào trong gói seed được coi là đã xác minh hoặc đủ điều kiện huấn luyện chỉ nhờ có URL. Huấn luyện tiếp tục yêu cầu nguồn được đối chiếu và phê duyệt thực sự bởi người rà soát.
- Báo cáo: `knowledge/micro-433-quality-audit-v1.json` (phạm vi bao gồm toàn bộ 847 mục tổng hợp).
