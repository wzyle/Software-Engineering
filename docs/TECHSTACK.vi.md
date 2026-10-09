# Homie — Tài liệu kỹ thuật

[English](TECHSTACK.md) · **Tiếng Việt** | Sản phẩm: [English](../README.md) · [Tiếng Việt](../README.vi.md)

Homie gồm web và ứng dụng Android native dùng chung hệ thống thuê phòng. Repository hiện chỉ có bộ khung Android; web, backend và các tích hợp bên dưới là định hướng phát triển. Phiên bản Android đã cài đặt nằm trong `src/gradle/libs.versions.toml` và các file Gradle.

## 1. Tech stack

| Thành phần | Công nghệ | Vai trò và hiện trạng |
|---|---|---|
| Android | Kotlin, Android Studio, Gradle, AndroidX, Material Components, layout XML | Đã có bộ khung trong `src/`; giữ nền tảng Kotlin native |
| Trạng thái Android | ViewModel, Kotlin coroutines và Flow | Dự kiến quản lý trạng thái màn hình, tác vụ bất đồng bộ và quan sát theo vòng đời |
| Web | Next.js, React, TypeScript | Dự kiến giao diện responsive cho tìm kiếm, tài khoản và quản lý phòng |
| Backend dùng chung | Next.js Route Handlers dưới `/api/v1` | Dự kiến API nghiệp vụ có xác thực cho cả hai client |
| Database | PostgreSQL, PostGIS qua Supabase | Dự kiến lưu phòng lâu dài, tìm kiếm địa lý và quản lý giao dịch thuê |
| Xác thực | Supabase Auth; tích hợp SSR trên web; adapter Auth trên Android | Dự kiến dùng chung danh tính, xử lý phiên theo nền tảng |
| Bản đồ | Leaflet với ảnh nền OpenStreetMap trên web; Google Maps SDK trên Android | Dự kiến hai lớp hiển thị dùng cùng tọa độ và bộ lọc từ backend |
| Tệp | Supabase Storage | Dự kiến ảnh tin đăng và tài liệu hợp đồng/xác minh theo quyền |
| Cập nhật | Supabase Realtime, outbox cùng giao dịch và worker nền | Dự kiến tin nhắn, thông báo, yêu cầu tải lại và hết hạn giữ chỗ |
| AI | Lớp tích hợp LLM phía server | Dự kiến trích xuất bộ lọc hợp lệ và giải thích dựa trên dữ liệu |
| Cọc | Lớp tích hợp thanh toán và sandbox phía server | Dự kiến xác minh callback, chống giao dịch trùng và đối soát |
| Chất lượng và phát hành | JUnit, Espresso, Gradle; dự kiến kiểm thử web/API và GitHub Actions | Đã có test mẫu Android; cần xây test sản phẩm và quy trình phát hành |

Kotlin và TypeScript dùng chung hợp đồng API thay vì mã giao diện. Đặc tả request, response và enum bằng OpenAPI; sinh hoặc duy trì model Kotlin/TypeScript tương ứng cùng lúc. Ghi rõ lựa chọn SDK/nhà cung cấp xác thực, thanh toán và AI trước khi tích hợp.

## 2. Kiến trúc và luồng yêu cầu

```mermaid
flowchart LR
  WEB[Web Next.js] --> API[API dùng chung /api/v1]
  ANDROID[Android Kotlin] --> API
  WEB --> AUTH[Supabase Auth]
  ANDROID --> AUTH
  API --> ACCESS[Danh tính và quyền tài nguyên]
  ACCESS --> SERVICE[Dịch vụ nghiệp vụ]
  SERVICE --> DB[(PostgreSQL + PostGIS)]
  SERVICE --> FILES[Storage]
  SERVICE --> AI[Lớp tích hợp LLM]
  SERVICE --> PAY[Lớp tích hợp thanh toán]
  DB --> OUTBOX[Outbox cùng giao dịch]
  OUTBOX --> WORKER[Worker nền]
  WORKER --> EVENTS[Sự kiện theo quyền]
  EVENTS --> WEB
  EVENTS --> ANDROID
```

Đây là kiến trúc mục tiêu. Màn hình gửi yêu cầu; API kiểm tra đầu vào và danh tính, quyền sở hữu/phân công rồi gọi dịch vụ nghiệp vụ. Repository hoặc hàm RPC PostgreSQL thao tác database. Hai client dùng cùng trạng thái phòng và quy tắc thuê. Thay đổi phòng, vai trò, thanh toán và hợp đồng đi qua API nghiệp vụ.

