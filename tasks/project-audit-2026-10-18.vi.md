# Rà soát dự án Island Survival — 18/10/2026

## Kết luận

Game đã có vòng chơi khá đầy đủ: Classic và Campaign sáu chương, căn cứ modular, rương dùng chung có sự đồng ý, sản xuất bằng nhiên liệu, nông nghiệp, câu cá, khai thác mỏ, khảo sát thiết bị, lặn và hai tuyến kết thúc. Ưu tiên hiện tại là bảo toàn phần thưởng, làm thao tác nhất quán và giảm việc lặp lại khi quản lý căn cứ.

Đợt này sửa trực tiếp các lỗi có thể tái hiện trong Classic và dữ liệu cài đặt. Các đề xuất tính năng bên dưới là backlog, **chưa được triển khai**. Không thay đổi cân bằng Campaign hoặc định dạng bản lưu.

## Phạm vi và giới hạn

- Khảo sát cấu trúc 149 module trong `src/`, dữ liệu gameplay, các luồng điều khiển/lưu game/túi đồ/tương tác, cấu hình build, manifest tài sản, tài liệu và bộ kiểm thử.
- Dùng kiểm tra tự động toàn bộ logic và trình duyệt để rà soát thêm xây dựng, va chạm, sinh tồn, động vật, âm thanh, đồ họa, tiến trình chương và kết thúc. Đây không phải tuyên bố đã đọc từng dòng hoặc chơi thủ công mọi seed.
- Không đưa thư mục `tmp/` chứa các dự án khác vào phạm vi. Giữ nguyên thay đổi có sẵn ở model cây, `game-ui.css`, `CampaignController.js`, `CampaignUI.js`, `WorldSpaceUI.js` và kiểm thử nhãn tương tác.
- Các kiểm thử có fixture cấp nguyên liệu, đặt vị trí hoặc tăng tốc chuẩn bị. Chúng xác nhận hành vi chức năng, không chứng minh cảm giác chơi, độ khó hay chiến dịch dài 8–12 giờ.

## Lỗi đã sửa

| Vấn đề | Hành vi trước | Hành vi sau | Vị trí |
|---|---|---|---|
| Nấu ăn khi túi đầy | Trừ đồ sống dù thức ăn chín không vào túi; vẫn tăng thống kê | Giao dịch nguyên liệu/thành phẩm nguyên tử; thất bại giữ đồ và thống kê; tận dụng được ô vừa giải phóng | `InteractionController.js` |
| Lấy nước khi túi đầy | Giảm nước trong bình dù không nhận được nước | Chỉ giảm nước sau khi thêm vào túi thành công; vẫn ghép được vào chồng chưa đầy | `InteractionController.js` |
| Mở rương khi thiếu chỗ | Rương biến mất, có thể chỉ nhận một phần vật tư nhưng vẫn mở blueprint/tăng thống kê | Chỉ nhận toàn bộ vật tư rồi mới thu rương, mở blueprint và tăng thống kê; chống nhận lại cùng rương | `GameScene.js` |
| Câu cá khi túi đầy | Báo câu thành công nhưng cá bị mất | Cá trở thành vật phẩm thế giới cạnh người chơi, có thể nhặt lại và được lưu bằng hệ thống tài nguyên hiện có | `GameScene.js` |
| Phím E ở vị trí chồng tương tác | Hiển thị uống nước thác nhưng có thể nấu ăn trước; trạng thái sưởi ấm che thao tác lấy nước | Thứ tự xử lý khớp ưu tiên lời nhắc; hành động khả dụng được ưu tiên hơn trạng thái thụ động | `InteractionController.js` |
| Nhặt đồ sau đổi phím | Vẫn nhận phím E cũ do đường xử lý dự phòng ghi cứng | Tài nguyên và vật trôi chỉ nhận action đã bind, tiêu thụ một lần bấm | `ResourceManager.js`, `DebrisManager.js` |
| Cài đặt lưu bị hỏng | Chuỗi/null/mảng lọt vào thông số render; binding sai kiểu có thể làm lỗi input; âm lượng nhạc không clamp | Khôi phục mặc định theo từng trường/action, giữ binding hợp lệ, chuẩn hóa số hữu hạn và giới hạn âm lượng nhạc 0–1 | `SettingsManager.js` |
| Hủy engine và điều khiển | Engine bỏ input/audio trước khi scene dọn dẹp; listener phím/chuột còn gắn sau hủy | Dọn scene trước các phụ thuộc; tháo listener khỏi window/document/canvas; gọi destroy nhiều lần an toàn | `Engine.js`, `InputManager.js` |

Không cần nâng phiên bản bản lưu: cá rơi dùng cùng danh sách `resources`, rương bị từ chối vẫn còn trong thế giới, các trường cài đặt giữ nguyên tên.

## Đánh giá các nhóm tính năng hiện có

