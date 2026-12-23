// Every UI screen of the running game → raw/<who>_<screen>.{json (DOM tree with painted boxes and texts), bg.png (the room without UI), full.png}
const {chromium}=require('playwright'),fs=require('fs');const who=process.argv[2],O=__dirname+'/raw/';
const walk=()=>{
 const FR='#pModal:not(.bare),#pStation:not(.pile),#pStation .tBox,#pGuide,#menu,#view.play #hMain,#pModal.bare .card';
 const MAIN='.gAct [data-a=enchant],#pStation [data-a=confirm]:not(.short),#view.intro .mAct button:first-child,[data-a=again]';
 const BTN='.gAct button,.mAct button,.hBtn,#tAct,#menuB,#act:not(:has(span+span)),#act span,#pStation [data-a=confirm],#menu button';
 const V=document.getElementById('view').getBoundingClientRect(),imgs={},pseudo=[];
 const R=r=>[+(r.x-V.x).toFixed(1),+(r.y-V.y).toFixed(1),+r.width.toFixed(1),+r.height.toFixed(1)];
 const rgba0=c=>c==='rgba(0, 0, 0, 0)'||c==='transparent';
 const txt=c=>({fs:c.fontSize,co:c.color,ff:c.fontFamily,fw:c.fontWeight,lh:c.lineHeight,ls:c.letterSpacing,ts:c.textShadow,ta:c.textAlign,td:c.textDecorationLine});
 const paint=c=>{const o={};if(!rgba0(c.backgroundColor))o.bc=c.backgroundColor;if(c.backgroundImage!=='none'){o.bi=c.backgroundImage;o.bp=c.backgroundPosition;o.bs=c.backgroundSize;o.br=c.backgroundRepeat;o.bo=c.backgroundOrigin;o.bcl=c.backgroundClip}
  for(const s of ['Top','Right','Bottom','Left'])if(parseFloat(c['border'+s+'Width'])&&c['border'+s+'Style']!=='none'&&(!rgba0(c['border'+s+'Color'])||c.borderImageSource!=='none')){o['b'+s]=c['border'+s+'Width']+' '+c['border'+s+'Style']+' '+c['border'+s+'Color'];}
  if(c.borderImageSource!=='none')o.bimg=c.borderImageSource;if(c.boxShadow!=='none')o.sh=c.boxShadow;if(c.outlineStyle!=='none'&&parseFloat(c.outlineWidth))o.ol=c.outline;return Object.keys(o).length?o:null};
 const src=e=>{let k;if(e.tagName==='IMG'){const t=document.createElement('canvas');t.width=e.naturalWidth;t.height=e.naturalHeight;t.getContext('2d').drawImage(e,0,0);k=t.toDataURL()}else k=e.toDataURL();const id='i'+Object.keys(imgs).length;for(const x in imgs)if(imgs[x]===k)return x;imgs[id]=k;return id};
 const inl=e=>[...e.childNodes].every(n=>n.nodeType!==1||n.tagName==='BR'||(getComputedStyle(n).display==='inline'&&!paint(getComputedStyle(n))&&inl(n)));
 const ih=e=>[...e.childNodes].map(n=>{if(n.nodeType===3)return{t:n.textContent.replace(/\s+/g,' ')};if(n.nodeType!==1)return null;if(n.tagName==='BR')return{br:1};const c=getComputedStyle(n);if(c.display==='none'||c.visibility==='hidden')return null;return{s:txt(c),ml:c.marginLeft,mr:c.marginRight,k:ih(n)}}).filter(Boolean);
 const go=e=>{const c=getComputedStyle(e);if(c.display==='none'||+c.opacity<.02||e.id==='bubble')return[];const vis=c.visibility!=='hidden';
  const r=R(e.getBoundingClientRect()),n={tag:e.tagName,id:e.id,cls:e.className?.baseVal??e.className,a:e.getAttribute('data-a')||'',al:e.getAttribute('aria-label')||'',r,kids:[]};
  for(const ps of ['::before','::after']){const q=getComputedStyle(e,ps);if(q.content!=='none'&&q.content!=='normal'&&q.display!=='none'&&vis)pseudo.push([e.id||e.className,ps,q.content.slice(0,30),q.width,q.height,q.backgroundImage.slice(0,60),q.backgroundColor])}
  if(e.tagName==='CANVAS'&&e.closest('#gui')==null&&e.width>300)return[];
  if(vis&&(e.tagName==='IMG'||e.tagName==='CANVAS')){if(!r[2])return[];n.img=src(e);n.op=c.opacity;n.fi=c.filter;n.paint=paint(c);return[n]}
  if(vis&&e.tagName==='svg'){n.svg=e.outerHTML;n.co=c.color;return[n]}
  if(vis&&(e.tagName==='INPUT'||e.tagName==='SELECT')){n.form=e.type||'select';n.val=e.value;n.min=e.min;n.max=e.max;n.lab=e.tagName==='SELECT'?e.selectedOptions[0]?.textContent:'';n.s=txt(c);n.paint=paint(c);return[n]}
  n.paint=vis?paint(c):null;n.frame=vis&&e.matches(FR);n.btn=vis&&e.matches(BTN)?(e.matches(MAIN)&&!e.disabled?'main':'dark'):'';if(e.disabled)n.dis=1;
  if(c.clipPath!=='none')n.cp=c.clipPath;if(c.opacity!=='1')n.op=c.opacity;if(c.filter!=='none')n.fi=c.filter;if(c.borderRadius!=='0px')n.rad=c.borderRadius;n.bw=[c.borderLeftWidth,c.borderTopWidth].map(parseFloat);
  if(/auto|hidden|scroll/.test(c.overflowY)&&e.scrollHeight>e.clientHeight+2&&e.clientHeight>20)n.clip=1;
  const own=[...e.childNodes].some(x=>x.nodeType===3&&x.textContent.trim()),flex=/flex|grid/.test(c.display);
  if(vis&&own&&!flex&&inl(e)){const g=document.createRange();g.selectNodeContents(e);const b=R(g.getBoundingClientRect());n.text={r:b,cr:[r[0]+parseFloat(c.paddingLeft)+parseFloat(c.borderLeftWidth),r[2]-parseFloat(c.paddingLeft)-parseFloat(c.paddingRight)-parseFloat(c.borderLeftWidth)-parseFloat(c.borderRightWidth)],lines:Math.max(1,Math.round(b[3]/(parseFloat(c.lineHeight)||parseFloat(c.fontSize)*1.2))),s:txt(c),k:ih(e)}}
  else for(const x of e.childNodes){if(x.nodeType===1)n.kids.push(...go(x));else if(vis&&x.nodeType===3&&x.textContent.trim()){const g=document.createRange();g.selectNodeContents(x);const b=R(g.getBoundingClientRect());n.kids.push({tag:'#t',r:b,kids:[],text:{r:b,cr:[b[0],b[2]],lines:Math.max(1,Math.round(b[3]/(parseFloat(c.lineHeight)||parseFloat(c.fontSize)*1.2))),s:txt(c),k:[{t:x.textContent.replace(/\s+/g,' ').trim()}]}})}}
  return[n]};
 const root=[];for(const k of document.getElementById('view').children)if(k.tagName!=='CANVAS')root.push(...go(k));return{root,imgs,pseudo,cls:document.getElementById('view').className,V:R(V)}};
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const pc=who==='pc';
const p=await(await b.newContext(pc?{viewport:{width:1488,height:837}}:{viewport:{width:390,height:844},hasTouch:true,isMobile:true})).newPage();p.setDefaultTimeout(20000);p.on('pageerror',e=>console.log('ERR',e.message));
const s=async(k,t=1500)=>{await p.waitForTimeout(t);const f=O+who+'_'+k;const d=await p.evaluate(walk);fs.writeFileSync(f+'.json',JSON.stringify(d));await p.screenshot({path:f+'.full.png'});
 const st=await p.addStyleTag({content:'#ui,#ui *{visibility:hidden!important;transition:none!important}#view.intro #gui::before{visibility:visible!important}'});await p.waitForTimeout(120);await p.screenshot({path:f+'.bg.png'});await st.evaluate(e=>e.remove());console.log(who,k,d.cls,'pseudo',JSON.stringify(d.pseudo).slice(0,260))};
