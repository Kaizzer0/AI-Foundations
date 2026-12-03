# Giới hạn đã xác minh

- Checkpoint Food-101 của nhóm ở epoch 26 và tệp ZIP mã nguồn mà notebook gọi trên Google Drive chưa được cung cấp. Checkpoint cục bộ là lượt tái huấn luyện dùng AdamW, lịch cosine, batch 512 và tiền xử lý TorchVision ImageNet V1. Giống kích thước ba tập và cách xử lý trùng lặp. Thứ tự tách ảnh, cấu hình gốc và mức độ trùng các ID Validation chưa thể xác minh.
- Ảnh minh họa là vùng ảnh cắt từ tài liệu Word. ID ảnh nguồn Food-101 trong Hình 1.1 và Hình 1.4 chưa xác định. Điểm dự đoán có thể đổi vì trọng số và ảnh đã qua cắt, nén.
- Tập kiểm thử có 101 lớp. Suy luận trên ảnh ngoài phạm vi vẫn trả xếp hạng 101 lớp. Ảnh tải lên chỉ hiện nhãn gốc khi hash khớp manifest.
- PBF trong bài tập mô tả một lát cắt của Stanford. Các thẻ và cạnh có thể khác thực địa. Tốc độ A* phụ thuộc truy vấn và chi phí xây dựng heuristic.
- Logic gia đình áp dụng các hệ quả có thể biểu diễn với dữ kiện có tên. Lược bỏ chiều tồn tại chưa gán tên trong định nghĩa Granddaughter khỏi phiên truy vấn gia đình. Bốn công thức đầy đủ vẫn hiển thị và grader kiểm tra công thức theo thứ tự đối số Stanford. Semantic Parsing dùng từ vựng giới hạn của starter.
- Điểm bộ chấm là kết quả cục bộ. Các phần hidden Route chạy về đích và có giới hạn thời gian, grader cục bộ không chấm đúng sai của chúng.
- Kho GitHub công khai yêu cầu khôi phục các tài nguyên Stanford, báo cáo, dataset và checkpoint được lưu riêng trong bản trình diễn cục bộ. Tài liệu nguồn ghi chính xác vị trí sử dụng.
