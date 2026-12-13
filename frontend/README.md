# frontend — màn hình React (D115)

Các màn hình đã chuyển sang React + TypeScript:

- **Trang Quản trị** (`/admin`, entry `admin`, SCRUM-164).
- **Các màn dùng entry `student`** (SCRUM-171, SCRUM-208): Tiến độ (`/my-progress`), Bài đã nộp (`/my-responses`),
  Lớp của tôi (`/my-classes`), Nói lại đề này (`/responses/{id}/retell`), Luyện lại từ (`/responses/{id}/drill`),
  Đọc đoạn văn (`/practice/passage`), Tài khoản (`/account`), Lộ trình (`/practice`), Nộp bài, Tiến độ chấm, Sổ cụm từ, Bài học, Báo cáo,
  Lượt của tôi (`/credits`), Điều khoản mua lượt (`/payment-terms`), Kết quả thanh toán và Biên nhận.
  Trang điều khoản mở cả cho khách. Template chỉ còn `<div id="student-root" data-screen="…">`;
  `student/main.tsx` gắn đúng màn, mã của từng màn tải riêng. Giao diện giữ nguyên CSS đã duyệt
  (`results_stage.css`, `practice_stage.css`, `classes_stage.css`, `account_stage.css`). Bộ ghi âm (`recorder.js`)
  và giọng đọc (`shadow.js`) vẫn dùng chung với các trang chưa chuyển; React gọi qua `student/legacy.ts`.

- **Các màn giảng viên** (entry `teacher`, SCRUM-172 và SCRUM-198): Lớp học (`/teach/classes`, `/teach/classes/{id}`), Đề đánh giá
  (`/teach/tasks`), Lộ trình luyện (`/teach`, kèm hộp thoại chặng, bài học và Ghép lộ trình), Thống kê lớp
  (`/teach/stats`) và Hàng đợi duyệt (`/teach/review`, lịch theo kỳ và bảng). Từ SCRUM-182 hai màn thống kê và hàng đợi lọc theo
  lớp bằng `?class=`; hộp thoại là form-sheet (`teacher/Dialog.tsx`); chọn người bằng thẻ ở `PeoplePicker.tsx`
  (logic thuần ở `people.ts`); lộ trình và chặng thu gọn được, trạng thái nhớ ở `paths/folds.ts`. Màn Insights, API của nó và
  nhập/xuất lộ trình đã bỏ (dev, SCRUM-182). Template chỉ còn
  `<div id="teacher-root" data-screen="…">`; `teacher/main.tsx` gắn đúng màn. Giữ `style.css` và `staff.css`.
  Từ SCRUM-202 thêm màn Duyệt một bài nói (`/teach/review/{id}`, `review/`, khoá bài, phím tắt, dòng thời gian bằng chứng)
  và Soạn bài học (`/teach/lessons/{id}`, `lesson/`, tự lưu, ghi âm mẫu qua `student/Recorder.tsx`, cần nạp `recorder.js`
  trước `teacher.js`).
  **Bảng:** đặt `<table>` trong `ui/TableScroll` (`.table-scroll`), nếu không `common.js` tự bọc bảng và React lỗi `removeChild`.

Các trang khác vẫn là template Jinja và JavaScript thuần trong `src/aicefr/api/`.

## Công nghệ

| Phần | Dùng gì | Vì sao |
| --- | --- | --- |
| Giao diện | React 19.3 | Thành phần tái dùng; form dùng Actions (`useActionState`, `useFormStatus`), Context bằng `use()` |
| Tối ưu | React Compiler 1.0 (Babel) | Tự ghi nhớ component và giá trị lúc build, không viết `useMemo`/`useCallback` |
| Ngôn ngữ | TypeScript 6.0 (strict) | Lỗi kiểu báo lúc build. Chưa lên 7.0: typescript-eslint và openapi-typescript chưa hỗ trợ |
| Build | Vite 8 (Rolldown) | Build ra `src/aicefr/api/static/app/`, FastAPI phục vụ như mọi tệp tĩnh |
| Gọi API | TanStack Query 5 | Tải, cache, tải lại sau khi sửa; các tab dùng chung một bản dữ liệu |
| Kiểu API | openapi-typescript 7 | Sinh `src/api/schema.d.ts` từ `docs/sdd/api/openapi.json` |
| Kiểm tra | ESLint 10, typescript-eslint 8, react-hooks 7, Vitest 5, Testing Library 16 | react-hooks 7 có luật của React Compiler |

