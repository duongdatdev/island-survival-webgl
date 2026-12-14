import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const dir=path.dirname(new URL(import.meta.url).pathname.replace(/^\/(.:)/,'$1'));
const jar=path.resolve(dir,'../report-assets/plantuml.jar');
const common=`skinparam backgroundColor white
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam defaultFontSize 18
skinparam dpi 180
skinparam ArrowThickness 1.2
skinparam roundcorner 8
skinparam nodesep 22
skinparam ranksep 25
`;
const sources={};
function uc(key,title,nodes){
 sources[key]=`left to right direction\nactor "Người chơi" as P\nrectangle "${title}" {\n`+nodes.map((n,i)=>`usecase "${n}" as U${i}`).join('\n')+'\n}\n'+nodes.map((n,i)=>`P -- U${i}`).join('\n');
}
uc('3-3','Island Survival: Escape · Các nhóm chức năng',[
 'Quản lý thế giới và bản lưu\\nUC01–03, UC24','Điều khiển và sử dụng vật phẩm\\nUC04, UC06',
 'Thu thập và chế tạo\\nUC05, UC07','Căn cứ và sản xuất\\nUC08, UC17–18, UC20',
 'Nấu ăn và câu cá\\nUC09–10','Chiến đấu, nghỉ và hồi sinh\\nUC11, UC21–22',
 'Tiến trình và thiết bị Campaign\\nUC19, UC23','Lắp bè và thoát khỏi đảo\\nUC12–13',
 'Cài đặt, hướng dẫn, thành tựu\\nUC14–16']);
uc('3-4','Campaign · Sinh tồn và căn cứ',[
 'UC08 · Xây dựng công trình\\nvà căn cứ','UC17 · Vận hành trạm sản xuất','UC18 · Quản lý rương lưu trữ',
 'UC20 · Trồng và thu hoạch cây','UC21 · Ngủ qua đêm','UC22 · Hồi sinh và thu hồi túi đồ']);
uc('3-5','Campaign · Tiến trình và kết thúc',[
 'UC19 · Theo dõi tiến trình Campaign\\nNhật ký · mục tiêu · bản đồ','UC05 · Thu thập tài nguyên\\nMỏ · xác tàu · tài liệu',
 'UC23 · Sửa thiết bị Campaign\\nTrạm khí tượng · tháp tín hiệu','UC12 · Lắp ráp bè',
 'UC13 · Thoát khỏi đảo\\nTuyến bè buồm / cứu hộ']);
sources['3-5']+='\nnote bottom of U4\nĐiều kiện tuyến bè: có buồm, la bàn.\nTuyến cứu hộ: tháp đã sửa.\nCả hai: tiến trình, tọa độ và vật tư.\nend note';
uc('3-6','Island Survival: Escape · Thế giới và bản lưu',[
 'UC01 · Quản lý thế giới\\nTạo · chọn · đổi tên · xóa','UC02 · Tiếp tục trò chơi đã lưu\\nKiểm tra và phục hồi snapshot',
 'UC03 · Lưu tiến trình trò chơi\\nGhi latest / previous / checkpoint','UC24 · Nhập và xuất bản lưu\\nSao lưu và phục hồi từ tệp']);
