# Báo cáo cải tiến UI/UX AI Foundations

**Học phần CT223H · Trường Đại học Cần Thơ**

**Ngày xác minh** 08/12/2026 (ICT)

**Nhánh** `main` · **Bản đối chiếu trước chỉnh sửa** `c3bc251`

## 1. Khảo sát và xử lý vấn đề

Đã rà soát README, kiến trúc, kịch bản demo, báo cáo kiểm thử, mã frontend và các adapter API liên quan. Git sạch khi bắt đầu. Ảnh gốc được chụp bằng Chrome ở 1366×768 trên website đang chạy. [Kiến trúc](ARCHITECTURE.md) · [Kịch bản trước cải tiến](DEMO_GUIDE.md) · [Kết quả kiểm thử lịch sử](TEST_REPORT.md)

| Vấn đề | Nguyên nhân | Giải pháp |
| --- | --- | --- |
| Giao diện hiển thị điểm bài tập và kết quả kiểm thử nội bộ | Frontend tải tóm tắt kiểm thử và dữ liệu tham chiếu báo cáo | Gỡ hai request và các khối hiển thị tương ứng. Giữ dữ liệu nguồn ở vị trí hiện có |
| Banner chỉ minh họa món ăn và các thuật ngữ Việt–Anh thiếu nhất quán | Hình minh họa thiên về Food-101, các nhãn được đặt theo từng trang | Dùng ba hình minh họa theo nội dung môn học, thẻ điều hướng chung và nhãn tiếng Việt nhất quán |
| Nút phân loại khả dụng khi mô hình chưa sẵn sàng | Điều kiện cũ chỉ xét ảnh được chọn và request đang chạy | Kết hợp trạng thái mô hình với xác thực tệp và ảnh xem trước. Hủy dự đoán cũ khi thay ảnh |
| Kết quả tìm đường còn hiện sau khi sửa hành trình | Thay đổi bộ chọn chưa vô hiệu hóa kết quả đã hiển thị hoặc yêu cầu đang chạy | Xóa kết quả, bảng so sánh và mô phỏng khi đổi đầu vào. Hủy yêu cầu và bỏ qua phản hồi đã hết hiệu lực |
| Khó đối chiếu checkbox, bảng chân trị và biểu thức | Tải lại bảng cho mỗi thay đổi giá trị, kết quả cũ vẫn hiện trong lúc tải | Tải bảng từ API một lần cho mỗi câu hỏi và chọn đúng dòng. Tính các biểu thức con từ giá trị của dòng đó |
| Trạng thái backend và lỗi khó phân biệt | Lỗi mạng bị gộp vào trạng thái kết nối, một số màn hình hiện thông báo lỗi thô | Theo dõi kết nối và khả năng sẵn sàng từng phần, giới hạn chờ và dùng thông báo tiếng Việt |
| Điều khiển và kết quả khó thấy khi trình chiếu | Chế độ cũ chỉ chuyển toàn màn hình, thao tác mô phỏng nằm dưới bản đồ | Thêm chế độ trình chiếu trong ứng dụng, thu gọn thanh bên, tăng cỡ chữ và chuyển điều khiển mô phỏng lên gần kết quả |
| Lỗi 404 trên lần mở Chrome mới | Trình duyệt tự yêu cầu favicon khi trang thiếu khai báo | Thêm biểu tượng PNG cục bộ và khai báo trong HTML |
| `start.ps1` cố dừng dịch vụ Vite trong khi demo vẫn hoạt động | PID backend ghi trong tệp trạng thái đã cũ, khiến script bỏ qua nhánh kiểm tra hai địa chỉ đang chạy | Xác nhận địa chỉ loopback, API qua proxy và tiêu đề CT223H trước khi dùng PID để quyết định khởi động lại |

### Nội dung đã gỡ khỏi website

- Khối kết quả chạy cục bộ và các khối Grader của Tìm đường và Suy luận logic. Các khối này chứa điểm 15,5/15,5, 30/30, 6/6, số phần hidden đã chạy và mô tả bộ chấm.
- Số liệu đối chiếu ngay trên trang, tuyến tham chiếu báo cáo, đường học tham chiếu và chú thích ảnh được cắt từ hình của báo cáo.
- Request `/assets-local/test-summary.json` và `/assets-local/demo-reference.json`. Ảnh mẫu, số liệu đánh giá của mô hình đang dùng, dự đoán trực tiếp và kết quả thuật toán vẫn có nguồn từ API hoặc tài nguyên cục bộ.

