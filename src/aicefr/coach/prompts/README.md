# Prompt gửi mô hình ngôn ngữ

Mỗi tệp `<id>.prompt.md` là một prompt. Mã không chứa lời prompt nào (SCRUM-190).

| Tệp | Tính năng | Nơi dùng |
| --- | --- | --- |
| `upgrade.prompt.md` | AI viết lại câu trả lời cao hơn một band (D069) | `coach/upgrade.py` |
| `lesson_draft.prompt.md` | Nháp bài học cho giảng viên (D075) | `coach/lesson_draft.py` |
| `passage.prompt.md` | Đoạn đọc luyện các từ nói chưa rõ (D090) | `coach/passage.py` |

## Cấu trúc một tệp

```markdown
---
id: upgrade            # trùng tên tệp
version: upgrade-v1    # lưu kèm mỗi kết quả; sửa lời thì tăng
limits:                # con số mà lời prompt và chương trình dùng chung
  max_changes: 8
output_schema:         # JSON Schema của câu trả lời
  type: object
---
Lời hướng dẫn cho mô hình. Viết {{max_changes}} để lấy số từ `limits`.
```

## Sửa một prompt

1. Sửa lời hoặc con số trong tệp.
2. Tăng `version` (ví dụ `upgrade-v1` thành `upgrade-v2`).
3. Chạy `pytest tests/test_scrum190_prompt_files.py`.

Đổi tên khoá trong `output_schema` thì phải sửa cả hàm `parse` của tính năng đó.

## Thêm một prompt

Tạo tệp `<id>.prompt.md` ở đây rồi gọi `prompt_files.load("<id>")`. Tệp thiếu
hoặc sai cấu trúc thì dịch vụ dừng ngay khi khởi động và báo tên tệp.