const ev=f=>p.evaluate(f),sel=()=>ev(()=>dispatchEvent(new Event('room-sel')));
const G=process.argv[3];
await p.goto('http://localhost:8791/',{waitUntil:'load'});await p.waitForSelector('[data-a=begin]');
if(G==='a'){await s('title',900);await ev(()=>document.querySelector('[data-a=tut]').click());await s('tut',6500);await b.close();return}
await p.waitForTimeout(400);await ev(()=>document.querySelector('[data-a=begin]').click());await p.waitForTimeout(500);
await ev(()=>{for(let i=0;i<900;i++){game.startStage(6);if(game.phase!=='play'){game.chooseRev(null);if(game.phase!=='play')game.beginPlay()}const t=game.floor.map(x=>x.type);if(['투구','근접','마법'].every(k=>t.includes(k)))break}game.G=6400;for(const k in game.cons)game.cons[k]=0;game.belt.length=0;for(const c of ['보호 두루마리','응축된 마나','정화의 촛불'])game.cons[c]=2;for(const c of ['보호 두루마리','정화의 촛불','응축된 마나'])game.slotCons(c);dispatchEvent(new Event('room-sel'))});
const at=async(o,x,z)=>{await p.evaluate(([o,x,z])=>{room.pos.position?room.pos.position.set(x,room.pos.position.y,z):(room.pos.x=x,room.pos.z=z);room.open(o)},[o,x,z])};
await p.waitForTimeout(4500);
if(G==='b'){await s('room',1500);
await ev(()=>{const f=game.floor.find(x=>x.type==='투구');game.place(f.id);for(let i=0;i<4;i++){f.p=0;game.enchant()}dispatchEvent(new Event('room-sel'))});await at('altar',0,1.6);await s('altar',2200);await b.close();return}
if(G==='c'||G==='c2'){const r=await p.evaluate(G=>{const f=[...game.floor];const out=[];const rot=()=>{for(const x of f){if(!game.floor.includes(x)&&game.altar!==x)continue;game.place(x.id);for(let i=0;i<3;i++){x.p=0;game.enchant()}}};rot();game.place(f[0].id);
 if(G==='c')out.push(game.tribute(f[1].id),game.tribute(f[2].id));else{out.push(game.store(f[1].id),game.store(f[2].id))}dispatchEvent(new Event('room-sel'));return out},G);console.log('put',JSON.stringify(r));
 if(G==='c'){await at('statue',4.1,-3.9);await s('tribute',2400)}else{await at('shelf',-5,-2);await s('shelf',2200)}await b.close();return}
