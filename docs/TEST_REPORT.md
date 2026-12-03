# Báo cáo kiểm thử

Thực hiện ngày 03/12/2026 trên Windows với Python 3.12.10, Node 24.15.0, PyTorch 2.8.0+cu126, TorchVision 0.23.0+cu126 và RTX 3050 Laptop. Backend và frontend được chạy tại loopback. Kiểm thử tách số liệu tham chiếu của báo cáo với kết quả vừa chạy.

| Nhóm | Kết quả thực tế | Minh chứng cục bộ |
|---|---|---|
| Chuẩn bị Food-101 | PASS. Giải mã 101.000 ảnh, 8 nhóm trùng SHA-256, 2 nhóm xung đột nhãn, loại 6 ảnh khỏi train. Không có ảnh lỗi hay hash giao các tập | `logs/food-classification/dataset-audit.json` |
| EfficientNet-B0 | PASS. 30 epoch, 119 batch mỗi epoch. Resume từ epoch 2. Validation chọn epoch 5. Checkpoint và pipeline API cho cùng năm nhãn và xác suất | `logs/food-classification/*train*.log`, `models/food101/metrics.json`, `tests/local/test_api.py` |
| Route grader | 15,5/15,5. 21 phần basic đạt, 13 phần hidden chạy không lỗi trong giới hạn của grader | `logs/route-planning/20261203-143147-398-grader-all.log` |
| Logic grader | 30/30 và 6/6 điểm cộng. Có kết quả từng phần, gồm ba luật Semantic Parsing | `logs/logic/20261203-142932-365-grader-all.log` |
| API pytest | 24/24 PASS. Có kiểm tra tệp ảnh hỏng, quá kích thước, thiếu checkpoint, 8 lưới, tuyến mẫu, A*, waypoint, bảng chân trị, suy luận và mâu thuẫn | `logs/tests/20261203-145420-322-pytest.log` |
| Build frontend | TypeScript và Vite PASS, tài nguyên JS/CSS, font KaTeX phục vụ cục bộ | `logs/frontend/20261203-150655-214-build.log` |
| Website Chrome | 4/4 PASS. Điều hướng, responsive, không có request ra ngoài, tải và kéo thả ảnh, tìm tuyến, mô phỏng, truy vấn và reset | `logs/tests/20261203-150722-756-playwright.log`, `logs/screenshots/20261203-150722/` |

## Food-101 đo lại

| Chỉ số | Validation, 15.150 ảnh | Test, 25.250 ảnh |
|---|---:|---:|
| Top-1 | 68,67% | 73,75% |
| Top-5 | 89,35% | 92,77% |
| Macro-F1 | 68,59% | 73,72% |
| Macro-precision | 69,23% | 74,36% |
| Macro-recall | 68,67% | 73,75% |
| Loss | 1,2006 | 0,9614 |

Checkpoint `models/food101/best.pt` có SHA-256 `9F057328E794C55EDEDCD3B4C4DEA0EB25D6C6748F6F420DDB66C708F6B26029`. Manifest có SHA-256 `76408AA278FBF5B3185388EB02B2D3ABB741A616AADCF11F78B640E1E43CE60C`. Kết quả của 12 ảnh trích từ báo cáo lưu ở `logs/food-classification/sample-predictions.json`.

## Route Planning đo lại

Một lượt đo cục bộ. Thời gian gồm khởi tạo heuristic. Chi phí tính bằng cạnh gốc. Các thuật toán đều trả tuyến hợp lệ.

| Tuyến | Chi phí | Cạnh | UCS trạng thái / ms | A* đường chim bay trạng thái / ms | A* bỏ waypoint trạng thái / ms |
|---|---:|---:|---:|---:|---:|
| Gates đến Green Library | 823,78 m | 47 | 2.793 / 13,90 | 432 / 5,55 | 48 / 42,81 |
| Gates đến amenity=food | 659,15 m | 37 | 1.810 / 8,41 | 405 / 7,85 | 38 / 42,86 |
| Gates qua AOERC và Bookstore đến Rains | 2.826,65 m | 184 | 28.356 / 175,76 | 12.319 / 178,86 | 8.653 / 108,40 |

Bản sao `path.json` ban đầu chứa tuyến amenity=food và khớp từng vị trí với tuyến vừa tính. Kết quả mô phỏng waypoint được so với chỉ số và khoảng cách của Hình 2.2. Xem `logs/route-planning/demo-comparison.json`.

## Lỗi đã sửa

- Quy ước đối số của các fixture Stanford Logic 2a–2d khác báo cáo. Mã submission theo grader, adapter website giữ quy ước báo cáo.
- Resolution gia đình với công thức lượng từ tổng quát có thể vượt hạn 12 giây. Query gia đình dùng các luật biểu diễn trên hằng có tên, giữ CNF và Resolution của Stanford.
- Vite dev gặp cache do hai ngữ cảnh quyền Windows khác nhau. Script trình diễn phục vụ bản build cục bộ với proxy API. Playwright chạy qua chế độ này.
- Grader Route chạy trước khi osmium được cài xong báo thiếu module. Lượt chạy sau cài đạt toàn bộ điểm basic.
- Pytest có cảnh báo deprecation từ Starlette TestClient với anyio. Các phép kiểm thử hoàn tất.

Tổng quan và các module hiển thị tóm tắt lấy từ log đã chạy. Tạo lại tóm tắt cục bộ bằng `.\.venv\Scripts\python.exe scripts/summarize_checks.py` sau khi có kết quả mới.
