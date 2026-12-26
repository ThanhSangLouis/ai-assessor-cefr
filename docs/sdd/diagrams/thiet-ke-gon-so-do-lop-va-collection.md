# Mô hình thực thể: 21 thực thể, 9 enum và 17 collection nghiệp vụ

**Trạng thái:**
- Thiết kế theo chỉ dẫn của chủ dự án ngày 29/10/2026; code chuyển theo ở D060 (gộp collection, migration 7).
- Ngày 03/11/2026 cập nhật theo các thay đổi đến D090: gỡ chấm mù và thực nghiệm (D078), gỡ gói dịch vụ (D075), tách `ReviewSession` (D082), tách `Payment` (D084), thêm `WordDrill` (D089) và `DrillPassage` (D090).
- Ngày 10/11/2026 cập nhật theo D103: tài khoản là email, bỏ bút danh và các thuộc tính không ai đọc.
- Ngày 11/11/2026 cập nhật theo D104: gộp lại `ReviewSession` vào `Response`, `Payment` vào `Order`; `PhraseCard` thành `ReviewItem` loại `phrase`; không còn chuỗi JSON trong document.
- Ngày 09/12/2026 cập nhật theo D128: bản ghi nằm trong document là một lớp có hộp riêng trên sơ đồ lớp, nối composition với lớp giữ (cột "Nhúng" ở mục ánh xạ). Hình dạng document không đổi.
- Ngày 10/12/2026, vẫn D128: kết quả chấm là lớp `Assessment`, bộ phận của `Response`, không còn là thuộc tính rời; `Strictness` trở lại là kiểu liệt kê trên hình; mỗi dòng trên hình rã xuống code theo bảng luật ở `class/README.md`, bảng ngoại lệ `ELSEWHERE` của test đã bỏ. Chỗ nào ở các mục dưới còn ghi khác thì ba dòng này thay thế.
- Hai bên được giữ khớp bằng `tests/test_diagrams.py` và `tests/test_class_diagram_in_code.py` (mục 5).

**Người soạn:** Sang.
**Sơ đồ:** [`diagrams/class/detailed/02_class.drawio`](class/detailed/02_class.drawio), sinh bằng `tools/gen_class_diagram.py`. Bản trên Drive ở trang "So do lop".

## 1. Quyết định của chủ dự án

1. **Sơ đồ lớp chỉ chứa thực thể và enum** (29/10/2026).
   - Thực thể là lớp có định danh và vòng đời riêng, lưu thành một document.
   - Enum là tập giá trị đóng mà thuộc tính của thực thể lấy làm kiểu.
   - Không có lớp trừu tượng hay đối tượng giá trị.
