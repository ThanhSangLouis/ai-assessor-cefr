# Sơ đồ lớp SpeakUp

Bản gọn dùng trong báo cáo nằm ở docs/sdd/diagrams/class/. Thư mục này lưu các bản chi tiết và nguồn bố cục.

## Dùng file nào

| Việc | File | Ảnh |
|---|---|---|
| **Trình bày với giảng viên, đưa vào báo cáo** | [`02_class_core.drawio`](../../diagrams/class/02_class_core.drawio) | [`02_class_core.png`](../../images/02_class_core.png) (Hình 2a trong SDD) |
| Rã xuống code, đối chiếu từng trường, đặt ở phụ lục | [`detailed/02_class_detailed.drawio`](detailed/02_class_detailed.drawio) | [`02_class_detailed.png`](../../images/02_class_detailed.png) (Hình 2c) |

Hai hình có **cùng bố cục, cùng vị trí hộp và đường nối**. Bản chi tiết có 36 lớp, 8 kiểu liệt kê, 70 quan hệ; bản trình bày có 22 lớp, 8 kiểu liệt kê, 46 quan hệ:

- **Bản trình bày (gọn):** mỗi lớp chỉ giữ thuộc tính chính, gồm mã định danh, thuộc tính thể hiện quan hệ, trạng thái nghiệp vụ, và trường mà một luật nghiệp vụ dựa vào. Bản này ẩn 14 bản ghi con, mỗi bản ghi chỉ thuộc một lớp cha: `Grant`, `RunPack`, `PlanOffer`, `UpgradeChange`, `UpgradePhrase`, `Comment`, `CriterionIndicator`, `VocabularyProfile`, `PlanGoal`, `PlannedUnit`, `PlannedLesson`, `StepResult`, `AssignedTask`, `ClassNotice`. Ẩn lớp nào thì ẩn luôn thuộc tính có kiểu lớp đó và mọi đường nối tới nó, nên trên hình không có thuộc tính nào trỏ tới hộp không vẽ. Danh sách lớp ẩn nằm ở `HIDDEN_IN_CORE` trong `tools/derive_class_diagram.py`.
- **Bản chi tiết:** đủ trường nghiệp vụ; vẫn bỏ chi tiết kỹ thuật thuần (mốc thời gian không luật nào dựa vào, mã tham chiếu cổng thanh toán, mã OTP, khoá duyệt).

## Thư mục `detailed/`: các bản chi tiết

