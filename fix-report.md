# Homie: báo cáo sửa lỗi tích hợp PA4

Nhánh `fix/pa4-integration`, tạo từ `feat/homie-demo-database` (`b11470f`). Chưa push, chưa merge. Không đổi `packages/geo-data` (dữ liệu của Thi); repo không có thư mục `docs`.

So với `origin/main` (`525e784`): **hơn 33 commit, kém 0**, gồm 2 commit của Thi và 31 commit của đợt sửa (tính cả commit đưa file này vào repo). `diagnosis-report.md` không commit. **Mục "Đợt 5 và 6" là mới nhất; mục 0 là đợt 4 và các mục 1 đến 5 là các đợt trước. Chỗ nào khác nhau thì đợt mới hơn đúng.**

## Đợt 5 và 6: Metro trên bản đồ, giới hạn routing

### Đợt 5
- Bản đồ phòng và so sánh vẽ Metro số 1 và 14 ga; nút "Metro" chỉ hiện khi commute có Metro; `mode=metro` trả 3 chặng (C11). Commit `d4dba47`, `7aaab55`, `e757b0a` (gửi routing tuần tự).
- `apps/api/.env`: đặt `ROUTING_URL` và `ROUTING_FOOT_URL` tới FOSSGIS.
- Kiểm thật phát hiện: `table` đi bộ quá 4 giây rồi có 429; ô Metro 34 phút nhưng tuyến 140 phút.

### Đợt 6
- **Metro:** hai đoạn đi bộ luôn ước tính, commute và endpoint dùng chung một công thức nên số phút bằng nhau.
- **Đi bộ:** tối thiểu 3 phút; đoạn đi bộ trong Metro không có mức tối thiểu.
- **Hình đoạn đi bộ của Metro:** chỉ theo tuyến foot khi tuyến dài không quá 2,5 lần đường chim bay.
- **Ca UIT 115 phút:** hai đầu gắn đúng đường (0 m, 7 m), tọa độ không đảo; mạng đường đi bộ của máy chủ thiếu lối nối gần ga, nên tuyến vòng khoảng 8 km, quay về cách điểm xuất phát chừng 90 m mới sang phía UIT (tổng 9,19 km cho 0,51 km đường thẳng). Chưa xác định phần tử OSM nào thiếu.
- **Giới hạn routing:** mỗi lượt tìm tối đa 2 request `table`; timeout và thời gian chờ 12 giây; lỗi hay quá giờ thì dùng ước tính.
- Commit: `7e3c04b` (mục 1, 1b, 2), `dee42b1` (mục 3), và commit tài liệu.

### Đã kiểm (đợt 6)
- typecheck, lint, test (API 467, web 53), build cả hai: pass.
- Thật, API mới khởi động, 3 phòng: 1 điểm đến 11,0 giây, 3 điểm đến 10,8 giây; cả hai ca routed 3/3 phòng cho xe máy và đi bộ, 0 lần 429, 0 cảnh báo.
- Metro: ô và tuyến đều 34 phút (UIT) và 24 phút (Ga Phước Long). UIT: đi bộ 14, tàu 11, đi bộ 9 phút; đoạn cuối vẽ thẳng.

### Chưa kiểm hoặc còn hạn chế
- Lượt tìm nhiều phòng trên máy chủ thật: một `table` chỉ chứa 100 tọa độ nên chỉ routed 97 đến 99 phòng gần nhất; cỡ 100 tọa độ chưa thử trên FOSSGIS.
- Ở chế độ dev, React StrictMode gửi hai lượt tìm; lượt sau phải chờ và có thể ra ước tính (chưa đo).
- C11 đã được sửa cho khớp C7 (commit `e36c8d9`): đi bộ trong Metro luôn ước tính, số phút luôn bằng `metro.minutes` của commute.

## 0. Đợt 4: bản đồ thật, thời gian di chuyển, 114 phòng

### Đã đổi
- **Dữ liệu:** memory mode, `npm run seed` và lần tự seed database demo trống dùng 114 phòng (12 mẫu còn trống, 1 đã thuê, 1 đã gỡ, 100 mở rộng). Fixture HM-29 không đổi.
- **Routing:** lấy cả hình tuyến; dịch vụ đi bộ riêng (`ROUTING_FOOT_URL`); giãn request (`ROUTING_MIN_INTERVAL_MS`, mặc định 1 giây); một lượt tính dùng dịch vụ `table` thay vì mỗi phòng một request.
- **Thời gian:** xe máy theo đường bộ routed ở 24 km/h, tối thiểu 3 phút; đi bộ theo đường đi bộ routed ở 4,8 km/h; ước tính 1,35 lần đường chim bay khi không có routing.
- **Metro:** đi bộ đến và rời ga, 5 phút chờ, thời gian tàu cộng theo thứ tự ga (40 km/h, 0,5 phút mỗi ga đi qua). Đây là giả định.
- **Endpoint mới:** `GET /api/v1/rooms/:roomId/route` (C10). Không cần C11: Contract v0.4 nháp đã có `source`.
- **Web:** Leaflet trên tile OpenStreetMap thay bản đồ SVG; nhãn "ước tính"; đã xóa SVG, `mapGeo`, `mapLayers`, `lib/geo.ts`.

