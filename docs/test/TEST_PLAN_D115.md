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
| E2E (Playwright) | Tạo tài khoản và phiếu, đổi vai trò trong ngăn chi tiết, sửa ngưỡng, kích hoạt mô hình | `pytest tests/e2e/test_accounts_e2e.py tests/e2e/test_profile_e2e.py tests/e2e/test_google_setup_e2e.py tests/e2e/test_ui_e2e.py -k admin` |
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
| ~~TC-RX-E04~~ | Khung Google *(gỡ ngày 05/12/2026: khung đã bỏ khỏi vùng Cấu hình)* | — |
| TC-RX-E05 | Kích hoạt mô hình rồi huỷ | Mô hình đang chấm không đổi |
| TC-AD-E01 | Admin mở mọi trang trên thanh bên và menu tài khoản | 200, có nội dung, không cuộn ngang, không lỗi |
| TC-AD-E02 | Mở 6 vùng từ thanh bên, tải lại trang | Mỗi vùng có dữ liệu, không hộp lỗi; chuyển vùng không tải lại trang; mục đang mở có `aria-current`, tiêu đề trang là tên vùng; không còn thanh tab và khung Google; tải lại giữ vùng theo địa chỉ |
| TC-AD-E03 | Tạo tài khoản: để trống, gõ email cách nhau bằng dấu cách hoặc dấu phẩy, email trùng, chữ không phải email, Backspace, nút bỏ tag, Huỷ | Ngăn mở là con trỏ ở ô Email; báo thiếu email; mỗi email thành một tag, trùng chỉ một tag; chữ không phải email bị báo và ngăn không đóng; Backspace ở ô trống bỏ tag cuối; đóng được |
| TC-AD-E04 | Menu dòng: cấp mật khẩu tạm, đăng xuất mọi thiết bị, tắt, bật | Hỏi trước; dòng đổi trạng thái; có phiếu |
| TC-AD-E05 | Chọn 2 dòng: tải CSV, tắt, bật, đổi vai trò | Cả hai dòng đổi; CSV không có mật khẩu |
| TC-AD-E06 | Lọc vai trò, trạng thái, tìm, sắp xếp, tải CSV | Đúng dòng; `aria-sort` đổi; CSV có BOM |
| TC-AD-E07 | Ngăn chi tiết (không lặp thao tác của menu hàng): một nút "Lưu thay đổi" cho tên, email, vai trò, tặng lượt; tặng hai lần cùng lý do; xoá tài khoản | Nút lưu chỉ bật khi có thay đổi, "Hoàn tác" tắt lại; một lần xác nhận lưu cả tên và lượt; lần hai không cộng; xoá cần gõ lại email |
| TC-AD-E08 | Tài khoản của chính mình | Không ô chọn, không menu, không nút tắt |
| TC-AD-E09 | Menu hàng chỉ còn một đường vào ngăn chi tiết ("Xem và sửa"); mở bước xoá dữ liệu bài nói trong ngăn | Menu không có "Đổi vai trò", "Tặng lượt", "Xoá dữ liệu bài nói…", "Xoá tài khoản…"; bước xoá đóng sẵn, mở ra hiện số bài nói sẽ xoá; nút chỉ bật khi gõ đúng email của người học này |
| TC-AD-E10 | Ngăn chi tiết của giảng viên, mở bước xoá tài khoản | Bước xoá tài khoản đóng sẵn, mở được trong ngăn; không có mục xoá dữ liệu bài nói |
| TC-AD-E11 | Sửa giá, thêm và bỏ gói | Giá giữ sau khi tải lại; số dòng gói đúng |
| TC-AD-E12 | Đơn hàng: 23 đơn do người học đặt qua API thật; tìm theo người mua và mã đơn, lọc trạng thái và thời gian, sang trang | "1–20 trong 23" rồi "21–23 trong 23", nút Trang sau tắt ở trang cuối; mã đơn viết thường ra đúng một đơn; "Đã thanh toán" rỗng và có "Bỏ lọc"; "Hôm nay" giữ đủ 23 |
| TC-AD-E13 | AI viết lại: Làm mới | Gọi lại API |
| TC-AD-E14 | Tổng quan: số liệu bài nộp và ba thẻ Tài khoản, AI viết lại, Doanh thu; đã bỏ tình trạng hệ thống và nhật ký thao tác (SCRUM-172) | Bốn ô số, ba thẻ không lỗi, thẻ không có nút riêng (thanh tab đã mở từng khu vực); không còn hai mục đã bỏ |
| TC-AD-E15 | Màn 375 px, cả 6 vùng | Không cuộn ngang; không ô nhập, nút hay dòng nào vượt khung chứa; mở ngăn điều hướng, chọn Đơn hàng thì ngăn đóng và vùng mở |
| TC-AD-E17 | Cấu hình ở 320, 375, 472, 700, 820, 1024, 1280, 1440 px | Không ô giá, dòng gói tháng hay gói lượt nào vượt nhóm của nó; không con số nào bị cắt trong ô nhập; không cuộn ngang |
| TC-AD-E16 | Mở thẳng `/admin/config`, chuyển vùng, nút quay lại / tiến tới, link cũ `/admin#erase`, `/admin/erasure` | Đúng vùng; lịch sử theo vùng; link cũ về vùng Tài khoản `/admin/accounts` |
| TC-AD-E18 | `/teach/classes`, quản trị viên: chọn giảng viên và sinh viên bằng ô tag (SCRUM-182) | Gõ tên hoặc email ra gợi ý đúng vai trò; sinh viên không hiện trong ô giảng viên; người đã ở trong lớp không hiện lại; email gõ đủ thành tag; Backspace bỏ tag cuối; tạo lớp, phân công, thêm sinh viên đều chạy; sinh viên chưa chọn band thành một nhóm, giao lộ trình cho nhóm qua hộp xác nhận của ứng dụng; dấu ⓘ hiện lời giải thích khi focus; lớp mở bằng cả hàng, có nút quay lại danh sách |
| TC-AD-E19 | `/teach/classes`, giảng viên: mời sinh viên bằng tag email | Không có danh bạ, trang không gọi `/api/v1/admin/accounts`; chữ không phải email bị từ chối; email gõ đủ thành tag và gửi được lời mời |
| TC-AD-E20 | `/admin/config`: kiểm tra từng ô ngưỡng và ô giá trước khi gửi (SCRUM-182) | Ô ngoài khoảng, ô trống, ngưỡng chuyển duyệt thấp hơn ngưỡng từ chối, giá trống, giá lẻ đều báo ngay dưới ô; bấm lưu không gửi gì lên máy chủ, số vừa gõ còn nguyên, con trỏ về ô sai đầu tiên; hộp xác nhận gọi tên tiêu chí bằng tiếng Việt |
| TC-AD-E21 | `/teach/stats`: xem thống kê từng lớp (SCRUM-182) | Giảng viên một lớp: không có ô chọn, tiêu đề khối là tên lớp. Có lớp thứ hai: ô chọn hiện, mục đầu "Tất cả lớp của tôi", chọn một lớp thì tiêu đề đổi, địa chỉ có `?class=`, tải lại vẫn đúng lớp; màn 375 px không tràn ngang |
| TC-AD-E22 | `/teach/review`: duyệt bài từng lớp (SCRUM-182) | Giảng viên hai lớp: ô chọn lớp hiện; chọn một lớp thì địa chỉ có `?class=`, chỉ còn bài của lớp đó, "Duyệt bài tiếp theo" và đường về hàng đợi ở trang duyệt giữ lớp; lớp không có bài chờ ghi rõ tên lớp; trang lớp có hai lối tắt sang thống kê và hàng đợi của lớp |
| TC-AD-A01 | Admin gọi mọi API `STAFF_ONLY` | Không 401, không câu từ chối vai trò |
| TC-AD-A02 | `/admin/<tab>` qua cùng cổng admin; tên tab lạ | 7 trang chỉ admin vào; tên lạ 404; `/admin/study` vẫn 301 |
| TC-AD-A03 | `/admin/ops` cũ (SCRUM-165) | 301 về `/admin`, mở tab Tổng quan |
| TC-TF-E01 | Giảng viên tạo lớp, mời sinh viên (một email có, một không), huỷ lời mời, bật/đổi/tắt mã vào lớp, lưu trữ rồi khôi phục (SCRUM-172) | Lớp mở ngay sau khi tạo; đổi mã và lưu trữ hỏi trước; báo "không tìm thấy"; ô nhập trống lại sau khi gửi |
| TC-TF-E02 | Bấm "Tạo lớp" khi tên trống | Trình duyệt chặn (`required`), không có yêu cầu nào tới máy chủ |
| TC-TF-E03 | Sinh viên chọn band A2 → B1; giảng viên xem nhóm B1, chưa chọn lộ trình rồi bấm giao, chọn lộ trình đã xuất bản rồi giao | Báo "Hãy chọn một lộ trình…"; hộp xác nhận; "Đã giao…"; liên kết "Soạn mới" mang đúng band; nhóm hiện "đi từ A2 tới B1" |
| TC-TF-E04 | Quản trị viên tạo lớp kèm giảng viên (chọn từ danh sách), phân công thêm một người, bỏ phân công | Số giảng viên 1 → 2 → 1; quản trị viên "Thêm" sinh viên trực tiếp |
| TC-TF-E05 | Ngân hàng đề: thêm đề ngắn quá, thêm đề đúng, sửa, tìm theo từ khoá (không phân biệt hoa thường), tắt, lọc "Đã tắt", tải lại | Báo đủ 10 ký tự; tab theo band vừa lưu; từ khoá về chữ thường; tab nhớ qua lần tải lại |
| TC-TF-E06 | Lộ trình: tạo, thêm hai chặng, đưa chặng lên, xoá chặng trống, huỷ rồi xác nhận xuất bản, gỡ xuất bản | Mỗi bước đổi dữ liệu hỏi trước; huy hiệu "Nháp"/"Đang xuất bản" đúng; chặng đổi chỗ qua menu "Thao tác khác"; không còn Xuất JSON (SCRUM-182) |
| TC-TF-E07 | Mở `/teach?compose=1&band_from=A2&band_to=B1` (từ nhóm band của lớp) | Hộp Ghép lộ trình mở sẵn, hai ô band đã chọn |
| TC-TF-E08 | Sinh viên gọi API soạn lộ trình | 403 |
| TC-TF-E09 | `/teach`, `/teach/tasks`, `/teach/classes` ở 390 px và 1440 px | Không cuộn ngang; không lỗi trình duyệt, không API lỗi |
| TC-AD-C01 | Bỏ giới hạn mỗi người (SCRUM-172): một học viên nâng cấp 6 bài trong ngày | Cả 6 bài được viết; người khác mở bài không phải của mình vẫn 404 (`test_d069_coach.py`) |
| TC-AD-C02 | Tràn sang trả phí: gói miễn phí, hạn mức 1, mức tràn bằng nửa giá một bản | Bản 1 miễn phí, bản 2 bằng khoá trả phí, bản 3 bị từ chối "thử lại vào ngày mai"; gói vẫn Miễn phí (`test_scrum172_coach_overflow.py`) |
| TC-AD-C03 | Không tràn khi mức tràn bằng 0 hoặc thiếu khoá trả phí | Bị từ chối; đặt mức tràn khi thiếu khoá trả lời 409 |
| TC-AD-C04 | Email cho quản trị viên ở 80% và 100% số yêu cầu miễn phí và ngân sách trả phí | Chỉ quản trị viên đang bật và có hộp thư nhận; mỗi mức mỗi ngày một email; giao lại sự kiện không gửi lần hai |

