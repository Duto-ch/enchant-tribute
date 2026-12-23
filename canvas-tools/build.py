import json,re,os,base64,hashlib,html,urllib.parse as U,io,sys
from PIL import Image
H=os.path.dirname(os.path.abspath(__file__))+'/';G='/home/user/enchant-tribute/game/'
os.makedirs(H+'out/project',exist_ok=True);os.makedirs(H+'img',exist_ok=True)
MAP=json.load(open(H+'map.json')) if os.path.exists(H+'map.json') else {}
SCR=[('title','시작'),('tut','튜토리얼'),('room','방 안'),('altar','부여 제단'),('tribute','상납함'),('shelf','보관 선반'),('bench','시약 탁자'),('door','봉인된 문'),('ghost','유령 상인'),('rev','계시'),('menu','메뉴'),('death','죽음'),('over','게임 오버'),('win','해방')]
SZ={'pc':(1488,837),'ph':(390,844)}
need={}
def blob(fn): need[fn]=1; return MAP.get(fn,'/img/'+fn)
def save(im,name=None):
    b=io.BytesIO();im.save(b,'PNG',optimize=True);b=b.getvalue();fn=(name or hashlib.md5(b).hexdigest()[:10])+'.png';open(H+'img/'+fn,'wb').write(b);return fn
VH='/_blob/9a599387453cc2308019d3e2edc9006e';VL='/_blob/dd618961cf9bf48e0a7800f5948ad016'
FONT="@font-face{font-family:VHS;src:url(%s) format('woff2'),url(https://cdn.jsdelivr.net/npm/@kfonts/neodgm@0.5.0/neodgm.woff2) format('woff2')}\n@font-face{font-family:VHS;src:url(%s) format('woff2'),url(https://cdn.jsdelivr.net/npm/@fontsource/vt323@5.2.7/files/vt323-latin-400-normal.woff2) format('woff2');unicode-range:U+0020-007E,U+00B7,U+00D7}"%(VH,VL)
def rng():   # the game's own unicode-range, so the digits come from the same font
    s=open(G+'play.css').read()+open(G+'index.html').read();m=re.search(r'@font-face\{font-family:VHS[^}]*vt323[^}]*\}',s,re.I);return m and re.search(r'unicode-range:([^;}]*)',m[0])
m=rng()
if m: FONT=re.sub(r'unicode-range:[^}]*',lambda _: 'unicode-range:'+m[1],FONT)
css=open(G+'eclipse.css').read()
SV={k:re.sub(r'^<svg ','<svg aria-hidden="true" ',U.unquote(re.search(r'--%s:url\("data:image/svg\+xml,([^"]*)"'%k,css)[1]).replace("'",'"').replace(' xmlns="http://www.w3.org/2000/svg"','')) for k in('sun','c1','c2','c3','c4')}
SV={k:re.sub(r'<rect([^>]*)/>',r'<rect\1></rect>',re.sub(r'<path([^>]*)/>',r'<path\1></path>',v)) for k,v in SV.items()}
def at(k,pos): return SV[k].replace('<svg ',f'<svg style="position: absolute; {pos}" ',1)
RIM='linear-gradient(#ff9a55, #b5383f 24%, #6e1226)'
ab='position: absolute; '
FRAME=f'''<div style="{ab}left: 12px; right: 12px; top: 17px; bottom: 3px; background: #220812"></div>
<div style="{ab}left: 3px; right: 3px; top: 26px; bottom: 12px; background: #220812"></div>
<div style="{ab}left: 12px; right: 12px; top: 14px; height: 3px; background: #ff9a55"></div>
<div style="{ab}left: 12px; right: 12px; bottom: 0; height: 3px; background: #6e1226"></div>
<div style="{ab}left: 0; top: 26px; bottom: 12px; width: 3px; background: {RIM}"></div>
<div style="{ab}right: 0; top: 26px; bottom: 12px; width: 3px; background: {RIM}"></div>
{at('c1','left: 0; top: 14px')}{at('c2','right: 0; top: 14px')}{at('c3','left: 0; bottom: 0')}{at('c4','right: 0; bottom: 0')}
{at('sun','left: calc(50% - 16px); top: 0')}'''
NOTCH='polygon('+re.search(r'--notch:polygon\(([^;]*)\);',css)[1]+')'
def btn(a,b): return f'<div style="{ab}left: 0; top: 0; right: 0; bottom: 0; clip-path: {NOTCH}; background: {b}"><div style="{ab}left: 3px; top: 3px; right: 3px; bottom: 3px; background: {a}"></div></div>'
# the look of each skin comes from the game's computed styles, found below
# two layers with one colour each, so a person recolours a frame in two clicks: the line, then the face
CLIP='clip-path: polygon(8px 0px,8px 4px,4px 4px,4px 8px,0px 8px,0px calc(100% - 8px),4px calc(100% - 8px),4px calc(100% - 4px),8px calc(100% - 4px),8px 100%,calc(100% - 8px) 100%,calc(100% - 8px) calc(100% - 4px),calc(100% - 4px) calc(100% - 4px),calc(100% - 4px) calc(100% - 8px),100% calc(100% - 8px),100% 8px,calc(100% - 4px) 8px,calc(100% - 4px) 4px,calc(100% - 8px) 4px,calc(100% - 8px) 0px)'
def two(t): return (f'<div data-name="테두리" style="{ab}left: 0; right: 0; top: {t}px; bottom: 0; background: linear-gradient(#ff9a55 12px, #b5383f 24%, #6e1226); {CLIP}"></div>\n'
    f'<div data-name="바탕" style="{ab}left: 3px; right: 3px; top: {t+3}px; bottom: 3px; background: #220812; {CLIP}"></div>')
