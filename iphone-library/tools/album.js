const $=s=>document.querySelector(s),box=$('#box'),track=$('.track'),main=$('#main'),chips=$('.chips'),up=$('#up');
let dirty=false,list=[],thumbs=[],i=0,timer=null,tab='all',file=null,lock=null;
const isOpen=()=>box.classList.contains('on');
let peek=null,pending=null,shownFile='';
const failed=()=>T('保存できませんでした。再読み込みしてください','Could not save. Please reload.'),shown=n=>n==='家族'?T('家族','Family'):n;
const MONTHS='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const when=d=>T(d[1]+'年'+ +d[2]+'月'+ +d[3]+'日 ',MONTHS[d[2]-1]+' '+ +d[3]+', '+d[1]+' ')+d[4]+':'+d[5];
const now=()=>peek||list[i],at=k=>list[(i+k+list.length)%list.length];
const lab=(el,icon,text)=>{el.innerHTML='<b></b><span></span>';el.firstChild.textContent=icon;el.lastChild.textContent=text};
lab($('#swap'),'⇄',T('入れ替え','Swap'));
// A slide keeps its <img>, so a neighbour that is already decoded slides in without a redraw.
function fill(slide,p,fade){
  if(slide.dataset.f===p.f)return;slide.dataset.f=p.f;
  const m=new Image();m.alt='';m.draggable=false;const full=new Image();full.src='img/'+p.f;
  const put=src=>{if(slide.dataset.f!==p.f)return;m.src=src;m.decode().catch(()=>{}).then(()=>{if(slide.dataset.f!==p.f)return;const old=[...slide.children];
    slide.append(m);if(fade&&old.length)m.animate([{opacity:0},{opacity:1}],{duration:fade,easing:'ease-out'}).onfinish=()=>old.forEach(o=>o.remove());else old.forEach(o=>o.remove())})};
  // the small copy first only if the full one is slow to arrive
  let done=false;const slow=setTimeout(()=>{if(!done)put('thumb/'+p.f)},fade?600:90);
  full.decode().catch(()=>{}).then(()=>{done=true;clearTimeout(slow);if(slide.dataset.f!==p.f)return;if(m.parentNode){m.src=full.src}else put(full.src)});
}
function render(fade){
  const p=now(),[a,b,c]=track.children;zoom(1);fill(b,p,fade);fill(a,at(-1));fill(c,at(1));
  const d=p.f.match(/^(\d+)-(\d+)-(\d+)_(\d\d)(\d\d)/);
  const at_=EN?PLACES_EN[PLACES[p.f]]||PLACES[p.f]:PLACES[p.f],pl=$('#place');pl.hidden=!at_;pl.textContent=at_?'📍 '+at_:'';if(draftFor&&draftFor!==p.f){form.body.value='';draftFor=''}talkDraw();
  mark();$('#when').textContent=(d?when(d)+'　':'')+(i+1)+' / '+list.length;
  if(shownFile!==p.f){shownFile=p.f;file=null;fetch('img/'+p.f).then(r=>r.ok?r.blob():null).then(x=>{if(x&&now()===p)file=new File([x],p.f,{type:'image/jpeg'})}).catch(()=>{})}
}
function show(n,fade){i=(n+list.length)%list.length;peek=null;render(fade)}
// Page with a slide: move the track, then rotate the slide that left to the other end.
function commit(){if(!pending)return;const k=pending;pending=null;track.style.transition='none';track.style.transform='';
  if(k>0)track.append(track.firstElementChild);else track.prepend(track.lastElementChild);show(i+k)}