| File | Là gì | Có sửa không |
|---|---|---|
| `02_class_detailed.drawio` | **Bản chi tiết chính thức** (Hình 2c), đúng quy tắc quan hệ bên dưới | Không sửa tay: dựng lại bằng lệnh ở cuối trang |
| `02_class_a4_ngang.drawio` | Bản A4 ngang do **Nguyên** sửa (#145). Là **nguồn bố cục** để dựng cả hai hình trên. Ký hiệu quan hệ còn theo cách cũ | Chỉ Nguyên sửa. Sửa xong thì chạy lại lệnh ở cuối trang |
| `02_class.drawio` | Hình 2: **cùng nội dung với bản chi tiết** (cùng lớp, cùng từng dòng, cùng quan hệ), chỉ khác bố cục do `tools/gen_class_diagram.py` tự xếp. Test kiểm hai hình không lệch nhau | Không sửa tay; không dùng trình bày |

## Quy tắc quan hệ (D128, áp cho cả ba hình)

| Ký hiệu | Tên | Khi nào dùng | Câu kiểm tra |
|---|---|---|---|
| ◇── | Aggregation | A có thuộc tính kiểu B, một B hoặc `List<B>`; B sống độc lập. Kim cương ở A, lớp giữ thuộc tính | "Xoá A thì B còn không?" → còn |
| ◆── | Composition | B là một phần của A, sống chết theo A. Kim cương ở A | "Xoá A thì B còn không?" → mất |
| ┄┄▶ | Thuộc tính kiểu enum | A có thuộc tính kiểu enum E: nét đứt, mũi tên mở trỏ vào E, không kim cương | "Kiểu của thuộc tính là enum không?" |
| ─── | Association | Hai lớp có liên quan nhưng **không** lớp nào giữ thuộc tính kiểu lớp kia | "A có trường nào kiểu B không?" → không |
| ──▷ | Generalization | B là một loại A | "B có phải là một A không?" |

Hình 2c và Hình 2 có 70 quan hệ: 22 composition, 26 aggregation, 22 đường nét đứt tới enum. Hình 2a có 46 quan hệ: 8 composition, 22 aggregation, 16 đường nét đứt tới enum. Không có association và generalization: đường nào cũng có thuộc tính tương ứng.

- **Composition (22):** Response◆Assessment, Assessment◆ScoreInterval, Assessment◆CriterionIndicator, Assessment◆Comment, Assessment◆VocabularyProfile, Response◆Review, Response◆CoachUpgrade, CoachUpgrade◆UpgradeChange, CoachUpgrade◆UpgradePhrase, LessonPath◆Unit, Unit◆Lesson, Lesson◆Step, StepAttempt◆StepResult, LearningPlan◆PlanGoal, LearningPlan◆PlannedUnit, PlannedUnit◆PlannedLesson, Wallet◆MonthlyPlan, Wallet◆Grant, PriceList◆RunPack, PriceList◆PlanOffer, Classroom◆AssignedTask, Classroom◆ClassNotice.
- **Aggregation (26):** ví dụ Order◇Account qua `buyer`, StepAttempt◇Lesson `0..1` (lượt ôn từ và lượt nói lại đề không thuộc bài học nào), Classroom◇Account ×3, AssignedTask◇Task, ClassNotice◇Account, StepResult◇Step, PlannedLesson◇Lesson, DrillPassage◇WordDrill `1..*`.
- **Wallet và Account là 1 : 1** (D128): mỗi tài khoản có đúng một ví. Code tạo ví ở lần đầu tài khoản dùng lượt (`_ensure_wallet` chạy trước mọi lần giữ, trừ, cộng lượt), nên không có lúc nào trừ lượt mà thiếu ví.

Mười bảy hộp lớp và một kiểu liệt kê không có trên bản A4, do `tools/derive_class_diagram.py` vẽ thêm: `MonthlyPlan` (D114, gói tháng, bộ phận của `Wallet`, giữ `Order` đã mua nó); `AssignedTask`, `ClassNotice` (D138, đề giảng viên giao và tin ghim, bộ phận của `Classroom`); và mười bốn bộ phận của D128: `Assessment` (kết quả chấm, của `Response`); `ScoreInterval`, `CriterionIndicator`, `Comment`, `VocabularyProfile` (của `Assessment`; `VocabularyProfile` là vốn từ theo band của D127); `RunPack`, `PlanOffer` (của `PriceList`); `Grant` (của `Wallet`); `UpgradeChange`, `UpgradePhrase` (của `CoachUpgrade`); `StepResult` (của `StepAttempt`); `PlanGoal`, `PlannedUnit` (của `LearningPlan`); `PlannedLesson` (của `PlannedUnit`). Kiểu liệt kê thêm là `Strictness` (độ chặt khi chấm một bước).

**Bài nói và kết quả chấm (D128).** `Response` chỉ giữ việc "ai nói, đề nào, trạng thái, lời nói". Điểm không còn là thuộc tính rời của `Response`: điểm tổng, band, khoảng điểm, chỉ số từng tiêu chí và nhận xét nằm trong `Assessment`, một bộ phận của `Response` (1 : 0..1, bài chưa chấm thì chưa có). Bản A4 ghi `criterionIndicators: List<float>` và `feedback: List<str>`; hai dòng đó là bản ghi bị ghi tắt, nay là lớp `CriterionIndicator` và `Comment`.

Các quy ước khác của nhóm:

- Mỗi đường quan hệ phải có thuộc tính tương ứng ở lớp giữ.
- Bội số ghi trên đường, không ghi trong thuộc tính.
- Tập hợp ghi `List<T>`, luôn kèm kiểu phần tử.
- Bản ghi nằm trong một lớp là một lớp có hộp riêng, nối composition với lớp giữ (D128). Không ghi `List<Map<K, V>>` hay `List<str>` thay cho bản ghi. Code cũng vậy: lớp thực thể giữ đối tượng có kiểu (`PriceList.packs: tuple[RunPack, ...]`), không giữ `dict`; document lưu trong MongoDB giữ nguyên hình dạng.
- Mỗi thực thể ghi mã định danh nghiệp vụ của nó (`orderId`, `responseId`, ...). `_id` là ObjectId MongoDB tự sinh, không lớp nào trong code dùng, nên chỉ có ở ERD.
- Thuộc tính tham chiếu đặt theo vai của đối tượng được trỏ tới (`Order.buyer: Account`), không theo thao tác (`createdBy`).

## Rã từ hình xuống code (D128)

Hình là nguồn chuẩn. Mỗi dòng trên hình tìm được trong lớp code cùng tên **theo luật**, không có bảng ngoại lệ:

| Trên hình | Trong code | Ví dụ |
|---|---|---|
| Tên thuộc tính, phương thức `camelCase` | Cùng tên, viết `snake_case` | `dailyGoalSeconds` → `daily_goal_seconds`; `isDue()` → `is_due()` |
| Kiểu `str`, `int`, `float`, `bool` | Giữ nguyên | `balance: int` |
| Kiểu `datetime`, `date` | `str` dạng ISO-8601 | `decidedAt: datetime` → `decided_at: str` |
| `List<T>` | `list[T]` hoặc `tuple[T, ...]` | `rounds: List<int>` → `rounds: list[int]` |
| Kiểu là enum | Đúng enum đó | `strictness: Strictness` |
| Thuộc tính của đường **composition** ◆ | Giữ chính đối tượng bộ phận | `reviews: List<Review>` → `reviews: list[Review]` |
| Thuộc tính của đường **aggregation** ◇ | Giữ **mã** của đối tượng kia: `<tên>_id: str`, hoặc `<tên số ít>_ids: list[str]` | `learner: Account` → `learner_id: str`; `teachers: List<Account>` → `teacher_ids: list[str]` |

Một điều cần biết khi đọc code:

- **Tên trong lớp, tên trường lưu ở MongoDB và tên trên hình là một** (D129, 10/12/2026): `Classroom.member_ids` lưu là `member_ids`, `Review.decided_at` lưu là `decided_at`, `Order.order_type` lưu là `order_type`. Chỗ còn khác chỉ là thuộc tính trỏ tới tài khoản: lớp gọi theo vai (`Wallet.owner_id`, `learner_id`, `speaker_id`), document lưu chung một tên `account_id`; chỗ đổi nằm trong `from_doc` / `to_doc` của chính lớp đó. Tên trường lưu xem ở từ điển dữ liệu.

`tests/test_class_diagram_in_code.py` áp bảng luật trên cho từng dòng của cả ba hình và kiểm giá trị của từng kiểu liệt kê với code. Lệch một dòng là test đỏ.

## Dựng lại sau khi bản A4 thay đổi

```bash
.venv/bin/python tools/derive_class_diagram.py docs/sdd/sources/class/detailed/02_class_a4_ngang.drawio docs/sdd/sources/class/detailed/02_class_detailed.drawio
.venv/bin/python tools/derive_class_diagram.py --level core docs/sdd/sources/class/detailed/02_class_a4_ngang.drawio docs/sdd/diagrams/class/02_class_core.drawio
.venv/bin/python tools/gen_class_diagram.py
```

Sau đó xuất lại ba ảnh PNG vào `docs/sdd/images/` bằng draw.io (`-s 2 -b 20` cho Hình 2a và 2c; `-s 1.7 -b 20` cho Hình 2, vì ở tỉ lệ 2 ảnh bị cắt phần dưới), rồi chạy `pytest tests/test_diagrams.py tests/test_class_diagram_in_code.py`. Test kiểm:

- mọi dòng trên ba hình đều có trong code, đúng tên và đúng kiểu theo bảng luật ở trên;
- giá trị của mỗi kiểu liệt kê trùng với code;
- Hình 2 và bản chi tiết cùng dòng, cùng quan hệ;
- quan hệ đúng quy tắc ở trên;
- bản gọn là tập con của bản chi tiết: ẩn đúng 14 lớp đã liệt kê, không thuộc tính nào có kiểu là lớp đã ẩn, và vẽ đủ mọi quan hệ giữa các lớp còn lại;
- không đường nào cắt hộp hay chồng lên nhau.

## Những gì class diagram không chứa

- **Lớp ghi chép kỹ thuật** (D110): `AuditEntry` (`audit_log`, nhật ký ai làm gì) và `LedgerEntry` (`run_ledger`, bút toán giữ, trừ, trả lượt), cùng `LedgerState`, `MeteredAction`. Vẫn có trong code, ERD và từ điển dữ liệu.
- **`StepAttempt.override`, `StepAttempt.overriddenBy`** (D128, D129): chức năng giảng viên sửa kết quả lượt luyện đã gỡ ngày 06/12/2026 (SCRUM-182). Từ D129 code và kho không còn hai trường này: lượt đã sửa trước đó được migration 28 ghi thẳng vào `StepResult` (`teacherReviewed`, `teacherNote`, trạng thái từng từ).
- **Chi tiết kỹ thuật của bài nói và kết quả chấm** (D128): `Response` không vẽ kết quả kiểm âm thanh (`qc`), bản chép lời có mốc thời gian (`asr`; hình chỉ vẽ `transcript`), bộ đặc trưng (`features`), mã lý do (`reasons`); `Assessment` không vẽ điểm thô từng tiêu chí, bằng chứng, các mã phiên bản, độ ổn định giữa các đoạn và đặc trưng ngoài vùng đã học. Tất cả vẫn có trong code.
- **`MonthlyPlan.upgrades`** (D128): danh sách mã đơn nâng hạng đã áp, chỉ để không áp một đơn hai lần. Vẫn có trong code.
- **Dữ liệu dạng bảng tra, không phải bản ghi**, nên vẫn là `dict` hoặc danh sách lồng trong code: `VocabularyProfile.counts` và `words` (band → số từ, band → các từ), `PlannedLesson.signals` (tên tín hiệu → số), `OrderEvent.detail` (nội dung cổng thanh toán gửi, không có khuôn cố định), `Step.markers` (các nhóm từ nối thay được cho nhau).
- **Trường phụ của các bộ phận** (D128), để hình còn đọc được: `StepResult` không vẽ các danh sách chấm từng từ (`words`, `gaps`, `found`, `signals`); `PlanGoal` không vẽ `criteria`, `topics`, `patterns`, `pathId`; `PlannedUnit` và `PlannedLesson` không vẽ `band`, `criterion`; `Grant` không vẽ `by`; `LearningPlan` không vẽ tóm tắt mô hình xếp thứ tự (`OrderSummary`). Các trường này vẫn có trong code.
- **Trường kỹ thuật:** nằm ở sơ đồ ERD (`05_*`) và [`docs/db/TU_DIEN_DU_LIEU.md`](../../../db/TU_DIEN_DU_LIEU.md).
- **Hành vi** (chuỗi chấm điểm, luật chuyển bài cho giảng viên, cách tính lượt): nằm ở SRS và các sơ đồ tuần tự, hoạt động trong SDD.
