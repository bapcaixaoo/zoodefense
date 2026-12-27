# ZOO DEFENSE 3D — Tài Liệu Thiết Kế Game & Kiến Trúc Kỹ Thuật

> **Dự án:** Zoo Defense 3D (Co-op Tower Defense — Đồng Đội Thủ Thành & Đánh Boss)
> **Nền tảng mục tiêu:** Trình duyệt Web (Desktop/Laptop), tối ưu **60 FPS trên laptop yếu (iGPU)**
> **Hạ tầng triển khai:** **Render Free (`0.1 CPU / 512 MB RAM`)** — 1 Web Service duy nhất (HTTP static + WebSocket)
> **Nguồn tài nguyên:** 100% file thật từ `shared_assets/kenney_raw/` (đối chiếu từ `shared_assets/ASSET_CATALOG.md`, không dùng `pixelfx_raw/`)

---

## 1. Tổng Quan Game & Vòng Lặp Co-op (Core Loop)

### 1.1 Bối Cảnh & Thể Loại
- **Thể loại:** 3D Co-op Tower Defense (1–2 người chơi).
- **Cốt truyện:** Hai Đội Trưởng Bảo Vệ Sở Thú (**P1 — Đội Xanh Dương** & **P2 — Đội Cam Vàng**) chỉ huy biệt đội **Thú Ăn Cỏ đáng yêu** cầm vũ khí, đạo cụ bếp núc và nông trại bảo vệ **Cổng Công Viên Sở Thú** trước **20 đợt tấn công (Wave)** của bầy **Thú Ăn Thịt hung dữ** và **4 Boss Khổng Lồ** (Con người lâm tặc/săn trộm và Cỗ máy/Mecha cơ giới phá rừng).

### 1.2 Phòng Chơi `/r/:roomId` & So Sánh Solo vs Co-op
- Trang chủ cho phép **Tạo Phòng Co-op** (sinh URL chia sẻ `/r/:roomId`, tối đa 2 người chơi) hoặc vào phòng bằng link mời.
- Ngay trong phòng chờ luôn có nút **"Bắt đầu 1 mình (Solo / Luyện tập)"** để chơi đơn hoặc kiểm thử nhanh mà không cần đợi người thứ 2.

| Thông số | Chế độ Co-op (2 người) | Chế độ Solo / Luyện tập (1 người) |
| :--- | :--- | :--- |
| Vàng khởi điểm | `250G` / người (tổng `500G`) | `360G` |
| Máu Cổng Sở Thú | `20 HP` (dùng chung) | `20 HP` |
| Máu Quái & Boss | `100%` | `75%` (Khiên Song Hệ Boss 20 giảm `35%`) |
| Chia tiền diệt quái | **50% / 50%** công bằng (không tranh last-hit) | `100%` |
| Kỹ năng Ultimate | P1 giữ *Mưa Cà Rốt*, P2 giữ *Bão Tố Kỳ Lân* (`45s` hồi chiêu) | Điều khiển cả 2 Ultimate (`50s` hồi chiêu/chiêu) |
| Cộng Hưởng (Synergy) | Kích hoạt khi tháp **P1** đặt gần tháp **P2** (`<= 3.2 ô`) | Tự kích hoạt giữa 2 tháp khác nhóm của bản thân |
| Giới hạn Nông Trại Bò | `2` / người (tổng tối đa `4` trên sân) | `2` |

### 1.3 Luật Thắng / Thua
- **Thắng:** Tiêu diệt toàn bộ 20 Wave (bao gồm **Boss Cuối Mecha Titan-X** ở Wave 20) khi Máu Cổng `> 0`.
- **Thua:** Máu Cổng Sở Thú giảm về `0`:
  - Quái thường lọt cổng: `-1 HP`
  - Quái Elite / Siêu Tanker (*Sư Tử Đầu Đàn*, *Yeti*) lọt cổng: `-2 HP`
  - Boss (Wave 5, 10, 15, 20) lọt cổng: `-10 HP` (nếu Máu Cổng `<= 10` -> thua ngay)

### 1.4 Cơ Chế Co-op Gắn Kết Thực Sự (True Co-op Mechanics)
1. **Ví Vàng riêng + Chia thưởng 50/50 + Chuyển Vàng Nhanh (`+50G` / `+100G`, phím `G`):**
   - Mỗi người có ví Vàng riêng để tự do ra quyết định chiến thuật, nhưng toàn bộ Vàng từ diệt quái đều chia **50% / 50%**.
   - Có nút chuyển nhanh **`+50G`** và **`+100G`** sang đồng đội (phí `0%`), phát hoạt ảnh đồng xu bay, biểu tượng `emote_cash.png` và SFX `handleCoins.ogg` — cực hữu ích khi cần dồn tiền nâng cấp Cấp 3 trước Wave Boss.
2. **4 Combo Cộng Hưởng Đồng Đội (Co-op Synergy Links):**
   - Khi một tháp của **P1** đặt trong bán kính **`<= 3.2 ô`** (tâm đến tâm) quanh một tháp hợp lệ của **P2**, hệ thống tự động nối **tia sáng mảnh trên mặt đất** và kích hoạt hiệu ứng cộng hưởng:

| Tên Combo | Cặp Tháp Kích Hoạt | Hiệu Ứng Cộng Hưởng |
| :--- | :--- | :--- |
| **Băng Giòn Phá Giáp** | *Hươu Băng Giá* + (*Thỏ Bắn Tỉa* hoặc *Sóc Pháo Binh*) | Quái bị Làm Chậm/Đóng Băng của người này khi trúng đòn STVL của người kia chịu **`+25%` sát thương Chí Mạng (Shatter)** và nổ mảnh băng lan `1.5 ô`. |
| **Lẩu Sốt Dẫn Điện** | *Đầu Bếp Gấu Trúc* + *Kỳ Lân Sấm Sét* | Quái dính vũng Mật Ong/Sốt Cay của người này khi trúng Sét từ người kia sẽ khiến Sét **nhảy thêm `+2` mục tiêu** và tăng **`+20%` STPT**. |
| **Pháo Đài Bất Khuất** | *Đồn Gác Trâu & Dê* + (*Nông Trại Bò Sữa* hoặc *Đầu Bếp Gấu Trúc*) | Chiến binh cận chiến có Rally Point nằm gần trạm Nông Trại/Đầu Bếp của đồng đội nhận **`+25%` Máu tối đa & `+15` Giáp**. |
| **Khúc Khải Hoàn** | *Nhạc Trưởng Voi Kèn* + *Tháp tấn công của đồng đội* | Hào quang tốc đánh tăng mạnh cho tháp đồng đội (từ `+15%/+20%` lên **`+25%/+35%`**, Cấp 3A lên **`+45%`**) và mỗi đòn thứ 5 gây thêm **`15%` Sát thương Chuẩn**. |

3. **Ping 3D Nhanh (`Alt + Click` hoặc nút HUD):**
   - Đặt cột sáng 3D tồn tại `4 giây` kèm âm báo và 4 Emote từ `kenney_emotes-pack`:
     - `emote_alert.png` — *"Dồn hỏa lực!"*
     - `emote_cash.png` — *"Hỗ trợ Vàng!"*
     - `emote_heart.png` — *"Cần Cận chiến / Hồi máu!"*
     - `emote_star.png` — *"Sẵn sàng Ultimate Đôi!"*
4. **Kỹ Năng Ultimate & Đồng Bộ Đôi (Co-op Sync Ultimate):**
   - **P1 — Mưa Cà Rốt Thiên Thạch** (Hồi chiêu `45s`, bán kính `3.8 ô`): Gây `320 STVL`, **phá ngay `40%` thanh Khiên Phép của Boss**, làm choáng quái thường `1.5s`.
   - **P2 — Bão Tố Kỳ Lân** (Hồi chiêu `45s`, bán kính `3.8 ô`): Gây `320 STPT`, đóng băng quái thường `2.5s`, **phá ngay `40%` thanh Khiên Giáp của Boss**.
   - **Sync Window (`4.0 giây`):** Khi 1 người tung Ultimate, một vòng tròn đếm ngược `4.0s` hiện lên quanh tâm chiêu. Nếu đồng đội bấm **`SPACE`** kích hoạt Ultimate của mình trong bán kính `<= 4.5 ô` từ tâm đó, **SIÊU KỸ NĂNG "ĐẠI HỘI SỞ THÚ"** sẽ bùng nổ:
     - Cộng thêm **`+50%` tổng sát thương hỗn hợp** (cả STVL lẫn STPT).
     - **Giải phóng tức thì** mọi tháp đang bị Boss bắn lưới hoặc đóng băng.
     - **Hồi `100% HP`** cho toàn bộ Thú Cận Chiến đang còn sống trên sân.