RING=FRAME[FRAME.index('\n<svg aria-hidden="true" style="position: absolute; left: calc'):] if '\n<svg aria-hidden="true" style="position: absolute; left: calc' in FRAME else '\n'+FRAME.rsplit('\n',1)[1]
SK={'Frame':('창 틀',400,200,two(14)+RING),'FrameFlat':('창 틀 · 고리 없음',400,200,two(0))}
def px(v): 
    v=round(v,1); return (str(int(v)) if v==int(v) else str(v))+'px'
def col(c):
    def f(m):
        a=[float(x) for x in m[1].split(',')]; h='#%02x%02x%02x'%tuple(int(x) for x in a[:3]); return h if len(a)<4 or a[3]==1 else h+'%02x'%round(a[3]*255)
    return re.sub(r'rgba?\(([^)]*)\)',f,c)
def shadow(s): return ', '.join(x for x in re.split(r', (?=#)',col(s)) if not re.match(r'#[0-9a-f]{6}00 ',x)).replace(' 0px',' 0')
def pstyle(p):
    o=''
    if 'bc' in p:o+=f"background: {col(p['bc'])}; "
    if 'bi' in p and 'url(' not in p['bi']:o+=f"background: {col(p['bi'])}; "
    if 'sh' in p:
        x=shadow(p['sh']); o+=f"box-shadow: {x}; " if x else ''
    if 'bimg' in p:return o
    b=[p.get('b'+s) for s in('Top','Right','Bottom','Left')]
    if any(b): o+='box-sizing: border-box; '
    if all(b) and len(set(b))==1:o+=f'border: {col(b[0])}; '
    else:
        for s,v in zip(('top','right','bottom','left'),b):
            if v:o+=f'border-{s}: {col(v)}; '
    return o
