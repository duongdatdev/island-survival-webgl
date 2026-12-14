import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const dir=path.dirname(new URL(import.meta.url).pathname.replace(/^\/(.:)/,'$1'));
const sources={};
const A=(key,s)=>sources[key]=s;
A('3-7',`|Người chơi|
start
:Mở quản lý thế giới;
|Hệ thống Game|
:Đọc và hiển thị danh sách;
|Người chơi|
:Chọn tạo thế giới,\\nnhập tên, seed, chế độ, độ khó;
|Hệ thống Game|
:Kiểm tra cấu hình và tên trùng;
if (Dữ liệu hợp lệ?) then ([Có])
 :Ghi metadata thế giới mới;
 if (Ghi thành công?) then ([Có])
  :Cập nhật danh sách;
 else ([Không])
  :Thông báo lỗi lưu trữ;
 endif
else ([Không])
 :Thông báo dữ liệu không hợp lệ;
endif
stop`);
A('3-8',`|Người chơi|
start
:Tiếp cận tài nguyên hoặc rương;
|Hệ thống Game|
if (Có mục tiêu trong phạm vi?) then ([Có])
 :Hiển thị gợi ý tương tác;
 |Người chơi|
 :Nhấn phím tương tác;
 |Hệ thống Game|
 :Thử giao vật phẩm vào túi,\\nrương giao toàn bộ phần thưởng;
 if (Giao thành công?) then ([Có])
  :Thu hoặc cập nhật đối tượng,\\nmở bản thiết kế nếu có;
  :Cập nhật giao diện và thống kê;
 else ([Không])
  :Thông báo túi không đủ chỗ,\\ngiữ nguyên vật phẩm ở nguồn;
 endif
else ([Không])
 :Không hiển thị gợi ý thu thập;
endif
stop`);
A('3-9',`|Người chơi|
start
:Mở chế tạo và chọn công thức;
|Hệ thống Game|
if (Công thức có thời gian sản xuất?) then ([Có])
 :Xử lý tại trạm theo UC17\\n(Hình 3.12 và Hình 3.20);
else ([Không])
 :Kiểm tra công thức, mở khóa\\nvà nguyên liệu theo chế độ;
 if (Đủ điều kiện?) then ([Có])
  :Chụp trạng thái kho nguồn,\\ntrừ nguyên liệu, thử thêm sản phẩm;
  if (Thêm thành công?) then ([Có])
   :Xác nhận giao dịch,\\ncập nhật túi và giao diện;
  else ([Không])
   :Khôi phục các kho đã thay đổi,\\nbáo không đủ chỗ;
  endif
 else ([Không])
  :Từ chối; không trừ nguyên liệu;
 endif
endif
stop`);
A('3-10',`|Người chơi|
start
:Tiếp cận bè và chọn lắp bộ phận;
|Hệ thống Game|
if (Chế độ Campaign?) then ([Có])
 :Kiểm tra mã bộ phận, chưa lắp,\\nkhung phải được lắp trước;
else ([Classic])
 :Kiểm tra khoảng cách dưới 3 m,\\nchọn bộ phận chưa lắp theo thứ tự;
endif
if (Yêu cầu hợp lệ và có vật phẩm?) then ([Có])
 :Trừ một bộ phận trong túi,\\nbật cờ tương ứng trên bè;
 :Cập nhật mô hình, thống kê,\\nCampaign lên lịch lưu mốc;
else ([Không])
 :Hiện yêu cầu còn thiếu,\\nkhông trừ thêm vật phẩm;
endif
stop`);
A('3-11',`|Người chơi|
start
:Chọn thoát đảo hoặc tuyến kết thúc;
|Hệ thống Game|
if (Chế độ Campaign?) then ([Có])
 :Kiểm tra chương, tọa độ,\\nthiết bị tuyến và vật tư;
 if (Đủ điều kiện?) then ([Có])
  :Thử lưu checkpoint;
  if (Lưu checkpoint thành công?) then ([Có])
   :Chụp túi và giao dịch trừ vật tư;
   if (Trừ thành công?) then ([Có])
    :Khởi tạo thử thách,\\ngiữ mô phỏng chờ, lưu chuyến đi;
    if (Lưu chuyến đi thành công?) then ([Có])
     :Cho phép chơi thử thách,\\nkết quả xử lý theo Hình 3.19;
    else ([Không])
     :Hoàn vật tư, hủy thử thách,\\nbáo lỗi ghi;
    endif
   else ([Không])
    :Báo vật tư đã thay đổi;
   endif
  else ([Không])
   :Dừng, báo lỗi; giữ vật tư;
  endif
 else ([Không])
  :Hiện điều kiện còn thiếu;
 endif
else ([Classic])
 :Kiểm tra bè và phạm vi,\\nđủ điều kiện thì chạy cảnh rời đảo,\\nngược lại tiếp tục chuẩn bị;
endif
stop`);
A('3-12',`|Người chơi|
start
:Chọn công thức có thời gian tại trạm;
|Hệ thống Game|
:Kiểm tra mở khóa, trạm gần,\\nhàng đợi và nguyên liệu;
if (Hợp lệ và trừ vật tư thành công?) then ([Có])
 :Đưa job vào hàng đợi,\\nchưa cần nhiên liệu để xếp lượt;
 while (Job chưa hoàn thành?) is ([Có])
  if (Kho đầu ra còn chỗ và đủ nhiên liệu?) then ([Có])
   :Tăng tiến độ theo thời gian mô phỏng,\\ntiêu hao nhiên liệu khi cần;
  else ([Không])
   :Giữ job, báo trạng thái chờ;
   |Người chơi|
   :Bổ sung nhiên liệu hoặc lấy bớt\\nđầu ra để sản xuất tiếp;
   |Hệ thống Game|
  endif
 endwhile ([Không])
 :Thêm sản phẩm vào kho trạm,\\nxóa job hoàn thành;
 |Người chơi|
 :Chọn lấy thành phẩm;
 |Hệ thống Game|
 :Chuyển theo sức chứa túi,\\ngiữ phần chưa nhận tại trạm;
else ([Không])
 :Báo nguyên nhân; không tạo job;
endif
stop`);
A('3-13',`|Người chơi|
start
:Chọn thiết bị Campaign cần sửa;
|Hệ thống Game|
if (Sửa tháp tín hiệu?) then ([Có])
 :Kiểm tra chưa sửa, công nghệ cấp 3\\nvà tọa độ đảo;
 if (Đủ điều kiện và trừ vật tư thành công?) then ([Có])
  :Đánh dấu tháp đã sửa; phát sự kiện,\\nlên lịch lưu mốc;
 else ([Không])
  :Báo điều kiện thiếu hoặc đã sửa,\\nkhông tiêu hao thêm;
 endif
else ([Bảng điều khiển khí tượng])
 :Kiểm tra vật tư đã lắp; nếu chưa,\\nkiểm tra vị trí, cổng trạm và vật tư;
 if (Đã lắp hoặc lắp thành công?) then ([Có])
  |Người chơi|
  :Xoay đầu nối và chọn thử mạch;
  |Hệ thống Game|
  :Kiểm tra mạch nguồn qua ba cảm biến;
  if (Mạch đạt yêu cầu?) then ([Có])
   :Phát sự kiện thiết bị đã sửa,\\nlên lịch lưu mốc;
  else ([Không])
   :Hiện lỗi mạch; giữ vật tư đã lắp,\\ncho phép chỉnh lại ở lần tiếp theo;
  endif
 else ([Không])
  :Báo không thể lắp; không trừ vật tư;
 endif
endif
stop`);

