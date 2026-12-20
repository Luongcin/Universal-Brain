# Universal Brain — Prototype 0.2

## Có gì mới
- Lưu ký ức, câu hỏi và bài học bằng IndexedDB.
- Tìm kiếm ký ức.
- Gợi ý liên kết ký ức dựa trên từ khóa chung.
- Truy xuất ký ức có từ khóa trùng với một vấn đề mới.
- Ghi trạng thái kiểm chứng.
- Xuất và nhập JSON để sao lưu/chuyển dữ liệu.

## Giới hạn quan trọng
Đây **chưa phải một AI tự suy luận hoàn chỉnh**. Bản 0.2 chưa kết nối mô hình ngôn ngữ, chưa tự nghiên cứu Internet, chưa xác minh sự thật độc lập và chưa tự huấn luyện trọng số. Liên kết và truy xuất hiện dùng so khớp từ khóa đơn giản; kết quả chỉ là gợi ý.

## Cập nhật từ 0.1
1. Sao lưu dữ liệu bằng nút **Xuất dữ liệu bộ não (JSON)** ở bản 0.1.
2. Thay các tệp `index.html`, `styles.css`, `app.js`, `manifest.webmanifest` trong repository bằng các tệp cùng tên trong gói 0.2.
3. Mở GitHub Pages và tải lại trang. Nếu trang cũ còn cache, đóng tab, mở lại hoặc tải lại trang.
4. Trong bản 0.2, nhấn **Nhập dữ liệu JSON** và chọn tệp sao lưu từ 0.1. Kiểm tra số lượng dữ liệu.
5. Sau khi xác nhận nhập thành công, xuất JSON mới để tạo bản sao lưu 0.2.

`sw.js` không còn cần thiết trong bản này; nếu tệp cũ vẫn nằm trong repository, có thể xóa sau. Không xóa repository hoặc tệp sao lưu JSON.
