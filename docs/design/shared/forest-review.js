// Shared presentation helpers for the two unapproved design mockups.
const reviewSprite = '../../../../src/aicefr/api/static/icons.svg';
function reviewIcon(name, cls='icon') {
 return `<svg class="${cls}" aria-hidden="true" focusable="false"><use href="${reviewSprite}#i-${name}"></use></svg>`;
}
// Shareable links belong to the review tool, never to the product API.
function restoreReviewLink(){
 const params=new URLSearchParams(location.search);
 document.querySelectorAll('.review select').forEach(select=>{
  const value=params.get(select.id||select.dataset.control);
  if([...select.options].some(option=>option.value===value))select.value=value;
 });
 return params;
}
function reviewHero(world,dark){
 const hero=document.querySelector('.hero');
 hero.classList.add('baked');
 hero.style.backgroundImage=world==='forest'
  ? `url('../results-spacious/forest-banner-${dark?'night':'day'}.png')`
  : `url('../../shared/banners-v3/${world}-${dark?'night':'day'}.png')`;
 const mascot=document.getElementById('mascot');
 mascot.src=`../../../../src/aicefr/api/static/art/adventure/mascot-${world}-v3.webp`;
}
function reviewState(title,body,action='',kind='empty',compact=false){
 const icons={empty:'inbox',error:'alert',success:'check-circle',session:'lock',sample:'chart',words:'book-open'};
 return `<div class="state-panel ${kind}${compact?' compact':''}"><div class="state-art" aria-hidden="true">${reviewIcon(icons[kind]||'info')}</div><h3>${title}</h3><p>${body}</p>${action?`<div class="state-actions">${action}</div>`:''}</div>`;
}
function reviewSkeleton(kind='list'){
 const row='<div class="skeleton-item"><div class="skel"></div><div><div class="skel"></div><div class="skel short"></div></div></div>';
 return `<div aria-label="Đang tải" aria-busy="true">${kind==='chart'?'<div class="skeleton-metrics"><div class="skel"></div><div class="skel"></div><div class="skel"></div></div><div class="skeleton-chart"></div>':`<div class="skeleton-list">${row.repeat(kind==='badges'?3:2)}</div>`}</div>`;
}
function setupReviewPresentation(){
 const toolbar=document.querySelector('.review');
 const wrapper=document.createElement('details');wrapper.className='review-tools';
 const toggle=document.createElement('summary');toggle.textContent='⚙ Xem trạng thái';
 toolbar.before(wrapper);wrapper.append(toggle,toolbar);
 document.querySelectorAll('.brand').forEach(el=>el.innerHTML='<img src="../../../../src/aicefr/api/static/favicon.svg" alt=""><span style="color:var(--text)">Speak<span>Up</span></span>');
 const icons=['home','mic','trend','users'];
 document.querySelectorAll('aside nav a').forEach((el,i)=>{
  const text=[...el.childNodes].find(n=>n.nodeType===Node.TEXT_NODE);
  if(text)text.textContent=text.textContent.replace(/^[^\p{L}]+/u,'');
  el.insertAdjacentHTML('afterbegin',reviewIcon(icons[i]));
 });
 document.querySelectorAll('.bottom a').forEach((el,i)=>{
  [...el.childNodes].filter(n=>n.nodeType===Node.TEXT_NODE).forEach(n=>n.remove());
  el.insertAdjacentHTML('afterbegin',reviewIcon(['home','mic','trend','user'][i]));
 });
 installCommonChrome();
}