### 1.5 Vòng Lặp Wave (Game Flow)
```mermaid
flowchart LR
    A[Phòng chờ /r/:roomId] --> B[Chuẩn bị 12s]
    B -->|Cả 2 sẵn sàng: Gọi sớm +15G..40G| C[Đợt Tấn Công Wave N]
    C --> D{Boss Wave? 5/10/15/20}
    D -->|Có| E[Hiện Boss Bar + Phối hợp phá Khiên]
    D -->|Không| F[Diệt hết bầy quái]
    E --> G{Máu Cổng > 0?}
    F --> G
    G -->|Còn Wave tiếp| H[Thưởng Wave + Nông Trại +12s nghỉ]
    H --> B
    G -->|Hết Wave 20| I[CHIẾN THẮNG]
    G -->|Máu Cổng = 0| J[THẤT BẠI]
```
- **Nghỉ giữa Wave:** `12s`. Nếu cả 2 người cùng bấm **Gọi Wave Sớm** -> Wave bắt đầu ngay và mỗi người nhận thưởng `+15G` (Wave 1–5), `+25G` (Wave 6–12), `+40G` (Wave 13–20).

---

## 2. Thiết Kế Bản Đồ 3D & Đường Đi Quái

### 2.1 Bố Cục "Thung Lũng Hai Nhánh" (`22 × 16` ô)
- Kích thước lưới logic: **`22 × 16` ô**, mỗi ô có kích thước **`2.0 × 2.0`** đơn vị thế giới 3D -> tổng mặt bằng **`44 × 32` units**, tâm bản đồ đặt tại `(0, 0, 0)`.
- **2 nhánh đường đối xứng hợp nhất hình chữ Y mở rộng:**
  - **Nhánh Bắc (Lane A — Đường Rừng Tre):** Xuất phát `(x: 1, z: 3)` -> uốn qua cầu gỗ bắc ngang con suối nhỏ tại `(x: 6, z: 5)` -> hợp lưu tại Quảng Trường Trung Tâm `(x: 12, z: 8)`. Tổng chiều dài từ Spawn đến Cổng: **`26 ô`**.
  - **Nhánh Nam (Lane B — Đường Suối Đá):** Xuất phát `(x: 1, z: 13)` -> uốn lượn qua bãi đá & thảm hoa tại `(x: 6, z: 11)` -> hợp lưu tại `(x: 12, z: 8)`. Tổng chiều dài từ Spawn đến Cổng: **`26 ô`**.
  - **Đoạn Hợp Lưu (Chokepoint Trung Tâm / Boss Arena):** Từ `(x: 12, z: 8)` uốn chữ S qua `(15, 5) -> (18, 8)` rồi tiến thẳng vào **Cổng Công Viên Sở Thú** tại `(x: 20, z: 8)`.

```text
    0  1  2  3  4  5  6  7  8  9 10 11 12 13 14 15 16 17 18 19 20 21
 0  T  T  .  .  .  .  ~  ~  .  .  .  .  .  .  .  .  .  .  T  T  T  T
 1  T  .  [A1][A2] .  ~  ~  [A5] .  .  .  .  .  .  .  .  .  .  .  T
 2  .  .  #  #  #  #  ~  ~  .  .  .  .  .  .  .  [C5] .  .  .  .  T
 3  SA #  #  .  .  #  B  #  #  #  .  .  .  .  #  #  #  .  .  .  .  T
 4  .  . [A3] .  .  #  ~  ~  .  #  [A7] .  .  #  [C6] #  .  .  .  .
 5  .  .  .  .  .  #  ~  ~  .  #  #  .  .  #  #  .  #  .  [C7] .  .
 6  .  .  .  [A4]  .  ~  ~  . [A8] #  #  .  #  .  .  #  #  .  .  .
 7  T  .  .  .  .  .  ~  ~  .  .  .  #  #  #  .  .  .  #  #  .  .  T
 8  T  .  .  .  .  .  ~  ~  . [C1] [C2] # [R] . [C3] [C4] #  #  #  G
 9  T  .  .  .  .  .  ~  ~  .  .  .  #  #  .  .  .  .  [C8] .  .  T
10  .  .  .  [B4]  .  ~  ~  . [B8] #  #  .  .  .  .  .  .  .  .  .
11  .  .  .  .  .  #  ~  ~  .  #  #  .  .  .  .  .  .  .  .  .  .
12  .  . [B3] .  .  #  ~  ~  .  #  [B7] .  .  .  .  .  .  .  .  .
13  SB #  #  .  .  #  B  #  #  #  .  .  .  .  .  .  .  .  .  .  .  T
14  T  .  #  #  #  #  ~  ~  .  .  .  .  .  .  .  .  .  .  .  .  T
15  T  T  [B1][B2] .  ~  ~  [B5] [B6] .  .  .  .  .  .  .  .  T  T  T
```
**Chú giải bản đồ:**
- `SA` / `SB`: Cổng Rừng Bắc `(1,3)` & Cổng Rừng Nam `(1,13)` (nơi spawn quái & Boss).
- `G`: **Cổng Công Viên Sở Thú** `(20,8)`.
- `#`: Đường đất quái đi (`ground_pathStraight.glb`, `ground_pathBend.glb`, `ground_pathSplit.glb`).
- `~`: Con suối nhỏ chạy dọc cột `6–7` (`ground_riverStraight.glb`), `B`: Cầu gỗ bắc qua suối (`bridge_wood.glb`).
- `[A1..A8]`: 8 ô đặt tháp Khu Bắc (gợi ý viền Xanh — P1).
- `[B1..B8]`: 8 ô đặt tháp Khu Nam (gợi ý viền Cam — P2).
- `[C1..C8]`: 8 ô đặt tháp Quảng Trường Hợp Lưu (viền Trắng/Vàng — xếp thành 4 cặp kề nhau cách `2.0–2.8 ô` để tối ưu **Co-op Synergy**).
- `[R]`: Vị trí gợi ý đặt cờ **Rally Point** chặn Boss ngay khúc cua hợp lưu.
- `T`: Cây cối / bụi rậm trang trí viền bản đồ.

*(Lưu ý khi hiện thực trong `shared/map.ts`: dùng mảng `WAYPOINTS_LANE_A` và `WAYPOINTS_LANE_B` nội suy tuyến tính/Catmull-Rom mượt mà, đảm bảo chiều dài cả 2 nhánh bằng đúng `26 ô` và danh sách cố định 24 `BUILD_SLOTS` có tọa độ `(gx, gz)` rõ ràng.)*

### 2.2 Quy Quyền Đặt Tháp & Điểm Tập Kết Cận Chiến (Rally Point)
- **Quyền xây dựng linh hoạt:** Cả 2 người chơi đều có thể xây ở bất kỳ ô trống nào trong 24 ô (để kịp cứu cánh khi nhánh của đồng đội bị tràn). Màu cờ/đế tháp phân biệt chủ sở hữu (**P1 Xanh Dương**, **P2 Cam Vàng**).
- **Quyền nâng cấp/bán:** Chỉ chủ sở hữu mới nâng cấp, chọn nhánh Cấp 3 hoặc bán tháp của mình; đồng đội vẫn click vào xem đầy đủ chỉ số và trạng thái Synergy.
- **Rally Point Cận Chiến:**
  - Mỗi ô đặt tháp có bán kính điều động Rally **`4.5 ô`** phủ lên đoạn đường đi gần nhất.
  - Khi xây Đồn Gác, cờ Rally tự động cắm vào điểm đường gần nhất.
  - Người chơi click vào Đồn Gác -> bấm **Đặt cờ Rally (`R`)** -> click vào bất kỳ điểm nào trên dải đường phát sáng xanh để điều động 2–3 chiến binh chạy đến chặn quái hoặc né chiêu húc của Boss.

