# Thiệp cưới online cho khách ở xa

Mỗi khách nhận một link riêng mang tên mình. Khách xem thiệp, xem đường đi, xác nhận tham dự, để lại lời chúc và gửi quà mừng qua mã QR ngân hàng. Bạn theo dõi tất cả trên trang quản trị. Mọi thông tin được sửa trong **Google Sheet**.

- **Trang thiệp và trang quản trị**: GitHub Pages, miễn phí.
- **Dữ liệu** (khách, lượt xem, xác nhận, lời chúc, quà): Google Sheet, qua Google Apps Script, miễn phí.
- Không cần thuê VPS.

```
thiep-cuoi-online/
├── apps-script/
│   ├── Code.gs            ← dán vào Apps Script của Google Sheet
│   └── appsscript.json    ← file cấu hình Apps Script
├── site/                  ← trang web (được chép nguyên vào dist/)
│   ├── index.html         ← trang chung (khách nhập mã nếu mở nhầm)
│   ├── config.js          ← cấu hình khi chạy thử trên máy
│   ├── admin/index.html   ← trang quản trị
│   └── assets/            ← style.css, guest.js, admin.js, og.jpg (ảnh xem trước), demo.json, hình rồng phượng *.svg, long-phung-3d.* (rồng phượng 3D), noi-khoi.* và *.webp (các vật nổi khối), phao-giay.js (pháo giấy)
├── templates/thiep.html   ← khuôn trang riêng của từng khách
├── scripts/build.mjs      ← tạo dist/m/<mã>/index.html cho từng khách
└── .github/workflows/deploy.yml  ← GitHub tự build và xuất bản
```

---

## 0. Chạy thử trên máy (không cần Google, không cần GitHub)

Cần Node.js 20 trở lên.

```bash
npm run preview
```

Mở `http://localhost:5173/m/demo1/` để xem thiệp mẫu. Mọi thao tác chỉ lưu tạm trên máy.

Nếu không muốn dùng `npx serve`: chạy `node scripts/build.mjs` rồi mở thư mục `dist/` bằng một máy chủ tĩnh bất kỳ, ví dụ `python3 -m http.server` trong thư mục `dist`.

---

## 1. Tạo Google Sheet và Apps Script

