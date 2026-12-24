{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ls={get(k){try{return localStorage.getItem(k)||''}catch{return ''}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};
const norm=s=>String(s||'').trim().replace(/\s+/g,' ').toLowerCase();
const COL=['#2b4fd8','#14735a','#7a2a8c','#0b6b87','#8a3b12','#3b2a7d','#a01d5d'];
const col=s=>COL[[...String(s)].reduce((a,c)=>(a*31+c.codePointAt(0))>>>0,7)%COL.length];
const plural=(n,w)=>n+' '+w+(n==1?'':'s');
const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const day=(s,n=0)=>{const [y,m,d]=String(s).split('-').map(Number);return new Date(y,m-1,d+n)};
const fmt=d=>d.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
const cfg=window.BUCKET||{},base=String(cfg.url||'').trim().replace(/\/+$/,'').replace(/\/rest\/v1$/,'');

// This random token marks which book and vote belong to this browser.
let token=ls.get('bucket-token');
if(token.length<20){token=[...crypto.getRandomValues(new Uint8Array(20))].map(b=>b.toString(16).padStart(2,'0')).join('');ls.set('bucket-token',token)}
let code=ls.get('bucket-code'),host=ls.get('bucket-host'),st=null,last='',blob=null,editing=null,armed='',busy=false,seq=0,draft=null,seen='';
const covers={},NTH=['1st','2nd','3rd'];
const ballot=document.createElement('div');ballot.id='ballot';$('vmsg').after(ballot);
document.head.insertAdjacentHTML('beforeend','<style>#ballot{display:grid;gap:12px;max-width:560px;margin-top:14px}#ballot:empty{display:none}#ballot ol{list-style:none;margin:0;padding:0;display:grid;gap:8px}#ballot li{display:flex;gap:10px;align-items:center;min-height:56px;padding:5px 6px 5px 12px;border:2px solid var(--line);border-radius:8px}#ballot li.none{border-style:dashed;color:var(--mute)}#ballot li span{flex:1;overflow-wrap:anywhere}</style>');

async function rpc(fn,args){
  let r;try{r=await fetch(`${base}/rest/v1/rpc/bucket_${fn}`,{method:'POST',headers:{apikey:String(cfg.key||'').trim(),'Content-Type':'application/json'},body:JSON.stringify({p_code:code,...args})})}
  catch{throw new Error('Can\'t reach the bucket. Check your connection, or the host may need to resume the Supabase project.')}
  const j=await r.json().catch(()=>null);
  if(!r.ok)throw Object.assign(new Error(r.status===404?'The database isn\'t set up yet. Run setup.sql in Supabase.':r.status===401?'The Supabase key in config.js is wrong.':j?.message||'Something went wrong. Try again.'),{code:j?.message});
  return j;
}
async function load(){
  const n=++seq,d=await rpc('get',{p_token:token,p_host:host||null});
  if(n!==seq)return;
  const t=JSON.stringify(d);if(t===last)return;last=t;st=d;
  if(st.phase==='read'&&!['pace','start'].includes(document.activeElement?.id)){$('pace').value=st.pace;$('start').value=st.start||''}
  if(st.phase==='read'&&editing)clearForm();
  const k=st.phase+st.my_picks;if(k!==seen){seen=k;draft=null}
  render();getCovers();
}
async function getCovers(){for(const b of st.books){const k=b.id+b.cover_v;if(b.cover_v&&!(k in covers)){covers[k]='';try{const c=await rpc('cover',{p_id:b.id});if(/^data:image\/jpeg;base64,[\w+/=]+$/.test(c||''))covers[k]=c;render()}catch{delete covers[k]}}}}

const me=()=>$('me').value.trim().replace(/\s+/g,' ');
const cover=b=>covers[b.id+b.cover_v]?`<div class="cover pic"><img src="${covers[b.id+b.cover_v]}" alt="Cover of ${esc(b.title)}"></div>`:`<div class="cover" style="background:${col(b.title)}"><b>${esc(b.title)}</b><span>${esc(b.author)}</span></div>`;
function bucket(books,phase){
  const show=books.slice(0,10),ghost=phase==='add'&&show.length<10,n=show.length+(ghost?1:0),w=Math.min(46,225/Math.max(n,1));
  const one=(i,b)=>{const x=210+(i-(n-1)/2)*w,h=b?70+Math.min(70,(+b.pages||200)/8):84,r=n>1?(i/(n-1)-.5)*16:0,y=172-h,max=Math.floor(h/8.5),t=b?String(b.title):'Yours?';
    return `<g transform="rotate(${r} ${x} 260)"><rect x="${x-w/2+1.5}" y="${y}" width="${w-3}" height="${h+70}" rx="4" fill="${b?col(b.title):'none'}" ${b?'':'stroke="var(--ink)" stroke-width="2.5" stroke-dasharray="6 5"'}/>${b?`<rect x="${x-w/2+1.5}" y="${y+7}" width="${w-3}" height="3" fill="#fff" opacity=".55"/>`:''}${w>19?`<text transform="translate(${x-4.5} ${y+16}) rotate(90)" font-size="14" font-weight="700" fill="${b?'#fff':'var(--ink)'}">${esc(t.length>max?t.slice(0,max-1)+'…':t)}</text>`:''}</g>`};
  $('bucket').innerHTML=`<defs><clipPath id="bc"><path d="M62 172A148 27 0 0 0 358 172L318 340A108 19 0 0 1 102 340Z"/></clipPath></defs>
<ellipse cx="222" cy="348" rx="135" ry="17" fill="#000" opacity=".16"/><ellipse cx="210" cy="172" rx="148" ry="27" fill="#7d1016"/>
${show.map((b,i)=>one(i,b)).join('')}${ghost?one(n-1):''}
<g clip-path="url(#bc)"><rect width="420" height="372" fill="#e5352f"/><path d="M270 150H420V372H240Z" fill="#b81f24"/><path d="M92 170L126 372H146L118 170Z" fill="#ff7a6b"/><path d="M50 292A160 28 0 0 0 370 292" fill="none" stroke="#8f151b" stroke-width="4"/></g>
<path d="M62 172A148 27 0 0 0 358 172" fill="none" stroke="#ff8d7d" stroke-width="7" stroke-linecap="round"/>
<path d="M66 184Q210 316 354 184" fill="none" stroke="#f4efe6" stroke-width="7" stroke-linecap="round"/><circle cx="66" cy="184" r="8" fill="#241030"/><circle cx="354" cy="184" r="8" fill="#241030"/>
<text x="210" y="288" text-anchor="middle" font-family="Bagel Fat One,sans-serif" font-size="30" fill="#fff">${books.length?plural(books.length,'book'):'Empty'}</text>`;
}
function render(){
  const books=st?.books||[],p=st?.phase||'add',win=books.find(b=>b.id===st?.winner),mineAny=books.some(b=>b.mine);
  for(const s of['add','vote','read'])s===p?$('s-'+s).setAttribute('aria-current','step'):$('s-'+s).removeAttribute('aria-current');
  $('status').textContent=p==='vote'?'Voting is open. Rank your top 3, and you can still add or change your book.':p==='read'?'The votes are in. Here is what we are reading.':'Everyone adds one book, we vote, then we all read the winner.';
  bucket(books,p);
  $('gate').hidden=!!st;$('melabel').hidden=!st||p==='read';$('booksec').hidden=!st;$('hostin').hidden=!st||st.host;$('host').hidden=!st?.host;
  $('addsec').hidden=!st||p==='read'||(mineAny&&!editing);
  const a=$('addsec'),l=$('booksec');if(p==='vote'?l.nextElementSibling!==a:a.nextElementSibling!==$('outsec'))p==='vote'?l.after(a):$('outsec').before(a);
  $('formh').textContent=editing?'Edit this book':p==='vote'?'No book in yet? Add one':'Put your book in';$('cancel').hidden=!editing;$('save').textContent=editing?'Save changes':'Add my book';
  $('listh').textContent=p==='vote'?'Rank your top 3':p==='read'?'Everything that was in the bucket':'In the bucket';
  const vs=st?.voters||[];
  $('listp').textContent=!books.length?'Nothing in here yet. Be the first.':p==='vote'?`Your 1st pick gets 3 points, 2nd gets 2, 3rd gets 1. Most points wins. You can change your ranking until voting closes.`:p==='add'?'One book per person. You can change yours until voting closes.':'';
  const isOwn=b=>b.mine||(me()&&norm(b.by)===norm(me())),saved=st?.my_picks||[],need=Math.min(3,books.filter(b=>!isOwn(b)).length);
  if(p==='vote'){draft=(draft||[...saved]).filter(id=>books.some(b=>b.id===id&&!isOwn(b)));
    const same=saved.length>=need&&draft.join()===saved.join();
    ballot.innerHTML=`<ol>${NTH.slice(0,need).map((n,i)=>{const b=books.find(b=>b.id===draft[i]);return b?`<li><b>${n}</b><span>${esc(b.title)}</span>${i?`<button class="alt" data-up="${i}" aria-label="Move ${esc(b.title)} up">Move up</button>`:''}</li>`:`<li class="none"><b>${n}</b><span>Choose a book below</span></li>`}).join('')}</ol>${saved.length&&saved.length<need?'<p><b>A book you ranked was swapped or removed. Fill the empty spot and update your ranking.</b></p>':''}<div><button id="send" ${draft.length<need||same?'disabled':''}>${same?'Your ranking is in':saved.length?'Update my ranking':'Submit my ranking'}</button></div>`}
  else ballot.textContent='';
  $('list').innerHTML=books.map(b=>{
    const own=isOwn(b),at=(draft||[]).indexOf(b.id),bt=(a,t,c='',d='')=>`<button data-a="${a}" data-id="${esc(b.id)}" class="${c}" ${d}>${t}</button>`;
    const change=p!=='read'&&(b.mine||st.host)?bt('edit',b.mine&&p==='vote'?'Edit my book':'Edit','alt')+bt('del',armed===b.id?'Really remove?':'Remove','alt'):'';
    const acts=(p!=='vote'?'':own?(b.mine?'':bt('','Your book','alt','disabled')):at>=0?bt('rank',`${NTH[at]} pick, take off`):draft.length<need?bt('rank',`Make it my ${NTH[draft.length]}`,'alt'):'')+change;
    return `<article class="bk">${cover(b)}<div><h3>${esc(b.title)}</h3><p class="mute">${b.author?esc(b.author)+'<br>':''}${esc(b.genre)}, ${esc(b.pages)} pages<br>Picked by ${esc(b.by)}</p><p class="syn">${esc(b.synopsis)}</p><div class="row">${acts}</div></div></article>`}).join('');
  $('win').hidden=!(p==='read'&&win);
  if(p==='read'&&win){
    const pace=Math.max(1,+st.pace||25),pg=+win.pages||1,days=Math.ceil(pg/pace),s0=st.start||iso(new Date()),rows=[];
    for(let d=7;d<days;d+=7)rows.push([d,d*pace]);rows.push([days,pg]);
    const t=books.filter(b=>b.points).sort((a,b)=>b.points-a.points||b.firsts-a.firsts),top=t[0]?.points||1;
    $('wcover').innerHTML=cover(win);
    $('winfo').innerHTML=`<h2>${esc(win.title)}</h2><p class="mute">${win.author?esc(win.author)+', ':''}picked by ${esc(win.by)}</p><p id="big">Finish by ${fmt(day(s0,days-1))}</p><p>${pg} pages at ${pace} a day takes ${plural(days,'day')}, starting ${fmt(day(s0))}. Seminar once everyone is done.</p><h3>Checkpoints</h3><ul class="bars">${rows.map(([d,n])=>`<li><span>${fmt(day(s0,d-1))}</span><i style="width:${n/pg*100}%"></i><span>page ${n}</span></li>`).join('')}</ul>${t.length?`<h3>How the vote went</h3><ul class="bars">${t.map(b=>`<li><span>${esc(b.title)}</span><i style="width:${b.points/top*100}%"></i><span>${plural(b.points,'point')}</span></li>`).join('')}</ul>`:''}`;
  }
  $('tovote').hidden=p==='vote';$('tovote').textContent=p==='read'?'Reopen voting':'Start the vote';$('toread').hidden=p!=='vote';$('plan').hidden=p!=='read';if(p!=='vote')$('tie').textContent='';
  $('fresh').textContent=armed==='fresh'?'Really delete every book and vote?':'Start a new round';
  $('voters').innerHTML=st?.host&&p==='vote'&&vs.length?'<span>Clear someone\'s vote:</span>'+vs.map(v=>`<button class="alt" data-v="${esc(v)}">${esc(v)}</button>`).join(''):'';
}
// Runs one save at a time, then refreshes the page. Shows any error in el.
async function act(el,fn){if(busy)return;busy=true;$('save').disabled=true;try{const t=await fn();await load();if(typeof t==='string')el.textContent=t}catch(e){el.textContent=e.message}busy=false;$('save').disabled=false}

function setCover(f){if(!f||!f.type.startsWith('image/'))return;blob=f;$('prev').src=URL.createObjectURL(f);$('prev').hidden=false}
async function shrink(f){
  const im=await createImageBitmap(f).catch(()=>{throw new Error('That image didn\'t open. Try a PNG or JPEG.')});
  for(const m of[700,500,350]){const s=Math.min(1,m/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.width*s));c.height=Math.max(1,Math.round(im.height*s));const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);const u=c.toDataURL('image/jpeg',.8);if(u.length<290000)return u}
  throw new Error('That image is too big. Try a smaller screenshot.')}