### 2.3 Camera 3D & 3 Góc Nhìn Preset
- Camera phối cảnh `PerspectiveCamera` với `FOV = 42°`, góc nghiêng mặc định `48°`.
- **Điều khiển mượt:** `WASD` / kéo chuột phải để Pan (giới hạn trong khung bản đồ), cuộn chuột để Zoom (`y: 14` đến `32`), phím `Q / E` xoay nhẹ `±35°`.
- **3 Góc nhìn nhanh (phím `1`, `2`, `3`):**
  - `1` — **Toàn Cảnh (Overview):** Nhìn trọn 2 nhánh đường, 24 ô đặt tháp và Cổng Sở Thú.
  - `2` — **Cận Cảnh Hợp Lưu (Boss Arena):** Tập trung vào khu vực `[C1..C8]` & khúc cua chữ S cuối.
  - `3` — **Góc Thấp Điện Ảnh (Low-Angle):** Nghiêng `30°` để chiêm ngưỡng Boss 3D khổng lồ và thú cận chiến giao tranh.

---

## 3. Danh Mục Chi Tiết 8 Loại Tháp & Thú Ăn Cỏ Phòng Thủ

### 3.1 Công Thức Sát Thương & Kinh Tế Chuẩn
- **Sát thương Vật lý (STVL) sau Giáp:**
  $$D_{\text{phys}} = D_{\text{raw}} \times \frac{100}{100 + \max\!\left(0,\ \text{Armor} \times (1 - \text{ArmorShred})\right)}$$
  *Ví dụ:* Quái *Gấu Trắng* có `Armor = 160` -> nhận `100 / 260 = 38.5%` STVL (giảm `61.5%`). Nếu bị *Sóc Pháo 3B* phá giáp `25%` (`Armor` còn `120`) -> nhận `100 / 220 = 45.5%` STVL.
- **Sát thương Phép thuật (STPT) sau Kháng Phép:**
  $$D_{\text{magic}} = D_{\text{raw}} \times \frac{100}{100 + \max\!\left(0,\ \text{MR} \times (1 - \text{MRShred})\right)}$$
  *Ví dụ:* Quái *Đại Bàng Hộ Phù* có `MR = 160` -> nhận `38.5%` STPT.
- **Sát thương Chuẩn (True Damage):** Bỏ qua toàn bộ Giáp & Kháng Phép.
- **Tốc độ đánh thực tế:** `EffectiveAPS = Math.min(4.0, BaseAPS * (1 + HasteBonus))`.
- **Hoàn tiền khi bán tháp:** Hoàn **`75%`** tổng vàng đã đầu tư (xây + nâng cấp).

### 3.2 Nhóm STVL (Đứng Trên Tháp — Chuyên Trị Quái Kháng Phép & Khiên Phép)

#### 1. Tháp Thỏ Bắn Tỉa *(STVL — Đơn mục tiêu / Chí mạng tầm xa)*
- **Thú ăn cỏ:** `kenney_raw/kenney_cube-pets_3.0/Models/GLB format/animal-bunny.glb`
- **Đế tháp:** `kenney_raw/kenney_tower-defense-kit/Models/GLB format/tower-round-bottom-a.glb` + `tower-round-top-a.glb`
- **Vũ khí cầm tay:** C1–C2 `kenney_raw/kenney_mini-forest_1.0/Models/GLB format/weapon-bow.glb` | 3A `kenney_raw/kenney_tower-defense-kit/Models/GLB format/weapon-ballista.glb` | 3B `kenney_raw/kenney_blaster-kit_2.1/Models/GLB format/blaster-d.glb` + `scope-large-a.glb`
- **Đạn bay:** C1–C2 & 3A `kenney_raw/kenney_mini-forest_1.0/Models/GLB format/weapon-arrow.glb` (thỉnh thoảng xen `kenney_raw/kenney_food-kit/Models/GLB format/carrot.glb`) | 3B `kenney_raw/kenney_blaster-kit_2.1/Models/GLB format/bullet-foam-tip.glb`

| Cấp độ | Giá nâng | Tổng giá | STVL | Tốc đánh (APS) | Tầm (ô) | Hiệu ứng đặc biệt |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **Cấp 1** | `70G` | `70G` | `22` | `1.10` | `5.0` | Bắn mũi tên cà rốt chính xác vào mục tiêu đi đầu. |
| **Cấp 2** | `+90G` | `160G` | `38` | `1.25` | `5.6` | Tăng mạnh tầm ngắm & sát thương đơn mục tiêu. |
| **Cấp 3A — Nỏ Thần Xuyên Giáp** | `+170G` | `330G` | `82` | `1.10` | `7.0` | Mỗi phát thứ 3 bắn tên xuyên phá **giảm `35%` Giáp** (`4s`) & **chí mạng `×2.2`** vào Boss / quái Kháng Phép cao. |
| **Cấp 3B — Thỏ Bắn Liên Thanh** | `+170G` | `330G` | `34` | `2.50` | `5.8` | Bắn liên tục vào 1 mục tiêu tích **`+5%` tốc đánh/phát** (tối đa `+40%`). Đổi mục tiêu reset. |

#### 2. Tháp Sóc Pháo Binh *(STVL AoE — Pháo lan / Phá giáp diện rộng)*
- **Thú ăn cỏ:** `kenney_raw/kenney_cube-pets_3.0/Models/GLB format/animal-squirrel.glb`
- **Đế tháp:** `kenney_raw/kenney_tower-defense-kit/Models/GLB format/tower-square-bottom-a.glb` + `tower-square-top-a.glb`
- **Vũ khí:** C1–C2 `kenney_raw/kenney_tower-defense-kit/Models/GLB format/weapon-cannon.glb` | 3A `weapon-catapult.glb` | 3B `weapon-turret.glb`
- **Đạn bay:** C1–C2 & 3B `kenney_raw/kenney_tower-defense-kit/Models/GLB format/weapon-ammo-cannonball.glb` | 3A `kenney_raw/kenney_food-kit/Models/GLB format/pumpkin.glb` + bom con `kenney_raw/kenney_blaster-kit_2.1/Models/GLB format/grenade-a.glb`

| Cấp độ | Giá nâng | Tổng giá | STVL AoE | Bán kính nổ | APS | Tầm (ô) | Hiệu ứng đặc biệt |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Cấp 1** | `100G` | `100G` | `34` | `1.8 ô` | `0.55` | `4.4` | Nổ lan vật lý dọn bầy quái đông. |
| **Cấp 2** | `+120G` | `220G` | `58` | `2.1 ô` | `0.60` | `4.8` | Mở rộng vùng nổ và sát thương. |
| **Cấp 3A — Đại Pháo Bí Ngô Nổ Chùm** | `+200G` | `420G` | `98` | `2.5 ô` | `0.65` | `5.2` | Khi nổ tách thành **3 quả bom con** gây `40 STVL` mỗi quả + làm choáng quái thường `0.6s`. |
| **Cấp 3B — Pháo Phá Giáp Hạng Nặng** | `+200G` | `420G` | `115` | `2.0 ô` | `0.70` | `5.0` | **Giảm `25%` Giáp Vật Lý** mọi quái trúng nổ (`5s`) + gây **`+35%` sát thương lên Khiên Phép Boss**. |

### 3.3 Nhóm STPT (Đứng Trên Tháp — Chuyên Trị Quái Giáp Dày & Khiên Giáp)

#### 3. Tháp Kỳ Lân Sấm Sét *(STPT — Sét lan xuyên giáp / Đốt % HP)*
- **Thú ăn cỏ:** `kenney_raw/kenney_cube-pets_3.0/Models/GLB format/animal-unicorn.glb`
- **Đế tháp:** `kenney_raw/kenney_tower-defense-kit/Models/GLB format/tower-round-bottom-b.glb` + `tower-round-middle-b.glb` + `tower-round-crystals.glb`
- **Đạo cụ:** `kenney_raw/kenney_tower-defense-kit/Models/GLB format/detail-crystal-large.glb` (quay lơ lửng phía trên)
- **VFX:** `spark_05.png`, `magic_04.png`, `star_07.png` (`kenney_particle-pack/PNG (Transparent)/`)

