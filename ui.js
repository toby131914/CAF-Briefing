const $=s=>document.querySelector(s), main=$('main'), modal=$('dialog'), toast=$('output')
const tabs=['幻象 2000','F-16','IDF'], esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const btn=(a,t,c='',id='')=>`<button type="button" data-a="${a}" data-id="${id}" class="${c}">${t}</button>`
const input=(k,t,v='',type='text',opts='required maxlength="80"')=>`<label>${t}<input name="${k}" type="${type}" value="${esc(v)}" ${opts}></label>`
const num=(k,t,v)=>input(k,t,v,'number','required min="0" step="any" max="'+(k==='radius'?5000:200000)+'"')
const fmt=v=>Number(v).toLocaleString('en-US',{maximumFractionDigits:4}),date=t=>new Date(t.slice(0,19).replace(' ','T')+'Z').toLocaleString('zh-TW',{hour12:false})
let data, admin, tab=0, id, wi=0, query='', mode='all', plane, weapon, draft, timer, angle=.65, tilt=.44, zoom=1
function msg(t){clearTimeout(timer);(modal.open?modal:document.body).append(toast);toast.textContent=t;toast.hidden=false;timer=setTimeout(()=>toast.hidden=true,3500)}
async function api(op,d={}){
 const r=await fetch('/api/'+op,{method:'POST',headers:{'Content-Type':'application/json','X-CAF':'1'},body:JSON.stringify(d)})
 if(r.status===401){login();throw Error('請登入')}
 if(!r.ok)throw Error((await r.json().catch(()=>({}))).error||'資料過大或伺服器錯誤')
 return r.json()
}
function login(){
 modal.close();data=null;query='';mode='all';tab=wi=0;id=null
 main.innerHTML=`<div class="auth"><div class="stack"><small>CAF　 /　 AIR INTELLIGENCE</small><h1>戰術情報提示系統</h1><div class="hero grid"><img src="jet.svg" alt="飛機線稿"></div></div><section class="stack"><small>01　/　 SIGN IN</small><h2>登入系統</h2><form id="login">${input('account','帳號','','text','required autocomplete="username"')}${input('password','密碼','','password','required autocomplete="current-password"')}<button class="primary">登入　→</button></form><p>雲端展示版　·　僅限虛構測試資料</p></section></div>`
}
async function refresh(op='state',d={}){
 data=await api(op,d);admin=data.me.role==='admin'
 main.innerHTML=`<header><strong><b>◢ CAF</b>　戰術情報提示</strong><div class="row">${admin?btn('users','帳號管理'):''}${btn('profile',esc(data.me.name)+' · 個人設定')}${btn('logout','登出')}</div></header>
 <div class="title bar"><div><small>BRIEFING　 /　 0${tab+1}</small><h1>機型提示資料庫</h1></div>${admin?btn('new','＋ 新增飛機','primary'):''}</div>
 <nav>${tabs.map((t,i)=>btn('tab',t,i===tab?'active':'',i)).join('')}</nav>
 <div class="layout"><aside><div class="stack"><h3>搜尋本頁資料</h3><select id="mode" aria-label="搜尋類型"><option value="all">全部項目</option><option value="plane">飛機機型</option><option value="weapon">武器系統</option></select><input type="search" id="q" aria-label="搜尋關鍵字" placeholder="輸入機型或武器名稱" value="${esc(query)}"><p id="count"></p></div><div id="list"></div></aside><div class="stack" id="detail"></div></div>`
 $('#mode').value=mode;$('#mode').onchange=e=>{mode=e.target.value;wi=0;list()};$('#q').oninput=e=>{query=e.target.value;wi=0;list()};list()
}
function list(){
 let q=query.trim().toLowerCase(), match=v=>v.toLowerCase().includes(q)
 let rows=data.planes.filter(p=>p.tabs.includes(tab)&&(!q||(mode!=='weapon'&&match(p.name+' '+p.kind))||(mode!=='plane'&&p.weapons.some(w=>match(w.name)))))
 plane=rows.find(p=>p.id===id)||rows[0];id=plane?.id
 $('#count').textContent=tabs[tab]+' 提示對象　/　'+rows.length+' 筆'
 $('#list').innerHTML=rows.map(p=>btn('select',`<img src="${p.photo||'jet.svg'}" alt=""><span><strong>${esc(p.name)}</strong><p>${esc(p.kind)} · ${p.weapons.length} 項武器</p></span>`,'card '+(id===p.id?'selected':''),p.id)).join('')
 if(!plane){$('#detail').innerHTML='<section>本頁沒有符合的資料，請調整關鍵字或切換分頁。</section>';return}
 if(q&&mode!=='plane'){let i=plane.weapons.findIndex(w=>match(w.name));if(i>=0)wi=i}
 detail()
}
function detail(){
 let p=plane;weapon=p.weapons[wi]||p.weapons[wi=0];let w=weapon
 $('#detail').innerHTML=`<article class="summary"><img class="cover grid" src="${p.photo||'jet.svg'}" alt="${p.photo?'機型照片':'通用示意圖'}"><div class="stack"><div class="bar"><div class="row"><h2>${esc(p.name)}</h2>${p.demo?'<span class="badge">展示資料</span>':''}<p>${esc(p.kind)}</p></div>${admin?btn('edit','編輯資料'):''}</div><p class="copy">${esc(p.specs)||'尚無性能諸元'}</p><p>建檔 ${date(p.created)}　｜　更新 ${date(p.updated)} · ${esc(p.editor)}</p></div></article>
 <section class="stack"><div class="bar"><h3>武器系統</h3><div class="row">${p.weapons.map((v,i)=>btn('weapon',esc(v.name),wi===i?'selected':'',i)).join('')||'尚未登錄'}</div></div>${w?.info?'<p class="copy">'+esc(w.info)+'</p>':''}
 <div class="bar"><h3>三維交戰區示意</h3><div class="row">${btn('minus','−')}${btn('plus','＋')}${btn('reset','重設視角')}</div></div>
 <div class="stats"><div><p>飛行航高 · ft</p><strong>${fmt(p.alt)}</strong></div>${w?`<div><p>交戰高度 · ft</p><strong>${fmt(w.low)} – ${fmt(w.high)}</strong></div><div><p>最大水平射程 · km</p><strong>${fmt(w.radius)}</strong></div>`:''}</div>
 <canvas class="grid" id="plot" aria-label="三維高度及範圍示意圖"></canvas><p>拖曳旋轉視角　·　<b>青色為航高</b>　·　橙色為水平射程。範圍以等半徑圓柱表示，垂直軸獨立縮放，僅供圖解。</p></section>`
 let c=$('#plot'),last
 c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);last=e}
 c.onpointermove=e=>{if(last){angle+=(e.clientX-last.clientX)*.01;tilt=Math.max(.1,Math.min(1.45,tilt+(e.clientY-last.clientY)*.008));last=e;draw()}}
 c.onlostpointercapture=()=>last=null
 new ResizeObserver((_,o)=>{if(c.isConnected)draw();else o.disconnect()}).observe(c)
 draw()
}
function context(c){
 let W=c.clientWidth,H=c.clientHeight,d=devicePixelRatio
 c.width=W*d;c.height=H*d;let g=c.getContext('2d');g.scale(d,d);g.font='12px Consolas,monospace'
 function line(points,color,width=1,fill=''){g.beginPath();points.forEach(p=>g.lineTo(...p));if(fill){g.fillStyle=fill;g.fill()}g.strokeStyle=color;g.lineWidth=width;g.stroke()}
 function label(t,p,col='#9ab5c9'){g.fillStyle=col;g.fillText(t,Math.max(3,Math.min(W-g.measureText(t).width-5,p[0])),p[1])}
 return {W,H,g,line,label}
}
function draw(){
 let c=$('#plot');if(!c)return
 let {W,H,g,line,label}=context(c),w=weapon,r=w?.radius||10,top=Math.max(w?.high||0,plane.alt,1),s=Math.min(W*.34,H/(1.55+2.6*Math.sin(tilt)))*zoom
 let C=Math.cos(angle),S=Math.sin(angle),A=Math.sin(tilt),B=Math.cos(tilt)
 let P=(x,y,z)=>[W/2+s*(x*C-y*S),H/2+s*((x*S+y*C)*A+(.5-z/top)*1.22*B)]
 let ring=(z,f=1)=>Array.from({length:97},(_,i)=>P(f*Math.cos(i*Math.PI/48),f*Math.sin(i*Math.PI/48),z))
 let mint='#59f6de',amber='#ffc079'
 for(let i=-5;i<=5;i++){let t=i/5;line([P(t,-1,0),P(t,1,0)],'#254054');line([P(-1,t,0),P(1,t,0)],'#254054')}
 for(let i=1;i<=4;i++)line(ring(0,i/4),'#345a71')
 label('X km',P(1.1,0,0));label('Y km',P(0,1.1,0));label('Z ft',[12,21])
 if(w){
 let a=ring(w.low),b=ring(w.high)
 line(a,'#42b7dc',1,'#249ccd22')
 for(let i=0;i<96;i++)line([a[i],b[i],b[i+1],a[i+1]],'#50bcf10a',1,'#41b3ef13')
 for(let i=0;i<96;i+=4)line([a[i],b[i]],'#65caff66')
 for(let i=1;i<5;i++)line(ring(w.low+(w.high-w.low)*i/5),'#50bcf144')
 line(b,'#74daff',1.5,'#2ba7e929')
 for(let z of [w.low,w.high]){let p=P(-C,S,z);line([p,[p[0]-15,p[1]]],'#8dcaff');label(fmt(z)+' ft',[p[0]-85,p[1]-4])}
 let end=P(C,-S,w.low);line([P(0,0,w.low),end],amber,2);label(fmt(r)+' km',[end[0]-41,end[1]+17],amber)
 }
 let p=P(0,0,plane.alt)
 g.setLineDash([4,4]);line([P(0,0,0),P(0,0,top*1.15)],mint);line([p,[p[0]+s*.62,p[1]-24]],mint);g.setLineDash([])
 label(fmt(plane.alt)+' ft',[p[0]+s*.62,p[1]-28],mint)
 g.translate(...p);g.rotate(angle);line([[0,-17],[5,-3],[16,8],[4,5],[4,12],[-4,12],[-4,5],[-16,8],[-5,-3],[0,-17]],'#05222c',1,mint)
}

