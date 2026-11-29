# Thay đổi so với API Contract v0.3 (đầu vào cho v0.4)

Nhánh `fix/pa4-integration`. Chưa liệt kê ở đây nghĩa là giữ nguyên theo v0.3. Ví dụ lấy từ API chạy với dữ liệu seed trong memory.

**Trạng thái (29/11/2026):** bản nháp v0.4 trên Google Docs đã có C1 đến C9. Chưa có trong v0.4: **C10** và phần mới của **C7** (đi bộ dùng dịch vụ foot, công thức Metro, điều kiện ghi cache). **C11** (đợt 5) cũng chưa có trong v0.4. Trường `source` của mỗi phương tiện đã có trong Contract (mục 3.3).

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
- **Quy tắc:** nguồn chính là `packages/geo-data/catalog.json` (31 địa điểm và 14 ga Metro số 1), trong phạm vi C8; Mapbox chỉ bổ sung khi có token; OpenStreetMap xem C12. Tìm theo tên, bí danh, địa chỉ, có hoặc không dấu, khớp từ đầu một từ; nhiều từ thì mỗi từ khớp đầu một từ của tên, không cần đúng thứ tự; tối đa 8 kết quả, khớp tên đứng trước khớp địa chỉ. Ga hiển thị là "Ga <tên>" và tìm được cả khi thiếu chữ "ga".
- **Ví dụ:** `?q=phuoc long` → `[{"name":"Ga Phước Long","address":"Đường Võ Nguyên Giáp, Phường Thủ Đức","lat":10.8210255,"lng":106.758185}]`
- **Lý do:** v0.3 ghi Mapbox; demo cần chạy không cần token (Q4).

## C7. Thời gian di chuyển

- **Endpoint:** mọi response có `commutes`
- **Trường:** không đổi.
- **Quy tắc:**
  - Xe máy: quãng đường **routing đường bộ** ở 24 km/h, tối thiểu 3 phút (không dùng thời gian ô tô của OSRM). Đi bộ: quãng đường **routing đi bộ** (dịch vụ foot) ở 4,8 km/h, **tối thiểu 3 phút** (cả routed, ước tính và giá trị đọc từ cache; áp cho cả commute và endpoint route). Mỗi giá trị có `source` riêng, nên một cặp có thể xe máy là `routing` còn đi bộ là `estimate`.
  - Khi routing không có kết quả hoặc lỗi: ước tính trên **đường đi bằng 1,35 lần đường chim bay**, cùng tốc độ và mức sàn; `motorbike.km` là khoảng cách đã nhân hệ số; `source: "estimate"`. `distanceKm` vẫn là đường chim bay.
  - Xe buýt luôn ước tính: 1,35 lần đường chim bay, 15 km/h + 8 phút chờ.
  - Metro: đủ 14 ga, mỗi đầu cách ga không quá 1,3 km đường chim bay, hai ga phải khác nhau; `station` là ga **lên**. `minutes` = đi bộ đến ga lên và từ ga xuống (**luôn ước tính**: 1,35 lần chim bay ở 4,8 km/h, không có mức tối thiểu) + 5 phút chờ + thời gian tàu (tổng các đoạn thẳng giữa hai ga liền nhau theo thứ tự tuyến, 40 km/h, cộng 0,5 phút mỗi ga đi qua). Các số này là giả định, không lấy từ lịch vận hành. Không có phương án thì `minutes`, `station` là `null`. `source` luôn `estimate`.
  - Xe buýt và Metro được **tính lại ở mọi lượt tính mới**, kể cả khi xe máy và đi bộ lấy từ `commuteCache`. `GET /searches/:id` vẫn trả snapshot, không tính lại.
  - `commuteCache` (mục 5): chỉ lưu khi **cả** xe máy và đi bộ đều từ routing. `busMin`, `busRoute`, `metroMin`, `metroStation` ghi `null` và bị bỏ qua khi đọc. Không lưu hình tuyến đường.