## 4. Kết quả (05/12/2026, máy của người lập)

| Tầng | Kết quả |
| --- | --- |
| Kiểu, lint | Đạt, 0 lỗi |
| Unit (Vitest) | 7/7 đạt |
| Build | Đạt: `admin.js` 253 kB (gzip 79 kB), `admin.css` 24 kB |
| Python | `test_security`, `test_web`, `test_art`, `test_admin_access`, `test_frontend_contracts`, `test_d068_navigation`, `test_d078_band_only`, `test_contracts`: 249 đạt |
| E2E | TC-RX-E01 đến E04 đạt. TC-RX-E05 (`test_admin_activation_asks_first_and_only_compatible_models_offer_it`) không đạt, **lỗi có sẵn trên `dev`** trước thay đổi này: test so `inner_text` (có xuống dòng) với `to_have_text` (không xuống dòng) |

**Lần chạy SCRUM-172 (05/12/2026, máy của người lập, MongoDB thật ở cổng 27019):**

| Tầng | Kết quả |
| --- | --- |
| Kiểu, lint | `tsc`, `eslint`, `ruff check`, `ruff format --check`: đạt |
| Unit (Vitest) | 23/23 đạt |
| Build | Đạt: `admin.js` 377 kB (gzip 116 kB), `admin.css` 34 kB |
| Python | Các test chạm AI viết lại, tính lượt, email, quản trị (`test_d069`…`test_d114`, `test_scrum172_coach_overflow`, `test_d079/d096/d109` email, `test_admin_access`, `test_openapi_export`): đạt hết |
| E2E | `test_admin_e2e`, `test_ui_e2e`, `test_profile_e2e`: 34/34 đạt. TC-RX-E05 đã sửa ở test (đọc `text_content`) |
| Chưa chạy | Gửi email thật qua Resend; gọi khoá trả phí thật của Google (test dùng nhà cung cấp giả) |

