# Homie · API Contract v0.5
HM-41 · Sprint 5 · Việt · 09/12/2026 · Bản bàn giao để review

## 1. Phạm vi và quy ước
Base URL /api/v1. Mười một UC dưới đây bổ sung cho UC2.5–2.8 của PA4. Dùng JSON, ID dạng chuỗi, thời gian ISO 8601 UTC. Mọi lỗi có dạng {"error":{"code":"VALIDATION_ERROR","message":"..."}}. Trường sai hoặc thiếu trả 400, thiếu phiên hoặc phiên hết hạn trả 401, sai vai trò trả 403, tài nguyên không tồn tại hoặc ngoài phạm vi chủ sở hữu trả 404. PublicUser gồm id, fullName, email và role. Session gồm accessToken, expiresAt và user: PublicUser.

## 2. Model dùng chung
| Collection | Khóa và dữ liệu | Ràng buộc |
|---|---|---|
| users | _id, email chuẩn hóa bằng trim + lowercase, fullName, passwordHash, role, createdAt | unique(email); role = ROOM_SEEKER hoặc LISTING_PROVIDER; hash bằng Argon2id hoặc scrypt với salt riêng |
| sessions | tokenHash, userId, expiresAt, revokedAt | unique(tokenHash), TTL expiresAt; xác thực kiểm tra hạn và thu hồi trên từng request |
| rooms | RoomDoc hiện có, providerId dạng string, status, trustScore | server gán providerId từ phiên; tin nhập ngoài có thể thiếu providerId; chỉ chủ tin được sửa hoặc gỡ |
| savedRooms | userId, roomId, savedAt | unique(userId,roomId); giữ liên kết khi phòng RENTED hoặc REMOVED |
| listingReports | userId, roomId, reason, createdAt | unique(userId,roomId); index(userId,createdAt); trustScore chỉ đọc nội bộ |

Tin mới là AVAILABLE. Chủ tin có thể chuyển AVAILABLE sang RENTED và mở lại RENTED thành AVAILABLE. Gỡ tin chuyển sang REMOVED và loại khỏi tìm kiếm mới. Link trực tiếp xử lý RENTED = 410 và REMOVED = 404 theo contract PA4. Giữ bản ghi để hiển thị trạng thái trong danh sách đã lưu.

## 3. Endpoints cho FE, BE và QA
| UC | Method và path (sau /api/v1) | Input và quyền | Thành công | Nhánh cần kiểm thử |
|---|---|---|---|---|
| 2.1 Register | POST /auth/register | Guest: fullName,email,password,passwordConfirmation,role | 201 Session, tự đăng nhập | 409 EMAIL_IN_USE, 400 nếu thiếu trường, password dưới 8 ký tự hoặc confirmation sai |
| 2.2 Login | POST /auth/login | Guest: email,password | 200 Session | 401 INVALID_CREDENTIALS cho cả email lạ và sai mật khẩu |
| 2.3 Logout | POST /auth/logout | Bearer, không có body | 204, thu hồi phiên hiện tại | Token cũ gọi route bảo vệ trả 401 |
| 2.4 Change password | PATCH /auth/password | Bearer: currentPassword,newPassword,confirmation | 204, thu hồi các phiên, FE yêu cầu đăng nhập lại | 400 nếu mật khẩu cũ sai, mới dưới 8 ký tự hoặc confirmation sai; lỗi giữ mật khẩu cũ |
| 2.9 Save/unsave | PUT hoặc DELETE /me/saved-rooms/:roomId | Seeker, không có body | 204, lặp lại cùng thao tác vẫn cho cùng trạng thái | PUT kiểm tra phòng còn AVAILABLE; guest đăng nhập rồi FE lặp lại đúng thao tác lưu |
| 2.10 View saved | GET /me/saved-rooms | Seeker | 200 {items:[{roomId,title,status,savedAt}]} mới lưu trước, rỗng trả [] trong items | Chỉ dữ liệu của phiên; đánh dấu phòng đã thuê/gỡ và cho bỏ lưu |
| 2.11 Manage | GET /me/listings | Provider | 200 {items:[{id,title,address,price,status}]} | Lọc providerId từ phiên, loại REMOVED; danh sách rỗng hợp lệ |
| 2.12 Edit | PATCH /listings/:roomId | Provider chủ tin: các trường thay đổi của ListingInput hoặc status AVAILABLE/RENTED | 200 {room:RoomDetail} | 404 nếu sai chủ hoặc REMOVED; đổi địa chỉ phải geocode lại hoặc xác nhận ghim; lưu lỗi giữ bản cũ |
| 2.13 Remove | DELETE /listings/:roomId | Provider chủ tin | 204; gửi lại cho tin của mình đã gỡ vẫn 204 | Hủy trên UI không gửi request; tìm mới không có phòng; shortlist hiển thị REMOVED |
| 2.14 Submit | POST /listings | Provider: ListingInput | 201 {room:RoomDetail} | 400 dữ liệu sai; 422 LOCATION_UNRESOLVED cho phép chỉnh ghim; upload lỗi không tạo tin công khai |
| 2.15 Report | POST /rooms/:roomId/reports | Seeker: {reason:string} khác rỗng | 201 {reportId}, giảm trustScore một lần | 409 DUPLICATE_REPORT, 429 REPORT_LIMIT, hủy không gửi request; lỗi giữ nguyên điểm |