function glide(x,y,ms){track.style.transition=ms?`transform ${ms}ms cubic-bezier(.22,.8,.24,1)`:'none';track.style.transform=x||y?`translate3d(${x}px,${y}px,0)`:''}
function page(k){commit();pending=k;glide(-k*(track.clientWidth+16),0,320);setTimeout(()=>{if(pending===k)commit()},340)}
function strip(){
  const s=sceneOf(list[i].f),el=$('.strip'),fs=s?jpg(s).filter(f=>!dead.has(f)).sort():[];
  el.classList.toggle('none',fs.length<2);
  const key=fs.join();if(el.dataset.key!==key){el.dataset.key=key;el.innerHTML='';
    const t=document.createElement('p');el.append(t);const row=document.createElement('div');el.append(row);
    for(const f of fs){const b=document.createElement('button'),m=new Image();m.src='thumb/'+f;m.alt='';b.dataset.f=f;b.append(m);
      b.onclick=()=>{stop();commit();const q=find(f)||extra[f]||(extra[f]={f,best:false});peek=q===list[i]?null:q;render(180)};row.append(b)}}
  if(fs.length<2)return;const out=fs.filter(f=>!find(f)).length;
  el.querySelector('p').textContent=T('この場面 '+fs.length+'枚'+(out?'・未収録 '+out+'枚':'・すべて収録中'),'This scene: '+plural(fs.length,'photo')+(out?' · '+out+' not in album':' · all in album'));
  const row=el.querySelector('div');
  for(const b of row.children){const f=b.dataset.f;b.classList.toggle('in',!!find(f));const on=f===now().f;b.classList.toggle('on',on);
    if(on)row.scrollTo({left:b.offsetLeft-row.clientWidth/2+b.clientWidth/2,behavior:'smooth'})}
}
function mark(){const p=now(),s=sceneOf(p.f),in_=!!find(p.f),a=$('#add'),w=$('#swap'),gone=dead.has(p.f);
  lab($('#trash'),gone?'↩':'🗑',gone?T('戻す','Restore'):T('ゴミ箱','Trash'));
  a.hidden=!s||gone;lab(a,in_?'✓':'＋',in_?T('収録中','In album'):T('追加','Add'));a.classList.toggle('kept',in_);a.title=in_?T('タップで外す','Tap to remove'):T('アルバムに追加','Add to album');
  w.hidden=!(s&&!in_&&!gone&&base());
  const b=$('#star'),on=p.best&&in_;b.hidden=!in_||gone;lab(b,on?'★':'☆',T('ベスト','Best'));b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);strip()}
function redraw(){const y=scrollY;dirty=false;draw(tab);scrollTo(0,y)}
$('#star').onclick=async()=>{stop();const p=now(),best=!p.best,b=$('#star');b.disabled=true;p.best=best;dirty=true;mark();
  try{const r=await fetch('../api/stars',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({album:AID,photo:p.f,best})});if(!r.ok)throw 0}
  catch(e){p.best=!best;if(now()===p)mark();$('#when').textContent=failed()}b.disabled=false};
function open(n){if(!isOpen()){history.pushState({box:1},'');box.classList.add('on');box.classList.remove('bare');box.classList.toggle('scenes',SCENES.length>0);document.body.style.overflow='hidden';glide(0,0)}show(n)}
function stop(){if(!timer)return;clearInterval(timer);timer=null;$('#pause').textContent='▶';if(lock){lock.release();lock=null}box.classList.remove('bare')}
function play(){stop();timer=setInterval(()=>show(i+1,900),3500);$('#pause').textContent='⏸';box.classList.add('bare');if(navigator.wakeLock)navigator.wakeLock.request('screen').then(l=>{if(timer)lock=l;else l.release()}).catch(()=>{})}
function hide(){talkOpen(false);stop();commit();box.classList.remove('on');box.style.background='';document.body.style.overflow='';const cur_=list[i];if(dirty)redraw();const t=thumbs[list.indexOf(cur_)];if(t){const r=t.getBoundingClientRect();if(r.top<120||r.bottom>innerHeight)t.scrollIntoView({block:'center'})}}
const close=()=>history.state&&history.state.box?history.back():hide();
addEventListener('popstate',()=>{if(isOpen())hide()});
const move=k=>{stop();page(k)};
box.querySelector('.prev').onclick=()=>move(-1);box.querySelector('.next').onclick=()=>move(1);box.querySelector('.x').onclick=close;
$('#pause').onclick=()=>timer?stop():play();
$('#save').onclick=()=>{stop();if(file&&navigator.canShare&&navigator.canShare({files:[file]})&&matchMedia('(pointer:coarse)').matches){navigator.share({files:[file]}).catch(()=>{});return}
  const a=document.createElement('a');a.href='img/'+now().f;a.download=now().f;a.click()};