**Lần chạy sau khi đưa sáu vùng ra thanh bên, thêm lọc và phân trang đơn, thiết kế lại bảng giá (05/12/2026, máy của người lập, MongoDB thật ở cổng 27019):**

| Tầng | Kết quả |
| --- | --- |
| Kiểu, lint | `tsc`, `eslint`, `ruff check`, `ruff format --check`: đạt |
| Unit (Vitest) | 23/23 đạt |
| Python | `test_billing*`, `test_credit_packs`, `test_d079_email`, `test_d095*`, `test_d096_payment_email`, `test_d099*`, `test_d114_monthly_plans`, `test_google_flow`, `test_profile`: 110 đạt, 1 bỏ qua |
| E2E | `test_admin_e2e` (18 test, có TC-AD-E12 mới và TC-AD-E17), `test_accounts_e2e`, `test_google_setup_e2e`, `test_ui_e2e`, `test_profile_e2e`, `test_billing_e2e`: đạt hết |
| Quét bố cục | Script Playwright ngoài repo đo 6 vùng và 2 ngăn (tạo tài khoản, chi tiết) ở 16 bề rộng từ 320 đến 1440 px: không phần tử nào vượt khung, không ô nhập nào cắt số |
| Chưa chạy | Giao diện tối chỉ xem bằng mắt ở vài vùng; trình duyệt ngoài Chromium |