2. **Phủ hết nghiệp vụ của bài toán; số collection được linh hoạt** (29/10/2026). Quyết định này thay cho quyết định ngày 28/10 "chỉ vẽ phần cốt lõi, khoảng 20 hộp".
3. **Band đủ sáu bậc A1 đến C2** (D059).
4. **Quan hệ thể hiện qua thuộc tính** (29/10/2026). Mỗi đường có đúng một thuộc tính ở lớp giữ quan hệ.
5. **Các thay đổi sau đó:**
   - D058, D064: bỏ đồng thuận nghiên cứu, rồi bỏ hẳn bước đồng ý điều khoản; `Account` không còn `termsAcceptedAt`.
   - D075: gỡ gói dịch vụ của trường. Bỏ `License`, `ServicePlan`, `OrderKind`, `Assignment`; `Order` chỉ còn là đơn nạp lượt.
   - D078: gỡ chấm mù kép và thực nghiệm phản hồi. Bỏ `RatingBatch`, `Rating`, `Study`, `Participant`, `StudyStatus`.
   - D082: việc duyệt bài tách khỏi bài nộp thành `ReviewSession`.
   - D084: đơn nạp lượt tách thành `Order` (phần mua) và `Payment` (phần cổng thanh toán).
   - D089: `WordDrill`, từ máy nghe chưa rõ được nói lại. `ReviewItem` thêm `drill`; `ReviewItem.lesson` thành 0..1.
   - D090: `DrillPassage`, đoạn đọc viết quanh 3–5 từ đang luyện dở. `PriceList` thêm `passageRuns`; `MeteredAction` thêm `DRILL_PASSAGE`.
   - D103: tài khoản đăng nhập và được tìm bằng email; chỉ giữ thuộc tính có người đọc.
     - `Account` bỏ `pseudonym` và `seenMarkers` (cùng số đỏ "kết quả mới").
     - `LessonPath` bỏ `author` và `builtIn`; `PriceList` bỏ `changedBy`. Hai đường `LessonPath` → `Account` và `PriceList` → `Account` bỏ theo: ai tạo, ai sửa đã có trong nhật ký kiểm toán.
     - `CoachUpgrade` bỏ `provider`, `model`, `promptVersion`; `LearningPlan` bỏ `modelVersion`.
     - `Payment` bỏ `gateway`, `live`, `resultCode`: một bản triển khai chạy đúng một cổng.
     - `ReviewSession` bỏ `visits` và `Review` bỏ `openedAt`: không màn hình nào đọc giờ mở bài; phiên duyệt chỉ còn khoá.
     - `LearningPlan` bỏ `savedAs` cùng đường `LearningPlan` → `LessonPath`: đề xuất đã lưu thì `active` về false, chặn lưu hai lần bằng chính cờ đó.
     - `LedgerEntry` bỏ `priceVersion`; `PhraseCard` bỏ `reviews` (chỉ tăng, không ai đọc).
     - `Achievement` bỏ `seenAt` cùng dấu "mới" trên trang Tiến độ; người học vẫn được báo một lần lúc đạt.
     - Bỏ field suy ra được: `LedgerEntry.held` (bằng `fromFree` + `fromWallet`), `Unit.position` (vị trí trong danh sách `units`), và `DrillPassage.band` (chỉ dùng lúc viết đoạn văn).
   - D104: bớt collection và bỏ chuỗi JSON.
     - `ReviewSession` gộp lại vào `Response` thành `lockedBy`, `lockedUntil` (thay D082): lớp chỉ còn khoá, quan hệ 1–1 với bài nói, và giành quyền vẫn là một lệnh có điều kiện trên một document.
     - `Payment` gộp lại vào `Order` (thay D084): `checkoutRef`, `reference`, `settledAt`, `events`. Chốt đơn và ghi kết quả của cổng giờ là một lệnh.
     - `PhraseCard` bỏ: các cụm từ của `CoachUpgrade` chỉ còn chữ và nghĩa; hộp và ngày đến hạn của cụm từ là `ReviewItem` loại `phrase`, dùng chung bản ghi ôn với từ của bài học.
     - Document `response` chính là báo cáo: các trường của `Response` lưu thẳng, không còn `report_json` và các cột chép lại điểm, band, xác nhận, phiên bản mô hình. Bài học, lượt luyện, lộ trình gợi ý cũng lưu document thay cho chuỗi JSON.
   - D105: không lưu thứ suy ra được hay không ai đọc.
     - `StepAttempt`: bước, vòng, thời gian nói, bộ luật và đạt hay chưa đọc từ `result` (cùng `override`), không chép ra field riêng; bỏ chỉ mục `(lesson_id, step_id)` không truy vấn nào dùng.
     - `Lesson`: "có sửa đổi chưa xuất bản" tính bằng cách so bản nháp với phiên bản đang xuất bản.
     - `PriceList` bỏ `history`: các phiên bản trước là các dòng `metering.prices` của nhật ký kiểm toán.
     - `LearningPlan.plan` không chép lại mục tiêu và phiên bản bộ ghép; `DrillPassage` đọc chữ của các từ từ chính các `WordDrill`.
     - Bỏ các mốc thời gian chỉ ghi mà không đọc: tạo đề, sửa lộ trình, tạo chặng, chuyển hộp ôn, xuất bản một phiên bản, tải media.
     - `WordDrill` bỏ `wordIndex`: vị trí của từ trong bản chép chỉ được ghi, không ai đọc.
     - `LedgerEntry` không còn ghi số token đã dùng: không màn hình hay báo cáo nào đọc.