// Touch: swipe to page, drag down to close, pinch or double tap to zoom, tap to hide the buttons.
let z=1,zx=0,zy=0,t0=null,lastTap=0,tapTimer=null;
function zoom(s,x=0,y=0,ms=0){z=s;const m=track.children[1].lastElementChild;const w=(s-1)*track.clientWidth/2,h=(s-1)*track.clientHeight/2;
  zx=Math.max(-w,Math.min(w,x));zy=Math.max(-h,Math.min(h,y));if(!m)return;m.style.transition=ms?`transform ${ms}ms ease-out`:'none';m.style.transform=s>1?`translate3d(${zx}px,${zy}px,0) scale(${s})`:''}
const pt=(a,b)=>({d:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)});
function zoomAt(x,y){const r=track.getBoundingClientRect();z>1?zoom(1,0,0,250):zoom(2.5,(r.width/2-(x-r.left))*1.5,(r.height/2-(y-r.top))*1.5,250)}
track.addEventListener('touchstart',e=>{commit();const a=e.touches[0];
  if(e.touches.length===2){t0={pinch:pt(a,e.touches[1]).d,z};glide(0,0);return}
  t0={x:a.clientX,y:a.clientY,zx,zy,t:e.timeStamp,axis:''}},{passive:true});
track.addEventListener('touchmove',e=>{e.preventDefault();if(!t0)return;const a=e.touches[0];
  if(t0.pinch){if(e.touches.length===2)zoom(Math.max(1,Math.min(4,t0.z*pt(a,e.touches[1]).d/t0.pinch)),zx,zy);return}
  const dx=a.clientX-t0.x,dy=a.clientY-t0.y;
  if(!t0.axis&&Math.hypot(dx,dy)>7){t0.axis=Math.abs(dx)>Math.abs(dy)?'x':'y';stop()}
  if(z>1){zoom(z,t0.zx+dx,t0.zy+dy);return}
  if(t0.axis==='x')glide(dx,0);else if(t0.axis==='y'&&dy>0){glide(0,dy);box.style.background=`rgba(0,0,0,${Math.max(.3,1-dy/400)})`}},{passive:false});
function endTouch(e){e.preventDefault();if(!t0)return;const s=t0;if(s.pinch){if(!e.touches.length)t0=null;return}t0=null;
  const c=e.changedTouches[0],dx=c.clientX-s.x,dy=c.clientY-s.y,fast=e.timeStamp-s.t<260;
  if(!s.axis){ // a tap
    if(e.timeStamp-lastTap<300){clearTimeout(tapTimer);lastTap=0;zoomAt(c.clientX,c.clientY)}
    else{lastTap=e.timeStamp;tapTimer=setTimeout(()=>{if(timer)stop();else box.classList.toggle('bare')},300)}return}
  if(z>1)return;
  if(s.axis==='x'&&(Math.abs(dx)>track.clientWidth*.22||fast&&Math.abs(dx)>30))page(dx<0?1:-1);
  else if(s.axis==='y'&&(dy>120||fast&&dy>50))close();
  else{glide(0,0,260);box.style.background=''}}
track.addEventListener('touchend',endTouch,{passive:false});track.addEventListener('touchcancel',()=>{t0=null;glide(0,0,260);box.style.background=''});
track.addEventListener('dblclick',e=>zoomAt(e.clientX,e.clientY));
addEventListener('keydown',e=>{if(!isOpen())return;
  if(e.target.closest&&e.target.closest('#talk')){if(e.key==='Escape')talkOpen(false);return}if(e.key==='Escape')close();else if(e.key==='ArrowRight')move(1);else if(e.key==='ArrowLeft')move(-1);else if(e.key===' '){e.preventDefault();$('#pause').click()}});