### Commit
`32021c3` dữ liệu; `5ec7d9d` routing, thời gian, Metro; `af9af08` endpoint route và tài liệu; `5fbbc19` dependency Leaflet; `4434b95` dependency test (jsdom, Testing Library); `26e4417` bản đồ web; `69a3ffb` số phút trong kịch bản tổng duyệt.

### Đã kiểm
- typecheck, lint, `format:check`, build cả hai: pass. Test API 448/448, web 49/49. Unit test không gọi mạng.
- Bản API đã build khởi động được, trả 112 phòng còn trống.
- `check:queries` (parser dự phòng) pass. Ba câu trên 114 phòng:

| Câu | Kết quả |
|---|---|
| phòng từ 3 đến 5 triệu ở quận 10 | 10 phòng (3,0 đến 5,0 triệu) |
| phòng dưới 4 triệu có máy lạnh | 18 phòng (2,2 đến 4,0 triệu) |
| phòng dưới 4 triệu gần ĐH Bách Khoa, Phân tích | 41 phòng, 3 near match (4,2; 4,2; 4,3 triệu; gần hơn 20, 19, 17 phút) |

Số near match ở trên đo trước khi đổi công thức Metro; Metro không dùng để chấm điểm.
- Số phòng có Metro không đổi so với trước: UIT 28, Tao Đàn 25, ga Phước Long 34, ga Bến Thành 25 (trên 112).
- **Một request thật** tới `https://routing.openstreetmap.de/routed-car`, ga Bến Thành → UIT: 752 ms, 21,17 km, 445 điểm; OSRM báo 23,9 phút ô tô, Homie tính 53 phút xe máy. Ước tính dự phòng: 21,33 km, 53 phút (đường chim bay 15,80 km).
- Chrome desktop, tile OSM thật. Với **OSRM giả trên máy**: tuyến routed, đổi xe máy và đi bộ, bản đồ nhỏ, hộp thoại phòng và so sánh, chọn phòng bằng điểm trên bản đồ, route lỗi rồi "Thử lại", tile lỗi (giả lập bằng sự kiện), phím Escape, bản đồ nhỏ không có điểm nhận focus, không còn điểm bị chú thích hay nút zoom che. Không cấu hình routing: đường nét đứt, thông báo, nhãn "ước tính". Lượt tìm lại không gửi thêm request `table`.

### Chưa kiểm
- Dịch vụ **đi bộ** (`routed-foot`) và dịch vụ **`table`** trên máy chủ thật. Tìm kiếm phụ thuộc `table`; nếu máy chủ không hỗ trợ thì kết quả là ước tính.
- Trang chính sách đầy đủ của FOSSGIS (tiếng Đức, chặn truy cập tự động).
- Atlas, `test:mongo`, `test:mongo:demo`, Gemini, Mapbox.
- Mobile, bấm nút zoom và căn giữa có đo kết quả, điều hướng hộp thoại hoàn toàn bằng bàn phím, bản web build chạy trên trình duyệt.

### Chỗ khác yêu cầu hoặc cần biết
1. Thêm dùng dịch vụ `table` và bộ giãn request (ngoài `route`), vì giới hạn 1 request mỗi giây.
2. `ROUTING_URL` vẫn **mặc định để trống**: không gửi gì ra ngoài cho đến khi bạn cấu hình.
3. Chỉ ghi cache khi cả xe máy và đi bộ đều routed. Entry cũ lấy đi bộ từ đường ô tô; xóa bằng `--clear-commute-cache`. Entry mẫu trong seed (phòng 1 đến ĐH Bách Khoa: 1,9 km, 5 phút) vẫn giữ nên có thể lệch với tuyến vẽ.
4. Endpoint route trả 410 cho phòng đã thuê (giống chi tiết phòng) và 422 cho điểm ngoài TP.HCM.
5. Thêm `jsdom` và Testing Library để test route hook. Bật `skipLibCheck` cho web vì type của react-leaflet 5 trỏ tới đường dẫn mà `@react-leaflet/core` không export.
6. Bundle web tăng từ 434 kB lên 583 kB, Vite cảnh báo quá 500 kB.
7. `react-leaflet` 5 và `@react-leaflet/core` dùng giấy phép Hippocratic 2.1; Leaflet là BSD-2-Clause.
8. Ở chế độ dev, React StrictMode chạy effect hai lần nên một lượt tìm có thể gửi routing hai lần.
9. **Sửa lỗi trong kịch bản demo cũ:** "Phòng yên tĩnh Xô Viết Nghệ Tĩnh" giá 2,9 triệu nên không có trong kết quả "từ 3 đến 5 triệu". Đã thay phòng ở bước 5.

