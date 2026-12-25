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
  $('status').textContent=p==='vote'?'Voting is open. Rank your top 3, and you can still add or change your book.':p==='read'?'The votes are in and we\'re reading. Check in every day.':'Everyone adds one book, we vote, then we all read the winner.';
  bucket(books,p);
  $('gate').hidden=!!st;$('melabel').hidden=!st;$('booksec').hidden=!st;$('hostin').hidden=!st||st.host;$('host').hidden=!st?.host;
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
  track();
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

// Daily check-ins, shown while the group is reading: a page and an emoji.
const MOOD=[['😍','Loving it'],['🙂','Into it'],['🤯','Mind blown'],['😱','Stressed'],['😭','Crying'],['😡','Mad'],['😐','It is okay'],['😴','Bored']];
const tr=document.createElement('section');let dirty=false;
tr.id='track';tr.className='band paper';tr.hidden=true;
tr.innerHTML=`<style>
#track .cols{display:grid;gap:32px 44px;margin:22px 0 34px}@media(min-width:760px){#track .cols{grid-template-columns:1fr 1fr}}#track em{font-style:normal}
#tform{display:grid;gap:16px;align-content:start}#tform .two{display:grid;grid-template-columns:1fr 1fr;gap:14px;align-items:end}
#track fieldset{border:0;margin:0;padding:0}#track legend{font-weight:600;padding:0;margin-bottom:6px}
#moods{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}#moods label{position:relative;display:grid;place-items:center;height:68px;border:2px solid var(--line);border-radius:8px;font-size:36px;line-height:1}
#moods input{position:absolute;opacity:0;inset:0;width:100%;height:100%;margin:0;cursor:pointer}
#moods label:has(:checked){background:var(--red);border-color:var(--red)}#moods label:has(:focus-visible){outline:3px solid #2b6ef2;outline-offset:2px}
#tbars{margin-top:12px;gap:14px}#tbars li{grid-template-columns:36px minmax(0,1fr) auto;gap:4px 10px}#tbars i{background:var(--red)}#tbars .t{grid-column:2/4;background:var(--soft);border-radius:4px}#tbars em{font-size:32px;line-height:1;grid-row:1/3}
#tfeed h4{margin:20px 0 10px;font-size:16px}#tfeed .g{display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(130px,1fr))}
#tfeed article{display:grid;justify-items:center;align-content:start;gap:2px;padding:14px 8px;background:var(--soft);border-radius:8px;text-align:center;overflow-wrap:anywhere}#tfeed em{font-size:44px;line-height:1.15}
#tfeed button{min-height:36px;padding:3px 12px;font-size:14px;margin-top:6px}</style><div class="in">
<h2>Daily check-in</h2><p id="goal" class="mute" style="margin-top:6px"></p>
<div class="cols"><form id="tform" novalidate>
<div class="two"><label for="tpage">Page you stopped on<input id="tpage" type="number" inputmode="numeric" min="0"></label><label for="ttotal">Pages in your copy<input id="ttotal" type="number" inputmode="numeric" min="1"></label></div>
<p class="mute" style="font-size:14px">On Kindle or audiobook? Put your percent, out of 100.</p>
<fieldset><legend>How are you feeling about it?</legend><div id="moods">${MOOD.map(([e,t],i)=>`<label for="mood${i+1}" title="${t}"><input type="radio" name="mood" id="mood${i+1}" value="${i+1}" aria-label="${t}"><span aria-hidden="true">${e}</span></label>`).join('')}</div></fieldset>
<div class="row"><button id="tsave">Check in</button></div><p class="msg" id="tmsg" role="status"></p></form>
<div><h3>Where everyone's at</h3><ul class="bars" id="tbars"></ul></div></div>
<h3>How everyone's feeling</h3><div id="tfeed"></div></div>`;
$('win').before(tr);
const T=i=>tr.querySelector('#'+i),far=c=>c.page/c.total,same=c=>me()&&norm(c.by)===norm(me()),face=c=>`<em role="img" aria-label="${esc(MOOD[c.mood-1]?.[1])}">${MOOD[c.mood-1]?.[0]||''}</em>`;
const at=c=>far(c)>=1?'Finished':'page '+esc(c.page)+' of '+esc(c.total);
const whenDay=d=>d===iso(new Date())?'Today':d===iso(day(iso(new Date()),-1))?'Yesterday':fmt(day(d));
function track(){
  const win=st?.phase==='read'&&st.books.find(b=>b.id===st.winner);tr.hidden=!win;if(!win)return;
  const cs=st.checkins||[],now=iso(new Date()),pg=+win.pages,pace=+st.pace||25,s0=st.start||now,n=Math.round((day(now)-day(s0))/864e5)+1,own=cs.filter(same),today=own.find(c=>c.day===now);
  T('goal').textContent=`${win.title}. `+(n<1?`Reading starts ${fmt(day(s0))}, but you can check in early.`:`Today's goal is page ${Math.min(pg,n*pace)} of ${pg}.`);
  if(!dirty){T('tpage').value=today?today.page:'';T('ttotal').value=(today||own[0])?.total||pg;for(const r of tr.querySelectorAll('[name=mood]'))r.checked=+r.value===today?.mood}
  T('tsave').textContent=today?'Update today\'s check-in':'Check in';
  const latest=[];for(const c of cs)if(!latest.some(x=>norm(x.by)===norm(c.by)))latest.push(c);
  latest.sort((a,b)=>far(b)-far(a));const runs=latest.map(c=>streak(cs,c.by)),best=Math.max(2,...runs);
  T('tbars').innerHTML=latest.map((c,i)=>`<li>${face(c)}<b>${esc(c.by)}${runs[i]>1?` <small>${runs[i]} days in a row${runs[i]===best?' 🔥':''}</small>`:''}</b><span>${at(c)}</span><div class="t"><i style="width:${Math.min(100,far(c)*100)}%"></i></div></li>`).join('')||'<li style="display:block">Nobody has checked in yet. Go first.</li>';
  T('tfeed').innerHTML=[...new Set(cs.map(c=>c.day))].map(d=>`<h4>${whenDay(d)}</h4><div class="g">${cs.filter(c=>c.day===d).map(c=>`<article>${face(c)}<b>${esc(c.by)}</b><span class="mute">${at(c)}</span>${c.mine||st.host?`<button class="alt" data-cut="${esc(c.id)}">${armed===c.id?'Really remove?':'Remove'}</button>`:''}</article>`).join('')}</div>`).join('')||'<p class="mute" style="margin-top:8px">Everyone\'s emojis show up here, day by day.</p>';
  extras(cs,own,pg);
}
T('tform').oninput=()=>dirty=true;
T('tform').onsubmit=e=>{
  e.preventDefault();const m=T('tmsg'),p=T('tpage').value.trim(),page=Math.round(+p),total=Math.round(+T('ttotal').value),mood=+tr.querySelector('[name=mood]:checked')?.value;
  if(!me()){m.textContent='Add your Discord name at the top first.';return $('me').focus()}
  if(!(total>0&&total<=20000)){m.textContent='Add how many pages your copy has.';return T('ttotal').focus()}
  if(p===''||!(page>=0&&page<=total)){m.textContent=`Add the page you stopped on, up to ${total}.`;return T('tpage').focus()}
  if(!mood){m.textContent='Pick an emoji for how you feel about it.';return}
  m.textContent='Saving.';
  act(m,async()=>{await rpc('checkin',{p_token:token,p_name:me(),p_day:iso(new Date()),p_page:page,p_total:total,p_mood:mood});dirty=false;return page===total?'You finished it. Nice.':'Checked in for today. You can update it until midnight.'})
};
T('tfeed').onclick=e=>{
  const id=e.target.closest('button')?.dataset.cut;if(!id)return;if(armed!==id){armed=id;return track()}
  armed='';act(T('tmsg'),async()=>{await rpc('uncheck',{p_token:token,p_host:host||null,p_id:id});dirty=false;return 'Removed that check-in.'})
};