def skin(n):
    p=n.get('paint')
    if not p: return None
    if n.get('frame') or p.get('bi','').startswith('url("data:image/svg'): return 'Frame' if p['bp'].startswith('50% 0px, 0px 14px') else 'FrameFlat'
    if n.get('btn')=='main': return 'BtnMain'
    if n.get('btn')=='dark':
        if 'clip' in str(n.get('cls')): return None
        if n['al']=='pressed' : return None
        if col(p.get('bi','')).startswith('linear-gradient(#ffb27a'): return 'BtnOn'
        return 'BtnDark' if 'bi' in p else None
    s=p.get('sh','')
    if p.get('bc')=='rgb(38, 8, 18)' and '4px 0px 0px 0px inset' in s: return 'Row'
    if p.get('bc')=='rgb(10, 2, 4)' and 'rgb(181, 56, 63)' in s: return 'SlotFull'
    if p.get('bc')=='rgb(10, 2, 4)' and 'rgb(90, 22, 40)' in s: return 'SlotEmpty'
    if p.get('bc')=='rgb(28, 5, 12)' and n['tag']=='DIV' and n.get('cls')=='cell': return 'Cell'
    return None
def imp(name,w=None,h=None,**a):
    return f'<dc-import name="{name}" '+''.join(f'{k}="{v}" ' for k,v in a.items())+f'hint-size="{w or "100%"},{h or "100%"}"></dc-import>'
def esc(t): return html.escape(t,quote=False)
BASE={'fs':None}
def tstyle(s,base=None,al=True):
    o=''
    if not base or base['fs']!=s['fs']:o+=f"font-size: {s['fs']}; "
    if not base or base['co']!=s['co']:o+=f"color: {col(s['co'])}; "
    if 'Fell' in s['ff'] and (not base or base['ff']!=s['ff']):o+="font-family: 'IM Fell English SC', Fell, serif; "
    if s['ls']!='normal' and (not base or base['ls']!=s['ls']):o+=f"letter-spacing: {s['ls']}; "
    t='none' if s['ts']=='none' else shadow(s['ts'])
    if not base or base['ts']!=s['ts']:o+=f"text-shadow: {t or 'none'}; "
    return o
def runs(k,base):
    o=''
    for x in k:
        if 't' in x:o+=esc(x['t'])
        elif 'br' in x:o+='<br>'
        else:
            st=tstyle(x['s'],base)+(f"margin-left: {x['ml']}; " if x['ml']!='0px' else '')+(f"margin-right: {x['mr']}; " if x['mr']!='0px' else '')
            i=runs(x['k'],x['s']); o+=f'<span style="{st.strip()}">{i}</span>' if st else i
    return o
def text(n,ox,oy):
    t=n['text'];s=t['s'];lh=float(s['lh'][:-2]) if s['lh']!='normal' else float(s['fs'][:-2])*1.2
    r=t['r'];L=max(1,round(r[3]/lh)); hgt=L*lh
    y=n['r'][1] if abs(n['r'][3]-hgt)<1.5 and n['tag']!='#t' else r[1]+r[3]/2-hgt/2
    x,w=t['cr'];al=s['ta'] if s['ta'] in('center','right') else 'left'
    if n['tag']=='#t' or w<r[2]: x,w=r[0],r[2]
    sty=ab+f'left: {px(x-ox)}; top: {px(y-oy)}; width: {px(w+(1 if al=="left" else 0))}; line-height: {px(lh)}; '+(f'text-align: {al}; ' if al!='left' else '')+('white-space: nowrap; ' if L==1 else 'text-wrap: balance; ' if t.get('bal') else '')+tstyle(s)
    return f'<div style="{sty.strip()}">{runs(t["k"],s).strip()}</div>'