### Câu hỏi mở
1. Chấp nhận giấy phép Hippocratic 2.1 của react-leaflet, hay chuyển sang dùng Leaflet trực tiếp?
2. Demo có dùng máy chủ công cộng FOSSGIS không? Nếu có, bạn đọc chính sách đầy đủ và cho phép chạy thử `routed-foot` và `table`.
3. Số giả định của Metro (40 km/h, 0,5 phút mỗi ga, 5 phút chờ) có cần thay bằng số từ lịch vận hành không?

## 1. Kiểm tra cuối

| Lệnh | Kết quả |
|---|---|
| `npm run typecheck`, `lint`, `build` | Pass |
| `npm test` | API 421/421, web 36/36 (trước đó: API 267, web không có test) |
| `format:check` api, web | Pass (trước đó web fail) |
| `check:queries` (parser dự phòng) | 6 câu và câu vô nghĩa đều pass |
| `test:mongo`, `test:mongo:demo` | **Chưa chạy được** (không có connection string). Cả hai đã báo rõ biến thiếu |
| Gemini, Atlas, OSRM, Mapbox thật | **Chưa kiểm chứng**. Gemini chỉ thử bằng client giả và `fetch` giả |

## 2. Trước và sau

### Câu tìm kiếm (12 phòng seed, giá theo triệu)

| Câu | Trước | Sau |
|---|---|---|
| phòng trên 3 triệu | trần 3 triệu, 2 phòng (2,7; 2,9) | sàn 3 triệu, 10 phòng (3,2 đến 5,2) |
| phòng dưới 4 triệu có máy lạnh | 7 phòng | 7 phòng (không đổi) |
| phòng từ 3 đến 5 triệu ở quận 10 | 3 phòng, lọt 2,7 | 2 phòng (3,6; 3,8) |
| phòng trọ khoảng 3tr5 gần ĐH Bách Khoa | trần 3,5; 5 phòng; không có điểm đến | 3 đến 4 triệu; 6 phòng; điểm đến ĐH Bách Khoa |
| phong tro duoi 3 trieu | 2 phòng | 2 phòng (không đổi) |
| phòng dưới 4 triệu gần ĐH Bách Khoa | chưa chạy ở đợt chẩn đoán | 8 phòng (2,7 đến 3,9), điểm đến ĐH Bách Khoa (test tự động, cả đường parser dự phòng và Gemini giả) |
| asdfgh qwerty | 422 | 422 `QUERY_NOT_UNDERSTOOD` |
| phòng từ 3 triệu đến 5 triệu | 11 phòng | 9 phòng |
| ... q.bình thạnh không cần máy lạnh | lọc máy lạnh, 1 phòng | 2 phòng |
| phòng ở trọ Nhà Bè | 12 phòng mọi quận | 0 phòng (đúng khu vực) |
| căn hộ ở Tân Phú | 0 phòng | 0 phòng |

### Endpoint

Chạy lại toàn bộ ca của đợt chẩn đoán trên API đã sửa: mã trạng thái giữ nguyên ở mọi ca, trừ điểm Biên Hòa nay trả **422** (trước 201). `GET` snapshot trùng `POST`; không lộ `trustScore`; CORS và proxy đúng như trước. `unavailableRooms`, `summary:null` được kiểm bằng test API chạy trên memory (`room.compare.test.ts`). Các ca tương ứng trên Mongo (HM-29) chưa chạy.

### Gợi ý địa điểm

| `q` | Trước | Sau |
|---|---|---|
| UIT; Tao Đàn; Tao Dan; Phước Long; ga Phước Long | `[]` | Tìm đúng |
| Đại học Bách Khoa; HCMUT | `[]` | ĐH Bách Khoa (HCMUT còn ra HCMUTE) |
| Bến Thành | `[]` | 5 kết quả, đầu là Ga Bến Thành và Chợ Bến Thành |
| xyzqwe123 | `[]` | `[]`, 200 |
| Hà Nội | `[]` | 4 kết quả vì địa chỉ có "Xa lộ Hà Nội" (khớp địa chỉ) |