const FIELDS=['title','author','pages','genre','synopsis'];
function clearForm(){for(const i of[...FIELDS,'coverin'])$(i).value='';blob=null;editing=null;$('prev').hidden=true}
$('coverin').onchange=e=>setCover(e.target.files[0]);
addEventListener('paste',e=>{const f=[...(e.clipboardData?.files||[])].find(f=>f.type.startsWith('image/'));if(f&&!$('addsec').hidden){e.preventDefault();setCover(f)}});
$('me').value=ls.get('bucket-name');
$('me').oninput=()=>{ls.set('bucket-name',me());render()};
$('cancel').onclick=()=>{clearForm();$('fmsg').textContent='';render()};

$('form').onsubmit=e=>{
  e.preventDefault();const m=$('fmsg'),bad=(i,t)=>{m.textContent=t;$(i).focus()},v=i=>$(i).value.trim(),pages=Math.round(+$('pages').value);
  if(!editing&&!me())return bad('me','Add your Discord name at the top first.');
  if(!v('title'))return bad('title','Add the title.');
  if(!(pages>0&&pages<=5000))return bad('pages','Add the length in pages.');
  if(!v('genre'))return bad('genre','Add a genre.');
  if(!v('synopsis'))return bad('synopsis','Add a short synopsis.');
  m.textContent='Saving.';
  act(m,async()=>{const title=v('title');await rpc('save_book',{p_token:token,p_host:host||null,p_id:editing,p_name:me(),p_title:title,p_author:v('author'),p_pages:pages,p_genre:v('genre'),p_synopsis:v('synopsis'),p_cover:blob?await shrink(blob):null});clearForm();last='';$('vmsg').textContent=`${title} is in the bucket.`;return ''});
};
$('list').onclick=e=>{
  const t=e.target.closest('button[data-a]');if(!t||t.disabled)return;const b=st.books.find(x=>x.id===t.dataset.id),m=$('vmsg');if(!b)return;
  if(t.dataset.a==='edit'){clearForm();editing=b.id;$('fmsg').textContent='';for(const i of FIELDS)$(i).value=b[i]??'';const c=covers[b.id+b.cover_v];if(c){$('prev').src=c;$('prev').hidden=false}if(st.phase==='vote')$('fmsg').textContent='If you change the title, it comes off any rankings it\'s in.';render();$('addsec').scrollIntoView();$('title').focus({preventScroll:true})}
  else if(t.dataset.a==='del'){if(armed!==b.id){armed=b.id;return render()}armed='';act(m,async()=>{await rpc('delete_book',{p_token:token,p_host:host||null,p_id:b.id});if(editing===b.id)clearForm();return `Removed ${b.title}.`})}
  else if(t.dataset.a==='rank'){const i=draft.indexOf(b.id);i>=0?draft.splice(i,1):draft.push(b.id);m.textContent='';render()}
};
ballot.onclick=e=>{
  const t=e.target.closest('button'),m=$('vmsg');if(!t||t.disabled)return;const i=+t.dataset.up;
  if(i){[draft[i-1],draft[i]]=[draft[i],draft[i-1]];m.textContent='';return render()}
  if(!me()){m.textContent='Add your Discord name at the top first.';return $('me').focus()}
  act(m,async()=>{await rpc('rank',{p_token:token,p_name:me(),p_picks:draft});return 'Your ranking is in. You can change it until voting closes.'})
};
const hostDo=(action,extra={},msg='Saved.')=>act($('hmsg'),async()=>{const r=await rpc('host',{p_host:host,p_action:action,...extra});if(r?.tie){tie(r.tie);return ''}return msg});
const close=w=>{const s=iso(day(iso(new Date()),1));hostDo('read',{p_winner:w||null,p_start:s})};
function tie(ids){const bs=st.books.filter(b=>ids.includes(b.id));
  $('tie').innerHTML='<p>It\'s a dead tie on points and top picks. Pick the winner or leave it to luck.</p>'+bs.map(b=>`<button class="alt" data-w="${esc(b.id)}">${esc(b.title)}</button>`).join('')+'<button data-r="1">Pick at random</button>';
  $('tie').onclick=e=>{const b=e.target.closest('button');if(b)close(b.dataset.w||ids[Math.floor(Math.random()*ids.length)])}}
