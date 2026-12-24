{
const $=i=>document.getElementById(i),all=(s,p=document)=>[...p.querySelectorAll(s)],root=document.documentElement;
const calm=()=>root.classList.contains('calm'),wait=ms=>new Promise(r=>setTimeout(r,ms));
const keep=(k,v)=>{try{localStorage[k]=v}catch{}};

/* moving strips: print each list twice, so sliding by half loops without a jump */
all('[data-loop]').forEach(t=>[...t.children].forEach(c=>{const x=c.cloneNode(true);x.setAttribute('aria-hidden','true');t.append(x)}));
/* parts of a view rise one after another */
all('.view').forEach(v=>all('.r',v).forEach((e,i)=>e.style.setProperty('--d',i)));

/* sheets demo */
const raw=[['Daniel   Clark','212-555-0101','New York','September 14, 2026','Paid'],['Priya   Bennett','2135550102','la','2026-09-03','PAID'],['Lucas   Miller','713.555.0103','Los Angeles','27-Aug-2026','Pending'],['Owen Cruz','+1 212 555 0107','houston','7/11/2026','pend.'],['victor pereira','312.555.0109','New York','October 18, 2026','PAID']];
const fix=[['Daniel Clark','212-555-0101','New York','2026-09-14','Paid'],['Priya Bennett','213-555-0102','Los Angeles','2026-09-03','Paid'],['Lucas Miller','713-555-0103','Los Angeles','2026-08-27','Pending'],['Owen Cruz','212-555-0107','Houston','2026-07-11','Pending'],['Victor Pereira','312-555-0109','New York','2026-10-18','Paid']];
$('raw').innerHTML=raw.map((r,i)=>'<tr>'+r.map((c,j)=>`<td${c!==fix[i][j]?' class="x"':''}>${c}</td>`).join('')+'</tr>').join('');
$('fix').innerHTML=fix.map(r=>'<tr>'+r.map(c=>`<td>${c}</td>`).join('')+'</tr>').join('');
const pos=$('pos'),set=v=>{pos.value=v;$('wipe').style.setProperty('--p',v+'%')};let run=0;
const go=to=>{cancelAnimationFrame(run);if(calm())return set(to);const from=+pos.value,t0=performance.now();const f=t=>{const k=Math.min(1,Math.max(0,(t-t0)/700));set(from+(to-from)*(1-(1-k)**3));if(k<1)run=requestAnimationFrame(f)};run=requestAnimationFrame(f)};
pos.step='any';pos.oninput=()=>{cancelAnimationFrame(run);set(pos.value)};
pos.onkeydown=e=>{const d={ArrowLeft:-10,ArrowDown:-10,ArrowRight:10,ArrowUp:10}[e.key];if(d){e.preventDefault();go(Math.min(100,Math.max(0,+pos.value+d)))}};
$('mess').onclick=()=>go(100);$('tidy').onclick=()=>go(0);
const s=[['House Blend',62],['Dark Roast',47],['Decaf',39],['Paper Filters',23],['Black Tea',10,1],['Ceramic Mug',8,1],['Green Tea',2,1]];
$('stock').innerHTML='<strong>Stock on hand, 7 of 10 products</strong>'+s.map(([n,v,l])=>`<div class="${l?'l':''}"><span>${n}</span><i class="b0" style="width:${v/62*100}%"></i><em>${v}${l?', reorder':''}</em></div>`).join('');

/* numbers count up when their view opens */
const count=v=>all('[data-count]',v).forEach(e=>{const end=+e.dataset.count;if(calm())return e.textContent=end;const t0=performance.now()+400;const f=t=>{const k=Math.min(1,Math.max(0,(t-t0)/1200));e.textContent=Math.round(end*(1-(1-k)**3));if(k<1)requestAnimationFrame(f)};f(t0)});

/* views: #built, #sheets, #prices, #about, #contact, anything else is home */
const views=all('.view'),links=all('.rail nav a'),pill=document.querySelector('.pill');let open;
const place=()=>{const a=links.find(l=>l.hasAttribute('aria-current'));pill.style.transform=`translateY(${a.offsetTop}px)`;pill.style.height=a.offsetHeight+'px';pill.style.opacity=1};
const route=()=>{const v=views.find(x=>'#'+x.id===location.hash)||views[0],first=!open;setMenu(false);
if(v!==open){open=v;views.forEach(x=>x.classList.toggle('on',x===v));document.title=v.dataset.title;root.classList.toggle('at-contact',v.id==='contact');if(!root.classList.contains('intro-on'))count(v)}
links.forEach(l=>{const on=l.getAttribute('href')===(v.id==='home'?'#':'#'+v.id);on?l.setAttribute('aria-current','page'):l.removeAttribute('aria-current')});place();
scrollTo({top:0,behavior:'instant'});if(!first)v.querySelector('h1,h2').focus({preventScroll:true})};
const setMenu=on=>{root.classList.toggle('menu',on);$('menu').setAttribute('aria-expanded',on);$('menu').setAttribute('aria-label',on?'Close menu':'Menu');$('menu').querySelector('use').setAttribute('href',on?'#i-x':'#i-menu')};
$('menu').onclick=()=>setMenu(!root.classList.contains('menu'));
all('.rail nav a').forEach(a=>a.addEventListener('click',()=>setMenu(false)));
addEventListener('hashchange',route);addEventListener('resize',place);route();document.fonts?.ready.then(place);

/* four-step flow */
const step=(li,i)=>li.forEach((e,j)=>{e.classList.toggle('past',j<i);e.classList.toggle('now',j===i)});
const loop=all('[data-flow=loop] li');let n=0;step(loop,calm()?4:0);
setInterval(()=>{if(open.id!=='prices')return n=0;calm()?step(loop,4):step(loop,n=(n+1)%6)},1100);

/* intro: once per tab, only on the home page, any tap or key skips it */
if(root.classList.contains('intro-on'))(async()=>{
try{sessionStorage.intro=1}catch{}
const box=$('intro'),word=$('introWord');let done=false;
const end=()=>{if(done)return;done=true;box.remove();root.classList.remove('intro-on');removeEventListener('keydown',end);count(open)};
box.onclick=end;addEventListener('keydown',end);setTimeout(end,6000);
await Promise.race([document.fonts?.ready,wait(700)]);if(done)return;
const h=$('h1');h.style.animation='none';const r=h.getBoundingClientRect(),li=all('li',box),top=li[0].getBoundingClientRect().top,k=innerWidth>1000?1.35:1,left=innerWidth>1000?innerWidth*.09:r.left;
word.innerHTML=h.textContent.split(' ').map(w=>`<span><i>${w}</i></span>`).join(' ');
word.style.cssText=`left:${r.left}px;top:${r.top}px;width:${r.width+2}px`;
const start=`translate(${left-r.left}px,${top-r.top-r.height*k-56}px) scale(${k})`;word.style.transform=start;
const words=all('i',word);
for(let i=0;i<5;i++){step(li,i);const a=Math.round(i*words.length/4),b=Math.round((i+1)*words.length/4);for(let j=a;j<Math.min(b,words.length);j++)setTimeout(()=>words[j].classList.add('in'),(j-a)*140);await wait(i<4?520:450);if(done)return}
box.classList.add('end');
await word.animate([{transform:start},{transform:'none'}],{duration:800,easing:'cubic-bezier(.22,1,.36,1)',fill:'forwards'}).finished;end();
})();

/* pointer glow on cards */
all('.card').forEach(t=>{t.onpointermove=e=>{const r=t.getBoundingClientRect();t.style.setProperty('--mx',e.clientX-r.left+'px');t.style.setProperty('--my',e.clientY-r.top+'px')};t.onpointerleave=()=>{t.style.setProperty('--mx','-400px');t.style.setProperty('--my','-400px')}});

/* project screens */
const P={umbra:['Umbra Lens','The studio approves requests, blocks double bookings and reads its reports. School team project in PHP and MySQL.','https://umbra-lens.vercel.app/','Open the live site',[['umbra-packages','Three photography packages with prices and what each one includes'],['umbra-bookings','Booking list with status, payment and balance'],['umbra-payments','Payment screenshots waiting to be checked'],['umbra-reports','Report with bookings by status and revenue']]],
order:['Bakery order website','An order page for a made-up bakery. Customers pick items, see the total and copy a ready order message. The menu comes from a Google Sheet.','sample-order/','Try the order website',[['order','Bakery order website with an open pink box full of bread, cookies and cake'],['order-message','The finished order message with items, total, name and date']]],
clinic:['Dental clinic website','A one-page site for a made-up clinic. Patients tap the tooth that hurts and see what to book and the cost.','sample-dental/','Try the clinic site',[['clinic','Clinic home page with a tooth chart and prices']]],
orbit:['Orbit Defender','Built in Visual Basic .NET with three difficulty levels, bosses and a saved top ten.','','',[['orbit','Space game with a small ship firing at enemies']]],
eco:['EcoCollect','Records each pickup, gives households points for rewards and shows every street its next collection day. School project in PHP and MySQL.','','',[['eco','Dashboard with waste collected, households and a weekly chart']]]};
const show=$('show'),box=$('slides');
const mark=()=>{const m=box.scrollLeft+box.clientWidth/2,w=all('.win',box);const at=w.reduce((a,b)=>Math.abs(b.offsetLeft+b.offsetWidth/2-m)<Math.abs(a.offsetLeft+a.offsetWidth/2-m)?b:a);w.forEach(x=>x.classList.toggle('at',x===at));return w.indexOf(at)};
const move=d=>{const w=all('.win',box),i=(mark()+d+w.length)%w.length;box.scrollTo({left:w[i].offsetLeft+w[i].offsetWidth/2-box.clientWidth/2,behavior:calm()?'instant':'smooth'})};
all('[data-p]').forEach(b=>b.onclick=()=>{const[t,d,u,l,im]=P[b.dataset.p];$('showT').textContent=t;$('showD').textContent=d;const a=$('showL');a.hidden=!u;if(u)a.href=u;a.textContent=l;$('prev').hidden=$('next').hidden=im.length<2;
box.innerHTML=im.map(([f,x])=>`<div class="win${f==='orbit'?' port':''}"><img src="img/${f}.webp" alt="${x}" ${f==='orbit'?'width="720" height="1094"':'width="1280" height="800"'}></div>`).join('');show.showModal();box.scrollLeft=0;mark()});
box.onscroll=mark;$('prev').onclick=()=>move(-1);$('next').onclick=()=>move(1);$('shut').onclick=()=>show.close();
box.onkeydown=e=>{const d={ArrowLeft:-1,ArrowRight:1}[e.key];if(d){e.preventDefault();move(d)}};box.onclick=e=>{if(e.target===box)show.close()};

/* theme */
const sun=$('sun'),paint=t=>{root.dataset.theme=t;sun.setAttribute('aria-pressed',t==='dark');document.querySelector('meta[name=theme-color]').content=t==='dark'?'#0f0d2a':'#f2f3fc'};paint(root.dataset.theme);
sun.onclick=()=>{const t=root.dataset.theme==='dark'?'light':'dark',done=()=>{paint(t);keep('theme',t)};
if(calm()||!document.startViewTransition)return done();
const r=sun.getBoundingClientRect(),x=(r.left+r.width/2)/innerWidth*100,y=(r.top+r.height/2)/innerHeight*100;
document.startViewTransition(done).ready.then(()=>root.animate({clipPath:[`circle(0% at ${x}% ${y}%)`,`circle(150% at ${x}% ${y}%)`]},{duration:650,easing:'cubic-bezier(.25,.1,.25,1)',pseudoElement:'::view-transition-new(root)'})).catch(()=>{})};

/* reading options */
const opts=$('opts'),acc=$('access'),less=matchMedia('(prefers-reduced-motion:reduce)').matches;
const sync=()=>{all('[data-size]',opts).forEach(b=>b.setAttribute('aria-pressed',b.dataset.size===root.dataset.size));all('[data-opt]',opts).forEach(c=>c.checked=root.classList.contains(c.dataset.opt))};
const save=()=>{const o={size:root.dataset.size};all('[data-opt]',opts).forEach(c=>o[c.dataset.opt]=c.checked);keep('reading',JSON.stringify(o));place()};
const flip=on=>{opts.hidden=!on;acc.setAttribute('aria-expanded',on);if(on)sync()};
acc.onclick=()=>flip(opts.hidden);
all('[data-size]',opts).forEach(b=>b.onclick=()=>{root.dataset.size=b.dataset.size;sync();save()});
all('[data-opt]',opts).forEach(c=>c.onchange=()=>{root.classList.toggle(c.dataset.opt,c.checked);save()});
$('reset').onclick=()=>{root.dataset.size=0;root.classList.remove('contrast','lines');root.classList.toggle('calm',less);sync();save()};
addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(!opts.hidden){flip(false);acc.focus()}if(root.classList.contains('menu')){setMenu(false);$('menu').focus()}});
addEventListener('pointerdown',e=>{if(!opts.hidden&&!opts.contains(e.target)&&!acc.contains(e.target))flip(false)});

/* contact */
const mail='noguera.chandler.espenilla@gmail.com';
$('form').onsubmit=e=>{e.preventDefault();const need=e.target.need.value;e.target.classList.remove('gone');void e.target.offsetWidth;e.target.classList.add('gone');
setTimeout(()=>{location.href=`mailto:${mail}?subject=${encodeURIComponent(need)}&body=${encodeURIComponent($('msg').value)}`;$('said').textContent='If nothing opened, copy my address and paste your message into an email.'},calm()?0:600)};
$('copy').onclick=async()=>{const b=$('copy');try{await navigator.clipboard.writeText(mail);b.textContent='Email address copied'}catch{b.textContent='Select the address above to copy it'}setTimeout(()=>b.textContent='Copy email address',2500)};
}
