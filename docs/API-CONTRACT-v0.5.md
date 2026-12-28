# Homie · API Contract v0.5

[HM-41 · Sprint 5 · 10/12/2026](https://docs.google.com/document/d/11Xn3ez65jbCLdFXnAVLtK074zQhQJTk0/edit)

## Lịch sử phiên bản

| Ngày | Phiên bản | Nội dung | Người soạn |
| --- | --- | --- | --- |
| 29/11/2026 | 0.4 | Đặc tả API tìm kiếm, so sánh và chỉ đường của PA4. | Trương Thị Mỹ Duyên |
| 09/12/2026 | 0.5 | Bổ sung 11 use case, mô hình dữ liệu và quy ước xác thực cho Sprint 5. | Nguyễn Trọng Văn Viết |
| 10/12/2026 | 0.5 (lần 2) | Bổ sung upload ảnh, mã lỗi, kiểu dữ liệu, quota và chữ ký middleware. | Nguyễn Trọng Văn Viết |
| 16/12/2026 | 0.5 (lần 3) | HM-48 UC2.14: thêm trường `sourceUrl` (link nguồn tin đăng) vào `ListingInput`. | Huỳnh Lê Bảo Thi |
| 16/12/2026 | 0.5 (lần 4) | HM-48 UC2.12: thêm `GET /me/listings/:roomId` để mở form sửa tin, nêu rõ PATCH `sourceUrl` và đổi trạng thái đã thuê. | Huỳnh Lê Bảo Thi |
| 28/12/2026 | 0.5 (lần 5) | HM-57: đối chiếu với code: thêm `reportLocks`, giới hạn 500 ký tự của `reason`, điều kiện mật khẩu mới, API địa điểm lân cận, hằng số quota báo cáo. | Trương Thị Mỹ Duyên |

## 1. Phạm vi và quy ước

Bản v0.5 thống nhất dữ liệu gửi và nhận cho tài khoản, phòng đã lưu, quản lý tin và báo cáo tin. Các UC2.5–2.8 tiếp tục tham chiếu API Contract v0.4 của PA4.

Đường dẫn gốc là `/api/v1`. Dữ liệu dùng JSON, mã định danh là chuỗi và thời gian theo ISO 8601 UTC. Mọi lỗi có dạng `{"error":{"code":"…","message":"…"}}`.

`PublicUser` gồm `id`, `fullName`, `email` và `role`. `Session` gồm `accessToken`, `expiresAt` và `user` kiểu `PublicUser`.

### 1.1. Mã lỗi dùng cho 11 use case và API upload

| HTTP | `error.code` | Khi nào trả về |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Thiếu hoặc sai trường, ảnh tham chiếu không hợp lệ hoặc `reason` rỗng hay quá 500 ký tự sau khi trim. |
| 401 | `UNAUTHENTICATED` | Thiếu token, token sai, hết hạn hoặc đã thu hồi. |
| 401 | `INVALID_CREDENTIALS` | Sai email hoặc mật khẩu khi đăng nhập. |
| 403 | `FORBIDDEN` | Phiên hợp lệ nhưng sai vai trò. |
| 404 | `NOT_FOUND` | Tài nguyên không tồn tại, tin đã gỡ hoặc tin nằm ngoài quyền sở hữu. |
| 409 | `EMAIL_IN_USE` | Email đã đăng ký. |
| 409 | `DUPLICATE_REPORT` | Người dùng đã báo cáo cùng phòng. |
| 410 | `ROOM_RENTED` | Phòng đã thuê khi lưu hoặc báo cáo. |
| 413 | `UPLOAD_TOO_LARGE` | Ảnh vượt giới hạn byte. |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Nội dung ảnh không thuộc định dạng được phép. |
| 422 | `LOCATION_UNRESOLVED` | Không xác định được tọa độ và thiếu ghim hợp lệ. |
| 429 | `REPORT_LIMIT` | Đạt giới hạn báo cáo trong cửa sổ thời gian. |
| 500 | `INTERNAL_ERROR` | Lỗi xử lý ngoài dự kiến, kể cả lỗi lưu ảnh. |
| 503 | `NEARBY_UNAVAILABLE` | Dịch vụ địa điểm lân cận lỗi hoặc đã tắt. |

## 2. Mô hình dữ liệu

| Collection | Khóa và dữ liệu | Ràng buộc |
| --- | --- | --- |
| `users` | `_id`, `email`, `fullName`, `passwordHash`, `role`, `createdAt` | Chuẩn hóa email bằng trim và lowercase, sau đó áp dụng `unique(email)`. Vai trò là `ROOM_SEEKER` hoặc `LISTING_PROVIDER`. Hash mật khẩu bằng Argon2id hoặc scrypt với salt riêng. |
| `sessions` | `tokenHash`, `userId`, `expiresAt`, `revokedAt` | `unique(tokenHash)`, TTL theo `expiresAt`. Kiểm tra hạn và thu hồi trên từng request. |
| `rooms` | `RoomDoc` hiện có, `providerId` dạng chuỗi, `status`, `trustScore` | Máy chủ gán `providerId` từ phiên. Tin nhập ngoài có thể thiếu `providerId`. Chỉ chủ tin được sửa hoặc gỡ. |
| `savedRooms` | `userId`, `roomId`, `savedAt` | `unique(userId, roomId)`. Giữ liên kết khi phòng là `RENTED` hoặc `REMOVED`. |
| `listingReports` | `userId`, `roomId`, `reason`, `createdAt` | `unique(userId, roomId)` và `index(userId, createdAt)`. `trustScore` chỉ dùng nội bộ. |
| `reportLocks` | `_id` là `userId`, `seq` | Một bản ghi cho mỗi người báo cáo. Giao dịch báo cáo tăng `seq` để các request đồng thời của cùng người xung đột và chạy lại, nhờ đó quota không bị vượt. |
| `uploads` | `_id`, `userId`, `publicId`, `url`, `createdAt` | `unique(publicId)`. TTL tự dọn sau 24 giờ nếu ảnh chưa gắn vào tin. Dùng collection này để xác minh quyền sở hữu cặp `{url, publicId}` khi gọi `POST /listings` hoặc `PATCH /listings/:roomId`. |

Tin mới có trạng thái `AVAILABLE`. Chủ tin có thể chuyển giữa `AVAILABLE` và `RENTED`. Gỡ tin chuyển trạng thái sang `REMOVED` và loại tin khỏi các lượt tìm kiếm mới. Theo contract PA4, truy cập đường dẫn trực tiếp trả 410 với `RENTED` và 404 với `REMOVED`. Giữ bản ghi để hiển thị trạng thái trong danh sách đã lưu.

## 3. API tài khoản

Các đường dẫn dưới đây dùng tiền tố `/api/v1`.

| UC | Method và path | Input và quyền | Thành công | Nhánh cần kiểm thử |
| --- | --- | --- | --- | --- |
| UC2.1 Đăng ký | `POST /auth/register` | Guest gửi `fullName`, `email`, `password`, `passwordConfirmation`, `role`. | 201 `Session`, tự đăng nhập. | 409 `EMAIL_IN_USE`. Trả 400 nếu thiếu trường, mật khẩu dưới 8 ký tự hoặc xác nhận sai. |
| UC2.2 Đăng nhập | `POST /auth/login` | Guest gửi `email`, `password`. | 200 `Session`. | 401 `INVALID_CREDENTIALS` cho cả email lạ và sai mật khẩu. |
| UC2.3 Đăng xuất | `POST /auth/logout` | Bearer, không có body. | 204, thu hồi phiên hiện tại. | Token cũ gọi route bảo vệ trả 401. |
| UC2.4 Đổi mật khẩu | `PATCH /auth/password` | Bearer, body gồm `currentPassword`, `newPassword`, `passwordConfirmation`. `passwordConfirmation` phải bằng `newPassword`. | 204, thu hồi các phiên. FE yêu cầu đăng nhập lại. | 400 `VALIDATION_ERROR` khi mật khẩu cũ sai, mật khẩu mới dưới 8 ký tự, thiếu chữ cái (a–z) hoặc chữ số, trùng mật khẩu cũ, hoặc xác nhận không khớp. Khi lỗi, giữ nguyên mật khẩu và các phiên. |

## 4. Phòng đã lưu và danh sách tin

| UC | Method và path | Input và quyền | Thành công | Nhánh cần kiểm thử |
| --- | --- | --- | --- | --- |
| UC2.9 Lưu hoặc bỏ lưu phòng | `PUT` hoặc `DELETE /me/saved-rooms/:roomId` | `ROOM_SEEKER`, không có body. | 204, lặp lại thao tác cho cùng trạng thái. | PUT chỉ lưu phòng `AVAILABLE`. Phòng `RENTED` trả 410 `ROOM_RENTED`. Phòng đã gỡ hoặc không tồn tại trả 404 `NOT_FOUND`. DELETE chỉ xóa liên kết của người gọi và trả 204 kể cả khi liên kết đã mất hoặc phòng đã thuê hay đã gỡ. |
| UC2.10 Xem phòng đã lưu | `GET /me/saved-rooms` | `ROOM_SEEKER`. | 200 `{items:[{roomId,title,status,savedAt,price,district,area,thumbnail}]}`, sắp xếp theo `savedAt` giảm dần. Danh sách trống trả `{"items":[]}`. | Chỉ trả dữ liệu của người gọi, kể cả phòng đã thuê hoặc đã gỡ để người dùng có thể bỏ lưu. |
| UC2.11 Xem tin của tôi | `GET /me/listings` | `LISTING_PROVIDER`. | 200 `{items:[{id,title,address,price,status}]}`. | Lọc theo `providerId` từ phiên và loại tin `REMOVED`. Danh sách rỗng hợp lệ. |
| UC2.12 Mở tin để sửa | `GET /me/listings/:roomId` | Chủ tin có vai trò `LISTING_PROVIDER`. | 200 `{room:RoomDetail, images:[{url,publicId}]}`. `images` giữ thứ tự ảnh để form gửi lại khi PATCH. | Trả 404 `NOT_FOUND` nếu sai chủ, tin không tồn tại hoặc đã gỡ. |

Trong UC2.10, `roomId` là mã phòng, tương ứng với `id` trong `GET /me/listings`. `price` tính theo VND/tháng, `area` theo m², `district` là chuỗi. `thumbnail` là URL của ảnh có `order` nhỏ nhất hoặc `null` nếu không có ảnh.

## 5. Cập nhật và báo cáo tin

| UC | Method và path | Input và quyền | Thành công | Nhánh cần kiểm thử |
| --- | --- | --- | --- | --- |
| UC2.12 Sửa tin | `PATCH /listings/:roomId` | Chủ tin có vai trò `LISTING_PROVIDER` gửi các trường thay đổi của `ListingInput` hoặc `status` là `AVAILABLE` hay `RENTED`. | 200 `{room:RoomDetail}`. | Trả 404 `NOT_FOUND` nếu sai chủ, tin không tồn tại hoặc đã gỡ. `fees` được gộp theo từng khóa: khóa không gửi giữ nguyên, `null` là chưa biết. Body rỗng trả 400. `location: null` bỏ ghim đã lưu và geocode lại từ địa chỉ; không gửi `location` thì giữ ghim cũ khi địa chỉ không đổi. Chỉ các trường được gửi (cùng tọa độ tính lại và `updatedAt`) được ghi, nên không đè `status` hay `trustScore` vừa thay đổi. Khi đổi `address` hoặc `district`, geocode lại hoặc dùng ghim hợp lệ. Nếu cả hai cách đều không xác định được vị trí, trả 422 `LOCATION_UNRESOLVED`. PATCH với `status: REMOVED` trả 400 `VALIDATION_ERROR`. Dùng DELETE để gỡ tin. Khi lỗi, giữ nguyên bản cũ. |
| UC2.13 Gỡ tin | `DELETE /listings/:roomId` | Chủ tin có vai trò `LISTING_PROVIDER`. | 204, kể cả khi gửi lại cho tin của mình đã gỡ. | Hủy trên UI không gửi request. Các lượt tìm kiếm mới không trả về phòng. Danh sách đã lưu hiển thị `REMOVED`. |
| UC2.14 Đăng tin | `POST /listings` | `LISTING_PROVIDER` gửi `ListingInput`. | 201 `{room:RoomDetail}`. | Trả 400 khi dữ liệu sai và 422 `LOCATION_UNRESOLVED` để FE cho chỉnh ghim. Upload lỗi không tạo tin công khai. |
| UC2.15 Báo cáo tin | `POST /rooms/:roomId/reports` | `ROOM_SEEKER` gửi `{reason:string}`, từ 1 đến 500 ký tự sau khi trim. | 201 `{reportId}`, giảm `trustScore` một lần. | `reason` rỗng hoặc quá 500 ký tự sau khi trim trả 400 `VALIDATION_ERROR`. Phòng không tồn tại hoặc `REMOVED` trả 404 `NOT_FOUND`. Phòng `RENTED` trả 410 `ROOM_RENTED`. Trùng báo cáo trả 409 `DUPLICATE_REPORT`. Vượt quota trả 429 `REPORT_LIMIT`. Khi lỗi, giữ nguyên điểm và số lượt báo cáo. |

### Upload ảnh cho UC2.14 và UC2.12

`POST /api/v1/uploads` yêu cầu Bearer của `LISTING_PROVIDER`. Gửi `multipart/form-data` chứa đúng một phần tệp có tên `file`. Mỗi ảnh tối đa 5 MiB (5.242.880 byte, chấp nhận đúng giới hạn). API chấp nhận JPEG, PNG và WebP, đồng thời đối chiếu kiểu nội dung với dữ liệu ảnh.

`201 Created` trả `{"url":"https://cdn.example/rooms/a.webp","publicId":"rooms/a"}`. API xác nhận ảnh thuộc tài khoản hiện tại trước khi trả kết quả. Upload thành công chưa tạo tin. FE chỉ gửi `POST /listings` sau khi tất cả ảnh đã tải thành công.

| HTTP | `error.code` | Trường hợp |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Thiếu tệp hoặc sai số lượng. |
| 413 | `UPLOAD_TOO_LARGE` | Tệp vượt giới hạn byte. |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Dữ liệu ảnh không thuộc định dạng được phép. |
| 500 | `INTERNAL_ERROR` | Lỗi lưu ảnh. |

## 6. Dữ liệu tin đăng

`RoomDetail` kế thừa cấu trúc phản hồi ở §4.3 của API Contract v0.4, gồm cả `depositMonths` và `fees`. v0.5 bổ sung `rules` kiểu `string[]`, mặc định `[]`, và chuẩn hóa `host` thành `{name, phone, zalo}`. `host.phone` và `host.zalo` trả `null` cho từng kênh người đăng không cung cấp.

### 6.1. ListingInput

POST yêu cầu các trường ghi “Có”. PATCH nhận riêng các trường thay đổi và áp dụng cùng kiểu dữ liệu, ràng buộc. Máy chủ từ chối `providerId` và `trustScore` do client gửi. Chỉ ghi sau khi toàn bộ dữ liệu hợp lệ.

| Trường | Bắt buộc khi tạo | Kiểu và quy ước |
| --- | --- | --- |
| `title`, `address`, `district` | Có | Chuỗi khác rỗng sau khi trim. |
| `price`, `area` | Có | Số dương. Giá theo VND/tháng và diện tích theo m². |
| `roomType` | Có | `PHONG_TRO`, `CAN_HO`, `NHA_NGUYEN_CAN` hoặc `KY_TUC_XA`. |
| `host` | Có | Object có `name` và ít nhất một trong hai trường `phone`, `zalo` là chuỗi khác rỗng. |
| `images` | Có | Mảng có ít nhất một cặp `{url, publicId}` từ `POST /api/v1/uploads`. BE kiểm tra collection `uploads` để xác minh từng cặp thuộc tài khoản hiện tại và gán `order` theo vị trí trong mảng. |
| `amenities`, `rules` | Không | Mảng chuỗi, mặc định `[]`. |
| `location` | Không | `{lat,lng}`. Vĩ độ từ −90 đến 90, kinh độ từ −180 đến 180. Mongo lưu `[lng,lat]`. Thiếu trường này thì máy chủ geocode: địa chỉ phải bắt đầu bằng số nhà và khớp đúng một vị trí, nếu không trả 422 `LOCATION_UNRESOLVED`. `null` chỉ dùng cho PATCH. |
| `sourceUrl` | Không | Link `http` hoặc `https` tới bài đăng gốc của phòng. Lưu vào `RoomDetail.source.url`, `source.name` là `Homie`. Form cho phép để trống. PATCH gửi `null` để xóa link đã lưu. |
| `dimensions`, `pros`, `cons` | Không | Chuỗi mô tả kích thước, ưu điểm và hạn chế. |
| `depositMonths` | Không | Số tháng đặt cọc ≥ 0. |
| `fees` | Không | Object gồm `electricity` (đ/kWh), `water` (đ/người/tháng), `internet` (đ/phòng/tháng) và `parking` (đ/tháng). Mỗi giá trị là số ≥ 0 hoặc `null`. PATCH gộp theo từng khóa (xem UC2.12). `0` là miễn phí, `null` là chưa biết. Phí chưa cung cấp được biểu diễn bằng `null`. |

### 6.2. Quota báo cáo

`REPORT_MAX_PER_WINDOW = 5` lượt/người, `REPORT_WINDOW_MS = 86400000` (24 giờ) và `REPORT_TRUST_PENALTY = 1` điểm/báo cáo được chấp nhận. Đây là hằng số trong `apps/api/src/modules/reports/report.service.ts`, không ghi đè bằng biến môi trường.

Đếm báo cáo đã ghi của cùng `userId` trong cửa sổ trượt (hiện tại − `REPORT_WINDOW_MS`, hiện tại]. Kiểm tra trùng trước quota. Lượt thứ 5 hợp lệ và lượt thứ 6 cho phòng khác trả 429. Kiểm tra quota, ghi báo cáo và trừ điểm một lần trong cùng giao dịch, kể cả khi có request đồng thời. Lỗi hoặc hủy thao tác không tiêu lượt.

### 6.3. Địa điểm lân cận (HM-47, HM-59)

`GET /api/v1/rooms/:roomId/nearby`, không cần đăng nhập. 200 `{radiusMeters:1000, items:[{id,name,category,distanceMeters}]}`, sắp xếp theo khoảng cách đường chim bay tăng dần.

- `category` là `supermarket`, `gym`, `food` hoặc `bus_stop`; tối đa 3 địa điểm mỗi loại.
- Bán kính 1.000 m; riêng trạm xe buýt là 300 m. Trạm không có tên được gọi là "Trạm xe buýt". Web hiển thị nhãn gần trạm xe buýt khi có mục `bus_stop`.
- Phòng không tồn tại hoặc `REMOVED` trả 404 `NOT_FOUND`, phòng `RENTED` trả 410 `ROOM_RENTED`. Dịch vụ OpenStreetMap Overpass lỗi hoặc `OVERPASS_URL=off` trả 503 `NEARBY_UNAVAILABLE`.
- Kết quả thành công được lưu tạm 1 giờ, tối đa 500 vị trí.

## 7. Đăng nhập khi web và API khác tên miền

Web đặt `VITE_API_ORIGIN` bằng HTTPS origin của API. API đặt `CORS_ORIGIN` bằng danh sách origin web chính xác cho môi trường. Login trả opaque token ngẫu nhiên tối thiểu 32 byte và DB chỉ giữ hash. Web giữ phiên trong `sessionStorage` để khôi phục khi tải lại cùng tab và gửi `Authorization: Bearer <accessToken>` cho API đã cấu hình. Luồng đăng nhập hoạt động khi trình duyệt chặn cookie bên thứ ba.

Preflight `OPTIONS` cho phép đúng origin, method và các header `Authorization`, `Content-Type`. Trình duyệt chỉ cấp quyền đọc cho origin trong danh sách. Route bảo vệ vẫn xác thực phiên.

Sau đăng nhập, FE quay về đường dẫn nội bộ đã lưu, mở lại form report hoặc hoàn tất thao tác save. Khi nhận 401, FE xóa phiên cục bộ. Sau logout, dùng lại token đã thu hồi trong tab hiện tại hoặc tab khác sẽ nhận 401.

## 8. Bàn giao middleware requireAuth

Chữ ký trong [`apps/api/src/common/require-auth.ts`](../apps/api/src/common/require-auth.ts).

```ts
import type { RequestHandler } from "express";

export interface AuthUser {
  userId: string;
  role: "ROOM_SEEKER" | "LISTING_PROVIDER";
}

export type UserRole = AuthUser["role"];
export type ResolveSession = (token: string) => Promise<AuthUser | null>;

export declare function requireAuth(
  resolveSession?: ResolveSession,
  role?: UserRole,
): RequestHandler;
```

Sau khi xác thực thành công, `res.locals.auth` có kiểu `AuthUser`. `POST /auth/logout` và `PATCH /auth/password` dùng `requireAuth(resolveSession)` cho cả hai vai trò. Thiếu resolver hoặc không tìm thấy phiên hợp lệ trả 401 `UNAUTHENTICATED`. Sai vai trò trả 403 `FORBIDDEN`.

HM-44/45/48 gọi `requireAuth(resolveSession, role)` và đọc `res.locals.auth`. Test dùng resolver fixture để ánh xạ token sang user. HM-47 triển khai đăng ký, phát và thu hồi token, đồng thời cung cấp resolver kiểm tra hash, `expiresAt`, `revokedAt` và user. Middleware lấy danh tính và vai trò từ phiên. Route của chủ tin lọc thêm chủ sở hữu theo `auth.userId`.

```ts
router.get("/me/saved-rooms", requireAuth(resolveSession, "ROOM_SEEKER"), listSavedRooms);
```

Resolver fixture dùng chung nằm ở [`apps/api/src/test-utils/fixture-session.ts`](../apps/api/src/test-utils/fixture-session.ts), chỉ dùng trong test: `createFixtureResolver({ "seeker-token": { userId: "u1", role: "ROOM_SEEKER" } })`.

## 9. Minh chứng kiểm thử

Ngày 09/12/2026, Vitest v5.1.1 và Supertest chạy [`require-auth.test.ts`](../apps/api/src/common/require-auth.test.ts) trên ứng dụng cục bộ với resolver giả lập và đạt 3/3 kiểm thử.

- Thiếu token, token không hợp lệ hoặc thiếu resolver đều trả 401.
- Phiên người tìm phòng nhận đúng danh tính và mã 200 ở route cho phép. Cùng phiên đó nhận 403 ở route dành cho chủ tin.
- Preflight từ origin được phép nhận 204 cùng các header cho phép origin và `Authorization`. Origin ngoài danh sách không nhận header cho phép origin.

### Nghiệm thu trên môi trường triển khai

Khi có URL web và API thật, đăng nhập từ web, ghi mã phản hồi của `OPTIONS` và login, dùng phiên gọi route được bảo vệ rồi đăng xuất. Gọi lại bằng phiên cũ phải nhận 401. Che token trong ảnh và log. Kiểm thử cục bộ ở trên bao phủ middleware và preflight.