| Cấp độ | Giá nâng | Tổng giá | STPT | Số mục tiêu | APS | Tầm (ô) | Hiệu ứng đặc biệt |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Cấp 1** | `95G` | `95G` | `28` | Sét nhảy `3` | `0.85` | `4.6` | Giảm `15%` sát thương mỗi lần nhảy sét. |
| **Cấp 2** | `+115G` | `210G` | `48` | Sét nhảy `4` | `0.95` | `5.0` | Xuyên giáp hiệu quả trước *Gấu Trắng*. |
| **Cấp 3A — Thiên Lôi Giật Chuỗi** | `+190G` | `400G` | `76` | Sét nhảy `6` | `1.10` | `5.5` | Chỉ giảm `10%`/lần nhảy. Gây **Tê Liệt** giảm `25%` tốc đánh quái vào thú cận chiến (`3s`). |
| **Cấp 3B — Hỏa Cầu Lục Bảo Diệt Boss** | `+190G` | `400G` | `105` | Nổ `1.2 ô` | `0.95` | `5.6` | Đốt thêm **`2.5% HP tối đa/giây`** (`3s`, trần `65 STPT/s` lên Boss) & **`+30%` sát thương lên Khiên Giáp Boss**. |

#### 4. Tháp Hươu Băng Giá *(STPT — Khống chế làm chậm & Đóng băng)*
- **Thú ăn cỏ:** `kenney_raw/kenney_cube-pets_3.0/Models/GLB format/animal-deer.glb`
- **Đế tháp:** `kenney_raw/kenney_tower-defense-kit/Models/GLB format/tower-round-bottom-c.glb` + `snow-detail-crystal.glb`
- **Đạo cụ & Đạn:** `kenney_raw/kenney_holiday-kit/Models/GLB format/snowflake-a.glb` (quay trên sừng), đạn bay `snowflake-b.glb`

| Cấp độ | Giá nâng | Tổng giá | STPT | Bán kính | Làm chậm | APS | Tầm (ô) | Hiệu ứng đặc biệt |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Cấp 1** | `85G` | `85G` | `16` | `1.6 ô` | `30% (2.5s)` | `0.90` | `4.4` | Phóng bông tuyết làm chậm cả cụm quái. |
| **Cấp 2** | `+105G` | `190G` | `28` | `1.9 ô` | `40% (3.0s)` | `1.00` | `4.8` | Phủ sương giá rộng hơn để giữ chân *Cáo Chớp*. |
| **Cấp 3A — Bão Tuyết Đóng Cứng** | `+180G` | `370G` | `46` | `2.2 ô` | `45% (3.0s)` | `1.00` | `4.8` | Tích 1 điểm Băng/phát; đủ **4 điểm** **Đóng Băng hoàn toàn quái thường `2.0s`** (Boss chậm `35%` + nhận `+20%` sát thương `3s`). |
| **Cấp 3B — Hàn Khí Thấm Giáp** | `+180G` | `370G` | `40` | `2.6 ô` | `55% (3.5s)` | `1.00` | `4.8` | **Giảm `30%` Kháng Phép** mọi quái trong vùng lạnh (cực hợp khi đánh cùng *Kỳ Lân*). |

### 3.4 Nhóm Cận Chiến Xuống Đường (Melee Blocker — Rally Point)

#### 5. Đồn Gác Trâu & Dê Hiệp Sĩ *(Chặn đứng quái trên đường đi)*
- **Thú chiến binh:** `kenney_raw/kenney_cube-pets_3.0/Models/GLB format/animal-buffalo.glb` (C1–C2 & 3A) | `animal-goat.glb` (Nhánh 3B)
- **Vũ khí cầm tay 3D:** C1–C2 `kenney_raw/kenney_mini-characters/Models/GLB format/weapon-sword.glb` + `shield-round.glb` | 3A `weapon-sword.glb` + `shield-rectangle.glb` | 3B `weapon-spear.glb`
- **Trạm gác lề đường:** `kenney_raw/kenney_mini-forest_1.0/Models/GLB format/tent.glb` + `flag.glb` + `kenney_raw/kenney_mini-dungeon/Models/GLB format/banner.glb`
- **Cơ chế chung:** Triệu hồi chiến binh bước xuống đường tại cờ **Rally Point** (phạm vi `4.5 ô`), có thanh máu riêng, tự hồi **`5% HP/s`** sau `3s` ngoài giao tranh, tự hồi sinh khi ngã xuống.

| Cấp độ | Giá nâng | Tổng giá | Số lượng | HP / con | Giáp | STVL | APS | Chặn/con | Hồi sinh | Hiệu ứng đặc biệt |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Cấp 1** | `80G` | `80G` | `2` Trâu | `180` | `25` | `14` | `1.00` | `1` | `8.0s` | Giữ chân *Cáo Chớp* & *Linh Cẩu*. |
| **Cấp 2** | `+100G` | `180G` | `2` Trâu | `310` | `45` | `24` | `1.10` | `1` | `7.0s` | Tăng sức chống chịu trước *Hổ Răng Kiếm*. |
| **Cấp 3A — Thiết Giáp Trâu Khiên Thành** | `+175G` | `355G` | `2` Trâu | `560` | `90` | `36` | `1.10` | **`2`** | `6.5s` | Phản **`20%`** sát thương cận chiến; **miễn nhiễm hất văng/choáng Boss `1 lần / 12s`** (chặn đứng *Train Ram*). |
| **Cấp 3B — Biệt Đội Dê Thương Thủ** | `+175G` | `355G` | **`3`** Dê | `320` | `40` | `38` | `1.45` | `1` | `5.5s` | Đòn đâm gây thêm **`5% HP hiện tại` Sát thương Chuẩn** (trần `45`/đòn) — rất mạnh khi đánh Tanker & Boss. |

### 3.5 Nhóm Sáng Tạo & Hỗ Trợ Co-op (Độc Đáo Tận Dụng Asset Kenney)

#### 6. Tháp Đầu Bếp Gấu Trúc *(Sáng tạo 1 — Ném Đồ Ăn AoE Dính Chân & Hỗ Trợ)*
- **Thú ăn cỏ:** `kenney_raw/kenney_cube-pets_3.0/Models/GLB format/animal-panda.glb`
- **Đế & Quầy bếp:** `kenney_raw/kenney_mini-forest_1.0/Models/GLB format/building-platform.glb` + `kenney_raw/kenney_holiday-kit/Models/GLB format/floor-wood.glb` + `kenney_raw/kenney_food-kit/Models/GLB format/pot-stew.glb` + `frying-pan.glb`
- **Đạn đồ ăn bay:** C1–C2 `honey.glb` / `peanut-butter.glb` | 3A `pot-stew.glb` | 3B `cake-birthday.glb` & `pie.glb` (`kenney_food-kit/Models/GLB format/`)

| Cấp độ | Giá nâng | Tổng giá | STPT | Vũng dính | Tồn tại | APS | Tầm (ô) | Hiệu ứng đặc biệt |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Cấp 1** | `90G` | `90G` | `14` | `1.8 ô` | `4.0s` | `0.55` | `4.4` | Làm chậm `30%`, giảm `20%` sát thương quái đấm cận chiến. |
| **Cấp 2** | `+110G` | `200G` | `24` | `2.1 ô` | `4.5s` | `0.60` | `4.8` | Làm chậm `38%`, giảm `30%` sát thương quái. |
| **Cấp 3A — Nồi Lẩu Ớt Siêu Cay** | `+185G` | `385G` | `36` | `2.5 ô` | `5.0s` | `0.60` | `4.8` | Đốt `28 STPT/s` trong vũng, chậm `35%`, áp **Cay Xé Lưỡi** khiến quái **nhận thêm `+20%` mọi sát thương**! |
| **Cấp 3B — Đại Tiệc Bánh Kem Hồi Phục** | `+185G` | `385G` | `30` | `2.5 ô` | `5.0s` | `0.60` | `4.8` | Chậm `42%`, làm mù giảm `40%` lực đấm quái + **hồi `8% HP tối đa`** mỗi lần ném bánh cho Thú Cận Chiến trong vùng! |

#### 7. Nông Trại Bò Sữa *(Sáng tạo 2 — Kinh Tế Sinh Vàng & Thảo Dược Hồi Máu)*
- **Thú ăn cỏ:** `kenney_raw/kenney_cube-pets_3.0/Models/GLB format/animal-cow.glb`
- **Đạo cụ nông trại:** `crops_dirtDoubleRow.glb` + `crop_carrot.glb` (C1) -> `crops_cornStageD.glb` (C2) -> `crop_pumpkin.glb` (C3) (`kenney_nature-kit/Models/GLTF format/`) + đồng xu quay `kenney_raw/kenney_platformer-kit/Models/GLB format/coin-gold.glb`
- **Giới hạn:** Tối đa **`2` Nông Trại / người chơi** để giữ cân bằng kinh tế.

