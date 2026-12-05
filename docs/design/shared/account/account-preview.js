/* Local design fixture. No account/auth API is called. Production keeps account.js. */
(() => {
 'use strict';
 const $ = s => document.querySelector(s);
 const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const icon = n => n==='circle'?'<span class="icon neutral-circle" aria-hidden="true"></span>':`<svg class="icon" aria-hidden="true" focusable="false"><use href="../../../../src/aicefr/api/static/icons.svg#i-${esc(n==='x-circle'?'x':n)}"></use></svg>`;
 const google = '<svg class="google-logo" viewBox="0 0 48 48" width="22" height="22" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
 const iconNames=['user','star','leaf','heart','flame','sparkle','trophy','target','cap','plane','briefcase','bowl','chip','house','news'];
 const iconLabels=['người','ngôi sao','chiếc lá','trái tim','ngọn lửa','tia sáng','cúp','hồng tâm','mũ tốt nghiệp','máy bay','cặp tài liệu','bát','vi mạch','ngôi nhà','tờ báo'];
 const colors=['daily','education','travel','career','food','health','technology','environment','people','society'];
 const colorLabels=['xanh ngọc','xanh mực','xanh trời','tím','cam','hồng đỏ','chàm','xanh lá','nâu đất','xám xanh'];
 const roleNames={student:'Sinh viên',teacher:'Giảng viên',admin:'Quản trị viên'};
 const roleHomes={student:'/practice',teacher:'/review',admin:'/admin'};
 const q=new URLSearchParams(location.search);
 let state=q.get('state')||'profile',role=['student','teacher','admin'].includes(q.get('role'))?q.get('role'):'student';
 let theme=q.get('theme')==='dark'?'dark':'light',world=['forest','volcano','snow','river','desert','flowers'].includes(q.get('world'))?q.get('world'):'forest';
 if(!q.has('theme')){const pref=localStorage.getItem('account-design-theme');if(pref==='light'||pref==='dark')theme=pref;else if(pref==='system')theme=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}
 let catalog=[],metadata={},tab='profile',me={},draftIcon='leaf',draftColor='environment',flow='',timer=0,toastTimer=0;
 let preferLarge=false,sessionRows=2,googleLinked=true,pushEnabled=false;
 const defaultMe=()=>({name:role==='student'?'Học viên mẫu':role==='teacher'?'Giảng viên mẫu':'Quản trị viên mẫu',email:'hocvien@example.com',icon:'leaf',color:'environment',googleVerified:true,mailVerified:true,reminders:true});
 const notice=(text,kind='info')=>`<div class="notice ${kind}" role="status">${icon(kind==='ok'?'check-circle':kind==='error'?'alert':kind==='info'?'info':'alert')}<span>${esc(text)}</span></div>`;
 const hint=text=>`<p class="hint">${icon('info')}<span>${esc(text)}</span></p>`;
 const btn=(text,action,kind='primary',disabled=false,extra='')=>`<button type="button" class="btn ${kind}" ${action?`data-action="${action}"`:''} ${disabled?'disabled':''} ${extra}>${esc(text)}</button>`;
 const field=(id,label,value='',type='text',attrs='')=>`<div class="field"><label for="${id}">${esc(label)}</label><input id="${id}" type="${type}" value="${esc(value)}" ${attrs}></div>`;
 const card=(id,title,symbol,body,classes='')=>`<section class="card ${classes}" id="${id}" aria-labelledby="${id}-h"><div class="card-head"><span class="plate ${symbol==='alert'?'danger-plate':''}">${symbol==='google'?google:icon(symbol)}</span><h2 id="${id}-h">${esc(title)}</h2></div>${body}</section>`;
 const skeleton=()=>'<div class="skeleton" aria-hidden="true"></div><div class="skeleton short" aria-hidden="true"></div>';
 const first=()=>/^R0[456]/.test(state);
 function toast(text){clearTimeout(toastTimer);$('#preview-toast').textContent=text;$('#preview-toast').hidden=false;toastTimer=setTimeout(()=>$('#preview-toast').hidden=true,3500);}
 function updateUrl(){history.replaceState(null,'',`${location.pathname}?${new URLSearchParams({state,role,theme,world})}${['profile','security','data'].includes(state)?'#'+state:''}`);}
 function bannerUrl(){const day=theme==='dark'?'night':'day';return world==='forest'?`../../student/results-spacious/forest-banner-${day}.png`:`../banners-v3/${world}-${day}.png`;}
 function banner(){return `<header class="hero" style="background-image:url('${bannerUrl()}')"><div class="hero-copy"><div class="eyebrow">CÙNG NHAU LUYỆN NÓI</div><h1>Tài khoản cá nhân</h1><p>Quản lý hồ sơ và cài đặt của bạn.</p></div></header>`;}
 function identity(loading=false){return `<div class="identity-bar">${loading?'<div class="skeleton short"></div>':`<span class="avatar-lg" id="avatar-preview" style="--avatar:var(--t-${draftColor})">${icon(draftIcon)}</span><div><strong id="identity-name">${esc(me.name)}</strong><p>${roleNames[role]}</p></div>`}</div>`;}
 function tabs(){return `<nav class="account-tabs" role="tablist" aria-label="Các mục của tài khoản">${[['profile','Hồ sơ','user'],['security','Bảo mật','shield'],...(role==='student'?[['data','Dữ liệu','file-check']]:[])].map(([key,label,sym])=>`<button type="button" id="tab-${key}" data-tab="${key}" role="tab" aria-selected="${tab===key}" aria-controls="panel-${key}" tabindex="${tab===key?0:-1}">${icon(sym)}${label}</button>`).join('')}</nav>`;}
 function contact(){
  if(state==='L04')return card('contact-card','Họ tên và email','user',skeleton()+skeleton());
  const moving=['C02','C03','C05','C06','C07'].includes(state),long=state==='C08'||['C05','C06','C07'].includes(state);
  const email=state==='C01'?'':long?'minhanh.hocvien@example.com':moving||state==='C04'?'moi@example.com':state==='L05'?'':me.email;
  const name=state==='L05'?'':long?'Nguyễn Hoàng Minh Anh':me.name;
  const msg={C04:['Đã lưu họ tên và email.','ok'],C05:['Email này đã có tài khoản khác.','error'],C06:['Nhập đúng mật khẩu hiện tại để đổi email. Tài khoản tạm khóa. Thử lại sau 14:30.','error'],C07:['Mất kết nối, hãy thử lại.','error']}[state];
  return card('contact-card','Họ tên và email','user',`<form id="contact-form" novalidate>${field('contact-name','Họ và tên',name,'text','maxlength="80" autocomplete="name" required')}${field('contact-email','Email đăng nhập',email,'email','maxlength="254" autocomplete="email" autocapitalize="none" spellcheck="false" required')}<p class="hint" id="contact-hint">${esc(state==='C01'?'Tài khoản chưa có email. Thêm email để đăng nhập bằng email hoặc Google.':!me.googleVerified?'Email chưa được Google xác minh. Đăng nhập bằng Google với email này để xác minh.':'Google đã xác minh email này.')}</p><div id="contact-password-slot">${moving?contactPassword():''}</div><div class="actions"><button type="submit" id="contact-save" class="btn primary wide" ${state==='C03'?'disabled':''}>${state==='C03'?'Đang lưu…':'Lưu'}</button></div><div class="message" id="contact-message">${msg?notice(...msg):''}</div></form>`);
 }
 const contactPassword=()=>`<div id="contact-password-row">${field('contact-password','Mật khẩu hiện tại (để đổi email)',state==='C02'?'':'oldsample!23','password','autocomplete="current-password"')}</div>`;
 function emailCard(){
  if(['C01','L04','L05'].includes(state))return '';
  const unverified=!me.mailVerified||['E01','E02','E03','E04','E05','E08'].includes(state),sending=!['E05','E08b'].includes(state);
  const msg={E02:['Đã gửi mã tới email. Mã dùng được 10 phút.','ok'],E03:['Mã vừa được gửi; chờ một phút rồi gửi lại.','warn'],E04:['Mã xác minh không đúng hoặc đã hết hạn.','error'],E08:['Không kết nối được máy chủ. Hãy thử lại.','error'],E07:['Đã bật nhắc học qua email.','ok']}[state];
  return card('email-card','Email và nhắc học','message',notice(unverified?`${me.email} chưa xác minh.`:'Email đã xác minh.',unverified?'warn':'ok')+(!sending&&unverified?notice('Hệ thống chưa bật gửi email.'):'')+(unverified&&sending?`<form id="verify-form" novalidate>${field('verify-code','Mã 6 số trong email',['E04','E08'].includes(state)?'123456':'','text','maxlength="6" inputmode="numeric" autocomplete="one-time-code"')}<div class="actions"><button class="btn primary" type="submit">Xác minh</button>${btn('Gửi mã','send-code','')}</div></form>`:!unverified&&sending?`<label class="check-row"><input type="checkbox" id="reminders" ${me.reminders?'checked':''}>Nhắc tôi qua email lúc tối nếu hôm đó chưa luyện.</label>`:'')+`<div id="email-message" class="message">${msg?notice(...msg):''}</div>`);
 }
 function avatar(){const pending=state==='A02';return card('avatar-card','Ảnh đại diện','sparkle',`<p class="muted">Một biểu tượng và một màu, không dùng ảnh chụp.</p><fieldset><legend>Chọn biểu tượng</legend><div class="icon-picker">${iconNames.map((n,i)=>`<label class="pick" title="${iconLabels[i]}"><input type="radio" name="avatar-icon" value="${n}" aria-label="Biểu tượng ${iconLabels[i]}" ${draftIcon===n?'checked':''}><span class="pick-face">${icon(n)}</span></label>`).join('')}</div></fieldset><fieldset><legend>Chọn màu</legend><div class="color-picker">${colors.map((n,i)=>`<label class="pick color-pick" style="--swatch:var(--t-${n})" title="${colorLabels[i]}"><input type="radio" name="avatar-color" value="${n}" aria-label="Màu ${colorLabels[i]}" ${draftColor===n?'checked':''}><span class="pick-face"></span></label>`).join('')}</div></fieldset>${btn(pending?'Đang lưu…':'Lưu ảnh đại diện','save-avatar','primary wide',pending)}<div id="avatar-message" class="message">${state==='A03'?notice('Đã lưu ảnh đại diện.','ok'):state==='A04'?notice('Không lưu được.','error'):''}</div>`);}
 function display(){return card('display-card','Hiển thị trên máy này','eye',`<div class="display-fields"><div class="field"><label for="pref-theme">Giao diện</label><select id="pref-theme"><option value="system" ${state==='A05'?'selected':''}>Theo hệ thống</option><option value="light" ${state!=='A05'&&theme==='light'?'selected':''}>Sáng</option><option value="dark" ${state!=='A05'&&theme==='dark'?'selected':''}>Tối</option></select></div><div class="field"><label for="pref-font">Cỡ chữ</label><select id="pref-font"><option value="normal">Vừa</option><option value="large" ${preferLarge?'selected':''}>Lớn</option></select></div></div>${hint('Chỉ lưu trên trình duyệt này.')}`);}
 function push(){
  if(role!=='student'||state==='N07')return '';
  const messages={N03:'Đang xử lý…',N04:'Trình duyệt đang chặn thông báo của SpeakUp. Mở cài đặt trang để cho phép rồi tải lại.',N05:'Trình duyệt này không hỗ trợ thông báo đẩy.',N06:'Trên iPhone/iPad: bấm Chia sẻ, chọn Thêm vào Màn hình chính rồi mở SpeakUp từ đó.'};
  return card('push-card','Thông báo trên thiết bị này','bell',notice(messages[state]||(pushEnabled?'Đang bật trên thiết bị này.':'Đang tắt trên thiết bị này.'))+(!['N04','N05','N06'].includes(state)?btn(state==='N03'?'Đang xử lý…':pushEnabled?'Tắt thông báo':'Bật thông báo','push',pushEnabled?'':'primary',state==='N03','id="push-toggle"'):'')+(state==='N08'?notice('Chưa bật được thông báo. Thử lại sau.','error'):'')+hint('Báo khi bài nói chấm xong hoặc được giảng viên duyệt. Không kèm điểm. Đăng xuất là tắt trên thiết bị này.'));
 }
 function facts(){const loading=state==='L04',failed=state==='L05',missing=state==='L03';return card('facts-card','Thông tin đăng nhập','key',(failed?notice('Không tải được thông tin tài khoản, thử tải lại trang.','error'):'')+`<dl class="facts">${[['Vai trò',roleNames[role]],['Tạo lúc','20/11/2026'],['Đăng nhập gần nhất',missing?'Chưa có':'29/11/2026'],['Đổi mật khẩu gần nhất',missing?'Chưa có':'28/11/2026']].map(([k,v])=>`<div><dt>${k}</dt><dd>${loading?'—':failed?'Chưa có':v}</dd></div>`).join('')}</dl>`);}
 const passwordValues=()=>state==='W08'||state==='W08zero'||state==='R06'?['','','']:state==='W01'?['','newsample!45','newsample!45']:state==='W02'||state==='R05'?['oldsample!23','short','short']:state==='W03'?['oldsample!23','newsample!45','mismatch!45']:['oldsample!23','newsample!45','newsample!45'];
 function rules(values){const v=values[1],typed=v.trim().toLowerCase(),email=me.email.toLowerCase();const tests=[v.length>=8,!!v&&typed!==email&&typed!==email.split('@')[0],!!v&&v!==values[0]];return ['Từ 8 ký tự trở lên','Không là email hoặc phần trước @','Khác mật khẩu hiện tại'].map((label,i)=>`<li class="${!v?'neutral':tests[i]?'good':'bad'}" data-rule="${['length','email','different'][i]}">${icon(!v?'circle':tests[i]?'check-circle':'x-circle')}<span>${label}</span></li>`).join('');}
 function password(){
  const values=passwordValues(),pending=state==='W05'||state==='R05pending',type=state==='W04'?'text':'password';
  const msg={W01:['Hãy nhập mật khẩu hiện tại.','error'],W02:['Mật khẩu mới chưa đạt các điều kiện ở trên.','error'],W03:['Hai lần nhập mật khẩu mới chưa khớp nhau.','error'],W06:['Không đổi được mật khẩu.','error'],W07:['Không kết nối được máy chủ. Mật khẩu chưa được đổi.','error'],W08:['Đã đổi mật khẩu và đăng xuất 2 thiết bị khác.','ok'],W08zero:['Đã đổi mật khẩu.','ok'],R05:['Mật khẩu mới chưa đạt các điều kiện ở trên.','error'],R06:['Đã đổi mật khẩu.','ok']}[state];
  return card('password-card','Đổi mật khẩu','lock',`<form id="pw-form" novalidate>${field('pw-current','Mật khẩu hiện tại'+(first()?' (mật khẩu tạm trên phiếu)':''),values[0],type,'autocomplete="current-password" required')}${field('pw-new','Mật khẩu mới',values[1],type,'autocomplete="new-password" minlength="8" aria-describedby="pw-rules" required')}${field('pw-again','Nhập lại mật khẩu mới',values[2],type,'autocomplete="new-password" required')}<label class="check-row"><input type="checkbox" id="pw-show" ${state==='W04'?'checked':''}>Hiện mật khẩu đang gõ</label><ul class="pw-rules" id="pw-rules">${rules(values)}</ul><button type="submit" id="pw-save" class="btn primary wide" ${pending?'disabled':''}>${pending?'Đang lưu…':'Lưu mật khẩu mới'}</button>${first()?'':hint('Đổi xong, các thiết bị khác sẽ bị đăng xuất.')}<div id="pw-message" class="message">${msg?notice(...msg):''}</div></form>`);
 }
 function googleCard(){
  const unlinked=state==='G03'||state==='G07success'||!googleLinked;
  let text=state==='G01'?'Đăng nhập bằng Google chưa mở. Bạn vẫn đăng nhập bằng email và mật khẩu.':state==='G02'?'Đang kiểm tra…':unlinked?'Chưa liên kết. Liên kết để đăng nhập bằng Google thay cho mật khẩu.'+(state==='G03'?' Chỉ tài khoản thuộc tên miền example.edu.vn.':''):'Bạn có thể đăng nhập bằng Google hoặc mật khẩu.';
  return card('google-card','Đăng nhập bằng Google','google',(!['G01','G02'].includes(state)&&!unlinked?notice('Đã liên kết từ 28/11/2026.','ok'):'')+`<p>${esc(text)}</p>`+(!['G01','G02'].includes(state)?`<div class="actions">${unlinked?`<button type="button" class="btn primary" data-action="google-link">${google}Liên kết tài khoản Google</button>`:btn(state==='G06'?'Đang gỡ…':'Gỡ liên kết','google-unlink','',state==='G06')}</div>`:'')+(state==='G07'?notice('Không gỡ được liên kết Google.','error'):state==='G07success'?notice('Đã gỡ liên kết Google.','ok'):'')+hint('Google không nhận bản ghi âm hoặc kết quả.'));
 }
 function sessionRow(current,legacy=false){return `<li class="session-row">${icon(current?'check-circle':'user')}<div class="session-copy"><strong>${current?'Windows · Chrome':'Thiết bị không rõ'}</strong>${current?'<span class="badge">Máy này</span>':''}<span>${current?'Mật khẩu':legacy?'Mã khôi phục':'Google'}</span><span>Tạo: ${current?'29/11/2026 08:00':'28/11/2026 20:00'}</span><span>Hết hạn: ${current?'06/12/2026 08:00':'05/12/2026 20:00'}</span></div>${btn(!current&&state==='S05'?'Đang đăng xuất…':'Đăng xuất',current?'revoke-current':'revoke-session','',!current&&state==='S05')}</li>`;}
 function sessions(){let rows=state==='S01'?skeleton()+skeleton():state==='S03'?'<p class="empty-state">Không có phiên nào đang mở.</p>':state==='S04'?notice('Không tải được danh sách phiên.','error'):sessionRow(true)+(sessionRows>1&&!['S06','S07','S07success','S07none','S05success'].includes(state)?sessionRow(false,state==='S08'):'');return card('sessions-card','Phiên đăng nhập','users',`<ul class="session-list" aria-busy="${state==='S01'}">${rows.startsWith('<li')?rows:`<li>${rows}</li>`}</ul>`+btn(state==='S07'?'Đang xử lý…':'Đăng xuất khỏi các thiết bị khác','revoke-others','wide',state==='S07')+(state==='S08'?notice('Không đăng xuất được phiên này.','error'):state==='S05success'?notice('Đã đăng xuất phiên đó.','ok'):state==='S07success'?notice('Đã đăng xuất 2 thiết bị khác.','ok'):state==='S07none'?notice('Không có thiết bị nào khác đang đăng nhập.'):'')+hint('Thấy một phiên lạ thì đăng xuất nó rồi đổi mật khẩu.'));}
 function activity(){
  if(state==='L02')return card('activity-card','Hoạt động gần đây','clock','<p class="empty-state">Chưa có hoạt động nào được ghi.</p>','activity-card');
  const rows=state==='L02unknown'?[['account.custom_action','Bạn','29/11/2026 08:00','clock']]:state==='L01'?[['Đăng nhập bằng mật khẩu','Bạn','29/11/2026 08:00','key'],['Đăng nhập không thành công','Không rõ ai thử','28/11/2026 18:30','alert'],['Đổi vai trò','Quản trị viên','27/11/2026 09:00','users']]:[['Đăng nhập bằng mật khẩu','Bạn','29/11/2026 08:00','key'],['Đổi mật khẩu','Bạn','28/11/2026 19:00','lock'],['Đăng nhập không thành công','Không rõ ai thử','28/11/2026 18:30','alert'],['Liên kết Google','Bạn','28/11/2026 18:00','key']];
  return card('activity-card','Hoạt động gần đây','clock',`<ol class="activity-list">${rows.map(([title,actor,time,sym])=>`<li class="activity-item ${sym==='alert'?'failed':''}"><span class="event-icon">${icon(sym)}</span><div><strong>${esc(title)}</strong><p>${actor}</p></div><time>${time}</time></li>`).join('')}</ol>`,'activity-card');
 }
 const loss='Xoá vĩnh viễn tài khoản, bài nói, bản ghi âm và tiến độ học. Không khôi phục được; lượt đã mua cũng mất.';
 function dataPanel(){return `<div class="data-layout">${card('export-card','Dữ liệu của tôi','download',`<div class="export-inner"><div class="export-copy"><p>Tải về các bài đã nộp, bản chép lời, phép đo, điểm và lịch sử duyệt, kèm lời giải thích từng trường.</p></div>${btn(state==='D02'?'Đang tải…':'Tải toàn bộ dữ liệu (JSON)','export','primary',state==='D02','id="export-all"')}</div><div class="message" id="export-message">${state==='D03'?notice('Đã tải dữ liệu của bạn.','ok'):state==='D03error'?notice('Không tải được dữ liệu. Hãy thử lại sau.','error'):''}</div>`)}${card('delete-card','Xoá tài khoản','alert',notice(loss,'error')+`<form id="delete-form" novalidate>${field('delete-confirm','Gõ lại email đăng nhập để xác nhận',state==='D04'?'wrong@example.com':['D05','D06','D07'].includes(state)?me.email:'','text',`autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="254" placeholder="Nhập email của bạn" ${state==='D04noemail'?'disabled':''}`)}${state==='D04noemail'?notice('Tài khoản chưa có email để xác nhận. Thêm email trong Hồ sơ trước khi xoá.') :''}<button type="submit" class="btn danger" id="delete-button" ${!['D05','D07'].includes(state)?'disabled':''}>${state==='D06'?'Đang xoá…':'Xoá vĩnh viễn tài khoản'}</button><div class="message" id="delete-message">${state==='D07'?notice('Không xoá được tài khoản. Hãy thử lại sau.','error'):''}</div></form>`)}</div>`;}
 function paintChrome(){
  const pub=state==='D08'||state==='L06';document.body.classList.toggle('preview-public',pub);document.body.classList.toggle('staff',role!=='student');
  document.querySelectorAll('a.brand').forEach(a=>a.href=roleHomes[role]);
  for(const cls of ['student','teacher','admin'])document.body.classList.toggle('role-'+cls,role===cls);
  for(const el of document.querySelectorAll('.app-sidebar,.mobile-topbar,.app-tabbar'))el.hidden=pub;
  const nav=$('.app-sidebar .site-nav');
  const links=role==='student'?[['/practice','Lộ trình học','home'],['/','Nộp bài','mic'],['/my-progress','Kết quả','trend'],['/my-classes','Lớp của tôi','users']]:[['/review','Hàng đợi duyệt','inbox'],['/teach/classes','Lớp học','users'],['/teach','Lộ trình luyện','layers'],['/teach/tasks','Đề đánh giá','mic'],['/review/stats','Thống kê','chart'],['/credits','Lượt của tôi','star'],...(role==='admin'?[['/admin','Quản trị','shield']]:[])];
  nav.innerHTML=links.map(([url,label,sym])=>`<a href="${url}" data-preview-nav>${icon(sym)}<span class="nav-label">${label}</span></a>`).join('');
  const bottom=$('.app-tabbar');bottom.hidden=pub||role!=='student';bottom.querySelectorAll('a').forEach(a=>{const active=a.href.endsWith('/account');a.classList.toggle('on',active);a.classList.toggle('active',active);if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');a.dataset.previewNav='';});
  const avatar=$('.account-button .avatar');avatar.className=`avatar avatar-${me.color}`;avatar.style.setProperty('--avatar',`var(--t-${me.color})`);avatar.innerHTML=icon(me.icon);
  const tone=getComputedStyle($('#page')).getPropertyValue(`--t-${me.color}`).trim()||'#276b43';
  avatar.style.setProperty('color',tone,'important');avatar.style.setProperty('background',`color-mix(in srgb,${tone} 16%,var(--ac-card))`,'important');avatar.querySelector('svg').style.setProperty('color',tone,'important');
  document.body.style.setProperty('--account-avatar-color',`var(--t-${me.color})`);
  $('.who-name').textContent=me.name;$('.who-role').textContent=roleNames[role];$('.account-panel-name').textContent=me.name;
  $('.account-button').setAttribute('aria-label',`Tài khoản ${me.name}, ${roleNames[role]}`);
 }
 function render(){
  document.documentElement.dataset.theme=theme;
  const p=$('#page');p.classList.toggle('large-font',preferLarge);p.dataset.case=state;
  const pageNote=state==='G08'?notice('Đã liên kết tài khoản Google.','ok'):state==='G08error'?notice('Không liên kết được tài khoản Google.','error'):'';
  if(state==='L06'||state==='D08')p.innerHTML=`<section class="card logged-out"><span class="plate">${icon(state==='D08'?'check-circle':'lock')}</span><h1>${state==='D08'?'Tài khoản đã được xoá':'Đăng nhập để tiếp tục.'}</h1>${state==='L06'?btn('Đăng nhập lại','login','primary'):''}</section>`;
  else if(first())p.innerHTML=`<div class="restricted"><h1 class="restricted-title">Tài khoản cá nhân</h1>${identity()}${notice('Bạn đang dùng mật khẩu tạm do quản trị viên cấp. Hãy đặt mật khẩu của riêng bạn.','warn')}${password()}</div>`;
  else p.innerHTML=banner()+identity(state==='L04')+pageNote+tabs()+`<div id="panel-${tab}" role="tabpanel" aria-labelledby="tab-${tab}" tabindex="0">`+(tab==='profile'?`<div class="profile-layout"><div class="column">${contact()}${emailCard()}${['L04','L05'].includes(state)?'':push()}</div><div class="column">${['L04','L05'].includes(state)?card('avatar-card','Ảnh đại diện','sparkle',skeleton()+skeleton()):avatar()}${display()}${facts()}</div></div>`:tab==='security'?`<div class="security-layout">${password()}<div class="column">${googleCard()}${sessions()}</div></div>${activity()}`:dataPanel())+'</div>';
  if(state==='L05')$('#contact-hint').textContent='Chưa tải được thông tin tài khoản.';
  paintChrome();$('#case').value=state;$('#role').value=role;$('#theme').value=theme;$('#world').value=world;$('#case-note').textContent=metadata[state]?`${metadata[state].id} · ${metadata[state].name}. Dữ liệu minh hoạ theo inventory.`:'Bố cục tham chiếu; dữ liệu minh hoạ.';$('#flow-note').textContent=flow;
  updateUrl();
 }
 function tabFor(id){return id==='data'||id.startsWith('D')?'data':id==='security'||/^[WGSL]/.test(id)&&!['L03','L04','L05'].includes(id)?'security':'profile';}
 function setState(id){
  if(!catalog.some(x=>x[0]===id))id='profile';clearTimeout(timer);$('#preview-toast').hidden=true;state=id;flow='';preferLarge=id==='A06'||id==='profile'&&localStorage.getItem('account-design-font')==='large';
  if(id==='R01')role='student';if(id==='R02')role='teacher';if(id==='R03')role='admin';
  if(id.startsWith('D'))role='student';
  me=defaultMe();if(id==='E06')me.reminders=false;if(['C01','D04noemail'].includes(id)){me.email='';me.googleVerified=false;me.mailVerified=false;me.reminders=false;}if(id==='C04'){me.email='moi@example.com';me.googleVerified=false;me.mailVerified=false;me.reminders=false;}if(id==='C08'){me.name='Nguyễn Hoàng Minh Anh';me.email='minhanh.hocvien@example.com';me.googleVerified=false;}draftIcon=me.icon;draftColor=me.color;sessionRows=2;googleLinked=true;pushEnabled=id==='N02';tab=tabFor(id);if(role!=='student'&&tab==='data')tab='profile';
  if(id==='R06')flow=`Chuyển hướng sau thành công: ${roleHomes[role]}`;
  if(id==='S06')flow='Đăng xuất phiên hiện tại → /login';if(id==='L06')flow='Hết phiên → /login?next=/account';if(id==='D08')flow='Đã xoá → /?deleted=1';if(id==='G05')flow='Bấm Gỡ liên kết để xem xác nhận của trình duyệt.';
  render();
 }
 function refreshPresentation(){document.documentElement.dataset.theme=theme;const hero=$('#page .hero');if(hero)hero.style.backgroundImage=`url('${bannerUrl()}')`;$('#theme').value=theme;$('#world').value=world;paintChrome();updateUrl();}
 function setTheme(value){theme=value==='dark'?'dark':'light';refreshPresentation();if($('#pref-theme')&&$('#pref-theme').value!=='system')$('#pref-theme').value=theme;}
 function setWorld(value){if(['forest','volcano','snow','river','desert','flowers'].includes(value)){world=value;refreshPresentation();}}
 function showFlow(text){flow=text;$('#flow-note').textContent=text;$('.review-tools').open=true;}
 function rulesFromDOM(){return [$('#pw-current').value,$('#pw-new').value,$('#pw-again').value];}
 function paintAvatar(){const a=$('#avatar-preview');if(a){a.style.setProperty('--avatar',`var(--t-${draftColor})`);a.innerHTML=icon(draftIcon);}}
 function bind(){
  $('#case').addEventListener('change',e=>setState(e.target.value));$('#theme').addEventListener('change',e=>setTheme(e.target.value));$('#world').addEventListener('change',e=>setWorld(e.target.value));$('#role').addEventListener('change',e=>{role=e.target.value;setState(first()?'R04':'profile');});
  $('#page').addEventListener('keydown',e=>{const t=e.target.closest('[data-tab]');if(!t||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const keys=role==='student'?['profile','security','data']:['profile','security'];let i=keys.indexOf(t.dataset.tab);i=e.key==='Home'?0:e.key==='End'?keys.length-1:(i+(e.key==='ArrowRight'?1:-1)+keys.length)%keys.length;state=keys[i];tab=keys[i];render();$(`[data-tab=${tab}]`).focus();});
  $('#page').addEventListener('input',e=>{
   if(e.target.id==='contact-email'){const move=!!me.email&&e.target.value.trim().toLowerCase()!==me.email.toLowerCase();const slot=$('#contact-password-slot');if(move&&!slot.firstElementChild)slot.innerHTML=contactPassword();if(!move)slot.innerHTML='';}
   if(['pw-current','pw-new'].includes(e.target.id))$('#pw-rules').innerHTML=rules(rulesFromDOM());
   if(e.target.id==='delete-confirm')$('#delete-button').disabled=!me.email||e.target.value.trim().toLowerCase()!==me.email.toLowerCase();
  });
  $('#page').addEventListener('change',e=>{
   if(e.target.id==='pw-show')for(const id of ['pw-current','pw-new','pw-again'])$('#'+id).type=e.target.checked?'text':'password';
   if(e.target.name==='avatar-icon'){draftIcon=e.target.value;paintAvatar();}if(e.target.name==='avatar-color'){draftColor=e.target.value;paintAvatar();}
   if(e.target.id==='reminders'){me.reminders=e.target.checked;toast(e.target.checked?'Đã bật nhắc học qua email.':'Đã tắt nhắc học qua email.');}
   if(e.target.id==='pref-theme'){const value=e.target.value;const actual=value==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):value;localStorage.setItem('account-design-theme',value);setTheme(actual);}
   if(e.target.id==='pref-font'){preferLarge=e.target.value==='large';localStorage.setItem('account-design-font',e.target.value);$('#page').classList.toggle('large-font',preferLarge);}
  });
  $('#page').addEventListener('submit',e=>{
   e.preventDefault();
   if(e.target.id==='contact-form'){
    const name=$('#contact-name'),email=$('#contact-email'),message=$('#contact-message');
    if(!name.value.trim()||!email.validity.valid||!email.value.trim()){message.innerHTML=notice('Nhập họ tên và email hợp lệ.','error');(!name.value.trim()?name:email).focus();return;}
    if($('#contact-password-row')&&!$('#contact-password').value){message.innerHTML=notice('Nhập đúng mật khẩu hiện tại để đổi email.','error');$('#contact-password').focus();return;}
    const submitted={name:name.value.trim(),email:email.value.trim().toLowerCase()};const moving=submitted.email!==me.email.toLowerCase();
    const save=$('#contact-save');save.disabled=true;save.textContent='Đang lưu…';timer=setTimeout(()=>{me.name=submitted.name;me.email=submitted.email;if(moving){me.googleVerified=false;me.mailVerified=false;me.reminders=false;}state='profile';render();toast('Đã lưu họ tên và email.');},450);
   }
   if(e.target.id==='verify-form'){
    const code=$('#verify-code');if(!/^\d{6}$/.test(code.value)){ $('#email-message').innerHTML=notice('Nhập mã 6 số trong email.','error');code.focus();return; }me.mailVerified=true;state='profile';render();toast('Email đã xác minh.');
   }
   if(e.target.id==='pw-form'){
    const v=rulesFromDOM(),message=$('#pw-message');$('#pw-rules').innerHTML=rules(v);let error='',focus='pw-current';
    if(!v[0])error='Hãy nhập mật khẩu hiện tại.';else if(!v[1]||$('#pw-rules .bad')){error='Mật khẩu mới chưa đạt các điều kiện ở trên.';focus='pw-new';}else if(v[1]!==v[2]){error='Hai lần nhập mật khẩu mới chưa khớp nhau.';focus='pw-again';}
    if(error){message.innerHTML=notice(error,'error');$('#'+focus).focus();return;}
    $('#pw-save').disabled=true;$('#pw-save').textContent='Đang lưu…';const restricted=first();timer=setTimeout(()=>{state=restricted?'R06':'W08';render();if(restricted)showFlow(`Chuyển hướng sau thành công: ${roleHomes[role]}`);},450);
   }
   if(e.target.id==='delete-form'){
    if(!me.email||$('#delete-confirm').value.trim().toLowerCase()!==me.email.toLowerCase())return;
    $('#delete-button').disabled=true;$('#delete-button').textContent='Đang xoá…';timer=setTimeout(()=>{setState('D08');showFlow('Chuyển hướng mô phỏng: /?deleted=1. Không có tài khoản thật bị xoá.');},450);
   }
  });
  $('#page').addEventListener('click',e=>{
   const t=e.target.closest('[data-tab]');if(t){tab=t.dataset.tab;state=tab;flow='';render();return;}
   const button=e.target.closest('[data-action]');if(!button||button.disabled)return;
   switch(button.dataset.action){
    case 'save-avatar': button.disabled=true;button.textContent='Đang lưu…';timer=setTimeout(()=>{me.icon=draftIcon;me.color=draftColor;button.disabled=false;button.textContent='Lưu ảnh đại diện';paintChrome();$('#avatar-message').innerHTML=notice('Đã lưu ảnh đại diện.','ok');},450);break;
    case 'send-code': $('#email-message').innerHTML=notice('Đã gửi mã tới email. Mã dùng được 10 phút.','ok');break;
    case 'push':pushEnabled=!pushEnabled;state=pushEnabled?'N02':'N01';render();break;
    case 'google-unlink':if(confirm('Gỡ liên kết Google? Sau đó chỉ đăng nhập được bằng email và mật khẩu.')){button.disabled=true;button.textContent='Đang gỡ…';timer=setTimeout(()=>{googleLinked=false;state='G07success';render();},450);}break;
    case 'google-link':showFlow('OAuth mô phỏng: /auth/google/start?mode=link. Không gọi Google.');break;
    case 'revoke-session':button.disabled=true;button.textContent='Đang đăng xuất…';timer=setTimeout(()=>{sessionRows=1;state='S05success';render();},450);break;
    case 'revoke-current':showFlow('Đã đăng xuất phiên hiện tại → /login (mô phỏng).');break;
    case 'revoke-others':{const count=sessionRows>1?2:0;button.disabled=true;button.textContent='Đang xử lý…';timer=setTimeout(()=>{sessionRows=1;state=count?'S07success':'S07none';render();},450);break;}
    case 'export':{const data={notice:'Dữ liệu minh hoạ của mockup, không phải dữ liệu tài khoản thật.',profile:{name:me.name,email:me.email},submissions:[],transcripts:[],measurements:[],scores:[],reviews:[]};const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='speakup-demo-data.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$('#export-message').innerHTML=notice('Đã tải dữ liệu của bạn.','ok');break;}
    case 'login':showFlow('Chuyển hướng mô phỏng: /login?next=/account');break;
   }
  });
  document.addEventListener('click',e=>{const link=e.target.closest('a');if(link&&!link.closest('.review-tools')&&!link.hasAttribute('download')){e.preventDefault();toast('Điều hướng chỉ mô phỏng trong bản mẫu.');}});
  window.addEventListener('hashchange',()=>{const h=location.hash.slice(1);const target=h==='activity'?'security':h;if(['profile','security','data'].includes(target)&&!(role!=='student'&&target==='data')&&!first()){state=target;tab=target;render();}});
 }
 async function start(){
  const data=await fetch('image-review/states.json').then(r=>{if(!r.ok)throw Error('Không mở được danh sách trạng thái');return r.json();});
  const base=data.groups.flatMap(g=>g.states);metadata=Object.fromEntries(base.map(s=>[s.id,s]));
  catalog=[['profile','Hồ sơ · sẵn sàng'],['security','Bảo mật · sẵn sàng'],['data','Dữ liệu · sẵn sàng'],...base.map(s=>[s.id,s.id+' · '+s.name]),['E08b','E08b · Đã xác minh, gửi email tắt'],['W08zero','W08 · Thành công, không phiên khác'],['G07success','G07 · Gỡ Google thành công'],['G08error','G08 · OAuth lỗi'],['S05success','S05 · Đã đăng xuất phiên khác'],['S07success','S07 · Đã gỡ hai thiết bị'],['S07none','S07 · Không có thiết bị khác'],['L02unknown','L02 · Mã sự kiện chưa đặt tên'],['D03error','D03 · Export lỗi'],['D04noemail','D04 · Chưa có email'],['R05pending','R05 · Mật khẩu tạm đang gửi']];
  $('#case').innerHTML=catalog.map(([id,label])=>`<option value="${id}">${esc(label)}</option>`).join('');
  installCommonChrome();bind();if(!q.has('state')&&['#profile','#security','#data','#activity'].includes(location.hash))state=location.hash==='#activity'?'security':location.hash.slice(1);
  window.accountPreview={ready:false,catalog,setState,setTheme,setWorld,setRole:r=>{if(roleNames[r]){role=r;setState('profile');}}};setState(state);window.accountPreview.ready=true;
 }
 start().catch(e=>{$('#page').textContent='Không mở được bản mẫu. Hãy tải lại trang.';console.error(e);});
})();