## 2. Quy tắc vẽ

- **Thuộc tính không có định danh** thuộc về thực thể sở hữu nó, ví dụ:
  - kết quả chấm, nhãn nghe lại;
  - các lượt nói lại của một từ, các lần đọc một đoạn;
  - các lần cộng lượt vào ví.
- **Miền giá trị** là một enum, và thuộc tính lấy enum làm kiểu, ví dụ `role: Role`, `overallBand: Band`.
  - Enum đặt trong khung của thực thể dùng nó. `Band`, `Criterion`, `ResponseStatus` đặt trong khung Đánh giá.
  - Thực thể nối tới enum nó dùng bằng đường phụ thuộc UML: nét đứt, mũi tên mở ở phía enum.
- **Quan hệ qua thuộc tính.** Mỗi đường giữa hai thực thể có đúng một thuộc tính ở lớp giữ quan hệ, mang kiểu lớp kia.
  - **Hợp thành** (kim cương đặc ở lớp toàn thể): lớp toàn thể giữ danh sách phần và lưu chung một document. Phần mất theo toàn thể. Ví dụ `Lesson.steps: List<Step>`, `Response.reviews: List<Review>`.
  - **Kết hợp** (mũi tên mở về lớp được trỏ tới): lớp giữ lưu mã của bên kia. Ví dụ:
    - `Response.speaker: Account`;
    - `WordDrill.response: Response`;
    - `Order.buyer: Account` (D110: đặt theo vai của đối tượng được trỏ tới, không theo thao tác như `createdBy`).
  - **Nhiều–nhiều** (đường đậm, không mũi tên): `Classroom.members: List<Account>`, không có lớp trung gian.
  - **Bội số** ở đầu xa của đường chính là bội số của thuộc tính. Trong hộp chỉ ghi tên và kiểu (`List<X>` khi đầu xa nhiều hơn một), bội số ghi trên đường.
  - **Không vẽ quan hệ suy ra được qua lớp khác.** Ví dụ đơn nạp lượt cộng vào ví của chính `buyer`, nên không có đường `Order` → `Wallet`.
  - `check_relations()` trong bộ sinh dừng lại nếu một đường thiếu thuộc tính, hoặc một thuộc tính kiểu thực thể thiếu đường.
- **Hợp thành không vượt database.** Code có ba database (D051): core, learning, metering.
  - `Wallet` ở metering nên là thực thể riêng trỏ tới `Account`, không nhúng vào tài khoản.
  - `WordDrill` ở learning nên trỏ tới `Response` (core) bằng mã, không nhúng vào bài nói.
- **Khung theo phần nghiệp vụ.** Năm khung:
  - hàng trên: Định danh, Thương mại;
  - hàng dưới: Lớp học, Đánh giá, Học tập.
  - Đường đi vuông góc, do `tools/zone_layout.py` tìm: không đi xuyên hộp, không chồng lên đường khác, đi giữa hai khung thì theo hành lang.
- **Chung trường giữa `Task` và `Step` thì chấp nhận lặp**, vì không có lớp cha. Hai lớp khác vòng đời: đề có phiên bản lời đề, bước nằm trong một phiên bản bài học.

## 3. Thực thể theo nghiệp vụ

