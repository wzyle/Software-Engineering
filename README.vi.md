# Homie

**Tìm phòng phù hợp. So sánh rõ ràng. Quản lý quá trình thuê tại một nơi.**

[English](README.md) · **Tiếng Việt** | Tài liệu kỹ thuật: [English](docs/TECHSTACK.md) · [Tiếng Việt](docs/TECHSTACK.vi.md)

Homie là nền tảng tìm và thuê phòng trọ trên **web và Android**, kết nối người thuê, chủ trọ và môi giới được cấp quyền trong một quy trình thống nhất. Sản phẩm kết hợp tìm kiếm trên bản đồ, thông tin giá rõ ràng và hồ sơ thuê gắn với mã định danh lâu dài của từng phòng thực tế.

Thị trường ban đầu là TP.HCM, với giao diện sản phẩm bằng tiếng Việt và chi phí hiển thị bằng VND. Các tính năng dưới đây mô tả phạm vi sản phẩm; chi tiết triển khai được trình bày riêng trong [tài liệu kỹ thuật](docs/TECHSTACK.vi.md).

## Tìm kiếm và so sánh

- Tìm theo địa điểm, vùng bản đồ hoặc bán kính, ngân sách, diện tích, tiện ích và tình trạng phòng; danh sách và bản đồ dùng cùng kết quả.
- Xem ảnh, vị trí, tình trạng phòng, tiền thuê, tiền cọc và các khoản phí. Chi phí ước tính theo mức sử dụng có ghi rõ giả định.
- Lưu phòng yêu thích và so sánh tối đa ba phòng.
- Mô tả nhu cầu với trợ lý AI để chuyển thành bộ lọc, bổ sung thông tin còn thiếu và nhận giải thích về phòng phù hợp từ các tin đã duyệt.

## Kết nối và thuê phòng

- Nhắn tin với chủ trọ hoặc môi giới có quyền, đặt lịch xem, xác nhận hoặc hủy lịch và lưu lịch sử xem phòng.
- Giữ chỗ phòng còn trống trong thời hạn nhất định, có kiểm soát khi nhiều người cùng đặt.
- Theo dõi quá trình đặt cọc, hợp đồng, tệp đính kèm, lịch sử thanh toán và thời gian cư trú. Tích hợp đặt cọc bắt đầu ở môi trường thanh toán thử nghiệm.
- Nhận thông báo trong ứng dụng và cập nhật thông tin phòng giữa các phiên, thiết bị.

## Quản lý phòng và độ tin cậy

- Tạo tài khoản, xác nhận email, khôi phục quyền truy cập và quản lý hồ sơ. Một tài khoản có thể có nhiều vai trò đã được duyệt.
- Chủ trọ quản lý tòa nhà, phòng, ảnh, giá và tình trạng cho thuê; môi giới chỉ truy cập phòng được phân công.
- Tách tòa nhà, phòng thực tế và tin đăng để giữ mã phòng và lịch sử thuê khi đăng lại.
- Quản trị viên xác minh nhà trọ, duyệt tin, xử lý nghi trùng và báo cáo; thao tác có lịch sử kiểm tra.
- Người có hồ sơ cư trú hợp lệ được đánh giá công khai ẩn danh; danh tính tác giả chỉ được truy cập nội bộ theo quyền.
- Chuyển nhượng qua các bước chủ trọ duyệt, đăng tin công khai, tiếp nhận ứng tuyển, chọn người và ghi nhận bàn giao.

**Hành trình thuê:** tạo phòng → xác minh → tìm kiếm → liên hệ → xem phòng → giữ chỗ → cọc → hợp đồng và cư trú → đánh giá hoặc chuyển nhượng.

## Nền tảng và công nghệ

| Thành phần | Định hướng công nghệ |
|---|---|
| Web | Next.js, React và TypeScript |
| Android | Kotlin, Android Studio và Gradle |
| Backend dùng chung | API Next.js, Supabase Auth, PostgreSQL và PostGIS |
| Bản đồ | Leaflet và ảnh nền OpenStreetMap trên web; Google Maps SDK trên Android |
| Tệp và cập nhật | Supabase Storage và sự kiện Realtime theo quyền |
| AI và thanh toán | Lớp tích hợp phía server cho nhà cung cấp LLM và cổng thanh toán |

Web và Android dùng chung tài khoản, dữ liệu phòng và quy tắc nghiệp vụ qua một backend. Android, Storage, Realtime, AI và thanh toán là các tích hợp dự kiến; lựa chọn nhà cung cấp và cơ chế hoạt động được trình bày trong [tài liệu kỹ thuật](docs/TECHSTACK.vi.md).

## Tình trạng phát triển

Repository hiện có bộ khung Android Kotlin trong `src/`, gồm Activity, layout XML và cấu hình Gradle. Ứng dụng web, backend dùng chung và các tích hợp sản phẩm dự kiến được đưa vào repository này. Danh sách tính năng mô tả phạm vi sản phẩm cần phát triển.

## Tài liệu

[Tài liệu kỹ thuật — English](docs/TECHSTACK.md) · [Tiếng Việt](docs/TECHSTACK.vi.md): công nghệ, kiến trúc, hợp đồng API, tích hợp Android, giao dịch thuê và thiết lập phát triển.

## Đội ngũ

| MSSV | Họ và tên |
|---|---|
| 24125028 | Trương Thị Mỹ Duyên |
| 24125080 | Huỳnh Lê Bảo Thi |
| 24125085 | Lê Quốc Vĩ |
| 24125023 | Nguyễn Trọng Văn Viết |
