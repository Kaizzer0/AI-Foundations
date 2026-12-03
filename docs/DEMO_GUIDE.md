# Kịch bản trình diễn 12 phút

Mở website localhost từ `.\start.ps1`. Trước khi chiếu, xác nhận thanh bên hiển thị 3/3 module và chọn Toàn màn hình. Dùng Đặt lại demo giữa các bài nếu cần trở về dữ liệu mẫu.

| Phút | Màn hình | Thao tác | Quan sát và giải thích |
|---|---|---|---|
| 0–1 | Tổng quan | Giới thiệu ba phần | Dữ liệu ảnh, đồ thị tìm kiếm và cơ sở tri thức là ba cách biểu diễn khác nhau |
| 1–3 | Phân loại ảnh | Chọn Pho, nhấn Phân loại ảnh rồi thử tải một ảnh khác | Top-5, nhãn thật khi xác định được, điểm softmax và thời gian xử lý |
| 3–4 | Đánh giá Food-101 | Chọn một ảnh Hình 1.4 và cuộn đến bảng đánh giá | Tách số liệu tái huấn luyện khỏi Bảng 1.4. Điểm softmax không bảo đảm nhãn đúng. Dùng báo cáo từng lớp để phân tích nhầm lẫn |
| 4–5 | Grid City | Đổi tọa độ đích rồi dùng Chạy UCS và Từng bước | Hướng mở rộng phụ thuộc chi phí tích lũy, có thể ra ngoài hình chữ nhật nối hai điểm |
| 5–7 | Shortest Paths và Unordered Waypoints | Lần lượt chọn hai tuyến Gates và tuyến có AOERC, Bookstore | Điểm đích dựa trên thẻ. Quan sát chỉ số waypoint và bitmask. Phóng to, nhấp một điểm để xem tọa độ |
| 7–8 | A* Search | Chọn heuristic rồi So sánh UCS và A* | Đối chiếu chi phí và số cạnh. Số trạng thái giảm có thể đi kèm chi phí khởi tạo heuristic |
| 8–9 | Logic mệnh đề và vị từ | Bật Day và Night, sau đó chạy dữ kiện gia đình | Bảng chân trị làm rõ OR/XOR. Phân biệt vị trí đối số trong Parent và Child |
| 9–10 | Liar Puzzle và Chẵn và lẻ | Xem một trường hợp, chạy toàn bộ rồi mở bảng miền hữu hạn | Mô hình phải thỏa tất cả ràng buộc. Miền hữu hạn chỉ hỗ trợ kiểm chứng trên kích thước đã xét |
| 10–11 | Semantic Parsing | Chạy ví dụ báo cáo, xóa KB và hỏi lại | So sánh kết quả khi có các tiền đề phù hợp với lúc KB trống. Xem văn phạm và công thức |
| 11–12 | Kiểm thử và giới hạn | Mở báo cáo kiểm thử | Trình bày kết quả grader cục bộ, cấu hình mới của Food-101 và phạm vi suy luận |

Ảnh nguồn báo cáo có thể được mở ngay trên website. Các tệp bằng chứng và log trên đĩa xem trong [Báo cáo kiểm thử](TEST_REPORT.md).
