# Seed dữ liệu demo cho trang quản trị (SCRUM-194)

Lệnh `python -m aicefr.demo_seed_cli` ghi một "trường học" giả từ 01/11/2026 tới hôm qua để trang `/admin` có số liệu vẽ biểu đồ, và gỡ sạch khi không cần nữa.

**Đây là dữ liệu demo, không phải dữ liệu người học.** Không dùng các con số này làm kết quả thực nghiệm hay doanh thu thật trong báo cáo.

## Lệnh

```bash
python -m aicefr.demo_seed_cli plan              # in số liệu sẽ ghi, không ghi gì
python -m aicefr.demo_seed_cli apply --yes       # ghi
python -m aicefr.demo_seed_cli status            # dữ liệu demo đang có
python -m aicefr.demo_seed_cli rollback --yes    # gỡ toàn bộ
```

- Kho đọc theo cấu hình (`AICEFR_CORE_DB`, `AICEFR_METERING_DB`), hoặc chỉ định bằng `--db` và `--metering-db`.
- `--until YYYY-MM-DD` chọn ngày cuối có dữ liệu. Mặc định là hôm qua theo giờ Việt Nam.
- Muốn kéo dài thêm ngày: `rollback --yes` rồi `apply --yes` lại. Cùng đầu vào cho cùng kết quả; kỳ dài hơn chỉ thêm, không đổi phần cũ.
- Trong container: `docker compose exec core python -m aicefr.demo_seed_cli plan`.

## Ghi những gì

| Nơi ghi | Nội dung | Nhận biết |
|---|---|---|
| `account` | 3 giảng viên, tối đa 48 học viên | email `seed-gv-NN@demo.speakup.fit`, `seed-hv-NNN@demo.speakup.fit` |
| `classroom` | 3 lớp, mỗi học viên thuộc một lớp | mã lớp nằm trong bản kê |
| `response` | bài nói: đã chấm, chờ duyệt, bị từ chối, lỗi xử lý; một phần đã được giảng viên duyệt | `assessment.model_version = "demo-seed"`, không có âm thanh, không có bản chép |
| `order` | đơn mua gói lượt theo bảng giá đang bán | `reference = "DEMO-SEED"`, sự kiện `demo` ghi rõ không có giao dịch |
| `wallet`, `ledger` | lượt miễn phí theo chu kỳ, lượt nạp từ đơn đã trả, lượt trừ cho bài đã chấm | chủ ví là tài khoản demo |
| `system` | số đếm AI viết lại theo ngày (`coach_usage.<ngày>`) | cộng thêm vào số đang có, ghi phần đã cộng vào bản kê |
| `system` | bản kê `demo_seed.manifest` | ghi trước mọi thứ khác |

Các con số khớp nhau vì sinh ra từ một lần mô phỏng: bài nói lấy lượt miễn phí của chu kỳ trước, hết thì lấy lượt trong ví; hết ví thì học viên mua gói hoặc không nộp bài. Đơn đã trả bằng lượt nạp vào ví; lượt nạp trừ lượt đã dùng bằng số dư.

## An toàn khi chạy cạnh dữ liệu thật

- Chỉ thêm tài liệu của tài khoản demo. `apply` từ chối khi kho đã có bản kê hoặc trùng mã.
- Không gọi cổng thanh toán (đơn demo không có `checkout_ref` nên bước đối soát bỏ qua), không gửi email (tài khoản demo tắt nhắc nhở, miền `demo.speakup.fit` không nhận thư), không ghi nhật ký kiểm toán.
- Không ghi số đếm AI của ngày hiện tại theo giờ nhà cung cấp: số đó quyết định trần gọi thật trong ngày.
- Tài khoản demo có mật khẩu ngẫu nhiên không ai biết. Muốn đăng nhập thử thì quản trị đặt lại mật khẩu.
- `rollback` xoá theo bản kê: tài khoản demo và mọi thứ thuộc về chúng, trừ đúng phần số đếm AI đã cộng. Dữ liệu thật giữ nguyên.

## Giới hạn

- Trên trang quản trị, số demo cộng chung với số thật (tổng bài nộp, doanh thu, số lần gọi AI). Khi cần số thật thì gỡ dữ liệu demo trước.
- Bài demo đang chờ duyệt hiện trong hàng đợi của quản trị và của giảng viên demo. Mở ra không có âm thanh và không có bản chép.
- Bài demo không có lần "AI viết lại" thật: nội dung là một câu ghi rõ đây là dữ liệu demo.
- Sao lưu trước khi chạy trên production: `python -m aicefr.maintenance_cli backup --to <tệp>`.
