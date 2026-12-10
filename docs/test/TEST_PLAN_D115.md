# Kế hoạch và kết quả kiểm thử D115 — Trang Quản trị bằng React + TypeScript

| Thuộc tính | Giá trị |
| --- | --- |
| Thay đổi | D115: trang `/admin` viết lại bằng React 19 + TypeScript 6 (Vite 8, React Compiler, TanStack Query 5), kiểu API sinh từ OpenAPI; thiết kế lại giao diện, không ảnh minh hoạ |
| Phiên bản mã | nhánh `ui/sang/SCRUM-164-admin-react` |
| Người lập | Võ Thanh Sang |
| Ngày | 05/12/2026 |

## 1. Mục tiêu

1. **Giữ nguyên chức năng**: đủ 7 tab và mọi thao tác của bản JavaScript cũ.
2. **Kiểu khớp backend**: đường dẫn và thân yêu cầu lấy từ `openapi.json`; sai thì build đỏ.
3. **Bản build khớp mã nguồn**: tệp trong `static/app/` đúng là kết quả build của `frontend/src`.
4. **Không ảnh hưởng trang khác**: CSS gắn dưới `#admin-root`, các trang Jinja chạy như cũ.

## 2. Các tầng

| Tầng | Kiểm cái gì | Lệnh |
| --- | --- | --- |
| Kiểu | Mọi lời gọi API khớp `schema.d.ts` và `types.ts` | `cd frontend && npm run typecheck` |
| Lint | ESLint 10 + typescript-eslint + react-hooks 7 (luật React Compiler) | `npm run lint` |
| Unit (Vitest) | Lọc, sắp xếp, đếm vai trò, nhãn trạng thái, đọc email, CSV không chứa mật khẩu | `npm test` |
| Build | Vite ra `admin.js`, `admin.css`; CI so với bản đã commit | `npm run build && git diff --exit-code src/aicefr/api/static/app` |
| Python | Trang `/admin` chỉ mở cho admin; tệp tĩnh có trong package-data | `pytest tests/test_admin_access.py tests/test_security.py tests/test_web.py` |
| E2E (Playwright) | Tạo tài khoản và phiếu, đổi vai trò trong ngăn chi tiết, sửa ngưỡng, khung Google, kích hoạt mô hình | `pytest tests/e2e/test_accounts_e2e.py tests/e2e/test_profile_e2e.py tests/e2e/test_google_setup_e2e.py tests/e2e/test_ui_e2e.py -k admin` |
| E2E quản trị đầy đủ | Mọi trang admin mở được, 7 tab, menu dòng, thao tác hàng loạt, ngăn chi tiết, xoá dữ liệu, giá, đơn, AI, vận hành, màn điện thoại; test đỏ khi có lỗi trình duyệt hay API trả lỗi | `pytest tests/e2e/test_admin_e2e.py` (máy chủ riêng, bật tính lượt) |
| Quyền | Admin gọi được mọi API `STAFF_ONLY` của các trang giảng viên | `pytest tests/test_admin_access.py -k staff` |

## 3. Test case