## 5. Lỗi tìm thấy khi dò và đã sửa

| Lỗi | Sửa |
| --- | --- |
| Bản triển khai không tính lượt vẫn hiện "Tặng lượt"; bấm thì máy chủ trả 409 | Chỉ hiện khi `/api/v1/admin/prices` báo `metering: true` |
| Menu thao tác của dòng bị cột thao tác `sticky` (staff.css) của các dòng dưới đè lên | Menu vẽ ra ngoài bảng (React portal vào `<body>`) |
| Ngăn chi tiết bị CSS cũ `body.staff #account-dialog` ép rộng 860 px | Chọn lọc mạnh hơn dưới `#admin-root` |
| Trên điện thoại, nút tab và nút lọc bị `style.css` kéo rộng 100 % | Các nút đó giữ kích thước riêng dưới 760 px |
| Ô giá ở thẻ Giá lượt vượt khung nhóm 24 px khi cửa sổ hẹp hơn 760 px: `style.css` đặt `.unit-input` rộng cứng 9,5rem trong cột 8rem | Nhãn và ô nằm trên một hàng co giãn; hẹp quá thì ô xuống dưới nhãn |
| Bảng gói tháng vượt khung ở 761–1024 px vì cột cứng và điểm gãy đo theo cửa sổ, không theo khung | Bảng giá đo bề rộng của chính khung chứa (container query) |
| Nhãn khoảng giá trị đè lên ô ngưỡng (ví dụ "10 – 3600") | Ô co lại trước, cột nhãn rộng cố định nên các ô thẳng cột |
| Số trong ô hẹp bị cắt ("100" hiện "10") do trình duyệt chừa chỗ cho nút tăng giảm | Bỏ nút tăng giảm ở ô có đơn vị; phím mũi tên vẫn đổi số |
| Cột ngày của biểu đồ doanh thu rộng theo nhãn ngày nên các cột chạm nhau ở màn hẹp | Cột theo lưới, nhãn được phép rộng hơn cột |
| Dòng "Hết lượt AI hôm nay…" dính sát nhãn "Gói"; các ý nhỏ xuống dòng bắt đầu bằng vạch ngăn | Khối gói có khoảng cách đều; hàng ý nhỏ cắt vạch ở đầu dòng |

## 6. Giới hạn

- Kiểu phản hồi viết tay (`types.ts`), vì backend trả dict; đổi tên trường trong dict không làm build đỏ.
- Ảnh sơ đồ `images/02b_kien_truc.png`, `images/06_deployment.png` chưa vẽ lại theo nguồn `.puml`, `.mmd` đã sửa.