// Every photo of a multi-shot scene can be added, removed or swapped from the viewer.
const jpg=s=>Object.values(s.files),extra={},byFile={};
for(const s of SCENES)for(const f of jpg(s))byFile[f]=s;
const sceneOf=f=>byFile[f];
const find=f=>{for(const c of DATA){const p=c.photos.find(q=>q.f===f);if(p)return p}};
const base=()=>{const s=sceneOf(list[i].f);return s&&[find(list[i].f),...jpg(s).map(find)].find(q=>q&&!dead.has(q.f))};
const restOf=s=>jpg(s).filter(f=>!find(f)&&!dead.has(f));
function rest(ci){return SCENES.filter(s=>s.chapter===ci).flatMap(restOf).sort().map(f=>extra[f]||(extra[f]={f,best:false}))}
// Save one scene: the server's latest choice for it, plus this change.
async function change(add,remove){
  stop();const p=now(),s=sceneOf(p.f),ci=s.chapter,btns=[$('#add'),$('#swap')];btns.forEach(b=>b.disabled=true);
  try{const r=await fetch('../api/picks?album='+AID,{cache:'no-store'});if(!r.ok)throw 0;const saved=(await r.json()).picks.find(x=>x.scene===s.id);
    const orig=Object.keys(s.files),name=o=>s.files[o],out=remove.map(q=>q.f),stars=new Set(orig.map(name).filter(f=>find(f)&&find(f).best));
    // a replacement takes over the best mark of the photo it replaces
    for(const q of add)if(remove.some(x=>x.best)){q.best=true;stars.add(q.f)}
    let on=saved?saved.on:orig.filter(o=>find(name(o)));
    on=on.filter(o=>!out.includes(name(o))&&!add.some(q=>q.f===name(o))).concat(orig.filter(o=>add.some(q=>q.f===name(o))));
    const star=on.filter(o=>stars.has(name(o)));
    const w=await fetch('../api/picks',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({album:AID,scene:s.id,on,star})});if(!w.ok)throw 0;
    for(const c of DATA)c.photos=c.photos.filter(q=>!out.includes(q.f));
    for(const q of add)if(!find(q.f))DATA[ci].photos.push(q);
    DATA[ci].photos.sort((x,y)=>x.f.localeCompare(y.f));dirty=true;mark()}
  catch(e){$('#when').textContent=failed()}btns.forEach(b=>b.disabled=false)}
$('#add').onclick=()=>{const p=now(),has=find(p.f);has?change([],[has]):change([p],[])};
$('#swap').onclick=()=>{const b=base();if(b)change([now()],[b])};
// Trash: photos are only hidden, so putting one back restores it where it was.
const dead=new Set();
const gone=ci=>[...new Set([...DATA[ci].photos.map(p=>p.f),...SCENES.filter(s=>s.chapter===ci).flatMap(jpg)])].filter(f=>dead.has(f)).sort().map(f=>find(f)||extra[f]||(extra[f]={f,best:false}));
let toastTimer=null,undo=null,selecting=false;const picked=new Set();
function toast(text,back){const t=$('#toast');t.firstChild.textContent=text;undo=back||null;t.lastChild.hidden=!back;t.classList.add('on');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('on'),5000)}
$('#toast button').onclick=()=>{$('#toast').classList.remove('on');if(undo)undo()};
async function setTrash(files,on){const apply=v=>files.forEach(f=>v?dead.add(f):dead.delete(f));apply(on);
  try{for(let k=0;k<files.length;k+=100){const r=await fetch('../api/trash',{method:'POST',keepalive:true,headers:{'content-type':'application/json'},body:JSON.stringify({album:AID,photos:files.slice(k,k+100),gone:on})});if(!r.ok)throw 0}return true}
  catch(e){apply(!on);toast(failed());if(isOpen())dirty=true;else redraw();return false}}
$('#trash').onclick=()=>{stop();commit();const p=now(),on=!dead.has(p.f),k=i,t=thumbs[k],peeked=!!peek;setTrash([p.f],on);dirty=true;
  if(peeked){peek=null;render(180)}else{list.splice(k,1);thumbs.splice(k,1);if(list.length)show(k,180);else close()}
  toast(on?T('ゴミ箱に入れました','Moved to trash'):T('元に戻しました','Restored'),()=>{setTrash([p.f],!on);if(!isOpen()){redraw();return}dirty=true;if(!peeked){list.splice(k,0,p);thumbs.splice(k,0,t);show(k,180)}else render(180)})};
