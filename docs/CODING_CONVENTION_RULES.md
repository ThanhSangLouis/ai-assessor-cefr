# Quy tắc viết mã

## 1. Ngôn ngữ

| Thành phần | Quy ước |
| --- | --- |
| Tên trong code, URL, comment, docstring, test | Tiếng Anh |
| Chuỗi hiển thị cho người dùng | Tiếng Việt có dấu |

[SPEC_WEB mục 10b](sdd/SPEC_WEB.md#10b-quy-ước-ngôn-ngữ-trong-mã-nguồn)

## 2. Python

| Quy tắc | Áp dụng |
| --- | --- |
| Phiên bản | Python 3.10+ (`py310`), CI dùng 3.12 |
| Format và lint | Ruff, 100 ký tự, E/F/I/UP/B. Ruff sắp import, `aicefr` là first-party |
| FastAPI | Cho phép `Depends`, `Form`, `File` làm giá trị mặc định theo cấu hình Ruff. Tránh rải `noqa` |
| Kiểu và phân lớp | Type hint cho hàm công khai. Hợp đồng liên module dùng Pydantic trong `contracts.py`. Lõi gọi qua `ports.py` (`tests/test_ports.py`) |
| Prompt gửi mô hình ngôn ngữ | Không viết lời prompt trong mã. Mỗi prompt là một tệp `src/aicefr/coach/prompts/<id>.prompt.md`: phần đầu YAML (`id`, `version`, `limits`, `output_schema`), sau đó là lời hướng dẫn. Mã nạp qua `aicefr.coach.prompt_files.load`. Sửa lời thì tăng `version`. Kiểm bằng `tests/test_scrum190_prompt_files.py` |

## 3. Frontend

**React 19, TypeScript strict, Vite, TanStack Query** (`@tanstack/react-query`). Vite build, `tsc --noEmit` kiểm kiểu.

### 3.1. Đặt tên

| Thành phần | Quy ước | Ví dụ |
| --- | --- | --- |
| Biến, hàm, props, tệp logic | `camelCase`. Hàm dùng động từ, boolean đọc như điều kiện | `balance`, `formatCredits`, `isLoading` |
| Hằng số module | `UPPER_SNAKE_CASE` cho giá trị cố định | `MAX_RETRY_COUNT` |
| Component, tệp component, kiểu | `PascalCase`. Tệp trùng tên component, kiểu props có hậu tố `Props` | `CreditBalanceCard.tsx`, `CreditBalanceCardProps` |
| Hook | Tên bắt đầu bằng `use` | `useCredits.ts` |
| Sự kiện | `on<Action>` cho prop, `handle<Action>` cho handler | `onRetry`, `handleRetry` |
| CSS class, ID, `data-*` | `kebab-case`. Class riêng có tiền tố tính năng | `.credits-balance-card`, `data-order-id` |
| Tệp JS/CSS của trang Jinja | `lower_snake_case` | `my_progress.js`, `practice_path.css` |

### 3.2. JavaScript trong template Jinja

| Quy tắc | Áp dụng |
| --- | --- |
| Script trong `src/aicefr/api/static/` | ESLint 9, `js.configs.recommended`, `sourceType: "script"`. Tránh trùng biến toàn cục trình duyệt |
| Helper và HTML | Nạp `common.js` trước script trang. Dùng `escapeHtml` khi chèn dữ liệu |

### 3.3. React và TypeScript

| Quy tắc | Áp dụng |
| --- | --- |
| Module và cấu trúc | ES modules. JSX dùng `.tsx`, phần còn lại dùng `.ts`. Gom theo tính năng, tái dùng component và token sẵn có |
| Kiểu | Khai props, suy luận biến khi kiểu rõ, thu hẹp `unknown`. Tránh `any` và ép kiểu để che dữ liệu thiếu |
| Render và state | Render thuần. Cập nhật qua setter/reducer, giữ props/state/kết quả hook bất biến. Dùng key ổn định từ dữ liệu |
| Hooks và Effect | Gọi hook cấp cao nhất, trước early return. Khai đủ dependency. Effect đồng bộ bên ngoài, dọn listener/timer và hủy hoặc bỏ qua response cũ |
| State UI | Giữ state sát nơi dùng hoặc ở cha chung. Tính dữ liệu dẫn xuất khi render |
| JSX và Jinja | Render dữ liệu bằng JSX. Chỉ dùng `dangerouslySetInnerHTML` với HTML đã làm sạch. `createRoot` vào vùng riêng, dùng chung token/theme |
| Khả năng truy cập | HTML đúng ngữ nghĩa, label rõ, hỗ trợ bàn phím, focus và thông báo tải/lỗi. Dùng ref khi cần đặt focus |
| Kiểm tra | Dùng preset khuyến nghị của `eslint-plugin-react-hooks` và bật `StrictMode` trong dev |

### 3.4. TanStack Query và kiểu API

| Quy tắc | Áp dụng |
| --- | --- |
| Đọc và ghi | `useQuery` đọc/cache, `useMutation` ghi từ event handler. Tab, lọc, form nằm trong state UI. Đọc dữ liệu server từ cache |
| Cache | Key là mảng tuần tự hóa gồm tài nguyên và tham số, dùng thống nhất khi đọc và làm mới. Sau khi ghi thành công, cập nhật hoặc invalidate cache liên quan. Xóa cache người dùng khi đăng xuất hoặc đổi tài khoản |
| API client | Xử lý hết phiên, phân biệt lỗi HTTP có mã với lỗi mạng. UI hiện tải/trống/lỗi/đang gửi. Chặn gửi trùng. Chỉ retry ghi khi API bảo đảm an toàn |
| Kiểu API | Dùng `openapi-typescript` sinh `paths`/`components` từ [`openapi.json`](sdd/api/openapi.json). Đổi API thì export và sinh lại kiểu, không sửa tay. Khai response model FastAPI nếu schema còn là object chung |

## 4. API và lược đồ dữ liệu

| Quy tắc | Kiểm tra |
| --- | --- |
| Đổi collection/index qua `src/aicefr/storage/migrations.py`. Số migration duy nhất, chạy lại an toàn. Tránh sửa trực tiếp `INDEXES` | `tests/test_schema.py`, `docs/db/schema_core.json` |
| Đổi hợp đồng API thì chạy `python tools/export_openapi.py` | `tests/test_openapi_export.py` |

## 5. Mã kiểm thử

| Quy tắc | Áp dụng |
| --- | --- |
| Tên và hồi quy | Tên test mô tả hành vi. Xác nhận test tái hiện thất bại trước và thành công sau bản sửa |
| Tầng | Mỗi test ghi đúng một tầng: `pytest.mark.unit` (logic thuần, không DB, không HTTP, không audio), `pytest.mark.integration` (pipeline, MongoDB, API qua `TestClient`) hoặc `pytest.mark.e2e` (trình duyệt, trong `tests/e2e/`). Cả tệp một tầng thì đặt `pytestmark`; tệp có hai tầng thì gắn từng hàm. Thiếu hoặc trùng tầng thì `tests/conftest.py` dừng lượt chạy |
| UI | Playwright trong `tests/e2e/` ưu tiên role/tên/label. Dùng fixture, kiểm thành công và lỗi có thể thử lại |
