# Đóng góp cho Homie

[English](CONTRIBUTING.md) · **Tiếng Việt**

Cách nhóm làm việc với Git để pull request được merge trơn tru. Các lệnh chạy được trong PowerShell và Git Bash.

## 1. Nhánh

- `main` luôn chạy được. `main` chỉ thay đổi qua pull request. Không ai push thẳng lên `main`, không ai force push `main`.
- Tên nhánh: `<type>/<HM-id>-<mô-tả-ngắn>`, chữ thường, nối bằng dấu gạch ngang. Các type: `feat`, `fix`, `docs`, `chore`, `refactor`, `test`. Ví dụ: `feat/HM-30-search-endpoint`. Hai nhánh có sẵn `feat/web-ui-port` và `feat/api-backend` giữ nguyên tên.
- Một nhánh cho một task (hoặc một phần của task). Nhánh sống tối đa 2 ngày. Luôn tạo nhánh từ `main` mới nhất.

## 2. Quy trình hằng ngày

```powershell
# Bắt đầu
git switch main
git pull --ff-only
git switch -c feat/HM-30-search-endpoint

# Làm việc: commit nhỏ, kiểm tra trước mỗi commit
npm run lint
npm run typecheck
git add <files>
git commit -m "feat(api): add search endpoint"

# Push sớm để mọi người thấy công việc
git push -u origin feat/HM-30-search-endpoint

# Cập nhật khi main đã thay đổi (merge, không rebase, để không ai phải force push)
git fetch origin
git merge origin/main
# giải quyết xung đột ở máy bạn, chạy các kiểm tra, rồi
git push
```

Không bao giờ dùng `git push --force` trên nhánh dùng chung. Trên nhánh của riêng bạn chỉ dùng `git push --force-with-lease`, và chỉ khi bạn đã rebase.

## 3. Commit

[Conventional Commits](https://www.conventionalcommits.org/): `type(scope): subject`.

- Dùng thể mệnh lệnh, dưới 72 ký tự, không có dấu chấm cuối.
- Type: `feat`, `fix`, `docs`, `chore`, `refactor`, `test`, `ci`, `deps`.
- Scope: `web`, `api`, `docs`, `ci`, `deps`, `repo`.
- Phần thân giải thích lý do khi lý do không hiển nhiên.
- Mỗi commit một thay đổi logic. Không tạo commit chỉ đổi ký tự xuống dòng hoặc định dạng hàng loạt file.

```text
feat(api): add search endpoints
fix(web): keep the compare bar above the footer
docs(repo): add contributing guide
ci(ci): cache npm in the CI workflow
deps(api): add zod for request validation
```

## 4. Pull request

- Mở PR khi công việc đã có thể review, không cần đợi hoàn hảo. Dùng PR **draft** cho việc đang làm dở.
- Tiêu đề: `type(scope): subject (HM-xx)`. Ví dụ: `feat(api): add search endpoints (HM-30)`.
- Kích thước: nên dưới 400 dòng thay đổi, không tính `package-lock.json`. Việc lớn hơn thì chia thành nhiều PR.
- Điền mẫu PR. Gắn mã task trên Timeline. Thêm ảnh chụp màn hình cho thay đổi giao diện, và ví dụ request/response cho thay đổi API.
- Người review là **Người check** của task. Cần ít nhất 1 approval và check **CI** xanh trước khi merge. Tác giả không tự merge PR của mình khi chưa được approve. Trả lời mọi comment review; người review đánh dấu resolved.
- Cách merge: **squash merge**, dùng tiêu đề PR làm nội dung commit. Xóa nhánh sau khi merge.
- Sau khi merge: dán link PR vào cột **Link minh chứng** trên Timeline và chuyển task sang Chờ review hoặc DONE theo quy tắc của nhóm.

## 5. Tránh xung đột

- **Phân vùng sở hữu:** `apps/web` là frontend, `apps/api` là backend. PR tính năng chỉ sửa vùng của mình cùng test và tài liệu của nó.
- **File dùng chung** (`package.json` gốc, `package-lock.json`, tsconfig, ESLint, Prettier, CI, README) được sửa trong một PR nhỏ riêng, merge nhanh, rồi mọi người merge `main`.
- **`package-lock.json`:** không sửa hay giải quyết xung đột bằng tay. Khi có xung đột, lấy bản của main, chạy `npm install`, rồi commit kết quả:

  ```powershell
  git checkout origin/main -- package-lock.json
  npm install
  git add package-lock.json
  git commit -m "chore(deps): refresh package-lock.json"
  ```

- Chỉ thêm dependency bằng `npm install <pkg> --workspace @homie/<app>`, trong cùng PR đang dùng nó.
- Chạy Prettier trước khi commit (`npm run format`). `.gitattributes` ép dùng LF. Không định dạng lại file bạn không sửa.
- Không đổi tên hoặc di chuyển file trong PR có sửa nội dung file đó, trừ khi đó là mục đích của PR.
- Merge `main` vào nhánh của bạn ít nhất mỗi ngày một lần khi PR còn mở, và luôn làm ngay trước khi nhờ review.

## 6. Định nghĩa hoàn thành của một PR

- `npm run typecheck`, `npm run lint`, `npm test` và `npm run build` đều pass ở máy bạn và trên CI.
- Logic mới có test.
- Tài liệu đã cập nhật.
- Không có secret, file `.env`, file sinh tự động, hay `.design-reference`.

## 7. Cài đặt repository (danh sách cho trưởng nhóm)

Các mục này không đặt được từ code. Trưởng nhóm cấu hình trên GitHub (Settings):

- [ ] Bảo vệ `main`: bắt buộc pull request, 1 approval, status check **CI** pass, nhánh phải cập nhật mới nhất trước khi merge; không force push; không cho xóa.
- [ ] Chỉ cho phép **squash merge**.
- [ ] Tự động xóa nhánh sau khi merge.
- [ ] Nhánh mặc định là `main`.

## 8. Xử lý sự cố thường gặp

**`git push` bị từ chối.** Có người đã push lên nhánh của bạn, hoặc nhánh của bạn bị tụt lại. Chạy `git fetch origin`, rồi `git merge origin/main` (hoặc `git pull` nếu bản trên remote của chính nhánh bạn đã đổi), chạy các kiểm tra và push lại. Không force push.

**Xung đột ở `package-lock.json`.** Không sửa tay. Lấy bản của main và để npm tạo lại:

```powershell
git checkout origin/main -- package-lock.json
npm install
git add package-lock.json
git commit
```

**Lỡ commit lên `main`.** Nếu chưa push, chuyển các commit sang nhánh mới và đưa `main` ở máy về như cũ:

```powershell
git switch -c feat/HM-xx-my-change   # nhánh mới giữ lại các commit của bạn
git switch main
git reset --hard origin/main         # chỉ làm khi chưa push gì cả
```

`git reset --hard` làm mất thay đổi chưa commit, nên chạy `git status` trước. Nếu đã push lên `main`, hãy dừng lại và báo trưởng nhóm; không tự sửa bằng force push.

**Sai ký tự xuống dòng.** `.gitattributes` và `.editorconfig` yêu cầu LF. Nếu một file hiện là đã đổi toàn bộ, chạy `git add --renormalize .` rồi xem `git diff --stat`. Không commit thay đổi chỉ đảo ký tự xuống dòng.