| Nghiệp vụ | Thực thể | Ghi chú |
| --- | --- | --- |
| Tài khoản | `Account` | Email là khoá đăng nhập. Danh tính đăng nhập ngoài, mã email và nhắc học là thuộc tính |
| Đề và bài nói | `Task`, `Response`, `Assessment` | Kết quả chấm là `Assessment`, bộ phận của `Response` (D128): điểm, band, khoảng điểm `ScoreInterval`, chỉ số từng tiêu chí `CriterionIndicator`, nhận xét `Comment`, vốn từ theo band `VocabularyProfile` (D127) |
| Giảng viên duyệt | `Review` | `Review`: mỗi lần đổi điểm hoặc band, kèm lý do, nằm trong bài nói. Ai đang giữ quyền duyệt, tới lúc nào là `Response.lockedBy`, `lockedUntil` (D104) |
| Bản nâng cấp và sổ cụm từ | `CoachUpgrade`, `ReviewItem` | Bài nói viết lại một band cao hơn (D069); các cụm từ của nó ôn theo hộp (D070), mỗi cụm từ một `ReviewItem` loại `phrase` (D104) |
| Lớp học | `Classroom` | Giảng viên, thành viên và người được mời (D109) là ba quan hệ nhiều–nhiều với `Account`, phân biệt bằng tên vai ở đầu đường; `joinCode` là mã sinh viên tự nhập để vào lớp. `AssignedTask` (đề được giao, có hạn) và `ClassNotice` (tin ghim) là bộ phận của lớp (D138) |
| Lộ trình, bài học | `LessonPath`, `Unit`, `Lesson`, `Step` | Phiên bản đã xuất bản và media là thuộc tính của `Lesson` |
| Luyện ở bước bài học | `StepAttempt` | Một lượt nói của một học viên ở một bước, ghi phiên bản bài học, kết quả máy chấm và lần giảng viên sửa. Khác `Step` (nội dung bài, nằm trong `Lesson`): một bước có nhiều lượt của nhiều học viên |
| Ôn tập ngắt quãng | `ReviewItem` | Hộp Leitner, ngày đến hạn; từ của một bước bài học, (D089) của một `WordDrill`, hoặc (D104) một cụm từ của Sổ cụm từ |
| Luyện lại từ máy nghe chưa rõ | `WordDrill`, `DrillPassage` | `WordDrill` (D089): một từ của một bài nói và các lượt nói lại. `DrillPassage` (D090): một đoạn đọc gom nhiều `WordDrill` (`1..*`; lúc viết chọn 3–5 từ, luật ở `coach/passage.py`), kèm các lần đọc |
| Thành tựu | `Achievement` | Đạt lúc nào |
| Lộ trình gợi ý | `LearningPlan` | Của học viên, hoặc đề xuất của giảng viên; đề xuất đã lưu thành lộ trình nháp thì không còn hiệu lực |
| Nạp lượt | `Order` | Phần mua và phần cổng thanh toán, kèm sự kiện của cổng (D104 gộp `Payment` của D084) |
| Tính lượt | `Wallet`, `PriceList` | Lượt miễn phí theo chu kỳ và các lần cộng lượt nằm trong ví. Bảng giá có phiên bản (D078). Bút toán giữ, trừ, trả lượt (`run_ledger`) là cơ chế kỹ thuật, D110 không vẽ trên sơ đồ lớp |

### Enum: chỉ giữ cái điều khiển nghiệp vụ

Một tập giá trị được vẽ thành enum khi code **rẽ nhánh theo nó**: phân quyền, chấm điểm, chuyển trạng thái, tính tiền.

| Nhóm | Enum (9) |
| --- | --- |
| Tài khoản | `Role` |
| Chấm điểm | `Band` (A1–C2), `Criterion`, `ResponseStatus` |
| Bài học | `PathStatus`, `StepKind` (quyết định cách chấm một bước) |
| Nạp lượt, tính lượt | `OrderStatus`, `LedgerState`, `MeteredAction` (chấm, luyện, bản nâng cấp, bản soạn bài, đoạn đọc) |

Bỏ khỏi sơ đồ, kèm cách ghi thay:

| Bỏ | Ghi thay | Lý do |
| --- | --- | --- |
| `ReasonCode`, `QcStatus`, `EvidenceKind`, `Provenance` | Không vẽ; nằm trong báo cáo chấm (code: `Response.reasons`) | Chi tiết của kiểm tra âm thanh và bằng chứng, không đổi luồng nghiệp vụ |
| `Topic`, `MissionKind`, `Pattern` | `str` | Dữ liệu tham chiếu: chủ đề, kiểu nhiệm vụ luyện, mẫu lỗi phát âm của người Việt (D039) |
| `WordStatus`, `GapStatus`, `Op` | không thành thuộc tính | Kết quả đo của một lượt, nằm trong `StepAttempt.result` |
| `Stage` | bỏ | Suy ra từ `StepKind` |

