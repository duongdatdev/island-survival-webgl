import fs from 'node:fs';
import path from 'node:path';
import {chromium} from '@playwright/test';
const dir=path.dirname(new URL(import.meta.url).pathname.replace(/^\/(.:)/,'$1'));
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;');
function diagram(key,rows){
 const W=1100,H=120+rows.length*150, main=370, side=890;
 let elements=[],edges=[];
 const txt=(x,y,lines,size=26)=>elements.push(`<text data-max-width="${x===main?(size===22?225:375):295}" x="${x}" y="${y-(lines.length-1)*15}" font-family="Arial" font-size="${size}" text-anchor="middle">${lines.map((t,i)=>`<tspan x="${x}" dy="${i?30:0}">${esc(t)}</tspan>`).join('')}</text>`);
 const line=(pts,label,x,y)=>{edges.push(`<polyline points="${pts.map(p=>p.join(',')).join(' ')}" fill="none" stroke="#111" stroke-width="2" marker-end="url(#arrow)"/>`);if(label)elements.push(`<text x="${x}" y="${y}" font-family="Arial" font-size="23" fill="#111">${label}</text>`);};
 elements.push(`<circle cx="${main}" cy="30" r="12" fill="#111"/>`);
 rows.forEach((r,i)=>{
  const y=100+i*150;
  if(r.d){elements.push(`<polygon points="${main},${y-55} ${main+175},${y} ${main},${y+55} ${main-175},${y}" fill="white" stroke="#111" stroke-width="2"/>`);txt(main,y+9,r.t,22);}
  else {elements.push(`<rect x="${main-200}" y="${y-43}" width="400" height="86" rx="10" fill="white" stroke="#111" stroke-width="2"/>`);txt(main,y+9,r.t);}
  const top=y-(r.d?55:43),prev=i?100+(i-1)*150+(rows[i-1].d?55:43):42;
  line([[main,prev],[main,top]],i&&rows[i-1].d?'Có':'',main+12,prev+29);
  if(r.no){
   elements.push(`<rect x="${side-160}" y="${y-43}" width="320" height="86" rx="10" fill="white" stroke="#111" stroke-width="2"/>`);txt(side,y+9,r.no);
   line([[main+175,y],[side-160,y]],'Không',main+182,y-13);
   // Each failed branch ends locally; no long return line crosses another branch.
   line([[side,y+43],[side,y+62]]);
   elements.push(`<circle cx="${side}" cy="${y+74}" r="10" fill="white" stroke="#111" stroke-width="2"/><circle cx="${side}" cy="${y+74}" r="6" fill="#111"/>`);
  }
 });
 const end=H-28, last=100+(rows.length-1)*150+43;
 line([[main,last],[main,end-12]]);elements.push(`<circle cx="${main}" cy="${end}" r="12" fill="white" stroke="#111" stroke-width="2"/><circle cx="${main}" cy="${end}" r="8" fill="#111"/>`);
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="100%" height="100%" fill="white"/><defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="#111"/></marker></defs>${edges.join('')}${elements.join('')}</svg>`;
 fs.writeFileSync(path.join(dir,`Hinh-${key}.svg`),svg);return {key,svg,W,H};
}
const all=[
 diagram('3-9',[
  {t:['Người chơi mở chế tạo','và chọn công thức']},
  {t:['Mở khóa, đủ','nguyên liệu?'],d:true,no:['Hiện điều kiện thiếu;','không trừ vật tư']},
  {t:['Chế tạo','tức thời?'],d:true,no:['Chuyển sang UC17','(Hình 3.12 và 3.20)']},
  {t:['Đủ sức chứa','đầu ra?'],d:true,no:['Báo túi đầy;','giữ nguyên nguyên liệu']},
  {t:['Giao dịch trừ nguyên liệu','và thêm sản phẩm']},
  {t:['Cập nhật túi đồ,','tiến trình và giao diện']}
 ]),
 diagram('3-11',[
  {t:['Người chơi chọn thoát đảo','hoặc tuyến kết thúc']},
  {t:['Đang ở chế độ','Campaign?'],d:true,no:['Classic: kiểm tra bè,','chạy cảnh nếu đủ']},
  {t:['Đủ điều kiện','tuyến đã chọn?'],d:true,no:['Hiện điều kiện thiếu;','tiếp tục chuẩn bị']},
  {t:['Lưu checkpoint','thành công?'],d:true,no:['Dừng khởi hành;','giữ nguyên vật tư']},
  {t:['Giao dịch trừ','vật tư thành công?'],d:true,no:['Vật tư đã thay đổi;','yêu cầu chuẩn bị lại']},
  {t:['Lưu chuyến đi','thành công?'],d:true,no:['Hoàn vật tư đã trừ;','hủy chuyến đi, báo lỗi']},
  {t:['Bắt đầu thử thách','bè buồm hoặc cứu hộ']},
  {t:['Xử lý kết quả và phục hồi','theo Hình 3.19']}
 ]),
 diagram('3-12',[
  {t:['Người chơi chọn công thức','sản xuất tại trạm']},
  {t:['Hợp lệ, hàng đợi','còn chỗ?'],d:true,no:['Từ chối, thông báo;','giữ nguyên vật tư']},
  {t:['Trừ nguyên liệu','thành công?'],d:true,no:['Báo thiếu nguyên liệu;','không tạo lượt']},
  {t:['Tạo job trong hàng đợi;','ghi nhận trạng thái sản xuất']},
  {t:['Có nhiên liệu,','đầu ra còn chỗ?'],d:true,no:['Giữ tiến độ chờ;','bổ sung rồi tiếp tục']},
  {t:['Xử lý theo thời gian mô phỏng;','tiêu hao nhiên liệu']},
  {t:['Hoàn thành; đưa sản phẩm','vào kho của trạm']},
  {t:['Người chơi lấy thành phẩm;','phần dư vẫn ở trạm']}
 ]),
 diagram('3-13',[
  {t:['Người chơi chọn thiết bị','Campaign cần sửa']},
  {t:['Đủ điều kiện','tiếp cận?'],d:true,no:['Hiện điều kiện thiếu;','không trừ vật tư']},
  {t:['Kiểm tra loại thiết bị,','trạng thái và vật tư']},
  {t:['Vật tư đã lắp','hoặc đủ để lắp?'],d:true,no:['Báo thiếu / đã hoàn tất;','không trừ thêm vật tư']},
  {t:['Tháp: giao dịch sửa radio, máy phát.','Trạm: lắp và chỉnh mạch điện.']},
  {t:['Thiết bị','hoạt động?'],d:true,no:['Giữ vật tư đã lắp;','chỉnh mạch và thử lại']},
  {t:['Cập nhật tiến trình thiết bị','và điều kiện tuyến cứu hộ']},
  {t:['Yêu cầu lưu mốc;','báo lỗi nếu chưa ghi được']}
 ])
];
const browser=await chromium.launch({headless:true,channel:'chrome'});
for(const item of all){const page=await browser.newPage({viewport:{width:item.W,height:item.H},deviceScaleFactor:2});await page.setContent(item.svg);const checks=await page.evaluate(()=>[...document.querySelectorAll('text[data-max-width]')].map(el=>{const max=+el.dataset.maxWidth;const w=el.getBBox().width;if(w>max)el.setAttribute('font-size',(+el.getAttribute('font-size')*max/w).toFixed(2));return {text:el.textContent,font:+el.getAttribute('font-size'),width:el.getBBox().width,max};}));await page.screenshot({path:path.join(dir,`Hinh-${item.key}.png`)});fs.writeFileSync(path.join(dir,`Hinh-${item.key}.svg`),await page.locator('svg').evaluate(x=>x.outerHTML));await page.close();console.log(item.key,item.W*2,item.H*2,'minFont',Math.min(...checks.map(x=>x.font)).toFixed(1),'overflow',checks.filter(x=>x.width>x.max+1).length);}
await browser.close();