function show(title,body){
 modal.innerHTML='<div class="bar"><h2>'+title+'</h2>'+btn('close','關閉')+'</div><br>'+body
 if(!modal.open)modal.showModal()
}
const roles=v=>'<select name="role"><option value="user">一般用戶</option><option value="admin" '+(v==='admin'?'selected':'')+'>管理者</option></select>'
function users(){
 show('帳號管理',`<form id="add"><div class="split">${input('account','新增帳號')}${input('name','顯示名稱')}${input('password','初始密碼（至少 12 字元）','','password','required minlength="12" maxlength="128"')}<label>權限${roles()}</label></div><button class="primary">新增帳號</button></form><br>`+data.users.map(u=>`<div class="bar strip"><div class="wide">${esc(u.name)}<p>${esc(u.account)}</p></div>${u.id===data.me.id?'目前登入 · 管理者':`<div data-user="${u.id}">${roles(u.role)}</div>${btn('remove','刪除','danger',u.id)}`}</div>`).join(''))
}
function profile(){
 show('個人設定',`<form id="profile">${input('account','登入帳號',data.me.account)}${input('name','顯示名稱',data.me.name)}${input('current','目前密碼','','password')}${input('password','新密碼（至少 12 字元，留空不變）','','password','minlength="12" maxlength="128"')}<button class="primary">儲存變更</button></form>`)
}
function addWeapon(w={name:'',info:'',radius:10,low:0,high:20000}){
 let el=document.createElement('section');el.className='stack system'
 el.innerHTML=`<div class="bar"><h3>武器與交戰範圍</h3>${btn('drop','移除','danger')}</div><div class="split">${input('name','武器名稱',w.name)}${num('radius','最大水平射程（km）',w.radius)}${num('low','高度下限（ft）',w.low)}${num('high','高度上限（ft）',w.high)}</div><label>武器資訊<textarea name="info" maxlength="2000">${esc(w.info)}</textarea></label><p>拖曳青線調整航高，拖曳藍框右上、右下角設定射程及高度。可直接輸入數字擴大座標範圍。</p><canvas class="grid editplot"></canvas>`
 $('#systems').append(el)
 let c=el.querySelector('canvas'),f=k=>el.querySelector('[name='+k+']'),alt=$('[name=alt]'),drag,xmax,ymax
 function plot(){
 let {W,H,g,label,line}=context(c),r=+f('radius').value,a=+f('low').value,b=+f('high').value,h=+alt.value
 if(!drag){xmax=Math.max(50,Math.ceil(r/50)*50);ymax=Math.max(50000,Math.ceil(Math.max(a,b,h)/50000)*50000)}
 let X=x=>60+(W-80)*x/xmax,Y=y=>H-30-(H-56)*y/ymax
 for(let i=0;i<=5;i++){let x=X(xmax*i/5),y=Y(ymax*i/5);line([[60,y],[W-20,y]],'#344657');line([[x,26],[x,H-30]],'#344657');label(fmt(ymax*i/5),[4,y+4]);label(fmt(xmax*i/5),[x-5,H-9])}
 label('ft',[5,14]);label('km',[W-21,14])
 g.fillStyle='#57bbff33';g.fillRect(60,Y(b),X(r)-60,Y(a)-Y(b));g.strokeStyle='#62bfff';g.strokeRect(60,Y(b),X(r)-60,Y(a)-Y(b))
 line([[60,Y(h)],[W-20,Y(h)]],'#50dfcc',2)
 for(let y of [a,b]){g.fillStyle='#80ceff';g.fillRect(X(r)-5,Y(y)-5,10,10)}
 }
 function move(e){
 if(!drag)return
 let y=Math.round(Math.max(0,Math.min(1,(c.clientHeight-30-e.offsetY)/(c.clientHeight-56)))*ymax)
 if(drag==='alt')alt.value=y
 else{f('radius').value=Math.max(.1,Math.min(xmax,Math.round((e.offsetX-60)/(c.clientWidth-80)*xmax*10)/10));f(drag).value=y}
 plots()
 }
 c.onpointerdown=e=>{
 let y=(c.clientHeight-30-e.offsetY)/(c.clientHeight-56)*ymax
 let a=+f('low').value,b=+f('high').value
 drag=Math.abs(y-alt.value)<ymax*.06&&Math.abs(e.offsetX-60-(c.clientWidth-80)*f('radius').value/xmax)>12?'alt':Math.abs(y-a)<Math.abs(y-b)?'low':'high'
 c.setPointerCapture(e.pointerId);move(e)}
 c.onpointermove=move;c.onlostpointercapture=()=>{drag=null;plot()};c.plot=plot;plot()
}
function plots(){document.querySelectorAll('.editplot').forEach(c=>c.plot())}
window.addEventListener('resize',plots)
function edit(p){
 draft=structuredClone(p||{tabs:[tab],alt:0,weapons:[],photo:''})
 show(p?'編輯飛機資料':'新增飛機',`<form id="save"><div class="row">提示對象 ${tabs.map((t,i)=>`<label><input type="checkbox" name="tabs" value="${i}" ${draft.tabs.includes(i)?'checked':''}> ${t}</label>`).join('')}</div>
 <div class="split">${input('model','機型名稱',draft.name)}${input('kind','機種',draft.kind)}</div>
 <label>性能諸元<textarea name="specs" rows="3" maxlength="5000">${esc(draft.specs)}</textarea></label>
 <label>圖片（JPG、PNG、WebP，4 MB 以內）<input id="photo" type="file" accept="image/jpeg,image/png,image/webp"></label>
 <div class="row"><img id="preview" class="cover" src="${draft.photo||'jet.svg'}">${btn('clear','移除圖片')}</div>
 ${num('alt','飛行航高（ft）',draft.alt)}<div id="systems" class="stack"></div>${btn('append','＋ 加入武器系統')}<div class="bar">${p?btn('delete','刪除飛機','danger'):''}<button class="primary">儲存資料</button></div></form>`)
 draft.weapons.forEach(addWeapon);$('#save').oninput=plots
 $('#photo').onchange=e=>{let file=e.target.files[0];if(!file)return
 if(file.size>4000000){e.target.value='';return msg('圖片超過 4 MB')}
 let reader=new FileReader(),img=$('#preview'),target=draft,submit=$('#save button.primary')
 submit.disabled=true;reader.onload=()=>{if($('#photo')?.files[0]===file)img.src=target.photo=reader.result};reader.onloadend=()=>submit.disabled=false;reader.readAsDataURL(file)}
}
async function run(fn){try{await fn()}catch(e){msg(e.message)}}
document.onchange=e=>run(async()=>{
 let uid=e.target.parentElement.dataset.user
 if(uid){await api('role',{id:+uid,role:e.target.value});await refresh();users();msg('已更新權限')}
})
document.onsubmit=e=>{
 e.preventDefault();let form=e.target,op=form.id,fd=new FormData(form),d=Object.fromEntries(fd)
 run(async()=>{
 if(op==='login')return refresh(op,d)
 if(op==='save'){
 let ws=[...form.querySelectorAll('.system')].map(el=>Object.fromEntries([...el.querySelectorAll('[name]')].map(v=>[v.name,v.type==='number'?+v.value:v.value])))
 let p={...draft,name:d.model,kind:d.kind,specs:d.specs,alt:+d.alt,tabs:fd.getAll('tabs').map(Number),weapons:ws}
 let r=await api('save',p);id=r.id;wi=0;query='';if(!p.tabs.includes(tab))tab=p.tabs[0]
 }else await api(op,d)
 modal.close();await refresh();if(op==='add')users();msg('已儲存')
 })
}
document.onclick=e=>run(async()=>{
 let b=e.target.closest('[data-a]');if(!b)return
 let i=+b.dataset.id
 switch(b.dataset.a){
 case 'close':return modal.close()
 case 'logout':await api('logout');return login()
 case 'tab':tab=i;id=null;wi=0;query='';return refresh()
 case 'select':id=i;wi=0;return list()
 case 'weapon':wi=i;return detail()
 case 'reset':angle=.65;tilt=.44;zoom=1;return draw()
 case 'plus':zoom=Math.min(2,zoom*1.15);return draw()
 case 'minus':zoom=Math.max(.5,zoom/1.15);return draw()
 case 'profile':return profile()
 case 'users':return users()
 case 'remove':if(confirm('確定刪除帳號 '+data.users.find(u=>u.id===i).account+'？')){await api('remove',{id:i});await refresh();users()}return
 case 'new':return edit()
 case 'edit':return edit(plane)
 case 'clear':draft.photo='';$('#photo').value='';$('#preview').src='jet.svg';return
 case 'append':addWeapon();return $('#systems').lastChild.scrollIntoView()
 case 'drop':return b.closest('.system').remove()
 case 'delete':if(confirm('確定刪除 '+draft.name+' 的所有分頁資料？')){await api('delete',{id:draft.id,version:draft.version});modal.close();wi=0;await refresh()}return
 }
})
refresh().catch(()=>login())