1. Vào [sheets.new](https://sheets.new) để tạo một Google Sheet trống. Đặt tên, ví dụ "Thiệp cưới Quân Hà".
2. Mở **Tiện ích mở rộng → Apps Script**.
3. Xóa nội dung mặc định, dán toàn bộ `apps-script/Code.gs` vào và lưu.
4. Mở **Cài đặt dự án** (biểu tượng bánh răng), bật **Hiển thị tệp kê khai "appsscript.json"**. Quay lại trình soạn thảo, mở `appsscript.json`, dán nội dung file cùng tên trong thư mục `apps-script/` và lưu.
5. Chọn hàm `setup` rồi bấm **Chạy**. Google hỏi quyền: chọn tài khoản → *Nâng cao* → *Đi tới … (không an toàn)* → *Cho phép*. Cảnh báo này bình thường với script tự viết.
6. Quay lại Sheet. Bạn sẽ thấy 6 tab mới: `CaiDat`, `NghiLe`, `LoTrinh`, `ChuyenTinh`, `Khach`, `Admin`, kèm dữ liệu mẫu. Tải lại trang Sheet thì xuất hiện thêm menu **Thiệp cưới**.

## 2. Điền thông tin vào Sheet

| Tab | Điền gì |
| --- | --- |
| **CaiDat** | Tên cô dâu chú rể, thứ bậc trong nhà (`vai_chu_re`, `vai_co_dau`, ví dụ Trưởng nam, Thứ nữ), chữ lồng trên bìa (`chu_long`, để trống thì tự lấy chữ cái đầu tên gọi), ngày cưới, ngày âm lịch (để trống thì thiệp tự tính), hạn xác nhận, ngân hàng, số tài khoản và chủ tài khoản hai bên, người và số điện thoại hỗ trợ, link livestream, `dia_chi_trang` (điền ở bước 5). Chỉ sửa cột `gia_tri`. |
| **NghiLe** | Mỗi lễ một dòng: mã ngắn (`vq`, `th`, `tiec`…), tên lễ, nơi tổ chức, ngày (để trống thì lấy ngày cưới), giờ, địa chỉ, link Google Maps. |
| **LoTrinh** | Mỗi bước một dòng. Cùng một `ma_noi` (ví dụ `hanoi`) là cùng một nhóm. Để trống `ma_noi` cho nhóm khách ở gần. |
| **ChuyenTinh** | Các mốc chuyện tình, mỗi mốc một dòng: `nam`, `tieu_de`, `mo_ta`, `anh` (link ảnh Google Drive, hoặc tên file trong thư mục ảnh, ví dụ `anh-cuoi/05.jpg`). Để trống cả tab thì thiệp ẩn phần này. |
| **Khach** | Mỗi khách một dòng: `ten_hien_thi`, `cach_goi` (dùng trong lời mời, ví dụ "Bác và gia đình"), `ben` (trai/gai), `so_ghe`, `nghi_le` (các mã cách nhau dấu phẩy), `den_tu` (mã nơi trong LoTrinh), `ban_so` (số bàn tiệc, hiện trên vé mời; để trống thì ẩn). Cột `ma` để trống, hệ thống tự tạo. Các cột từ `luot_xem` trở đi do hệ thống ghi, đừng sửa tay. |
| **Admin** | Gmail của người được ủy quyền và vai trò: Quản trị toàn bộ, Quản lý nhà gái, Quản lý nhà trai, Chỉ xem. Gmail chủ thiệp **không** ghi ở đây mà khai ở bước 4. |

Mẹo:
- Ngày nên gõ dạng `2026-12-19`.
- Muốn xuống dòng trong một ô (ví dụ tên bố mẹ), bấm Alt + Enter.
- **Link Google Maps:** mở Google Maps, tìm đúng nhà hoặc nhà hàng, bấm **Chia sẻ → Sao chép đường liên kết**, rồi dán vào cột `link_ban_do`.

Chọn menu **Thiệp cưới → Kiểm tra cài đặt** để xem còn thiếu gì.

## 3. Tạo mã đăng nhập Google cho trang quản trị

Trang quản trị dùng nút "Đăng nhập bằng Google" để biết ai đang vào. Bước này cần một **OAuth Client ID**, miễn phí.

1. Vào [console.cloud.google.com](https://console.cloud.google.com) và tạo một dự án mới, ví dụ "thiep-cuoi".
2. Mở **APIs & Services → OAuth consent screen** (màn hình xin quyền):
   - Chọn *External*.
   - Điền tên ứng dụng và email của bạn.
   - Không cần thêm scope nào. Lưu lại.
3. Mở **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - Loại: **Web application**.
   - Mục **Authorized JavaScript origins**, thêm `https://ten-ban.github.io`. Chỉ ghi tên miền, không ghi thêm đường dẫn phía sau. Nếu dùng tên miền riêng, thêm cả tên miền đó.
   - Nếu muốn thử trên máy, thêm `http://localhost:5173`.
4. Sao chép **Client ID**. Nó có dạng `…apps.googleusercontent.com`.

Nếu chưa muốn làm bước này, bạn vẫn dùng được thiệp. Khi đó bạn xem số liệu thẳng trong tab `Khach` của Sheet.

## 4. Khai báo bí mật và triển khai Apps Script

1. Trong Apps Script, mở **Cài đặt dự án → Thuộc tính tập lệnh → Thêm thuộc tính** và thêm:

   | Thuộc tính | Giá trị |
   | --- | --- |
   | `OWNER_EMAIL` | Gmail của bạn, cấp cao nhất |
   | `GOOGLE_CLIENT_ID` | Client ID ở bước 3 |
   | `BUILD_KEY` | Một chuỗi bí mật tự đặt, dài và khó đoán, ví dụ `qh-2026-7f9c2a` |

2. Bấm **Triển khai → Tùy chọn triển khai mới → Loại: Ứng dụng web**:
   - *Thực thi với tư cách*: **Tôi**.
   - *Ai có quyền truy cập*: **Bất kỳ ai**.
3. Sao chép **URL ứng dụng web**. Nó có dạng `https://script.google.com/macros/s/…/exec`.
4. Thử mở `URL?action=ping` trên trình duyệt. Thấy `{"ok":true}` là được.

> Nếu sau này bạn sửa `Code.gs`: vào **Triển khai → Quản lý các lần triển khai → Sửa → Phiên bản mới**. Cách này giữ nguyên URL. Còn nếu chỉ sửa dữ liệu trong Sheet thì không cần triển khai lại.

## 5. Đưa lên GitHub Pages

1. Tạo repo mới trên GitHub, ví dụ `thiep-cuoi-online`. Để **Public** thì GitHub Pages mới miễn phí. Repo **không chứa** danh sách khách: danh sách chỉ được đọc từ Sheet lúc build.
2. Tải toàn bộ thư mục này lên repo. Có thể kéo thả file trên giao diện web, hoặc dùng git:
   ```bash
   git init && git add . && git commit -m "Thiệp cưới" && git branch -M main
   git remote add origin https://github.com/ten-ban/thiep-cuoi-online.git && git push -u origin main
   ```
3. Vào **Settings → Pages → Build and deployment → Source**, chọn **GitHub Actions**.
4. Vào **Settings → Secrets and variables → Actions**:
   - Tab **Variables**: thêm `APPS_SCRIPT_URL` (URL ở bước 4) và `GOOGLE_CLIENT_ID`.
   - Tab **Secrets**: thêm `BUILD_KEY`, đúng chuỗi đã khai ở bước 4.
5. Vào tab **Actions → Xuất bản thiệp → Run workflow**. Sau 1–3 phút, trang chạy ở `https://ten-ban.github.io/thiep-cuoi-online/`.
6. Điền địa chỉ đó (có dấu `/` ở cuối) vào ô `dia_chi_trang` trong tab `CaiDat`, rồi chạy workflow thêm một lần để ảnh xem trước trên Zalo dùng đúng địa chỉ.

## 6. (Tùy chọn) Thêm khách trên trang quản trị là tự xuất bản

Mặc định, sau khi thêm khách mới bạn bấm **Run workflow** trên GitHub, hoặc chọn menu **Thiệp cưới → Xuất bản lại thiệp**. Muốn việc này tự động:

1. Trên GitHub, vào **Settings (tài khoản) → Developer settings → Fine-grained tokens → Generate new token**:
   - Chỉ chọn repo thiệp.
   - Quyền **Actions: Read and write**.
2. Trong Apps Script, thêm các thuộc tính:
   - `GH_TOKEN`: token vừa tạo.
   - `GH_REPO`: `ten-ban/thiep-cuoi-online`.
   - `GH_WORKFLOW` (không bắt buộc): mặc định `deploy.yml`.
   - `GH_BRANCH` (không bắt buộc): mặc định `main`.

## 7. Kiểm tra trước khi gửi

- [ ] Mở `…/admin/` bằng Chrome hoặc Safari, đăng nhập bằng Gmail chủ thiệp và thấy danh sách khách.
- [ ] Bấm **Xem thiệp** một khách, gửi thử một xác nhận và một lời chúc, rồi xem tab `Khach` trong Sheet có ghi nhận không.
- [ ] Mở phần quà mừng và **quét mã QR bằng app ngân hàng**: tên chủ tài khoản và nội dung `MUNG CUOI xxxxx` phải đúng.
- [ ] Gửi link một khách cho chính mình qua Zalo và Messenger để xem ảnh và tiêu đề xem trước.
- [ ] Bấm **Chỉ đường** ở từng lễ trên điện thoại.

## 8. Dùng hằng ngày

| Việc | Làm ở đâu |
| --- | --- |
| Sửa ngày, giờ, địa chỉ, link chỉ đường, số tài khoản, lời hướng dẫn | Google Sheet. Khách thấy ngay lần mở thiệp tiếp theo. |
| Thêm khách | Tab **Nhập khách** trên trang quản trị, hoặc thêm dòng trong tab `Khach` rồi chọn **Xuất bản lại thiệp** |
| Gửi thiệp | Trang quản trị → **Copy tin mời** → dán vào Zalo/Messenger; hoặc **Soạn Gmail** |
| Nhắc khách | Bộ lọc **Chưa mở thiệp** và **Đã xem, chưa trả lời** → **Sao chép danh sách cần nhắc** |
| Cấp quyền cho người khác | Thêm Gmail vào tab `Admin` |
| Đối soát tiền mừng sau cưới | Tải sao kê từ app/Internet Banking → tab **Mừng cưới & đối soát** → dán vào → **Đối soát**. Giao dịch không có mã được đánh dấu "kiểm tra tay". |

Chỉ cần **xuất bản lại** khi thêm khách mới hoặc đổi tên cô dâu chú rể, để tiêu đề xem trước trên Zalo đổi theo.

## 9. Tùy biến giao diện

- **Màu**: sửa khối `:root` ở đầu `site/assets/style.css`.
- **Ảnh cưới**: sau khi khách chạm con dấu, ảnh cưới được trình chiếu toàn màn hình (mỗi ảnh 4 giây, có nút "Bỏ qua"), hết ảnh thì mở ruột thiệp. Không có ảnh thì vào thẳng ruột thiệp. Có hai cách thêm ảnh, dùng cách nào cũng được:
  1. Chép ảnh vào thư mục `site/anh-cuoi/` và đặt tên theo thứ tự trình chiếu: `01.jpg`, `02.jpg`… Nên thu nhỏ còn cạnh dài khoảng 1600px, mỗi ảnh dưới 500 KB. Cách này cần xuất bản lại thiệp. **Lưu ý:** repo để công khai, nên ai vào GitHub của bạn cũng xem được ảnh.
  2. Dán link ảnh vào ô `anh_cuoi` trong tab `CaiDat`, mỗi dòng một link (Alt + Enter để xuống dòng). Với Google Drive: bấm **Chia sẻ**, chọn **Bất kỳ ai có đường liên kết**, rồi sao chép link. Cách này không cần xuất bản lại; ảnh nằm trong Drive của bạn.
- **Nhạc nền**: phát từ lúc khách chạm con dấu. Nút nốt nhạc ở góc phải bên dưới cho khách bật hoặc tắt bất cứ lúc nào, kể cả trước khi mở thiệp; lựa chọn được nhớ cho lần sau. Mặc định là *Canon in D* (Pachelbel) do ban nhạc dây Strolling Strings, Không quân Hoa Kỳ, biểu diễn; bản thu thuộc phạm vi công cộng (nguồn: Wikimedia Commons). Đổi bài: dán link file `.mp3` vào ô `nhac_nen` trong tab `CaiDat`, hoặc thay file `site/assets/nhac-nen.mp3` (giữ nguyên tên). Chỉ dùng bài bạn có quyền sử dụng. Không dùng nhạc: ghi `tắt` vào ô `nhac_nen`.
  - Sheet tạo trước bản này chưa có hai dòng `nhac_nen` và `anh_cuoi`. Thêm hai dòng đó vào cột `khoa` của tab `CaiDat` nếu muốn dùng; không thêm thì thiệp dùng nhạc mặc định và ảnh trong thư mục.
- **Thứ tự trên thiệp**:
  1. **Cửa son**: khách mở link chỉ thấy hai cánh cửa son, rồng bên trái, phượng bên phải. Chạm con dấu 囍 (hoặc bất kỳ đâu) thì rồng phượng nổi khối 3D, tách khỏi mặt cửa, lượn một vòng rồi bay qua khung cửa và khuất sau hai cánh cửa; tên cô dâu chú rể hiện ra, sau đó trình chiếu ảnh cưới (nếu có). Cả đoạn dài khoảng 7 giây, chạm lần nữa (hoặc phím Esc) để bỏ qua.
  2. **Trang bìa**: chữ lồng trong khung hoa văn, tên cô dâu chú rể, ngày cưới, ngày âm lịch và đồng hồ đếm ngược.
  3. **Ruột thiệp giấy ngà**: thông tin hai họ, tên khách, các "vé mời" cho từng nghi lễ (kèm số bàn nếu có), đường đi.
  4. **Chuyện chúng mình và album cưới**: chạm một ảnh để xem trình chiếu từ ảnh đó.
  5. **Thiệp hồi âm**.
  6. **Hộp mừng**: mã QR nằm trong bao lì xì. Chạm để mở: nắp lật lên, thẻ có mã QR rút ra.
  7. **Sổ lưu bút** và lời kết.
  - Trong cùng một phiên trình duyệt, tải lại trang sẽ vào thẳng ruột thiệp.
  - Giao diện tự căn theo màn hình. Trên laptop và PC, trang bìa trải ngang với hai cặp long phụng đối xứng.
  - Các phần hiện dần khi cuộn tới; máy bật chế độ giảm chuyển động thì hiện ngay, không có hiệu ứng.
- **Rồng phượng 3D lúc mở cửa**: gồm `long-phung-3d.js` (chuyển động), `long-phung-3d.bin` (dữ liệu hình khối) và `dai-lua.svg` (dải lụa ở lại trên cửa), tất cả trong `site/assets/`, tải thêm khoảng 230 KB.
  - Thiệp tự chuyển sang kiểu mở cửa đơn giản (khoảng 2,5 giây) khi máy không hỗ trợ 3D (ví dụ iPhone chưa lên iOS 16.4), máy quá yếu, mạng quá chậm hoặc khách bật tiết kiệm dữ liệu.
  - Không muốn dùng 3D: đổi `FLY_3D = true` thành `false` trong `site/assets/guest.js`.
  - Chỉnh thời điểm từng đoạn: bảng `T` ở đầu `long-phung-3d.js`.
  - Khối 3D dựng riêng theo hình `long-vu-phuong-tuong.svg` hiện tại. Nếu thay hình này thì tắt 3D.
- **Các vật nổi khối**: khung chữ lồng, vé mời, khung ảnh vòm, bao lì xì và lồng đèn. Kiểu dáng ở `site/assets/noi-khoi.css`, chuyển động ở `noi-khoi.js`, hình là các file `.webp` cùng thư mục, tải thêm khoảng 200 KB.
  - Các vật nghiêng nhẹ theo tay cuộn (điện thoại) hoặc theo chuột (máy tính). Chỉnh mức chuyển động bằng số `MUC` ở đầu `noi-khoi.js`: 1 là như thiết kế, 0.5 là nhẹ một nửa, 0 là đứng yên.
  - Máy bật chế độ giảm chuyển động: các vật vẫn nổi khối nhưng đứng yên.
  - Mã QR luôn phẳng khi bao đã mở để dễ quét.
- **Pháo giấy**: nổ một lần ở mỗi khoảnh khắc sau, vẽ bằng `site/assets/phao-giay.js` (khoảng 4 KB).
  - Khách vừa qua cửa, tên cô dâu chú rể hiện ra. Tải lại trang thì vào thẳng ruột thiệp nên không có lần này.
  - Khách gửi hồi âm "Sẽ đến". Chọn "Chưa chắc", "Không đến được" hoặc sửa lại hồi âm đã báo đến thì không nổ.
  - Khách cuộn tới lời kết. Chạm đồng xu 囍 ở đó để bắn thêm.
  - Chỉnh số mảnh giấy bằng số `LUONG` ở đầu file: 1 là như thiết kế, 0.5 là một nửa, 0 là tắt.
  - Máy bật chế độ giảm chuyển động thì không có pháo giấy; máy yếu thì tự bớt giấy.
- **Hình rồng phượng**: cánh cửa, trang bìa và hoa văn nền dùng `site/assets/long-vu-phuong-tuong.svg`. Khung chữ lồng và khung mã QR dùng hình chạm nổi `khung-noi.webp` (kèm `khung-canh.webp` là cạnh, `khung-bong.webp` là bóng), dựng sẵn từ hoa văn gốc `khung-qr.svg`; sửa riêng file SVG này thì khung trên thiệp không đổi. Muốn thay hình, giữ nguyên tên file. Vùng có màu trong SVG được tô vàng ánh kim bằng CSS (lớp `.art` trong `style.css`). Ẩn long phụng trên trang bìa bằng `hien_huy_hieu` trong tab `CaiDat`.
- **Sheet tạo trước bản này**:
  - Thêm các dòng `vai_chu_re`, `vai_co_dau`, `chu_long` vào tab `CaiDat` nếu muốn dùng.
  - Thêm cột `ban_so` vào tab `Khach`. Vị trí cột không quan trọng, chỉ cần đúng tên.
  - Bôi đen các ô số tài khoản, số điện thoại trong tab `CaiDat`, chọn **Định dạng → Số → Văn bản thuần túy** rồi gõ lại, để Sheets không bỏ số 0 ở đầu.
  - Chạy lại hàm `setup()` để tạo tab `ChuyenTinh`. Hàm này không ghi đè dữ liệu trong các tab đã có.
- **Ảnh xem trước khi gửi link**: thay `site/assets/og.jpg` bằng ảnh cưới, khổ 1200 × 630, dưới 300 KB.
- **Câu chữ trên thiệp**: nằm trong hàm `render()` của `site/assets/guest.js`.

## 10. Riêng tư và an toàn

- Link khách dùng mã ngẫu nhiên 5 ký tự, không lộ tên trong đường dẫn. Trang có thẻ `noindex` nên Google không đưa lên kết quả tìm kiếm.
- Số điện thoại, ghi chú nội bộ và số tiền chỉ nằm trong Google Sheet, không nằm trong repo công khai.
- Tên khách có trong gói trang đã dựng. Gói này ai đăng nhập GitHub cũng tải được ở tab Actions trong 1 ngày sau mỗi lần xuất bản. Muốn kín hơn, xóa mục `github-pages` trong phần **Artifacts** của lần chạy đó.
- **Đừng chia sẻ file Sheet** cho admin phụ. Họ vào trang quản trị bằng Gmail của mình, và chỉ thấy đúng phần được phép.
- Sau đám cưới: tắt GitHub Pages (**Settings → Pages**), ngừng triển khai Apps Script, rồi tải bản sao Sheet về máy và xóa dữ liệu khách nếu không cần giữ.

## 11. Xử lý sự cố

| Hiện tượng | Cách xử lý |
| --- | --- |
| Thiệp báo "Không tìm thấy thiệp này" | Mã trong link không có trong tab `Khach`, hoặc khách mới chưa được xuất bản lại. |
| Thiệp báo lỗi mạng hoặc "Failed to fetch" | Kiểm tra `APPS_SCRIPT_URL`: phải kết thúc bằng `/exec`, và quyền truy cập phải là "Bất kỳ ai". |
| Build trên GitHub báo "Sai BUILD_KEY" | Secret `BUILD_KEY` trên GitHub phải trùng thuộc tính `BUILD_KEY` trong Apps Script. |
| Trang admin báo "chưa được cấp quyền" | Thêm Gmail đó vào tab `Admin`, hoặc kiểm tra `OWNER_EMAIL`. |
| Nút đăng nhập Google không hiện, hoặc báo lỗi origin | Thêm đúng `https://ten-ban.github.io` vào *Authorized JavaScript origins*. Thay đổi có thể mất vài phút mới có hiệu lực. |
| Zalo vẫn hiện ảnh hoặc tiêu đề cũ | Zalo nhớ bản xem trước một thời gian. Chốt nội dung trước khi gửi hàng loạt. |
| Chạm con dấu nhưng không thấy rồng phượng bay | Máy đang bật "Giảm chuyển động", hoặc máy/mạng không hợp với 3D nên thiệp dùng kiểu mở đơn giản. Nếu đã mở thiệp trong phiên này, đóng tab rồi mở lại link. |
| Đổi `Code.gs` mà không thấy tác dụng | Phải tạo phiên bản triển khai mới (xem bước 4). |