| Mã | Mô tả | Kết quả mong đợi |
| --- | --- | --- |
| TC-RX-U01 | `visibleAccounts` lọc theo vai trò, trạng thái, từ khoá (email, tên, mã) | Đúng danh sách, không đổi mảng gốc |
| TC-RX-U02 | `roleCounts` | Đếm đúng từng vai trò và tổng |
| TC-RX-U03 | `stateChips` | Đúng nhãn: Đã tắt, Chờ đổi mật khẩu tạm… |
| TC-RX-U04 | `parseEmails` | Tách theo dòng, dấu phẩy, chấm phẩy; chữ thường; không trùng |
| TC-RX-U05 | `accountsCsvRows` | Không có cột mật khẩu |
| TC-RX-E01 | Tạo tài khoản giảng viên, in phiếu, ẩn phiếu phải xác nhận | Phiếu có mật khẩu tạm; ẩn xong không còn phiếu |
| TC-RX-E02 | Mở ngăn chi tiết, đổi vai trò | Vai trò mới hiện ngay, nhật ký có "Đổi vai trò" |
| TC-RX-E03 | Sửa ngưỡng thời lượng | Phiên bản `qc-…` mới; trang nộp bài đọc ngưỡng mới |
| TC-RX-E04 | Khung Google | Hiện địa chỉ chuyển hướng, Client ID; không lộ client secret |
| TC-RX-E05 | Kích hoạt mô hình rồi huỷ | Mô hình đang chấm không đổi |
| TC-AD-E01 | Admin mở mọi trang trên thanh bên và menu tài khoản | 200, có nội dung, không cuộn ngang, không lỗi |
| TC-AD-E02 | Mở 7 tab, phím mũi tên, tải lại trang | Mỗi tab có dữ liệu, không hộp lỗi, giữ tab theo `#` |
| TC-AD-E03 | Tạo tài khoản: để trống, email trùng, Huỷ | Báo thiếu email; trùng đếm một lần; đóng được |
| TC-AD-E04 | Menu dòng: cấp mật khẩu tạm, đăng xuất mọi thiết bị, tắt, bật | Hỏi trước; dòng đổi trạng thái; có phiếu |
| TC-AD-E05 | Chọn 2 dòng: tải CSV, tắt, bật, đổi vai trò | Cả hai dòng đổi; CSV không có mật khẩu |
| TC-AD-E06 | Lọc vai trò, trạng thái, tìm, sắp xếp, tải CSV | Đúng dòng; `aria-sort` đổi; CSV có BOM |
| TC-AD-E07 | Ngăn chi tiết: sửa tên, tặng lượt hai lần cùng lý do, xoá tài khoản | Lần hai không cộng; xoá cần gõ lại email |
| TC-AD-E08 | Tài khoản của chính mình | Không ô chọn, không menu, không nút tắt |
| TC-AD-E09 | Từ ngăn chi tiết sang tab Dữ liệu, xoá hai bước | Email điền sẵn; nút chỉ bật khi gõ đúng email |
| TC-AD-E10 | Xem trước với email không có | Báo lỗi, không mở bước xác nhận |
| TC-AD-E11 | Sửa giá, thêm và bỏ gói | Giá giữ sau khi tải lại; số dòng gói đúng |
| TC-AD-E12 | Đơn hàng: lọc theo trạng thái | Nút lọc bật, bảng hiện |
| TC-AD-E13 | AI viết lại: Làm mới | Gọi lại API |
| TC-AD-E14 | Vận hành: sức khoẻ, số liệu, lọc nhật ký; nút sức khoẻ ở đầu trang | Lọc đúng; nút mở tab Vận hành |
| TC-AD-E15 | Màn 375 px | Không cuộn ngang ở 3 tab |
| TC-AD-E16 | Mở thẳng `/admin/config`, chuyển tab, nút quay lại / tiến tới, link cũ `/admin#erase` | Đúng tab; lịch sử theo tab; link cũ về `/admin/erasure` |
| TC-AD-A01 | Admin gọi mọi API `STAFF_ONLY` | Không 401, không câu từ chối vai trò |
| TC-AD-A02 | `/admin/<tab>` qua cùng cổng admin; tên tab lạ | 7 trang chỉ admin vào; tên lạ 404; `/admin/study` vẫn 301 |
| TC-AD-A03 | `/admin/ops` cũ (SCRUM-165) | 301 về `/admin`, mở tab Tổng quan |
| TC-TF-E01 | Giảng viên tạo lớp, mời sinh viên (một email có, một không), huỷ lời mời, bật/đổi/tắt mã vào lớp, lưu trữ rồi khôi phục (SCRUM-172) | Lớp mở ngay sau khi tạo; đổi mã và lưu trữ hỏi trước; báo "không tìm thấy"; ô nhập trống lại sau khi gửi |
| TC-TF-E02 | Bấm "Tạo lớp" khi tên trống | Trình duyệt chặn (`required`), không có yêu cầu nào tới máy chủ |
| TC-TF-E03 | Sinh viên chọn band A2 → B1; giảng viên xem nhóm B1, chưa chọn lộ trình rồi bấm giao, chọn lộ trình đã xuất bản rồi giao | Báo "Hãy chọn một lộ trình…"; hộp xác nhận; "Đã giao…"; liên kết "Soạn lộ trình cho nhóm" mang đúng band |
| TC-TF-E04 | Quản trị viên tạo lớp kèm giảng viên, phân công thêm một người, bỏ phân công | Số giảng viên 1 → 2 → 1; quản trị viên "Thêm" sinh viên trực tiếp |
| TC-TF-E05 | Ngân hàng đề: thêm đề ngắn quá, thêm đề đúng, sửa, tìm theo từ khoá (không phân biệt hoa thường), tắt, lọc "Đã tắt", tải lại | Báo đủ 10 ký tự; tab theo band vừa lưu; từ khoá về chữ thường; tab nhớ qua lần tải lại |
| TC-TF-E06 | Lộ trình: tạo, thêm hai chặng, đưa chặng lên, xoá chặng trống, huỷ rồi xác nhận xuất bản, gỡ xuất bản | Mỗi bước đổi dữ liệu hỏi trước; trạng thái "Nháp"/"Sinh viên đang thấy" đúng; có liên kết Xuất JSON |
| TC-TF-E07 | Mở `/teach?compose=1&band_from=A2&band_to=B1` (từ nhóm band của lớp) | Hộp Ghép lộ trình mở sẵn, hai ô band đã chọn |
| TC-TF-E08 | Sinh viên gọi API soạn lộ trình | 403 |
| TC-TF-E09 | `/teach`, `/teach/tasks`, `/teach/classes` ở 390 px và 1440 px | Không cuộn ngang; không lỗi trình duyệt, không API lỗi |