Trên Android, màn hình tập trung hiển thị trạng thái. ViewModel điều phối hành động; repository xử lý API và phiên. Dùng coroutines/Flow cho trạng thái bất đồng bộ và hủy tác vụ. Cache hỗ trợ đọc khi mất mạng, nhưng giữ chỗ/thanh toán cần kết quả server xác nhận. Tham khảo [kiến trúc Android](https://developer.android.com/topic/architecture).

## 3. Xác thực và quyền truy cập

Web dùng client Supabase SSR cho trình duyệt/server, cookie phiên và xác minh danh tính phía server. Giữ bảo vệ CSRF/cùng origin cho thao tác ghi dùng cookie.

Android xác thực với Supabase qua tích hợp Kotlin được chọn hoặc adapter Auth API, rồi gửi `Authorization: Bearer <access_token>` qua HTTPS. Backend xác minh token và chuyển ngữ cảnh người dùng vào database. Lưu phiên theo thiết kế mã hóa dựa trên Android Keystore; xử lý refresh, đăng xuất và vòng đời ứng dụng. Cấu hình App Links/deep link được phép cho xác nhận email/khôi phục mật khẩu. Những cơ chế này dự kiến bổ sung, chưa có trong bộ khung.

Đọc trạng thái tài khoản, vai trò, sở hữu và phân công môi giới hiện hành từ database. Đăng ký chỉ cấp vai trò người thuê; quyền chủ/môi giới cần duyệt. Dùng RLS, quyền tối thiểu theo bảng/cột và lọc trường trả về. Server lấy ID người thực hiện từ phiên đã xác minh. Khóa đặc quyền, secret thanh toán và LLM không nằm trong hai client.

## 4. Tìm kiếm, bản đồ và AI

Dùng cùng dịch vụ tìm kiếm cho danh sách, marker và kết quả AI. Chuẩn hóa tiếng Việt; kiểm tra ngân sách, diện tích, tiện ích, điều kiện tin công khai và vị trí. Truy vấn PostGIS theo bbox/bán kính có chỉ mục; `bbox` theo thứ tự tây, nam, đông, bắc; GeoJSON theo kinh độ, vĩ độ. Dùng `ST_DWithin` trên geography cho khoảng cách bán kính theo mét.

Debounce khi kéo map/đổi bộ lọc, hủy yêu cầu cũ và loại phản hồi đến muộn. Trả kết quả có giới hạn kèm `total`/`truncated`, bổ sung phân trang cursor và nhóm marker khi dữ liệu tăng. Tải lại khi có mạng, trở về ứng dụng hoặc ghi dữ liệu liên quan. Web/Android có thể dùng nền bản đồ khác nhau nhưng cùng dữ liệu phòng. [Tích hợp Google Maps Android](https://developers.google.com/maps/documentation/android-sdk/overview) cần cấu hình SDK và khóa giới hạn theo ứng dụng. Chưa chọn dịch vụ geocoding/định tuyến; thời gian đi đường phải lấy từ dữ liệu định tuyến.

LLM chuyển mô tả thành bộ lọc có cấu trúc; server kiểm tra rồi gọi tìm kiếm. Hỏi thêm khi thiếu thông tin và cần người dùng đồng ý trước khi nới điều kiện. Chỉ giải thích phòng đã duyệt được trả về; không tạo giá hoặc tình trạng phòng hư cấu. Gọi LLM ngoài transaction database.

## 5. Dữ liệu phòng và giao dịch thuê

Tách tòa nhà (`properties`), phòng thực tế (`units`) và lần đăng tin (`listings`). Phòng giữ định danh qua đăng lại, hợp đồng và chuyển nhượng. Hồ sơ/vai trò, phân công, yêu thích, hội thoại, lịch xem, giữ chỗ, thanh toán, hợp đồng, cư trú, đánh giá và thông báo là các bản ghi liên quan.

| Hành động | Cơ chế bắt buộc |
|---|---|
| Đăng/sửa phòng | Xác minh và kiểm duyệt; phát hiện nghi trùng; ghi có điều kiện theo `expectedVersion` và lưu lịch sử |
| Đặt lịch xem | Kiểm tra trùng giờ phòng/người tiếp; lịch xem không khóa phòng; lưu lịch sử xem |
| Giữ chỗ | Khóa hàng trong transaction, kiểm tra hết hạn, một giữ chỗ hiệu lực/phòng; mặc định 15 phút có cấu hình |
| Xác nhận cọc | Xác minh callback, tiền/tiền tệ và mã sự kiện; cập nhật thanh toán, cọc, giữ chỗ, phòng cùng giao dịch |
| Thanh toán đến muộn | Ghi `NEEDS_REVIEW` để đối soát/hoàn tiền; không lấy lại phòng đã cấp cho người khác |
| Kích hoạt hợp đồng | Cọc đã xác nhận và chủ duyệt; một hợp đồng hiệu lực, lưu giá/cọc tại thời điểm chốt và thời gian cư trú |
| Chuyển nhượng | Chủ duyệt, tin công khai, ứng tuyển, chọn người và bàn giao; kết thúc thuê cũ/bắt đầu thuê mới cùng giao dịch |
| Đánh giá | Cư trú hợp lệ đã bắt đầu; một đánh giá/người/hợp đồng; giới hạn danh tính nội bộ, không trả công khai |

Luồng phòng: `AVAILABLE → HELD → RESERVED → RENTED`. Giữ chỗ hết hạn/hủy giải phóng phòng; quảng bá chuyển nhượng vẫn giữ `RENTED`. Dùng transaction PostgreSQL, khóa hàng và ràng buộc cho thay đổi quan trọng. Áp dụng `Idempotency-Key` khi tạo lịch, giữ chỗ và đơn thanh toán; loại callback trùng. Các lần ghi SDK độc lập không tạo một transaction. Không giữ khóa database trong lúc gọi dịch vụ mạng/nhà cung cấp.

Đặt cọc bắt đầu bằng sandbox. Thanh toán thật, ví, escrow, ký điện tử và quản lý hóa đơn định kỳ đầy đủ nằm ngoài bản phát hành đầu. Lịch sử thanh toán đọc từ giao dịch đã ghi nhận, không suy ra từ chuyển hướng trình duyệt.

## 6. Hợp đồng API, tệp và đồng bộ

Phản hồi thành công mục tiêu: `{ data, meta: { requestId, nextCursor? } }`; lỗi: `{ error: { code, message, fields? }, requestId }`. Dùng UUID, số nguyên VND trong giới hạn số JSON an toàn, thời gian UTC và đơn vị rõ ràng. Hiển thị giờ theo `Asia/Ho_Chi_Minh`. Định nghĩa mã 400/401/403/404/409/429 và cập nhật hai client khi đổi hợp đồng API.

Upload Storage kiểm tra sở hữu, loại, dung lượng và mục đích. Ảnh tin công khai và hợp đồng/xác minh riêng có chính sách khác nhau; tải tệp riêng bằng URL ký ngắn hạn. Lưu khóa đối tượng lâu dài.

Ghi outbox cùng transaction nghiệp vụ; worker phát có thử lại. Client loại trùng `eventId`, tải lại snapshot theo quyền. Kênh Realtime/thông báo tuân theo quyền người tham gia/tài nguyên. Nối lại luôn tải dữ liệu hiện hành. Push Android là quyết định tích hợp riêng; thông báo trong ứng dụng vẫn thuộc phạm vi.

## 7. Repository và thiết lập phát triển

Cấu trúc hiện có: `src/` chứa dự án Android Gradle; `docs/` chứa tài liệu kỹ thuật này. Dự kiến thêm `apps/web/` cho web/API, `supabase/` cho migration/config và worker khi có xử lý nền. Định danh Android hiện vẫn là `com.example.truehomeagent`; đổi branding/package là thay đổi mã riêng.

Mở `src/` bằng Android Studio, cài SDK/toolchain theo Gradle, đồng bộ dependency và chạy trên emulator/thiết bị thật. Cấu hình Android hiện khai báo `minSdk 24`, `targetSdk 37`; xem `src/app/build.gradle.kts` để đối chiếu. Từ thư mục gốc repository:

```sh
cd src
sh gradlew assembleDebug
sh gradlew testDebugUnitTest
sh gradlew connectedDebugAndroidTest
```

Test thiết bị cần emulator/thiết bị đang chạy. Web/API chưa có package manifest hoặc lệnh npm trong repository; bổ sung cùng triển khai. Khi truy cập API local, emulator Android dùng địa chỉ máy chủ `10.0.2.2`; thiết bị thật cần host phát triển truy cập được. Cấu hình URL API và callback xác thực theo môi trường đó.

Phát hành cần HTTPS, SMTP production, chính sách Storage, khóa bản đồ, cấu hình sandbox/LLM, Android có ký và môi trường phát triển/test/production riêng. Kiểm thử cách ly tài khoản, giữ chỗ đồng thời, callback trùng/đến muộn, chuyển nhượng, yêu cầu gián đoạn và phục hồi backup. Nhà cung cấp hosting, ngân sách và triển khai production cần được chốt.
