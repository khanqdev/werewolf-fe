# Tạo phòng, phân vai và chờ người chơi

Bản thiết kế 2 (2026-12-04): huyền bí pha hiện đại. **Màu và font giữ nguyên** (token hiện có, không thêm hex mới; Be Vietnam Pro cho UI, Lora cho tiêu đề và tên vai). Biểu tượng từng vai: [../components/role-icons.md](../components/role-icons.md). **Bản HTML chạy thử cả hai màn, kéo giãn để xem mobile/tablet/desktop: [../assets/create-room-preview.html](../assets/create-room-preview.html)** (mở thẳng bằng trình duyệt; chỉ là mẫu thiết kế, Frontend dựng lại bằng React).

Quy trình: **Tạo phòng** (tên, mật khẩu) → **Phân vai và chờ người chơi** (cùng một màn hình) → chủ phòng bấm **Bắt đầu** → **Màn hình trò chơi**, nơi người chơi lật thẻ ([card-dealing.md](card-dealing.md), [game.md](game.md)).

## Ngôn ngữ hình ảnh chung

- **Nền:** `--background` + `--phase-glow` ở đỉnh như ánh trăng. Thêm **vòng trăng**: 2 đường tròn đồng tâm mảnh (1px, `--rc-frame` ở 12% độ đục) lớn hơn màn hình, tâm ở đỉnh giữa, tĩnh, không động. Không ảnh nền, không nhiễu hạt.
- **Mặt kính:** panel dùng `color-mix(in oklab, var(--card) 72%, transparent)` + `backdrop-filter: blur(12px)`, viền 1px `--border`, bo `--card-radius`. Trình duyệt không hỗ trợ blur thì dùng `--card` đặc.
- **Khung vàng:** panel chính có 4 góc ngoặc vàng 10px `--rc-frame`, cùng ngôn ngữ với thẻ vai (mặt trước).
- **Ánh đèn lồng:** thứ phát sáng duy nhất là thứ đang bật: nút chính (`--primary`), vai đang được dùng (quầng màu phe). Phần còn lại tĩnh và tối. Quầng sáng dùng `color-mix` từ token màu phe, không hex mới.
- **Chuyển động:** một khoảnh khắc duy nhất là vai bật lên (vòng huy hiệu sáng dần `--dur-base`, 220ms). Không có hiệu ứng vào trang. `prefers-reduced-motion`: đổi trạng thái tức thì.
- Chữ: tiêu đề trang và tên vai dùng `--font-title` (Lora); mọi thứ còn lại `--font-ui`. Nhãn dùng chữ thường như câu, không in hoa, không số thứ tự.

## Breakpoint dùng cho cả hai màn

| Tên     | Bề rộng    | Ghi chú                                                        |
| ------- | ---------- | -------------------------------------------------------------- |
| mobile  | 320–639px  | 1 cột, thanh hành động dưới (vùng ngón cái), chat là sheet     |
| tablet  | 640–1023px | 1 cột rộng tối đa 720px, căn giữa, chat là panel gập ở cuối    |
| desktop | từ 1024px  | 2 cột: vai bên trái, panel bàn chơi 360px bên phải (dính trên) |

## 1. Tạo phòng

Điểm nhấn: **vòng trăng tám vai** ("Vòng trăng"): mặt trăng tròn ở giữa, 8 huy hiệu vai xếp quanh theo vòng tròn, mờ 40%, tĩnh. Đó là hình đặc trưng của game và là thứ duy nhất trên màn hình có hình minh hoạ.

```
mobile (390)                         tablet (768)
┌──────────────────────┐             ┌────────────────────────────────┐
│ ←                     │             │ ←                               │
│    ◯ ◯ ◯ (vòng trăng  │             │          vòng trăng 200px        │
│   ◯  ☾  ◯   120px)    │             │            Tạo phòng             │
│    ◯ ◯ ◯              │             │  ┌──────────────────────────┐   │
│ Tạo phòng             │             │  │ Tên phòng            12/30│   │
│ ┌──────────────────┐ │             │  │ (Làng Sói Đêm Rằm      ) │   │
│ │Tên phòng      12/30│ │             │  │ Mật khẩu (không bắt buộc)│   │
│ │(Làng Sói Đêm Rằm) │ │             │  │ (••••••••           [👁]) │   │
│ │Mật khẩu (tuỳ chọn)│ │             │  │ Để trống thì ai có link  │   │
│ │(••••••••     [👁])│ │             │  │ cũng vào được.            │   │
│ └──────────────────┘ │             │  └──────────────────────────┘   │
├──────────────────────┤             │  [      Tiếp tục: Phân vai     ]  │
│ [ Tiếp tục: Phân vai ]│             └────────────────────────────────┘
└──────────────────────┘
desktop (1440): 2 cột bằng nhau, tâm dọc
┌───────────────────────────────┬───────────────────────────────┐
│ ←                              │  Tạo phòng            (Lora 32)│
│                                │  ┌─────────────────────────┐  │
│     vòng trăng 420px           │  │ form trong panel kính     │  │
│     (8 huy hiệu quanh trăng)   │  └─────────────────────────┘  │
│                                │  [   Tiếp tục: Phân vai   ]   │
└───────────────────────────────┴───────────────────────────────┘
```