| Cấp độ | Giá nâng | Tổng giá | Thu nhập trong Wave | Thưởng cuối Wave | Hồi máu Cận Chiến | Hiệu ứng đặc biệt |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **Cấp 1** | `110G` | `110G` | `18G / 10s` | `+35G` | `5 HP/s` (`4.0 ô`) | Hoàn vốn sau ~2.5 Wave. |
| **Cấp 2** | `+140G` | `250G` | `32G / 9s` | `+65G` | `10 HP/s` (`4.5 ô`) | Vừa sinh vàng vừa nuôi sống Đồn Gác. |
| **Cấp 3A — Hợp Tác Xã Chia Vàng** | `+210G` | `460G` | `55G / 8s` | `+110G` | `10 HP/s` (`4.5 ô`) | Tự động tặng thêm **`+25%` cổ tức Vàng miễn phí cho đồng đội** (kèm `emote_cash.png`). |
| **Cấp 3B — Vườn Thảo Dược Hồi Sinh** | `+210G` | `460G` | `35G / 9s` | `+70G` | **`20 HP/s`** (`5.2 ô`) | **Giảm `30%` thời gian hồi sinh** của mọi Đồn Gác trong bán kính `5.2 ô`! |

#### 8. Tháp Nhạc Trưởng Voi Kèn *(Sáng tạo 3 — Buff Cộng Hưởng Co-op & Sóng Âm Đẩy Lùi)*
- **Thú ăn cỏ:** `kenney_raw/kenney_cube-pets_3.0/Models/GLB format/animal-elephant.glb`
- **Đế & Đạo cụ:** `kenney_raw/kenney_nature-kit/Models/GLTF format/stump_squareDetailedWide.glb` + loa trống `kenney_raw/kenney_mini-dungeon/Models/GLB format/barrel.glb` + ngôi sao `kenney_raw/kenney_platformer-kit/Models/GLB format/star.glb`
- **VFX:** `circle_02.png` (`kenney_particle-pack`) + `emote_music.png` (`kenney_emotes-pack`)

| Cấp độ | Giá nâng | Tổng giá | Bán kính | Buff Tốc đánh (Mình / Đồng đội) | Buff Tầm | Sóng Âm Đẩy Lùi |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **Cấp 1** | `100G` | `100G` | `3.5 ô` | `+15%` / **`+25%`** | `+8%` | Mỗi `5.5s`: `12 STPT`, đẩy lùi `1.0 ô`. |
| **Cấp 2** | `+120G` | `220G` | `4.0 ô` | `+20%` / **`+35%`** | `+12%` | Mỗi `5.0s`: `22 STPT`, đẩy lùi `1.2 ô`. |
| **Cấp 3A — Giao Hưởng Siêu Tốc** | `+195G` | `415G` | `4.8 ô` | **`+28%` / `+45%`** | `+15%` | Mỗi quái chết trong vùng **giảm `0.5s` hồi chiêu Ultimate** cho cả 2 người. |
| **Cấp 3B — Sóng Âm Chấn Động** | `+195G` | `415G` | `4.2 ô` | `+20%` / `+35%` | `+12%` | Mỗi `3.5s`: `55 STPT`, **đẩy lùi `2.0 ô`**, **xóa buff tốc của Sư Tử Đầu Đàn** & làm chậm chu kỳ chiêu Boss thêm `+2s`! |

---

## 4. Danh Mục Quái Thú Ăn Thịt & 4 Boss Xe/Người Khổng Lồ

### 4.1 Bảng 8 Chủng Loại Quái Thú Ăn Thịt
Toàn bộ model lấy từ `kenney_raw/kenney_cube-pets_3.0/Models/GLB format/`.
*(Chỉ số trong bảng là chỉ số gốc ở Wave ra mắt; mỗi Wave sau tăng thêm `+7%` HP theo công thức `HP_wave = BaseHP * (1 + 0.07 * (wave - introWave))`.)*

| Tên Quái | File `.glb` | HP gốc | Giáp | Kháng Phép | Tốc độ (ô/s) | Đánh cận chiến | Vàng | Vai Trò & Khắc Chế |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Linh Cẩu Đói** | `animal-hyena.glb` | `90` | `10` | `10` | `1.80` | `10` | `10G` | Quái thường đi bầy. Trị bằng Pháo AoE / Sét lan. |
| **Cáo Chớp** | `animal-fox.glb` | `65` | `0` | `15` | **`3.10`** | `8` | `12G` | Chạy siêu nhanh lọt cổng. Cần Đồn Gác chặn / Hươu Băng / Đầu Bếp dính chân. |
| **Gấu Trắng Giáp Băng** | `animal-polar.glb` | `260` | **`160`** | `10` | `1.25` | `22` | `20G` | Giảm `61.5%` STVL! Bắt buộc dùng **STPT** (*Kỳ Lân*, *Hươu*, *Sóc Phá Giáp*). |
| **Đại Bàng Hộ Phù** | `animal-eagle.glb` | `180` | `15` | **`160`** | `2.35` | `16` | `18G` | Giảm `61.5%` STPT! Bắt buộc dùng **STVL** (*Thỏ*, *Sóc*, *Dê Thương Thủ*). |
| **Heo Rừng Húc Đá** | `animal-hog.glb` | `420` | `50` | `30` | `1.30` | **`48`** | `28G` | Tanker đấm đau, mỗi 4 đòn choáng cận chiến `0.5s`. Trị bằng *Đầu Bếp 3B* + *Trâu 3A*. |
| **Hổ Răng Kiếm** | `animal-tiger.glb` | `240` | `35` | `80` | `2.20` | `32` (`1.6/s`) | `24G` | Sát thủ cận chiến chém nhanh. Trị bằng *Thỏ Bắn Tỉa* + Làm chậm + *Voi Kèn*. |
| **Sư Tử Đầu Đàn** | `animal-lion.glb` | `340` | `40` | `60` | `1.50` | `24` | `32G` | **Hỗ trợ:** Mỗi `5s` gầm tăng `+30%` tốc & hồi `12% HP` trong `3.0 ô`. Hạ sớm hoặc dùng *Voi 3B*. |
| **Quái Thú Yeti** | `animal-yeti.glb` | `780` | `90` | `90` | `1.05` | `55` | `45G` | Siêu Tanker (mất **`2 HP`** cổng nếu lọt). Cần **Co-op Synergy** phá giáp + đốt `% HP`. |

### 4.2 Hệ Thống 4 Boss 3D Khổng Lồ (Scale `2.6x – 3.5x`)
- **Hiển thị nổi bật:** Thanh máu Boss lớn cố định mép trên màn hình, gồm **Tên Boss**, **vạch chia Phase (`66%` / `33%`)**, **thanh Khiên Giáp (Vàng)** và **thanh Khiên Phép (Tím)** riêng biệt.
- **VFX riêng:** Vòng hào quang chân `magic_04.png`, bụi bước chân nặng `dirt_02.png` (`kenney_particle-pack`).

#### Boss 1 (Wave 5): LÂM TẶC BÚA TẠ — Đốc Công Phá Rừng
- **Model 3D:** `kenney_raw/kenney_mini-characters/Models/GLB format/character-worker.glb` (**scale `2.8x`**) + cầm lưỡi cưa `kenney_raw/kenney_platformer-kit/Models/GLB format/saw.glb`.
- **Chỉ số (Co-op):** HP `2,800` | Giáp `60` | Kháng Phép `20` | Tốc độ `0.85 ô/s` | Đánh `75` | Thưởng: `180G` / người.
- **Bộ kỹ năng phối hợp:**
  1. **Khiên Giáp Thép (tại `60% HP`):** Bật Khiên `900 HP` (`-80%` STVL, nhận **`150%` STPT**) trong `12s`. Phá vỡ kịp thời làm Boss **choáng `2.5s` và mất ngay `10% HP`**.
  2. **Quét Cưa Húc Văng (mỗi `10s`):** Hất văng & choáng thú cận chiến `2.0s` — khuyến khích 2 người phối hợp luân phiên 2 Đồn Gác hoặc kéo Rally.

