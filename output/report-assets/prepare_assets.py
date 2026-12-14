from pathlib import Path
from PIL import Image
import base64,json
root=Path(__file__).parent
project=root.parents[1]
downloads=Path(r'C:\Users\DuongDat\Downloads')
records=[]
def add(caption,source,width=450,heightmax=590,replace=False,new_caption=None):
    im=Image.open(source).convert('RGB')
    im.thumbnail((1500,2000))
    path=root/(caption.replace('.','-')+'.jpg')
    im.save(path,quality=88,optimize=True)
    w,h=im.size
    width=min(width,heightmax*w/h)
    records.append(dict(caption=caption,base64=base64.b64encode(path.read_bytes()).decode(),width=width,height=width*h/w,replace=replace,newCaption=new_caption))

add('Hình 2.2.',project/'.cache/graphics-audit-2026-10-18/beach.png')
add('Hình 2.3.',project/'.cache/game-ui-review/classic-inventory.png')
add('Hình 2.4.',project/'.cache/recipe-details-results/smoked-ocean-fish.png',new_caption='Hình 2.4. Chi tiết công thức chế tạo và nguyên liệu trong Campaign')
add('Hình 2.5.',project/'docs/images/biome-mangrove.png',new_caption='Hình 2.5. Khu vực rừng ngập mặn trên đảo Campaign')
add('Hình 2.6.',project/'.cache/graphics-audit-2026-10-18/jungle-night.png',new_caption='Hình 2.6. Môi trường rừng rậm vào ban đêm')
add('Hình 2.7.',project/'docs/images/biome-wildlife.png',new_caption='Hình 2.7. Hươu, dê núi và kỳ đà trong môi trường Campaign')
add('Hình 2.8.',project/'docs/images/raft-escape.png',new_caption='Hình 2.8. Khu vực bè và gợi ý nâng cấp trong Classic')
add('Hình 2.9.',project/'.cache/performance/ending-duration-2026-10-11T01-17-21-729Z-raft.png',new_caption='Hình 2.9. Màn hình hoàn thành tuyến bè trong Campaign')
# Keep diagram raster output lossless.
def diagram(caption,source,width,heightmax=590):
    im=Image.open(source)
    w,h=im.size
    width=min(width,heightmax*w/h)
    records.append(dict(caption=caption,base64=base64.b64encode(Path(source).read_bytes()).decode(),width=width,height=width*h/w,replace=True))
diagram('Hình 3.1:',downloads/'Hinh-3-1-Kien-truc-Island-Survival-final.png',445)
diagram('Hình 3.2:',downloads/'Hinh-3-2-Luong-choi-Classic-Campaign-insert.png',450)
diagram('Hình 3.8:',root/'Hinh-3-8.png',450)
for n,w in [(9,430),(10,420),(11,450),(12,430),(13,450)]:
    diagram(f'Hình 3.{n}:',root/f'Hinh-3-{n}.png',w)
(root/'assets.json').write_text(json.dumps(records,ensure_ascii=False),encoding='utf-8')
print('Prepared',len(records),'images')
