# Bàn giao

Demo đang chạy tại http://127.0.0.1:5173. Backend http://127.0.0.1:8000. `logs/backend/servers.json` giữ trạng thái tiến trình. Chạy `.\start.ps1` để khởi động hoặc xác nhận hai dịch vụ còn hoạt động.

- Food-101 đã kiểm tra 101.000 ảnh, manifest 60.594/15.150/25.250. Lượt huấn luyện đủ 30 epoch, resume từ epoch 2, chọn checkpoint epoch 5 theo Validation. Dùng `models/food101/best.pt`. Test Top-1 73,75%, Top-5 92,77%, Macro-F1 73,72%.
- Stanford grader Route đạt 15,5/15,5, Logic đạt 30/30 và 6/6 điểm cộng. Bộ chấm giữ nguyên. Các lượt failed trước khi sửa vẫn được giữ trong log.
- API 24/24. Playwright 4/4. Vite production build thành công. [Lịch sử kiểm thử](../docs/TEST_REPORT.md) và [ảnh chụp](screenshots/20261203-150722/) ghi bằng chứng.
- Git root AI-Foundations. `main` theo dõi `origin/main` ở Kaizzer0/AI-Foundations. Bản công khai chứa tệp đã rà soát. Thư viện và lời giải Stanford, bản sao báo cáo, dataset, checkpoint và log thô nằm trong bản cục bộ.

Nếu tiếp tục, ưu tiên đọc [giới hạn](../docs/KNOWN_LIMITATIONS.md). Việc tái lập nguyên checkpoint epoch 26 cần ZIP/config/checkpoint của nhóm. Không cần chạy huấn luyện lại để dùng checkpoint hiện tại.

- UI-01–02 · Gỡ thông tin nội bộ và cập nhật khung trình diễn. Build và Playwright 4/4 ở mỗi mốc. Commit gỡ dữ liệu nội bộ b9bfa93.

- UI-03 · Phân loại món ăn và sơ đồ sáu bước. Build và Playwright 5/5, gồm mô hình chưa sẵn sàng và ảnh không hợp lệ.

- UI-04 · Thiết lập hành trình, bản đồ và hủy kết quả cũ. Build và Playwright 6/6. Kiểm tra tuyến 0 m và phản hồi trả về trễ sau khi đổi điểm đến.

- UI-05 · Đồng bộ bảng chân trị và diễn giải kết luận suy luận. Build, Playwright 6/6 và pytest API 24/24.

- UI-06 · Kiểm thử hồi quy, responsive và tinh chỉnh trình chiếu. Build và Playwright 14/14. Kiểm tra riêng Chrome với hai tiến trình mới trên 5174 và 8012, không lỗi console hoặc HTTP.

- UI-07 · Khởi động lại khi dịch vụ demo vẫn đang chạy. start.ps1 PASS hai lần với PID backend ghi cũ, giữ PID hiện hành. Build và Playwright chọn lọc 1/1.

- UI-08 · Bàn giao báo cáo UI/UX. Xác minh 23 liên kết minh chứng. Báo cáo ghi kết quả theo từng commit và giới hạn của các lượt thử.