// choosing many at once
function bar(){$('#pickbar').classList.toggle('on',selecting);const b=$('#pickgo');b.textContent=tab==='trash'?T('↩ 元に戻す '+picked.size+'枚','↩ Restore '+picked.size):T('🗑 ゴミ箱へ '+picked.size+'枚','🗑 Trash '+picked.size);b.disabled=!picked.size}
function select(on){selecting=on;picked.clear();document.body.classList.toggle('selecting',on);for(const t of main.querySelectorAll('.tile.sel'))t.classList.remove('sel');bar()}
function tap(n,t){if(!selecting){open(n);return}const f=list[n].f;picked.has(f)?picked.delete(f):picked.add(f);t.classList.toggle('sel',picked.has(f));bar()}
$('#pickno').onclick=()=>select(false);
$('#pickgo').onclick=()=>{const files=[...picked],on=tab!=='trash';setTrash(files,on);select(false);redraw();
  toast(on?T(files.length+'枚をゴミ箱に入れました',plural(files.length,'photo')+' moved to trash'):T(files.length+'枚を元に戻しました',plural(files.length,'photo')+' restored'),()=>{setTrash(files,!on);redraw()})};
function counts(){const all=DATA.flatMap(c=>c.photos).filter(p=>!dead.has(p.f));return{trash:DATA.reduce((n,c,k)=>n+gone(k).length,0),rest:DATA.reduce((n,c,k)=>n+rest(k).length,0),all:all.length,full:all.length+DATA.reduce((n,c,k)=>n+rest(k).length,0),best:all.filter(p=>p.best).length,video:DATA.reduce((n,c)=>n+c.videos.length,0)}}
function draw(next){
  if(next!==tab&&selecting)select(false);tab=next;main.innerHTML='';chips.innerHTML='';list=[];thumbs=[];
  DATA.forEach((c,ci)=>{
    const ps=tab==='video'?[]:tab==='full'?[...c.photos.filter(p=>!dead.has(p.f)),...rest(ci)].sort((a,b)=>a.f.localeCompare(b.f)):tab==='trash'?gone(ci):tab==='rest'?rest(ci):c.photos.filter(p=>!dead.has(p.f)&&(tab==='all'||p.best)),vs=tab==='all'||tab==='full'||tab==='video'?c.videos:[];
    if(!ps.length&&!vs.length)return;
    const s=document.createElement('section');s.innerHTML='<h2 class="ch"></h2><p class="count"></p><div class="grid"></div>';
    const title=EN&&c.en||c.title,d=title.match(/^(.*?)\s*[(（](.*?)[)）]\s*$/);s.querySelector('h2').textContent=d?d[1]:title;
    s.querySelector('.count').textContent=[d&&d[2],ps.length&&T(ps.length+'枚',plural(ps.length,'photo')),vs.length&&T('動画'+vs.length+'本',plural(vs.length,'video'))].filter(Boolean).join('　');
    const wide=innerWidth>=900;
    ps.forEach((p,k)=>{const n=list.push(p)-1,t=document.createElement('button'),m=new Image();t.className=p.best&&tab!=='best'?'tile best':'tile';t.style.setProperty('--r',RATIO[p.f]||1);
      if(tab==='full'&&!find(p.f))t.classList.add('out');
      const sc=sceneOf(p.f),more=tab!=='rest'&&tab!=='full'&&sc?restOf(sc).length:0;if(more){t.dataset.more='＋'+more;t.title=T('この場面に未収録が'+more+'枚',more+' more from this scene')}
      m.loading='lazy';m.decoding='async';m.alt=title+' '+(k+1);m.src=(wide?'mid/':'thumb/')+p.f;t.append(m);t.dataset.f=p.f;talkBadge(t);t.onclick=()=>tap(n,t);thumbs.push(t);s.querySelector('.grid').append(t)});
    if(vs.length){const g=document.createElement('div');g.className='videos';s.append(g);
      for(const v of vs){const e=document.createElement('video');e.controls=true;e.playsInline=true;e.preload='none';e.src='video/'+v+'.mp4';e.poster='video/'+v+'.jpg';
        e.onplay=()=>document.querySelectorAll('video').forEach(o=>{if(o!==e)o.pause()});g.append(e)}}
    if(tab==='rest'){const grid=s.querySelector('.grid'),tiles=new Map(ps.map((p,k)=>[p.f,grid.children[k]]));grid.remove();
      for(const sc of SCENES.filter(x=>x.chapter===ci&&restOf(x).length)){
        const fs=jpg(sc).filter(f=>!dead.has(f)).sort(),row=document.createElement('div'),h=document.createElement('p'),m=fs[0].match(/^\d+-(\d+)-(\d+)_(\d\d)(\d\d)/),kept=fs.filter(find);
        h.className='when';h.textContent=(m?+m[1]+'/'+ +m[2]+' '+m[3]+':'+m[4]+'　':'')+(kept.length?T('収録 '+kept.length+'枚・',kept.length+' in album · '):'')+T('未収録 '+restOf(sc).length+'枚',restOf(sc).length+' not in album');row.className='scene';
        for(const f of kept){const q=find(f),n=list.push(q)-1,t=document.createElement('button'),im=new Image();t.className='tile kept';t.style.setProperty('--r',RATIO[f]||1);im.loading='lazy';im.src='thumb/'+f;im.alt=T('収録中','In album');t.append(im);t.onclick=()=>tap(n,t);thumbs.push(t);row.append(t)}
        for(const f of fs)if(tiles.has(f))row.append(tiles.get(f));
        s.append(h,row)}}
    main.append(s);
    const b=document.createElement('button');b.textContent=title.replace(/\s*[(（].*?[)）]\s*/g,'');b.onclick=()=>s.scrollIntoView({behavior:'smooth'});b.sec=s;chips.append(b);
  });
  if(!main.children.length)main.innerHTML='<p style="text-align:center;margin-top:40px;color:var(--sub)">'+(tab==='trash'?T('ゴミ箱は空です。','The trash is empty.'):tab==='rest'?T('未収録の写真はありません。','Every photo is in the album.'):T('まだありません。写真を開いて「☆ ベストにする」で追加できます。','Nothing here yet. Open a photo and tap ☆ Best to add one.'))+'</p>';
  chips.hidden=chips.children.length<2;
  if(tab==='rest'||tab==='trash'){const rest_=tab==='rest';
    main.insertAdjacentHTML('afterbegin','<div class="hint"><p></p><div><button data-do="select">'+T('☑ まとめて選ぶ','☑ Select several')+'</button><button data-do="other"></button></div></div>');
    const h=main.firstChild,[sel,other]=h.querySelectorAll('button');
    h.firstChild.textContent=rest_?T('✓ がアルバムに入っている写真、その右が同じ場面の未収録です。','✓ marks photos in the album; to the right are others from the same scene.'):T('ゴミ箱の写真はアルバムに表示されません。いつでも戻せます。','Photos in the trash are hidden from the album. You can restore them any time.');
    other.textContent=rest_?T('🗑 ゴミ箱 '+counts().trash+'枚','🗑 Trash ('+counts().trash+')'):T('‹ 未収録に戻る','‹ Back');other.onclick=()=>{draw(rest_?'trash':'rest');scrollTo(0,main.offsetTop-70)};
    sel.onclick=()=>select(!selecting);if(rest_)h.insertAdjacentHTML('beforeend','<a href="pick.html">'+T('似た写真を見比べて選ぶ ›','Compare similar photos ›')+'</a>')}
  const n=counts();document.querySelectorAll('.tabs button').forEach(b=>{const t=b.dataset.tab;b.classList.toggle('on',t===(tab==='trash'?'rest':tab));b.hidden=(t==='video'&&!n.video)||((t==='rest'||t==='full')&&!SCENES.length);b.querySelector('small').textContent=n[t]});
  $('#play').hidden=tab==='video'||tab==='trash';spy();
}
let cur=null;
function spy(){up.classList.toggle('on',scrollY>900);let on=chips.firstChild;for(const b of chips.children)if(b.sec.getBoundingClientRect().top<180)on=b;
  for(const b of chips.children)b.classList.toggle('on',b===on);
  if(on&&on!==cur){cur=on;chips.scrollTo({left:on.offsetLeft-chips.clientWidth/2+on.clientWidth/2,behavior:'smooth'})}}
