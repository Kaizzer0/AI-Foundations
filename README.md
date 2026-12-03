# AI Foundations

Demo cục bộ cho học phần CT223H tại Trường Đại học Cần Thơ. Website kết hợp phân loại Food-101, tìm đường trên bản đồ Stanford và suy luận bằng thư viện Logic Stanford CS221 Spring 2025.

## Chạy demo

Mở PowerShell trong thư mục dự án rồi chạy

```powershell
.\setup.ps1
.\start.ps1
```

Mở [website](http://127.0.0.1:5173). [Backend và tài liệu API](http://127.0.0.1:8000/docs) dùng cổng 8000 nếu còn trống. Script in địa chỉ thực tế khi tự chọn cổng dự phòng. Chạy `.\stop.ps1` để dừng hai tiến trình demo.

Môi trường hiện tại dùng Python Windows 3.12.10, Node.js 24, PyTorch 2.8.0 và TorchVision 0.23.0. Máy có GPU phù hợp có thể dùng `.\setup.ps1 -Cuda` khi cài mới. Website phân loại bằng CPU và đọc checkpoint ngay khi khởi động.

Bản GitHub công khai chứa mã có thể chia sẻ. Bản chạy đầy đủ dùng các tài nguyên cục bộ đã chuẩn bị tại `projects/route-planning/`, `projects/logic/`, `backend/logic_service.py`, `assets/`, `reports/`, `datasets/` và `models/`. Khi chuyển máy, khôi phục bản sao có quyền sử dụng vào đúng đường dẫn theo [nguồn dữ liệu](docs/DATA_SOURCES.md). Dùng bố cục thư mục này để website chạy độc lập với thư mục cha.

## Food-101

Checkpoint đang dùng là `models/food101/best.pt`. Đặt biến môi trường `FOOD_CHECKPOINT` nếu cần chọn checkpoint tương thích được lưu ở đường dẫn khác. Biến này nhận đường dẫn tuyệt đối hoặc tương đối từ gốc dự án. Định dạng checkpoint được ghi trong `projects/food-classification/model.py`.

Dùng các lệnh sau để tái lập khi cần. Thay `--data` bằng thư mục Food-101 đã giải nén nếu tái sử dụng dữ liệu chỉ đọc. Script mặc định dùng manifest hiện có và tái sử dụng đặc trưng phù hợp.

```powershell
.\.venv\Scripts\python.exe projects/food-classification/prepare.py
.\.venv\Scripts\python.exe projects/food-classification/train.py --stop-after 1
.\.venv\Scripts\python.exe projects/food-classification/train.py --resume --final-test
```

Dataset chính thức là `datasets/food-101.tar.gz` từ ETH Zürich. `prepare.py` xác minh MD5, kiểm tra mỗi ảnh và ghi manifest. Huấn luyện lại chỉ cần khi đổi dữ liệu, cấu hình hoặc checkpoint. Chạy `--evaluate-only --final-test` để đánh giá checkpoint với manifest khớp.

## Tài liệu

- [Kiến trúc và luồng xử lý](docs/ARCHITECTURE.md)
- [Kịch bản demo](docs/DEMO_GUIDE.md)
- [Kết quả kiểm thử](docs/TEST_REPORT.md)
- [Đối chiếu báo cáo](docs/REPORT_ALIGNMENT.md)
- [Nguồn dữ liệu](docs/DATA_SOURCES.md)
- [Giới hạn](docs/KNOWN_LIMITATIONS.md)
- [Bàn giao](logs/HANDOFF.md)
