# Kiến trúc AI Foundations

Frontend React, TypeScript và Vite gửi yêu cầu REST đến FastAPI qua proxy cục bộ. Leaflet vẽ cạnh của đồ thị Stanford theo tọa độ, còn Canvas hiển thị Grid City và đường học. KaTeX dựng công thức tìm kiếm. Backend chạy trên loopback và cấp ảnh mẫu từ tệp cục bộ.

```mermaid
flowchart LR
    A[Trình duyệt React] --> B[Vite proxy]
    B --> C[FastAPI]
    C --> F[Food inference]
    C --> R[Route adapter]
    C --> L[Logic adapter]
    F --> W[(Checkpoint EfficientNet-B0)]
    R --> O[(Stanford PBF và landmark)]
    L --> K[Stanford Logic]
```

## Food-101

```mermaid
flowchart LR
    I[Ảnh JPEG PNG WebP] --> T[Kiểm tra ảnh và chuẩn hóa]
    T --> E[EfficientNet-B0]
    E --> V[Vector float32 1280 chiều]
    V --> H[Linear 101 lớp]
    H --> O[Top 5 softmax]
```

TorchVision dùng trọng số ImageNet V1 để tạo đặc trưng. Pipeline dữ liệu kiểm tra nhóm SHA-256 trước khi chia. Các khối đặc trưng được ghi ra mảng NumPy và giữ tiến độ để khôi phục. Huấn luyện cập nhật lớp Linear bằng CrossEntropyLoss. Checkpoint lưu epoch, optimizer, scheduler, nhãn, nguồn và SHA-256 của manifest. API giữ mô hình trong bộ nhớ theo đường dẫn và thời điểm cập nhật.

## Route Planning

```mermaid
flowchart LR
    I[Điểm đầu thẻ đích và waypoint] --> S[Không gian trạng thái]
    S --> A[UCS hoặc A* quy giảm qua UCS]
    A --> P[Truy vết tuyến và trạng thái mở rộng]
    P --> C[Cộng khoảng cách cạnh gốc]
    C --> M[Bản đồ Leaflet hoặc lưới Canvas]
```

Bản đồ Stanford được nạp khi khởi động. Bộ so sánh chạy lại hai thuật toán trên cùng truy vấn và tính chi phí từ đồ thị gốc. Bitmask theo thứ tự thẻ waypoint đã chuẩn hóa. Timeline hiển thị số trạng thái đã duyệt. Bản đồ lấy mẫu điểm hiển thị khi số trạng thái vượt 2.000 để giữ tốc độ tương tác, còn số đo dùng đầy đủ trạng thái.

## Logic

```mermaid
flowchart LR
    I[Câu tiếng Anh hoặc dữ kiện] --> P[Parser hoặc công thức]
    P --> K[Knowledge Base Stanford]
    K --> R[CNF và Resolution]
    K --> M[Model Checking hữu hạn]
    R --> O[Kết quả và công thức]
    M --> O
```

Truy vấn tiếng Anh và gia đình dùng Resolution. Liar Puzzle và Odd and Even dùng Model Checking của Stanford cùng phép duyệt độc lập. Các tác vụ truy vấn chạy trong tiến trình con với thời hạn 12 giây. KB ngữ nghĩa được tái tạo từ dữ kiện trên màn hình, nên xóa hoặc nạp lại dữ kiện có hiệu lực ngay trong trình duyệt.

## API và vận hành

Nhóm endpoint là `/api/health`, `/api/food/{samples,predict,metrics}`, `/api/route/{locations,network,grid,search,compare}` và `/api/logic/{propositional,first-order,liar-puzzle,odd-even,parse,query}`. OpenAPI có tại `/docs` của backend. Script PowerShell chọn cổng loopback còn trống, ghi stdout và stderr theo lần chạy và lưu PID kèm thời điểm khởi động.