// The emoji map, final ratings and the nightly Discord post.
function streak(cs,by){const s=new Set(cs.filter(c=>norm(c.by)===norm(by)).map(c=>c.day));let d=iso(new Date()),n=0;if(!s.has(d))d=iso(day(d,-1));while(s.has(d)){n++;d=iso(day(d,-1))}return n}
const mapBox=document.createElement('div'),rate=document.createElement('div'),hook=document.createElement('div');
mapBox.id='map';rate.id='rate';hook.id='hookbox';
mapBox.innerHTML=`<style>
#map{margin-bottom:34px}#mapcols{display:grid;grid-template-columns:repeat(10,minmax(0,1fr));gap:3px;margin-top:12px}
#mapcols div{display:flex;flex-direction:column;align-items:center;min-height:130px;border-radius:6px;background:var(--soft);padding:6px 0 4px;font-size:13px}#mapcols div.off{background:none;border:2px dashed var(--soft)}
#mapcols em{font-size:clamp(20px,4vw,28px);line-height:1.2;position:relative}#mapcols sub{font:600 13px/1 Figtree,sans-serif;margin-left:-3px}#mapcols span{flex:1}
#rate{margin:28px 0}#stars{display:flex;gap:4px;margin:8px 0}#stars button{background:none;border:0;padding:0;width:48px;height:48px;font-size:40px;line-height:1;color:var(--ink);opacity:.25}#stars button.on{color:var(--red);opacity:1}
#avg{font:400 clamp(28px,5vw,44px)/1.1 "Bagel Fat One",sans-serif}#rlist{list-style:none;padding:0;margin:10px 0 0;display:grid;gap:6px}#rlist i{font-style:normal;color:var(--red);letter-spacing:2px}
#hookbox{display:grid;gap:12px}#track small{font-weight:400;color:var(--mute);font-size:14px}</style>
<h3>Emoji map</h3><p id="mapinfo" class="mute" style="margin-top:4px"></p><div id="mapcols"></div>`;
rate.innerHTML='<h3>Final ratings</h3><p id="rinfo" class="mute" style="margin-top:4px"></p><p id="avg"></p><div id="stars" role="group" aria-label="Your rating">'+[1,2,3,4,5].map(n=>`<button type="button" data-star="${n}" aria-label="${plural(n,'star')}">★</button>`).join('')+'</div><p class="msg" id="rmsg" role="status"></p><ul id="rlist"></ul>';
hook.innerHTML='<h3>Nightly Discord post</h3><p id="hookinfo"></p><form id="hookform" class="row" style="align-items:end"><label for="hookurl" style="flex:1 1 240px">Discord webhook link<input id="hookurl" type="password" autocomplete="off" placeholder="https://discord.com/api/webhooks/..."></label><button>Turn on</button></form><div class="row" id="hookbtns"><button data-x="discord_test">Send a test post now</button><button class="alt" data-x="discord_off">Turn off</button></div><p id="raters"></p><div class="row"><button class="alt" id="reveal" data-x="reveal">Reveal the ratings now</button></div>';
T('tfeed').previousElementSibling.before(mapBox);T('tfeed').after(rate);$('voters').before(hook);
function extras(cs,own,pg){
  const reach=Math.max(-1,...own.map(far)),done=reach>=1,seen=cs.filter(c=>far(c)<=reach),more=cs.length-seen.length,spot=c=>Math.min(9,Math.floor(far(c)*10));
  T('mapinfo').textContent=(reach<0?'Check in to start unlocking this. It shows how everyone felt at each part of the book.':'How everyone felt at each part of the book, up to where you\'ve read.')+(more&&reach>=0?` ${plural(more,'emoji')} further in will unlock as you go.`:'');
  T('mapcols').innerHTML=[...Array(10).keys()].map(i=>{
    const n={};for(const c of seen)if(spot(c)===i)n[c.mood]=(n[c.mood]||0)+1;
    return `<div class="${reach<0||reach*10<i?'off':''}">${Object.entries(n).sort((a,b)=>b[1]-a[1]).map(([m,k])=>`<em role="img" aria-label="${esc(MOOD[m-1]?.[1])}, ${k}">${MOOD[m-1]?.[0]||''}${k>1?`<sub>${k}</sub>`:''}</em>`).join('')}<span></span>${Math.round(pg*i/10)||1}</div>`}).join('');
  const all=st.ratings||[],open=st.ratings_open,rated=all.some(same),can=done&&!(open&&rated);
  if(done&&!open?T('goal').nextElementSibling!==rate:T('tfeed').nextElementSibling!==rate)done&&!open?T('goal').after(rate):T('tfeed').after(rate);
  T('rinfo').textContent=open?(can?'You finished, so add your score.':'Everyone\'s scores are out.'):!done?'Finish the book to give it a score out of 5. Scores stay hidden until everyone\'s done.':st.my_rating?'Your score is in. You can change it until everyone\'s done and the scores come out.':'You finished! Tap a score. It stays hidden until everyone\'s done.';
  T('stars').hidden=!can;for(const b of T('stars').children)b.className=+b.dataset.star<=(st.my_rating||0)?'on':'';
  T('avg').hidden=!open||!all.length;T('avg').textContent=all.length?`${(all.reduce((a,r)=>a+r.stars,0)/all.length).toFixed(1)} out of 5`:'';
  T('rlist').innerHTML=open?all.map(r=>`<li><i role="img" aria-label="${plural(+r.stars,'star')}">${'★'.repeat(+r.stars)}</i> <b>${esc(r.by)}</b></li>`).join(''):'';
  hook.hidden=!st.host;$('hookform').hidden=!!st.discord;$('hookbtns').hidden=!st.discord;
  $('hookinfo').textContent=st.discord?'It\'s on. Every night at 9 PM Eastern it posts who checked in, who hasn\'t, and who\'s behind.':'Posts every night at 9 PM Eastern with who checked in, who hasn\'t, and who\'s behind. In Discord, open the channel\'s settings, then Integrations, Webhooks, New Webhook, Copy Webhook URL, and paste it here.';
  const rs=st.raters||[];$('raters').hidden=$('reveal').hidden=open||!rs.length;$('raters').textContent='Rated the book so far: '+rs.join(', ')+'.';$('reveal').textContent=armed==='reveal'?'Really show everyone\'s scores?':'Reveal the ratings now';
}
T('stars').onclick=e=>{const n=+e.target.closest('button')?.dataset.star;if(n)act(T('rmsg'),async()=>{await rpc('rate',{p_token:token,p_name:me(),p_stars:n});return `You gave it ${plural(n,'star')}.`})};
const extra=(action,url,msg)=>act($('hmsg'),async()=>{await rpc('extra',{p_host:host,p_action:action,p_url:url||null});return msg});
$('hookform').onsubmit=e=>{e.preventDefault();const u=$('hookurl').value.trim();$('hookurl').value='';extra('discord_on',u,'Discord posts are on. Send a test to make sure it works.')};
hook.onclick=e=>{const x=e.target.closest('[data-x]')?.dataset.x;if(!x)return;
  if(x==='reveal'&&armed!=='reveal'){armed='reveal';return track()}armed='';
  extra(x,null,{discord_test:'Sent. Check your Discord channel.',discord_off:'Discord posts are off.',reveal:'Everyone can see the ratings now.'}[x])};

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
let beat=0;
const poll=e=>{if(st&&!busy&&!document.hidden&&(e||st.phase!=='read'||++beat%4===0))load().catch(e=>{if(e.code==='BAD_CODE'){code='';ls.set('bucket-code','');st=null;last='';render();$('gmsg').textContent='The club code changed. Enter the new one.'}})};
setInterval(()=>poll(),15000);document.addEventListener('visibilitychange',poll);
}