Code vẫn dùng các enum này; sơ đồ chỉ không vẽ chúng.

## 4. Collection: 17 nghiệp vụ + 3 kỹ thuật

**Nguyên tắc:**
- Mỗi aggregate root là một collection.
- Phần hợp thành nằm trong document của gốc.
- Không gộp qua ranh giới database (D051), và không gộp thành mảng lớn mãi.

| Database | Collection | Thực thể | Nhúng | Từ đâu |
| --- | --- | --- | --- | --- |
| core | `account` | `Account` | danh tính, mã email | D060 gộp `account`, `account_identity`, `seen_marker`; D103 bỏ dấu đã xem |
| | `speaking_task` | `Task` | | D129: tên `task` trước đó |
| | `response` | `Response` | `Assessment` (gồm `ScoreInterval`, `CriterionIndicator`, `Comment`, `VocabularyProfile`), `Review`, `CoachUpgrade` (gồm `UpgradeChange`, `UpgradePhrase`), nhãn nghe lại, khoá duyệt; báo cáo chấm là chính các trường của document | D060 gộp `response`, `replay_label`, `review_action`; D104 gộp lại `review_session` |
| | `classroom` | `Classroom` | giảng viên, thành viên, người được mời, mã vào lớp, đề được giao, tin ghim | D060; `Assignment` gỡ ở D075; `invited_ids` (`invited` trước D129), `join_code` thêm ở D109; `assigned_tasks`, `notice` thêm ở D138 |
| | `order` | `Order` | sự kiện cổng thanh toán | D060 gộp `billing_order`; D104 gộp lại `payment` |
| learning | `lesson_path` | `LessonPath` | `Unit` | D060 gộp `lesson_path`, `lesson_unit` thành `path`; D129 gọi lại `lesson_path` |
| | `lesson` | `Lesson` | `Step`, các phiên bản, media | D060 gộp `lesson`, `lesson_version`, `lesson_media` |
| | `step_attempt` | `StepAttempt` | `StepResult` | D128; D129: tên `attempt` trước đó |
| | `practice_item` | `ReviewItem` | | D104: cả cụm từ của Sổ cụm từ; D129: tên `review_item` trước đó (`review` là lần duyệt của giảng viên) |
| | `achievement` | `Achievement` | | |
| | `learning_plan` | `LearningPlan` | `PlanGoal`, `PlannedUnit` (gồm `PlannedLesson`) | D128 |
| | `word_drill` | `WordDrill` | các lượt nói lại (tối đa 20) | D089, migration 18 |
| | `drill_passage` | `DrillPassage` | các lần đọc (tối đa 20) | D090, migration 19 |
| metering | `wallet` | `Wallet` | lượt miễn phí theo chu kỳ, các lần cộng (`Grant`), gói tháng (`MonthlyPlan`, D114) | D060 gộp `credit_wallet`, `free_quota`, `credit_grant` |
| | `price_list` | `PriceList` | gói lượt (`RunPack`), gói tháng đang bán (`PlanOffer`) | D078; D128 |
| kỹ thuật | `session` (chỉ core) | | | Phiên đăng nhập |
| | `system_setting` (mỗi database) | | | Cấu hình, bộ đếm, migration; D129: tên `system` trước đó |
| | `push_subscription` (chỉ core) | | | Đăng ký nhận thông báo của trình duyệt; D088 để ở ERD, không ở sơ đồ lớp |
| | `audit_log` (mỗi database) | | | Nhật ký ai làm gì (lớp `AuditEntry` trong code); D110 để ở ERD, không ở sơ đồ lớp |
| | `run_ledger` (chỉ metering) | | | D129: tên `ledger` trước đó. Bút toán giữ, trừ, trả lượt đúng một lần (lớp `LedgerEntry`); D110 để ở ERD, không ở sơ đồ lớp |

