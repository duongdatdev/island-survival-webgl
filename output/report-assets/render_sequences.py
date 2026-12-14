from pathlib import Path
from urllib.request import urlopen, Request
from concurrent.futures import ThreadPoolExecutor
import zlib
import subprocess

ROOT = Path(__file__).parent
SOURCES = {
'3-9': '''actor "Người chơi" as P
participant "MenuUI" as UI
participant "WorldRepository" as R
database "IndexedDB" as DB
P -> UI : Tạo / chọn thế giới
UI -> R : createWorld / loadWorld
R -> DB : Đọc metadata và snapshot
DB --> R : Dữ liệu worlds / snapshots
R -> R : Kiểm tra snapshot, mode, generatorVersion
alt Dữ liệu hợp lệ
R --> UI : Thế giới và snapshot đã kiểm tra
UI --> P : Bắt đầu hoặc tiếp tục chơi
else Snapshot lỗi
R -> DB : Tìm previous / checkpoint hợp lệ
R --> UI : Kết quả phục hồi hoặc cảnh báo
UI --> P : Chọn phương án phục hồi
end
note over R,DB : Bản Classic cũ được chuyển từ localStorage;\nkhông ghi đè dữ liệu chưa xác minh.
''',
'3-10': '''actor "Người chơi" as P
participant "InteractionController / GameScene" as G
participant "Nguồn tài nguyên / rương" as R
participant "InventoryV2" as I
P -> G : Tương tác với mục tiêu
G -> R : Kiểm tra phạm vi và phần thưởng
R --> G : Loại và số lượng vật phẩm
G -> I : Kiểm tra / giao toàn bộ phần thưởng
alt Nhận thành công
I --> G : Thành công
G -> R : Cập nhật hoặc thu đối tượng
G -> G : Mở blueprint / cập nhật thống kê
G --> P : Cập nhật HUD và thông báo
else Không đủ sức chứa
I --> G : Từ chối; giữ nguyên dữ liệu
G --> P : Báo túi đầy; nguồn vẫn còn
end
note over G,I : Rương chỉ được thu sau khi giao vật tư thành công.
''',
'3-11': '''actor "Người chơi" as P
participant "Giao diện chế tạo" as UI
participant "Crafting / CampaignController" as C
participant "Túi / rương cho phép" as I
participant "ProductionSystem" as S
P -> UI : Chọn công thức và chế tạo
UI -> C : Yêu cầu chế tạo
C -> C : Kiểm tra mở khóa và loại công thức
alt Chế tạo tức thời
C -> I : transactCraft: kiểm tra đầu vào / đầu ra
I --> C : Commit hoặc rollback toàn giao dịch
else Công thức tại trạm (Campaign)
C -> S : Kiểm tra trạm, nhiên liệu, hàng đợi
S -> I : Giữ / trừ nguyên liệu nếu đủ điều kiện
S --> C : Job hợp lệ hoặc từ chối
note over S : Xử lý job và nhận thành phẩm\ntừ kho đầu ra của trạm.
end
C --> UI : Kết quả và trạng thái mới
UI --> P : Cập nhật nguyên liệu / sản phẩm / job
''',
'3-12': '''actor "Người chơi" as P
participant "InteractionController" as G
participant "RaftAssembly / CampaignEndings" as R
participant "InventoryV2" as I
P -> G : Lắp bộ phận bè
G -> R : Kiểm tra phạm vi và bộ phận
R -> R : Kiểm tra đã lắp / điều kiện khung
alt Bộ phận hợp lệ và chưa lắp
R -> I : removeItem(id, 1)
alt Có bộ phận trong túi
I --> R : Đã trừ thành công
R -> R : Cập nhật cờ bộ phận và thống kê
R --> G : Lắp thành công; lưu mốc nếu Campaign
G --> P : Cập nhật mô hình bè và gợi ý
else Không có vật phẩm
I --> R : Không thay đổi túi
R --> P : Thông báo thiếu bộ phận
end
else Không hợp lệ / đã lắp
R --> P : Từ chối; không trừ vật phẩm
end
note over R : Classic: khung + phao + mái chèo.\nCampaign: buồm còn là điều kiện khởi hành.
''',
'3-13': '''actor "Người chơi" as P
participant "GameScene / CampaignEndings" as E
participant "WorldRepository" as R
participant "Cảnh kết thúc / EndingChallenge" as C
P -> E : Chọn rời đảo / tuyến cứu hộ
E -> E : Kiểm tra điều kiện theo chế độ và tuyến
alt Thiếu điều kiện
E --> P : Hiện yêu cầu còn thiếu
else Classic đủ điều kiện
E -> C : Bắt đầu cảnh bè rời đảo
C --> E : Cảnh chuyển tiếp hoàn tất
E -> R : Ghi trạng thái hoàn thành
E --> P : Hiện chiến thắng và thành tựu
else Campaign đủ điều kiện
E -> R : Lưu checkpoint trước khởi hành
alt Ghi checkpoint thành công
R --> E : Đã commit
E -> C : Bắt đầu thử thách thời gian thực
P -> C : Điều khiển bè / cứu hộ
C --> E : Kết quả thử thách
alt Thành công
E -> R : Lưu tuyến hoàn tất
R --> E : Kết quả commit
E --> P : Kết quả; trở lại thế giới nếu muốn
else Thất bại
E --> P : Cho phép thử lại từ checkpoint
end
else Ghi thất bại
R --> E : Lỗi lưu
E --> P : Dừng khởi hành; cho phép thử lại
end
end
'''
}

def encode64(data):
    alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_'
    out = []
    for i in range(0, len(data), 3):
        chunk = data[i:i+3] + bytes(max(0,3-len(data[i:i+3])))
        a,b,c = chunk
        out.extend(alphabet[n] for n in [a>>2, ((a&3)<<4)|(b>>4), ((b&15)<<2)|(c>>6), c&63])
    return ''.join(out)

def render(item):
    key, body = item
    for old,new in {'InteractionController / GameScene':'GameScene','Nguồn tài nguyên / rương':'Nguồn vật phẩm','Giao diện chế tạo':'Crafting UI','Crafting / CampaignController':'Chế tạo','Túi / rương cho phép':'Túi / rương','ProductionSystem':'Sản xuất','InteractionController':'Tương tác','RaftAssembly / CampaignEndings':'Lắp ráp bè','GameScene / CampaignEndings':'Điều phối kết thúc','Cảnh kết thúc / EndingChallenge':'Cảnh / thử thách'}.items():
        body = body.replace(old,new)
    for word in ['không ghi', 'từ kho', 'Campaign: buồm']:
        body = body.replace('\n' + word, r'\n' + word)
    src = '@startuml\n' + '''skinparam backgroundColor white
skinparam monochrome true
skinparam shadowing false
skinparam defaultFontName Arial
skinparam defaultFontSize 18
skinparam maxMessageSize 180
skinparam sequenceMessageAlign center
skinparam responseMessageBelowArrow true
hide footbox
autonumber
''' + body + '@enduml\n'
    (ROOT/f'Hinh-{key}.puml').write_text(src,encoding='utf-8')
    subprocess.run(['java','-Djava.awt.headless=true','-jar',str(ROOT/'plantuml.jar'),'-charset','UTF-8','-tpng',str(ROOT/f'Hinh-{key}.puml')],check=True)
    return key, (ROOT/f'Hinh-{key}.png').stat().st_size

if __name__ == '__main__':
    for result in ThreadPoolExecutor(max_workers=5).map(render,SOURCES.items()): print(result)