COMP={}   # name -> (label,w,h,markup)
CID={'menuB':'Gear','gConsS':'Belt','tAct':'Interact'}
LBL={'Gear':'설정 단추','Belt':'소모품 줄','Interact':'상호작용 단추','Back':'돌아가기 단추'}
def gone(n): return n['tag']=='H1' or (n.get('id')=='hMain' and TITLE) or 'gone' in str(n.get('cls','')).split() or n.get('id')in('pLog','pGhost','bubble')
TITLE=False
def kids(n,ox,oy,I,who): return ''.join(node(k,ox,oy,I,who) for k in sorted(n['kids'],key=lambda k:n.get('id')=='gItem' and k.get('cls')=='gHead'))
def node(n,ox,oy,I,who):
    if gone(n):return ''
    r=n['r'];pos=ab+f'left: {px(r[0]-ox)}; top: {px(r[1]-oy)}; width: {px(r[2])}; height: {px(r[3])}; '
    op=f"opacity: {float(n['op']):g}; " if n.get('op') and float(n['op'])<1 else ''
    i=n.get('id','')
    if i=='hMain': return hud(n,ox,oy,I,who,pos,op)
    cn=CID.get(i) or ('Back' if i=='act' and 'back' in str(n.get('cls')) else None)
    if cn and not n.get('_in'):
        n['_in']=1; m=node(dict(n,op=None),r[0],r[1],I,who); nm=cn+who.capitalize()
        if cn=='Belt' and not any(k['kids'] for k in n['kids']): return node(dict(n),ox,oy,I,who)
        if nm not in COMP: COMP[nm]=(LBL[cn]+(' · PC' if who=='pc' else ' · 폰'),r[2],r[3],m)
        if COMP[nm][3]==m: return f'<div style="{(pos+op).strip()}">{imp(nm,px(r[2]),px(r[3]))}</div>\n'
        print('differs',nm,cur)
    if n.get('img') is not None:
        fn=I[n['img']]; return f'<img src="{blob(fn)}" alt="" style="{(pos+op).strip()}{" filter: "+col(n["fi"])+";" if n.get("fi","none")!="none" else ""} image-rendering: pixelated">\n'
    if n.get('svg'):
        s=re.sub(r'\s(width|height|style|class)="[^"]*"','',re.match(r'<svg[^>]*>',n['svg'])[0]); s=s[:-1]+f' style="{pos}color: {col(n["co"])}">'
        return s+re.sub(r'<(path|rect|circle)([^>]*)/>',r'<\1\2></\1>',n['svg'][n['svg'].index('>')+1:])+'\n'
    if n.get('form'):
        if n['form']=='range':
            f=(float(n['val'])-float(n['min'] or 0))/(float(n['max'] or 100)-float(n['min'] or 0));cy=r[3]/2
            return f'<div role="img" aria-label="{n["al"]} {n["val"]}" style="{pos.strip()}"><div style="{ab}left: 0; right: 0; top: {px(cy-5)}; height: 10px; box-sizing: border-box; background: #140306; border: 2px solid #000; box-shadow: inset 0 0 0 2px #6a1c30"></div><div style="{ab}left: {px(f*(r[2]-14))}; top: {px(cy-11)}; width: 14px; height: 22px; box-sizing: border-box; background: #ff9a6a; border: 2px solid #000; box-shadow: inset 2px 2px 0 #ffc2cf, inset -2px -2px 0 #b8304e"></div></div>\n'
        return f'<div style="{(pos+pstyle(n["paint"])).strip()}"><div style="{ab}left: 10px; top: 0; line-height: {px(r[3]-4)}; white-space: nowrap; {tstyle(n["s"]).strip()}">{esc(n["lab"])}</div><svg aria-hidden="true" viewBox="0 0 10 6" style="{ab}right: 10px; top: {px(r[3]/2-5)}; width: 10px; height: 6px"><path d="M0 0h10L5 6z" fill="#f6e6dc"></path></svg></div>\n'
    if r[2]<40 and skin(n)=='Frame': return kids(n,ox,oy,I,who)
    sk=skin(n);p=n.get('paint');tag='button' if n['tag']=='BUTTON' else 'div'
    if not p and not op and not n.get('clip') and not n.get('_in') and tag=='div':
        if n.get('text'): return text(n,ox,oy)+'\n'
        return kids(n,ox,oy,I,who)
    if p and 'bimg' in p and set(p)<={'bimg','bBottom'}:   # a heading with its line of fire
        ln=f'<div style="{ab}left: {px(r[0]-ox)}; top: {px(r[1]+r[3]-2-oy)}; width: {px(r[2])}; height: 2px; background: {col(p["bimg"])}"></div>\n'
        return (text(n,ox,oy)+'\n' if n.get('text') else kids(n,ox,oy,I,who))+ln
    st=pos+op;inner='';bx=by=0
    if n.get('clip'):st+='overflow: hidden; '
    if tag=='button':st+='padding: 0; border: 0; background: none; font-family: inherit; text-align: left; '
    if sk:
        a={}
        if sk=='Row': a['accent']=col(re.search(r'(rgb\([^)]*\)) 4px 0px 0px 0px inset',p['sh'])[1])
        if sk=='Row':
            q=[k for k in n['kids'] if k['tag']=='B' and k.get('text') and re.match(r'T\d',k['text']['k'][0].get('t',''))]
            if q: a['accent']=col(q[0]['text']['s']['co'])
        SK.setdefault(sk,None); inner=imp(sk,**a)
        if sk=='SlotFull' and 'sun.png' in p.get('bi',''): inner+=f'<img src="{blob("sun.png")}" alt="" style="{ab}left: {px(r[2]/2-36)}; top: {px(r[3]/2-36)}; width: 72px; height: 72px; image-rendering: pixelated">'
    elif p:
        if tag=='button':st=st.replace('border: 0; background: none; ','')
        st+=pstyle(p); bx,by=(n['bw'] if any(k.startswith('bL') or k=='bTop' for k in p) else (0,0))
        if tag=='button' and 'border' not in st: st+='border: 0; '
        if n.get('cp'):st+=f"clip-path: {n['cp']}; "
    if n.get('text'):
        t=n['text']
        if abs((t['r'][0]+t['r'][2]/2)-(r[0]+r[2]/2))<2 and abs((t['r'][1]+t['r'][3]/2)-(r[1]+r[3]/2))<5:
            s=t['s'];dy=round((t['r'][1]+t['r'][3]/2)-(r[1]+r[3]/2),1)
            inner+=f'<div style="{ab}left: 0; top: {px(dy)}; width: 100%; height: 100%; box-sizing: border-box; padding: 0 {px(max(0,(r[2]-t["cr"][1])/2-1))}; display: flex; flex-direction: column; justify-content: center; text-align: center; text-wrap: balance; line-height: {s["lh"]}; {tstyle(s).strip()}"><div>{runs(t["k"],s).strip()}</div></div>'
        else: inner+=text(n,r[0]+bx,r[1]+by)
    elif p and p.get('bc')=='rgb(255, 224, 176)': inner+=f'<div style="{ab}left: 5px; top: 5px; width: 8px; height: 8px; background: #0a0206"></div>'
    else: inner+='\n'+kids(n,r[0]+bx,r[1]+by,I,who)
    lab=f' aria-label="{html.escape(n["al"])}"' if n.get('al') and tag=='button' else ''
    return f'<{tag}{lab} style="{st.strip()}">{inner}</{tag}>\n'