if(G==='d'){await at('bench',5,2.2);await s('bench',1800);await ev(()=>room.leave());await p.waitForTimeout(1500);await at('door',0,-4);await s('door',1800);await b.close();return}
if(G==='e'){await at('ghost',0,-3);await s('ghost',2000);await ev(()=>room.leave());await p.waitForTimeout(1500);await ev(()=>document.querySelector('#menuB').click());await s('menu',500);await b.close();return}
if(G==='f'){await ev(()=>{game.startStage(7);dispatchEvent(new Event('room-sel'))});await s('rev',2000);await ev(()=>{game.phase='win';dispatchEvent(new Event('room-sel'))});await s('win',1500);await b.close();return}
if(G==='g'){await ev(()=>{const c=game.confirm;game.confirm=function(){this.phase='over';return'fail'}});await at('statue',4.1,-3.9);await p.waitForTimeout(900);await ev(()=>{const b=document.querySelector('#pStation [data-a=confirm]');b.disabled=false;b.click()});
await p.waitForFunction(()=>!document.getElementById('over').hidden,null,{timeout:15000});await s('death',250);await p.waitForSelector('[data-a=again]',{timeout:30000});await s('over',2500)}
await b.close()})().catch(e=>{console.log('FAIL',who,e.message.slice(0,400));process.exit(1)});