### Metro

12 phòng seed, PUT hai lần cho cùng kết quả và khớp phép tự tính bằng 14 ga:

| Điểm đến | Số phòng có Metro: trước → sau | 112 phòng: trước → sau |
|---|---|---|
| UIT | 0 → 4 | 0 → 28 |
| Tao Đàn | 2 → 3 | 11 → 25 |
| ga Phước Long | 0 → 4 | 0 → 34 |
| ga Bến Thành | không đo | 11 → 25 |

Ca nhanh theo phòng (`available`/`minutes`, nằm trong `metro.cases.test.ts`):

| Phòng | UIT | Tao Đàn | ga Phước Long |
|---|---|---|---|
| #4 | có/52 | có/37 | có/31 |
| #12 | có/53 | có/37 | có/32 |
| #5 | có/33 | có/50 | có/24 |
| #11 | có/57 | không (cùng ga) | có/36 |
| #1 | không | không | không |

Lỗi cache: test dùng routing giả ghi cache, sửa bản ghi thành Metro cũ (`null` và `99`), rồi tính lại. Trước: trả giá trị cũ. Sau: tính mới (`Thủ Đức`, 24 phút), thời gian xe máy vẫn từ cache.

### Giao diện (Chrome desktop, memory mode)

Đã thao tác và thấy đạt: ô trống tìm được 12 phòng, không chạy câu mẫu; chip điểm đến tự điền từ câu; thêm UIT, Tao Đàn; điểm thứ 4 bị từ chối kèm thông báo; đổi ưu tiên; Phân tích; "So sánh 3 phòng này" mở đúng 3 cột; so sánh 4 phòng, phòng thứ 5 bị chặn; còn dưới 2 phòng thì hiện trạng thái rỗng; trang chi tiết chỉ có dữ liệu API, Metro theo từng điểm; xóa điểm đến gửi PUT với danh sách còn lại; bản đồ dùng tên ga trong catalog; thêm chip "Máy lạnh" vẫn giữ "căn hộ"; "Bỏ bớt bộ lọc" xóa bộ lọc; chip đã xóa không tự thêm lại; câu vô nghĩa và phòng đã thuê hiện đúng thông báo; console không có lỗi ở các lần đọc.

`unavailableRooms` trên UI được kiểm bằng cách sửa response ngay trong trình duyệt (memory mode không đổi trạng thái phòng được); khi chỉ còn 1 cột, cột rộng 420 px. Chưa kiểm: mobile, UI khi API bị tắt, bản build production. Component React chưa có test tự động.

**Cách kiểm lại bằng tay các lỗi không có test tự động** (đã làm và đạt):

| Mã | Thao tác | Kết quả đúng |
|---|---|---|
| B16 | Chọn 2 phòng giá trên 3 triệu để so sánh, tìm `phòng dưới 3 triệu` | Thông báo "Đã bỏ 2 phòng khỏi so sánh..." |
| B17 | Mở `/tim-phong?q=phòng có máy lạnh&destination=xyzqwe` | Vẫn có 11 phòng, thông báo chưa tìm thấy điểm đến |
| B20 | Đặt điểm đến ở trang chủ, bấm Tìm phòng | Chip còn nguyên ở trang kết quả |
| B23 | Tải trang chủ, tải lại, xem Network | Lần sau chỉ có `GET /searches/:id`, không có `POST` |

### Ba sửa đổi bổ sung

Đo bằng cùng một script trên API chạy memory (12 phòng seed đang trống), trước và sau ba commit.

**1. Giá trong request thắng giá trong câu** (`59f3b19`)

| Request | `parsed` trước | `parsed` sau |
|---|---|---|
| "phòng dưới 3 triệu" + `budget` 4.000.000 | `budget` 3.000.000 | `budget` 4.000.000 |
| "phòng dưới 3 triệu" + `priceRange.max` 4.000.000 | `budget` 3.000.000 | `budget` 4.000.000 |
| "phòng trên 3 triệu" + `priceRange.min` 2.000.000 | sàn 3.000.000 | sàn 2.000.000 |
| "phòng dưới 3 triệu" + `priceRange.min` 3.500.000 | trần 3.000.000, không có sàn | sàn 3.500.000, `budget` null (trần trong câu mâu thuẫn nên bị bỏ) |
| chỉ `budget` 4.000.000 | `budget` null | `budget` 4.000.000 |
| chỉ câu "phòng dưới 3 triệu" | 3.000.000 | 3.000.000 (không đổi) |