| Nhóm | Nhận xét từ mã và kiểm thử | Việc nên làm tiếp |
|---|---|---|
| Vòng chơi và Campaign | Có mục tiêu, unlock công nghệ, ghi nhận khám phá sớm, ghim tiến trình và hai tuyến thoát đảo | Đo trải nghiệm 30 phút đầu và các đoạn người chơi không biết làm gì tiếp |
| Túi đồ/chế tạo | Có container dùng chung, rollback, ghép chồng, chế tạo từ rương được cho phép; Classic đã đồng bộ thêm các thao tác thưởng | Chế tạo nhiều lượt, chọn số lượng chuyển đồ, giảm số lần bấm |
| Căn cứ/sản xuất | Có nền/tường/mái/cửa/giường, an toàn hồi sinh, nhiên liệu, hàng đợi, chặn kho đầu ra đầy | Hiện trạng thái trạm từ xa và chọn chính xác trạm muốn xếp hàng |
| Lưu/khôi phục | Có IndexedDB, latest/previous/checkpoint, nhập/xuất, rollback lỗi ghi và kiểm tra dữ liệu lồng nhau | Kiểm thử trình duyệt thứ hai và trường hợp người dùng xóa/hạn chế bộ nhớ |
| Khám phá/hoạt động | Có bản đồ đã khám phá, marker, mỏ, xác tàu, khảo sát, đàn cá và kiện hàng sau bão | Đặt tên marker, chỉ dẫn đến marker đã chọn và checklist chuyến đi |
| Sinh tồn/chiến đấu | Có oxy, lạnh/ướt, thời tiết, giấc ngủ, đòn đánh theo keyframe và đạn có va chạm | Đo tỷ lệ chết theo nguyên nhân trước khi sửa giá trị cân bằng |
| Đồ họa/âm thanh | Có preset chất lượng, giảm chuyển động, shadow/contact shadow, LOD, xử lý màu, âm thanh file và credits | Đo tải máy yếu, FPS thấp nhất và bộ nhớ khi đổi thế giới nhiều lần |
| Kiến trúc/tài liệu | Build chạy được; đã có nhiều kiểm thử chức năng, nhưng ba controller chính còn rất lớn và một số tài liệu mô tả bản cũ | Tách trách nhiệm có kiểm thử bảo vệ, đồng bộ tài liệu theo runtime |

## Đề xuất cập nhật theo thứ tự ưu tiên

### P1 — Thuận tiện cho vòng chơi hiện có

1. **Chế tạo theo số lượng 1 / 5 / tối đa.** Tính cả nguyên liệu từ rương được cho phép, chỗ chứa thành phẩm và số lượt trống trong hàng đợi. Với trạm sản xuất, hiển thị rõ trạm đích và tổng nhiên liệu tối thiểu. Nghiệm thu: số lượng hiển thị khớp lượng thực nhận; bấm nhanh không nhân đôi hoặc làm mất đồ; reload giữ từng job.
2. **Bảng trạng thái căn cứ.** Hiện các trạm đang xử lý, hết nhiên liệu, kho đầy và số thành phẩm chờ nhận; chỉ thông báo khi trạng thái đổi. Dùng trạng thái `jobs`, `fuelSeconds` và container hiện có. Nghiệm thu: không spam theo từng frame, không tự tiến thời gian khi đóng game hoặc ẩn tab.
3. **Marker có tên và điểm đến đang chọn.** Đổi “Điểm 1” thành “Mỏ sắt”, “Bến cá”…; chọn một điểm để hiện hướng/khoảng cách trên HUD. Giữ giới hạn 20 dấu và yêu cầu đã khám phá. Nghiệm thu: tên và điểm chọn sống qua reload, bỏ dấu đang chọn không lỗi HUD, không lộ POI chưa khám phá.
4. **Checklist chuyến thám hiểm.** Trước khi đi mỏ/trạm/xác tàu, hiển thị dụng cụ, nước, thức ăn và vật tư còn thiếu dựa trên mục tiêu đã biết. Bổ sung hướng dẫn cho hành trình, tận dụng bảng điều kiện khởi hành đã có cho hai kết thúc. Nghiệm thu: cập nhật theo đồ thực có, không tiêu vật tư khi chỉ xem, không tiết lộ nội dung chưa mở.

### P2 — Tăng quyết định và khám phá

5. **Dự báo tại trạm khí tượng sau sửa chữa.** Cho xem dự báo cơn mưa/bão sắp tới từ chính trạng thái mô phỏng để lên lịch lặn, trồng cây và châm nhiên liệu. Tránh thông tin giả không khớp `WeatherSystem`. Nghiệm thu: dự báo nhất quán với sự kiện thực và lưu/tải.
6. **Các chuyến khám phá phụ có phần thưởng riêng.** Một số điểm khảo sát/di vật có câu đố hoặc lựa chọn ngắn; phần thưởng cosmetic hay tiện ích nhỏ, không bắt buộc cày để kết thúc. Tận dụng nhật ký và side quest sẵn có. Nghiệm thu: thưởng nhận đúng một lần, túi đầy giữ thưởng, không chặn tiến trình chính.

### P0 về nghiệm thu — Trước khi tuyên bố Campaign hoàn thiện

