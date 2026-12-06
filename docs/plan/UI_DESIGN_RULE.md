# Rule thiết kế UI: ảnh → HTML → bàn giao FE

Cập nhật 30/11/2026. Đọc file này để làm đợt mới. [Lịch sử phiên trước](UI_DESIGN_HISTORY.md) chỉ đọc khi cần tra quyết định; số lượng state/file và kích thước cũ không phải yêu cầu cho đợt mới.

## 1. Phạm vi và nguồn chuẩn

- Theo `AGENTS.md` và yêu cầu mới nhất. Xác định màn/route, role, mục tiêu, common tham chiếu, nơi lưu và việc được giao: ảnh, HTML hoặc bàn giao.
- Đọc UI/controller/API và quyết định thiết kế hiện hành. Thiết kế mới có thể đổi bố cục; thay nghiệp vụ/API cần yêu cầu tương ứng. Ghi mâu thuẫn cụ thể, tiếp tục phần độc lập thay vì tự bỏ điều kiện chức năng.
- Bảng gate dưới đây quy định việc chuyển bước. Commit/push/deploy theo quyền được giao rõ trong phiên và quy định repo.
- Ghi nhật ký AI theo repo. Dữ liệu minh họa là fixture, không dùng dữ liệu cá nhân thật. Task thiết kế không tự chuyển thành sửa app sản phẩm.

### Bốn gate bắt buộc

Mỗi gate theo cùng một trình tự: **AI review → tự sửa đến khi đạt → trình kết quả cụ thể cho người dùng → chờ duyệt → mới chuyển bước**. Nếu còn lỗi chặn hoặc chưa kiểm tiêu chí bắt buộc, báo phần thiếu; chưa trình như bản đủ điều kiện. Không coi im lặng, kết quả kiểm máy hoặc việc đã duyệt gate khác là duyệt gate hiện tại.

| Gate | AI phải review trước khi trình | Sau khi người dùng duyệt mới được |
| --- | --- | --- |
| 1. Một màn đại diện | Ưu tiên độ đẹp và tối ưu UI/UX: bố cục, tỷ lệ, khoảng trắng, typography, màu, trọng tâm/hành động chính, thứ tự đọc và sự dễ dùng. Hướng có sáng tạo phù hợp mục tiêu màn, không chỉ chép bố cục cũ; đồng nhất common và khả thi với code/component hiện tại. Đúng chức năng chưa đủ để đạt thẩm mỹ. | Mở rộng toàn bộ state/biến thể |
| 2. Bộ ảnh đủ state | Coverage theo inventory, đẹp và nhất quán với hướng đã duyệt, đúng dữ liệu/ngữ nghĩa, role, responsive và common; không còn lỗi chặn dựng HTML. | Dựng HTML mockup |
| 3. HTML mockup | Khớp hướng/bộ ảnh đã duyệt, đủ state, đẹp trên browser, thao tác/layout/tài nguyên đạt theo mục 5. | Đóng gói và dọn Git để bàn giao |
| 4. Gói bàn giao | Ảnh cuối + HTML/dependency + prompt nhất quán; Git đã dọn có backup; kiểm sau dọn đạt và giới hạn được báo rõ. | Chốt bàn giao dev; commit/push vẫn theo quyền riêng |

Mỗi lần trình ghi gate, revision, file/URL cần xem, nhận xét review và giới hạn; lưu lời duyệt đúng phạm vi để nối phiên. Giao scope tổng thể không thay duyệt gate; không làm trước đầu ra của bước kế tiếp trong lúc chờ. Nếu đã có quyết định duyệt đúng revision, dùng quyết định đó, không hỏi lại. Sửa đáng kể phần đã duyệt phải trình lại gate bị ảnh hưởng. Với task chỉ làm một phần, áp dụng các gate liên quan; bỏ/thay gate phải có chỉ dẫn rõ của người dùng.

## 2. Context và inventory trạng thái

Đọc đúng hồ sơ màn, ghi baseline Git và giữ thay đổi có sẵn. Khi nối phiên, cập nhật context gọn:

```text
Scope/role/việc được giao: ...; nguồn UI/API/common: ...
Bản hiện hành: ...; đã duyệt (phạm vi/revision/lời xác nhận): ...
Bản bị loại: ...; state còn thiếu/lỗi còn mở: ...
Đã kiểm và bằng chứng: ...; chưa kiểm: ...
Git ngoài scope cần giữ: ...; việc tiếp theo/quyền đã có: ...
```

Lập inventory bằng ID ổn định, bao phủ nhánh UI/contract liên quan và dữ liệu biên. Mỗi dòng ghi:

```text
ID | Nguồn/điều kiện/role | Nội dung và điều khiển |
Hành động → kết quả; draft giữ/reset | Ảnh/board/component |
Cách mở HTML | Theme/viewport đã kiểm | Kết quả/lỗi
```

