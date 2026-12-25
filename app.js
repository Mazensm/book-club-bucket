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
  render();getCovers();loadShelf();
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
    return `<article class="bk">${cover(b)}<div><h3>${esc(b.title)}</h3><p class="mute">${b.author?esc(b.author)+'<br>':''}${esc(b.genre)}, ${esc(b.pages)} pages<br>Picked by ${esc(b.by)}${b.carried?'<br><b>Runner up last time</b>':''}</p><p class="syn">${esc(b.synopsis)}</p><div class="row">${acts}</div></div></article>`}).join('');
  $('win').hidden=!(p==='read'&&win);
  if(p==='read'&&win){
    const pace=Math.max(1,+st.pace||25),pg=+win.pages||1,days=Math.ceil(pg/pace),s0=st.start||iso(new Date()),rows=[];
    for(let d=7;d<days;d+=7)rows.push([d,d*pace]);rows.push([days,pg]);
    const t=books.filter(b=>b.points).sort((a,b)=>b.points-a.points||b.firsts-a.firsts),top=t[0]?.points||1;
    $('wcover').innerHTML=cover(win);
    $('winfo').innerHTML=`<h2>${esc(win.title)}</h2><p class="mute">${win.author?esc(win.author)+', ':''}picked by ${esc(win.by)}</p><p id="big">Finish by ${fmt(day(s0,days-1))}</p><p>${pg} pages at ${pace} a day takes ${plural(days,'day')}, starting ${fmt(day(s0))}. Seminar once everyone is done.</p><h3>Checkpoints</h3><ul class="bars">${rows.map(([d,n])=>`<li><span>${fmt(day(s0,d-1))}</span><i style="width:${n/pg*100}%"></i><span>page ${n}</span></li>`).join('')}</ul>${t.length?`<h3>How the vote went</h3><ul class="bars">${t.map(b=>`<li><span>${esc(b.title)}</span><i style="width:${b.points/top*100}%"></i><span>${plural(b.points,'point')}</span></li>`).join('')}</ul>`:''}`;
  }
  $('tovote').hidden=p==='vote';$('tovote').textContent=p==='read'?'Reopen voting':'Start the vote';$('toread').hidden=p!=='vote';$('plan').hidden=p!=='read';if(p!=='vote')$('tie').textContent='';
  $('fresh').textContent=armed==='fresh'?'Really delete every book and vote?':'Empty the bucket';
  $('voters').innerHTML=st?.host&&p==='vote'&&vs.length?'<span>Clear someone\'s vote:</span>'+vs.map(v=>`<button class="alt" data-v="${esc(v)}">${esc(v)}</button>`).join(''):'';
  track();showShelf();finBox();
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
<label for="tchap" id="tchapl">Chapter you stopped on<select id="tchap"></select></label>
<div class="two"><label for="tpage">Page you stopped on<input id="tpage" type="number" inputmode="numeric" min="0"></label><label for="ttotal">Pages in your copy<input id="ttotal" type="number" inputmode="numeric" min="1"></label></div>
<p class="mute" style="font-size:14px">On Kindle or audiobook? Put your percent, out of 100.</p>
<fieldset><legend>How are you feeling about it?</legend><div id="moods">${MOOD.map(([e,t],i)=>`<label for="mood${i+1}" title="${t}"><input type="radio" name="mood" id="mood${i+1}" value="${i+1}" aria-label="${t}"><span aria-hidden="true">${e}</span></label>`).join('')}</div></fieldset>
<div class="row"><button id="tsave">Check in</button></div><p class="msg" id="tmsg" role="status"></p></form>
<div><h3>Where everyone's at</h3><ul class="bars" id="tbars"></ul></div></div>
<h3>How everyone's feeling</h3><div id="tfeed"></div></div>`;
$('win').before(tr);
const T=i=>tr.querySelector('#'+i),far=c=>c.page/c.total,same=c=>me()&&norm(c.by)===norm(me()),face=c=>`<em role="img" aria-label="${esc(MOOD[c.mood-1]?.[1])}">${MOOD[c.mood-1]?.[0]||''}</em>`;
// Chapters: one per line, "# Name" starts a part, or just a number for a book with numbered chapters.
const chaps=t=>{t=String(t||'').trim();if(/^\d{1,3}$/.test(t))return[...Array(+t).keys()].map(i=>({t:'Chapter '+(i+1),part:''}));let part='';const o=[];for(const l of t.split('\n').map(x=>x.trim()).filter(Boolean))if(l[0]==='#')part=l.replace(/^#+\s*/,'');else o.push({t:l,part});return o};
const mapHtml=(list,cs)=>{let part=null,h='';list.forEach((x,i)=>{const n={};for(const c of cs)if(c.chapter===i+1)n[c.mood]=(n[c.mood]||0)+1;const e=Object.entries(n).sort((a,b)=>b[1]-a[1]);if(!e.length)return;
  if(x.part!==part){if(part!==null)h+='</div>';h+=(x.part?`<h4>${esc(x.part)}</h4>`:'')+'<div class="chs">';part=x.part}
  h+=`<div class="ch"><p>${e.map(([m,k])=>`<em role="img" aria-label="${esc(MOOD[m-1]?.[1])}, ${k}">${MOOD[m-1]?.[0]||''}</em>${k>1?`<sub>${k}</sub>`:''}`).join('')}</p><span>${esc(x.t)}</span></div>`});return h?h+'</div>':''};
document.head.insertAdjacentHTML('beforeend','<style>.chs{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}.ch{background:var(--soft);border-radius:8px;padding:10px 12px;overflow-wrap:anywhere}.ch p{display:flex;flex-wrap:wrap;gap:2px 6px;align-items:center}.ch em{font-style:normal;font-size:30px;line-height:1.2}.ch sub{font:600 14px/1 Figtree,sans-serif;margin-left:-4px}.ch span{font-size:14px;font-weight:600;line-height:1.3;display:block;margin-top:4px}#chapmap h4,#shelfin .chm h4{margin:16px 0 8px;font-size:16px}#track select{width:100%;font:inherit;font-weight:400;min-height:44px;padding:9px 12px;margin-top:4px;border:2px solid var(--line);border-radius:8px;background:var(--paper);color:var(--ink)}</style>');
const at=c=>far(c)>=1?'Finished':'page '+esc(c.page)+' of '+esc(c.total);
const whenDay=d=>d===iso(new Date())?'Today':d===iso(day(iso(new Date()),-1))?'Yesterday':fmt(day(d));
function track(){
  const win=st?.phase==='read'&&st.books.find(b=>b.id===st.winner);tr.hidden=!win;if(!win)return;
  const cs=st.checkins||[],now=iso(new Date()),pg=+win.pages,pace=+st.pace||25,s0=st.start||now,n=Math.round((day(now)-day(s0))/864e5)+1,own=cs.filter(same),today=own.find(c=>c.day===now);
  T('goal').textContent=`${win.title}. `+(n<1?`Reading starts ${fmt(day(s0))}, but you can check in early.`:`Today's goal is page ${Math.min(pg,n*pace)} of ${pg}.`);
  const cl=chaps(win.chapters),sel=T('tchap');T('tchapl').hidden=!cl.length;
  if(sel.dataset.k!==(win.chapters||'')){const old=sel.value;sel.dataset.k=win.chapters||'';let h='<option value="">Choose a chapter</option>',pt='';cl.forEach((x,i)=>{if(x.part!==pt){h+=(pt?'</optgroup>':'')+(x.part?`<optgroup label="${esc(x.part)}">`:'');pt=x.part}h+=`<option value="${i+1}">${esc(x.t)}</option>`});sel.innerHTML=h+(pt?'</optgroup>':'');sel.value=old}
  if(!dirty){sel.value=today?.chapter||'';T('tpage').value=today?today.page:'';T('ttotal').value=(today||own[0])?.total||pg;for(const r of tr.querySelectorAll('[name=mood]'))r.checked=+r.value===today?.mood}
  T('tsave').textContent=today?'Update today\'s check-in':'Check in';
  const latest=[];for(const c of cs)if(!latest.some(x=>norm(x.by)===norm(c.by)))latest.push(c);
  latest.sort((a,b)=>far(b)-far(a));const runs=latest.map(c=>streak(cs,c.by)),best=Math.max(2,...runs);
  T('tbars').innerHTML=latest.map((c,i)=>`<li>${face(c)}<b>${esc(c.by)}${runs[i]>1?` <small>${runs[i]} days in a row${runs[i]===best?' 🔥':''}</small>`:''}</b><span>${at(c)}</span><div class="t"><i style="width:${Math.min(100,far(c)*100)}%"></i></div></li>`).join('')||'<li style="display:block">Nobody has checked in yet. Go first.</li>';
  T('tfeed').innerHTML=[...new Set(cs.map(c=>c.day))].map(d=>`<h4>${whenDay(d)}</h4><div class="g">${cs.filter(c=>c.day===d).map(c=>`<article>${face(c)}<b>${esc(c.by)}</b><span class="mute">${at(c)}</span>${c.mine||st.host?`<button class="alt" data-cut="${esc(c.id)}">${armed===c.id?'Really remove?':'Remove'}</button>`:''}</article>`).join('')}</div>`).join('')||'<p class="mute" style="margin-top:8px">Everyone\'s emojis show up here, day by day.</p>';
  extras(cs,own,cl);
}
T('tform').oninput=()=>dirty=true;
T('tform').onsubmit=e=>{
  e.preventDefault();const m=T('tmsg'),p=T('tpage').value.trim(),page=Math.round(+p),total=Math.round(+T('ttotal').value),mood=+tr.querySelector('[name=mood]:checked')?.value;
  if(!me()){m.textContent='Add your Discord name at the top first.';return $('me').focus()}
  if(!(total>0&&total<=20000)){m.textContent='Add how many pages your copy has.';return T('ttotal').focus()}
  if(p===''||!(page>=0&&page<=total)){m.textContent=`Add the page you stopped on, up to ${total}.`;return T('tpage').focus()}
  const nc=chaps(T('tchap').dataset.k).length,chap=page===total?nc:+T('tchap').value;
  if(nc&&!chap){m.textContent='Choose the chapter you stopped on.';return T('tchap').focus()}
  if(!mood){m.textContent='Pick an emoji for how you feel about it.';return}
  m.textContent='Saving.';
  act(m,async()=>{await rpc('checkin',{p_token:token,p_name:me(),p_day:iso(new Date()),p_page:page,p_total:total,p_mood:mood,p_chapter:chap||null});dirty=false;return page===total?'You finished it. Nice.':'Checked in for today. You can update it until midnight.'})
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
<h3>Emoji map</h3><p id="mapinfo" class="mute" style="margin-top:4px"></p><div id="mapcols"></div><div id="chapmap"></div>`;
rate.innerHTML='<h3>Final ratings</h3><p id="rinfo" class="mute" style="margin-top:4px"></p><p id="avg"></p><div id="stars" role="group" aria-label="Your rating">'+[1,2,3,4,5].map(n=>`<button type="button" data-star="${n}" aria-label="${plural(n,'star')}">★</button>`).join('')+'</div><div id="revbox" style="display:grid;gap:12px;max-width:560px;justify-items:start"><label for="review" style="width:100%">One line review <small>(optional, stays hidden until the scores come out)</small><input id="review" maxlength="200" autocomplete="off"></label><button type="button" id="ratesave"></button></div><p class="msg" id="rmsg" role="status"></p><ul id="rlist"></ul>';
hook.innerHTML='<h3>Nightly Discord post</h3><p id="hookinfo"></p><form id="hookform" class="row" style="align-items:end"><label for="hookurl" style="flex:1 1 240px">Discord webhook link<input id="hookurl" type="password" autocomplete="off" placeholder="https://discord.com/api/webhooks/..."></label><button>Turn on</button></form><div class="row" id="hookbtns"><button data-x="discord_test">Send a test post now</button><button class="alt" data-x="discord_off">Turn off</button></div><p id="raters"></p><div class="row"><button class="alt" id="reveal" data-x="reveal">Reveal the ratings now</button></div>';
T('tfeed').previousElementSibling.before(mapBox);T('tfeed').after(rate);$('voters').before(hook);
function extras(cs,own,cl){
  const reach=Math.max(-1,...own.map(far)),done=reach>=1,seen=cs.filter(c=>far(c)<=reach),more=cs.length-seen.length,spot=c=>Math.min(9,Math.floor(far(c)*10));
  const byCh=cl.length>0;T('mapcols').hidden=byCh;T('chapmap').hidden=!byCh;
  if(byCh){const got=done?cl.length:Math.max(0,...own.map(c=>c.chapter||0)),on=cs.filter(c=>c.chapter),open=on.filter(c=>c.chapter<=got),left=on.length-open.length;
    T('mapinfo').textContent=(got?'How everyone felt at each chapter, up to where you\'ve read.':own.length?'Add your chapter to today\'s check-in to start unlocking this. It shows how everyone felt at each chapter.':'Check in to start unlocking this. It shows how everyone felt at each chapter.')+(left&&got?` ${plural(left,'emoji')} from later chapters will unlock as you go.`:'');T('chapmap').innerHTML=mapHtml(cl,open)}
  else T('mapinfo').textContent=(reach<0?'Check in to start unlocking this. It shows how everyone felt at each part of the book.':'How everyone felt at each part of the book, up to where you\'ve read.')+(more&&reach>=0?` ${plural(more,'emoji')} further in will unlock as you go.`:'');
  T('mapcols').innerHTML=[...Array(10).keys()].map(i=>{
    const n={};for(const c of seen)if(spot(c)===i)n[c.mood]=(n[c.mood]||0)+1;
    return `<div class="${reach<0||reach*10<i?'off':''}">${Object.entries(n).sort((a,b)=>b[1]-a[1]).map(([m,k])=>`<em role="img" aria-label="${esc(MOOD[m-1]?.[1])}, ${k}">${MOOD[m-1]?.[0]||''}${k>1?`<sub>${k}</sub>`:''}</em>`).join('')}<span></span>${i*10}%</div>`}).join('');
  const all=st.ratings||[],open=st.ratings_open,rated=all.some(same),can=done&&!(open&&rated);
  if(done&&!open?T('goal').nextElementSibling!==rate:T('tfeed').nextElementSibling!==rate)done&&!open?T('goal').after(rate):T('tfeed').after(rate);
  T('rinfo').textContent=open?(can?'You finished, so add your score.':'Everyone\'s scores are out.'):!done?'Finish the book to give it a score out of 5. Scores stay hidden until everyone\'s done.':st.my_rating?'Your score is in. You can change it until everyone\'s done and the scores come out.':'You finished! Give it a score. It stays hidden until everyone\'s done.';
  if(!rdirty){starPick=st.my_rating||0;T('review').value=st.my_review||''}
  T('stars').hidden=T('revbox').hidden=!can;T('ratesave').textContent=st.my_rating?'Update my rating':'Submit my rating';for(const b of T('stars').children)b.className=+b.dataset.star<=starPick?'on':'';
  T('avg').hidden=!open||!all.length;T('avg').textContent=all.length?`${(all.reduce((a,r)=>a+r.stars,0)/all.length).toFixed(1)} out of 5`:'';
  T('rlist').innerHTML=open?all.map(r=>`<li><i role="img" aria-label="${plural(+r.stars,'star')}">${'★'.repeat(+r.stars)}</i> <b>${esc(r.by)}</b>${r.review?`<br>${esc(r.review)}`:''}</li>`).join(''):'';
  hook.hidden=!st.host;if(!cdirty)$('chaplist').value=T('tchap').dataset.k;$('hookform').hidden=!!st.discord;$('hookbtns').hidden=!st.discord;
  $('hookinfo').textContent=st.discord?'It\'s on. Every night at 9 PM Eastern it posts who checked in, who\'s about to lose a streak, and who\'s behind, with a recap on Sundays. It also posts when voting opens, a book wins, someone finishes, and the ratings come out.':'Posts every night at 9 PM Eastern with who checked in, who\'s about to lose a streak, and who\'s behind, plus a post for big moments like a new winner. In Discord, open the channel\'s settings, then Integrations, Webhooks, New Webhook, Copy Webhook URL, and paste it here.';
  const rs=st.raters||[];$('raters').hidden=$('reveal').hidden=open||!rs.length;$('raters').textContent='Rated the book so far: '+rs.join(', ')+'.';$('reveal').textContent=armed==='reveal'?'Really show everyone\'s scores?':'Reveal the ratings now';
}
T('stars').onclick=e=>{const n=+e.target.closest('button')?.dataset.star;if(n){starPick=n;rdirty=true;track()}};
T('review').oninput=()=>rdirty=true;
T('ratesave').onclick=()=>{if(!starPick)return T('rmsg').textContent='Tap how many stars first.';const n=starPick;act(T('rmsg'),async()=>{await rpc('rate',{p_token:token,p_name:me(),p_stars:n,p_review:T('review').value});rdirty=false;return `You gave it ${plural(n,'star')}.`})};
const extra=(action,url,msg)=>act($('hmsg'),async()=>{await rpc('extra',{p_host:host,p_action:action,p_url:url||null});return msg});
$('hookform').onsubmit=e=>{e.preventDefault();const u=$('hookurl').value.trim();$('hookurl').value='';extra('discord_on',u,'Discord posts are on. Send a test to make sure it works.')};
hook.onclick=e=>{const x=e.target.closest('[data-x]')?.dataset.x;if(!x)return;
  if(x==='reveal'&&armed!=='reveal'){armed='reveal';return track()}armed='';
  extra(x,null,{discord_test:'Sent. Check your Discord channel.',discord_off:'Discord posts are off.',reveal:'Everyone can see the ratings now.'}[x])};

// The shelf: finished books and everyone's stats. Lives at #shelf, and each book at #shelf-<id>.
let shelf=[],shelfKey='',starPick=0,rdirty=false,cdirty=false;
const sh=document.createElement('section'),nav=document.createElement('nav');sh.id='shelfsec';sh.className='band paper';nav.id='nav';nav.hidden=true;
nav.innerHTML='<a href="#now">This book</a><a href="#shelf">The shelf</a>';
sh.innerHTML=`<style>
#nav{display:flex;gap:6px}#nav a{flex:1;text-align:center;font-weight:700;padding:10px;border:2px solid var(--line);border-radius:8px;color:var(--ink);text-decoration:none}#nav a[aria-current]{background:var(--btn);border-color:var(--btn);color:var(--btnink)}
#shelfsec{display:none}body.shelf #shelfsec{display:block}body.shelf :is(#addsec,#booksec,#win,#track,#host,#hostin,#outsec){display:none!important}
#shelfsec a{color:inherit}#books{display:grid;gap:26px 18px;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));margin:20px 0 44px}#books a{text-decoration:none;display:grid;gap:4px;align-content:start}#books .cover{border-bottom:0;margin-bottom:6px}
.st{color:var(--red);letter-spacing:1px}#shelfsec h3{margin:34px 0 10px}#shelfsec em{font-style:normal}
.people{display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(200px,1fr))}.people article{background:var(--soft);border-radius:8px;padding:14px;display:grid;grid-template-columns:auto 1fr;gap:2px 12px;align-items:center;overflow-wrap:anywhere}.people em{font-size:38px;line-height:1.1;grid-row:1/3}.people p{font-size:15px}
.top{display:grid;grid-template-columns:minmax(0,150px) 1fr;gap:20px;margin-top:16px}.top>div:last-child{display:grid;gap:8px;align-content:start}.top h2{overflow-wrap:anywhere}
.mc{display:grid;grid-template-columns:repeat(10,minmax(0,1fr));gap:3px}.mc div{display:flex;flex-direction:column;align-items:center;min-height:110px;border-radius:6px;background:var(--soft);padding:6px 0 4px;font-size:13px}.mc em{font-size:clamp(20px,4vw,28px);line-height:1.2}.mc sub{font:600 13px/1 Figtree,sans-serif;margin-left:-3px}.mc span{flex:1}
.days{display:grid;gap:8px}.days div{display:flex;flex-wrap:wrap;gap:4px 14px;align-items:center;border-top:2px solid var(--soft);padding-top:8px}.days b{min-width:7em}.days em{font-size:24px;line-height:1.2}
#shelfsec .bars i{background:var(--red)}#shelfsec ul.plain{list-style:none;padding:0;margin:0;display:grid;gap:10px}</style><div class="in" id="shelfin"></div>`;
$('steps').after(nav);$('win').before(sh);
const S=i=>sh.querySelector('#'+i),avg=r=>r.length?r.reduce((a,x)=>a+x.stars,0)/r.length:0,stars=n=>`<span class="st" role="img" aria-label="${plural(+n,'star')}">${'★'.repeat(+n)}</span>`;
const mood=(m,x='')=>`<em role="img" aria-label="${esc(MOOD[m-1]?.[1])}${x}">${MOOD[m-1]?.[0]||''}</em>`,long=d=>d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
function longest(cs){let best=0,n=0,prev='';for(const d of[...new Set(cs.map(c=>c.day))].sort()){n=prev&&iso(day(prev,1))===d?n+1:1;prev=d;best=Math.max(best,n)}return best}
function byName(list){const m=new Map();for(const x of list){const k=norm(x.by);if(!m.has(k))m.set(k,{by:x.by,list:[]});m.get(k).list.push(x)}return[...m.values()]}
const sCover=b=>covers['s'+b.id]?`<div class="cover pic"><img src="${covers['s'+b.id]}" alt="Cover of ${esc(b.title)}"></div>`:`<div class="cover" style="background:${col(b.title)}"><b>${esc(b.title)}</b><span>${esc(b.author)}</span></div>`;
async function loadShelf(){
  if(!st||st.shelf_v===shelfKey)return;const v=st.shelf_v;
  try{shelf=await rpc('shelf',{});shelfKey=v;showShelf();for(const b of shelf)if(b.has_cover&&!covers['s'+b.id]){const c=await rpc('shelf_cover',{p_id:b.id});if(/^data:image\/jpeg;base64,[\w+/=]+$/.test(c||''))covers['s'+b.id]=c;showShelf()}}catch{}
}
function showShelf(){
  const h=location.hash,on=h.startsWith('#shelf')&&!!st,b=shelf.find(x=>h==='#shelf-'+x.id);
  document.body.classList.toggle('shelf',on);nav.hidden=!st;[...nav.children].forEach((a,i)=>i===+on?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  nav.children[0].textContent=st?.phase==='read'?'This book':'The bucket';if(!on)return;
  if(b){
    const cs=b.checkins,rs=b.ratings,ppl=byName(cs),fin=ppl.filter(p=>p.list.some(c=>far(c)>=1)),top=Math.max(1,...b.votes.map(v=>v.points)),runs=ppl.map(p=>[p.by,longest(p.list)]).filter(r=>r[1]>1).sort((x,y)=>y[1]-x[1]).slice(0,3);
    S('shelfin').innerHTML=`<p><a href="#shelf">Back to the shelf</a></p><div class="top">${sCover(b)}<div><h2>${esc(b.title)}</h2><p class="mute">${b.author?esc(b.author)+'<br>':''}${esc(b.genre)}, ${esc(b.pages)} pages<br>Picked by ${esc(b.by)}<br>${b.start?long(day(b.start))+' to ':'Finished '}${long(day(b.finished))}</p>${rs.length?`<p style="font:400 30px/1.1 'Bagel Fat One',sans-serif">${avg(rs).toFixed(1)} out of 5</p>`:''}<p>${fin.length?`<b>Finished it:</b> ${fin.map(p=>esc(p.by)).join(', ')}`:'Nobody checked in on the last page.'}</p></div></div>
${rs.length?`<h3>Ratings and reviews</h3><ul class="plain">${rs.map(r=>`<li>${stars(r.stars)} <b>${esc(r.by)}</b>${r.review?`<br>${esc(r.review)}`:''}</li>`).join('')}</ul>`:''}
${runs.length?`<h3>Best streaks</h3><ul class="plain">${runs.map((r,i)=>`<li><b>${esc(r[0])}</b> ${r[1]} days in a row${i?'':' 🔥'}</li>`).join('')}</ul>`:''}
${cs.length?`<h3>Emoji map</h3>${chaps(b.chapters).length?`<div class="chm">${mapHtml(chaps(b.chapters),cs)}</div>`:`<div class="mc">${[...Array(10).keys()].map(i=>{const n={};for(const c of cs)if(Math.min(9,Math.floor(far(c)*10))===i)n[c.mood]=(n[c.mood]||0)+1;return `<div>${Object.entries(n).sort((x,y)=>y[1]-x[1]).map(([m,k])=>mood(m,', '+k)+(k>1?`<sub>${k}</sub>`:'')).join('')}<span></span>${i*10}%</div>`}).join('')}</div>`}
<h3>Day by day</h3><div class="days">${[...new Set(cs.map(c=>c.day))].sort().map(d=>`<div><b>${fmt(day(d))}</b>${cs.filter(c=>c.day===d).map(c=>`<span>${mood(c.mood)} ${esc(c.by)}, ${far(c)>=1?'finished':'p. '+esc(c.page)}</span>`).join('')}</div>`).join('')}</div>`:''}
${b.votes.length?`<h3>How the vote went</h3><ul class="bars">${b.votes.map(v=>`<li><span>${esc(v.title)}</span><i style="width:${v.points/top*100}%"></i><span>${plural(v.points,'point')}</span></li>`).join('')}</ul>`:''}`;
    return}
  const cur=st.phase==='read'?[{checkins:st.checkins||[],ratings:st.ratings||[]}]:[],all=[...shelf,...cur],ppl=byName(all.flatMap(x=>x.checkins)).map(p=>{
    const k=norm(p.by),n={};for(const c of p.list)n[c.mood]=(n[c.mood]||0)+1;
    const rs=all.flatMap(x=>x.ratings).filter(r=>norm(r.by)===k);
    return{by:p.by,fin:all.filter(x=>x.checkins.some(c=>norm(c.by)===k&&far(c)>=1)).length,run:longest(p.list),mood:+Object.entries(n).sort((x,y)=>y[1]-x[1])[0][0],avg:rs.length?avg(rs):0}}).sort((x,y)=>y.fin-x.fin||y.run-x.run);
  const now=st.phase==='read'&&st.books.find(x=>x.id===st.winner);
  S('shelfin').innerHTML=`<h2>The shelf</h2>${shelf.length?`<p class="mute">Every book we've finished. Tap one to look back.</p><div id="books">${shelf.map(x=>`<a href="#shelf-${esc(x.id)}">${sCover(x)}<b>${esc(x.title)}</b><span class="mute">${x.ratings.length?avg(x.ratings).toFixed(1)+' out of 5<br>':''}${long(day(x.finished))}</span></a>`).join('')}</div>`:`<p class="mute">Nothing up here yet.${now?` ${esc(now.title)} goes on the shelf when we finish it.`:''}</p>`}
<h3>Everyone's stats</h3>${ppl.length?`<div class="people">${ppl.map(p=>`<article>${mood(p.mood)}<b>${esc(p.by)}</b><p class="mute">${plural(p.fin,'book')} finished<br>Best streak: ${plural(p.run,'day')}${p.avg?`<br>Average rating: ${p.avg.toFixed(1)}`:''}</p></article>`).join('')}</div><p class="mute" style="margin-top:12px">The emoji is the one they use the most. Use the same name every time so your stats add up.</p>`:'<p class="mute">These fill in once people check in.</p>'}`;
}
addEventListener('hashchange',()=>{showShelf();if(st)nav.scrollIntoView({block:'start'})});
const fin=document.createElement('div');fin.id='finbox';fin.innerHTML='<h3>Done with this book?</h3><p id="fininfo" style="margin:8px 0 12px"></p><button id="finish">Finish this book</button>';hook.after(fin);
hook.insertAdjacentHTML('afterbegin','<h3>Chapters</h3><label for="chaplist">What people pick from when they check in <small>One per line, in order. Put # in front of a part name. If the chapters are just numbered, type how many there are, like 42.</small><textarea id="chaplist" maxlength="12000"></textarea></label><div class="row"><button id="savechap">Save chapters</button></div>');
$('chaplist').oninput=()=>cdirty=true;$('savechap').onclick=()=>act($('hmsg'),async()=>{await rpc('extra',{p_host:host,p_action:'chapters',p_url:$('chaplist').value.trim()});cdirty=false;return 'Chapters saved.'});
const undo=document.createElement('div');undo.id='undobox';undo.innerHTML='<p id="undoinfo" style="margin-bottom:12px"></p><button id="undo"></button>';$('tie').before(undo);
function finBox(){
  undo.hidden=!st?.undo;if(st?.undo){$('undoinfo').textContent=`Finished ${st.undo} by accident? Put it back and every check-in, streak, rating, vote and book returns to how it was. You can do this until you start the next vote.${st.undo_new?` Heads up, ${st.undo_new==1?'1 book':st.undo_new+' books'} added since then will be removed.`:''}`;$('undo').textContent=armed==='undo'?'Really put it back?':'Put it back'}
  fin.hidden=!(st?.host&&st.phase==='read');if(fin.hidden)hook.hidden=true;$('fresh').hidden=st?.phase==='read';if(fin.hidden)return;
  const ppl=byName(st.checkins||[]),n=ppl.filter(p=>p.list.some(c=>far(c)>=1)).length;
  $('fininfo').textContent=`${n} of the ${plural(ppl.length,'reader')} who checked in finished it, and ${plural((st.raters||[]).length,'person')} rated it. This puts the book on the shelf with everyone's emojis, streaks, ratings and reviews. The 2nd and 3rd place books stay in the bucket, and the rest get cleared for the next round. If you hit it by accident, you can undo it until you start the next vote.`.replace(/(\d+) persons/,'$1 people');
  $('finish').textContent=armed==='finish'?'Really finish it?':'Finish this book';
}
$('finish').onclick=()=>{if(armed!=='finish'){armed='finish';return finBox()}armed='';extra('finish',null,'It\'s on the shelf. If that was an accident, hit Put it back.')};
$('undo').onclick=()=>{if(armed!=='undo'){armed='undo';return finBox()}armed='';extra('unfinish',null,'It\'s back, just how it was.')};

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