$('win').before($('host'));$('toadd').remove();$('toread').textContent='End voting and show results';$('tovote').onclick=()=>hostDo('vote',{},st.phase==='read'?'Voting is open again. Every ranking so far still counts.':'Voting is open.');$('toread').onclick=()=>close();
$('saveplan').onclick=()=>{const n=Math.round(+$('pace').value);n>0&&$('start').value?hostDo('read',{p_pace:n,p_start:$('start').value}):$('hmsg').textContent='Set both the pages a day and a start date.'};
$('fresh').onclick=()=>{if(armed!=='fresh'){armed='fresh';return render()}armed='';last='';hostDo('new_round',{},'Fresh bucket.')};
$('voters').onclick=e=>{const v=e.target.closest('button')?.dataset.v;if(v)hostDo('clear_vote',{p_name:v},`Cleared ${v}'s vote.`)};
$('copylist').onclick=()=>{const t=st.books.map((b,i)=>`${i+1}. ${b.title}${b.author?' by '+b.author:''} (${b.genre}, ${b.pages} pages), picked by ${b.by}`).join('\n')||'No books yet',m=$('hmsg');$('out').value=t;$('outsec').hidden=false;
  const no=()=>m.textContent='Couldn\'t copy by itself. Select the text in the box and copy it.';try{navigator.clipboard.writeText(t).then(()=>m.textContent='Copied.',no)}catch{no()}};
