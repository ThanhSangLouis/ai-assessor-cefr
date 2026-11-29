/* Local design fixture only: deliberately no assessment/API/auth calls. */
'use strict';
const $=s=>document.querySelector(s),esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=n=>n==='stop'?'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/></svg>':`<svg class="icon" aria-hidden="true"${n==='chevron-left'?' style="transform:rotate(180deg)"':''}><use href="/static/icons.svg#i-${n==='chevron-left'?'arrow-right':n}"></use></svg>`;
const button=(text,action,kind='',disabled=false)=>`<button type="button" class="btn ${kind}" data-action="${action}"${disabled?' disabled':''}>${text}</button>`;
const notice=(text,kind='warn')=>`<div class="notice ${kind}" role="status">${icon(kind==='ok'?'check':'info')}<div>${text}</div></div>`;
const head=(title,i='book-open',sub='')=>`<header class="section-head"><span class="plate">${icon(i)}</span><div><h2>${title}</h2>${sub?`<p class="muted">${sub}</p>`:''}</div></header>`;
const card=(body,cls='')=>`<section class="card ${cls}">${body}</section>`;
const audio=(duration=54,unknown=false)=>unknown?`<div class="review-audio unknown-player" data-unknown-duration><button type="button" class="btn" data-action="preview-unknown" aria-label="Nghe lại bản ghi">${icon('play')}Nghe lại</button><span class="unknown-time">00:00 / —</span><span class="muted small">Chưa xác định thời lượng</span><audio hidden preload="none" data-duration="${duration}" aria-label="Bản ghi minh họa chưa xác định thời lượng"></audio></div>`:`<audio class="review-audio" controls preload="none" data-duration="${duration}" aria-label="Bản ghi minh họa ${duration} giây"></audio>`;
const labels={retell:'Nói lại đề này',drill:'Luyện lại từ',passage:'Đọc đoạn văn'};
const names={forest:'Rừng xanh',volcano:'Núi lửa',snow:'Tuyết',river:'Sông',desert:'Sa mạc',flowers:'Đồng hoa'};
const drillNames=['Đang tải','Không có từ chưa rõ','Không mở được','Hết phiên','Không có giọng tiếng Anh','Không có mẹo riêng','Đang ghi âm','Nghe lại bản ghi','Đang gửi','Rõ lần đầu','Hoàn tất từ','Hoàn tất mọi từ','Máy nghe nhầm','Chưa nghe rõ','Không đo được','Lỗi mạng khi gửi','Máy chủ từ chối','Không truy cập được mic','Trình duyệt không hỗ trợ','Máy chủ chưa hỗ trợ chuyển đổi','Kết nối không bảo mật','Mở tải file','Kéo thả file','Chưa biết thời lượng file','File dài hơn yêu cầu','Danh sách và cụm dài'];
const passageNames=['Đang tải','Không có từ','Chưa đủ ba từ','Tạo đoạn miễn phí','Đã gồm trong lượt chấm','Tạo đoạn tính lượt','AI tạm tắt','Hết số đoạn hôm nay','AI đang viết','Đang ghép đoạn','Lỗi tạo đoạn','Lỗi mạng tạo đoạn','Không mở được','Hết phiên','Đoạn AI / đã lưu','Đoạn từ cụm bài nói','Mic sẵn sàng','Đang ghi âm','Nghe lại bản ghi','Mở tải file','Kéo thả file','File có thời lượng','Chưa biết thời lượng','File dài hơn yêu cầu','Đang gửi','Máy chủ từ chối','Lỗi mạng khi gửi','Không đo được','Lỗi quyền mic','Máy chủ chưa chuyển đổi','Trình duyệt không hỗ trợ','Kết nối không bảo mật','Kết quả hỗn hợp','Rõ lần đầu','Máy nghe nhầm','Chưa nghe rõ','Có mẹo phát âm','Có ngày ôn lại','Không có mẹo / ngày ôn','Có bản chép lời','Mọi từ đã rõ','Không hỗ trợ đọc mẫu','Không có giọng tiếng Anh','Đoạn văn dài'];
const retellStates=[['ready','Bắt đầu · lượt 1'],['baseline','Sau lượt 1 · lượt 2'],['round3','Sau lượt 2 · lượt 3'],['complete','Hoàn tất ba lượt'],['upgrade-closed','Bản nâng cấp đóng'],['upgrade-none','Không có bản nâng cấp'],['listen','Nghe cả bài'],['shadow-listen','Nhại · đang nghe câu 1'],['shadow-turn','Nhại · đến lượt bạn câu 2'],['shadow-stop','Đã dừng nhại'],['shadow-done','Nhại xong'],['no-voice','Không có giọng tiếng Anh'],['loading','Đang tải'],['cannot-open','Không mở được'],['expired','Hết phiên'],['mic-error','Không truy cập được mic'],['browser-off','Trình duyệt không hỗ trợ'],['server-off','Máy chủ chưa chuyển đổi'],['insecure','Kết nối không bảo mật'],['recording','Đang ghi âm'],['review','Nghe lại bản ghi'],['upload','Mở tải file'],['drag','Kéo thả file'],['file','File có thời lượng'],['file-unknown','Chưa biết thời lượng'],['long-file','File dài hơn yêu cầu'],['sending','Đang đo lượt này'],['network','Lỗi mạng giữ bản ghi'],['rejected','Máy chủ từ chối giữ bản ghi'],['unmeasured','Không đo được · giữ lượt'],['signals','Bốn kiểu tín hiệu'],['long-prompt','Đề bài dài'],['changes-none','Không có nhận xét so sánh']];
const catalogs={retell:retellStates,drill:[['ready','Bắt đầu · từ asked'],...drillNames.map((n,i)=>['D'+String(i+1).padStart(2,'0'),n])],passage:[['ready','Bắt đầu · đoạn đã lưu'],...passageNames.map((n,i)=>['P'+String(i+1).padStart(2,'0'),n])]};
const params=new URLSearchParams(location.search);
let screen=Object.hasOwn(labels,params.get('screen'))?params.get('screen'):'retell';
let theme=params.get('theme')==='dark'?'dark':'light',world=Object.hasOwn(names,params.get('world'))?params.get('world'):'forest';
let state=params.get('state')||'ready',selected='asked',round=1,completed=0,liveSeconds=0,clock=null,shadowClock=null,uploadFile=null,uploadUrl=null;
let drillProgress={world:0,asked:1,months:2};
const shortText='Last month, I asked my teacher about the world. She told me to read a little every day. After three months, I felt more confident.';
const longText='I asked my teacher about the world three months ago, and she told me that the world is always changing. I asked again about how people from different places communicate. Over the next few months, I read many stories about the world and its people. It helped me understand why good communication is important. After three months, I asked my teacher one more time, and she said that keeping an open mind about the world makes communication easier and more meaningful.';
const upgradeSentences=['My room is small and bright.','A desk stands beside the window.','My bed is opposite the door.'];
const is=(...xs)=>xs.includes(state);
function mappedState(){
 if(screen==='retell')return state;
 const common=screen==='drill'?{D01:'loading',D02:'empty',D03:'cannot-open',D04:'expired',D05:'no-voice',D07:'recording',D08:'review',D09:'sending',D15:'unmeasured',D16:'network',D17:'rejected',D18:'mic-error',D19:'browser-off',D20:'server-off',D21:'insecure',D22:'upload',D23:'drag',D24:'file-unknown',D25:'long-file'}:{P01:'loading',P02:'empty',P03:'insufficient',P13:'cannot-open',P14:'expired',P18:'recording',P19:'review',P20:'upload',P21:'drag',P22:'file',P23:'file-unknown',P24:'long-file',P25:'sending',P26:'rejected',P27:'network',P28:'unmeasured',P29:'mic-error',P30:'server-off',P31:'browser-off',P32:'insecure',P42:'no-synthesis',P43:'no-voice'};
 return common[state]||state;
}
function seedDrillFixture(){if(screen!=='drill')return;if(is('D12'))Object.keys(drillProgress).forEach(w=>drillProgress[w]=2);else if(is('D10'))drillProgress[selected]=1;else if(is('D11'))drillProgress[selected]=2;else if(is('D13','D14'))drillProgress[selected]=0;}
function selectState(next){state=next;seedDrillFixture();$('#state').value=state;render();}
function actionState(key){
 if(screen==='retell')return key;
 const idx={drill:{ready:'ready',recording:'D07',review:'D08',sending:'D09',upload:'D22',file:'D08',fileUnknown:'D24',result:'D10'},passage:{ready:'ready',recording:'P18',review:'P19',sending:'P25',upload:'P20',file:'P22',fileUnknown:'P23',result:'P33'}};
 return idx[screen][key]||key;
}
function sync(){
 $('#screen').value=screen;$('#theme').value=theme;$('#world').value=world;
 $('#state').innerHTML=catalogs[screen].map(([id,n])=>`<option value="${id}">${id==='ready'?'':id+' · '}${n}</option>`).join('');
 if(!catalogs[screen].some(([id])=>id===state))state='ready';$('#state').value=state;
 $('#source-note').textContent='Nguồn trạng thái: '+screen+'.js + recorder.js + shadow.js. Mã trạng thái chỉ dùng để duyệt mockup.';
}
function hero(){
 const day=theme==='dark'?'night':'day';
 const art=world==='forest'?`../results-spacious/forest-banner-${day}.png`:`../../shared/banners-v3/${world}-${day}.png`;
 const desc={retell:'Ba lượt cùng một đề, mỗi lượt ít thời gian hơn.',drill:'Nghe lại, nghe mẫu rồi nói lại cả cụm.',passage:'Đọc to cả đoạn để luyện các từ đang dở.'};
 return `<a class="crumb" href="http://localhost:8000/${screen==='passage'?'my-progress':'report/design-fixture'}" data-preview-link>${icon('chevron-left')}${screen==='passage'?'Tiến độ':'Báo cáo bài nói'}</a><header class="hero" style="background-image:url('${art}')" data-world="${world}"><div class="hero-copy"><span class="eyebrow">CÙNG NHAU LUYỆN NÓI</span><h1>${labels[screen]}</h1><p>${desc[screen]}</p></div></header>`;
}
function pageBoundary(){
 const s=mappedState();
 if(s==='loading')return card(head('Đang tải '+(screen==='retell'?'đề bài':'nội dung'),'refresh')+'<div class="loading-content" aria-busy="true"><div class="skeleton short"></div><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton short"></div></div>');
 if(s==='cannot-open')return card(`<div class="empty"><span class="plate">${icon('shield')}</span><h2>Không mở được ${screen==='passage'?'trang này':'bài này'}</h2><p class="muted">${screen==='passage'?'Trang đọc đoạn văn dành cho học viên.':'Chỉ luyện lại được bài đánh giá của chính bạn đã có kết quả.'}</p></div>`);
 if(s==='expired')return card(`<div class="empty"><span class="plate">${icon('key')}</span><h2>Đăng nhập để tiếp tục</h2><p class="muted">Phiên đăng nhập đã hết hạn.</p><a class="btn primary" href="http://localhost:8000/login" data-preview-link>Đăng nhập lại</a></div>`);
 if(s==='empty'&&screen==='drill')return card(`<div class="empty"><span class="plate">${icon('check')}</span><h2>Bài này không có từ nào máy nghe chưa rõ.</h2><div class="actions">${button('Về báo cáo','report','primary')}</div></div>`);
 return '';
}
function wordStatus(w){
 let streak=screen==='drill'?drillProgress[w]??0:w==='asked'?1:0;
 if(screen==='drill'){
  if(is('D12')||is('D11')&&w===selected)streak=2;
  else if(is('D10')&&w===selected)streak=1;
  else if(is('D13','D14')&&w===selected)streak=0;
 }else{
  if(is('P41'))streak=2;
  else if(is('P33'))streak=w==='asked'?2:w==='world'?1:0;
  else if(is('P34')&&w==='asked')streak=1;
  else if(is('P35')&&w==='world'||is('P36','P37','P38')&&w==='months')streak=0;
 }
 return {passed:streak>=2,label:streak>=2?'đã rõ':screen==='drill'&&streak===0?'chưa luyện':`${streak}/2`};
}
function wordStrip(){
 const empty=mappedState()==='empty',insufficient=mappedState()==='insufficient',done=screen==='drill'?is('D12'):is('P41');
 let words=empty?[]:insufficient?['world','asked']:['world','asked','months'];if(is('P44'))words.push('communication');
 return card(`<div class="word-strip">${head(screen==='drill'?'Các từ trong bài này':'Các từ trong đoạn','layers')}<ul class="words">${words.map(w=>{const {passed,label}=wordStatus(w);return `<li><${screen==='drill'?'button':'span'} ${screen==='drill'?`type="button" data-word="${w}" aria-pressed="${w===selected}"`:''} class="word ${passed?'passed':''}"><b lang="en">${w}</b><span>${label}</span></${screen==='drill'?'button':'span'}></li>`}).join('')}</ul>${screen==='passage'?`<p class="muted">Mỗi lần máy nghe rõ một từ được tính như một lượt nói lại từ đó.</p>`:''}</div>${empty||insufficient?notice(`Cần ít nhất 3 từ đang luyện dở; bạn đang có ${empty?'0':'2'}. Mở một báo cáo và bấm Luyện lại các từ này.`)+button('← Về Tiến độ','progress'):''}`);
}
function upload(expanded=false,drag=false){
 return `<details class="upload"${expanded?' open':''}><summary>${icon('folder')}Chọn file âm thanh <span class="chevron">⌄</span></summary><div class="dropzone ${drag?'active':''}" role="button" tabindex="0" aria-label="Chọn hoặc kéo thả file âm thanh">${icon('upload')}<b>${drag?'Sẵn sàng nhận file':'Kéo thả file vào đây'}</b>hoặc bấm để chọn file từ máy<p class="small">wav, flac, mp3, m4a hoặc webm<br>Tối đa 25 MiB · 16 kHz · một kênh</p></div><input type="file" id="audio-file" accept=".wav,.flac,.mp3,.m4a,.webm" hidden></details>`;
}
function recorder({centered=false,standalone=false,compact=screen!=='retell'}={}){
 const s=mappedState(),max=screen==='drill'?12:screen==='passage'?90:[60,45,30][round-1];
 const submit=screen==='retell'?'Nộp lượt này':screen==='drill'?'Gửi lượt này':'Gửi lần đọc này';
 const fallback=['browser-off','server-off','insecure'].includes(s);
 const review=['review','file','file-unknown','long-file','sending','network','rejected'].includes(s);
 const duration=s==='long-file'?max+8:screen==='drill'?8:screen==='passage'?34:Math.max(20,max-6);
 let h='';
 if(fallback){const reason={'browser-off':'Trình duyệt này không hỗ trợ ghi âm.','server-off':'Máy chủ chưa hỗ trợ chuyển đổi âm thanh.','insecure':'Cần kết nối bảo mật https hoặc localhost.'}[s];return `<div class="recorder ${standalone?'standalone':''}">${notice('<b>Không ghi âm trực tiếp được.</b><br>'+reason+' Hãy chọn file.')}${upload(true)}</div>`;}
 if(s==='mic-error')h+=notice('Không truy cập được micro. Hãy cấp quyền micro cho trang này, hoặc chọn file.','error');
 if(s==='unmeasured')h+=notice('Bản ghi chưa dùng được, hãy nói lại lượt này.','error');
 if(s==='network')h+=notice('Mất kết nối khi gửi. Bản ghi vẫn còn, hãy thử lại.','error');
 if(s==='rejected')h+=notice('Không gửi được bản ghi.','error');
 if(review){
  const file=['file','file-unknown','long-file'].includes(s),busy=s==='sending';
  h+=`<h3>${file?esc(uploadFile?.name||'practice.wav')+(s==='file-unknown'?' · 150 KB':' · 1,2 MB'):'Bản ghi vừa thu'+(s==='file-unknown'?'':' · 00:'+String(duration).padStart(2,'0'))}</h3>`;
  if(s==='long-file')h+=notice(`Bản ghi ${duration} giây, dài hơn ${max} giây đề yêu cầu. Nên ghi lại gọn hơn.`);
  h+=`<p class="muted small">Nghe lại bản ghi, rồi bấm nộp hoặc ${file?'chọn file khác':'ghi lại'}.</p>${audio(duration,s==='file-unknown')}`;
  if(busy)h+=`<div class="busy-row"><span class="spinner"></span>${screen==='retell'?'Đang đo lượt này…':'Đang nghe lượt này…'}</div>`;
  h+=`<div class="actions">${button(submit,'submit','primary',busy)}${button(file?'Chọn file khác':'Ghi lại',file?'choose-file':'redo','',busy)}</div>`;
 }else if(compact){
  const rec=s==='recording',seconds=rec?liveSeconds:0;
  h+=`<div class="capture compact-capture ${rec?'recording':''}"><div class="capture-start"><button class="mic-action ${rec?'stop':''}" data-action="${rec?'stop':'record'}" aria-label="${rec?'Dừng ghi âm':'Bắt đầu ghi âm'}">${icon(rec?'stop':'mic')}</button><div><div class="capture-label">${rec?'Dừng ghi âm':'Bắt đầu ghi âm'}</div><p class="muted small">Hoặc nhấn Space${rec?' để dừng':''}</p></div></div><div class="capture-time"><span class="muted small">Thời gian</span><div class="timer" data-live-timer>00:${String(seconds).padStart(2,'0')}</div></div><div class="capture-meta"><span class="mic-status"><span class="status-dot"></span>${rec?'Đang ghi âm':'Mic sẵn sàng'}</span><p class="muted small">Tối đa ${max} giây</p></div></div>`;
  if(rec)h+=`<div class="wave" aria-hidden="true">${Array.from({length:32},(_,i)=>`<i style="height:${8+(i*17)%34}px;animation-delay:${i%5/10}s"></i>`).join('')}</div>`;
 }else{
  const rec=s==='recording',seconds=rec?liveSeconds:0;
  h+=`${centered?'':`<span class="mic-status"><span class="status-dot"></span>${rec?'Đang ghi âm':'Mic sẵn sàng'}</span>`}<div class="capture ${centered?'centered':''} ${rec?'recording':''}"><div class="capture-start"><button class="mic-action ${rec?'stop':''}" data-action="${rec?'stop':'record'}" aria-label="${rec?'Dừng ghi âm':'Bắt đầu ghi âm'}">${icon(rec?'stop':'mic')}</button><div><div class="capture-label">${rec?'Dừng ghi âm':'Bắt đầu ghi âm'}</div><p class="muted small">${rec?'Hoặc nhấn Space để dừng':'Hoặc nhấn Space'}</p></div></div><div class="timer" data-live-timer>00:${String(seconds).padStart(2,'0')}</div><div class="capture-meta">${centered?`<span class="mic-status"><span class="status-dot"></span>${rec?'Đang ghi âm':'Mic sẵn sàng'}</span>`:''}<p class="muted small">Tối đa ${max} giây</p></div></div>`;
  h+=rec?`<div class="wave" aria-hidden="true">${Array.from({length:32},(_,i)=>`<i style="height:${8+(i*17)%34}px;animation-delay:${i%5/10}s"></i>`).join('')}</div>`:`<div class="timeline"><span></span></div>`;
 }
 if(s!=='sending')h+=upload(['upload','drag'].includes(s),s==='drag');
 return `<div class="recorder ${standalone?'standalone':''} ${compact?'compact-recorder':''}" data-recorder-state="${s}">${h}</div>`;
}
function rounds(done){return `<ol class="rounds" aria-label="Ba lượt">${[60,45,30].map((s,i)=>`<li class="${i<done?'done':i===done?'current':''}"><span>${i<done?'✓':i+1}</span>Lượt ${i+1}<br>${s} giây</li>`).join('')}</ol>`;}
function upgrade(){
 if(is('upgrade-none','long-prompt'))return '';
 const open=!is('upgrade-closed'),active=is('listen','shadow-listen','shadow-turn'),noVoice=is('no-voice');
 const text=upgradeSentences.map((s,i)=>is('shadow-listen')&&i===0?`<mark>${s}</mark>`:is('shadow-turn')&&i===1?`<mark class="heard">${s}</mark>`:s).join(' ');
 return `<details class="card" ${open?'open':''}><summary><span class="plate">${icon('sparkle')}</span><span>Đọc bản nâng cấp trước khi nói</span><span class="ai-tag">Gợi ý của AI</span><span class="chevron">⌄</span></summary><div class="upgrade-body"><p class="muted">Nghe và nhại theo một lần. Khi ghi âm, nói bằng lời của bạn, không đọc.</p>${noVoice?notice('Trình duyệt này không có giọng đọc tiếng Anh nên chưa nghe được bản này.'):''}${noVoice?'':`<div class="actions shadow-actions">${button(icon('play')+'Nghe cả bài','listen','primary')}${button(icon('refresh')+'Nhại từng câu','shadow')}<label class="muted small">Tốc độ <select id="speed" aria-label="Tốc độ đọc"><option value="0.75">chậm</option><option value="0.9" selected>vừa</option><option value="1">bình thường</option></select></label>${active?button('■ Dừng','stop-voice'):''}</div>`}${is('shadow-listen','shadow-turn')?`<p class="small muted" style="margin-bottom:12px">${is('shadow-turn')?'Câu 2/3: đến lượt bạn nói':'Câu 1/3: nghe'}</p>`:''}<p class="upgrade-text" lang="en">${text}</p>${is('shadow-done')?notice('Xong. Giờ thử nói cả bài bằng lời của bạn.','ok'):''}</div></details>`;
}
function retell(){
 if(is('complete'))completed=3;else if(is('round3'))completed=2;else if(is('baseline','unmeasured','signals','changes-none'))completed=1;
 const done=completed;round=Math.min(done+1,3);
 let h=card(head('Đề bài','file-check')+`<p class="prompt">Hãy tả căn phòng của bạn: có những gì và đặt ở đâu.${is('long-prompt')?' Hãy nói thêm vì sao bạn thích căn phòng đó và bạn muốn thay đổi điều gì.':''}</p>`+rounds(done));
 h+=upgrade();
 if(done<3)h+=card(head(`Lượt ${round} · tối đa ${[60,45,30][round-1]} giây`,'mic')+recorder({centered:true,standalone:true}));
 if(done)h+=card(head('Các lượt đã nói','trend')+Array.from({length:done},(_,i)=>`<article class="attempt"><h3>Lượt ${i+1} <span class="muted small">(${[60,45,30][i]} giây)</span></h3><ul class="result-list"><li><span>Tốc độ nói</span><b>${[96,108,112][i]} từ/phút</b></li><li><span>Số lần ngừng</span><b>${[10,8,6][i]} lần/phút</b></li><li><span>Nhận xét</span><span>Nói đủ ý chính.</span></li><li><span>Khoảng dừng</span><b>—</b></li></ul>${audio([54,41,30][i])}${i&&!is('changes-none')?notice('<b>So với lượt đầu:</b> Nói nhanh hơn. Ít ngừng hơn.','ok'):''}</article>`).join('')+(done===3?`<div class="actions">${button('Nộp bài đánh giá mới','new','primary')}${button('Về lộ trình','roadmap')}</div>`:''),'result-section');
 return h;
}
function drillResult(){
 const phrases={asked:'I asked my teacher.',world:'I want to learn about the world.',months:'I have studied for three months.'};
 const heard={asked:'ask',world:'word',months:'month'}[selected];
 if(is('D10'))return notice(`Máy nghe rõ «${selected}». Thêm 1 lượt rõ nữa là xong.`,'ok')+`<p class="muted small">Máy nghe được: ${phrases[selected]}</p>`;
 if(is('D11')){const next=Object.keys(drillProgress).find(w=>w!==selected&&drillProgress[w]<2);return notice(`Máy nghe rõ «${selected}». Xong từ này.`,'ok')+(next?button('Từ tiếp theo: '+next,'next-word','primary'):button('Xem tiến độ','progress','primary'));}
 if(is('D12'))return notice('Đã luyện xong mọi từ của bài này.','ok')+`<div class="actions">${button('Về báo cáo','report','primary')}${button('Xem tiến độ','progress')}</div>`;
 if(is('D13','D14'))return notice(is('D13')?`Máy nghe thành «${heard}», chưa ra «${selected}».`:`Máy chưa nghe rõ «${selected}».`,'error')+(selected==='asked'?'<p><b>Âm cuối /t/.</b> Chú ý đọc rõ âm cuối.</p>':'')+`<p class="muted small">Từ này đã vào danh sách ôn, nhắc lại ngày 30/11/2026.</p>${is('D13')?`<div class="result-box small">Máy nghe được: <span lang="en">${phrases[selected].replace(new RegExp('\\b'+selected+'\\b','g'),heard)}</span></div>`:''}`;
 return '';
}
function drill(){
 const noVoice=is('D05'),long=is('D26'),tip=is('D06')||selected!=='asked'?'Nghe giọng mẫu vài lần rồi nhại theo, chú ý âm cuối.':'<b>Âm cuối /t/.</b> Giữ rõ âm cuối khi nói cả cụm.';
 const phrase=long?'Yesterday, I asked my teacher about the world and the things that changed over the last few months.':selected==='asked'?'I asked my teacher.':selected==='world'?'I want to learn about the world.':'I have studied for three months.';
 return wordStrip()+card(head(`Từ <span class="word-select-text" lang="en">${selected}</span>`,'headphones',wordStatus(selected).passed?'Từ này đã rõ. Bạn có thể nghe và luyện lại.':'Máy nghe rõ hai lần liền là xong từ.')+`<div class="prep-grid"><section class="prep-step"><h3><span class="step-number">1</span>Nghe lại bạn nói</h3><div class="actions">${button(icon('play')+'Từ này','own-word')}${button(icon('play')+'Cả cụm','own-phrase')}</div></section><section class="prep-step"><h3><span class="step-number">2</span>Nghe giọng mẫu</h3>${noVoice?notice('Trình duyệt này không có giọng đọc tiếng Anh. Thử Chrome, Edge hoặc Safari.'): `<div class="actions">${button(icon('play')+'Từ, chậm','sample-word')}${button(icon('play')+'Cụm, chậm','sample-phrase')}</div>`}</section><section class="prep-step prep-tip"><h3><span class="step-number">3</span>Mẹo cần nhớ</h3><p class="muted">${tip}</p></section></div><section class="speaking-workspace"><div class="speaking-label"><span class="step-number">4</span><h3>Nói lại cả cụm</h3></div><p class="practice-phrase" lang="en">${esc(phrase).replace(new RegExp('\\b'+selected+'\\b','g'),`<mark>${selected}</mark>`)}</p>${recorder({standalone:true})}</section><div id="feedback">${drillResult()}</div>`,'drill-workspace');
}
function offer(){
 const n=Number(state.slice(1)),busy=[9,10].includes(n),off=[7,8].includes(n);
 let note=n===5?'AI viết đã gồm trong lượt chấm bài của bạn (còn 1 đoạn).':n===6?'AI viết: 0,5 lượt, chỉ trừ khi viết xong.':n===7?'AI viết đoạn đang tắt trên máy chủ. Bạn vẫn ghép được đoạn từ chính các cụm của mình.':n===8?'Hôm nay AI đã viết đủ số đoạn cho bạn. Ghép từ cụm của bạn, hoặc quay lại ngày mai.':'AI viết một đoạn ngắn đúng band của bạn: miễn phí.';
 return card(`<div class="generation">${head('Tạo đoạn đọc','sparkle')}<p>${note}</p>${!off?'<p class="muted small">Đọc lại đoạn đó bao nhiêu lần cũng không mất thêm. Chỉ các từ và band được gửi đi, không gửi giọng nói.</p>':''}${busy?`<div class="busy-row"><span class="spinner"></span>${n===9?'AI đang viết đoạn…':'Đang ghép đoạn…'}</div>`:''}${n===11?notice('Chưa tạo được đoạn đọc.','error'):n===12?notice('Mất kết nối. Hãy thử lại.','error'):''}<div class="actions">${button(icon('sparkle')+'AI viết đoạn','generate','primary',off||busy)}${button('Ghép từ cụm của bạn (miễn phí)','phrases','',busy)}</div></div>`);
}
function passageFeedback(){
 const n=Number(state.slice(1));if(!Number.isFinite(n)||n<33||n>41)return '';
 if(n===41)return notice('Các từ trong đoạn đã rõ cả.','ok')+button('Xem tiến độ','progress','primary');
 let rows=n===33?[['asked','Máy nghe rõ.','good'],['world','Máy nghe rõ.','good'],['months','Máy chưa nghe rõ.','warn']]:n===34?[['asked','Máy nghe rõ · 1/2 lượt liên tiếp.','good']]:n===35?[['world','Máy nghe thành «word», chưa ra «world».','warn']]:[36,37,38].includes(n)?[['months','Máy chưa nghe rõ.','warn']]:n===39?[['world','Máy nghe rõ.','good'],['asked','Máy nghe rõ.','good']]:[];
 return `<section aria-label="Kết quả lần đọc" class="result-box"><h3>Kết quả lần đọc</h3>${rows.map(([w,t,c])=>`<div class="result-row ${c}"><span class="status-dot"></span><div><b lang="en">${w}</b>: ${t}</div></div>`).join('')}${n===37?'<p><b>Âm cuối /s/.</b> Chú ý đọc rõ âm cuối của từ.</p>':''}${n===38?'<p class="muted small">Vào danh sách ôn, nhắc lại ngày 29/11/2026.</p>':''}${n===40?'<p class="muted">Máy nghe được: <span lang="en">I asked my teacher about the word three months ago.</span></p>':''}</section>`;
}
function passage(){
 const n=Number(state.slice(1));let h=wordStrip();
 if(['empty','insufficient'].includes(mappedState()))return h;
 if(n>=4&&n<=12)return h+offer();
 let text=n===44?longText:n===16?'My friend asked me about the world last week. We will talk more about it next months.':shortText;
 text=esc(text).replace(/\b(asked|world|months|communication)\b/g,(w)=>{const status=n===33?(w==='months'?'unclear':'heard'):n===41?'heard':n===35&&w==='world'||[36,37,38].includes(n)&&w==='months'?'unclear':n===34&&w==='asked'||n===39&&['world','asked'].includes(w)?'heard':'';return `<mark class="${status}">${w}</mark>`;});
 const noVoice=['no-synthesis','no-voice'].includes(mappedState());
 const body=`<div class="reading-heading">${head('Đọc to đoạn này','book-open',n===16?'Đoạn ghép từ các cụm trong bài nói của bạn.':'Đoạn do AI viết theo band của bạn.')}<div class="reading-voice">${noVoice?notice('Trình duyệt này không có giọng đọc tiếng Anh. Thử Chrome, Edge hoặc Safari.'):button(icon('volume')+'Nghe mẫu, chậm','sample-passage','voice-btn')}</div></div><div class="read-content"><div class="reading-sheet"><p class="english" lang="en">${text}</p></div>${recorder()}${passageFeedback()}<details class="again" ${n===16?'open':''}><summary>${icon('refresh')}Muốn đoạn khác? <span class="chevron">⌄</span></summary><div class="actions">${button('AI viết đoạn khác','generate')}${button('Ghép từ cụm của bạn','phrases')}</div></details></div>`;
 return h+card(body,'passage-workspace');
}
function clearActivity(){clearInterval(clock);clock=null;clearTimeout(shadowClock);shadowClock=null;document.querySelectorAll('audio').forEach(a=>a.pause());window.speechSynthesis?.cancel();}
function render(){
 clearActivity();document.documentElement.dataset.theme=theme;$('#page').dataset.screen=screen;
 const boundary=pageBoundary();$('#page').innerHTML=hero()+(boundary||({retell,drill,passage}[screen])());
 document.title=labels[screen]+' · SpeakUp · Mockup';
 const q=new URLSearchParams({screen,theme,world,state});history.replaceState(null,'','?'+q);
 hydrateAudio();
}
const audioCache=new Map();
function silence(seconds){
 if(audioCache.has(seconds))return audioCache.get(seconds);
 const rate=8000,count=rate*seconds,buffer=new ArrayBuffer(44+count),v=new DataView(buffer),chars=(s,o)=>[...s].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));
 chars('RIFF',0);v.setUint32(4,36+count,true);chars('WAVEfmt ',8);v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate,true);v.setUint16(32,1,true);v.setUint16(34,8,true);chars('data',36);v.setUint32(40,count,true);new Uint8Array(buffer,44).fill(128);
 const url=URL.createObjectURL(new Blob([buffer],{type:'audio/wav'}));audioCache.set(seconds,url);return url;
}
function hydrateAudio(){document.querySelectorAll('audio[data-duration]').forEach(a=>{a.src=uploadUrl||silence(Number(a.dataset.duration));});}
function toast(text){const t=$('#preview-toast');t.textContent=text;t.hidden=false;setTimeout(()=>t.hidden=true,3200);}
function speak(text,rate=.85){
 if(!window.speechSynthesis){toast('Trình duyệt không hỗ trợ giọng đọc.');return;}
 const voice=speechSynthesis.getVoices().find(v=>/^en[-_]/i.test(v.lang));
 if(!voice){toast('Trình duyệt này không có giọng đọc tiếng Anh.');return;}
 speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.voice=voice;u.lang='en-US';u.rate=rate;speechSynthesis.speak(u);
}
function record(){liveSeconds=0;selectState(actionState('recording'));const max=screen==='drill'?12:screen==='passage'?90:[60,45,30][round-1];clock=setInterval(()=>{liveSeconds++;const timer=$('[data-live-timer]');if(timer)timer.textContent=String(Math.floor(liveSeconds/60)).padStart(2,'0')+':'+String(liveSeconds%60).padStart(2,'0');if(liveSeconds>=max){clearInterval(clock);selectState(actionState('review'));}},1000);}
function onAction(a){
 if(a==='record'){record();return;}if(a==='stop'){selectState(actionState('review'));return;}
 if(a==='redo'){uploadFile=null;if(uploadUrl)URL.revokeObjectURL(uploadUrl);uploadUrl=null;selectState('ready');return;}
 if(a==='choose-file'){let f=$('#audio-file');if(!f){selectState(actionState('upload'));f=$('#audio-file');}f.click();return;}
 if(a==='submit'){const submittedScreen=screen,submittedWord=selected;selectState(actionState('sending'));setTimeout(()=>{if(screen!==submittedScreen||mappedState()!=='sending')return;if(screen==='drill'){drillProgress[submittedWord]=Math.min(2,drillProgress[submittedWord]+1);selectState(Object.values(drillProgress).every(n=>n>=2)?'D12':drillProgress[submittedWord]>=2?'D11':'D10');}else selectState(screen==='retell'?(round===1?'baseline':round===2?'round3':'complete'):actionState('result'));},900);return;}
 if(['generate','phrases'].includes(a)){selectState(a==='generate'?'P09':'P10');setTimeout(()=>{if(is('P09','P10'))selectState(a==='generate'?'P15':'P16');},900);return;}
 if(a==='next-word'){if(is('D11'))drillProgress[selected]=2;const next=Object.keys(drillProgress).find(w=>w!==selected&&drillProgress[w]<2);if(next){selected=next;selectState('ready');}else selectState('D12');return;}
 if(a==='preview-unknown'){const player=$('[data-unknown-duration] audio'),label=$('[data-unknown-duration] .unknown-time'),control=$('[data-action=preview-unknown]');if(!player)return;const paint=()=>{control.textContent=player.paused?'Nghe lại':'Tạm dừng';control.setAttribute('aria-label',player.paused?'Nghe lại bản ghi':'Tạm dừng bản ghi');control.setAttribute('aria-pressed',String(!player.paused));};player.onplay=player.onpause=player.onended=paint;if(player.paused){player.play().catch(()=>toast('Chưa nghe được bản ghi này. Bạn vẫn có thể chọn file khác.'));player.ontimeupdate=()=>{const t=Math.floor(player.currentTime);if(label)label.textContent=String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')+' / —';};}else {player.pause();paint();}return;}
 if(a==='listen'){selectState('listen');speak(upgradeSentences.join(' '),Number($('#speed')?.value)||.9);return;}
 if(a==='shadow'){selectState('shadow-listen');speak(upgradeSentences[0],.9);shadowClock=setTimeout(()=>{if(is('shadow-listen'))selectState('shadow-turn');},3500);return;}
 if(a==='stop-voice'){selectState('shadow-stop');return;}
 if(a==='sample-word'){speak(selected,.7);return;}
 if(a==='sample-phrase'){speak(selected==='asked'?'I asked my teacher.':selected==='world'?'I want to learn about the world.':'I have studied for three months.',.75);return;}
 if(a==='sample-passage'){speak($('#page .english').textContent,.85);return;}
 if(a==='own-word'||a==='own-phrase'){toast('Bản ghi gốc được mô phỏng trong bản mẫu thiết kế.');return;}
 toast('Đây là liên kết minh họa; mockup không rời trang hoặc gọi API.');
}
function acceptFile(file){if(!file)return;if(file.size>25*1024*1024){toast('File vượt quá 25 MiB của fixture.');return;}uploadFile=file;if(uploadUrl)URL.revokeObjectURL(uploadUrl);uploadUrl=URL.createObjectURL(file);selectState(screen==='retell'?'file-unknown':actionState('fileUnknown'));}
installCommonChrome();
// The shared chrome's relative icon paths match this folder depth; links stay local in a mockup.
document.querySelectorAll('.app-sidebar a,.app-tabbar a,.mobile-topbar a').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();toast('Điều hướng minh họa. Chọn màn trong “Xem bản mẫu”.');}));
$('#screen').addEventListener('change',e=>{screen=e.target.value;state='ready';selected='asked';completed=0;liveSeconds=0;drillProgress={world:0,asked:1,months:2};uploadFile=null;uploadUrl=null;sync();render();});
$('#state').addEventListener('change',e=>{completed=0;liveSeconds=0;drillProgress={world:0,asked:1,months:2};uploadFile=null;if(uploadUrl)URL.revokeObjectURL(uploadUrl);uploadUrl=null;selectState(e.target.value);});
$('#theme').addEventListener('change',e=>{theme=e.target.value;render();});
$('#world').addEventListener('change',e=>{world=e.target.value;render();});
document.addEventListener('click',e=>{const target=e.target.closest('[data-action]');if(target&&!target.disabled)onAction(target.dataset.action);const word=e.target.closest('[data-word]');if(word){selected=word.dataset.word;seedDrillFixture();render();}if(e.target.closest('[data-preview-link]')){e.preventDefault();toast('Liên kết minh họa, không mở dữ liệu người học thật.');}const drop=e.target.closest('.dropzone');if(drop)$('#audio-file')?.click();});
document.addEventListener('change',e=>{if(e.target.id==='audio-file')acceptFile(e.target.files[0]);});
document.addEventListener('keydown',e=>{if(e.code==='Space'&&!e.repeat&&!e.target.closest('input,select,button,a,summary,audio,textarea')&&$('#page [data-action=record],#page [data-action=stop]')){e.preventDefault();onAction(mappedState()==='recording'?'stop':'record');}if(e.target.matches('.dropzone')&&['Enter',' '].includes(e.key)){e.preventDefault();$('#audio-file')?.click();}});
document.addEventListener('dragover',e=>{const drop=e.target.closest('.dropzone');if(drop){e.preventDefault();drop.classList.add('active');}});document.addEventListener('dragleave',e=>e.target.closest('.dropzone')?.classList.remove('active'));document.addEventListener('drop',e=>{if(e.target.closest('.dropzone')){e.preventDefault();acceptFile(e.dataTransfer.files[0]);}});
sync();seedDrillFixture();render();window.mockup={catalogs,get screen(){return screen},get state(){return state}};
