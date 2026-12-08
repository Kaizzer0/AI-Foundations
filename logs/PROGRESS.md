# Tiến độ

- 2026-12-03 ICT · ENV-01, GIT-01. Xác minh đường dẫn bằng Get-Location, khảo sát bằng rg, đọc OOXML báo cáo, tạo Git main trong AI-Foundations và đối chiếu SHA-256 bản sao báo cáo. Hai mã băm đều là C87382465FFD34E7D168925EF20EBDF855FF18010CB84C1FC307C6AA5C0BFB77. Tiếp theo kiểm tra phụ thuộc và tái sử dụng Route.

- 2026-12-03 ICT · ENV-02, ROUTE-01, LOGIC-01. Tải hai gói Spring 2025, đối chiếu sáu tệp Route. Python Windows 3.12.10, npm và pip đã được khởi tạo cục bộ. Bộ chấm Logic lượt 1 ghi nhận 22/30 và 6/6 điểm cộng. Tiếp theo kiểm thử lại sau khi đồng bộ thứ tự đối số Stanford ở submission.py.

- 2026-12-03 ICT · ROUTE-01, LOGIC-01, WEB-01. Route 15.5/15.5, Logic 30/30 và 6/6 điểm cộng. Adapter backend đã được tạo. Nguồn và phạm vi phân phối ghi trong docs/DATA_SOURCES.md.
- 2026-12-03 ICT · GIT-01. Git root đã đối chiếu, origin được thêm. Nhánh demo/implementation tránh cập nhật main. Metadata GitHub xác nhận remote Public, chờ xác nhận phạm vi xuất bản.

- 2026-12-03 ICT · GIT-01. Đã đẩy checkpoint 85cffd2 sau khi người dùng duyệt Public, đổi tên cùng ref thành main và đồng bộ origin/main. Không có merge.
- 2026-12-03 ICT · FOOD-02, FOOD-03. Dataset 101.000 ảnh, split hợp lệ và khớp kích thước báo cáo. EfficientNet-B0 huấn luyện đủ 30 epoch, resume từ 2, epoch 5 cho val loss thấp nhất. Test Top-1 73,75%, Top-5 92,77%, Macro-F1 73,72%, loss 0,9614. Tệp mô hình models/food101/best.pt.
- 2026-12-03 ICT · WEB-01, DOC-01. Đã chạy 24 ca pytest, TypeScript/Vite build, khởi động lại dự án, lưu so sánh ba truy vấn Stanford và 12 ảnh dự đoán. Kịch bản và đối chiếu ở docs/. Đang hoàn tất Playwright.

- 2026-12-03 15:04 ICT · WEB-02, DOC-01. Playwright 4/4 sau khi chạy bản build tĩnh, sửa locator tiếng Việt và kiểm tra toàn bộ ba module. Chrome không có request ra ngoài trong kịch bản offline. Lưu ảnh 1366x768, 1920x1080, 390x844 và ảnh ba module trong logs/screenshots/20261203-150310/. Upstream origin/main đã xác minh.

- 2026-12-03 15:07 ICT · WEB-02, GIT-01. Đã push và xác minh commit 4b4ff94 trên main. Thêm phần hiển thị điểm grader và kết quả Test Food-101 từ log thực tế, bảng năm lớp recall thấp nhất và diễn giải bitmask. Build và Chrome 4/4 sau cập nhật. Ảnh phiên 20261203-150722.

- 2026-12-08 11:22 ICT · UI-01–02. Gỡ thông tin nội bộ và cập nhật khung trình diễn. Build và Playwright 4/4 ở mỗi mốc. Commit gỡ dữ liệu nội bộ b9bfa93.

- 2026-12-08 11:24 ICT · UI-03. Phân loại món ăn và sơ đồ sáu bước. Build và Playwright 5/5, gồm mô hình chưa sẵn sàng và ảnh không hợp lệ.

- 2026-12-08 11:30 ICT · UI-04. Thiết lập hành trình, bản đồ và hủy kết quả cũ. Build và Playwright 6/6. Kiểm tra tuyến 0 m và phản hồi trả về trễ sau khi đổi điểm đến.

- 2026-12-08 11:32 ICT · UI-05. Đồng bộ bảng chân trị và diễn giải kết luận suy luận. Build, Playwright 6/6 và pytest API 24/24.

- 2026-12-08 11:41 ICT · UI-06. Kiểm thử hồi quy, responsive và tinh chỉnh trình chiếu. Build và Playwright 14/14. Kiểm tra riêng Chrome với hai tiến trình mới trên 5174 và 8012, không lỗi console hoặc HTTP.

- 2026-12-08 11:45 ICT · UI-07. Khởi động lại khi dịch vụ demo vẫn đang chạy. start.ps1 PASS hai lần với PID backend ghi cũ, giữ PID hiện hành. Build và Playwright chọn lọc 1/1.

- 2026-12-08 11:47 ICT · UI-08. Bàn giao báo cáo UI/UX. Xác minh 23 liên kết minh chứng. Báo cáo ghi kết quả theo từng commit và giới hạn của các lượt thử.