## 2. Cải tiến theo từng phần

| Phần | Thay đổi |
| --- | --- |
| Tổng quan | Banner gồm ảnh món ăn, sơ đồ tuyến và công thức logic. Ba thẻ điều hướng có trạng thái sử dụng riêng. “Giới thiệu dự án” giữ nguyên thông tin giảng viên, nhóm và thành viên |
| Phân loại món ăn | Chọn ảnh mẫu trong dải cuộn ngang hoặc kéo thả/tải ảnh JPEG, PNG, WebP. Kiểm tra trước giới hạn 8 MB, 16 megapixel và khả năng đọc ảnh. Làm nổi bật dự đoán đứng đầu, hiển thị điểm softmax và thời gian xử lý. Tên món thực tế chỉ hiện khi API xác định được nhãn ảnh mẫu hoặc khớp ảnh với manifest |
| Quy trình và hiệu năng mô hình | Sơ đồ sáu bước đối chiếu với `model.py` và `backend/food.py`, gồm tiền xử lý, EfficientNet-B0, gộp đặc trưng 1.280 chiều, phân loại tuyến tính và Top-5. Mục hiệu năng mặc định đóng, tải chỉ số từ API khi mở. Đồ thị có chú giải nét liền và nét đứt. Bảng đánh giá và từng hàng ma trận nhầm lẫn dùng dữ liệu hiện có. [Mô hình](../projects/food-classification/model.py) · [API ảnh](../backend/food.py) |
| Tìm đường | Phân biệt hành trình mẫu và tùy chỉnh. Chỉ hiện hàm ước lượng cho A* và chế độ so sánh. Giữ ràng buộc điểm trung gian với mọi hàm ước lượng. Bản đồ có ký hiệu điểm đi, điểm đến và điểm trung gian, điều khiển mô phỏng và attribution OpenStreetMap/Stanford CS221. Số cạnh, Bitmask và công thức nằm trong mục thu gọn |
| So sánh UCS và A* | Bảng hiển thị chi phí, số trạng thái, thời gian và tính hợp lệ. Biểu đồ thanh và nhận xét dùng số trạng thái đo được khi cả hai tuyến hợp lệ. Thời gian được so sánh theo lần chạy thực tế |
| Logic mệnh đề và vị từ | Dòng chân trị có dấu ✓ và nền nổi bật. Giải thích biến, biểu thức con và giá trị công thức. Bổ sung thứ tự đối số, cú pháp và phản hồi cho dữ kiện không hợp lệ hoặc mâu thuẫn |
| Câu đố và chẵn/lẻ | Trình bày đề, lời khai, số trường hợp đã xem và tô dòng hợp lệ. Kết quả kiểm chứng hữu hạn ghi rõ kích thước miền. Phần lập luận tổng quát trình bày hai trường hợp bằng văn bản |
| Phân tích ngôn ngữ | Mẫu câu nằm cạnh ô nhập. Dấu chấm dùng để thêm dữ kiện, dấu hỏi dùng để truy vấn. Công thức nằm riêng với cơ sở tri thức. Kiểm tra giới hạn 16 dữ kiện và xác nhận trước khi xóa. Giữ bản nhập khi đổi bài trong phần Suy luận logic |
| Giải thích suy luận | Dùng chung sơ đồ sáu bước từ câu tiếng Anh qua công thức, cơ sở tri thức, CNF và hợp giải đến kết luận. Phần giải thích dựa trên các công thức, dữ kiện và trạng thái mà API cung cấp |
| Trình chiếu và trạng thái | Chuyển chế độ ngay trên thanh công cụ. Tách nút toàn màn hình. Các trang theo dõi trạng thái backend và module. Yêu cầu đang chạy được hủy ở trình duyệt khi đổi trang hoặc đặt lại |

## 3. Thuật ngữ đã chuẩn hóa