## 4. Kết quả (05/12/2026, máy của người lập)

| Tầng | Kết quả |
| --- | --- |
| Kiểu, lint | Đạt, 0 lỗi |
| Unit (Vitest) | 7/7 đạt |
| Build | Đạt: `admin.js` 253 kB (gzip 79 kB), `admin.css` 24 kB |
| Python | `test_security`, `test_web`, `test_art`, `test_admin_access`, `test_frontend_contracts`, `test_d068_navigation`, `test_d078_band_only`, `test_contracts`: 249 đạt |
| E2E | TC-RX-E01 đến E04 đạt. TC-RX-E05 (`test_admin_activation_asks_first_and_only_compatible_models_offer_it`) không đạt, **lỗi có sẵn trên `dev`** trước thay đổi này: test so `inner_text` (có xuống dòng) với `to_have_text` (không xuống dòng) |

## 5. Lỗi tìm thấy khi dò và đã sửa

| Lỗi | Sửa |
| --- | --- |
| Bản triển khai không tính lượt vẫn hiện "Tặng lượt"; bấm thì máy chủ trả 409 | Chỉ hiện khi `/api/v1/admin/prices` báo `metering: true` |
| Menu thao tác của dòng bị cột thao tác `sticky` (staff.css) của các dòng dưới đè lên | Menu vẽ ra ngoài bảng (React portal vào `<body>`) |
| Ngăn chi tiết bị CSS cũ `body.staff #account-dialog` ép rộng 860 px | Chọn lọc mạnh hơn dưới `#admin-root` |
| Trên điện thoại, nút tab và nút lọc bị `style.css` kéo rộng 100 % | Các nút đó giữ kích thước riêng dưới 760 px |

## 6. Giới hạn

- Kiểu phản hồi viết tay (`types.ts`), vì backend trả dict; đổi tên trường trong dict không làm build đỏ.
- Ảnh sơ đồ `images/02b_kien_truc.png`, `images/06_deployment.png` chưa vẽ lại theo nguồn `.puml`, `.mmd` đã sửa.