def mark(n,m=False):
    m=m or n.get('id')=='pModal'
    if m and n.get('text'): n['text']['bal']=1
    for k in n['kids']: mark(k,m)
    return n
def allt(n):
    o=[n] if n.get('text') else []
    for k in n['kids']:o+=allt(k)
    return o
def hud(n,ox,oy,I,who,pos,op):
    r=n['r'];ts=[t for t in allt(n)];g=[k for k in n['kids'] if k.get('id')=='gSeals'][0]['kids']
    word=lambda t:''.join(x.get('t','') or ''.join(y.get('t','') for y in x.get('k',[])) for x in t['text']['k'])
    now=next((i for i,k in enumerate(g) if k['paint'] and k['paint']['bc']=='rgb(255, 224, 176)'),len(g));nm='Hud'+who.capitalize()
    def side(t,hole):
        u=[x for x in t['text']['k'] if 's' in x]; hole+=runs(u[-1:],t['text']['s']) if hole in('{{gold}}','{{goal}}') else ''
        s=t['text']['s'];lh=float(s['lh'][:-2]);q=t['text']['r'];right=q[0]+q[2]/2>r[0]+r[2]/2;y=q[1]+q[3]/2-lh/2-r[1]
        h=(f'right: {px(r[0]+r[2]-q[0]-q[2])}' if right else f'left: {px(q[0]-r[0])}')
        return f'<div style="{ab}{h}; top: {px(y)}; line-height: {px(lh)}; white-space: nowrap; {tstyle(s).strip()}">{hole}</div>'
    if len(ts)==5:
        o=imp('Frame')+'\n'+side(ts[0],'스테이지')+side(ts[1],'{{stage}}')+side(ts[2],'{{gold}}')+side(ts[3],'목표')+side(ts[4],'{{goal}}')
        c=[(k['r'][0]+k['r'][2]/2-r[0]) for k in g];y=g[0]['r'][1]+g[0]['r'][3]/2-r[1]
        step=(c[-1]-c[0])/19;D='polygon(25% 0, 75% 0, 75% 25%, 100% 25%, 100% 75%, 75% 75%, 75% 100%, 25% 100%, 25% 75%, 0 75%, 0 25%, 25% 25%)'
        if g[0].get('cp'): D=g[0]['cp']
        o+=f'\n<div role="img" aria-label="봉인 20개" style="{ab}left: {px(c[0]-9)}; top: {px(y-9)}; width: {px(c[-1]-c[0]+18)}; height: 18px"><sc-for list="{{{{seals}}}}" as="s" hint-placeholder-count="20"><div style="{ab}left: {{{{s.x}}}}; top: {{{{s.y}}}}; width: {{{{s.d}}}}; height: {{{{s.d}}}}; background: {{{{s.c}}}}; clip-path: {D}"><div style="{ab}left: 5px; top: 5px; width: 8px; height: 8px; background: {{{{s.i}}}}"></div></div></sc-for></div>'
        logic=f"const n = Number(this.props.now ?? 6); return {{ stage: this.props.stage ?? '6 / 20', gold: this.props.gold ?? '6,400', goal: this.props.goal ?? '6.61만', seals: Array.from({{ length: 20 }}, (_, i) => {{ const on = i === n - 1; return {{ x: (i * {step:.2f} + (on ? 0 : 3)) + 'px', y: on ? '0px' : '3px', d: on ? '18px' : '12px', i: on ? '#0a0206' : 'transparent', c: on ? '#ffe0b0' : i < n - 1 ? '#e8743c' : '#6a2832' }}; }}) }};"
        extra=[k for k in g[now]['kids']] if now<20 else []
        props={"stage":{"editor":"text","default":"6 / 20"},"gold":{"editor":"text","default":"6,400"},"goal":{"editor":"text","default":"6.61만"},"now":{"editor":"int","default":6,"min":1,"max":20}}
        sig=(o,)
        if nm not in COMP: COMP[nm]=('위쪽 정보창'+(' · PC' if who=='pc' else ' · 폰'),r[2],r[3],o,logic,props)
        if COMP[nm][3]==o or True:
            v=[word(t) for t in ts]
            return f'<div style="{(pos+op).strip()}">{imp(nm,px(r[2]),px(r[3]),stage=v[1],gold=v[2][:-1],goal=v[4][:-1],now=now+1)}</div>\n'
    return f'<div style="{(pos+op).strip()}">{imp("Frame")}\n{kids(n,r[0],r[1],I,who)}</div>\n'