- **Ví dụ:** phòng 24 Võ Văn Ngân, điểm đến Ga Phước Long → `{"destinationName":"Ga Phước Long","distanceKm":3.3,"motorbike":{"minutes":11,"km":4.5,"source":"estimate","fromCache":false},"walking":{"minutes":56,"source":"estimate","fromCache":false},"bus":{"minutes":26,"route":"93","source":"estimate"},"metro":{"available":true,"minutes":24,"station":"Thủ Đức","source":"estimate"}}`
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

## C10. Tuyến đường từ một phòng đến một điểm

- **Endpoint:** `GET /api/v1/rooms/:roomId/route?lat=&lng=&mode=motorbike|walking` (mới). Cả ba tham số bắt buộc.
- **Trường trả về:** `distanceKm` (number, 1 chữ số thập phân), `minutes` (integer), `source` (`routing` hoặc `estimate`), `geometry` (mảng `[lat, lng]`, ít nhất 2 điểm).
- **Quy tắc:** `minutes` tính theo tốc độ ở C7 (xe máy tối thiểu 3 phút). Khi routing không cấu hình hoặc lỗi vẫn trả **200**: `geometry` là đoạn thẳng giữa hai điểm, `distanceKm` bằng 1,35 lần đoạn đó, `source: "estimate"`. Không lưu cache. Có routing thì đầu và cuối của `geometry` nằm trên đường gần nhất, có thể lệch một chút so với phòng và điểm đến.
- **Lỗi:** 400 `VALIDATION_ERROR` (thiếu, sai kiểu, ngoài miền, lặp tham số, `mode` lạ); 404 phòng không tồn tại hoặc `REMOVED`; 410 `ROOM_RENTED`; 422 điểm đến ngoài TP.HCM (C8).
- **Ví dụ (không có routing):** `GET /api/v1/rooms/65f0c0de0000000000000001/route?lat=10.7721&lng=106.6604&mode=motorbike` → `{"distanceKm":1,"minutes":3,"source":"estimate","geometry":[[10.7742,106.6665],[10.7721,106.6604]]}`
- **Lý do:** bản đồ cần vẽ tuyến đường; kết quả tìm kiếm không chứa hình tuyến.

## C11. Tuyến Metro trong endpoint tuyến đường