Danh sách phòng ở cả sáu ca **không đổi**: bộ lọc trước đó đã dùng giá của request, chỉ `parsed` trả sai. Với ví dụ đầu: 8 phòng, từ 2,7 đến 3,9 triệu.

Kéo theo trên web: tìm không điều kiện gửi `budget` = 1 tỷ, nên web coi giá trị này là không giới hạn (không hiện chip giá, không điền vào ô ngân sách).

**2. Ô "Ngân sách tối đa"** (`1d91d00`)

| Tình huống | Trước | Sau |
|---|---|---|
| Tìm câu mới có giá khác | Giữ giá trị của lượt đầu | Cập nhật theo câu mới (đã xem: 5.000.000 → 4.000.000) |
| Gõ tay 3.500.000, bấm chip "Máy lạnh" | Giữ | Giữ |
| Sau đó bấm Phân tích | Gửi giá trị trong ô, chip giá có thể ghi số khác | Gửi `budget` 3.500.000, chip ghi "Đến 3,5 triệu" |
| Gõ tay rồi tải lại trang | Giữ | Giữ (3.300.000) |
| Tìm câu mới sau khi đã gõ tay | Giữ số gõ tay | Theo câu mới (từ trang chủ: 3.300.000 → 3.000.000) |

Cột "Sau" đã thao tác trên Chrome, trừ ca "tìm câu mới sau khi gõ tay" ngay trên trang kết quả: ca đó kiểm qua trang chủ và test. Cột "Trước" suy từ code cũ. Quy tắc có 6 test trong `priorityBudget.test.ts`; phần nối vào hook chưa có test tự động.

**3. Ước lượng có hệ số 1,35 và sàn 3 phút** (`0fb2454`)

| Ca | Xe máy trước → sau | Đi bộ trước → sau |
|---|---|---|
| Đường chim bay 4,6 km (đến UIT) | 4,6 km, 12 phút → 6,3 km, 16 phút | 58 → 78 phút |
| Đường chim bay 20 km (đến UIT) | 20 km, 50 phút → 26,9 km, 67 phút | 250 → 337 phút |
| 24 Võ Văn Ngân → ga Phước Long (3,3 km) | 3,3 km, 8 phút → 4,5 km, 11 phút | 41 → 56 phút |
| Phòng gần Bách Khoa nhất (trần 4 triệu) | thấp nhất 2 phút → 3 phút | |

Xe buýt, Metro và thời gian lấy từ cache routing không đổi. Điểm Phân tích đổi theo: với trần 3 đến 5 triệu và 3 điểm đến, top 5 từ 74, 74, 71, 69, 65 thành 70, 68, 66, 64, 59, phòng thứ 5 cũng khác.

`estimator.ts` và `fixture-room.ts` giống hệt bản trước `43721d6`, nên tọa độ fixture HM-29 đã về cũ và **không cần seed lại `homie_test`**.

## 3. Lỗi đã sửa

| Mã | Commit | Ghi chú |
|---|---|---|
| B01 | `62af0a0` | |
| B02 | `5aa9a92` | Phần code: TLS, thông báo lỗi, dự phòng memory. **Kết nối Atlas thật chưa kiểm chứng** |
| B03, B04 | `af505ab` | |
| B05 | `3f4e3fb`, `3432641` | |
| B06, B07 | `3f4e3fb` | |
| B08 | `3f4e3fb` | Đã có log đường parser và thời gian. Gemini thật cần key |
| B09 | `bfe3621` | Mặc định `gemini-3.5-flash-lite` theo tài liệu; **chưa gọi thử** |
| B10, B11, B12, B13 | `3432641` | |
| B14 | `fdbb82e`, `3432641` | |
| B15 đến B20 | `3432641` | B19 là Q7 |
| B21 | `3432641`, `fe6831d` | Còn một phần, xem mục 4 |
| B22 | `35d424b` | Ranh xấp xỉ |
| B23 | `3432641` | Một lượt browse cho mỗi phiên tab |
| B24 | `3f4e3fb` | |
| B25 | `5aa9a92`, `a89c28f` | |
| B27 | `a89c28f` | |
| Ước lượng khi OSRM lỗi | `43721d6`, rồi `0fb2454` | `0fb2454` đưa công thức về bản cũ (hệ số 1,35) theo yêu cầu sau |
| Giá trong request thắng giá trong câu (C2); khớp kỳ vọng SR05 | `59f3b19` | |
| Ô "Ngân sách tối đa" theo từng câu tìm mới | `1d91d00` | |
| Cột so sánh giãn khi còn 1 phòng (mới phát hiện) | `fe6831d` | |
| Test schema Mongo; tài liệu | `2be6122`, `993c50c` | |