Đây là bảng cập nhật dần: ban đầu điền nguồn, điều kiện và hành vi; ảnh/HTML/kết quả chưa làm ghi `CHƯA LÀM`, bổ sung khi tới bước tương ứng. `N/A` chỉ dùng khi thực sự không áp dụng, không dùng cho việc chưa hoàn thành.

Rà các nhóm áp dụng: loading/empty/ready/error/network/expired/permission; form validation/pending/success/retry/cancel/disabled; dữ liệu dài/thiếu/null; khác biệt role/lần đầu/feature flag; vòng đời recorder/upload và trạng thái nghiệp vụ riêng.

Lập ma trận state × theme × viewport × role × cảnh. Chỉ kiểm tổ hợp hợp lệ; ghi `N/A` và lý do cho chiều không áp dụng. Mỗi state cần mapping thiết kế và cách mở HTML. State chung layout có thể dùng chung ảnh/component với điều kiện/hành vi riêng được ghi rõ; không cần một ảnh AI nguyên trang cho mỗi tổ hợp. Chọn tổ hợp kiểm theo khác biệt bố cục và rủi ro, không theo số lượng ảnh.

## 3. Tạo và review ảnh

1. Sau inventory, gen **một màn chính đại diện** với nội dung thực tế, một viewport/theme phù hợp; review theo tiêu chí gate 1 và trình người dùng.
2. Qua gate 1 mới mở rộng desktop/mobile, sáng/tối và board/component theo inventory, giữ cùng ngôn ngữ thiết kế. Bộ ảnh này là đầu ra trình gate 2.
3. Dùng công cụ/skill ảnh được hỗ trợ khi sinh hoặc sửa raster; chỉ rõ nguồn, phần sửa, phần giữ và điều kiện đạt. Giữ prompt/ID đầu ra trong hồ sơ làm việc. Thiếu công cụ/ảnh nguồn thì báo đúng phần thiếu và làm tiếp phần độc lập.
4. Tái sử dụng logo, icon, font, mascot/banner có sẵn. Chữ trong ảnh mockup dùng để review; asset tranh runtime phải tách chữ/nút thành HTML. Không lấy pixel/font raster làm token CSS.
5. Xem từng ảnh: common, phân cấp nội dung, đúng dữ liệu/điều kiện, state, mobile, crop tranh và tương phản. Dữ liệu sáng/tối phải nhất quán. ID/caption board nằm ngoài UI sản phẩm.
6. Ghi lỗi → sửa → xem lại → chọn bản cuối; đánh dấu bản bị loại. Không dùng hash hoặc lời mô tả để thay review trực quan hay che lỗi còn tồn tại.

## 4. Dựng HTML tương tác

- Dùng `docs/design/<role>/<screen>/` hoặc common theo repo. Dựng HTML/CSS/JS thật, dùng font/SVG/asset nguồn và shell chung.
- Có cách chọn state/role/theme/cảnh áp dụng, URL hoặc thao tác tái hiện được. Panel review tách khỏi UI sản phẩm. Mọi ID ở mục 2 phải mở được; nếu còn thiếu thì ghi rõ, chưa kết luận đủ bàn giao khi thiếu state bắt buộc trong scope.
- Mô phỏng đúng validation, pending, disabled, cancel, retry, reset và điều hướng bằng fixture; nhận diện giá/quota/thời lượng cần lấy server khi tích hợp. Không gọi API ghi dữ liệu, OAuth/xóa tài khoản thật để review.
- Giữ JSON/inventory mà HTML tải trong dependency bàn giao. Mapping chỉ có ở hồ sơ nội bộ phải được chuyển thành dữ liệu đi cùng mockup hoặc nội dung prompt trước khi dọn hồ sơ.
- Chạy HTTP bằng server đi cùng gói hoặc công cụ chuẩn của repo; ghi root, phiên bản runtime, lệnh mở và URL entry. Không phụ thuộc đường dẫn máy cá nhân. Giữ đủ CSS/JS đang import; chỉ gộp/xóa sau khi cập nhật import và kiểm ảnh hưởng.

## 5. Kiểm và chốt revision

- **Layout:** xem sáng/tối ở 390/1440px; thêm 320/768/1024/1920 khi có nội dung dài, dialog, breakpoint hoặc shared CSS. Chọn browser theo yêu cầu dự án. Kiểm tràn ngang, crop từng cảnh thật, font/icon, tương phản, cỡ chữ, tên accessible, keyboard/focus và role.
- **Thao tác:** kiểm các chuỗi áp dụng, gồm ghi→nghe→gửi→lỗi→retry; nhập form→đổi theme/cảnh; submit→gõ tiếp khi pending; xác minh/unlink/cancel; tiến lượt/streak. Kiểm giữ/reset draft, snapshot payload và callback cũ sau khi chuyển state.
- **Tài nguyên:** rà lỗi console/JavaScript, request thất bại, ảnh/font/SVG/JSON hỏng và API không mong muốn. Sau sửa, chạy lại đúng phần bị ảnh hưởng.
- **Bằng chứng:** chụp và mở xem screenshot. Phân biệt fullpage với viewport khi có chrome fixed; ghi chú nếu ẩn chrome khi chụp. Ghi môi trường, lệnh, kết quả, lỗi còn mở và phần chưa kiểm; không suy kiểm fixture thành API thật đã đạt.

