import fs from 'node:fs';
import path from 'node:path';
import {chromium} from '@playwright/test';
const dir=path.dirname(new URL(import.meta.url).pathname.replace(/^\/(.:)/,'$1'));
const plans={
'3-7':[
 {p:1,t:['Mở quản lý thế giới']},
 {t:['Đọc và hiển thị','danh sách thế giới']},
 {p:1,t:['Chọn tạo; nhập tên, seed,','chế độ và độ khó']},
 {d:1,t:['Cấu hình hợp lệ,','tên không trùng?'],no:['Báo dữ liệu không hợp lệ;','không tạo thế giới']},
 {t:['Tạo metadata và ghi','thế giới mới vào IndexedDB']},
 {d:1,t:['Ghi thành công?'],no:['Thông báo lỗi lưu trữ;','không báo tạo thành công']},
 {t:['Cập nhật danh sách','và trạng thái thế giới']}
],
'3-8':[
 {p:1,t:['Tiếp cận tài nguyên','hoặc rương phần thưởng']},
 {d:1,t:['Có mục tiêu','trong phạm vi?'],no:['Không hiện gợi ý','thu thập']},
 {t:['Hiển thị gợi ý tương tác']},
 {p:1,t:['Nhấn phím tương tác']},
 {t:['Thử giao vật phẩm vào túi;','rương giao toàn bộ phần thưởng']},
 {d:1,t:['Giao thành công?'],no:['Báo túi không đủ chỗ;','giữ vật phẩm ở nguồn']},
 {t:['Thu hoặc cập nhật đối tượng;','mở bản thiết kế nếu có']},
 {t:['Cập nhật giao diện,','hiệu ứng và thống kê']}
],
'3-9':[
 {p:1,t:['Mở chế tạo,','chọn công thức']},
 {d:1,t:['Chế tạo tức thời?'],no:['Xử lý tại trạm theo UC17','(Hình 3.12 và 3.20)']},
 {t:['Kiểm tra công thức, mở khóa','và nguyên liệu theo chế độ']},
 {d:1,t:['Đủ điều kiện?'],no:['Từ chối; không trừ','nguyên liệu']},
 {t:['Chụp trạng thái các kho;','trừ vật tư, thử thêm sản phẩm']},
 {d:1,t:['Thêm thành công?'],no:['Khôi phục các kho đã đổi;','báo không đủ chỗ']},
 {t:['Xác nhận giao dịch;','cập nhật túi và giao diện']}
],
'3-10':[
 {p:1,t:['Tiếp cận bè;','chọn lắp bộ phận']},
 {d:1,t:['Chế độ Campaign?'],no:['Classic: lắp phần còn thiếu','theo thứ tự nếu gần bè','và có vật phẩm trong túi']},
 {t:['Campaign: kiểm tra mã, chưa lắp;','yêu cầu khung trước phần khác']},
 {d:1,t:['Hợp lệ và có','bộ phận trong túi?'],no:['Hiện yêu cầu còn thiếu;','không trừ thêm vật phẩm']},
 {t:['Trừ một bộ phận;','bật cờ tương ứng trên bè']},
 {t:['Cập nhật mô hình và thống kê;','Campaign lên lịch lưu mốc']}
],
'3-11':[
 {p:1,t:['Chọn thoát đảo','hoặc tuyến kết thúc']},
 {d:1,t:['Chế độ Campaign?'],no:['Classic: kiểm tra bè,','phạm vi; đủ thì rời đảo,','thiếu thì chuẩn bị tiếp']},
 {d:1,t:['Đủ điều kiện','tuyến đã chọn?'],no:['Hiện điều kiện còn thiếu;','không trừ vật tư']},
 {t:['Chụp trạng thái căn cứ;','thử lưu checkpoint']},
 {d:1,t:['Lưu checkpoint','thành công?'],no:['Dừng và báo lỗi ghi;','giữ nguyên vật tư']},
 {t:['Chụp túi; giao dịch trừ vật tư']},
 {d:1,t:['Trừ thành công?'],no:['Báo vật tư đã thay đổi;','yêu cầu chuẩn bị lại']},
 {t:['Khởi tạo thử thách, giữ chờ;','thử lưu trạng thái chuyến đi']},
 {d:1,t:['Lưu chuyến đi','thành công?'],no:['Hoàn vật tư đã trừ;','hủy thử thách, báo lỗi']},
 {t:['Cho phép chơi thử thách;','xử lý kết quả theo Hình 3.19']}
],
'3-12':[
 {p:1,t:['Chọn công thức','có thời gian tại trạm']},
 {d:1,t:['Hợp lệ và trừ','vật tư thành công?'],no:['Báo nguyên nhân;','không tạo job']},
 {t:['Thêm job vào hàng đợi;','chưa cần nhiên liệu để xếp lượt']},
 {p:1,t:['Theo dõi; thêm nhiên liệu','hoặc lấy bớt đầu ra'],merge:1},
 {d:1,t:['Đầu ra còn chỗ,','đủ nhiên liệu?'],no:['Giữ job và tiến độ chờ;','kiểm tra lại khi cập nhật'],back:3,gutter:1205},
 {t:['Tăng tiến độ theo mô phỏng;','tiêu hao nhiên liệu khi cần']},
 {d:1,t:['Job đã hoàn thành?'],no:['Tiếp tục mô phỏng','ở bước cập nhật sau'],back:3,gutter:1240},
 {t:['Thêm đầu ra vào kho trạm;','xóa job hoàn thành']},
 {p:1,t:['Chọn lấy thành phẩm']},
 {t:['Chuyển theo sức chứa túi;','phần chưa nhận vẫn ở trạm']}
],
'3-13':[
 {p:1,t:['Chọn thiết bị cần sửa']},
 {d:1,t:['Bảng khí tượng?'],no:['Tháp: kiểm tra chưa sửa,','cấp 3, tọa độ; trừ vật tư','rồi ghi tháp đã sửa nếu đạt']},
 {t:['Nếu chưa lắp: kiểm tra vị trí,','cổng trạm và vật tư để lắp']},
 {d:1,t:['Đã lắp hoặc lắp','vật tư thành công?'],no:['Báo không thể lắp;','không trừ thêm vật tư']},
 {p:1,t:['Xoay đầu nối;','chọn thử mạch']},
 {d:1,t:['Mạch đạt yêu cầu?'],no:['Hiện lỗi mạch;','giữ vật tư đã lắp,','cho phép chỉnh tiếp']},
 {t:['Ghi thiết bị hoạt động;','phát sự kiện, lên lịch lưu mốc']}
]};
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;');
const browser=await chromium.launch({headless:true,channel:'chrome'});
const page=await browser.newPage({deviceScaleFactor:1.5});
for(const [key,rows] of Object.entries(plans)){
 const W=1320,H=210+rows.length*145, px=170,sx=665,side=1030,exit=1290;
 let e=[],edges=[];
 const txt=(x,y,t,max,size=25)=>e.push(`<text x="${x}" y="${y-(t.length-1)*15}" text-anchor="middle" font-family="Arial" font-size="${size}" data-max-width="${max}">${t.map((s,i)=>`<tspan x="${x}" dy="${i?30:0}">${esc(s)}</tspan>`).join('')}</text>`);
 const line=(pts,label,x,y)=>{edges.push(`<polyline points="${pts.map(p=>p.join(',')).join(' ')}" fill="none" stroke="#111" stroke-width="2" marker-end="url(#arrow)"/>`);if(label)e.push(`<text x="${x}" y="${y}" font-family="Arial" font-size="21">${label}</text>`)};
 const diamond=(x,y,r=10)=>e.push(`<polygon points="${x},${y-r} ${x+r},${y} ${x},${y+r} ${x-r},${y}" fill="white" stroke="#111" stroke-width="2"/>`);
 e.push(`<rect x="2" y="2" width="${W-4}" height="${H-4}" fill="none" stroke="#111" stroke-width="2"/><path d="M340 2V${H-2} M2 60H${W-2}" fill="none" stroke="#111" stroke-width="2"/>`);
 txt(px,40,['Người chơi'],300,28);txt(830,40,['Hệ thống Game'],800,28);
 e.push(`<circle cx="${px}" cy="92" r="11" fill="#111"/>`);
 let last={x:px,y:103},exitLast=null;
 rows.forEach((r,i)=>{
  const y=165+i*145,x=r.p?px:sx,half=r.d?65:42;
  if(r.merge){diamond(x,y-66);line([[last.x,last.y],[last.x,y-90],[x,y-90],[x,y-76]]);line([[x,y-56],[x,y-half]]);}
  else if(last.x===x)line([[x,last.y],[x,y-half]],i&&rows[i-1].d?'Có':'',x+12,last.y+23);
  else line([[last.x,last.y],[last.x,y-75],[x,y-75],[x,y-half]],i&&rows[i-1].d?'Có':'',last.x+12,last.y+23);
  if(r.d){e.push(`<polygon points="${x},${y-65} ${x+145},${y} ${x},${y+65} ${x-145},${y}" fill="white" stroke="#111" stroke-width="2"/>`);txt(x,y+5,r.t,200,23);}
  else {const w=r.p?290:410;e.push(`<rect x="${x-w/2}" y="${y-42}" width="${w}" height="84" rx="10" fill="white" stroke="#111" stroke-width="2"/>`);txt(x,y+9,r.t,w-24);}
  if(r.no){
   const bh=r.no.length>2?108:84;
   e.push(`<rect x="${side-150}" y="${y-bh/2}" width="300" height="${bh}" rx="10" fill="white" stroke="#111" stroke-width="2"/>`);txt(side,y+9,r.no,278,24);
   line([[x+145,y],[side-150,y]],'Không',x+147,y-12);
   if(r.back!==undefined){const target=rows[r.back].p?px:sx,ty=165+r.back*145-66;line([[side+150,y],[r.gutter,y],[r.gutter,ty],[target+10,ty]]);}
   else {diamond(exit,y);line([[side+150,y],[exit-10,y]]);if(exitLast!==null)line([[exit,exitLast+10],[exit,y-10]]);exitLast=y;}
  }
  last={x,y:y+half};
 });
 const mergeY=H-78;diamond(sx,mergeY,12);
 if(last.x===sx)line([[sx,last.y],[sx,mergeY-12]]);else line([[last.x,last.y],[last.x,mergeY],[sx-12,mergeY]]);
 if(exitLast!==null)line([[exit,exitLast+10],[exit,mergeY],[sx+12,mergeY]]);
 line([[sx,mergeY+12],[sx,H-36]]);
 e.push(`<circle cx="${sx}" cy="${H-23}" r="13" fill="white" stroke="#111" stroke-width="2"/><circle cx="${sx}" cy="${H-23}" r="8" fill="#111"/>`);
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="white"/><defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#111"/></marker></defs>${edges.join('')}${e.join('')}</svg>`;
 await page.setViewportSize({width:W,height:H});await page.setContent('<style>html,body{margin:0;padding:0}</style>'+svg);
 const qa=await page.evaluate(()=>{let bad=[];for(const t of document.querySelectorAll('text[data-max-width]')){const max=+t.dataset.maxWidth;while(t.getBBox().width>max&&+t.getAttribute('font-size')>22)t.setAttribute('font-size',+t.getAttribute('font-size')-1);if(t.getBBox().width>max)bad.push(t.textContent)}return bad});
 if(qa.length)throw Error(key+' text overflow '+qa);
 fs.writeFileSync(path.join(dir,`Corrected-${key}.svg`),await page.locator('svg').evaluate(n=>n.outerHTML));
 await page.screenshot({path:path.join(dir,`Corrected-${key}.png`)});
 console.log(key,W,H,'overflow=0; lanes=2; activityFinal=1');
}
await browser.close();