## 4. Chưa sửa

| Mục | Lý do |
|---|---|
| B26: Node `v24.11.0` thấp hơn `>=24.22.3` | Phải nâng cấp trên máy bạn |
| B21 (phần còn lại): chip Giá, Khu vực, Diện tích, Tiện nghi ở trang chủ chỉ mở bảng lọc | Cần thiết kế cách chọn giá trị; không chặn demo |
| Dữ liệu còn cách gọi địa chỉ cũ | Theo Q5, chỉ liệt kê (mục 8) |
| Chữ trên bản đồ minh họa vẫn ghi quận cũ, "TP. Thủ Đức" | Hình trang trí, chưa đổi |

## 5. Chỗ làm khác yêu cầu, và lý do

1. **Tên database demo.** Bạn viết `homie_demo` và `homie_test`. Trong repo, `homie_demo` là **tài khoản** Atlas, còn dữ liệu demo của Thi nằm ở database `homie`. Tôi để mặc định `homie`, cho đổi bằng `HOMIE_DEMO_DB_NAME` (`homie`, `homie_demo`, `homie_demo_preview`). Test luôn dùng `homie_test`.
2. **Chưa xóa `commuteCache`** (chưa có Atlas). Đã có lệnh, chỉ cho database demo, có dry-run. Việc xóa không còn bắt buộc cho Metro vì giá trị cũ bị bỏ qua.
3. **Sàn 3 phút chỉ áp cho xe máy.** Yêu cầu ghi "xe máy và đi bộ" kèm "như bản trước `estimator.ts`". Bản trước chỉ có sàn cho xe máy, đi bộ chỉ có hệ số 1,35; tôi làm theo bản trước.
4. **"khoảng X" = X ± 500.000** là quy tắc tôi chọn; bạn chưa quy định.
5. Dùng lại `priceRange`; request chỉ nhận `{min,max}`, hai đầu luôn tính cả giá trị biên.
6. Ngoài `parsed.destinations`, backend còn **tự áp** địa điểm khi request không gửi `destinations`. Thêm `parsed.minArea`.
7. Hộp "Thêm phòng từ đã lưu" dùng danh sách phòng giả cứng; tôi đổi thành chọn từ lượt tìm hiện tại.
8. API chuyển sang memory cả khi `DATA_SOURCE=mongo` thiếu URI. Riêng lỗi sai đích seed (`homie_test` có phòng lạ) vẫn dừng.
9. Gemini thử lại một lần cho lỗi 5xx và mất kết nối; không thử lại khi timeout hoặc hết quota.
10. `3432641` là commit lớn: các sửa đổi giao diện phụ thuộc nhau, tách ra sẽ có commit không build được. Thứ tự: Q5 làm sau nhóm giao diện, Q7 làm chung với nhóm đó.
11. CONTRIBUTING yêu cầu file dùng chung đi PR riêng; nhánh này có sửa `package-lock.json` và `apps/web/package.json` (thêm Vitest cho web).
12. Đã đổi `GEMINI_MODEL` trong `apps/api/.env` trên máy bạn (file không commit, chưa có key).
13. `parsed.budget` và `parsed.priceRange` nay là giá lượt tìm thực sự dùng, không còn thuần là nội dung đọc từ câu. `district`, `amenities`, `roomType`, `minArea` vẫn là nội dung đọc từ câu. Trước đây tôi ghi hành vi cũ là "đúng Contract §4.1"; điều đợt chẩn đoán ghi được là §4.1 định nghĩa `budget` là ngân sách tối đa. Quy tắc request thắng câu được ghi ở C2 của `CONTRACT_CHANGES.md`.
14. Ô ngân sách: câu mới không có giá trần (ví dụ "phòng trên 3 triệu") làm ô trống, và nút Phân tích tắt đến khi nhập số. Bấm tìm lại đúng câu cũ không bỏ giá trị gõ tay. Khi ô chưa bị sửa tay, nó cũng theo giá của chip lọc.

## 6. Việc cần Duyên làm

Ghi key và connection string thẳng vào `apps/api/.env`. Không dán vào chat, không commit. Các lệnh chạy ở thư mục gốc.