const seq=`hide footbox
autonumber
skinparam maxMessageSize 225
skinparam sequenceMessageAlign center
skinparam responseMessageBelowArrow true
`;
A('3-14',seq+`actor "Người chơi" as P
participant "menu :\\nMainMenuScene" as M
participant "repository :\\nWorldRepository" as R
database "IndexedDB" as DB
P -> M : Nhập cấu hình và tạo thế giới
M -> R : createWorld(config)
activate R
R -> R : Kiểm tra cấu hình và tên trùng
alt Cấu hình không hợp lệ
 R --> M : {ok:false, error}
else Cấu hình hợp lệ
 R -> DB : Giao dịch ghi metadata thế giới\\n[qua _writeInitial() của repository]
 DB --> R : complete / error
 R --> M : {ok:true, world} hoặc lỗi ghi
end
deactivate R
M -> M : Cập nhật danh sách / báo lỗi
P -> M : Chọn thế giới và bắt đầu
M -> R : getWorld(id), loadWorld(id)
activate R
loop Lần lượt latest, previous, checkpoint\\nkhi chưa tìm thấy snapshot hợp lệ
 R -> DB : Đọc snapshot theo khóa id:slot\\n[qua _read() của repository]
 DB --> R : record / không có
 R -> R : Giải mã; kiểm tra seed, mode, version
end
R --> M : snapshot / null / lỗi
deactivate R
alt Thế giới mở được
 M -> R : prepareWorld(id)
 R --> M : world
 M -> M : Sinh thế giới; gán pendingLoad,\\n_enterGame()
else Không còn bản lưu hợp lệ
 M -> M : Hiện lỗi; giữ dữ liệu gốc
end
note over M,R : Thế giới mới có thể trả null snapshot.\\nĐổi tên và xóa là các kịch bản riêng của UC01.`);
A('3-15',seq+`actor "Người chơi" as P
participant "scene :\\nGameScene" as G
participant "ItemContainer.js\\n«module»" as T
participant "inventory :\\nInventory" as I
participant "chest :\\nWorldResource" as C
note over P,C : Classic: rương gần nhất đã được phát hiện.\\nInteractionController chuyển thao tác mở rương tới scene.
P -> G : Mở rương\\n[qua InteractionController]
activate G
G -> G : _openTreasureChest(chest)\\nkiểm tra chưa thu; xác định rewards
G -> T : transactCraft([inventory], {}, rewards)
activate T
T -> I : snapshot()
I --> T : slots trước giao dịch
loop Từng phần thưởng; dừng nếu thêm thất bại
 T -> I : addItem(id, count)
 I --> T : true / false
end
alt Không nhận đủ toàn bộ
 T -> T : Khôi phục slots từ snapshot
else Nhận toàn bộ thành công
 T -> I : _notify() [nếu slots thay đổi]
end
T --> G : success
deactivate T
alt success == true
 G -> C : collect()
 G -> G : Mở blueprint nếu có,\\ntăng chestsOpened; cập nhật giao diện
else success == false
 G -> G : _showNotification(túi thiếu chỗ)
end
deactivate G`);
A('3-16',seq+`actor "Người chơi" as P
participant "ui :\\nInventoryController" as UI
participant "CraftingSystem\\n«static»" as S
participant "ItemContainer.js\\n«module»" as T
participant "inventory :\\nInventory" as I
note over P,I : Kịch bản chế tạo tức thời trong Classic.\\nCampaign đi qua CampaignController và ProductionSystem.
P -> UI : Chọn công thức, nhấn Chế tạo
UI -> UI : craftItem(recipeId)
UI -> S : craft(recipeId, inventory)
activate S
S -> S : canCraft(recipeId, inventory)
S -> I : getCount(id) [từng nguyên liệu]
I --> S : Số lượng hiện có
alt Không đủ nguyên liệu / công thức lỗi
 S --> UI : false
 UI -> UI : Phát âm báo lỗi
else Đủ nguyên liệu
 S -> T : transactCraft([inventory], ingredients, output)
 activate T
 T -> I : snapshot(); removeItem(id, count)
 T -> I : addItem(output.id, output.count)
 I --> T : true / false
 alt Không đủ chỗ sau khi trừ nguyên liệu
  T -> T : Khôi phục slots đã chụp
 else Thêm đầu ra thành công
  T -> I : _notify()
 end
 T --> S : success
 deactivate T
 S --> UI : success
 UI -> UI : Thành công: tăng thống kê, hiệu ứng,\\nrenderCraftingPanel(); lỗi: âm báo
end
deactivate S`);
A('3-17',seq+`actor "Người chơi" as P
participant "ui :\\nCampaignUI" as UI
participant "ending :\\nCampaignEndings" as E
participant "inventory :\\nInventory" as I
participant "controller :\\nCampaignController" as C
note over P,C : Kịch bản lắp bộ phận bè trong Campaign.\\nClassic do InteractionController._updateRaft() xử lý.
P -> UI : Chọn lắp bộ phận
UI -> E : install(id)
activate E
E -> E : Kiểm tra PARTS[id], cờ đã lắp,\\nyêu cầu khung trước bộ phận khác
alt Không hợp lệ / đã lắp / chưa có khung
 E --> UI : {ok:false, error}
else Bộ phận có thể lắp
 E -> I : removeItem(id, 1)
 I --> E : true / false
 alt Không có vật phẩm
  E --> UI : {ok:false, error}
 else Đã trừ một vật phẩm
  E -> E : Gán raft[property] = true,\\ncập nhật thống kê hoàn tất / động cơ
  E -> C : saveMilestone()
  C -> C : saveTimer = 0.3; refreshHUD()
  E --> UI : {ok:true}
 end
end
deactivate E
UI -> UI : render(); report(result)
note over E,C : saveMilestone() lên lịch lưu,\\nkhông đồng nghĩa dữ liệu đã ghi xong.`);
A('3-18',seq+`actor "Người chơi" as P
participant "ending :\\nCampaignEndings" as E
participant "repository :\\nWorldRepository" as R
participant "save :\\nGameSaveController" as S
participant "challenge :\\nEndingChallenge" as C
note over P,C : CampaignUI.action('start-ending') gọi start(route).\\nTúi đồ và hàm giao dịch được lược bỏ khỏi lifeline hình này.
P -> E : Chọn khởi hành [qua CampaignUI]
activate E
E -> E : start(route); kiểm tra busy, state,\\nroute và requirements(route)
alt Chưa đủ điều kiện
 E -> E : ui.report(điều kiện thiếu)
else Được phép chuẩn bị
 E -> S : capture()
 S --> E : checkpoint
 E -> R : saveWorld(id, checkpoint,\\n{checkpoint:true}) [await]
 R --> E : true / false
 alt Ghi checkpoint thất bại
  E -> E : Báo lỗi; giữ nguyên vật tư
 else Checkpoint đã ghi
  E -> E : inventory.snapshot(),\\ntransactCraft(...supplies, [])
  alt Trừ vật tư thất bại
   E -> E : Báo vật tư đã thay đổi
  else Đã trừ vật tư
   E -> C : start(route, options)
   E -> S : save(true) [await]
   S -> R : saveWorld(id, snapshot, options)
   R --> S : true / false
   S --> E : true / false
   alt Lưu chuyến đi thất bại
    E -> E : inventory.restore(snapshot),\\nchallenge.state = null; báo lỗi
   else Lưu chuyến đi thành công
    E -> E : Đóng UI; cho phép mô phỏng\\nsau khi busy = false
   end
  end
 end
end
deactivate E
note over E,C : challenge.start() diễn ra trước khi lưu chuyến đi.\\nMô phỏng bị giữ chờ trong khi ending.busy = true.`);
A('3-19',seq+`actor "Người chơi" as P
participant "ui :\\nCampaignUI" as UI
participant "ending :\\nCampaignEndings" as E
participant "save :\\nGameSaveController" as S
participant "repository :\\nWorldRepository" as R
note over P,R : Thử thách đã có kết quả; người chơi chọn về căn cứ\\nhoặc thử lại. Kết quả chưa tự động xác nhận hoàn tất tuyến.
P -> UI : Trở về / thử lại
UI -> E : returnToBase(retry) [await]
activate E
E -> R : loadWorld(id, 'checkpoint') [await]
R --> E : checkpoint / null / lỗi
alt Không đọc được checkpoint
 E -> UI : report(lỗi); giữ phiên hiện tại
else Đọc được checkpoint
 E -> S : apply(checkpoint)
 E -> E : controller.restore(...); giữ thời gian chơi,\\nkhôi phục căn cứ và các tuyến đã đạt
 opt attempt.status == completed
  E -> E : Phát endingCompleted,\\npendingRoute = attempt.route
 end
 E -> E : challenge.state = null
 E -> S : save(false) [await]
 S -> R : saveWorld(id, snapshot, {completedRoute})
 R --> S : true / false
 alt Ghi thành công
  opt Có completedRoute
   S -> E : onCommitted(completedRoute)
   E -> E : Xác nhận completedRoutes,\\nmở thành tựu
  end
  S --> E : true
  E -> UI : close()
  opt retry == true
   E -> E : start(attempt.route)\\n[thực hiện lại Hình 3.18]
  end
 else Ghi thất bại
  S --> E : false
  E -> UI : open('ending-save-error'); report(lỗi)
 end
end
deactivate E`);
A('3-20',seq+`actor "Người chơi" as P
participant "ui :\\nCampaignUI" as UI
participant "controller :\\nCampaignController" as C
participant "production :\\nProductionSystem" as S
participant "output :\\nItemContainer" as O
P -> UI : Chọn công thức có thời gian
UI -> C : craft(id)
C -> S : craft(id, ...)
activate S
S -> S : checkCraft(...)
alt Không hợp lệ
 S --> C : {ok:false, error}
else Hợp lệ
 S -> S : transactCraft(sources, ...)
 alt Giao dịch thất bại
  S --> C : {ok:false, error}
 else Đã trừ nguyên liệu
  S -> S : station.jobs.push(job),\\nphát productionQueued
  S --> C : {ok:true, job}
  C -> C : saveMilestone()
 end
end
deactivate S
C --> UI : result
UI -> UI : render(); report(result)
loop Mỗi bước mô phỏng; có job đầu hàng đợi
 C -> S : update(dt, env)
 S -> O : canAdd(id, count)
 O --> S : true / false
 alt Đầu ra đầy / thiếu nhiên liệu cần thiết
  S -> S : Giữ job; output_full / no_fuel
 else Có thể sản xuất
  S -> S : Tăng progress; trừ fuelSeconds
  opt Job hoàn thành
   S -> O : addItem(output.id, count)
   S -> S : jobs.shift(); phát crafted
  end
 end
end
P -> UI : Lấy thành phẩm
UI -> O : transferTo(inventory, id, n, true)
O --> UI : moved; phần dư ở kho trạm
note over S,O : output là record.container của trạm.\\nTúi người chơi và rương nguyên liệu được lược bỏ khỏi lifeline.`);
A('3-21',seq+`actor "Người chơi" as P
participant "ui :\\nCampaignUI" as UI
participant "controller :\\nCampaignController" as C
participant "ending :\\nCampaignEndings" as E
participant "circuit :\\nRepairCircuit" as R
alt Sửa tháp tín hiệu
 P -> UI : Chọn sửa tháp
 UI -> E : repairTower()
 E -> E : Kiểm tra chưa sửa, tier >= 3,\\nisland_coordinates
 alt Đủ điều kiện
  E -> E : transactCraft([inventory], {...}, [])
  opt Giao dịch thành công
   E -> E : towerRepaired = true,\\nphát deviceRepaired
   E -> C : saveMilestone()
  end
 end
 E --> UI : {ok:true} / {ok:false, error}
else Bảng điều khiển khí tượng
 P -> UI : Chọn lắp vật tư
 UI -> C : installStationCircuit()
 C -> C : Nếu chưa lắp: kiểm tra gần bảng,\\nstation_gate và transactCraft(4 sắt, 2 đồng)
 C -> C : Thành công: circuit.installed = true,\\nsaveMilestone(); đã lắp: không trừ lại
 C --> UI : result
 opt Vật tư đã lắp
  P -> UI : Xoay đầu nối
  UI -> R : rotate(index)
  P -> UI : Thử mạch
  UI -> C : testStationCircuit()
  C -> R : test()
  R --> C : result
  opt result.ok
   C -> C : Phát deviceRepaired:station_console
  end
  C -> C : saveMilestone()
  C --> UI : result
 end
end
UI -> UI : render(); report(result)
note over C,R : Giao dịch kho được tóm lược trong xử lý nội bộ.\\nSai mạch không trả lại vật tư đã lắp; được chỉnh tiếp.`);
const base=`skinparam backgroundColor white
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam defaultFontSize 20
skinparam dpi 150
skinparam ArrowThickness 1.3
skinparam roundcorner 10
skinparam ActivityDiamondFontSize 19
skinparam padding 1
skinparam sequenceMessageAlign left
`;
for(const [key,body] of Object.entries(sources)){
 if(process.argv.length>2&&!process.argv.slice(2).includes(key))continue;
 const file=path.join(dir,`Corrected-${key}.puml`);
 fs.writeFileSync(file,'@startuml\n'+base+body+'\n@enduml\n');
 execFileSync('java',['-Djava.awt.headless=true','-jar',path.resolve(dir,'../report-assets/plantuml.jar'),'-charset','UTF-8','-tpng',file]);
 const b=fs.readFileSync(file.replace('.puml','.png'));
 console.log(key,b.readUInt32BE(16),b.readUInt32BE(20));
}