Mỗi database có `audit_log` riêng vì mỗi phần ghi nhật ký vào database của mình.

**Không gộp thêm, kèm lý do:**

| Cặp | Vì sao không |
| --- | --- |
| `wallet`, `run_ledger` vào `account` | Khác database (metering), và mỗi lần chấm thêm một bút toán. |
| `lesson` vào `lesson_path` | Mỗi bài giữ mọi phiên bản đã xuất bản nên lớn dần. Lượt luyện, ôn tập, lộ trình gợi ý đều tìm bài theo mã bài. |
| `step_attempt`, `practice_item`, `achievement` vào một chỗ | Ba thực thể khác vòng đời và đều tăng theo từng lượt luyện. Không có document học viên nào ở database learning để nhúng vào. |
| `word_drill` vào `response` | Khác database: bài nói ở core, việc luyện ở learning. |
| `drill_passage` vào `word_drill` | Một đoạn đọc gom nhiều từ, có thể của nhiều bài nói khác nhau. |
| `learning_plan` vào `account` | Khác database. |
| `session` vào `account` | Phiên cần chỉ mục TTL tự xoá khi hết hạn. TTL không áp được lên phần tử của mảng. |

## 5. Khớp sơ đồ và code

Sơ đồ là thiết kế mà code theo. Các kiểm tra sau chạy trong CI:

1. **`check_relations()`** trong bộ sinh: mỗi đường giữa hai thực thể có thuộc tính ở lớp giữ, và mỗi thuộc tính kiểu thực thể có đường.
2. **`tests/test_diagrams.py`:**
   - lớp nào vẽ cũng có trong code;
   - thuộc tính nào cũng có kiểu;
   - enum nào cũng đủ giá trị;
   - hợp thành nào cũng có trường chứa thật và chỉ một chủ;
   - bội số khớp giới hạn code ép.
3. **`tests/test_class_diagram_in_code.py`** đối chiếu tới từng dòng của cả ba hình, theo bảng luật ở [`class/README.md`](class/README.md), mục "Rã từ hình xuống code" (D128):
   - **cùng tên**, viết kiểu snake case, trên lớp của thực thể (`dailyGoalSeconds` → `Account.daily_goal_seconds`), và **đúng kiểu**;
   - **bộ phận** (đường composition): code giữ chính đối tượng (`reviews: list[Review]`);
   - **tham chiếu** (đường aggregation): code giữ mã, tên là tên thuộc tính thêm `_id` hoặc `_ids` (`learner: Account` → `learner_id: str`).

   Không còn bảng ngoại lệ: thuộc tính nào trên hình cũng là thành viên của lớp code cùng tên. Tên trường lưu trong MongoDB có chỗ khác tên trong lớp (`learner_id` lưu là `account_id`); chỗ đổi tên nằm trong `from_doc` / `to_doc` của lớp. D105: các phiên bản trước của bảng giá đọc từ nhật ký kiểm toán (`metering.prices`), `price_list` không giữ bản sao. Test còn kiểm mọi collection nghiệp vụ trong `docs/db/schema_core.json` thuộc một thực thể trên sơ đồ; chỉ ba collection kỹ thuật ở mục 4 được ngoại lệ.
4. **Hộp trên drawio khớp đặc tả trong bộ sinh** (`test_every_box_drawn_matches_the_generator_spec`): file drawio được chỉnh đường tay, còn thuộc tính thêm ở `tools/gen_class_diagram.py`; mỗi thực thể phải có đúng danh sách thuộc tính, đúng thứ tự, ở cả hai nơi. Kiểm tra này có từ ngày 11/11/2026, sau khi phát hiện các trường D094 (`Wallet.lessonDay`, `lessonUsed`, `lessonFreeUsed`; `PriceList.lessonMinuteRuns`, `lessonFreePerDay`, `lessonDailyCap`; `LedgerEntry.day`, `freeSlot`) có trong đặc tả nhưng chưa từng được vẽ.
