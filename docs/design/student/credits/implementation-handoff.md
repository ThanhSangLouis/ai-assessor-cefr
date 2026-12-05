# Bàn giao frontend · Lượt của tôi

Triển khai màn sinh viên `/credits` (SCRUM-162). Bản HTML Gate 3 được chủ dự án duyệt ngày 05/12/2026. Lấy bộ thiết kế từ `<DESIGN_COMMIT_SHA>` trên nền `51b9ee0cd801b6e80bdf89a15e69ef70b6a64089`. Chủ dự án đã duyệt gói Gate 4 ngày 05/12/2026. Có thể mở gói local trong worktree scrum-156-ui-handoff tại docs/design/student/credits/. Revision bàn giao vẫn chờ commit/push.

## Tham chiếu và cách chạy

Từ gốc repo, chạy `python docs/design/tools/serve_mockups.py --port 9000` (Python 3.9 trở lên). Mở [mockup](http://127.0.0.1:9000/docs/design/student/credits/index.html). Mặc định C03, theme sáng. Mở panel góc phải dưới hoặc thêm `?review=open`. Các ảnh bên dưới chụp từ chính [HTML đã duyệt](index.html).

| Màn | Ảnh |
| --- | --- |
| C03 desktop | [Sáng](screenshots/ready-desktop-light.png) · [Tối](screenshots/ready-desktop-dark.png) |
| C03 mobile | [Sáng](screenshots/ready-mobile-light.png) · [Tối](screenshots/ready-mobile-dark.png) |
| C04/C05 đang dùng Plus, có thể nâng cấp | [Desktop](screenshots/plan-desktop-light.png) |
| C08 đơn gói tháng đang chờ | [Mobile](screenshots/pending-mobile-light.png) |
| C16 đơn mua lượt | [Desktop](screenshots/orders-desktop-light.png) |
| C17 số lớn và tên gói dài | [Mobile](screenshots/edge-mobile-dark.png) |

HTML đọc `credits-mockup.css`, `credits-mockup.js` và sáu PNG trong `assets/`. Base repo cung cấp `docs/design/shared/common-{imports.css,shell.css,chrome.js}`, `docs/design/tools/serve_mockups.py`, `src/aicefr/api/static/{style.css,practice_path.css,icons.svg,fonts/}`; giữ đúng bố cục đường dẫn và ánh xạ `/static/`. Các link điều hướng sang app ở cổng 8000 cần môi trường app. Công cụ preview chỉ phục vụ file tĩnh.

## Cảnh và điều kiện

| ID | Query hoặc thao tác | Điều kiện cần giữ |
| --- | --- | --- |
| C01 | `?scene=loading` | Skeleton ví, chưa có hành động mua |
| C02 | `?scene=error` | Báo lỗi tại ví, thử tải lại, phân biệt lỗi với số dư 0 |
| C03 | `?scene=ready` | Tổng và nguồn lượt, đầu mục gói tháng và gói lẻ lấy dữ liệu server |
| C04 | `?scene=plan` / `?scene=plan-pro` | Thêm nguồn gói hiện hành, hiển thị quota còn/tổng, ngày hết hạn |
| C05 | `?scene=plan` | Nâng cấp khi có `offer.upgrade`, giá chênh và số lượt thêm từ server |
| C06 | `?scene=renew` | Gia hạn khi `renews` và `can_buy` cho phép |
| C07 | `?scene=next` | Dùng `next.name` và `starts_at`, hiển thị lý do chặn mua trùng |
| C08 | `?scene=pending` | Trạng thái đơn chờ, link chọn tab Đơn mua lượt |
| C09 | `?scene=plan-empty` / `?scene=zero` | Hết quota và hết toàn bộ lượt là hai cảnh riêng, gói lẻ theo `on_sale` |
| C10 | `?scene=unverified` | `free_locked`, dẫn `/account#email-card`, loại lượt khóa khỏi số khả dụng |
| C11 | `?scene=unmetered` | Thông báo không tính lượt và ẩn khu mua |
| C12 | `?scene=off-sale` / `?scene=plans-only` | Xử lý `on_sale` và `plan_offer` độc lập |
| C13 | `?gateways=none`, `sandbox`, `live`, `many` | Không có cổng thì chặn mua, nhiều cổng có selector, nhãn môi trường thử |
| C14 | `?order-result=ok`, `conflict`, `busy`, `gateway`, `network`; bấm nút mua | Khóa thao tác khi đang gửi, báo lỗi, retry, giữ lựa chọn và trả focus |
| C15 | `?history-set=normal`, `long`, `empty` | Nhãn hoạt động và trạng thái theo ledger, danh sách mobile |
| C16 | `?tab=orders` hoặc tab Đơn mua lượt | Pending/failed/paid, paid chưa cộng lượt, lọc expired theo app, biên nhận chỉ paid |
| C17 | `?scene=edge` | Số lớn, tên dài, giá trị thiếu hoặc 0, xử lý mẫu số 0 |

Ghép `theme=dark` để xem theme tối và `packs-set=1`, `3`, `4` để thử số gói lẻ khác nhau. Cờ `review=hide` ẩn panel khi chụp ảnh.

## Nguồn và contract của app

- Tích hợp vào `src/aicefr/api/templates/credits.html` và `src/aicefr/api/static/credits.js`. Dùng shell `base.html`, token theme, SVG sprite và thành phần điều hướng của app. Bổ sung các symbol `cr-coins`, `cr-calendar`, `cr-ban` và `cr-help` vào sprite nếu cần.
- Đọc số dư, ledger, gói, gateway và đơn qua `GET /api/v1/me/credits` và `GET /api/v1/me/credit-packs`. Giữ quy tắc trong `src/aicefr/billing/service.py` và các endpoint hiện hành. Giá, quota, chu kỳ, trạng thái tiếp theo, lý do khóa, quyền mua và số lượng gói đều do server cung cấp.
- Dùng `POST /api/v1/me/credit-orders`, `POST /api/v1/me/plan-orders` và `POST /api/v1/me/plan-upgrades` cho luồng tương ứng. Giữ payload theo app hiện hành và chỉ chuyển trang khi kết quả thật có `checkout_url`. Đọc nhật ký lượt từ dữ liệu thật, dùng `/billing/orders/{order_id}/receipt` cho đơn đã trả tiền và liên kết `/payment-terms`.
- Bỏ panel review, fixture, tham số mô phỏng và toast thành công giả khi tích hợp. Giữ auth/phân quyền, tính lượt, quyền mua và nghiệp vụ thanh toán hiện hành. Màn kết quả thanh toán, nội dung biên nhận và trang điều khoản là phạm vi thiết kế riêng.

## Điều kiện nghiệm thu frontend

Kiểm tra 320/390/768/1024/1440/1920px sáng và tối, số dài, tên dài, các nhánh lỗi và đơn pending. Kiểm tra focus bàn phím, nội dung với trình đọc màn hình, độ tương phản, resize và không tràn ngang. Test với backend sandbox cho nâng cấp, gia hạn, tạo đơn, lỗi/retry, quyền xem biên nhận và trạng thái paid đang cộng lượt. Trả ảnh desktop/mobile hai theme, kết quả test, revision và các giới hạn còn lại.

Các PNG rương/xu hiện có viền sáng nhẹ trên nền tối và hạn chế độ nét trên màn hình 2×. Nếu thay artwork, dùng PNG trong suốt độ phân giải cao theo cùng bố cục. Mockup đã chạy trên Chromium. Safari, Firefox, trình đọc màn hình và thanh toán thật cần kiểm ở bước triển khai. Quyền commit, push và deploy theo chỉ định riêng của chủ dự án.

