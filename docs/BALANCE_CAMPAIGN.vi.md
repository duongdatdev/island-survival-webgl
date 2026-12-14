# Cân bằng Campaign — 22/10/2026

Đợt đầu tập trung vào kinh tế thức ăn: tạo nhiều cách sinh tồn có ích, sau đó cho người chơi dành thời gian khám phá và làm nhiệm vụ. Các giá trị là giả thuyết thiết kế đã kiểm tra bằng mô phỏng; chưa phải kết quả playtest người chơi mới. Classic tiếp tục dùng bộ chỉ số trong [BALANCE.md](BALANCE.md).

Đợt tiếp theo cân bằng các thanh theo diện tích và tuyến tiếp tế: [VITALS_BALANCE.vi.md](VITALS_BALANCE.vi.md). Ngân sách bên dưới đã cập nhật theo tốc độ đói/khát mới.

## Tham khảo game khác

- [Valheim, FAQ chính thức](https://www.valheimgame.com/faq/): thức ăn quyết định sức khỏe và thể lực, không bắt buộc chỉ để tránh chết đói. Bài học áp dụng: chuẩn bị thức ăn tốt phải mang lại lợi ích rõ. Ở đây tăng hiệu quả mang theo của đồ hun khói; chưa thêm hệ thống tăng chỉ số tối đa như Valheim.
- [Raft, trang chính thức](https://www.raft-game.com/): thu thập vật trôi để sống sót và mở rộng bè. Bài học áp dụng: đầu tư căn cứ phải giảm việc kiếm ăn lặp lại, nhưng vẫn có lý do câu cá và khám phá.
- [Minecraft, giải thích chính thức](https://www.minecraft.net/en-us/article/what-minecraft): độ khó tác động lên sinh vật, sát thương, đói và hồi máu. Bài học áp dụng: đánh giá kinh tế theo từng độ khó; không tăng đồng loạt mọi áp lực để kéo dài game.

Đây là suy luận thiết kế từ các nguyên tắc trên, không sao chép thông số của các game tham khảo.

## Vấn đề và điều chỉnh đã áp dụng

| Cơ chế | Trước | Sau | Mục đích |
| --- | --- | --- | --- |
| Bẫy cá | 1 cá / 5 phút | 1 cá / 10 phút | Một bẫy đủ duy trì Standard sau khi nấu, có phần dự phòng nhỏ |
| Cà rốt | 30 phút / 3 củ | 15 phút / 3 củ | Có nguồn dự trữ chủ động đáng đầu tư |
| Một lần tưới | 10 phút sinh trưởng | 15 phút sinh trưởng | Một nước đủ một vụ cà rốt trong thời tiết khô; thảo dược vẫn cần hai lần tưới |
| Đồ hun khói | +55 đói | +70 đói | Bù chi phí giàn hun, nhiên liệu và thời gian; tiết kiệm chỗ cho chuyến đi xa |
| Cá biển lớn ở lửa trại | 1 bữa, 10 giây nhiên liệu | 2 bữa, 20 giây nhiên liệu | Cá lớn có giá trị hơn cá thường ở cả hai cách chế biến |

Hun khói cá lớn vẫn cho hai phần; thời gian và giá chế tạo giữ theo công thức hiện hành. Không thay đổi công thức, cấp công nghệ hay vật phẩm nhiệm vụ.

## Ngân sách Standard

Khi không chạy, đói giảm khoảng 3,33 điểm/phút, khát giảm 5 điểm/phút; từ đầy đến cạn lần lượt 30 và 20 phút. Sau 5 phút chưa ăn uống còn khoảng 83,3 đói và 75 khát. Một ngày Campaign dài 30 phút. Khi chạy, tốc độ mất đói nhân 1,15 và mất khát nhân 1,25.

| Nguồn | Sản lượng thực phẩm chín | Nhu cầu đói được đáp ứng |
| --- | --- | --- |
| Một bẫy cá | 40 điểm / 10 phút | 120% Standard, 200% Relaxed, khoảng 86% Harsh |
| Một luống cà rốt, đủ nước, nấu cả ba củ | 120 điểm / 15 phút | 240% Standard, 400% Relaxed, khoảng 171% Harsh |
| Một bữa hun khói | 70 điểm | 21 phút Standard khi không chạy, so với 12 phút của bữa thường |

Các tỷ lệ là công suất ổn định, chưa trừ thời gian xây, chờ vụ đầu, vận chuyển, nhiên liệu, giới hạn kho hay thức ăn bị lãng phí khi ăn gần đầy. Cà rốt sống chỉ cho tổng 45 điểm/vụ: nấu ăn vẫn có ích. Thu hoạch trả lại một hạt giống, không tự nhân số luống.

## Lưu game và kiểm chứng

Áp dụng cho Campaign mới và đang chơi. Lượt hun khói đã xếp hàng giữ thời gian đã lưu. Cà rốt cũ có tiến độ từ 15 phút trở lên được thu hoạch; cập nhật không kéo lùi tiến độ hoặc tự cộng nước. Tiến độ bẫy cũ được giữ, tính phần còn lại theo chu kỳ 10 phút.

Kiểm tra tự động: sản lượng bẫy theo thời gian, tỷ lệ cung/cầu, tưới một nước cho một vụ, thu hoạch khi đầy túi, nấu cá lớn với giới hạn nhiên liệu/chỗ trống, và cây từ save cũ. Browser regression kiểm tra trồng/tưới/thu hoạch, hun khói, bẫy và lưu lại qua bảng tương tác.

Playtest tiếp theo nên đo trên người chơi mới ở Standard:

- 5 phút đầu: có hiểu nguồn nước, nhặt vật liệu và đặt được ít nhất một công trình sinh tồn không?
- 15–30 phút: đã có nguồn ăn ổn định chưa; thời gian lo ăn uống có chiếm quá khoảng 25% phiên chơi không?
- Một chuyến đi 10 phút: hai bữa thường và hai nước có đủ, có lý do mang đồ hun khói không?
- Sau lần chết đầu: có lấy lại đồ và tiếp tục tiến trình được không?
- Nếu bẫy vẫn lấn át trồng trọt/câu cá, đo số bẫy thực tế trước khi thêm mồi hay giới hạn mới.

Các ngưỡng trên là tiêu chí thử nghiệm đề xuất. Chưa có đủ dữ liệu để xác nhận mục tiêu 8–12 giờ Campaign, thay đổi sát thương, hay tăng chi phí nhiệm vụ cuối chỉ để kéo dài thời lượng.
