# Homie

[English](README.md) · **Tiếng Việt**

Homie giúp người dùng tìm và so sánh phòng trọ tại TP.HCM. Web PA4 dùng React và TypeScript. Web gọi API Express để tìm phòng, đặt điểm đến, xem chi tiết và so sánh. Bản demo dùng dữ liệu phòng mẫu trên MongoDB Atlas. [Tài liệu API](apps/api/README.md)

Bạn tham gia viết code? Đọc [CONTRIBUTING.vi.md](CONTRIBUTING.vi.md) để biết quy trình Git, quy tắc commit và quy trình pull request.

## Cấu trúc thư mục

```text
.
├── apps/
│   ├── web/                       # Frontend React (Vite, TypeScript strict)
│   │   ├── index.html             # Nạp Be Vietnam Pro và Material Symbols
│   │   ├── eslint.config.js       # Cấu hình ESLint (flat config)
│   │   ├── vite.config.ts         # Server phát triển, alias @/, proxy /health
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── main.tsx           # Điểm vào
│   │       ├── app/               # App, router, đường dẫn route, providers
│   │       ├── pages/             # Mỗi route một component
│   │       ├── features/          # Mã theo tính năng, mỗi nơi có components và hooks
│   │       │   ├── search/        # Ô tìm kiếm, bộ lọc, kết quả, phân tích AI, thanh so sánh
│   │       │   ├── room-details/  # Các phần của trang chi tiết phòng và thanh bên
│   │       │   ├── compare/       # Cột so sánh, gợi ý AI, chọn từ phòng đã lưu
│   │       │   └── map/           # Bản đồ Leaflet (tile OpenStreetMap), tuyến đường, hộp thoại
│   │       ├── components/        # Component dùng chung
│   │       │   ├── ui/            # Button, Chip, Dialog, Toast, ...
│   │       │   ├── layout/        # Header, footer, breadcrumb, bố cục chung
│   │       │   ├── rooms/         # Thẻ phòng và lời nhắc
│   │       │   └── destination/   # Chip, hộp thoại và thông báo điểm đến
│   │       ├── services/          # API client và trạng thái lưu trong trình duyệt
│   │       ├── data/              # Danh sách tiện nghi và địa điểm
│   │       ├── lib/               # Logic thuần: chấm điểm, di chuyển, định dạng
│   │       ├── hooks/             # Hook React và store dùng chung
│   │       ├── types/             # Kiểu TypeScript dùng chung
│   │       └── styles/            # Design token và CSS toàn cục
│   └── api/                       # Backend Express (xem apps/api/README.md)
│       ├── src/
│       │   ├── app.ts             # createApp(): ứng dụng Express, không listen
│       │   ├── server.ts          # Khởi động, tắt an toàn
│       │   ├── container.ts       # Điểm lắp ráp dependency
│       │   ├── config/            # Biến môi trường đã kiểm tra
│       │   ├── common/            # Lỗi, kiểm tra dữ liệu, logger, hàm hỗ trợ
│       │   ├── domain/            # Kiểu Room, Search, Commute, Evaluation
│       │   ├── modules/           # Các module tính năng
│       │   │   ├── searches/      # Endpoint tìm kiếm
│       │   │   ├── places/        # Gợi ý địa điểm
│       │   │   ├── rooms/         # Chi tiết phòng và so sánh
│       │   │   ├── scoring/       # Logic chấm điểm thuần
│       │   │   ├── commute/       # Ước tính và dịch vụ di chuyển
│       │   │   └── nlp/           # Phân tích câu truy vấn (luật, Gemini)
│       │   ├── infrastructure/    # Hệ thống bên ngoài
│       │   │   ├── repositories/  # Repository bộ nhớ và MongoDB
│       │   │   ├── clients/       # Gemini, định tuyến, geocoding
│       │   │   └── db/            # Schema mongoose, index, seed
│       │   ├── scripts/           # Lệnh seed dữ liệu
│       │   ├── data/seed/         # Phòng mẫu, địa điểm, ga metro
│       │   └── test-utils/        # Hàm hỗ trợ test end-to-end
│       ├── .env.example           # Mẫu biến môi trường
│       ├── .prettierignore        # File Prettier bỏ qua
│       ├── README.md              # Cách chạy, endpoint, quyết định thiết kế
│       ├── eslint.config.js
│       ├── vitest.config.ts
│       ├── package.json
│       ├── tsconfig.json
│       └── tsconfig.build.json    # Cấu hình build không gồm test
├── .editorconfig                  # Cài đặt editor (LF, 2 dấu cách)
├── .gitattributes                 # Ép dùng xuống dòng LF
├── .github/                       # CI và mẫu pull request
│   ├── workflows/
│   │   └── ci.yml                 # CI: typecheck, lint, test, build
│   └── pull_request_template.md   # Mẫu pull request
├── .gitignore
├── .prettierignore                # File Prettier bỏ qua
├── .prettierrc.json               # Cấu hình Prettier
├── CONTRIBUTING.md                # Quy trình Git, commit, pull request
├── CONTRIBUTING.vi.md             # Cùng nội dung bằng tiếng Anh
├── package.json                   # Cấu hình workspace và lệnh npm
├── package-lock.json              # Phiên bản dependency của cả hai workspace
├── README.md
└── README.vi.md
```