### A. Gemini
1. Tạo API key trong Google AI Studio.
2. Điền `GEMINI_API_KEY=`.
3. `npm.cmd run gemini:models -w @homie/api`. Chọn model ghi "JSON ok, prices right" và đủ nhanh, điền vào `GEMINI_MODEL`.
4. `npm.cmd run check:queries -w @homie/api`. Đạt khi mọi dòng là `PASS [gemini, ...]`. Dòng `FAIL [rules...]` nghĩa là Gemini lỗi và đã rơi về dự phòng.
5. Đặt `LOG_LEVEL=debug`, chạy API, tìm một câu: log phải có `"parser":"gemini"` và `ms`. So sánh 2 phòng sau khi Phân tích: phải có đoạn nhận xét.
6. Báo tôi kết quả bước 3 và 4 (không kèm key).

### B. Atlas, thử trên `homie_demo_preview`
1. Xin Thi connection string `mongodb+srv://` của tài khoản đọc ghi được `homie_demo_preview`.
2. Trên Atlas: Network Access → thêm IP máy bạn (bạn hoặc người quản trị tự làm).
3. Điền `HOMIE_DEMO_PREVIEW_MONGODB_URI=` (mật khẩu percent-encode).
4. `npm.cmd run seed -w @homie/api -- --demo-expanded --target=homie_demo_preview --dry-run`
5. Chạy lại không có `--dry-run`, **hai lần**. Lần hai phải báo chèn 0.
6. Điền `HOMIE_DEMO_DB_NAME=homie_demo_preview`, chạy `npm.cmd run dev:demo`.
7. Mở `http://127.0.0.1:3000/health`: phải là `"dataSource":"mongo"`. Nếu là `memory`, xem dòng log `MONGODB IS NOT IN USE`.
8. `npm.cmd run test:mongo:demo -w @homie/api` (tạo rồi xóa một lượt tìm).
9. Cache cũ: `npm.cmd run seed -w @homie/api -- --clear-commute-cache --target=homie_demo_preview --dry-run`, xem số lượng, rồi chạy không có `--dry-run`.

### C. Database test
1. Điền `MONGODB_TEST_URI=` bằng tài khoản đọc ghi `homie_test` (`homie_hm29_test`).
2. `npm.cmd run test:mongo -w @homie/api`. Lệnh này ghi và reset `homie_test`.

### D. Database demo `homie` (chỉ sau khi B đạt)
1. Điền `HOMIE_DEMO_MONGODB_URI=` (tài khoản `homie_demo`), để trống `HOMIE_DEMO_DB_NAME`.
2. Dry-run rồi seed: lệnh ở B4, B5 với `--target=homie`.
3. Dry-run rồi xóa cache: lệnh ở B9 với `--target=homie`. Đây là database chung, nên báo cả nhóm trước.
4. `npm.cmd run dev:demo`, kiểm `/health`, chạy kịch bản demo.

### E. Còn lại
1. Nâng Node lên 24.22.3 trở lên (nhánh 24), chạy lại `npm.cmd ci`.
2. `git push -u origin fix/pa4-integration`, mở PR theo CONTRIBUTING. Nhánh chứa cả 2 commit của Thi chưa có trong `main`: thống nhất với Thi mở PR vào `main` hay vào `feat/homie-demo-database`. CONTRIBUTING dùng squash merge.
3. Cập nhật Contract v0.4 và Test Cases từ `CONTRACT_CHANGES.md`.
4. Gửi Thi danh sách ở mục 8.

## 7. Cần bạn chốt thêm
1. Database demo là `homie` hay `homie_demo`?
2. "khoảng X" có đúng là ± 500.000 không?
3. Đi bộ có cần sàn 3 phút không? Hiện không có, như bản cũ.
4. Câu mới không có giá trần thì ô ngân sách để trống (hiện tại) hay giữ số cũ?

## Kịch bản demo

**Chuẩn bị.** Hai cửa sổ PowerShell ở thư mục gốc:

```powershell
npm.cmd run dev:demo     # Atlas; dự phòng: npm.cmd run dev:api (memory)
npm.cmd run dev:web
```

Mở `http://127.0.0.1:3000/health` để biết `dataSource`. Mở `http://127.0.0.1:5173/` bằng cửa sổ ẩn danh mới để không còn điểm đến cũ.

Số phòng và phòng cụ thể dưới đây đúng với memory mode (114 phòng). Số phút Metro không phụ thuộc routing; thời gian xe máy, đi bộ và điểm số khác đi khi có routing hoặc trên Atlas.