- **Endpoint:** `GET /api/v1/rooms/:roomId/route` (C10) nhận thêm `mode=metro`. Kiểm tra tham số và các lỗi 400, 404, 410, 422 (ngoài TP.HCM) giữ như C10.
- **Trường trả về:** `distanceKm`, `minutes`, `source` (luôn `"estimate"`), `geometry` (ghép hình của ba chặng) và `legs` (chỉ có khi `mode=metro`): đúng 3 phần tử theo thứ tự `walk`, `train`, `walk`, mỗi phần tử `{ type: "walk"|"train", from: { name, lat, lng }, to: { name, lat, lng }, minutes, geometry: [[lat, lng], ...] }`. `name` là tên phòng hoặc `"Ga <tên>"`; `to.name` của chặng cuối là `null` (điểm đến, vì request chỉ gửi tọa độ).
- **Quy tắc:** cùng cách chọn ga và cùng công thức với Metro của commute (C7). Hai chặng đi bộ **luôn ước tính** (1,35 lần đường chim bay ở 4,8 km/h, **không có mức tối thiểu**), nên `minutes` của endpoint **luôn bằng** `commutes[].metro.minutes` của cùng phòng và điểm đến (với lượt tìm được tính theo quy tắc này; snapshot lưu trước đó giữ số cũ). Ba chặng là số nguyên cộng đúng bằng `minutes`; chặng `train` gồm cả 5 phút chờ. Routing chỉ quyết định **hình vẽ** của chặng đi bộ: dùng tuyến của dịch vụ foot khi tuyến dài không quá 2,5 lần đường chim bay, còn lại là đoạn thẳng. Chặng tàu là đường gấp khúc qua các ga theo thứ tự đi. `distanceKm` = hai đoạn đi bộ ước tính (1,35 lần chim bay) + tổng các đoạn thẳng giữa các ga.
- **Lỗi mới:** 422 `METRO_NOT_AVAILABLE` khi một đầu cách ga gần nhất hơn 1,3 km, hoặc hai đầu cùng một ga. Ví dụ → `{"error":{"code":"METRO_NOT_AVAILABLE","message":"No Metro trip for this pair: each end must be within 1.3 km of a station, and the two stations must differ"}}`
- **Ví dụ (không có routing):** `GET /api/v1/rooms/65f0c0de0000000000000005/route?lat=10.8210255&lng=106.758185&mode=metro` → `{"distanceKm":4.3,"minutes":24,"source":"estimate","geometry":[[10.85,106.765],[10.8460086,106.7715498],[10.8460086,106.7715498],[10.8322338,106.7637895],[10.8210255,106.758185],[10.8210255,106.758185],[10.8210255,106.758185]],"legs":[{"type":"walk","from":{"name":"Phòng rộng gần Làng Đại học","lat":10.85,"lng":106.765},"to":{"name":"Ga Thủ Đức","lat":10.8460086,"lng":106.7715498},"minutes":14,"geometry":[[10.85,106.765],[10.8460086,106.7715498]]},{"type":"train","from":{"name":"Ga Thủ Đức","lat":10.8460086,"lng":106.7715498},"to":{"name":"Ga Phước Long","lat":10.8210255,"lng":106.758185},"minutes":10,"geometry":[[10.8460086,106.7715498],[10.8322338,106.7637895],[10.8210255,106.758185]]},{"type":"walk","from":{"name":"Ga Phước Long","lat":10.8210255,"lng":106.758185},"to":{"name":null,"lat":10.8210255,"lng":106.758185},"minutes":0,"geometry":[[10.8210255,106.758185],[10.8210255,106.758185]]}]}`
- **Lý do:** bản đồ cần vẽ chặng đi bộ, chặng tàu và hai ga lên, xuống.

## C12. Tìm địa điểm ngoài catalog

- **Endpoint:** `GET /api/v1/places/suggest?q=&external=`
- **Trường:** tham số mới `external`: `"true"` hoặc `"false"`, tùy chọn, mặc định `false`; giá trị khác → 400. Response không đổi (`{ name, address, lat, lng }`).
- **Quy tắc:** `external=true` tìm thêm trên Nominatim (OpenStreetMap), không cần key: `countrycodes=vn`, khung TP.HCM cũ với `bounded=1`, tối đa 8 kết quả, User-Agent `Homie-PA4/0.1`, tối đa 1 request/giây cho cả API, timeout 3 giây, cache trong bộ nhớ theo câu tìm. Lỗi hoặc quá giờ thì bỏ qua, vẫn trả 200. Kết quả ngoài địa giới C8 bị loại. Catalog đứng trước; bỏ kết quả trùng tên (tên là mã của điểm đến trên web) hoặc cách dưới 150 m với tên chứa nhau; tổng tối đa 8. Tên cắt ở 200 ký tự, địa chỉ ở 300.
- **Client:** chỉ gửi `external=true` khi người dùng **bấm tìm**, không gửi theo từng phím gõ: [chính sách Nominatim](https://operations.osmfoundation.org/policies/nominatim/) cấm auto-complete. Khi hiện kết quả tìm trên bản đồ, ghi công "© OpenStreetMap contributors".
- **Cấu hình:** `NOMINATIM_URL` (để trống: máy chủ công cộng; `off`: chỉ dùng catalog).
- **Ví dụ:** `?q=Đầm Sen` → `[]`; `?q=Đầm Sen&external=true` → `[{"name":"Đầm Sen","address":"Hòa Bình, Khu phố 6, Phường Bình Thới, Thành phố Hồ Chí Minh, 72622, Việt Nam","lat":10.768,"lng":106.6398}]` (rút gọn tọa độ, trả lời ngày 29/11/2026).
- **Lý do:** địa điểm ngoài 31 nơi và 14 ga trước đây không tìm được.