7. **Chơi thử với người mới và đo nhịp độ.** Ghi thời gian đến nước đầu tiên, mái trú, công cụ, chương tiếp theo; số lần mở bản đồ mà vẫn lạc; nguyên nhân chết; thời gian chỉ thu gom lặp lại. Sử dụng quy trình `playtest-protocol.vi.md`. Chưa có bằng chứng mới trong đợt này để xác nhận 8–12 giờ hoặc 5–7 phiên.

## Nợ kỹ thuật và tài liệu

- **Bundle đầu vào:** build hiện tạo một JS chính khoảng **732,53 kB**, gzip **216,85 kB**, có cảnh báo chunk >500 kB. Toàn bộ `dist/` khoảng **25,54 MB**, không đồng nghĩa tải tất cả ngay lúc mở game. Nên đo waterfall trên mạng chậm rồi mới tách `GameScene`/Campaign và thư viện glTF; giữ tài nguyên theo chế độ.
- **Controller quá lớn:** `GameScene`, `CampaignController`, `CampaignUI` gom nhiều trách nhiệm. Tách lần lượt tương tác/thưởng, trình bày HUD và các hoạt động; tránh viết lại toàn bộ khi chưa có hồi quy tương đương.
- **Lifecycle của engine:** đã sửa thứ tự hủy và tháo listener input, có kiểm thử gọi destroy hai lần và tạo InputManager mới trên cùng các event target. Kiểm thử trình duyệt bổ sung hủy một GameScene thật sau chuỗi nhận thưởng. Chưa coi đây là bằng chứng đo toàn bộ bộ nhớ/GPU qua nhiều giờ hoặc WebGL context loss.
- **Tài liệu lịch sử:** `FEATURE_CHECKLIST.md` vẫn mô tả camera góc ba, âm thanh procedural, localStorage/60 giây và “chưa có key rebinding/shadow maps”; các chi tiết này không còn phản ánh runtime hiện tại. Đã đánh dấu tài liệu này là bản lịch sử và liên kết sang README/tài liệu Campaign.
- **Môi trường kiểm thử:** `npx playwright test` mặc định chưa chạy được vì thiếu Chromium headless shell mà phiên bản Playwright yêu cầu. Chrome có sẵn chạy được bằng biến môi trường bên dưới. Không đổi mặc định cho người dùng/CI chỉ để che việc thiếu binary trên máy hiện tại.

## Bằng chứng kiểm tra

- Môi trường: Windows, Node **24.14.0**, Playwright **1.63.0**, Chrome **155.0.8059.84**, cấu hình GPU native/D3D11. Kết quả trình duyệt là trên Chrome, chưa đại diện Firefox/Safari hay thiết bị di động.
- Trước sửa: **280/280** kiểm thử Node đạt; production build đạt. Các kiểm thử bổ sung tái hiện lỗi túi đầy/cài đặt trước khi sửa (`.cache/audit-reproductions.log`) và lỗi ưu tiên tương tác/đổi phím (`.cache/audit-interaction-reproductions.log`).
- Sau sửa toàn bộ: **298/298** kiểm thử Node đạt, 153,511 giây; log `.cache/audit-unit-complete.log`. Bao gồm hai kiểm thử lifecycle bổ sung sau lượt 296/296 trước đó.
- Đang chờ kết quả toàn bộ 50 tình huống trình duyệt. Lượt chạy lại trọng tâm **3/3 đạt trong 52,2 giây** (`.cache/audit-browser-followup.log`), gồm cửa/công trình, cài đặt hỏng và chuỗi phần thưởng Classic/save/reload/đổi phím/hủy GameScene thật.
- Hai tình huống trong lượt toàn bộ cần chạy lại: kiểm thử cửa bị Vite reload giữa lần bấm (log ghi DOM bị tháo và điều hướng lại); kiểm thử mới của Classic đọc trạng thái trước khi scene khởi tạo xong sau reload. Đã thêm điều kiện chờ `activeSceneName === 'Game'` và inventory controller sẵn sàng vào kiểm thử. Cả hai đã đạt trong lượt chạy lại khi mã ổn định; không coi các lần bị gián đoạn là đã đạt.
- Build sau sửa đạt: `index-B-oQTrm9.js`; log `.cache/audit-build-final.log`.
- Kiểm tra trọng tâm mới: cooking không mất đồ và không lộ trạng thái trung gian; ghép chồng nước; bốn loại thưởng rương; cá rơi không nhân đôi; binding hỏng; phím cũ không nhặt đồ. Kiểm thử trình duyệt mới dùng phím thật để nấu/lấy nước/mở rương/nhặt cá và save/reload thật qua IndexedDB. Phần setup dùng fixture để cô lập dung lượng túi.

Lệnh lặp lại trên PowerShell với Chrome có sẵn:

```powershell
npm test
npm run build
$env:PLAYWRIGHT_CHANNEL = 'chrome'
$env:PLAYWRIGHT_GPU = 'native'
npm run test:browser
```

Để dùng cấu hình Playwright mặc định trên máy khác, cài đúng browser của phiên bản Playwright bằng `npx playwright install chromium`.