| Nhóm | Trước | Sau |
| --- | --- | --- |
| Module | Food Classification, Route Planning, Logic | Phân loại món ăn, Tìm đường, Suy luận logic. Tên tiếng Anh xuất hiện ở thẻ Tổng quan |
| Tổng quan | Thông tin báo cáo | Giới thiệu dự án |
| Mô hình | 101 lớp Food-101, Chọn tệp, Top-5 dự đoán | Nhận diện 101 loại món ăn, Tải ảnh lên, Kết quả nhận diện |
| Kết quả ảnh | Thời gian suy luận, Nhãn gốc | Thời gian xử lý, Tên món ăn thực tế |
| Đánh giá ảnh | Vector 1.280 chiều, Linear Classifier, Epoch, Classification report | Vector đặc trưng (1.280 chiều), Bộ phân loại tuyến tính, Vòng huấn luyện, Báo cáo đánh giá phân loại |
| Bài toán tìm đường | Grid City, Shortest Paths, Unordered Waypoints, A* Search | Tìm đường trên lưới, Đường đi ngắn nhất, Tìm đường qua nhiều điểm, Tìm kiếm A* |
| Thiết lập | Cấu hình tuyến, Tuyến mẫu, Thẻ đích, Chọn/Thêm waypoint | Thiết lập hành trình, Hành trình mẫu, Điểm đến, Chọn/Thêm điểm trung gian |
| Hàm ước lượng | Heuristic, Đường chim bay, Bỏ qua waypoint | Hàm ước lượng (Heuristic), Khoảng cách đường chim bay, Ước lượng không xét điểm trung gian |
| Kết quả tuyến | Trạng thái mở rộng, Số cạnh, Đích thực tế, Hiện toàn bộ | Số trạng thái đã khảo sát, Số cạnh (đoạn đường), Điểm đến tìm được, Hiển thị kết quả cuối |
| Bài toán logic | Mệnh đề, Vị từ, Liar Puzzle, Chẵn và lẻ, Semantic Parsing | Logic mệnh đề, Logic vị từ, Câu đố người nói dối, Suy luận số chẵn và số lẻ, Phân tích ngôn ngữ (Semantic Parsing) |
| Thao tác logic | XOR, Resolution, Nạp ví dụ báo cáo | Phép hoặc loại trừ (XOR), Phương pháp hợp giải, Khôi phục dữ liệu mẫu |
| Đặc tính logic | Explainability, Soundness, Completeness | Khả năng giải thích, Tính đúng đắn, Tính đầy đủ |
| Trạng thái truy vấn | `ENTAILMENT`, `CONTRADICTION`, `CONTINGENT` | Suy ra được, Mâu thuẫn với cơ sở tri thức, Chưa đủ thông tin để kết luận |

## 4. Sử dụng chế độ trình chiếu

1. Mở demo tại địa chỉ do `start.ps1` in ra. Khi cả ba dịch vụ con sẵn sàng, thanh trạng thái hiện **Hệ thống sẵn sàng**.
2. Chọn một phần trình diễn, rồi nhấn **Trình chiếu**. Trên desktop, thanh bên thu gọn thành biểu tượng và vùng nội dung rộng hơn. Các mục hiệu năng và chi tiết thuật toán ban đầu được thu gọn.
3. Dùng **Toàn màn hình** nếu muốn tận dụng toàn bộ màn hình. Dùng **Esc** hoặc **Thoát toàn màn hình** để thoát fullscreen. **Thoát trình chiếu** trả lại bố cục thường.
4. Dùng **Đặt lại demo** để trở về dữ liệu mẫu của trang hiện tại. Bật/tắt trình chiếu giữ lựa chọn và kết quả đang xem. Đổi trang chính kết thúc phiên thao tác ở module đang mở.

## 5. Kiểm thử và bằng chứng

### Lệnh đã chạy

Từ `frontend`, build thực hiện TypeScript type checking trước khi tạo bundle Vite.

```powershell
npm.cmd run build
$env:DEMO_PW_RUN = 'ui-ux-release'
npm.cmd test -- --output=test-results/ui-ux-release
```

Từ gốc repository.