def doc(title,w,h,body,logic='return {};',props=None,fell=False,root=''):
    p=json.dumps(dict(props or {},**{'$preview':{'width':round(w),'height':round(h)}}),ensure_ascii=False).replace('&','&amp;').replace("'",'&#39;')
    f='<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IM+Fell+English+SC&amp;display=swap">\n' if fell else ''
    return f'''<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
{f}<style>
{FONT}
body{{margin:0}}
</style>
</helmet>
{body}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{p}'>
class Component extends DCLogic {{
renderVals() {{ {logic} }}
}}
</script>
</body>
</html>
'''
RT="font-family: VHS, VT323, monospace; color: #f6e6dc; word-break: keep-all; "
OUT={};BD={};raws={}
for who in('pc','ph'):
    W,Hh=SZ[who]
    for k,lab in SCR:
        TITLE=k=='title';cur=k
        d=json.load(open(f'{H}raw/{who}_{k}.json'));I={}
        for a,b in d['imgs'].items(): I[a]=save(Image.open(io.BytesIO(base64.b64decode(b.split(',')[1]))))
        bg=Image.open(f'{H}raw/{who}_{k}.bg.png').convert('RGB').crop((0,0,W,Hh))
        if who=='pc' and k!='title':
            s=bg.resize((496,279),0)
            if list(s.resize((W,Hh),0).getdata())==list(bg.getdata()): bg=s
            else: print('not whole px',k)
        roots=d['root'];body=''
        def pull(ns):
            r=[]
            for n in ns:
                if n.get('id')=='over' : r.append(n);
                else: r+=pull(n['kids'])
            return r
        late=pull(roots)
        def drop(n): n['kids']=[drop(x) for x in n['kids'] if x.get('id')!='over']; return n
        for n in roots: body+=node(mark(drop(n)),0,0,I,who)
        for n in late: body+=node(n,0,0,I,who)
        fn=(who.upper()+'-'+k)+'.dc.html'
        img=f'<img data-locked alt="{lab} 배경" src="{blob(save(bg,"bg_"+who+"_"+k))}" style="{ab}left: 0; top: 0; width: {W}px; height: {Hh}px; image-rendering: pixelated">'
        OUT[fn]=doc(lab,W,Hh,f'<div style="position: relative; width: {W}px; height: {Hh}px; overflow: hidden; background: #000; {RT.strip()}">\n{img}\n{body}</div>',fell='Fell' in body)
        BD[fn]=dict(w=W,h=Hh,title=lab,page=who)
