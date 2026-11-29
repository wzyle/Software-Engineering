# Thay đổi so với API Contract v0.3 (đầu vào cho v0.4)

Nhánh `fix/pa4-integration`. Chưa liệt kê ở đây nghĩa là giữ nguyên theo v0.3. Ví dụ lấy từ API chạy với dữ liệu seed trong memory.

## C1. Cận dưới giá trong request

- **Endpoint:** `POST /api/v1/searches`
- **Trường:** `priceRange` (object, tùy chọn): `min`, `max` là số nguyên VND/tháng, đều tùy chọn.
- **Quy tắc:** `budget` thắng `priceRange.max`. `min` lớn hơn cận trên trong cùng request: 400 `VALIDATION_ERROR`. `priceRange` có `min` hoặc `max` được tính cho điều kiện "phải có ít nhất query, budget hoặc filters".
- **Ví dụ:** request `{"budget":3000000,"priceRange":{"min":4000000}}` → 400 `{"error":{"code":"VALIDATION_ERROR","message":"The lower price bound is above the budget"}}`
- **Lý do:** v0.3 chỉ có ngân sách tối đa, không biểu diễn được "trên 3 triệu". Dùng lại cấu trúc `priceRange` đã có trong database nên không thêm trường mới vào schema.

## C2. `parsed.priceRange` và ý nghĩa `parsed.budget`

- **Endpoint:** `POST /searches`, `GET /searches/:id`, `PUT /searches/:id/destinations`
- **Trường:** `parsed.priceRange`: `null` hoặc `{ min: number|null, max: number|null, minInclusive: boolean, maxInclusive: boolean }`. Hai cờ hiện luôn `true`.
- **Quy tắc:** `parsed.budget` chỉ là cận **trên**, bằng `priceRange.max`. Lọc `giá >= min` và `giá <= budget`. Mỗi cận trong request thắng cận tương ứng đọc từ câu; cận đọc từ câu mâu thuẫn với request bị bỏ. Trong response của `POST /searches`, `parsed.budget` và `parsed.priceRange` là **các cận lượt tìm thực sự dùng**: cận request gửi thay cận đọc từ câu (kể cả khi không có `query`); cận request không gửi lấy từ câu. `GET` và `PUT` trả giá trị đã lưu. Giá lẻ được làm tròn xuống đồng nguyên trong hai trường này. Cận dưới được lưu và dùng lại khi PUT destinations; near match cũng phải đạt cận dưới.
- **Cách đọc câu:** "trên/từ/hơn/tối thiểu/không dưới X", "X trở lên" là cận dưới. "dưới/tối đa/không quá X", "X trở xuống" là cận trên. "từ X đến Y", "X-Y", "giữa X và Y" là cả hai. "khoảng/tầm/cỡ/gần X" là X ± 500.000. Số tiền không kèm từ chỉ hướng là cận trên. Tiền cọc, điện, nước, diện tích, quận không tính là giá.
- **Ví dụ:** `{"query":"phòng từ 3 đến 5 triệu có máy lạnh gần UIT"}` → `"parsed":{"budget":5000000,"priceRange":{"min":3000000,"max":5000000,"minInclusive":true,"maxInclusive":true},...}`
- **Ví dụ request thắng câu:** `{"query":"phòng dưới 3 triệu","budget":4000000}` → `"parsed":{"budget":4000000,"priceRange":{"min":null,"max":4000000,"minInclusive":true,"maxInclusive":true},...}`, mọi phòng giá ≤ 4.000.000.
- **Lý do:** quyết định Q1. Quy tắc "khoảng ± 500.000" là quy tắc mới, cần nhóm xác nhận. `parsed` phản ánh giá trong request là yêu cầu bổ sung, khớp kỳ vọng của Test Case SR05.

## C3. `parsed.minArea`

- **Endpoint:** như C2
- **Trường:** `parsed.minArea`: `number|null` (m²).
- **Quy tắc:** `filters.minArea` trong request thắng. "dưới 20m2" (diện tích tối đa) không được hỗ trợ.
- **Ví dụ:** `{"query":"phòng từ 25m2 dưới 5 triệu"}` → `"minArea":25`
- **Lý do:** schema trả lời của Gemini và parser dự phòng đều trích diện tích tối thiểu.

## C4. Địa điểm trong câu tìm tự đặt điểm đến

- **Endpoint:** `POST /searches`
- **Trường:** `parsed.destinations`: mảng tối đa 3 `{ name: string, lat: number, lng: number }`.
- **Quy tắc:** tên được dò trong catalog; không thấy hoặc mơ hồ thì bỏ qua. Parser dự phòng chỉ nhận tên đứng sau "gần, sát, cạnh, quanh, đến, tới, học ở/tại, làm ở/tại"; ga Metro cần chữ "ga" hoặc "metro". Request **không có** trường `destinations` (hoặc `null`) thì các địa điểm này thành `destinations` của lượt tìm (địa chỉ lấy từ catalog, `priority` 1). Request **có** `destinations`, kể cả `[]`, thì dùng đúng danh sách đó.
- **Ví dụ:** cùng request ở C2 → `"parsed":{...,"destinations":[{"name":"Đại học Công nghệ Thông tin","lat":10.8704795,"lng":106.8020947}]}` và `"destinations":[{"name":"Đại học Công nghệ Thông tin","address":"Khu đô thị ĐHQG-HCM, Khu phố 9, Phường Linh Xuân","lat":10.8704795,"lng":106.8020947,"priority":1}]`
- **Giao diện:** địa điểm trong câu được thêm cạnh các điểm người dùng đã chọn (tổng tối đa 3, không ghi đè); điểm người dùng đã xóa không tự thêm lại cho cùng câu.
- **Lý do:** quyết định Q3.

