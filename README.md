# Universal Brain 0.3 — Cognitive Learning Engine

## Cập nhật trên GitHub Pages bằng iPhone
1. Giữ nguyên repository và dữ liệu JSON đã xuất. Không xóa repository.
2. Giải nén ZIP trên iPhone bằng ứng dụng Tệp.
3. Mở repository GitHub, vào thư mục gốc `Universal-Brain`.
4. Thay thế 5 tệp trong thư mục `universal-brain-v0.3`: `index.html`, `styles.css`, `app.js`, `manifest.webmanifest` và `README.md`.
5. Commit changes lên nhánh `main`.
6. Mở lại website GitHub Pages.

## Quan trọng về dữ liệu
- 0.3 dùng IndexedDB riêng `universal-brain-v03`; dữ liệu 0.2 không tự chuyển sang.
- Trước khi nâng cấp, xuất JSON từ 0.2.
- Sau khi mở 0.3, dùng **Nhập JSON** để nhập bản sao lưu 0.2. Có thể nhập file JSON 0.1/0.2; bản ghi có `id` và `type` được giữ lại.
- Không xóa dữ liệu trình duyệt hoặc file sao lưu.

## Năng lực hiện có
- Lưu trải nghiệm thành bản ghi kiến thức có trạng thái giả thuyết/kiểm tra một phần/đã kiểm chứng trong phạm vi ghi rõ.
- Truy xuất ký ức/kiến thức liên quan bằng giao nhau từ khóa.
- Gợi ý kiến thức để người dùng xem xét trong tình huống mới.
- Nhập/xuất JSON.

## Giới hạn
Đây chưa phải mô hình AI có khả năng tự suy luận tổng quát. Phân tích hiện tại dựa trên từ khóa, không tự xác minh nguồn ngoài, không tự huấn luyện trọng số, không tự phát hiện quan hệ nhân quả và không tự thực hiện hành động. Nhãn “đã kiểm chứng” do người dùng chọn và phải ghi rõ phạm vi/bằng chứng. Dữ liệu lưu cục bộ trong trình duyệt trên thiết bị hiện tại, không tự đồng bộ giữa các thiết bị.
