# Quyết định

- 2026-12-03 ICT. Dùng AI-Foundations theo đường dẫn và tên được chỉ định cụ thể. Hai lần nhắc AI-Foundations-Demo được hiểu là cùng dự án. Hai tệp yêu cầu được cung cấp kết thúc ở mục 17.9, nên quy tắc Git lấy theo mục 0, mục 14 và các chỉ dẫn mới.
- Tái sử dụng các tệp Route cần thiết. Hai tệp TXT dùng ViT-B/16. Notebook dùng EfficientNet-B0 nhưng gọi ZIP và checkpoint chưa có trong tài nguyên bàn giao.
- Chạy lại Food-101 theo cấu hình xác định mới gồm AdamW, batch 512, learning rate 0,003, weight decay 0,01 và cosine trong 30 epoch. Giữ EfficientNet-B0 cố định, đặc trưng float32 và 101 lớp.
- Bộ chấm Logic sử dụng quy ước quan hệ ngược báo cáo. Giữ mã grader nguyên bản và chuyển đối số ở adapter gia đình. Dùng các định nghĩa được ground trên hằng có tên để truy vấn ngắn chạy ổn định.
- Website Vite phục vụ bản build, sử dụng dữ liệu đồ thị PBF ngoại tuyến. Tài nguyên phân phối được đẩy lên GitHub Public theo xác nhận của người dùng. Nhánh đã đổi tên thành main bằng thao tác rename, không merge.