## Chạy trên Windows

Dùng Node.js 24 LTS (từ 24.22.3 trong nhánh 24.x) và npm 11. Mở PowerShell tại thư mục gốc của repo, nơi chứa README này và `package.json`.

```powershell
node --version
npm.cmd --version
npm.cmd ci
```

Chạy API trong cửa sổ PowerShell thứ nhất, từ thư mục gốc.

```powershell
npm.cmd run dev:api
```

Chạy frontend trong cửa sổ PowerShell thứ hai, cũng từ thư mục gốc.

```powershell
npm.cmd run dev:web
```

Mở [Homie](http://127.0.0.1:5173/). Vite chuyển `/api/v1` và `/health` tới backend ở cổng 3000. Để chạy demo với Atlas, cấu hình `HOMIE_DEMO_MONGODB_URI` trong `apps/api/.env` và chạy `npm.cmd run dev:demo` ở terminal API. Lệnh này chọn database `homie`. [Cấu hình database demo](apps/api/README.md#run-the-atlas-demo)

Setup mặc định chạy được mà không cần file môi trường. Web dùng cổng `5173`, API dùng cổng `3000`.

## Tổng duyệt demo PA4

Tình huống 3–5 phút dành cho sinh viên tìm phòng dưới 4 triệu có máy lạnh để đi học tại ĐH Bách Khoa.

| Bước | Thao tác | Kết quả cần thấy |
| --- | --- | --- |
| 1 | Chạy `npm.cmd run dev:demo` và `npm.cmd run dev:web` trong hai terminal. Mở [Homie](http://127.0.0.1:5173/) trong cửa sổ trình duyệt mới không dùng lại dữ liệu phiên cũ. | Trang chủ có thẻ phòng và ảnh. [Health qua Vite](http://127.0.0.1:5173/health) trả `"status":"ok"` và `"dataSource":"mongo"`. |
| 2 | Tìm **Phòng dưới 4 triệu gần ĐH Bách Khoa, có máy lạnh**, rồi chọn điểm đến **ĐH Bách Khoa**. | Thẻ phòng hiện thời gian đi. Đặt điểm đến giữ nguyên `searchId` của lượt tìm. |
| 3 | Bấm **Phân tích** rồi bấm **F5**. | Có điểm phù hợp. Lượt phân tích có `searchId` mới. F5 đọc lại cùng lượt phân tích và giữ thứ tự, điểm, thời gian đi. |
| 4 | Mở chi tiết một phòng và quay lại kết quả. Chọn **Phòng yên tĩnh Xô Viết Nghệ Tĩnh** và **Phòng có gác gần Bách Khoa**, rồi bấm **Xem so sánh**. | Danh sách, chi tiết và so sánh khớp về tên, giá và ảnh. Hai phòng hiển thị cạnh nhau với hai ảnh riêng. |
| 5 | Trong màn hình so sánh, mở **Xem bản đồ**. Đổi điểm đến sang **Landmark 81** và mở lại bản đồ nếu cần. | Cùng `searchId`. Metro của phòng Xô Viết Nghệ Tĩnh chuyển từ **Chưa có phương án Metro cho chặng này** sang khoảng **31 phút** (ước tính), ga **Công viên Văn Thánh**. Phòng gần Bách Khoa vẫn hiện thông báo chưa có phương án Metro. |

Có thể mở DevTools → Network và lọc `/api/v1` để kiểm tra lượt tìm mới trả HTTP `201`, còn đổi điểm đến, đọc lại, chi tiết và so sánh trả `200`. Thử các profile fixture trên `homie_test`, dùng `homie` cho buổi demo. [Cấu hình Atlas và lệnh kiểm thử MongoDB](apps/api/README.md#run-the-atlas-demo)

## Bản đồ

Web vẽ bản đồ bằng [Leaflet](https://leafletjs.com/) và react-leaflet trên tile công cộng của OpenStreetMap; tuyến đường lấy từ API (xem [Routing service](apps/api/README.md#routing-service-osrm)). react-leaflet 5 phát hành theo giấy phép Hippocratic 2.1; Leaflet theo BSD-2-Clause.

Tile là dịch vụ miễn phí dùng chung. Làm đúng [chính sách dùng tile](https://operations.osmfoundation.org/policies/tiles/):

- Luôn hiện ghi công "© OpenStreetMap contributors" kèm liên kết, như component bản đồ đang làm.
- Trình duyệt phải gửi Referer hợp lệ: không thêm `Referrer-Policy` làm mất Referer.
- Chỉ tải phần người dùng đang xem. Không tải hàng loạt, không tải trước, không tạo bản ngoại tuyến; để trình duyệt cache tile.
- Dịch vụ không cam kết luôn sẵn sàng. Triển khai công khai có lượng truy cập thật cần máy chủ tile riêng hoặc nhà cung cấp trả phí.

Khi không tải được tile hoặc tuyến đường, bản đồ vẫn hiện các điểm và báo ngắn gọn.

## Kiểm tra, test và build

Chạy từ thư mục gốc.

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build
```

### Đo độ phủ (Coverage) & System Test (E2E)

Mỗi loại kiểm thử và báo cáo coverage đều chạy bằng 1 lệnh duy nhất từ thư mục gốc:

| Lệnh chạy | Chức năng | Thư mục xuất báo cáo |
|---|---|---|
| `npm.cmd run test:cov` | Unit test kèm V8 coverage (`Vitest + @vitest/coverage-v8`) cho cả API và Web | `apps/api/coverage/unit/`<br>`apps/web/coverage/unit/` |
| `npm.cmd run test:e2e` | Chạy Cypress E2E system test (tự bật API ở chế độ memory và Web; việc tải ảnh được giả lập, không cần key Cloudinary) | In kết quả trên terminal |
| `npm.cmd run test:e2e:cov` | Chạy Cypress E2E kèm system coverage (`c8` cho API, `Istanbul` cho Web) | `apps/api/coverage/system/`<br>`apps/web/coverage/system/` |

Định dạng code bằng `npm.cmd run format`.

Kết quả build nằm ở `apps/web/dist/` và `apps/api/dist/`.

## Nhóm 05

| MSSV | Họ và tên |
|---|---|
| 24125028 | Trương Thị Mỹ Duyên |
| 24125080 | Huỳnh Lê Bảo Thi |
| 24125085 | Lê Quốc Vĩ |
| 24125023 | Nguyễn Trọng Văn Viết |