## C5. 422 `QUERY_NOT_UNDERSTOOD`

- **Endpoint:** `POST /searches`
- **Quy tắc:** chỉ trả khi không có cận giá nào, không có bộ lọc nào **và không nhận ra địa điểm nào**.
- **Ví dụ:** `{"query":"gần UIT"}` → 201. `{"query":"asdfgh qwerty"}` → 422.
- **Lý do:** địa điểm nhận ra được là nội dung dùng được.

## C6. Gợi ý địa điểm

- **Endpoint:** `GET /places/suggest?q=`
- **Trường:** không đổi: `{ name, address, lat, lng }`.
- **Quy tắc:** nguồn chính là `packages/geo-data/catalog.json` (31 địa điểm và 14 ga Metro số 1), trong phạm vi C8; Mapbox chỉ bổ sung khi có token. Tìm theo tên, bí danh, địa chỉ, có hoặc không dấu, khớp từ đầu một từ; tối đa 8 kết quả, khớp tên đứng trước khớp địa chỉ. Ga hiển thị là "Ga <tên>" và tìm được cả khi thiếu chữ "ga".
- **Ví dụ:** `?q=phuoc long` → `[{"name":"Ga Phước Long","address":"Đường Võ Nguyên Giáp, Phường Thủ Đức","lat":10.8210255,"lng":106.758185}]`
- **Lý do:** v0.3 ghi Mapbox; demo cần chạy không cần token (Q4).

## C7. Thời gian di chuyển

- **Endpoint:** mọi response có `commutes`
- **Trường:** không đổi.
- **Quy tắc:**
  - Khi routing (OSRM) không có kết quả hoặc lỗi: xe máy và đi bộ tính trên **đường chim bay** (24 km/h và 4,8 km/h, làm tròn phút), `motorbike.km` bằng khoảng cách đường chim bay, `source: "estimate"`. Bỏ hệ số đường 1,35 và mức tối thiểu 3 phút so với bản trước, nên số phút có thể là 0 ở rất gần và điểm "Di chuyển" thay đổi.
  - Xe buýt giữ công thức cũ (đường ước lượng 1,35 lần đường chim bay).
  - Metro: dùng đủ 14 ga cho cả hai đầu, ngưỡng 1,3 km mỗi đầu, hai ga phải khác nhau; `station` là ga **lên** (gần phòng) theo tên trong catalog. Không có phương án thì `minutes`, `station` là `null`. `source` luôn `estimate`.
  - Xe buýt và Metro được **tính lại ở mọi lượt tính mới**, kể cả khi xe máy và đi bộ lấy từ `commuteCache`. `GET /searches/:id` vẫn trả snapshot, không tính lại.
  - `commuteCache` (mục 5): chỉ lưu giá trị routing. `busMin`, `busRoute`, `metroMin`, `metroStation` ghi `null` và bị bỏ qua khi đọc.
- **Ví dụ:** phòng 24 Võ Văn Ngân, điểm đến Ga Phước Long → `{"destinationName":"Ga Phước Long","distanceKm":3.3,"motorbike":{"minutes":8,"km":3.3,"source":"estimate","fromCache":false},"walking":{"minutes":41,"source":"estimate","fromCache":false},"bus":{"minutes":26,"route":"93","source":"estimate"},"metro":{"available":true,"minutes":24,"station":"Thủ Đức","source":"estimate"}}`
- **Lý do:** yêu cầu tích hợp PA4 và ghi chú bàn giao dữ liệu.

## C8. Phạm vi "trong TP.HCM"

- **Endpoint:** `POST /searches`, `PUT /searches/:id/destinations`, `GET /places/suggest`
- **Quy tắc:** địa giới TP.HCM **trước sáp nhập 2025** (không gồm Bình Dương và Bà Rịa - Vũng Tàu cũ). Kiểm tra bằng khung lat 10,35–11,2, lng 106,35–107,05, cắt góc đông bắc theo đường gấp khúc xấp xỉ ranh cũ. Đây là xấp xỉ: điểm sát ranh (khoảng 1–2 km) có thể bị phân loại sai.
- **Ví dụ:** `{"budget":4000000,"destinations":[{"name":"Dĩ An","lat":10.9068,"lng":106.7694}]}` → 422 `UNPROCESSABLE_ENTITY`
- **Lý do:** quyết định Q5; khung cũ nhận cả Biên Hòa.

## C9. `/health` (ngoài `/api/v1`)

- **Trường:** thêm `dataSource`: `"memory"` hoặc `"mongo"`, là nguồn **đang dùng thật**.
- **Ví dụ:** `GET /health` → `{"status":"ok","dataSource":"memory"}`
- **Quy tắc kèm theo:** không dùng được MongoDB thì API cảnh báo trong log và chạy bằng dữ liệu memory.
- **Lý do:** trước khi demo cần biết API có đang chạy phương án dự phòng không.