- Vòng trăng: 120px (mobile, nằm trên tiêu đề, trái-phải căn giữa), 200px (tablet), 420px (desktop, cột trái). Mặt trăng là hình tròn `--rc-gold` 15% đục có viền `--rc-frame`; 8 huy hiệu theo [role-icons.md](../components/role-icons.md) ở chế độ "tắt" và nằm cách đều 45°. Vòng này là trang trí: `aria-hidden="true"`.
- Form nằm trong panel kính với góc vàng. Rộng tối đa 440px. Nút chính "Tiếp tục: Phân vai" cố định đáy trên mobile, nằm cuối panel trên tablet và desktop. Nút khoá đến khi tên hợp lệ, trạng thái khoá giữ chữ rõ (≥ 4.5:1), không chỉ mờ đi.
- Ô nhập cao 48px, nền `--input` ở 40%, viền `--border`; focus: viền `--ring` + quầng 3px.
- Lỗi hiện ngay dưới ô (icon + chữ, ô viền `--destructive`): tên trống hoặc dưới 3 ký tự; mật khẩu có nhưng dưới 4 ký tự. Để trống mật khẩu thì không lỗi.
- Tên phòng bắt buộc, 3–30 ký tự, bỏ khoảng trắng đầu/cuối; mật khẩu không bắt buộc, 4–32 ký tự, để trống là phòng mở. Gợi ý dưới ô mật khẩu: "Để trống thì ai có link cũng vào được."
- Bấm nút khi chưa hợp lệ (nút `aria-disabled`, vẫn bấm được): đưa focus tới lỗi đầu tiên.
- Phòng được tạo (có mã) khi vào màn Phân vai; mã và link mời hiện ngay ở đó.

## 2. Phân vai và chờ người chơi

Một màn hình làm hai việc: chủ phòng chia số lượng vai, và mọi người vào chờ ngay tại đây (không có sảnh riêng).

### Bố cục theo breakpoint

```
mobile (390): cuộn dọc, thanh dưới cố định
┌──────────────────────┐
│ Làng Sói Đêm Rằm 🔒  ⋯│  ← Lora 24; ⋯ = Rời phòng, Thời gian
│ [⧉ EWA38S] [Mời link] │  ← mã là chip; chạm = sao chép
│ ●●●○○○○○  1/8 người   │  ← chấm = chỗ ngồi, sáng = đã có người; aria-live
│ Chia vai [Tự lật|Tự chia]│
│ Gợi ý                  │
│ ─ Phe Ma Sói ─         │
│ ┌──────────────────┐ │
│ │(◉) Ma sói  [−] 2 [+]│ │  ← 1 cột: hàng ngang, huy hiệu trái
│ └──────────────────┘ │
│ ...                    │
│ Người chơi (1/8)       │
│ (◯Khang 👑) (◌ trống)..│  ← hàng ngang cuộn
├──────────────────────┤
│ [💬 2] [Quản trò ▾] [Bắt đầu]│ ← Bắt đầu khoá: "Cần thêm 7 người"
└──────────────────────┘

tablet (768): 1 cột 720px, vai 2–3 cột, chat panel gập ở cuối, thanh dưới cố định
desktop (1440):
┌────────────────────────────────────┬────────────────────────┐
│ Làng Sói Đêm Rằm 🔒   [⧉ EWA38S]  │ Bàn chơi  1/8          │
│ Chia vai [Tự lật|Tự chia]  Gợi ý   │ ●●●○○○○○               │
│ Phe Ma Sói                          │ (◯) Khang 👑 Bạn        │
│ [Ma sói][Sói nguyền]                │ (◌) Chỗ trống ×7        │
│ Phe Dân Làng                        │ ─────────────────       │
│ [Dân làng][Tiên tri][Bảo vệ][Phù thủy]│ Đêm 45s · Ngày 180s ·  │
│ [Thợ săn][Pháp sư câm lặng]         │ Bỏ phiếu 60s [Thời gian]│
│ Chat                                │ Quản trò [Tự động ▾]    │
│ (…) [Nhắn cho cả phòng…] [➤]        │ Cần thêm 7 người        │
│                                     │ [        Bắt đầu       ] │
└────────────────────────────────────┴────────────────────────┘
```