1. **Trang chủ → Tìm phòng (analyze false).** Gõ `phòng từ 3 đến 5 triệu gần ĐH Bách Khoa`, Enter. Chỉ ra chip "ĐH Bách Khoa" tự điền, bộ lọc "Từ 3 triệu" và "Đến 5 triệu", danh sách xếp theo giá.
2. **Điểm đến.** "Thêm điểm đến" → "Tìm địa điểm khác" → `UIT`. Làm tương tự với `Tao Đàn`. Bấm thêm điểm thứ tư để thấy thông báo.
3. **Ưu tiên.** Đặt một điểm thành "Ưu tiên cao".
4. **Phân tích (analyze true).** Ô "Ngân sách tối đa" tự điền 5.000.000 từ câu; bấm Phân tích. Chỉ top 3 có điểm.
5. **Chi tiết.** Mở "Phòng gần Văn Thánh Điện Biên Phủ" (3,3 triệu): Metro tới UIT 56 phút và Tao Đàn 40 phút (lên ở ga Công viên Văn Thánh), ghi "ước tính"; tới ĐH Bách Khoa báo chưa có phương án. Mở bản đồ, đổi giữa Xe máy và Đi bộ.
6. **So sánh.** Quay lại, "So sánh 3 phòng này". Xem "Tập trung di chuyển", mở bản đồ, bỏ một phòng, thêm lại bằng "Thêm phòng". Có Gemini thì chỉ đoạn nhận xét.
7. **Hiểu câu.** Tìm `phòng trên 3 triệu`, `phong tro duoi 3 trieu`, rồi `asdfgh qwerty`.

**Khi Atlas trục trặc:** dừng API, chạy `npm.cmd run dev:api`, tải lại trang và tìm lượt mới (lượt tìm cũ không còn).

## 8. Chỗ còn dùng cách gọi địa chỉ cũ (Q5)

Chưa sửa dữ liệu nào. Tên phường mới có trong catalog **chưa được đối chiếu** với danh mục hành chính chính thức.

**`catalog.json`, 12/31 địa điểm:**

| id | Tên và địa chỉ hiện tại |
|---|---|
| `bitexco` | "Tòa nhà Bitexco (Q.1)"; 2 Hải Triều, Bến Nghé, Quận 1 |
| `hcmut` | 268 Lý Thường Kiệt, Quận 10 |
| `hcmus-nguyen-van-cu` | 227 Nguyễn Văn Cừ, Quận 5 |
| `ueh-nguyen-dinh-chieu` | 59C Nguyễn Đình Chiểu, Quận 3 |
| `hcmue` | 280 An Dương Vương, Quận 5 |
| `landmark-81` | "Landmark 81 (Bình Thạnh)"; 208 Nguyễn Hữu Cảnh, Bình Thạnh |
| `vnuhcm-campus` | Khu phố 6, Linh Trung, Thủ Đức |
| `sgu` | 273 An Dương Vương, Quận 5 |
| `iuh` | 12 Nguyễn Văn Bảo, Gò Vấp |
| `uth-vo-oanh` | 2 Võ Oanh, Bình Thạnh |
| `vinhomes-central-park` | Khu Vinhomes Central Park, Bình Thạnh |
| `van-thanh-park` | Hẻm 602 Điện Biên Phủ, Bình Thạnh |

`metroLine1`: bộ dò gắn cờ `L1-11` ("Ngã tư Thủ Đức, Phường Thủ Đức") chỉ vì chữ "Thủ Đức" trong "Ngã tư Thủ Đức". Đây là tên nút giao, nhiều khả năng không cần sửa.

**Không ghi phường** (ngoài 10 địa chỉ có quận cũ ở trên): `hcmus-thu-duc`, `gia-dinh`, `student-cultural-house`, `mien-dong-new`, `L1-14`. `vinhomes-central-park` và `van-thanh-park` cũng không ghi phường.

**14 phòng gốc (`rooms.seed.ts`), cả 14:** 001 (P.13, Quận 10), 002 (P.9, Quận 5), 003 (P.14, Quận 10), 004 (P.21, Bình Thạnh), 005 (Linh Chiểu, Thủ Đức), 006 (P.10, Gò Vấp), 007 (P.10, Quận 3), 008 (P.9, Quận 5), 009 (P.11, Quận 10), 00a (P.6, Quận 3), 00b (P.Cô Giang, Quận 1), 00c (P.25, Bình Thạnh), 00d (P.2, Quận 5), 00e (P.4, Quận 10).

**100 phòng mở rộng (`expanded-demo.seed.ts`), cả 100:** dạng "Khu X, <quận cũ>": Quận 1 (12), Quận 3 (12), Quận 5 (12), Quận 10 (16), Bình Thạnh (16), Thủ Đức (18), Gò Vấp (14). Trường `district` vẫn cần tên cũ để lọc câu như "quận 10".

**Khác:** `places.seed.ts` 7/7 (dùng cho seed cache và test); `fixture-room.ts` (dữ liệu test HM-29). Dữ liệu đã seed sẵn trên Atlas mang cùng địa chỉ.