```powershell
.\.venv\Scripts\python.exe -m pytest -q tests/local/test_api.py --basetemp=logs/tests/pytest-temp/ui-ux-verify
.\start.ps1
git -c core.autocrlf=false diff --check
git status --short --branch
```

Lượt Chrome độc lập dùng hai tiến trình mới, Uvicorn trên 8012 và Vite preview trên 5174. Thao tác trên bản build gồm điều hướng bàn phím, ảnh mẫu, giữ dự đoán khi bật trình chiếu, phóng to/thu nhỏ bản đồ, giữ tiến độ mô phỏng khi chuyển chế độ và mở sơ đồ suy luận. Hai tiến trình kiểm thử đã dừng sau lượt chạy. [Log Chrome](../logs/tests/ui-ux-release-browser.log)

### Kết quả

| Hạng mục | Trạng thái | Kết quả thực tế |
| --- | --- | --- |
| TypeScript và Vite production | PASS | `tsc --noEmit` và build hoàn tất. [Log](../logs/tests/20261208-113943-507-ui-ux-release-build.log) |
| Kiểm thử API hiện có | PASS | 24/24. Một cảnh báo deprecation Starlette/anyio xuất hiện trong log. [Log](../logs/tests/20261208-113129-041-ui-ux-api-pytest.log) |
| Unit test frontend riêng | NOT RUN | Cấu hình dự án có Playwright và TypeScript, chưa có bộ unit test frontend riêng |
| Playwright với Chrome | PASS | 14/14. Kiểm tra ảnh thật, kéo thả, ảnh lỗi/quá lớn, mô hình chưa sẵn sàng, pipeline, hiệu năng thực, tuyến tùy chỉnh, phản hồi muộn, điểm đầu trùng đích, địa điểm không tới được, điểm trung gian trùng, bảng chân trị, truy vấn và cơ sở tri thức. [Log](../logs/tests/20261208-113950-382-ui-ux-release-playwright.log) |
| Responsive và chạy ngoại tuyến | PASS | Tổng quan và cả ba module ở 1366×768, 1920×1080, 768×1024 và 390×844. Chặn HTTP(S) ngoài localhost trong kịch bản, ghi nhận 0 yêu cầu Internet. Trang giữ chiều rộng trong viewport. Bảng, công thức dài và dải ảnh là các vùng cuộn chủ động |
| Console và network | PASS | 0 lỗi ngoài các tình huống lỗi được mô phỏng. Favicon phục vụ HTTP 200 trong lượt Chrome độc lập |
| Chuyển tab, đặt lại và trình chiếu | PASS | Kiểm tra giữ checkbox ở 1366×768 và 1920×1080, giữ ảnh và mô phỏng trong lượt Chrome độc lập, thoát fullscreen và đặt lại đầu vào mẫu |
| Mất và khôi phục kết nối | PASS | Playwright kiểm tra lần đầu chưa kết nối, đã kết nối, mất kết nối và tự phục hồi. Trạng thái Food chưa sẵn sàng được kiểm tra qua phản hồi health có chủ đích |
| Tái sử dụng dịch vụ từ `start.ps1` | PASS | Chạy hai lần với PID backend ghi cũ. Website và API trả sẵn sàng, PID đang chạy và checksum tệp trạng thái giữ nguyên. Kịch bản điều hướng offline liên quan được chạy lại. [Log](../logs/tests/ui-ux-release-start.log) |
| Khởi động mới qua `start.ps1` | NOT RUN | Hai cổng mặc định đang phục vụ phiên của người dùng. Đã xác minh khởi động mới của backend và Vite trên cặp cổng kiểm thử riêng |
| Chạy lại grader hoặc huấn luyện | NOT RUN | Ngoài phạm vi cải tiến UI. Bằng chứng lịch sử nằm trong báo cáo kiểm thử hiện có |

Ca kiểm tra tuyến không đến được dùng phản hồi thật từ backend với một đích không tồn tại. Ca kiểm tra mất kết nối chặn riêng yêu cầu health để quan sát UI. Các luồng dự đoán, tìm đường và suy luận chính dùng mô hình, bản đồ và bộ suy luận đang chạy.

### Các lượt cần chạy lại