# skins: the values are the game's computed ones
def look(sel):
    for who in('pc','ph'):
        for k,_ in SCR:
            def f(n):
                if skin(n)==sel and not n.get('dis'): return n
                for x in n['kids']:
                    y=f(x)
                    if y:return y
            for n in json.load(open(f'{H}raw/{who}_{k}.json'))['root']:
                y=f(n)
                if y:return y
NAMES={'BtnMain':('밝은 단추',240,56),'BtnDark':('붉은 단추',240,52),'BtnOn':('켜진 단추',120,44),'Row':('목록 칸',372,44),'SlotFull':('찬 슬롯',80,80),'SlotEmpty':('빈 슬롯',80,80),'Cell':('서랍 칸',52,52)}
for k,(lab,w,h) in NAMES.items():
    n=look(k);p=n['paint']
    if k.startswith('Btn'):
        a=re.split(r', (?=linear-gradient)',p['bi']);m=btn(col(a[0]),col(a[1]))
        if 'sh' in p: print('btn shadow',k,p['sh'])
    else:
        q=dict(p);q.pop('bi',None);m=pstyle(q)
        if k=='Row': m=re.sub(r'(#\w+)( 4px 0 0 0 inset)',r'{{accent}}\2',m)
        m=f'<div style="{ab}left: 0; top: 0; right: 0; bottom: 0; {m.strip()}"></div>'
    SK[k]=(lab,w,h,m)
x=0;y=0;notes={};CB=[]
for k,(lab,w,h,m) in SK.items():
    acc=k=='Row'
    b=f'<div style="position: absolute; left: 0; top: 0; width: 100%; height: 100%">\n{m}\n</div>'
    OUT[k+'.dc.html']=doc(lab,w,h,b,"return { accent: this.props.accent ?? '#8a2530' };" if acc else 'return {};',{"accent":{"editor":"color","default":"#8a2530"}} if acc else None);CB.append((k,lab,w,h,0))
for k,c in COMP.items():
    OUT[k+'.dc.html']=doc(c[0],c[1],c[2],f'<div style="position: absolute; left: 0; top: 0; width: {px(c[1])}; height: {px(c[2])}; {RT.strip()}">\n{c[3]}\n</div>',*(c[4:] if len(c)>4 else ()));CB.append((k,c[0],c[1],c[2],1))