sources['3-9']=String.raw`|Người chơi|
start
:Mở chế tạo; chọn công thức;
|Hệ thống Game|
:Hiển thị nguyên liệu và điều kiện;
if (Đã mở khóa và đủ nguyên liệu?) then (Có)
 if (Công thức tại trạm?) then (Có)
  :Chuyển sang UC17;\nkiểm tra trạm và hàng đợi;
 else (Không)
  if (Đủ sức chứa đầu ra?) then (Có)
   :Trừ nguyên liệu và giao sản phẩm\ntrong cùng giao dịch;
   :Cập nhật Inventory và giao diện;
  else (Không)
   :Thông báo túi đầy;\ngiữ nguyên nguyên liệu;
  endif
 endif
else (Không)
 :Hiện điều kiện còn thiếu;\nkhông trừ nguyên liệu;
endif
stop`;
sources['3-11']=String.raw`start
:Chọn thoát đảo / tuyến kết thúc;
if (Chế độ Classic?) then (Có)
 :Kiểm tra phạm vi và\nkhung, phao, mái chèo;
 if (Đủ điều kiện?) then (Có)
  :Chạy cảnh rời đảo;\nghi nhận kết quả Classic;
 else (Không)
  :Hiện điều kiện còn thiếu;
 endif
else (Campaign)
 :Kiểm tra chương, tọa độ,\nthiết bị và vật tư của tuyến;
 if (Đủ điều kiện?) then (Có)
  :Lưu checkpoint trước khởi hành;
  if (Ghi checkpoint thành công?) then (Có)
   :Giao dịch trừ vật tư;\nchuẩn bị trạng thái chuyến đi;
   if (Trừ vật tư và lưu chuyến đi thành công?) then (Có)
    :Bắt đầu thử thách bè buồm / cứu hộ;
    :Xử lý kết quả, lưu và thử lại\ntheo Hình 3.19;
   else (Không)
    :Hoàn vật tư nếu đã trừ;\nhủy chuyến đi, báo lỗi;
   endif
  else (Không)
   :Dừng khởi hành; giữ vật tư, báo lỗi;
  endif
 else (Không)
  :Hiện điều kiện còn thiếu;
 endif
endif
stop`;
sources['3-12']=String.raw`|Người chơi|
start
:Chọn công thức sản xuất;
|Hệ thống Game|
if (Đúng trạm, công thức mở,\nđủ nguyên liệu và hàng đợi còn chỗ?) then (Có)
 :Trừ nguyên liệu bằng giao dịch;\nthêm job vào hàng đợi;
 if (Có nhiên liệu và kho đầu ra còn chỗ?) then (Có)
  :Xử lý job theo thời gian mô phỏng;
  :Hoàn thành; chuyển sản phẩm\nvào kho đầu ra của trạm;
  |Người chơi|
  :Yêu cầu lấy thành phẩm;
  |Hệ thống Game|
  :Chuyển lượng túi có thể nhận;\ngiữ phần dư ở trạm;
 else (Không)
  :Giữ job ở trạng thái chờ;\nbáo thiếu nhiên liệu / kho đầy;
  |Người chơi|
  :Bổ sung nhiên liệu, lấy bớt đồ\nhoặc hủy job chưa hoàn thành;
  |Hệ thống Game|
  :Tiếp tục khi đủ điều kiện;\nhủy chỉ khi hoàn nguyên liệu được;
 endif
else (Không)
 :Từ chối; giữ nguyên nguyên liệu;
endif
stop`;
sources['3-13']=String.raw`|Người chơi|
start
:Chọn thiết bị Campaign cần sửa;
|Hệ thống Game|
if (Là tháp tín hiệu?) then (Có)
 if (Chưa sửa, đủ công nghệ,\ntọa độ và vật tư?) then (Có)
  :Trừ vật tư bằng giao dịch;\nđánh dấu radio / máy phát đã sửa;
  :Cập nhật điều kiện tuyến cứu hộ;
 else (Không)
  :Hiện điều kiện thiếu / đã sửa;\nkhông trừ thêm vật tư;
 endif
else (Trạm khí tượng)
 :Kiểm tra vị trí, tiến trình\nvà vật tư lắp mạch;
 if (Đủ điều kiện lắp hoặc đã lắp?) then (Có)
  :Lắp vật tư một lần;
  |Người chơi|
  :Xoay đầu nối; thử mạch;
  |Hệ thống Game|
  if (Nối đúng nguồn và cảm biến?) then (Có)
   :Ghi nhận thiết bị hoạt động;\ncập nhật tiến trình;
  else (Không)
   :Chỉ ra mạch chưa đạt;\ngiữ vật tư đã lắp để chỉnh tiếp;
  endif
 else (Không)
  :Từ chối và chỉ ra điều kiện thiếu;
 endif
endif
:Yêu cầu lưu mốc;\nbáo lỗi nếu ghi chưa thành công;
stop`;
const seq=`skinparam maxMessageSize 155
skinparam sequenceMessageAlign center
skinparam responseMessageBelowArrow true
hide footbox
autonumber
`;
sources['3-16']=seq+String.raw`actor "Người chơi" as P
participant "Crafting UI" as UI
participant "Chế tạo" as C
participant "Túi / rương" as I
P -> UI : Chọn công thức; chế tạo
UI -> C : Yêu cầu chế tạo (UC07)
C -> C : Kiểm tra mở khóa và loại công thức
alt Chế tạo tức thời
C -> I : Kiểm tra nguyên liệu và sức chứa đầu ra
alt Giao dịch hợp lệ
I -> I : Trừ nguyên liệu; thêm sản phẩm
I --> C : Giao dịch thành công
else Không hợp lệ
I --> C : Từ chối; giữ nguyên dữ liệu
end
else Công thức tại trạm
C --> UI : Chuyển sang UC17
note over UI,I : Luồng sản xuất được mô tả tại Hình 3.20.
end
C --> UI : Kết quả chế tạo / hướng dẫn trạm
UI --> P : Cập nhật giao diện`;
sources['3-18']=seq+String.raw`actor "Người chơi" as P
participant "Điều phối" as E
participant "Túi đồ" as I
participant "Kho lưu" as R
P -> E : Chọn rời đảo / tuyến Campaign
E -> E : Kiểm tra điều kiện UC13
alt Thiếu điều kiện
E --> P : Hiện yêu cầu còn thiếu
else Classic đủ điều kiện
E --> P : Chạy cảnh rời đảo; hiện kết quả
else Campaign đủ điều kiện
E -> R : Lưu checkpoint trước khởi hành
alt Ghi checkpoint thất bại
R --> E : Lỗi ghi
E --> P : Dừng; giữ nguyên vật tư
else Ghi checkpoint thành công
R --> E : Đã ghi
E -> I : Chụp túi; giao dịch trừ vật tư
alt Vật tư đã thay đổi
I --> E : Không trừ vật tư
E --> P : Yêu cầu chuẩn bị lại
else Trừ thành công
I --> E : Đã trừ; giữ bản sao túi
E -> R : Lưu trạng thái chuyến đi
alt Ghi chuyến đi thất bại
R --> E : Lỗi ghi
E -> I : Khôi phục bản sao túi
E --> P : Hủy chuyến đi; báo lỗi
else Ghi chuyến đi thành công
R --> E : Đã ghi
E --> P : Bắt đầu thử thách (Hình 3.19)
end
end
end
end`;
sources['3-19']=seq+String.raw`actor "Người chơi" as P
participant "Thử thách" as C
participant "Điều phối" as E
participant "Kho lưu" as R
P -> C : Điều khiển bè / tín hiệu cứu hộ
C --> E : Kết quả thử thách
alt Thử thách thất bại
E --> P : Cho phép thử lại từ checkpoint
P -> E : Chọn thử lại
E -> R : Đọc checkpoint
R --> E : Bản lưu hợp lệ / lỗi
E --> P : Chuẩn bị lại hoặc báo lỗi
note over P,R : Lần khởi hành tiếp theo thực hiện lại Hình 3.18.
else Thử thách hoàn thành
P -> E : Trở về căn cứ
E -> R : Đọc checkpoint
alt Không đọc được
R --> E : Lỗi phục hồi
E --> P : Giữ phiên hiện tại; cho phép thử lại
else Đọc thành công
R --> E : Checkpoint hợp lệ
E -> E : Khôi phục căn cứ; giữ kết quả tuyến
E -> R : Lưu trạng thái và tuyến hoàn tất
alt Lưu thành công
R --> E : Đã commit
E --> P : Xác nhận hoàn tất; cập nhật thành tựu
else Lưu thất bại
R --> E : Chưa commit
E --> P : Báo chưa lưu; cho phép lưu lại
note over E,R : Chỉ xác nhận tuyến hoàn tất sau khi lưu thành công.
end
end
end`;
sources['3-20']=seq+String.raw`actor "Người chơi" as P
participant "Giao diện trạm" as UI
participant "Sản xuất" as S
participant "Túi / rương" as I
P -> UI : Chọn công thức tại trạm (UC17)
UI -> S : Yêu cầu thêm lượt sản xuất
S -> S : Kiểm tra mở khóa, trạm, hàng đợi
S -> I : Giao dịch trừ nguyên liệu
alt Không hợp lệ / thiếu nguyên liệu
I --> S : Từ chối; không thay đổi vật tư
S --> UI : Hiện nguyên nhân
else Tạo lượt thành công
I --> S : Đã trừ nguyên liệu
S -> S : Thêm job vào hàng đợi
loop Cập nhật theo thời gian mô phỏng
alt Thiếu nhiên liệu / kho đầu ra đầy
S -> S : Giữ tiến độ; chuyển trạng thái chờ
else Đủ điều kiện
S -> S : Tiêu hao nhiên liệu; tăng tiến độ
end
end
S -> S : Hoàn thành; đưa sản phẩm vào kho trạm
P -> UI : Lấy thành phẩm
UI -> I : Chuyển theo sức chứa túi
I --> UI : Số nhận; phần dư vẫn ở trạm
end
UI --> P : Cập nhật hàng đợi và vật phẩm`;
sources['3-21']=seq+String.raw`actor "Người chơi" as P
participant "Giao diện" as UI
participant "Thiết bị" as D
participant "Túi / tiến trình" as I
P -> UI : Chọn sửa thiết bị (UC23)
UI -> D : Yêu cầu sửa
alt Tháp tín hiệu
D -> D : Kiểm tra công nghệ, tọa độ, trạng thái
D -> I : Giao dịch trừ vật tư sửa tháp
alt Đủ điều kiện
I --> D : Đã trừ vật tư
D -> I : Ghi tháp đã sửa; yêu cầu lưu mốc
else Không đủ / đã sửa
D --> UI : Từ chối; không trừ thêm
end
else Bảng điều khiển khí tượng
D -> D : Kiểm tra vị trí và điều kiện tiếp cận
D -> I : Lắp vật tư nếu chưa lắp
I --> D : Đã lắp / báo thiếu vật tư
P -> UI : Xoay đầu nối; thử mạch
UI -> D : Kiểm tra nguồn và cảm biến
alt Mạch đạt yêu cầu
D -> I : Ghi thiết bị hoạt động; yêu cầu lưu mốc
else Mạch chưa đạt
D --> UI : Hiện lỗi mạch; giữ vật tư đã lắp
end
end
UI --> P : Cập nhật trạng thái / điều kiện còn thiếu`;
for(const [key,body] of Object.entries(sources)){
 if(process.argv.length>2 && !process.argv.slice(2).includes(key))continue;
 const source=path.join(dir,`Hinh-${key}.puml`);
 fs.writeFileSync(source,'@startuml\n'+common+(key==='3-5'?body.split('\nnote bottom')[0]:body)+'\n@enduml\n');
 execFileSync('java',['-Djava.awt.headless=true','-jar',jar,'-charset','UTF-8','-tpng',source],{stdio:'pipe'});
 const buf=fs.readFileSync(path.join(dir,`Hinh-${key}.png`));
 const w=buf.readUInt32BE(16),h=buf.readUInt32BE(20);
 console.log(key, w,h,buf.length);
}