ListingInput gồm title, address, district, price (VND/tháng > 0), area (m² > 0), roomType, amenities[], rules[], images[] và host {name,phone,zalo} với ít nhất một kênh liên lạc. Ghim tùy chọn location {lat,lng}; Mongo lưu [lng,lat]. Ảnh tham chiếu upload đã được xác nhận của tài khoản. RoomDetail dùng projection §4.3 PA4. API từ chối trường do server quản lý như providerId, trustScore. Chỉ cập nhật đồng thời sau khi validate xong. Với report, transaction ghi report, kiểm tra quota theo user và giảm điểm phải chống ghi đồng thời. Ngưỡng quota, cửa sổ và mức trừ do nhóm cấu hình; QA lấy giá trị từ cấu hình build.

## 4. Đăng nhập khác domain
Web đặt VITE_API_ORIGIN bằng HTTPS origin của API. API đặt CORS_ORIGIN bằng danh sách origin web chính xác cho môi trường. Login trả opaque token ngẫu nhiên tối thiểu 32 byte, DB chỉ giữ hash. Web giữ token trong bộ nhớ và gửi Authorization: Bearer <accessToken> cho API đã cấu hình. Reload yêu cầu đăng nhập lại trong phương án v0.5 này. Không phụ thuộc cookie bên thứ ba. Preflight OPTIONS cho phép đúng origin, method và Authorization, Content-Type. Origin ngoài danh sách không nhận quyền đọc từ trình duyệt. CORS không thay thế xác thực.
Sau đăng nhập FE quay về đường dẫn nội bộ đã lưu, mở lại form report hoặc hoàn tất thao tác save. Khi 401, xóa phiên cục bộ. Sau logout, Back hoặc tab khác không thể dùng token đã thu hồi.

## 5. Bàn giao middleware
HM-44/45/48 import requireAuth(resolveSession, role) và đọc res.locals.auth. Trong test, inject resolver fixture ánh xạ token test sang user. Khi chạy thật HM-47 cung cấp resolver kiểm tra hash, expiresAt, revokedAt và user; mặc định từ chối nếu thiếu resolver. Không nhận userId/role từ header tự khai. Provider route phải lọc thêm owner theo auth.userId. HM-41 bàn giao interface và middleware để các nhóm lập trình song song. HM-47 triển khai đăng ký, phát token và thu hồi thực tế.

Ví dụ: router.get("/me/saved-rooms", requireAuth(resolveSession, "ROOM_SEEKER"), listSavedRooms).
Mẫu nghiệm thu staging: đăng nhập từ web origin được phép, ghi status của OPTIONS và login, dùng token gọi route bảo vệ, logout rồi gọi lại phải 401. Che token trong mọi ảnh/log. Test middleware và preflight trong PR dùng resolver kiểm thử; lượt chạy staging cần hai URL deploy thật.