addEventListener('scroll',spy,{passive:true});
up.onclick=()=>scrollTo({top:0,behavior:'smooth'});
document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>{draw(b.dataset.tab);const top=main.offsetTop-($('.chips').hidden?0:$('.chips').offsetHeight);scrollTo(0,top)});
$('#play').onclick=()=>{if(!list.length)return;open(0);play()};
// Comments: anyone in the family can write one; the name typed once is remembered on that device.
let talks=[],likes={};
const badges=()=>{for(const t of main.querySelectorAll('.tile[data-f]'))talkBadge(t)};
function likeDraw(){const h=likes[now().f]||{},b=$('#like');lab(b,h.mine?'❤️':'🤍',T('いいね','Like')+(h.n?' '+h.n:''));b.classList.toggle('liked',!!h.mine);const f=$('#fans');f.hidden=!h.n;f.textContent=h.n?'❤️ '+h.names.map(shown).join(T('、',', ')):'';b.setAttribute('aria-pressed',!!h.mine)}
// The name shown next to a like is asked once per device and shared with comments.
let unnamed=false,me='';
function myName(){let n='';try{n=localStorage.getItem('who')||''}catch(e){}if(n||me||unnamed)return n||me;
  n=(prompt(T('お名前を教えてください（いいねに表示します）','Your name (shown next to your like)'))||'').trim().slice(0,20);if(!n){unnamed=true;return''}try{localStorage.setItem('who',n)}catch(e){}form.who.value=n;return n}