#### Boss 2 (Wave 10): THỢ SĂN BÓNG ĐÊM — Trùm Săn Trộm
- **Model 3D:** `kenney_raw/kenney_mini-characters/Models/GLB format/character-raider.glb` (**scale `3.0x`**) + súng `kenney_raw/kenney_blaster-kit_2.1/Models/GLB format/blaster-m.glb` + `scope-large-a.glb`.
- **Chỉ số (Co-op):** HP `6,500` | Giáp `30` | Kháng Phép `80` | Tốc độ `0.95 ô/s` | Đánh `95` | Thưởng: `260G` / người.
- **Bộ kỹ năng phối hợp:**
  1. **Màn Phép Ngụy Trang — Khiên Phép (tại `70%` & `35% HP`):** Bật Khiên `1,600 HP` (`-80%` STPT, nhận **`150%` STVL**) — buộc dồn *Thỏ Bắn Tỉa*, *Sóc Pháo* hoặc *Ultimate P1*.
  2. **Bắn Lưới Bắt Thú (mỗi `12s`):** Vô hiệu hóa `1` tháp có DPS cao nhất gần Boss trong `5s` (hiện `twirl_01.png` + `emote_exclamation.png`). Có thể giải sớm bằng **Sync Ultimate**.
  3. **Còi Triệu Hồi Đàn Săn (tại `50% HP`):** Triệu hồi `4 Linh Cẩu + 3 Cáo Chớp` ngay tại vị trí Boss.

#### Boss 3 (Wave 15): CỖ MÁY CHẶT RỪNG MK-III — Đầu Máy Cơ Giới
- **Model 3D:** `kenney_raw/kenney_holiday-kit/Models/GLB format/train-locomotive.glb` (**scale `2.6x`**) + mũi cưa `kenney_raw/kenney_platformer-kit/Models/GLB format/saw.glb` + khói ống xả `smoke_04.png` & `fire_01.png`.
- **Chỉ số (Co-op):** HP `13,500` | Giáp `90` | Kháng Phép `70` | Tốc độ `0.80 ô/s` | Đánh `130` | Thưởng: `380G` / người.
- **Bộ kỹ năng 2 Phase đảo hệ:**
  1. **Phase 1 (`75% HP`) — Giáp Lò Hơi (Khiên Giáp `2,800 HP`):** Kháng STVL -> đồng đội dồn STPT + *Bão Tố Kỳ Lân*.
  2. **Phase 2 (`35% HP`) — Quá Nhiệt Từ Trường (Khiên Phép `2,800 HP`):** Kháng STPT -> đồng đội dồn STVL + *Mưa Cà Rốt*.
  3. **Húc Xung Kích — Train Ram (mỗi `14s`):** Tăng tốc `2.0x` trong `2s`, húc văng mọi thú cận chiến (chỉ *Trâu Khiên Thành 3A* chặn đứng được!) và xả khói mù giảm `30%` tầm đánh các tháp trong bán kính `3.0 ô` (`4s`).

#### Boss 4 (Wave 20 — BOSS CUỐI): MECHA SĂN THÚ TITAN-X
- **Model 3D:** `kenney_raw/kenney_mini-characters/Models/GLB format/character-robot.glb` (**scale `3.5x`**) + đại bác vai `kenney_raw/kenney_tower-defense-kit/Models/GLB format/weapon-cannon.glb` & `kenney_raw/kenney_blaster-kit_2.1/Models/GLB format/blaster-r.glb` + Drone Hộ Tống bay xoay phía trên `kenney_raw/kenney_tower-defense-kit/Models/GLB format/enemy-ufo-d.glb` (**scale `1.4x`**).
- **Chỉ số (Co-op):** HP `26,000` | Giáp `100` | Kháng Phép `100` | Tốc độ `0.72 ô/s` | Đánh `170` | Thưởng: **CHIẾN THẮNG!**
- **Bộ kỹ năng 3 Phase đỉnh cao Co-op:**
  1. **Khiên Song Hệ (tại `70%` & `30% HP`):** Bật đồng thời **`2,600 Khiên Giáp` + `2,600 Khiên Phép`**. Boss giảm `70%` sát thương vào máu cho đến khi **cả 2 đồng đội cùng phá vỡ cả 2 thanh khiên** (thời cơ vàng kích hoạt **Sync Ultimate "Đại Hội Sở Thú"**).
  2. **Tia Đóng Băng Drone (mỗi `13s`):** Drone UFO bắn tia đóng băng `2` tháp (`1` của P1, `1` của P2) trong `6s` — giải được ngay bằng **Sync Ultimate**.
  3. **Triệu Hồi Biệt Đội Tinh Nhuệ (tại `50% HP`):** Thả xuống `2 Gấu Trắng + 2 Đại Bàng + 2 Hổ Răng Kiếm`.
  4. **Chấn Động Titan (mỗi `16s`):** Đập đất gây `110` sát thương lan & choáng `1.5s` lên thú cận chiến xung quanh.

---

## 5. Kịch Bản Chi Tiết 20 Wave & Kinh Tế Cân Bằng

- **Nhịp độ Wave:** `spawnInterval` dao động `0.6s – 1.4s` tùy loại quái; nghỉ `12s` giữa 2 Wave (Gọi sớm thưởng `+15G / +25G / +40G`).
- **Tổng Vàng tích lũy / người (Co-op)** tính chưa bao gồm thu nhập thêm từ *Nông Trại Bò Sữa* và thưởng *Gọi sớm*.

| Wave | Nhánh | Thành phần quái & Số lượng | Áp lực chiến thuật | Vàng quái + Thưởng/người | Tổng tích lũy/người |
| :---: | :---: | :--- | :--- | :---: | :---: |
| **1** | A | `8 Linh Cẩu` | Làm quen đặt tháp cơ bản & chia 50/50 | `40 + 40 = 80G` | `330G` |
| **2** | B | `10 Linh Cẩu` | Phòng thủ nhánh thứ 2 | `50 + 45 = 95G` | `425G` |
| **3** | A + B | `8 Linh Cẩu` + `6 Cáo Chớp` | **Mới:** Cáo chạy nhanh -> đặt Đồn Gác / Hươu Băng | `76 + 50 = 126G` | `551G` |
| **4** | A + B | `10 Linh Cẩu` + `4 Gấu Trắng` | **Mới:** Gấu Giáp dày -> buộc xây tháp STPT | `90 + 60 = 150G` | `701G` |
| **5** | **A** | **BOSS 1: LÂM TẶC BÚA TẠ** + `6 Linh Cẩu` | **Boss đầu tiên:** Phối hợp STPT phá Khiên Giáp | `30 + 180 = 210G` | `911G` |
| **6** | A + B | `8 Cáo Chớp` + `6 Đại Bàng` | **Mới:** Đại Bàng Kháng Phép -> dồn STVL | `102 + 65 = 167G` | `1,078G` |
| **7** | A + B | `8 Gấu Trắng` + `4 Heo Rừng` | **Mới:** Heo Rừng tank đau -> nâng cấp Đồn Gác / Đầu Bếp | `136 + 70 = 206G` | `1,284G` |
| **8** | A + B | `10 Đại Bàng` + `6 Hổ Răng Kiếm` | **Mới:** Hổ chém nhanh -> cần làm chậm & DPS tầm xa | `162 + 75 = 237G` | `1,521G` |
| **9** | A + B | `6 Heo Rừng` + `4 Sư Tử Đầu Đàn` + `8 Linh Cẩu` | **Mới:** Sư Tử hồi máu/tăng tốc -> hạ sớm | `188 + 85 = 273G` | `1,794G` |
| **10** | **B** | **BOSS 2: THỢ SĂN BÓNG ĐÊM** + `4 Gấu` + `4 Đại Bàng` | **Boss 2:** STVL phá Khiên Phép, đối phó Lưới Bắt Thú | `76 + 260 = 336G` | `2,130G` |
| **11** | A + B | `12 Cáo Chớp` + `3 Yeti` | **Mới:** Siêu Tanker Yeti (`-2 HP` cổng) | `140 + 95 = 235G` | `2,365G` |
| **12** | A + B | `10 Hổ Răng Kiếm` + `8 Gấu Trắng` + `2 Sư Tử` | Đẩy mạnh nâng cấp Cấp 3 & kích hoạt Synergy | `232 + 100 = 332G` | `2,697G` |
| **13** | A + B | `12 Đại Bàng` + `6 Heo Rừng` + `4 Yeti` | Hỗn hợp Kháng Phép + Tanker hạng nặng | `282 + 110 = 392G` | `3,089G` |
| **14** | A + B | `14 Cáo Chớp` + `8 Hổ` + `4 Sư Tử` + `4 Yeti` | Kiểm tra tốc độ dọn bầy & giữ cờ Rally | `344 + 120 = 464G` | `3,553G` |
| **15** | **A** | **BOSS 3: CỖ MÁY CHẶT RỪNG MK-III** + `4 Yeti` + `6 Hổ` | **Boss 3:** 2 Phase đảo hệ + chặn Train Ram bằng Trâu 3A | `162 + 380 = 542G` | `4,095G` |
| **16** | A + B | `12 Gấu Trắng` + `12 Đại Bàng` + `4 Sư Tử` | Ép cân bằng tuyệt đối STVL & STPT cả 2 nhánh | `292 + 135 = 427G` | `4,522G` |
| **17** | A + B | `10 Heo Rừng` + `10 Hổ` + `6 Yeti` | Đợt càn quét cận chiến khốc liệt | `395 + 145 = 540G` | `5,062G` |
| **18** | A + B | `16 Cáo Chớp` + `10 Đại Bàng` + `6 Sư Tử` + `6 Yeti` | Thử thách khống chế diện rộng & *Voi 3B* | `417 + 155 = 572G` | `5,634G` |
| **19** | A + B | `10 Gấu` + `10 Đại Bàng` + `10 Hổ` + `8 Yeti` + `4 Sư Tử` | Tổng duyệt toàn diện trước Boss Cuối | `554 + 170 = 724G` | `6,358G` |
| **20** | **A** | **BOSS CUỐI: MECHA TITAN-X** + `4 Gấu` + `4 Đại Bàng` + `4 Yeti` | **Đỉnh cao Co-op:** Phá Khiên Song Hệ bằng **Sync Ultimate** | **CHIẾN THẮNG!** | **`~6,500G+`** |