Sửa packaging/link sau duyệt thì ghi rõ thay đổi và kiểm ảnh hưởng; thay thiết kế/luồng áp dụng quy tắc trình lại ở mục 1.

Render ảnh cuối từ HTML đã chốt. Khóa revision bằng file/hash hoặc commit khi được phép. Nếu ảnh và HTML lệch nhau, đối chiếu quyết định mới nhất, sửa bản sai rồi render lại; không giao hai chuẩn trái nhau. HTML/CSS là nguồn dựng layout, ảnh tham chiếu và asset trang trí được ghi rõ.

## 6. Đóng gói và dọn Git

Gói dev gồm đúng **ảnh cuối/asset**, **HTML cùng dependency**, **prompt FE**. Log, ảnh QA, bản bị loại và hồ sơ lịch sử được lưu riêng; rule này là tài liệu quy trình ngoài gói. File runtime cần chạy mockup vẫn thuộc gói dù nằm trong thư mục tên `image-review` hay `evidence`.

1. Tạo allowlist từng file; tính số file/byte. Rà dependency bắc cầu từ URL/import/fetch, kể cả link panel. File kế thừa phải có ở base commit mà dev dùng.
2. Chỉ dọn file thiết kế được xác định thừa trong phạm vi đã giao. Lưu archive ngoài repo và manifest đường dẫn/hash; đọc lại archive, kiểm entry/byte/SHA-256 trước xóa. Hồ sơ cần lưu bền vững phải có nơi lưu dự án chấp nhận.
3. Kiểm đường dẫn tuyệt đối trước thao tác xóa/chuyển; không reset/clean toàn repo. Với tracked file, chỉ restore khi HEAD còn đúng và thay đổi thuộc scope được bỏ; backup không tự cấp quyền bỏ thay đổi. Giữ README/link/trạng thái còn cần, staged changes có sẵn và việc ngoài scope của người dùng.
4. Đọc `git status --short --untracked-files=all` sau dọn: file thiết kế **mới/thay đổi** cần bàn giao phải khớp allowlist, không xóa các file tracked nguyên trạng chỉ để khớp số đếm. Báo riêng mục ngoài FE. Tạo allowlist chưa phải đã dọn working tree.
5. Kiểm runtime **sau dọn**, tốt nhất trên base repo + allowlist: chạy lệnh server đã ghi, mở từng entry và state có tài nguyên riêng; kiểm theo mục 5, nhất là link trỏ hồ sơ đã archive. Ghi lệnh/URL/kết quả thực tế; không dựa vào lần chạy trước cleanup.
6. Rà diff và file untracked; `git diff --check` không kiểm nội dung untracked. Pathspec dùng một đường dẫn repo-relative mỗi dòng, không comment/BOM/trùng. Dry-run để xác nhận đúng phạm vi stage; tránh `git add .` khi có việc khác.

```text
git status --short --untracked-files=all
git diff --check
git add --dry-run --pathspec-from-file=<danh-sach-duong-dan>
```

Các lệnh này kiểm Git, không thay kiểm runtime. Archive local phục vụ khôi phục, không trở thành dependency của dev. Mốc bàn giao sau push là commit thiết kế cố định.

## 7. Prompt và kết quả bàn giao

Viết prompt tự chứa: màn/route và HTML/ảnh chuẩn; lệnh/URL mở; inventory/cách mở state; common/asset và kiến trúc cần tái sử dụng; contract phải giữ; phần thiếu; yêu cầu tích hợp route/API thật; bỏ panel/fixture; kiểm responsive, luồng và hồi quy phù hợp; bằng chứng dev cần trả và quyền thao tác Git. Chưa commit/push thì dùng `<DESIGN_COMMIT_SHA>` và báo chưa push; sau khi được giao push mới điền SHA đã push hoặc chỉ dẫn dev chọn SHA cố định. Tham khảo [prompt FE](../design/fe-handoff/FE_IMPLEMENTATION_PROMPT.md), thay scope khi dùng lại.

Khi trình gate 4, báo gọn: revision/route; ảnh/HTML/prompt; coverage và phần chưa kiểm; package file/byte; cleanup/archive và Git ngoài scope; lệnh/kết quả sau dọn; trạng thái commit/push. Không dùng số lượng screenshot làm tiêu chí đạt.

## 8. Câu lệnh dùng lại

```text
Áp dụng docs/plan/UI_DESIGN_RULE.md cho [màn/route], scope được giao [ảnh/HTML/bàn giao].
Common/nguồn tham chiếu: [...]. Thực hiện và dừng chờ tôi duyệt ở các gate của rule.
Chỉ đọc UI_DESIGN_HISTORY.md khi cần tra lịch sử.
```