$('#like').onclick=async()=>{const photo=now().f,old=likes[photo]||{n:0,mine:false,names:[]},on=!old.mine,name=on?myName():'',set=v=>{likes[photo]=v;if(isOpen())likeDraw();badges()};
  set({n:old.n+(on?1:-1),mine:on,names:on?[...old.names,name||'家族']:old.names});if(on)$('#like').firstChild.animate([{transform:'scale(1)'},{transform:'scale(1.6)'},{transform:'scale(1)'}],{duration:350,easing:'ease-out'});
  $('#like').disabled=true;
  try{const r=await fetch('../api/likes',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({album:AID,photo,on,name})});if(!r.ok)throw 0;set(await r.json())}
  catch(e){set(old);toast(failed())}$('#like').disabled=false};
const talk=$('#talk'),form=talk.querySelector('form'),ul=talk.querySelector('ul');
const talkOf=f=>talks.filter(c=>c.photo===f);
function talkBadge(t){const n=talkOf(t.dataset.f).length,h=likes[t.dataset.f];let e=t.querySelector('.said');if(!n&&!(h&&h.n)){if(e)e.remove();return}if(!e){e=document.createElement('i');e.className='said';t.append(e)}e.textContent=[h&&h.n&&'❤️ '+h.n,n&&'💬 '+n].filter(Boolean).join('　')}
function talkDraw(){if(!list.length&&!peek)return;likeDraw();const p=now(),cs=talkOf(p.f),b=$('#say');lab(b,'💬',T('コメント','Comment')+(cs.length?' '+cs.length:''));b.classList.toggle('has',cs.length>0);
  ul.innerHTML='';if(!cs.length)ul.innerHTML='<li class="none">'+T('まだコメントはありません。','No comments yet.')+'</li>';
  for(const c of cs){const li=document.createElement('li'),h=document.createElement('small'),t=document.createElement('p'),d=new Date(c.at.replace(' ','T')+'Z');
    h.textContent=shown(c.name)+'　'+(d.getMonth()+1)+'/'+d.getDate();t.textContent=c.body;li.append(h,t);
    if(c.mine){const x=document.createElement('button');x.type='button';x.textContent=T('削除','Delete');x.onclick=async()=>{if(!confirm(T('このコメントを削除しますか？','Delete this comment?')))return;
      try{await send({album:AID,remove:c.id});talks=talks.filter(q=>q.id!==c.id);talkRefresh()}catch(e){toast(T('削除できませんでした。再読み込みしてください','Could not delete. Please reload.'))}};h.append(x)}
    ul.append(li)}}