json.dump(dict(OUT=OUT,BD=BD,CB=CB),open(H+'out/all.json','w'),ensure_ascii=False)
for k,v in OUT.items(): open(H+'out/project/'+k,'w').write(v)
print(len(OUT),'files',sum(map(len,OUT.values()))//1024,'KB; images',len(need),sum(os.path.getsize(H+'img/'+f) for f in need if os.path.exists(H+'img/'+f))//1024,'KB'); print([c[0] for c in CB]); json.dump(sorted(need),open(H+'need.json','w'))

# ---------- the canvas: a page for the PC, one for phones, one for the shared parts
ROWS=[('시작과 방 안',['title','tut','room','menu']),('가까이 본 곳',['altar','tribute','shelf','bench','door','ghost']),('스테이지 사이와 끝',['rev','death','over','win'])]
B={};order=[];N={}
for who in('pc','ph'):
    W,Hh=SZ[who];y=0
    for i,(t,ks) in enumerate(ROWS):
        N[f'{who}-{i}']=dict(kind='title1',text=t,x=0,y=y-370,maxW=len(ks)*(W+80)-80,page=who)
        for j,k in enumerate(ks):
            fn=(who.upper()+'-'+k)+'.dc.html'
            B[fn]=dict(x=j*(W+80),y=y,w=W,h=Hh,title=dict(SCR)[k],page=who);order.append(fn)
        y+=Hh+440
x=y=0
def row(items,y):
    x=0
    for k,lab,w,h,_ in items:
        B[k+'.dc.html']=dict(x=round(x),y=y,w=max(40,round(w)),h=max(40,round(h)),title=lab,page='parts');order.append(k+'.dc.html');x+=max(w,300)+80
    return x
g=[[c for c in CB if not c[4]],[c for c in CB if c[4] and c[0].endswith('Pc')],[c for c in CB if c[4] and c[0].endswith('Ph')]]
y=0
for i,(t,c) in enumerate(zip(('모양 부품','PC 공용 묶음','폰 공용 묶음'),g)):
    w=row(c,y);N[f'parts-{i}']=dict(kind='title1',text=t,x=0,y=y-230,maxW=1600,page='parts');y+=620
G1='고치는 법\n\n1. 글자는 두 번 눌러 바로 고칩니다.\n2. 창을 옮기면 안의 글자도 함께 움직입니다.\n3. 창 틀, 단추, 슬롯의 모양과 색은 [부품] 페이지에서 고칩니다. 한 번 고치면 PC와 폰의 모든 화면이 같이 바뀝니다.\n4. 방 배경은 잠가 두었습니다. 바꾸려면 오른쪽 클릭으로 잠금을 풉니다.'
G2='이 페이지의 부품은 모든 화면이 함께 씁니다.\n\n모양 부품: 색, 테두리, 모서리를 고치면 그 부품을 쓰는 창과 단추가 전부 바뀝니다.\n\n공용 묶음: 정보창, 소모품 줄, 돌아가기처럼 여러 화면에 똑같이 나오는 것입니다. 정보창의 스테이지와 금액만 화면마다 따로 정합니다.'
N['help-pc']=dict(text=G1,x=-620,y=0,w=520,size='m',fill='orange',page='pc');N['help-ph']=dict(N['help-pc'],page='ph',x=-620);N['help-parts']=dict(text=G2,x=-620,y=0,w=520,size='m',fill='orange',page='parts')
old=json.load(open('/tmp/claude-0/s/946049088068/scratchpad/claude-0/a/00000000-0000-0000-0000-000000000000/scratchpad/artifact-files/95cc1dd6-c41d-4687-9e6e-3b6a6710cbba/project/canvas.json'))
new=dict(old,boards=B,order=order,notes=N,pages=[dict(id='pc',name='PC'),dict(id='ph',name='폰'),dict(id='parts',name='부품')],launch={'view':'canvas','page':'pc'});new.pop('noteOrder',None)
json.dump(new,open(H+'out/project/canvas.json','w'),ensure_ascii=False,indent=1)
json.dump([k for k in old['boards'] if k not in B],open(H+'remove.json','w'))
print('boards',len(B),'remove',len(old['boards']))
