# Đối chiếu báo cáo CT223H

PASS là kết quả đã chạy và kiểm chứng. PARTIAL có phần đã đối chiếu cùng giới hạn cụ thể. Số liệu báo cáo được giữ để tham chiếu.

| Chương, mục | Yêu cầu | Mã và nơi trình diễn | Kết quả báo cáo | Kết quả chạy lại | Minh chứng, trạng thái và chênh lệch |
|---|---|---|---|---|---|
| 1, §1.1.2–1.1.3 | Food-101, giữ test, seed 2026 và tách theo SHA-256 | `prepare.py`, manifest cục bộ | 101.000 ảnh, loại 6 ảnh train, train/val/test 60.594/15.150/25.250 | Trùng số lượng, 8 nhóm trùng, 2 hash xung đột, 0 ảnh lỗi, 0 hash giao giữa tập | `dataset-audit.json` · PASS về số lượng, chưa đối chiếu ID split gốc |
| 1, Hình 1.1 | Sáu món mặc định | Food → Ảnh mẫu, `crop_samples.py` | Pizza, pho, ramen, sushi, sashimi, waffles | Cắt đúng vùng ảnh từ hình gốc, đã dự đoán cả sáu | `sample-predictions.json` · PASS ảnh trình diễn |
| 1, Hình 1.2 | EfficientNet-B0 cố định → vector → Linear | `model.py`, `train.py`, Food → Quy trình mô hình | Float32 1.280, 4.136.929 tham số tổng, 129.381 tham số học | Trùng kích thước và số tham số | Log train · PASS |
| 1, Hình 1.3 | Loss và Accuracy theo 30 epoch | Food → Huấn luyện và đánh giá | Chọn epoch 26 | Lượt đủ 30 epoch, chọn epoch 5 dựa theo val loss | `history.json` · PASS biểu đồ, cấu hình khác |
| 1, Hình 1.4 | Sáu ca minh họa đúng và sai | Food → Ảnh mẫu | Ví dụ test có cả dự đoán đúng và sai | Cắt sáu ảnh gốc từ hình, tính lại từng điểm softmax | `sample-predictions.json` · PASS dự đoán mới. PARTIAL ID ảnh gốc |
| 1, Bảng 1.1 | Đặc điểm ảnh, các món dễ nhầm | Food → Ảnh mẫu, Top-5 | Nhận xét về pizza, pho/ramen, sushi/sashimi, waffles | Có ảnh để đối chiếu và kết quả từng lớp | Ảnh mẫu · PASS |
| 1, Bảng 1.2 | Kiểm thử nhanh huấn luyện | `train.py --stop-after 1` | 2 epoch, 8 ảnh mỗi tập | Một epoch đầu trên tập đầy đủ, sau đó resume có log | Log train-first · PARTIAL giao thức smoke khác |
| 1, Bảng 1.3 | Resume và đối chiếu mô hình | `train.py --resume`, API predict | Resume, so sánh với lượt liên tục | Đã resume từ epoch 2, kiểm tra logits API so với mô hình đã nạp | Log train-resume, pytest · PASS resume. PARTIAL so sánh trọng số với lượt liên tục |
| 1, Bảng 1.4 | Top-1/5, macro-F1 và loss | Food → Huấn luyện và đánh giá | Val 69,07/89,15/68,94%, 1,2230. Test 73,68/92,73/73,54%, 0,9606 | Val 68,67/89,35/68,59%, 1,2006. Test 73,75/92,77/73,72%, 0,9614 | `models/food101/metrics.json` · PASS phép đo, checkpoint và cấu hình khác |
| 1, Bảng 1.5 | Phân tích recall theo lớp | Food → Classification report và ma trận nhầm lẫn | Năm lớp thấp nhất theo Recall | Tính Precision, Recall, F1, support và ma trận 101 lớp | `metrics.json` · PASS |
| 2, Hình 2.1 | Hai tuyến Gates trên bản đồ nền | `route.py`, Shortest Paths | 823,78 m/47 cạnh và 659,15 m/37 cạnh | Hai số đo tái lập; đích ăn uống mang thẻ Cantor Arts Center | `demo-comparison.json`, pytest · PASS |
| 2, Hình 2.2 | Tuyến qua hai waypoint | Unordered Waypoints, Leaflet | 2.826,65 m, 185 vị trí | Trùng chi phí và số vị trí, đường vẽ từ PBF | `demo-comparison.json` · PASS |
| 2, Bảng 2.1 | Hành vi UCS trên lưới | Grid City, lưới Canvas | Ba nhận định về tính dừng và khám phá | Hiển thị mô phỏng và đáp án của báo cáo cục bộ | 8 ca pytest · PASS |
| 2, Bảng 2.2 | Thay đổi cạnh, trọng số | Grid City → Nhận định | Ba kết luận về đồ thị | Trình bày bảng của báo cáo khi dùng tài nguyên cục bộ | Màn Grid City · PASS trình bày |
| 2, Bảng 2.3 | ShortestPathProblem | Mã nhóm và `backend/route.py` | Mô hình bằng tag, vị trí và cạnh | Dùng triển khai nhóm; bộ chấm chính thức đọc được | Log grader · PASS |
| 2, Bảng 2.4 | Khoảng cách hai tuyến | Shortest Paths | 823,78 m và 659,15 m | Tái lập cả hai | pytest · PASS |
| 2, Bảng 2.5 | Bitmask waypoint | Route → Kết quả tìm đường | Cập nhật từ trạng thái xuất phát và mỗi vị trí | Test waypoint trùng, ở điểm xuất phát và cập nhật bit | pytest · PASS |
| 2, Bảng 2.6 | Chỉ số các landmark | Kết quả Unordered Waypoints | 45, 100, 184 | Tái lập trên tuyến 184 cạnh | pytest · PASS |
| 2, Bảng 2.7 | Python, PBF, osmium, Plotly và pandas | `setup.ps1`, các gói Stanford | Python 3.12 | Python 3.12.10, osmium 4.3.1; bản đồ Leaflet | `ENVIRONMENT.md` · PASS |
| 2, Bảng 2.8 | Grader, UCS, hai heuristic | Route → So sánh UCS và A* | 15,5/15,5, 21 basic, 13 hidden chạy | Điểm và số phần khớp. 8 ca lưới đều đạt | Log grader, pytest · PASS |
| 2, Bảng 2.9 | Đánh giá giới hạn thuật toán | Route → So sánh | Báo cáo chưa đo UCS so với A* | Cùng chi phí. Thời gian phụ thuộc heuristic và truy vấn | `demo-comparison.json` · PASS phép đo |
| 3, Hình 3.1 | Câu → công thức → KB → CNF → Resolution | Semantic Parsing, Giải thích | Quy trình suy luận theo sơ đồ | Dùng parser và KB Stanford | pytest và grader · PASS |
| 3, Hình 3.2 | Lập luận chẵn/lẻ theo hai trường hợp | Chẵn và lẻ | Hai nhánh dựa trên successor | Dùng hình báo cáo và đối chiếu qua mô hình hữu hạn | Pytest Odd and Even · PASS |
| 3, Bảng 3.1–3.3 | Mệnh đề, công thức, bảng chân trị | Logic → Mệnh đề | 3 câu, so sánh OR và XOR | Đủ bảng và nút bật tắt; grader 1a–1c đạt | pytest và grader · PASS |
| 3, Bảng 3.4 | Quy ước vị từ gia đình | Logic → Vị từ | Parent có đối số đầu là cha/mẹ, Child có đối số đầu là con | Website theo báo cáo. Submission theo thứ tự của Stanford | Cả bốn mục grader đạt, pytest truy vấn gia đình · PASS |
| 3, Bảng 3.5–3.6 | Sáu ràng buộc và xét lời khai | Logic → Liar Puzzle | Một nghiệm trong 64 tổ hợp | Bộ kiểm chứng độc lập và Model Checking nhất trí | pytest và grader 3a · PASS |
| 3, Bảng 3.7 | Sáu ràng buộc successor | Logic → Chẵn và lẻ | Truy vấn là hệ quả của luật | Mô hình kiểm tra và grader trả cùng kết luận | pytest và grader 4a · PASS |
| 3, Bảng 3.8 | Ba luật tiếng Anh | Logic → Semantic Parsing | Truy vấn mẫu Yes | Chạy đủ ba luật với parser thực tế và Yes từ KB | pytest và grader Problem 5 · PASS |
| 3, Bảng 3.9 | Giải thích kết quả | Logic → Giải thích | Đối chiếu bốn tiêu chí | Hiển thị công thức, dữ kiện, tình trạng kéo theo và giới hạn | Semantic Parsing · PARTIAL truy vết Resolution |
| 3, Bảng 3.10 | Lựa chọn soundness/completeness | Logic → Giải thích | Chọn theo hậu quả sai và bỏ sót | Mô tả tiêu chí và phạm vi áp dụng | Màn giải thích · PASS trình bày |
| 3, Bảng 3.11 | Môi trường Logic, mã gốc | Python 3.12 và starter | Bộ mã Stanford Spring 2025 | Đã cài đúng gói, giữ thư viện và grader | `DATA_SOURCES.md` · PASS |
| 3, Bảng 3.12 | Kiểm chứng độc lập hữu hạn | Liar Puzzle và Chẵn và lẻ | 64 tổ hợp; mô hình trên miền 1–3 là 0/2/36, không phản ví dụ | Đã kiểm chứng đủ và khớp | pytest · PASS |
| 3, Bảng 3.13 | Bộ chấm và parser | `projects/logic/grader.py` | Báo cáo nêu kết quả mong đợi | 30/30 điểm thường và 6/6 điểm cộng | Log grader · PASS |
| 3, Bảng 3.14 | Tổng hợp và giới hạn | Logic, tài liệu kiểm thử | Duyệt nhỏ hỗ trợ công thức và kết luận | Demo công thức, kết quả, mất dữ kiện và lỗi văn phạm được kiểm thử | pytest và Playwright · PASS chức năng, giới hạn trong `KNOWN_LIMITATIONS.md` |