---

## 6. Bảng Ánh Xạ Asset Kenney Đầy Đủ & Dự Toán Dung Lượng (`< 6 MB`)

> Toàn bộ đường dẫn dưới đây đã được đối chiếu nguyên văn từ `shared_assets/ASSET_CATALOG.md`. **Tuyệt đối không copy** thư mục `Previews/`, `Isometric/`, `Side/`, `Textures/variation-*` hay `pixelfx_raw/`.

### 6.1 Môi Trường 3D Bản Đồ (9 file GLB)
| Công dụng | Đường dẫn thật trong `shared_assets/` |
| :--- | :--- |
| Gạch cỏ & đường đi | `kenney_raw/kenney_nature-kit/Models/GLTF format/ground_grass.glb`, `ground_pathStraight.glb`, `ground_pathBend.glb`, `ground_pathSplit.glb` |
| Suối & cầu gỗ | `kenney_raw/kenney_nature-kit/Models/GLTF format/ground_riverStraight.glb`, `bridge_wood.glb` |
| Cây, đá & hàng rào | `kenney_raw/kenney_nature-kit/Models/GLTF format/tree_oak.glb`, `tree_pineDefaultA.glb`, `plant_bush.glb`, `rock_smallA.glb`, `fence_planks.glb` *(dùng `InstancedMesh`)* |
| Cổng Sở Thú | `kenney_raw/kenney_mini-dungeon/Models/GLB format/gate.glb` |
| Khung chọn ô đặt tháp | `kenney_raw/kenney_tower-defense-kit/Models/GLB format/selection-a.glb` |

### 6.2 Thú Ăn Cỏ (9 GLB) & Thú Ăn Thịt (8 GLB)
| Nhóm | Đường dẫn thật trong `kenney_raw/kenney_cube-pets_3.0/Models/GLB format/` |
| :--- | :--- |
| **9 Thú Ăn Cỏ (Phòng thủ)** | `animal-bunny.glb`, `animal-squirrel.glb`, `animal-unicorn.glb`, `animal-deer.glb`, `animal-buffalo.glb`, `animal-goat.glb`, `animal-panda.glb`, `animal-cow.glb`, `animal-elephant.glb` |
| **8 Thú Ăn Thịt (Quái)** | `animal-hyena.glb`, `animal-fox.glb`, `animal-polar.glb`, `animal-eagle.glb`, `animal-hog.glb`, `animal-tiger.glb`, `animal-lion.glb`, `animal-yeti.glb` |
| **Texture chung** | `kenney_raw/kenney_cube-pets_3.0/Models/GLB format/Textures/colormap.png` |

### 6.3 4 Boss & Phụ Kiện Boss (9 GLB)
| Boss | Đường dẫn thật trong `shared_assets/` |
| :--- | :--- |
| Lâm Tặc Búa Tạ (Wave 5) | `kenney_raw/kenney_mini-characters/Models/GLB format/character-worker.glb` + `kenney_raw/kenney_platformer-kit/Models/GLB format/saw.glb` |
| Thợ Săn Bóng Đêm (Wave 10) | `kenney_raw/kenney_mini-characters/Models/GLB format/character-raider.glb` + `kenney_raw/kenney_blaster-kit_2.1/Models/GLB format/blaster-m.glb` + `scope-large-a.glb` |
| Cỗ Máy Chặt Rừng (Wave 15) | `kenney_raw/kenney_holiday-kit/Models/GLB format/train-locomotive.glb` *(dùng chung `saw.glb`)* |
| Mecha Titan-X (Wave 20) | `kenney_raw/kenney_mini-characters/Models/GLB format/character-robot.glb` + `kenney_raw/kenney_blaster-kit_2.1/Models/GLB format/blaster-r.glb` + `kenney_raw/kenney_tower-defense-kit/Models/GLB format/enemy-ufo-d.glb` *(dùng chung `weapon-cannon.glb`)* |

### 6.4 Đế Tháp, Vũ Khí, Đồ Ăn & Nông Trại (35 GLB)
| Pack | Các file `.glb` sử dụng |
| :--- | :--- |
| `kenney_tower-defense-kit/Models/GLB format/` | `tower-round-bottom-a.glb`, `tower-round-top-a.glb`, `tower-round-bottom-b.glb`, `tower-round-middle-b.glb`, `tower-round-crystals.glb`, `tower-round-bottom-c.glb`, `tower-square-bottom-a.glb`, `tower-square-top-a.glb`, `snow-detail-crystal.glb`, `detail-crystal-large.glb`, `weapon-ballista.glb`, `weapon-cannon.glb`, `weapon-catapult.glb`, `weapon-turret.glb`, `weapon-ammo-cannonball.glb` |
| `kenney_mini-forest_1.0/Models/GLB format/` | `weapon-bow.glb`, `weapon-arrow.glb`, `tent.glb`, `flag.glb`, `building-platform.glb` |
| `kenney_mini-characters/Models/GLB format/` | `weapon-sword.glb`, `weapon-spear.glb`, `shield-round.glb`, `shield-rectangle.glb` |
| `kenney_blaster-kit_2.1/Models/GLB format/` | `blaster-d.glb`, `bullet-foam-tip.glb`, `grenade-a.glb` |
| `kenney_food-kit/Models/GLB format/` | `carrot.glb`, `pumpkin.glb`, `pot-stew.glb`, `frying-pan.glb`, `honey.glb`, `peanut-butter.glb`, `cake-birthday.glb`, `pie.glb` |
| `kenney_holiday-kit/Models/GLB format/` | `snowflake-a.glb`, `snowflake-b.glb`, `floor-wood.glb` |
| `kenney_nature-kit/Models/GLTF format/` | `crops_dirtDoubleRow.glb`, `crop_carrot.glb`, `crops_cornStageD.glb`, `crop_pumpkin.glb`, `stump_squareDetailedWide.glb` |
| `kenney_platformer-kit/Models/GLB format/` | `coin-gold.glb`, `star.glb` |
| `kenney_mini-dungeon/Models/GLB format/` | `banner.glb`, `barrel.glb` |

