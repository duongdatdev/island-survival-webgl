import fs from 'node:fs';
import path from 'node:path';
const dir=path.dirname(new URL(import.meta.url).pathname.replace(/^\/(.:)/,'$1'));
const ucRows=[
['17','UC17','Vận hành trạm sản xuất','Người chơi','Tạo lượt sản xuất, bổ sung nhiên liệu, theo dõi hàng đợi, nhận thành phẩm hoặc hủy lượt chưa hoàn thành.'],
['18','UC18','Quản lý rương lưu trữ','Người chơi','Cất, lấy vật phẩm và cho phép hoặc tắt chia sẻ nguyên liệu với hệ thống chế tạo.'],
['19','UC19','Theo dõi tiến trình Campaign','Người chơi','Xem nhật ký, mục tiêu theo chương, bản đồ khám phá và ghim mục tiêu được hỗ trợ.'],
['20','UC20','Trồng và thu hoạch cây','Người chơi','Gieo hạt, bổ sung nước và thu hoạch khi cây trưởng thành.'],
['21','UC21','Ngủ qua đêm','Người chơi','Ngủ đến sáng khi đáp ứng điều kiện an toàn, trú ẩn và trạng thái sinh tồn.'],
['22','UC22','Hồi sinh và thu hồi túi đồ','Người chơi','Hồi sinh trong Campaign; tìm và lấy lại vật phẩm bị rơi tùy thiết lập độ khó.'],
['23','UC23','Sửa thiết bị Campaign','Người chơi','Khôi phục bảng điều khiển trạm khí tượng và sửa radio, máy phát phục vụ tuyến cứu hộ.'],
['24','UC24','Nhập và xuất bản lưu','Người chơi','Xuất bản sao thế giới hoặc nhập tệp hợp lệ để phục hồi thành một thế giới riêng.']
];
const specs=[];
function spec(id,title,description,pre,flow,alternatives,post,interaction){specs.push({id,title,description,pre,flow,alternatives,post,interaction});}
spec('UC02','Tiếp tục trò chơi đã lưu',
'Người chơi mở lại một thế giới đã có tiến trình. Hệ thống kiểm tra snapshot, chế độ và phiên bản bộ sinh trước khi khôi phục; đây là luồng tiếp tục của UC02, tách khỏi thao tác tạo, đổi tên và xóa của UC01.',
['Người chơi đang ở màn hình quản lý thế giới.','Thế giới chưa bị xóa và có dữ liệu tiến trình hoặc bản phục hồi có thể kiểm tra.'],
['Người chơi chọn thế giới và yêu cầu tiếp tục.','Hệ thống đọc metadata, kiểm tra snapshot và xác định chế độ cùng generatorVersion.','Hệ thống tái tạo đảo theo seed, khôi phục nhân vật, vật phẩm và trạng thái thế giới.','Với Campaign, hệ thống khôi phục thêm căn cứ, sản xuất, tiến trình chương và tuyến kết thúc.','Hệ thống mở màn chơi và thông báo nếu đã dùng bản phục hồi.'],
['Snapshot gần nhất lỗi: thử previous hoặc checkpoint hợp lệ và cảnh báo có thể mất phần tiến trình mới.','Không có bản hợp lệ: dừng tải, giữ dữ liệu gốc; cho phép xuất dữ liệu để phục hồi qua UC24.','Thử lại sau thất bại của thử thách Campaign: sử dụng checkpoint theo UC13, không tạo thế giới mới.'],
'Thành công: phiên chơi khôi phục từ dữ liệu hợp lệ. Thất bại: không vào phiên có dữ liệu hỏng, không ghi đè dữ liệu chưa xác minh.',
[['Chọn tiếp tục thế giới.','Đọc và kiểm tra metadata, snapshot.'],['Tiếp tục khi có cảnh báo phục hồi.','Khôi phục bản hợp lệ và nêu giới hạn tiến trình.'],['Bắt đầu chơi hoặc xử lý lỗi.','Mở phiên hợp lệ hoặc giữ dữ liệu để sao lưu.']]);
spec('UC03','Lưu tiến trình trò chơi',
'Use Case ghi nhận trạng thái thế giới để phục vụ UC02. Việc ghi được kích hoạt qua luồng lưu của trò chơi, chu kỳ tự lưu hoặc mốc tiến trình; tự lưu là hành vi nội bộ, không tạo thêm tác nhân ngoài.',
['Có thế giới đang hoạt động và trạng thái có thể chụp snapshot.','Kho lưu trữ cục bộ đã được khởi tạo.'],
['Người chơi thực hiện thao tác dẫn tới yêu cầu lưu hoặc tiếp tục chơi đến thời điểm tự lưu.','Hệ thống chụp snapshot của nhân vật, Inventory, môi trường và dữ liệu theo chế độ.','Hệ thống mã hóa, kiểm tra dữ liệu và gửi yêu cầu ghi vào WorldRepository.','Hệ thống duy trì latest, previous; ghi checkpoint khi luồng nghiệp vụ yêu cầu.','Chỉ sau khi ghi hoàn tất, hệ thống báo lưu thành công.'],
['Không ghi được IndexedDB: báo chưa lưu, giữ phiên hiện tại và cho phép thử lại.','Khởi hành Campaign: checkpoint và chuyến đi phải được lưu theo UC13; lỗi ghi chặn khởi hành hoặc hoàn vật tư theo thời điểm lỗi.','Trang bị ẩn hoặc rời trang: hệ thống yêu cầu lưu; không coi việc phát yêu cầu là bằng chứng đã ghi thành công.'],
'Thành công: có snapshot đã ghi để tiếp tục. Thất bại: không thông báo lưu thành công; người chơi có thể thử lại hoặc dùng UC24 để giữ bản sao khi phù hợp.',
[['Thực hiện thao tác cần lưu.','Chụp, kiểm tra và chuẩn bị snapshot.'],['Chờ phản hồi lưu.','Ghi dữ liệu và trả kết quả thực tế.'],['Thử lưu lại khi có lỗi.','Giữ phiên hiện tại; cập nhật trạng thái khi ghi thành công.']]);
spec('UC08','Xây dựng công trình và căn cứ',
'Người chơi đặt công trình hỗ trợ trong Classic và các cấu kiện căn cứ, rương, luống trồng, giường hoặc trạm trong Campaign. Việc vận hành từng công trình sau khi đặt thuộc UC17, UC18, UC20 hoặc UC21.',
['Người chơi đang trong phiên cho phép xây dựng.','Có vật phẩm công trình và đáp ứng công nghệ, giới hạn của loại công trình tương ứng.'],
['Người chơi chọn công trình từ Hotbar hoặc bảng xây dựng.','Hệ thống hiển thị bản xem trước và kiểm tra vị trí, va chạm, nền hoặc liên kết cấu kiện.','Người chơi điều chỉnh vị trí, hướng và xác nhận đặt.','Hệ thống kiểm tra lại điều kiện và chỉ tạo công trình sau khi trừ vật phẩm thành công.','Hệ thống cập nhật mô hình, va chạm và trạng thái công trình; Campaign yêu cầu lưu mốc.'],
['Vị trí không hợp lệ hoặc thiếu vật phẩm: từ chối; không tạo công trình và không làm mất vật tư.','Hủy xem trước: kết thúc thao tác mà không trừ vật phẩm.','Tháo dỡ trong Campaign: kiểm tra điều kiện và chỗ nhận vật tư hoàn trả trước khi xóa công trình.'],
'Thành công: công trình và Inventory được cập nhật nhất quán. Thất bại: giữ nguyên vật phẩm và cấu trúc đang tồn tại.',
[['Chọn và điều chỉnh công trình.','Hiển thị bản xem trước, báo vị trí hợp lệ.'],['Xác nhận đặt.','Kiểm tra lại, trừ vật phẩm rồi tạo công trình.'],['Sử dụng hoặc yêu cầu tháo dỡ.','Mở chức năng tương ứng hoặc kiểm tra điều kiện tháo dỡ.']]);
spec('UC17','Vận hành trạm sản xuất',
'Người chơi tạo và quản lý lượt sản xuất tại trạm Campaign. Khác với chế tạo tức thời của UC07, nguyên liệu được chuyển thành job, sau đó thành phẩm được đưa vào kho đầu ra của trạm.',
['Đang chơi Campaign và đứng gần trạm phù hợp.','Công thức đã mở khóa và trạm còn chỗ trong hàng đợi.'],
['Người chơi chọn công thức tại trạm; hệ thống hiển thị nguyên liệu và yêu cầu.','Hệ thống kiểm tra công nghệ, bản thiết kế, trạm, nguồn nguyên liệu và hàng đợi.','Nếu hợp lệ, hệ thống trừ nguyên liệu bằng giao dịch và tạo job trong hàng đợi.','Hệ thống xử lý theo thời gian mô phỏng khi có nhiên liệu và kho đầu ra còn chỗ.','Khi hoàn thành, hệ thống chuyển thành phẩm vào kho trạm và cập nhật tiến trình.','Người chơi lấy thành phẩm; hệ thống chuyển theo sức chứa túi và giữ phần dư tại trạm.'],
['Thiếu nguyên liệu, sai trạm hoặc hàng đợi đầy: không tạo job và không trừ vật tư.','Chưa có nhiên liệu hoặc đầu ra đầy: job giữ trạng thái chờ; bổ sung nhiên liệu hoặc lấy bớt đầu ra để tiếp tục. Đây không phải điều kiện bắt buộc để tạo job ban đầu.','Hủy job chưa hoàn thành: chỉ xóa job khi hoàn nguyên liệu vào túi được; túi đầy thì giữ job.','Thiếu nhiên liệu khi đang xử lý: giữ tiến độ; không sinh thêm sản phẩm cho tới khi đủ điều kiện.'],
'Thành công: job, nhiên liệu, nguyên liệu và đầu ra phản ánh đúng giai đoạn sản xuất. Từ chối giao dịch: giữ dữ liệu liên quan; không làm mất nguyên liệu hoặc thành phẩm.',
[['Chọn công thức và tạo lượt.','Kiểm tra điều kiện, trừ nguyên liệu và thêm job.'],['Bổ sung nhiên liệu hoặc hủy lượt.','Tiếp tục xử lý hoặc hoàn nguyên liệu khi đủ chỗ.'],['Lấy thành phẩm.','Chuyển theo sức chứa, giữ phần dư trong kho trạm.']]);
spec('UC18','Quản lý rương lưu trữ',
'Người chơi cất và lấy vật phẩm trong rương Campaign, đồng thời quyết định rương có được dùng làm nguồn nguyên liệu chế tạo hay không. Rương lưu trữ khác với rương kho báu của UC05.',
['Đang chơi Campaign và có thể tương tác với rương lưu trữ.','Rương và Inventory đã được khởi tạo.'],
['Người chơi mở giao diện rương.','Hệ thống hiển thị vật phẩm ở rương, túi và trạng thái chia sẻ nguyên liệu.','Người chơi chọn cất hoặc lấy một loại vật phẩm.','Hệ thống chuyển lượng vật phẩm mà nơi nhận có thể chứa; phần chưa chuyển giữ ở nguồn.','Người chơi bật hoặc tắt chia sẻ nguyên liệu; hệ thống cập nhật quyền dùng rương cho chế tạo trong phạm vi hỗ trợ.'],
['Nơi nhận đầy: không chuyển thêm và thông báo số lượng còn tại nguồn.','Chỉ chuyển được một phần: cập nhật số thực chuyển, không xóa phần dư.','Tắt chia sẻ hoặc ngoài phạm vi: hệ thống chế tạo không dùng nguyên liệu từ rương đó.'],
'Vật phẩm được bảo toàn giữa túi và rương; quyền chia sẻ phản ánh lựa chọn của người chơi.',
[['Mở rương.','Hiển thị hai kho và quyền chia sẻ.'],['Cất hoặc lấy vật phẩm.','Chuyển theo sức chứa và giữ phần dư.'],['Đổi quyền chia sẻ nguyên liệu.','Cập nhật nguồn nguyên liệu chế tạo được phép.']]);
spec('UC19','Theo dõi tiến trình Campaign',
'Người chơi xem nhật ký, mục tiêu theo chương và bản đồ khám phá để định hướng các hoạt động Campaign. Tiến trình được cập nhật từ sự kiện gameplay; việc mở giao diện không tự hoàn thành mục tiêu.',
['Đang chơi Campaign.','Dữ liệu chương, nhật ký và khám phá đã được khởi tạo.'],
['Người chơi mở nhật ký, mục tiêu hoặc bản đồ.','Hệ thống hiển thị chương hiện tại, mục tiêu đạt và chưa đạt cùng dữ liệu đã khám phá.','Người chơi chọn mục tiêu hoặc tài liệu để xem chi tiết, ghim mục tiêu khi chức năng cho phép.','Người chơi quay lại gameplay và thực hiện hoạt động tương ứng.','Hệ thống cập nhật tiến trình từ sự kiện hợp lệ và mở nội dung tiếp theo khi đủ điều kiện.'],
['Chưa khám phá hoặc chưa tìm được tài liệu: chỉ hiển thị thông tin đã có.','Mục tiêu chưa đạt: giữ trạng thái đang thực hiện và chỉ ra yêu cầu tương ứng.','Chọn lại mục tiêu đã hoàn tất: xem kết quả; không cấp lại tiến trình hoặc phần thưởng.'],
'Người chơi có thông tin định hướng hiện tại; tiến trình chỉ thay đổi theo điều kiện gameplay được xác nhận.',
[['Mở nhật ký hoặc bản đồ.','Hiển thị dữ liệu đã khám phá và tiến trình chương.'],['Chọn hoặc ghim mục tiêu.','Hiển thị hướng dẫn và trạng thái hỗ trợ.'],['Thực hiện hoạt động trong thế giới.','Đối chiếu sự kiện; cập nhật mốc khi đủ điều kiện.']]);
spec('UC20','Trồng và thu hoạch cây',
'Người chơi gieo hạt tại luống Campaign, cung cấp nước và thu hoạch thực phẩm hoặc thảo dược khi cây trưởng thành.',
['Đang chơi Campaign và tương tác được với luống trồng.','Có hạt giống phù hợp khi yêu cầu gieo; có nước khi yêu cầu tưới.'],
['Người chơi chọn gieo hạt vào luống trống.','Hệ thống kiểm tra và trừ hạt, tạo trạng thái cây.','Người chơi tưới; hệ thống cập nhật lượng nước. Mưa có thể hỗ trợ cây ngoài mái che.','Hệ thống tăng trưởng cây theo thời gian mô phỏng khi đủ nước.','Người chơi yêu cầu thu hoạch cây trưởng thành.','Hệ thống kiểm tra sức chứa toàn bộ sản phẩm và hạt trả lại, giao vật phẩm rồi làm trống luống.'],
['Luống đã có cây hoặc thiếu hạt: không gieo và không trừ vật tư.','Cây thiếu nước: giữ cây và chờ điều kiện tăng trưởng.','Cây chưa chín hoặc túi không đủ chỗ nhận toàn bộ: từ chối thu hoạch, giữ nguyên cây.'],
'Thành công: trạng thái cây, hạt, nước và sản phẩm cập nhật nhất quán. Thất bại: không làm mất cây hoặc vật tư của thao tác bị từ chối.',
[['Gieo và tưới cây.','Kiểm tra vật tư, cập nhật cây và nước.'],['Chờ cây phát triển.','Mô phỏng tăng trưởng khi đủ nước.'],['Thu hoạch.','Giao đủ đầu ra rồi làm trống luống; từ chối khi túi đầy.']]);
spec('UC21','Ngủ qua đêm',
'Người chơi ngủ đến sáng khi đủ điều kiện trú ẩn và an toàn. Thời tiết, sản xuất và các tác động sinh tồn vẫn tiến triển theo thời gian được mô phỏng.',
['Đang ở ban đêm, dưới mái trú ẩn và trên nền khô.','Không trong hoạt động cản trở ngủ; đủ ấm, khô, thức ăn và nước; không có sinh vật nguy hiểm quá gần.'],
['Người chơi yêu cầu ngủ từ công trình hỗ trợ.','Hệ thống kiểm tra điều kiện và tính thời gian tới sáng cùng chi phí đói, khát.','Nếu hợp lệ, hệ thống tiến thời gian theo bước mô phỏng và cập nhật môi trường, sản xuất, chỉ số sinh tồn.','Khi tới sáng, hệ thống đánh thức, cập nhật số đêm sống sót và yêu cầu lưu mốc.'],
['Điều kiện chưa đạt: từ chối và hiển thị nguyên nhân cụ thể.','Nhân vật chết trong lúc mô phỏng: ngừng ngủ và xử lý UC22 trong Campaign.','Lưu mốc lỗi: báo chưa lưu; không mặc định thao tác ghi đã thành công.'],
'Ngủ thành công: thời gian tới sáng và các hệ thống đã cập nhật. Bị từ chối: không tiến thời gian ngủ.',
[['Yêu cầu ngủ.','Kiểm tra an toàn, môi trường và chỉ số.'],['Bắt đầu ngủ khi được phép.','Mô phỏng thời gian cùng các tác động.'],['Tiếp tục sau khi thức dậy.','Cập nhật trạng thái và yêu cầu lưu mốc.']]);
spec('UC22','Hồi sinh và thu hồi túi đồ',
'Khi nhân vật chết trong Campaign, hệ thống đưa nhân vật về vị trí hồi sinh an toàn. Vật phẩm có thể rơi thành túi tùy độ khó; người chơi có thể tìm và lấy lại.',
['Đang chơi Campaign và nhân vật hết máu.','Đã có điểm xuất phát; giường hồi sinh có thể được chọn trước đó.'],
['Nhân vật hết máu; hệ thống hủy các hoạt động đang thực hiện.','Theo độ khó, hệ thống chuyển vật phẩm phải rơi sang túi đồ tại vị trí chết.','Hệ thống tìm vị trí an toàn gần giường đã chọn hoặc điểm xuất phát; khôi phục trạng thái nhân vật theo quy tắc hồi sinh.','Người chơi xem vị trí túi trên bản đồ và quay lại tương tác.','Hệ thống chuyển vật phẩm theo sức chứa túi nhân vật và giữ lại phần chưa lấy.'],
['Không có giường hợp lệ hoặc vị trí bị cản: tìm điểm an toàn dự phòng.','Độ khó không làm rơi đồ hoặc không có vật phẩm phải rơi: hồi sinh mà không tạo túi trống.','Inventory đầy: phần chưa nhận vẫn ở túi rơi, không bị xóa.'],
'Nhân vật tiếp tục ở vị trí an toàn; vật phẩm được giữ theo thiết lập độ khó và khả năng thu hồi thực tế.',
[['Nhân vật chết trong Campaign.','Xử lý vật phẩm rơi và tìm điểm hồi sinh.'],['Tiếp tục từ điểm nghỉ.','Khôi phục các chỉ số theo quy tắc.'],['Quay lại lấy túi đồ.','Chuyển theo sức chứa; bảo toàn phần dư.']]);
spec('UC23','Sửa thiết bị Campaign',
'Người chơi khôi phục thiết bị phục vụ tiến trình Campaign. Bảng điều khiển trạm khí tượng yêu cầu lắp vật tư và giải mạch; tháp tín hiệu yêu cầu sửa radio, máy phát để đáp ứng tuyến cứu hộ của UC13.',
['Đang chơi Campaign, tiếp cận được giao diện hoặc vị trí thiết bị tương ứng.','Đáp ứng các điều kiện tiến trình của thiết bị; tháp yêu cầu công nghệ cấp 3 và tọa độ đảo.'],
['Người chơi chọn thiết bị và yêu cầu sửa.','Hệ thống xác định loại thiết bị, trạng thái đã sửa, điều kiện tiếp cận và vật tư.','Với trạm khí tượng, hệ thống nhận vật tư lắp mạch một lần; người chơi xoay đầu nối và thử mạch.','Khi mạch nối đúng nguồn và cảm biến, hệ thống ghi nhận bảng điều khiển hoạt động và cập nhật tiến trình.','Với tháp tín hiệu, hệ thống giao dịch trừ radio, pin, dây đồng và thỏi sắt; chỉ sau giao dịch thành công mới đánh dấu đã sửa.','Hệ thống cập nhật điều kiện liên quan và yêu cầu lưu mốc. Sửa tháp chưa đồng nghĩa đủ toàn bộ điều kiện khởi hành.'],
['Thiếu tiến trình hoặc vật tư: từ chối thao tác, không trừ thêm vật tư.','Vật tư mạch đã lắp: không thu lại chi phí lắp khi người chơi chỉnh hoặc thử mạch tiếp.','Mạch chưa đạt: thông báo trạng thái để chỉnh tiếp; giữ vật tư đã lắp.','Tháp đã sửa: không thực hiện lại giao dịch. Lỗi lưu mốc: báo chưa ghi, cho phép xử lý lưu lại.'],
'Thành công: đúng thiết bị được khôi phục và tiến trình liên quan cập nhật. Thao tác từ chối không làm mất vật tư; điều kiện tuyến cứu hộ vẫn được UC13 kiểm tra riêng.',
[['Chọn sửa thiết bị.','Kiểm tra điều kiện và chi phí theo loại.'],['Lắp, chỉnh mạch hoặc sửa tháp.','Thực hiện giao dịch; kiểm tra kết quả thiết bị.'],['Theo dõi trạng thái.','Cập nhật tiến trình và yêu cầu lưu mốc.']]);
spec('UC24','Nhập và xuất bản lưu',
'Người chơi giữ bản sao dữ liệu thế giới bằng tệp và nhập bản sao hợp lệ để phục hồi. Tệp xuất dữ liệu hỏng phục vụ phục hồi thủ công không được mặc định coi là bản chơi có thể nhập lại.',
['Người chơi đang ở màn hình quản lý thế giới.','Có thế giới cần xuất hoặc tệp bản lưu cần nhập.'],
['Người chơi chọn xuất bản sao một thế giới.','Hệ thống đọc dữ liệu và cung cấp tệp sao lưu; nếu dữ liệu lỗi thì xuất dữ liệu gốc phục vụ phục hồi kèm cảnh báo.','Khi cần khôi phục, người chơi chọn nhập và cung cấp tệp.','Hệ thống kiểm tra định dạng, phiên bản, metadata và các snapshot có trong tệp.','Với tệp hợp lệ, hệ thống tạo định danh thế giới mới, ghi dữ liệu và cập nhật danh sách để tiếp tục qua UC02.'],
['Tệp sai định dạng, quá giới hạn hoặc snapshot không hợp lệ: từ chối và nêu lỗi.','Tệp chỉ chứa dữ liệu phục hồi thô: yêu cầu kiểm tra, sửa dữ liệu trước khi nhập lại.','Lỗi ghi: không báo nhập thành công; giữ các thế giới hiện có.','Tên trùng: hệ thống xử lý tên của bản nhập; không ghi đè thế giới cũ.'],
'Xuất thành công: người chơi nhận tệp bản sao hoặc dữ liệu phục hồi được phân biệt rõ. Nhập thành công: có thế giới riêng với dữ liệu hợp lệ; bản gốc không bị ghi đè.',
[['Chọn xuất thế giới.','Tạo tệp và phân biệt bản sao với dữ liệu phục hồi.'],['Chọn tệp để nhập.','Kiểm tra định dạng, phiên bản và snapshot.'],['Tiếp tục từ bản nhập.','Tạo thế giới riêng sau khi ghi thành công.']]);
const captions={3:'Sơ đồ Use Case tổng quát của Island Survival: Escape',4:'Sơ đồ Use Case sinh tồn và căn cứ Campaign',5:'Sơ đồ Use Case tiến trình và kết thúc Campaign',6:'Sơ đồ Use Case quản lý thế giới và bản lưu',7:'Biểu đồ hoạt động quản lý thế giới',8:'Biểu đồ hoạt động thu thập tài nguyên và phần thưởng',9:'Biểu đồ hoạt động chế tạo vật phẩm',10:'Biểu đồ hoạt động lắp ráp bè',11:'Biểu đồ hoạt động thoát khỏi đảo',12:'Biểu đồ hoạt động vận hành trạm sản xuất (UC17)',13:'Biểu đồ hoạt động sửa thiết bị Campaign (UC23)',14:'Biểu đồ tuần tự Quản lý thế giới',15:'Biểu đồ tuần tự Thu thập tài nguyên và phần thưởng',16:'Biểu đồ tuần tự Chế tạo vật phẩm',17:'Biểu đồ tuần tự Lắp ráp bè',18:'Biểu đồ tuần tự chuẩn bị khởi hành (UC13)',19:'Biểu đồ tuần tự kết quả và phục hồi Campaign (UC13)',20:'Biểu đồ tuần tự vận hành trạm sản xuất (UC17)',21:'Biểu đồ tuần tự sửa thiết bị Campaign (UC23)',22:'Giao diện main menu',23:'Giao diện settings',24:'Giao diện HUD',25:'Giao diện Inventory và Crafting'};
const e=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
function specHtml(s){
 const p=t=>`<p style="margin:3pt 0;text-align:justify;line-height:115%">${e(t)}</p>`;
 const h=t=>`<p style="font-weight:bold;margin:8pt 0 3pt;page-break-after:avoid">${e(t)}</p>`;
 return `<div style="font-family:'Times New Roman';font-size:13pt;color:#000"><h4 style="font-family:'Times New Roman';font-size:13pt;color:#000;margin:10pt 0 5pt;page-break-after:avoid">${s.id}: ${e(s.title)}</h4>`+
 h('1. Mô tả')+p(s.description)+h('2. Điều kiện kích hoạt (Preconditions)')+s.pre.map(t=>p('– '+t)).join('')+
 h('3. Luồng sự kiện chính (Main Flow)')+s.flow.map((t,i)=>p(`${i+1}. ${t}`)).join('')+
 h('4. Luồng sự kiện thay thế (Alternative Flow)')+s.alternatives.map(t=>p('– '+t)).join('')+
 h('5. Hậu điều kiện (Postconditions)')+p(s.post)+h('6. Bảng tương tác chính')+
 `<p style="font-size:12pt;font-weight:bold;font-style:italic;text-align:center;page-break-after:avoid">Bảng ${s.id}: Bảng tương tác chính của ${s.id}: ${e(s.title)}</p>`+
 '<table style="border-collapse:collapse;width:100%;font-family:\'Times New Roman\';font-size:12pt"><tr><th style="border:1px solid black;padding:5pt;width:48%">Hành động của tác nhân</th><th style="border:1px solid black;padding:5pt;width:52%">Phản hồi của hệ thống</th></tr>'+
 s.interaction.map((r,i)=>'<tr>'+r.map(t=>`<td style="border:1px solid black;padding:5pt;vertical-align:top">${i+1}. ${e(t)}</td>`).join('')+'</tr>').join('')+'</table><p></p></div>';
}
const data={ucRows,specs:specs.map(s=>({...s,html:specHtml(s)})),captions};
fs.writeFileSync(path.join(dir,'content.json'),JSON.stringify(data,null,2));
console.log('Prepared',specs.length,'specifications and',ucRows.length,'new UC rows');