function talkRefresh(){talkDraw();badges()}
async function send(body){const r=await fetch('../api/comments',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});if(!r.ok)throw 0;return r.json()}
const vv=window.visualViewport;
function lift(){if(vv)talk.style.bottom=Math.max(0,innerHeight-vv.height-vv.offsetTop)+'px'}
if(vv){vv.addEventListener('resize',lift);vv.addEventListener('scroll',lift)}
function talkOpen(on){talk.classList.toggle('on',on);if(on){stop();box.classList.remove('bare');lift();talkDraw();ul.scrollTop=ul.scrollHeight}else if(talk.contains(document.activeElement))document.activeElement.blur()}
try{form.who.value=localStorage.getItem('who')||''}catch(e){}
$('#say').onclick=()=>talkOpen(!talk.classList.contains('on'));$('#talkx').onclick=()=>talkOpen(false);
// a draft belongs to the photo it was typed on
let draftFor='';form.body.oninput=()=>draftFor=now().f;
form.onsubmit=async e=>{e.preventDefault();const who=form.who.value.trim(),text=form.body.value.trim(),photo=draftFor||now().f,b=form.querySelector('button');if(!who||!text)return;b.disabled=true;
  try{talks.push(await send({album:AID,photo,name:who,body:text}));try{localStorage.setItem('who',who)}catch(x){}form.body.value='';draftFor='';talkRefresh();ul.scrollTop=ul.scrollHeight}
  catch(x){toast(T('送信できませんでした。再読み込みしてください','Could not send. Please reload.'))}b.disabled=false};
draw('all');
fetch('../api/comments?album='+AID,{cache:'no-store'}).then(r=>r.ok?r.json():{}).then(r=>{talks=r.comments||[];if(isOpen())talkRefresh();else badges()}).catch(()=>{});
fetch('../api/likes?album='+AID,{cache:'no-store'}).then(r=>r.ok?r.json():{}).then(r=>{me=r.me||'';if(!form.who.value)form.who.value=me;for(const h of r.likes||[])likes[h.photo]=h;if(isOpen())likeDraw();badges()}).catch(()=>{});
// Best marks: scene picks first, then any newer per-photo mark from the viewer.
const get=u=>fetch(u,{cache:'no-store'}).then(r=>r.ok?r.json():{}).catch(()=>({}));
Promise.all([get('../api/picks?album='+AID),get('../api/stars?album='+AID),get('../api/trash?album='+AID)]).then(([p,s,g])=>{
  const snap=()=>JSON.stringify([DATA.map(c=>c.photos.map(q=>[q.f,q.best])),[...dead]]),before=snap();
  for(const f of g.trash||[])dead.add(f);
  const when={};
  for(const x of p.picks||[]){const sc=SCENES.find(c=>c.id===x.scene);if(!sc)continue;const all=new Set(Object.values(sc.files));
    for(const f of all)when[f]=x.at;
    for(const c of DATA)c.photos=c.photos.filter(q=>!all.has(q.f));for(const f of x.on)if(Object.hasOwn(sc.files,f))DATA[sc.chapter].photos.push({f:sc.files[f],best:x.star.includes(f)})}
  for(const c of DATA){c.photos.sort((a,b)=>a.f.localeCompare(b.f));
    for(const q of c.photos){const m=(s.stars||[]).find(m=>m.photo===q.f);if(m&&(!when[q.f]||m.at>=when[q.f]))q.best=m.best}}
  if(snap()===before)return;if(isOpen())dirty=true;else redraw()});