### 6.5 Hạt Particle (14 PNG), Emote (6 PNG) & Skybox (1 PNG)
| Nhóm | Đường dẫn thật trong `shared_assets/` |
| :--- | :--- |
| **Particle (14 PNG)** — `kenney_raw/kenney_particle-pack/PNG (Transparent)/` | `circle_02.png` (Sóng âm Voi / Aura), `dirt_02.png` (Bụi bước Boss), `fire_01.png` (Lửa nổ / Đốt), `flame_02.png` (Lẩu cay), `magic_04.png` (Hào quang Boss / Phép), `muzzle_02.png` (Chớp nòng súng), `scorch_01.png` (Vết cháy mặt đất), `slash_02.png` (Chém cận chiến), `smoke_04.png` (Khói Boss 3 / Pháo), `spark_05.png` (Sét Kỳ Lân), `star_07.png` (Chí mạng / Sync Ult), `twirl_01.png` (Lưới trói / Đóng băng tháp), `light_01.png` (Tia hồi máu / Synergy), `trace_03.png` (Vệt đạn bắn tỉa) |
| **Emote (6 PNG)** — `kenney_raw/kenney_emotes-pack/PNG/Vector/Style 1/` | `emote_alert.png`, `emote_cash.png`, `emote_heart.png`, `emote_star.png`, `emote_music.png`, `emote_exclamation.png` |
| **Skybox (1 PNG)** | `kenney_raw/kenney_skyboxes/Skyboxes/skybox-day.png` *(Fallback: nếu file > 500 KB thì dùng bầu trời gradient shader thuần nhẹ ~0 KB để bảo đảm tổng `< 6 MB`)* |

### 6.6 Âm Thanh OGG (23 file)
| Pack | File thật trong `shared_assets/` | Sự kiện kích hoạt |
| :--- | :--- | :--- |
| `kenney_ui-audio/Audio/` | `click1.ogg`, `switch5.ogg` | Click UI, mở menu nâng cấp |
| `kenney_interface-sounds/Audio/` | `confirmation_001.ogg`, `error_002.ogg`, `bong_001.ogg`, `drop_002.ogg` | Xây tháp, không đủ vàng, Ping 3D, đặt Rally |
| `kenney_rpg-audio/Audio/` | `handleCoins.ogg`, `knifeSlice.ogg`, `chop.ogg`, `metalPot1.ogg` | Thu hoạch/chuyển vàng, kiếm/thương cận chiến, ném nồi lẩu |
| `kenney_impact-sounds/Audio/` | `impactPunch_heavy_001.ogg`, `impactMetal_heavy_002.ogg`, `impactSoft_medium_001.ogg`, `impactBell_heavy_000.ogg` | Va chạm Boss, khiên thép, ném bánh/bùn, gọi Wave |
| `kenney_sci-fi-sounds/Audio/` | `explosionCrunch_000.ogg`, `laserSmall_001.ogg`, `forceField_002.ogg`, `lowFrequency_explosion_000.ogg` | Nổ pháo Sóc, tia sét/bắn liên thanh, bật Khiên Boss, Sync Ultimate |
| `kenney_voiceover-pack/Female/` | `ready.ogg`, `go.ogg`, `power_up.ogg`, `you_win.ogg`, `game_over.ogg` | Bắt đầu, gọi Wave, lên Cấp 3 / Synergy, Thắng/Thua |

### 6.7 Dự Toán Tổng Dung Lượng Copy
| Hạng mục | Số file | Dung lượng ước tính |
| :--- | :---: | :---: |
| Mô hình `.glb` (môi trường, thú, boss, vũ khí, đế tháp) + `colormap.png` | ~68 | `~2.4 MB – 2.9 MB` |
| Particle PNG (14) + Emote PNG (6) + Skybox (hoặc shader fallback) | 20–21 | `~0.6 MB – 0.9 MB` |
| Âm thanh OGG (23 file SFX + Voice ngắn) | 23 | `~0.7 MB – 0.8 MB` |
| **TỔNG CỘNG** | **~112 file** | **`~3.7 MB – 4.6 MB` (< 6 MB)** |

---

## 7. Kiến Trúc Kỹ Thuật Tối Ưu Cho Render Free (`0.1 CPU / 512 MB RAM`) & Laptop Yếu (60 FPS)

### 7.1 Cấu Trúc Monorepo
```text
zoo-defense/
├── package.json              # Workspace scripts: build, start, dev
├── shared/                   # Pure TypeScript (dùng chung server & client)
│   ├── defs/                 # Chỉ số 8 tháp, 8 quái, 4 Boss, 20 Wave
│   ├── map.ts                # Lưới 22x16, waypoints Lane A/B, 24 BUILD_SLOTS
│   ├── damageMath.ts         # Công thức Giáp, Kháng Phép, Synergy, Sync Ult
│   └── protocol.ts           # Định nghĩa gói tin WebSocket siêu gọn
├── server/                   # Node.js 20 + Express (static) + ws
│   ├── index.ts              # HTTP phục vụ client/dist + WebSocket cùng port
│   ├── RoomManager.ts        # Quản lý phòng /r/:roomId, tối đa 20 phòng
│   └── Simulation.ts         # Authoritative game loop 10 Hz (100ms/tick)
└── client/                   # React 19 + Vite + TypeScript + Three.js + Zustand
    ├── public/assets/        # ~112 file Kenney đã copy chọn lọc (< 6 MB)
    └── src/
        ├── engine/           # Three.js thuần: Renderer, AssetManager, InstancedPools, Camera
        ├── net/              # WebSocket client + 100ms Interpolation buffer
        ├── store/            # Zustand store cho HUD gọn nhẹ
        └── ui/               # Lobby /r/:roomId, Boss Bar, Tower Panel, Co-op Buttons
```
- **Triển khai Render Free:** Chỉ cần **1 Web Service duy nhất** — server Express phục vụ bản build tĩnh `client/dist/` và nâng cấp kết nối WebSocket `/ws` trên cùng `process.env.PORT`.

### 7.2 Tối Ưu Server Authoritative Trên `0.1 CPU / 512 MB RAM`
- **Tick Rate `10 Hz` (`100ms`/tick):** Nhẹ CPU hơn 3–6 lần so với 30–60 Hz nhưng vẫn đủ mượt và chính xác tuyệt đối cho cơ chế Tower Defense.
- **Snapshot nén siêu gọn:** Mỗi quái chỉ gửi tuple `[id, typeIdx, lane, progress0_10000, hp, shieldPhys, shieldMagic, statusBitmask]` thay vì tọa độ `(x, y, z, rotY)` -> giảm **`~65%`** băng thông và chi phí serialize JSON.
- **Event-driven delta:** Tháp mới, nâng cấp, đổi Rally, Ping 3D, chuyển Vàng, kỹ năng Boss và hiệu ứng đạn chỉ gửi **1 lần khi phát sinh sự kiện** (`tower_build`, `tower_upgrade`, `vfx_event`, `boss_skill`, `coop_ping`).
- **Kiểm soát bộ nhớ:** Giới hạn tối đa `20` phòng đồng thời; tự động dọn phòng rỗng sau `60s`; không lưu lịch sử frame -> RAM ổn định khoảng **`~65–120 MB` / `512 MB`**.

### 7.3 Tối Ưu Client Render 60 FPS Cho Laptop Yếu (Intel UHD / iGPU)
- **1 `<canvas>` WebGL duy nhất**, dùng **`Three.js` thuần** cho vòng lặp game 60 FPS (không chạy React/R3F reconciler mỗi frame).
- **Cấu hình WebGL nhẹ:** `pixelRatio = Math.min(window.devicePixelRatio, 1.5)`, tắt `antialias` mặc định (có nút bật trong Cài đặt).
- **Tắt Dynamic Shadow Maps (`renderer.shadowMap.enabled = false`):** Thay bằng **`InstancedMesh` Blob Shadows** (đĩa tròn mờ gắn dưới chân thú, quái & Boss).
- **Gộp Draw Calls bằng `InstancedMesh`:** Toàn bộ nền cỏ, đường đất, suối, cây, bụi, đá và hàng rào tĩnh gộp thành `~10` draw calls; Blob Shadows và thanh máu quái thường gộp thành `2` draw calls.
- **Object Pooling (Zero GC):** Cấp phát sẵn pool `120` đạn bay, `200` particle billboards (`kenney_particle-pack`), `25` số sát thương nổi — tái sử dụng liên tục, không tạo rác bộ nhớ giữa combat.
- **Client Interpolation (`100ms` buffer):** Nội suy mượt `progress` quái trên đường cong và vị trí chiến binh cận chiến ở 60 FPS từ snapshot 10 Hz của server -> chuyển động trơn tru kể cả khi mạng chập chờn.
- **AssetManager cache 1 lần:** Mỗi `.glb` chỉ tải & parse một lần duy nhất, chia sẻ `BufferGeometry` + `Material` cho mọi instance và tắt environment reflection map tốn GPU.