| Lượt | Trạng thái | Xử lý |
| --- | --- | --- |
| Playwright với thư mục output mặc định | FAIL | Windows trả `EPERM` khi tạo thư mục chạy thử bên dưới `logs/tests/playwright`. Các lượt xác minh dùng `--output=test-results/<tên-lượt>` |
| Lượt hồi quy Tìm đường đầu tiên | FAIL | Các bộ chọn tên trường nhập bị trùng. Bổ sung nhãn truy cập chính xác rồi chạy lại 6/6 |
| Lượt hồi quy mở rộng đầu tiên | FAIL | Hai kiểm tra cần định vị đúng ô bảng và trạng thái thuộc tính. Ca thêm dữ kiện dùng câu có lượng từ lồng nhau chạm thời hạn backend. Lượt cuối đạt 14/14 và giữ riêng giới hạn đã quan sát |
| Chrome trên phiên Vite mới trước favicon | FAIL | 404 khi Chrome tự tìm favicon. Lượt cuối dùng PNG cục bộ, ghi nhận HTTP 200 và không có lỗi console |
| `start.ps1` trước khi sửa | FAIL | Tệp trạng thái ghi PID không còn đúng với backend đang phục vụ. Kiểm tra lại hai URL giúp sử dụng phiên đang chạy |

### Ảnh đối chiếu

Ảnh trước và sau do Chrome chụp từ bản chạy thực tế. Ảnh trước thể hiện trạng thái ban đầu của mỗi trang. Ảnh sau của các module có thêm kết quả thao tác. Các ảnh và log nằm trong thư mục minh chứng cục bộ.

| Trang | Trước · 1366×768 | Sau · 1366×768 |
| --- | --- | --- |
| Tổng quan | [Ảnh trước](../logs/screenshots/ui-ux-refactor/before-home.png) | [Ảnh sau](../logs/screenshots/ui-ux-release/after-home-1366x768.png) |
| Phân loại món ăn | [Ảnh trước](../logs/screenshots/ui-ux-refactor/before-food.png) | [Ảnh sau](../logs/screenshots/ui-ux-release/after-food-1366x768.png) |
| Tìm đường | [Ảnh trước](../logs/screenshots/ui-ux-refactor/before-route.png) | [Ảnh sau](../logs/screenshots/ui-ux-release/after-route-1366x768.png) |
| Suy luận logic | [Ảnh trước](../logs/screenshots/ui-ux-refactor/before-logic.png) | [Ảnh sau](../logs/screenshots/ui-ux-release/after-logic-1366x768.png) |

[Trình chiếu Logic 1920×1080](../logs/screenshots/ui-ux-release/after-presentation-logic-1920x1080.png) · [Trình chiếu Tìm đường](../logs/screenshots/ui-ux-release/manual-presentation-route.png) · [Suy luận logic 768×1024](../logs/screenshots/ui-ux-release/after-logic-768x1024.png) · [Phân loại món ăn 390×844](../logs/screenshots/ui-ux-release/after-food-390x844.png) · [Hiệu năng mô hình](../logs/screenshots/ui-ux-release/after-food-assessment.png)

## 6. Giới hạn quan sát được

- Với dữ kiện mẫu, câu `There is some cat that every person likes.` có thể phân tích thành công thức. Khi thêm câu đó vào cơ sở tri thức mẫu, phép hợp giải đã chạm giới hạn 12 giây và API trả HTTP 504 trong lượt kiểm tra. Giao diện có thông báo hết thời gian và nút **Chỉ phân tích** để xem công thức.
- Kiểm thử ngoại tuyến giữ loopback để trình duyệt truy cập backend, mô hình và bản đồ cục bộ.
- Thu hồi yêu cầu ở trình duyệt ngăn phản hồi cũ cập nhật giao diện. Các tác vụ backend đã bắt đầu tiếp tục chịu giới hạn xử lý của backend.
- `start.ps1` xác minh lại dịch vụ theo URL. Nếu dịch vụ cũ không phản hồi và Windows chặn việc dừng tiến trình đã ghi nhận, quyền dừng tiến trình vẫn phụ thuộc phiên hệ điều hành.
- DOCX học thuật, checkpoint, dataset, thuật toán và bộ chấm nằm ngoài diff. Log kiểm thử và ảnh chụp bổ sung là tài nguyên cục bộ.