- **Desktop:** cột trái co giãn, tối đa 880px; panel "Bàn chơi" cột phải rộng 360px, dính trên (`position: sticky; top: var(--header-h)`), có nút Bắt đầu ở đáy panel nên không cần thanh dưới. Chỗ trống hiện vòng nét đứt "Chỗ trống" cho tới đủ số người, lấp khoảng trống phải của bản cũ và cho thấy ván còn thiếu ai.
- **Tablet:** như mobile nhưng căn giữa 720px; người chơi hiện thành lưới 2 cột thay vì hàng cuộn; chat là panel gập ở cuối trang.
- **Mobile:** bộ đếm chấm ngay dưới tên phòng; người chơi là hàng cuộn ngang; chat mở bằng nút 💬 (kèm số chưa đọc) thành sheet; thanh dưới gồm chat, chọn quản trò, Bắt đầu.
- Hàng chấm chỗ ngồi: mỗi chấm 10px (12px từ tablet), sáng `--primary` khi đã có người, rỗng viền `--border`; quá 12 chỗ thì xuống 8px. Kèm chữ "1/8 người", không dựa vào màu.
- Quản trò, thời gian: tóm tắt ở panel (desktop) hoặc trong menu ⋯ và thanh dưới (mobile); chỉ chủ phòng đổi được.

### Lưới ô vai ("Thẻ biểu tượng")

Mỗi vai là một ô có huy hiệu biểu tượng riêng (xem [role-icons.md](../components/role-icons.md)). Số cột theo bề rộng màn hình (quy tắc Kam đã chốt):

| Bề rộng màn hình | Số cột | Dạng ô                                      |
| ---------------- | ------ | ------------------------------------------- |
| 320–479px        | 1 cột  | hàng ngang: huy hiệu trái, tên + điều khiển |
| 480–767px        | 2 cột  | ô dọc: huy hiệu trên, tên, điều khiển dưới  |
| 768–1023px       | 3 cột  | ô dọc                                       |
| từ 1024px        | 4 cột  | ô dọc, trong cột trái (mỗi ô ≥ 148px)       |

- Hai nhóm theo phe, tiêu đề nhóm: chấm màu phe + "Phe Ma Sói" / "Phe Dân Làng" (chữ thường như câu, 14px, `--muted-foreground`).
- Ô vai bật có quầng màu phe và viền phe; ô tắt mờ 70%, huy hiệu viền nét đứt. Chi tiết ở role-icons.md.
- Chạm vào huy hiệu/tên: mở thẻ vai dạng sheet (mặt trước và mặt sau, [role-card.md](../components/role-card.md)) để xem kỹ năng.
- **Điều khiển số lượng (chỉ chủ phòng):** Ma sói và Dân làng dùng nút `-`/`+`, tối thiểu 1, không tối đa. Sói nguyền, Tiên tri, Bảo vệ, Phù thủy, Thợ săn, Pháp sư câm lặng là công tắc tối đa 1. **Sói nguyền tính riêng**, không cộng vào số Ma sói. Vùng chạm ≥ 44px.
- **Người chơi khác** thấy cùng lưới ở chế độ chỉ xem (số lượng hiện bằng chữ), kèm "Chờ chủ phòng bắt đầu".
- **Tổng vai = số người chơi của ván** (8 đến 20). Không có ô "Số người chơi" riêng.

**Kiểm tra trực tiếp:**

| Điều kiện                               | Cách báo                                                                                   |
| --------------------------------------- | ------------------------------------------------------------------------------------------ |
| Ma sói < 1 hoặc Dân làng < 1            | nút `-` dừng ở 1, dòng nhỏ "Cần ít nhất 1"                                                 |
| Tổng vai < 8 hoặc > 20                  | bộ đếm báo "Cần từ 8 đến 20 vai"                                                           |
| Số người chơi < tổng vai                | nút Bắt đầu khoá: "Cần thêm 5 người", hoặc nút gợi ý "Giảm còn 7 vai"                      |
| Số người chơi > tổng vai                | báo "Thừa 2 người, thêm 2 vai" (có nút "Thêm Dân làng"); người vào sau nhận "Phòng đã đầy" |
| Số Sói (Ma sói + Sói nguyền) < số người | luôn đúng nhờ Dân làng tối thiểu 1; **không còn luật "ít hơn một nửa"**                    |

- Bắt đầu chỉ sáng khi số người chơi **đúng bằng** tổng vai (và 8 đến 20).
- Nút "Gợi ý" (cạnh tiêu đề danh sách) điền nhanh theo tổng vai hiện tại: 8 người: 2 Sói; 12: 3; 16: 4; 20: 5, phần còn lại là Tiên tri, Bảo vệ, Phù thủy, Thợ săn rồi Dân làng.
- Bộ đếm là `aria-live="polite"`, đọc "Đã chia 12 vai, 7 trên 12 người chơi". Lỗi đi kèm icon và chữ, không chỉ màu.
- Đổi cách chia vai ("Tự lật" mặc định, "Tự chia"): chỉ chủ phòng đổi được; mục này nằm trên đầu danh sách thẻ.