Node từ 22.12. Chỉ dùng bản đã phát hành ít nhất 2 tuần; phiên bản ghim cố định trong `package.json`.

## Lệnh

```bash
cd frontend
npm ci
npm run check   # sinh kiểu API, tsc, ESLint, Vitest, build
```

Từng bước: `npm run gen:api`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.

## Quy ước

- **Bản build được commit.** Sau khi sửa mã trong `frontend/src`, chạy `npm run build` rồi commit cả `src/aicefr/api/static/app/`.
  CI build lại và báo đỏ nếu bản đã commit khác mã nguồn.
- **Đổi API ở backend** thì chạy `python tools/export_openapi.py` rồi `npm run gen:api`; `tsc` chỉ ra chỗ cần sửa.
- **Kiểu phản hồi** của API quản trị nằm ở `src/api/types.ts` (`Responses`), vì backend trả dict.
- **CSS** của một màn gắn dưới phần tử gốc của màn đó (`#admin-root`), không ảnh hưởng trang khác.
  Nút, badge, hộp thông báo, `dialog.sheet` dùng lại của `style.css` và `staff.css`.
- **Id và class mà test E2E dùng** (`#acc-create-dialog`, `#account-dialog`, `.slip`, `dialog.confirm-sheet`, `#cfg-…`, `.models-table`…) giữ nguyên.
- **React 19:** form gửi bằng `<form action={fn}>` và nút `SubmitButton` (`useFormStatus`); reset state bằng `key`,
  không `setState` trong `useEffect` (ESLint báo lỗi).
- **Đọc và ghi** (quy tắc của nhóm, SCRUM-166): đọc bằng `useQuery`; ghi bằng `useMutation` đặt trong tệp hook `useX.ts`
  (`accounts/useAccountMutations.ts`, `config/useConfigMutations.ts`…), gọi từ hàm xử lý `handle<Action>`; sau khi ghi
  thì invalidate hoặc cập nhật cache. Prop sự kiện đặt tên `on<Action>`, kiểu props có hậu tố `Props`.
- Code, tên tệp, comment bằng tiếng Anh; chữ trên giao diện bằng tiếng Việt.

## Cấu trúc

```text
src/
  api/        client.ts (gọi API có kiểu), types.ts (kiểu phản hồi), schema.d.ts (sinh tự động)
  lib/        format.ts (số, tiền, giờ, CSV), shell.ts (thông báo qua base.html)
  ui/         Panel, Sheet, Confirm, Menu, Icon, SubmitButton
  admin/      AdminApp.tsx (7 tab), routes.ts (/admin/<tab>), queries.ts, admin.css
    accounts/ models/ config/ orders/ data/ coach/ ops/
  student/    main.tsx (gắn màn theo data-screen), stage.tsx (phần dùng chung), Recorder.tsx, legacy.ts, types.ts
    results/ classes/ practice/ account/ path/ submit/ progress/ phrases/ lesson/ report/ billing/
  teacher/    main.tsx (gắn màn theo data-screen), catalog.ts, types.ts, support.ts, Dialog.tsx, PageHead.tsx,
              PeoplePicker.tsx, people.ts, ClassFilter.tsx, Paging.tsx, Hint.tsx
    classes/ tasks/ paths/ stats/ queue/ review/ lesson/
```