## 7. File thay đổi và lịch sử Git

| File | Nội dung |
| --- | --- |
| `frontend/src/main.tsx` | Tổng quan, dữ liệu học phần, kết nối và trình chiếu |
| `frontend/src/food.tsx` | Ảnh mẫu/tải ảnh, dự đoán, biểu đồ và đánh giá |
| `frontend/src/route.tsx` | Thiết lập, bản đồ, phát lại, kết quả và so sánh |
| `frontend/src/logic.tsx` | Các bài suy luận, công thức, cơ sở tri thức và diễn giải |
| `frontend/src/ui.tsx`, `frontend/src/styles.css` | Sơ đồ dùng chung, bảng, kiểu giao diện và responsive |
| `frontend/src/api.ts`, `frontend/src/use-request.ts` | Thời hạn yêu cầu, thông báo lỗi, trạng thái và hủy request |
| `frontend/index.html`, `frontend/public/favicon.png` | Biểu tượng cục bộ của tab Chrome |
| `frontend/tests/demo.spec.ts` | Kịch bản hồi quy và ảnh chụp |
| `start.ps1` | Nhận biết demo đang hoạt động khi PID ghi nhận cũ |
| `logs/TASKS.md`, `logs/PROGRESS.md`, `logs/HANDOFF.md` | Ghi nhận các mốc làm việc |
| `docs/UI_UX_REFACTOR_REPORT.md` | Báo cáo bàn giao |

| Commit | Nội dung và kiểm thử tương ứng |
| --- | --- |
| `b9bfa93` · `refactor(ui): remove internal grading and report metadata` | Gỡ dữ liệu chấm điểm và đối chiếu. TypeScript/Vite PASS, Playwright 4/4 |
| `046be8c` · `feat(ui): refresh dashboard and add presentation mode` | Tổng quan, trạng thái, component dùng chung và chế độ trình chiếu. TypeScript/Vite PASS, Playwright 4/4 |
| `cddb14c` · `feat(food): improve classification workflow and prediction results` | Thao tác với ảnh, dự đoán, pipeline và hiệu năng. TypeScript/Vite PASS, Playwright 5/5 |
| `5d65f13` · `feat(route): improve route configuration and prevent stale results` | Thiết lập, bản đồ, so sánh và hủy yêu cầu cũ. TypeScript/Vite PASS, Playwright 6/6 |
| `066b1dc` · `feat(logic): improve reasoning interaction and visualization` | Sáu bài suy luận và giữ dữ liệu khi đổi bài. TypeScript/Vite PASS, Playwright 6/6, pytest 24/24 |
| `41e6dbe` · `test(frontend): expand UI and functional regression coverage` | Bố cục trình chiếu, favicon cục bộ và hồi quy. TypeScript/Vite PASS, Playwright 14/14, Chrome độc lập PASS |
| `51cb5fd` · `fix(start): reuse healthy local demo services` | Kiểm tra địa chỉ demo trước PID. TypeScript/Vite PASS, Playwright chọn lọc 1/1, chạy lại `start.ps1` hai lần PASS |
| Commit tài liệu · `docs: document UI UX improvements and verification results` | Đối chiếu nội dung, liên kết minh chứng và `git diff --check`. Git cung cấp hash của chính commit này qua lệnh bên dưới |

**Tóm tắt diff trước commit tài liệu** 15 file, thêm 1.618 dòng và xóa 643 dòng. Thống kê bao gồm các mốc nhật ký và biểu tượng PNG. Trạng thái Git tại bàn giao là `main` đi trước `origin/main` 8 commit cục bộ, cây làm việc sạch. Không có thay đổi chưa commit và chưa push. Xem hash commit tài liệu, thống kê cùng trạng thái chính xác của nhánh tại thời điểm kiểm tra.

```powershell
git log --reverse --format="%h %s" c3bc251..HEAD
git log -1 --format="%H %s" -- docs/UI_UX_REFACTOR_REPORT.md
git diff --stat c3bc251..HEAD
git status --short --branch
```
