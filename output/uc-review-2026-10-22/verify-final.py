from pathlib import Path
from zipfile import ZipFile
from lxml import etree
import fitz, re, json
from PIL import Image, ImageDraw

folder=Path(__file__).parent
pdf=fitz.open(folder/'word-final-qa.pdf')
mapping={}
for i,page in enumerate(pdf):
    text=page.get_text()
    for match in re.finditer(r'Hình\s+3\.(\d+)\s*:',text):
        mapping[int(match.group(1))]=i+1
pages=sorted({mapping[n] for n in range(7,22)}|{5,6, mapping[7]-1, mapping[14]-1,80,mapping[1]})
for number in pages:
    pdf[number-1].get_pixmap(matrix=fitz.Matrix(1.6,1.6)).save(folder/f'qa-page-{number}.png')
for name,nums in [('activity',list(range(7,14))),('sequence',list(range(14,22)))]:
    sheet=Image.new('RGB',(1600,2200),'#dddddd');draw=ImageDraw.Draw(sheet)
    for j,n in enumerate(nums):
        im=Image.open(folder/f'qa-page-{mapping[n]}.png').convert('RGB');im.thumbnail((390,1050))
        x=(j%4)*400;y=(j//4)*1100
        draw.text((x+10,y+5),f'Figure 3.{n}, page {mapping[n]}',fill='black')
        sheet.paste(im,(x+(400-im.width)//2,y+25))
    sheet.save(folder/f'final-{name}-pages.png')
ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main','wp':'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing'}
with ZipFile(r'D:\Bao-Cao-Thuc-Tap-Duong-Bao-Dat (1).docx') as z:
    root=etree.fromstring(z.read('word/document.xml'))
    texts=[''.join(p.xpath('.//w:t/text()',namespaces=ns)) for p in root.xpath('//w:p',namespaces=ns)]
    captions=[t for t in texts if re.match(r'Hình 3\.\d+:',t)]
    info={
        'pageCount':len(pdf),'figurePages':mapping,'checkedPages':pages,
        'preconditions':sum('Điều kiện kích hoạt (Preconditions)' in t for t in texts),
        'chapter3Captions':len(captions),'uniqueCaptions':len(set(captions)),
        'correctedPictureCount':len(root.xpath('//wp:docPr[starts-with(@title,"UML_CORRECTED")]',namespaces=ns)),
        'references':[t for t in texts if re.match(r'\[(12|13|14)\]',t)],
        'activityIntro':[t for t in texts if t.startswith('Các Hình 3.7')],
        'sequenceIntro':[t for t in texts if t.startswith('Các Hình 3.14')]
    }
(folder/'final-verification.json').write_text(json.dumps(info,ensure_ascii=False,indent=2),encoding='utf8')
print(json.dumps(info,ensure_ascii=False,indent=2))