$('hform').onsubmit=async e=>{e.preventDefault();const m=$('hinmsg');host=$('hcode').value.trim();m.textContent='';try{last='';await load();if(st.host){ls.set('bucket-host',host);$('hcode').value='';scrollTo(0,0)}else{host='';m.textContent='That host code isn\'t right.'}}catch(x){host='';m.textContent=x.message}};
$('leave').onclick=()=>{host='';ls.set('bucket-host','');last='';load().catch(()=>{})};

async function open_(){
  const m=$('gmsg');
  if(!base||!cfg.key){m.textContent='Not connected yet. Add the Supabase URL and key to config.js.';return}
  m.textContent='Opening.';
  try{await load();ls.set('bucket-code',code);m.textContent=''}
  catch(e){m.textContent=e.code==='BAD_CODE'?'That code isn\'t right.':e.message;if(e.code==='BAD_CODE'){code='';ls.set('bucket-code','')}}
}
$('gate').onsubmit=e=>{e.preventDefault();code=$('code').value.trim();if(code)open_()};
render();
if(code||!base||!cfg.key){$('code').value=code;open_()}
// Pick up other people's changes while the page is on screen.
const poll=()=>{if(st&&!busy&&!document.hidden)load().catch(e=>{if(e.code==='BAD_CODE'){code='';ls.set('bucket-code','');st=null;last='';render();$('gmsg').textContent='The club code changed. Enter the new one.'}})};
setInterval(poll,15000);document.addEventListener('visibilitychange',poll);
}
