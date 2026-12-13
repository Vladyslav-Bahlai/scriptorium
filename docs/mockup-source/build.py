# Макеты «Scriptorium» в стиле Логоториума: HTML -> PNG
import os, re, pathlib
ROOT = pathlib.Path(__file__).parent
NM = ROOT / 'node_modules'
IC = NM / 'lucide-static' / 'icons'

def icon(name, size=22, color='currentColor', sw=1.6):
    s = (IC / f'{name}.svg').read_text()
    s = re.sub(r'<!--.*?-->', '', s, flags=re.S)
    s = re.sub(r'<svg([^>]*?)width="\d+"', lambda m: f'<svg{m.group(1)}width="{size}"', s, count=1)
    s = re.sub(r'<svg([^>]*?)height="\d+"', lambda m: f'<svg{m.group(1)}height="{size}"', s, count=1)
    s = s.replace('stroke="currentColor"', f'stroke="{color}"')
    s = re.sub(r'stroke-width="[\d.]+"', f'stroke-width="{sw}"', s)
    return s.strip()

def ff(family, file, weight, style='normal'):
    p = None
    for sub in ('cyrillic', 'latin'):
        f = NM / '@fontsource' / file / 'files' / f'{file}-{sub}-{weight}-{style}.woff2'
        rng = 'U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116' if sub == 'cyrillic' else 'U+0000-00FF, U+2000-206F, U+2190-21FF, U+2600-27BF'
        yield f"@font-face{{font-family:'{family}';font-weight:{weight};font-style:{style};src:url('{f.as_uri()}') format('woff2');unicode-range:{rng}}}"

fonts = []
for w in (500, 600, 700):
    for st in ('normal', 'italic'):
        fonts += ff('Cormorant', 'cormorant-garamond', w, st)
for w in (400, 500, 600, 700):
    fonts += ff('Lora', 'lora', w)
fonts += ff('Lora', 'lora', 400, 'italic')
for w in (400, 600, 700):
    fonts += ff('NunitoSans', 'nunito-sans', w)
for w in (500, 600):
    fonts += ff('Caveat', 'caveat', w)

LEAF = '''<svg viewBox="0 0 32 32" width="{s}" height="{s}"><defs><linearGradient id="lg{id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f1d892"/><stop offset="1" stop-color="#b48a2c"/></linearGradient></defs>
<path d="M7 25 C6 15 12 7 25 6 C26 18 19 25 9 25 Z" fill="url(#lg{id})" stroke="#7a5a1c" stroke-width=".8"/>
<path d="M8 24 C12 19 16 15 22 10" fill="none" stroke="#7a5a1c" stroke-width="1"/>
<path d="M12 20 L11 16 M15 17 L14.5 13 M18 14 L18.5 11 M12 20 L16 20.5 M15 17 L19 17.2" stroke="#7a5a1c" stroke-width=".6" fill="none"/></svg>'''

def leaf(s=26, i=0):
    return LEAF.format(s=s, id=i)

# цвета листы: фон / кайма
COL = {
    'parchment': ('#fbf0cf', '#dcc58a'), 'sage': ('#e7eed9', '#b7c79a'), 'rose': ('#f7e3de', '#ddb1a6'),
    'lavender': ('#ece6f1', '#c3b5d3'), 'sky': ('#e2ebf2', '#a9bfd2'), 'peach': ('#f9e6d4', '#e0b993'),
    'mint': ('#dfefe5', '#a8cdb6'), 'ivory': ('#fffdf8', '#e3d5b5'),
}

CSS = '''
:root{--paper:#fffdf8;--ivory:#f8f2e6;--ivory2:#efe5d1;--ivory3:#e6d9bd;--ink:#2c2433;--ink-soft:#6c6170;--ink-faint:#9b9099;
--gold:#b48a2c;--gold2:#d9b86a;--goldl:#e8d9b5;--brown:#3e2a1e;--brown2:#5a3d2b;--wine:#7b2d3b;--wine2:#95404f;--accent:#2f4a7a;--accent-soft:#e2e8f3}
*{box-sizing:border-box;margin:0;padding:0}
body{background:#efe6d6;font-family:'NunitoSans',sans-serif;color:var(--ink);padding:40px;display:flex;gap:40px;flex-wrap:wrap}
.phone{width:390px;height:844px;border-radius:52px;background:#1d1510;padding:10px;box-shadow:0 30px 60px rgba(60,40,20,.25);flex:none}
.scr{width:100%;height:100%;border-radius:43px;overflow:hidden;position:relative;background:var(--ivory)}
.scr.tex{background:radial-gradient(circle at 20% 10%,rgba(255,255,255,.6),transparent 40%),radial-gradient(circle at 80% 90%,rgba(220,200,160,.25),transparent 50%),var(--ivory)}
.status{position:relative;z-index:2;height:46px;display:flex;align-items:center;justify-content:space-between;padding:4px 30px 0 34px;font:700 15px 'NunitoSans';color:inherit}
.status .r{display:flex;gap:6px;align-items:center}
.home-ind{position:absolute;bottom:8px;left:50%;transform:translateX(-50%);width:134px;height:5px;border-radius:3px;background:#2c2433;opacity:.85}
/* шапка */
.bar{background:linear-gradient(180deg,var(--brown2),var(--brown));color:#efe6d6;position:relative}
.bar::after{content:'';position:absolute;left:0;right:0;bottom:-1px;height:1px;background:linear-gradient(90deg,transparent,var(--gold) 15%,var(--gold2) 50%,var(--gold) 85%,transparent)}
.bar .flakes{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.bar .flakes i{position:absolute;color:rgba(217,184,106,.22);font-style:normal}
.head{display:flex;align-items:center;padding:6px 14px 14px 18px;gap:10px;position:relative}
.brand{display:flex;align-items:center;gap:9px;flex:1}
.seal{width:36px;height:36px;border-radius:7px;background:linear-gradient(160deg,#6b4630,#3a2618);border:1px solid #b48a2c;box-shadow:inset 0 0 0 2px #3e2a1e,inset 0 0 0 3px rgba(217,184,106,.5),0 2px 4px rgba(0,0,0,.35);display:grid;place-items:center}
.brand b{font:italic 600 30px 'Cormorant';color:var(--gold2);letter-spacing:.3px}
.hbtn{width:40px;height:40px;border-radius:8px;display:grid;place-items:center;color:#e9dfcc}
.hbtn.sync{position:relative}
/* вкладки категорий */
.cats{display:flex;gap:6px;padding:14px 0 4px 16px;overflow:hidden;white-space:nowrap}
.cat{flex:none;padding:7px 14px;border-radius:5px;border:1px solid var(--ivory3);background:var(--paper);font:600 15px 'NunitoSans';color:var(--ink);display:flex;align-items:center;gap:7px}
.cat .d{width:8px;height:8px;border-radius:50%;border:1px solid rgba(0,0,0,.15)}
.cat.on{background:linear-gradient(180deg,var(--brown2),var(--brown));color:#f3e5c2;border-color:var(--gold);box-shadow:inset 0 0 0 1px rgba(217,184,106,.35)}
.cat.on small{color:var(--gold2);font-weight:600}
.sect{display:flex;align-items:center;gap:8px;margin:16px 18px 9px;font:italic 600 19px 'Cormorant';color:#5a4030}
.sect .ln{flex:1;height:1px;background:linear-gradient(90deg,var(--gold2),transparent)}
.sect .orn{color:var(--gold);font-style:normal;font-size:16px}
.grid{display:flex;gap:11px;padding:0 14px}
.colm{flex:1;display:flex;flex-direction:column;gap:11px}
.card{border-radius:6px;padding:13px 13px 11px;position:relative;border:1px solid;box-shadow:inset 0 0 0 2px rgba(255,255,255,.45),0 2px 6px rgba(70,45,20,.09)}
.card h3{font:700 22px/1.05 'Cormorant';color:#2e1f15;margin-bottom:6px;padding-right:18px}
.card p{font:400 14px/1.45 'Lora';color:#3f3428}
.card .meta{display:flex;align-items:center;justify-content:space-between;margin-top:9px;font:italic 500 15px 'Cormorant';color:#7a6650}
.card .pin{position:absolute;top:11px;right:10px}
.tag{font:600 12px 'NunitoSans';color:#6b5233;background:rgba(255,253,248,.75);border:1px solid rgba(180,138,44,.35);border-radius:4px;padding:2px 7px;font-style:normal}
.ci{display:flex;align-items:flex-start;gap:8px;font:400 14px/1.35 'Lora';color:#3f3428;margin:4px 0}
.box{flex:none;width:16px;height:16px;margin-top:1px;border:1.4px solid #9c7f4a;border-radius:3px;background:rgba(255,253,248,.7);display:grid;place-items:center}
.ci.done{color:#a0907a}
.ci.done .box{background:#5a3d2b;border-color:#5a3d2b}
.pic{height:104px;border-radius:4px;margin:2px 0 0;border:3px solid #fffdf8;outline:1px solid #d8c69c;background:linear-gradient(170deg,#f4d6a0 0%,#e9a77a 45%,#b8708a 100%);position:relative;overflow:hidden}
.pic::before{content:'';position:absolute;left:22px;top:18px;width:30px;height:30px;border-radius:50%;background:#fff0c8;opacity:.9}
.pic::after{content:'';position:absolute;left:-10px;right:-10px;bottom:-14px;height:44px;border-radius:50% 50% 0 0;background:#6d4a5a;opacity:.55}
.fab{position:absolute;right:20px;bottom:34px;width:66px;height:66px;border-radius:50%;
 background:radial-gradient(circle at 35% 30%,#b0505f,#7b2d3b 60%,#5c1f2b);display:grid;place-items:center;
 box-shadow:0 6px 16px rgba(92,31,43,.45),inset 0 -3px 6px rgba(0,0,0,.25),inset 0 2px 3px rgba(255,255,255,.2)}
.fab::before{content:'';position:absolute;inset:6px;border-radius:50%;border:1.5px dashed rgba(255,220,200,.35)}
.fab2{position:absolute;right:98px;bottom:42px;width:50px;height:50px;border-radius:10px;background:var(--paper);border:1px solid var(--gold2);outline:1px solid var(--goldl);outline-offset:2px;display:grid;place-items:center;box-shadow:0 4px 10px rgba(70,45,20,.15)}
/* редактор */
.sheet{position:absolute;inset:0;background:#fff2cc}
.sheet.lines{background:repeating-linear-gradient(180deg,transparent 0 31px,rgba(180,138,44,.22) 31px 32px),#fff2cc;background-position:0 12px}
.etop{display:flex;align-items:center;gap:8px;padding:6px 14px}
.eb{width:42px;height:42px;border-radius:8px;background:rgba(255,253,248,.8);border:1px solid var(--goldl);display:grid;place-items:center;color:#4a3222}
.rt{margin-left:auto}
.donebtn{display:flex;align-items:center;gap:7px;height:42px;padding:0 16px;border-radius:8px;background:linear-gradient(180deg,var(--brown2),var(--brown));color:#f0dca8;font:italic 600 21px 'Cormorant';border:1px solid var(--gold);box-shadow:inset 0 0 0 1px rgba(217,184,106,.3),0 3px 8px rgba(62,42,30,.3)}
.etitle{font:700 38px/1.05 'Cormorant';color:#2e1f15;padding:16px 22px 6px}
.emeta{display:flex;gap:6px;padding:0 22px 10px;flex-wrap:wrap}
.chip{display:flex;align-items:center;gap:5px;font:600 13px 'NunitoSans';color:#6b5233;background:rgba(255,253,248,.85);border:1px solid rgba(180,138,44,.4);border-radius:4px;padding:4px 8px}
.ebody{padding:0 22px;font:400 18px/32px 'Lora';color:#2c2433}
.ebody .ci{font:400 18px/32px 'Lora';margin:0;gap:12px;align-items:center;color:#2c2433}
.ebody .ci .box{width:20px;height:20px;border-width:1.6px;margin:0}
.ebody .ci.done{color:#a89470}
.mark{background:linear-gradient(180deg,transparent 18%,rgba(255,214,90,.75) 18%,rgba(255,214,90,.75) 88%,transparent 88%)}
.photo{margin:10px 0 0;height:168px;border:5px solid #fffdf8;outline:1px solid #cdb682;box-shadow:0 4px 10px rgba(70,45,20,.18);background:linear-gradient(180deg,#bcd3e6,#e8eef0 55%,#7d93a8 55%,#5f7690);position:relative;overflow:hidden}
.photo::before{content:'';position:absolute;right:50px;top:22px;width:36px;height:36px;border-radius:50%;background:#fff6df}
.photo::after{content:'';position:absolute;left:-20px;right:120px;bottom:-30px;height:110px;border-radius:50% 50% 0 0;background:#4f6479}
.tools{position:absolute;left:14px;right:14px;bottom:30px;height:62px;border-radius:10px;background:var(--paper);border:1px solid var(--gold2);outline:1px solid var(--goldl);outline-offset:3px;box-shadow:0 8px 22px rgba(70,45,20,.2);display:flex;align-items:center;justify-content:space-around;padding:0 6px;color:#4a3222}
.tools .t{width:44px;height:44px;border-radius:7px;display:grid;place-items:center}
.tools .t.on{background:var(--accent-soft);color:var(--accent);border:1px solid #b9c6de}
.tools .aa{font:700 22px 'Cormorant'}
/* шторка */
.dim{position:absolute;inset:0;background:rgba(40,26,16,.28)}
.bsheet{position:absolute;left:0;right:0;bottom:0;background:linear-gradient(180deg,#fbf6ea,#f3e9d4);border-radius:14px 14px 0 0;box-shadow:0 -10px 30px rgba(40,26,16,.3);overflow:hidden}
.bshead{height:52px;background:linear-gradient(180deg,#4a3222,#3e2a1e);border-bottom:1px solid #b48a2c;display:flex;align-items:center;padding:0 18px;gap:10px;color:#e9cf91;font:italic 600 23px 'Cormorant'}
.bshead .x{margin-left:auto;color:#cbb994}
.bsl{font:italic 600 18px 'Cormorant';color:#5a4030;margin:14px 18px 8px;display:flex;gap:7px;align-items:center}
.bsl::after{content:'';flex:1;height:1px;background:linear-gradient(90deg,var(--gold2),transparent)}
.sw{display:flex;gap:7px;padding:0 18px}
.swc{width:34px;height:34px;border-radius:5px;border:1px solid;box-shadow:inset 0 0 0 2px rgba(255,255,255,.5)}
.swc.on{outline:2px solid var(--brown);outline-offset:2px}
.bgs{display:grid;grid-template-columns:repeat(4,1fr);gap:9px;padding:0 18px}
.bg{height:58px;border-radius:5px;border:1px solid #dcc58a;background:#fff2cc;position:relative;overflow:hidden}
.bg.on{outline:2px solid var(--brown);outline-offset:2px}
.bg span{position:absolute;left:0;right:0;bottom:0;font:600 10.5px 'NunitoSans';color:#6b5233;text-align:center;background:rgba(255,253,248,.85);padding:1px 0}
.fonts{display:grid;grid-template-columns:1fr 1fr;gap:9px;padding:0 18px 40px}
.fnt{height:56px;border-radius:5px;border:1px solid var(--ivory3);background:var(--paper);display:flex;flex-direction:column;justify-content:center;padding:0 12px}
.fnt.on{border-color:var(--gold);box-shadow:inset 0 0 0 1px var(--gold2)}
.fnt b{font-size:22px;line-height:1;color:#2e1f15}
.fnt small{font:600 11px 'NunitoSans';color:var(--ink-soft);margin-top:3px}
/* боковое меню */
.drawer{position:absolute;left:0;top:0;bottom:0;width:318px;background:linear-gradient(180deg,#4a3222,#33221a);color:#efe6d6;box-shadow:10px 0 30px rgba(0,0,0,.35);overflow:hidden}
.drawer::after{content:'';position:absolute;top:0;bottom:0;right:0;width:1px;background:linear-gradient(180deg,transparent,var(--gold) 20%,var(--gold2) 50%,var(--gold) 80%,transparent)}
.dtitle{font:italic 600 34px 'Cormorant';color:var(--gold2);padding:8px 22px 0;display:flex;align-items:center;gap:10px}
.prof{margin:14px 16px 10px;padding:11px 12px;border-radius:6px;background:rgba(255,255,255,.06);border:1px solid rgba(217,184,106,.3);display:flex;gap:11px;align-items:center}
.ava{width:40px;height:40px;border-radius:50%;background:linear-gradient(150deg,#d9b86a,#8f6a26);display:grid;place-items:center;font:700 20px 'Cormorant';color:#3e2a1e}
.prof b{font:600 15px 'NunitoSans';display:block}
.prof small{font:400 12.5px 'NunitoSans';color:#bfae8f;display:flex;align-items:center;gap:5px}
.di{display:flex;align-items:center;gap:13px;padding:10px 22px;font:500 16.5px 'NunitoSans';color:#ece2cf;position:relative}
.di svg{flex:none}
.di.on{background:linear-gradient(90deg,rgba(217,184,106,.2),transparent)}
.di.on::before{content:'';position:absolute;left:0;top:6px;bottom:6px;width:3px;background:var(--gold2)}
.di .n{margin-left:auto;font:600 13px 'NunitoSans';color:#a8977a}
.dsec{font:italic 600 18px 'Cormorant';color:#cfb27a;padding:12px 22px 4px;display:flex;align-items:center;gap:8px}
.dsec::after{content:'';flex:1;height:1px;background:linear-gradient(90deg,rgba(217,184,106,.5),transparent)}
.dot{width:10px;height:10px;border-radius:50%;border:1px solid rgba(255,255,255,.3)}
.swirl{position:absolute;right:-30px;bottom:30px;opacity:.16}
/* страницы-окна */
.pagehead{display:flex;align-items:center;gap:10px;padding:4px 14px 14px 10px}
.pagehead b{font:italic 600 27px 'Cormorant';color:var(--gold2)}
.win{margin:14px 14px 0;background:var(--paper);border:1px solid var(--gold2);outline:1px solid var(--goldl);outline-offset:3px;border-radius:5px;padding:14px 14px 13px;box-shadow:0 4px 14px rgba(70,45,20,.08)}
.win h4{font:700 23px/1.1 'Cormorant';color:#2e1f15;display:flex;align-items:center;gap:9px}
.win p.d{font:400 13.5px/1.4 'NunitoSans';color:var(--ink-soft);margin:5px 0 0}
.prog{height:8px;border-radius:4px;background:var(--ivory2);margin:12px 0 6px;overflow:hidden;border:1px solid var(--ivory3)}
.prog i{display:block;height:100%;width:62%;background:linear-gradient(90deg,#b48a2c,#e0c27a)}
.pl{display:flex;justify-content:space-between;font:600 12.5px 'NunitoSans';color:#6b5233}
.row{display:flex;align-items:center;justify-content:space-between;padding:10px 0 0;font:500 15px 'NunitoSans';color:var(--ink)}
.row small{display:block;font:400 12.5px 'NunitoSans';color:var(--ink-soft)}
.tg{width:44px;height:26px;border-radius:13px;background:var(--ivory3);position:relative;flex:none;border:1px solid #d4c39d}
.tg::after{content:'';position:absolute;top:2px;left:2px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25)}
.tg.on{background:linear-gradient(180deg,#5a3d2b,#3e2a1e);border-color:var(--gold)}
.tg.on::after{left:20px;background:radial-gradient(circle at 40% 35%,#f4dfa4,#c79a3c)}
.btn{display:inline-flex;align-items:center;gap:7px;height:38px;padding:0 14px;border-radius:6px;font:600 14px 'NunitoSans';border:1px solid var(--ivory3);background:var(--paper);color:var(--ink)}
.btn.main{background:linear-gradient(180deg,var(--brown2),var(--brown));color:#f0dca8;border-color:var(--gold)}
.btns{display:flex;gap:8px;margin-top:12px}
.url{margin-top:10px;display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:5px;background:var(--ivory);border:1px dashed var(--gold2);font:600 12.5px monospace;color:#5a4030}
.url span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ok{color:#4f7a52}
/* виджеты */
.wall{position:absolute;inset:0;background:linear-gradient(165deg,#5b4a63 0%,#8c6d78 35%,#c99c86 70%,#e6c39a 100%)}
.wall.and{background:linear-gradient(170deg,#30404d 0%,#4e6670 45%,#90a39a 100%)}
.wg{position:absolute;border-radius:22px;overflow:hidden;box-shadow:0 8px 20px rgba(0,0,0,.25)}
.wlabel{position:absolute;font:600 12px 'NunitoSans';color:#fff;text-align:center;text-shadow:0 1px 2px rgba(0,0,0,.4)}
.appi{position:absolute;width:62px;height:62px;border-radius:15px}
'''

def status(color='#2c2433'):
    return f'''<div class="status" style="color:{color}"><span>22:14</span><span class="r">
<svg width="18" height="12"><rect x="0" y="8" width="3" height="4" fill="{color}"/><rect x="5" y="5" width="3" height="7" fill="{color}"/><rect x="10" y="2" width="3" height="10" fill="{color}"/><rect x="15" y="0" width="3" height="12" fill="{color}"/></svg>
<svg width="26" height="13"><rect x=".5" y=".5" width="22" height="12" rx="3.5" fill="none" stroke="{color}"/><rect x="2.5" y="2.5" width="16" height="8" rx="2" fill="{color}"/><rect x="23.5" y="4" width="2" height="5" rx="1" fill="{color}"/></svg></span></div>'''

def flakes(n=14, seed=3):
    import random
    r = random.Random(seed)
    out = []
    for _ in range(n):
        out.append(f'<i style="left:{r.randint(0,380)}px;top:{r.randint(0,110)}px;font-size:{r.choice([7,8,9,11,13])}px">{r.choice(["✻","•","❄","·","✦"])}</i>')
    return '<div class="flakes">' + ''.join(out) + '</div>'

def card(color, inner, extra=''):
    bg, bd = COL[color]
    return f'<div class="card" style="background:{bg};border-color:{bd};{extra}">{inner}</div>'

def ci(text, done=False, big=False):
    chk = icon('check', 18 if big else 12, '#fffdf8', 2.6) if done else ''
    return f'<div class="ci{" done" if done else ""}"><span class="box">{chk}</span><span>{text}</span></div>'

PIN = icon('pin', 16, '#9c7f4a', 1.8)

# ---------- 1. Главная ----------
home = f'''<div class="phone" id="home"><div class="scr tex">
<div class="bar">{flakes()}{status('#efe6d6')}
<div class="head"><div class="brand"><div class="seal">{leaf(26,1)}</div><b>Scriptorium</b></div>
<div class="hbtn sync">{icon('cloud-check',23,'#a9cf9a',1.7)}</div><div class="hbtn">{icon('search',22,'#e9dfcc')}</div><div class="hbtn">{icon('menu',23,'#e9dfcc')}</div></div></div>
<div class="cats"><div class="cat on">Все <small>128</small></div><div class="cat"><span class="d" style="background:#b7c79a"></span>Покупки</div><div class="cat"><span class="d" style="background:#c3b5d3"></span>Идеи</div><div class="cat"><span class="d" style="background:#e0b993"></span>Сказки</div></div>
<div class="sect"><span class="orn">❦</span>Закреплённые<span class="ln"></span></div>
<div class="grid"><div class="colm">
{card('parchment', f'<span class="pin">{PIN}</span><h3>К Новому году</h3>' + ci('Гирлянда на окно', True) + ci('Мандарины, 2 кг') + ci('Подарок маме') + ci('Открытки') + f'<div class="meta"><span>сегодня</span><span class="tag" style="display:flex;gap:4px;align-items:center">{icon("bell",12,"#6b5233",2)} 18:00</span></div>')}
</div><div class="colm">
{card('lavender', f'<span class="pin">{PIN}</span><h3>Идея для сказки</h3><p>Снеговик, который боится весны, ищет волшебника, чтобы остаться до лета…</p><div class="meta"><span>вчера</span><span class="tag">Сказки</span></div>')}
</div></div>
<div class="sect"><span class="orn">❦</span>Все заметки<span class="ln"></span></div>
<div class="grid"><div class="colm">
{card('sage', '<h3>Тренировка</h3>' + ci('Эспандер 3×15', True) + ci('Планка 1 мин', True) + ci('Растяжка') + '<div class="meta"><span>10 декабря</span></div>')}
{card('ivory', '<h3>Словарик</h3><p>Оный, чета, кутить, степенный, светоч, рьяный, внемли, кроткий, окстись…</p>' + f'<div class="meta"><span>8 декабря</span>{icon("mic",15,"#9c7f4a",1.8)}</div>')}
</div><div class="colm">
{card('sky', '<h3>Закат во Львове</h3><div class="pic"></div>' + f'<div class="meta"><span>9 декабря</span>{icon("image",15,"#7a8ea3",1.8)}</div>')}
{card('rose', f'<h3 style="display:flex;gap:7px;align-items:center">{icon("lock",17,"#8a5a50",2)} Личное</h3><p style="font-style:italic;color:#a0857c">Заметка скрыта</p><div class="meta"><span>5 декабря</span></div>')}
</div></div>
<div class="fab2">{icon('list-checks',24,'#5a3d2b',1.8)}</div>
<div class="fab">{icon('feather',30,'#ffe9d6',1.7)}</div>
<div class="home-ind"></div></div></div>'''

# ---------- 2. Редактор ----------
editor = f'''<div class="phone" id="editor"><div class="scr"><div class="sheet"></div>
<div style="position:relative">{status()}
<div class="etop"><div class="eb">{icon('chevron-left',24,'#4a3222',2)}</div><div style="width:10px"></div><div class="eb">{icon('undo-2',21,'#4a3222')}</div><div class="eb" style="opacity:.5">{icon('redo-2',21,'#4a3222')}</div><div class="eb">{icon('pin',20,'#9c6a1c',1.9)}</div>
<div class="rt"><div class="donebtn">{icon('check',19,'#f0dca8',2.2)}Готово</div></div></div>
<div class="etitle">К Новому году</div>
<div class="emeta"><span class="chip">{icon('folder',13,'#6b5233',2)}Дом</span><span class="chip" style="font-weight:400">13 декабря, 22:14</span><span class="chip">{icon('bell',13,'#6b5233',2)}сегодня 18:00</span></div>
<div class="ebody">Что ещё <span class="mark">нужно успеть</span> до праздника:
{ci('Гирлянда на окно', True, True)}{ci('Мандарины, 2 кг', big=True)}{ci('Подарок маме — <b>краски</b>', big=True)}{ci('Открытки друзьям', big=True)}
Ёлку собирать по нашим правилам: сначала нижний ярус, потом расправить ветки.
<div class="photo"></div></div></div>
<div class="tools"><div class="t aa">Aa</div><div class="t on">{icon('list-checks',23,'#2f4a7a',1.8)}</div><div class="t">{icon('image',22,'#4a3222')}</div><div class="t">{icon('mic',22,'#4a3222')}</div><div class="t">{icon('palette',22,'#4a3222')}</div><div class="t">{icon('bell',22,'#4a3222')}</div><div class="t">{icon('ellipsis',22,'#4a3222')}</div></div>
<div class="home-ind"></div></div></div>'''

# ---------- 3. Оформление ----------
def bgtile(name, css, on=False):
    return f'<div class="bg{" on" if on else ""}" style="{css}"><span>{name}</span></div>'
SNOW = "background:radial-gradient(circle,#c9b37a 1.2px,transparent 1.6px) 0 0/14px 14px,#fff2cc"
style = f'''<div class="phone" id="style"><div class="scr"><div class="sheet"></div>
<div style="position:relative">{status()}
<div class="etop"><div class="eb">{icon('chevron-left',24,'#4a3222',2)}</div><div class="rt"><div class="donebtn">{icon('check',19,'#f0dca8',2.2)}Готово</div></div></div>
<div class="etitle">К Новому году</div>
<div class="ebody">Что ещё <span class="mark">нужно успеть</span> до праздника:{ci('Гирлянда на окно', True, True)}{ci('Мандарины, 2 кг', big=True)}</div></div>
<div class="dim"></div>
<div class="bsheet"><div class="bshead"><span style="font-style:normal;color:#b48a2c">❦</span>Оформление листа<span class="x">{icon('check',22,'#e9cf91',2)}</span></div>
<div class="bsl">Цвет листа</div>
<div class="sw">''' + ''.join(f'<div class="swc{" on" if k=="parchment" else ""}" style="background:{v[0]};border-color:{v[1]}"></div>' for k, v in COL.items()) + f'''</div>
<div class="bsl">Фон</div><div class="bgs">
{bgtile('Чистый','background:#fff2cc',True)}
{bgtile('Линейка','background:repeating-linear-gradient(180deg,transparent 0 9px,rgba(180,138,44,.35) 9px 10px),#fff2cc')}
{bgtile('Клетка','background:linear-gradient(90deg,rgba(180,138,44,.28) 1px,transparent 1px) 0 0/10px 10px,linear-gradient(180deg,rgba(180,138,44,.28) 1px,transparent 1px) 0 0/10px 10px,#fff2cc')}
{bgtile('Точки',SNOW)}
{bgtile('Листья','background:#fff2cc;background-image:url(&quot;data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2724%27 height=%2724%27%3E%3Cpath d=%27M4 18C4 10 9 5 18 5C18 13 13 18 5 18Z%27 fill=%27none%27 stroke=%27%23b7a061%27 stroke-width=%271%27/%3E%3C/svg%3E&quot;)')}
{bgtile('Снежинки','background:#eef2f4;font-size:0', False).replace('<span>','<em style="position:absolute;inset:0;color:#a9bfd2;font:14px serif;letter-spacing:6px;line-height:16px;padding:2px 4px;font-style:normal">✻ ❄ ✻ ❄ ✻ ❄ ✻ ❄</em><span>')}
{bgtile('Звёзды','background:#2f3550', False).replace('<span>','<em style="position:absolute;inset:0;color:#e8d9b5;font:10px serif;letter-spacing:7px;line-height:13px;padding:3px 4px;font-style:normal">✦ · ✧ · ✦ · ✧ · ✦ · ✧</em><span>')}
{bgtile('Акварель','background:radial-gradient(circle at 30% 30%,rgba(196,170,214,.7),transparent 55%),radial-gradient(circle at 75% 70%,rgba(240,190,150,.7),transparent 55%),#fbf3e6')}
</div>
<div class="bsl">Шрифт</div><div class="fonts">
<div class="fnt on"><b style="font-family:Lora;font-size:19px">Книжный</b><small>для чтения</small></div>
<div class="fnt"><b style="font-family:Cormorant;font-weight:700">Старинный</b><small>как в Логоториуме</small></div>
<div class="fnt"><b style="font-family:Caveat;font-weight:600;font-size:26px">Рукописный</b><small>как от руки</small></div>
<div class="fnt"><b style="font-family:NunitoSans;font-weight:600;font-size:18px">Простой</b><small>без засечек</small></div>
</div></div><div class="home-ind"></div></div></div>'''

# ---------- 4. Боковое меню ----------
SWIRL = '<svg class="swirl" width="260" height="260" viewBox="0 0 260 260"><path d="M240 250 C140 240 60 180 70 110 C78 60 130 40 160 70 C185 95 165 130 135 120 C115 113 118 90 135 88" fill="none" stroke="#d9b86a" stroke-width="3"/><path d="M200 230 C150 200 130 170 140 150" fill="none" stroke="#d9b86a" stroke-width="2"/><circle cx="135" cy="88" r="5" fill="#d9b86a"/></svg>'
def di(ic, text, n='', on=False, color='#d9c9a6'):
    return f'<div class="di{" on" if on else ""}">{icon(ic,20,color,1.7)}{text}<span class="n">{n}</span></div>'
def dcat(c, text, n):
    return f'<div class="di"><span class="dot" style="background:{c};margin:0 5px"></span>{text}<span class="n">{n}</span></div>'
drawer = f'''<div class="phone" id="drawer"><div class="scr tex" style="filter:none">
<div style="position:absolute;inset:0;opacity:.55;filter:blur(1px)">{home.split('<div class="scr tex">',1)[1].rsplit('</div></div>',1)[0]}</div>
<div class="dim" style="background:rgba(30,20,12,.45)"></div>
<div class="drawer">{SWIRL}{status('#efe6d6')}
<div class="dtitle"><div class="seal">{leaf(26,2)}</div>Scriptorium</div>
<div class="prof"><div class="ava">В</div><div><b>Влад</b><small>{icon('cloud-check',13,'#a9cf9a',2)} всё в Google Drive · 22:13</small></div></div>
{di('notebook-pen','Все заметки','128',True,'#e9cf91')}{di('pin','Закреплённые','4')}{di('bell','Напоминания','2')}{di('calendar','Календарь','скоро')}
<div class="dsec">Категории</div>
{dcat('#b7c79a','Покупки',12)}{dcat('#c3b5d3','Идеи',31)}{dcat('#e0b993','Сказки',18)}{dcat('#a9bfd2','Дом',9)}
<div class="di" style="color:#cfb27a">{icon('plus',20,'#cfb27a',1.8)}Новая категория</div>
<div class="dsec">Прочее</div>
{di('trash-2','Корзина','3')}{di('archive','Импорт и экспорт')}{di('sparkles','Claude','','', '#9fb6e0')}{di('settings','Настройки')}
</div><div class="home-ind" style="background:#efe6d6"></div></div></div>'''

# ---------- 5. Импорт ----------
def tg(on):
    return f'<span class="tg{" on" if on else ""}"></span>'
pagebar = lambda title: f'''<div class="bar">{flakes(10,7)}{status('#efe6d6')}<div class="pagehead"><div class="hbtn">{icon('chevron-left',26,'#e9dfcc',2)}</div><b>{title}</b></div></div>'''
imp = f'''<div class="phone" id="import"><div class="scr tex">{pagebar('Импорт и экспорт')}
<div class="win"><h4>{icon('upload',22,'#9c7f4a',1.7)}Импорт</h4><p class="d">Выберите любые файлы: бэкап Easy Notes, .txt, .md — приложение само разберётся, что это.</p>
<div class="btns"><span class="btn main">{icon('upload',16,'#f0dca8',1.9)}Выбрать файлы</span></div>
<div class="prog"><i></i></div><div class="pl"><span>easynotes_202612112314.backup</span><span>466 из 749</span></div>
<div class="row"><span>Заметки из корзины<small>19 штук</small></span>{tg(False)}</div>
<div class="row"><span>Скрытые заметки<small>2 штуки, останутся скрытыми</small></span>{tg(True)}</div></div>
<div class="win"><h4>{icon('inbox',22,'#9c7f4a',1.7)}Входящие в Google Drive</h4>
<div class="row"><span>Забирать файлы из папки<small>Scriptorium / inbox</small></span>{tg(True)}</div></div>
<div class="win"><h4>{icon('download',22,'#9c7f4a',1.7)}Сохранить всё</h4><p class="d">Копия и так лежит в Drive. Здесь — архивом или одной страницей.</p>
<div class="btns"><span class="btn main">{icon('file-archive',16,'#f0dca8',1.9)}ZIP-архив</span><span class="btn">{icon('globe',16,'#4a3222',1.9)}HTML-страница</span></div></div>
<div class="home-ind"></div></div></div>'''

# ---------- 6. Настройки ----------
sett = f'''<div class="phone" id="settings"><div class="scr tex">{pagebar('Настройки')}
<div class="win"><h4>{icon('cloud-check',22,'#4f7a52',1.8)}Google Drive</h4>
<div class="row"><span>vlad@gmail.com<small class="ok">всё сохранено · 22:13</small></span><span class="btn" style="height:32px">Выйти</span></div>
<div class="row"><span>Синхронизировать автоматически</span>{tg(True)}</div>
<div class="btns"><span class="btn main">{icon('refresh-cw',15,'#f0dca8',2)}Синхронизировать сейчас</span></div></div>
<div class="win"><h4>{icon('sparkles',22,'#3d5f99',1.8)}Claude</h4><p class="d">Адрес коннектора для claude.ai</p>
<div class="url"><span>https://scriptorium-mcp.vlad.workers.dev/mcp</span>{icon('copy',16,'#5a4030',1.8)}</div>
<div class="row"><span>Разрешить Claude править<small>последнее обращение: сегодня, 21:40</small></span>{tg(True)}</div>
<div class="row"><span>Показывать Claude скрытые</span>{tg(False)}</div></div>
<div class="win"><h4>{icon('palette',22,'#9c7f4a',1.7)}Вид и защита</h4>
<div class="row"><span>Тема<small>светлая · тёмная · как в системе</small></span><span class="tag">светлая</span></div>
<div class="row"><span>Отпечаток для скрытых заметок</span>{tg(True)}</div></div>
<div class="home-ind"></div></div></div>'''

# ---------- 7. Виджеты ----------
def wsticker(w, h, x, y):
    return f'''<div class="wg" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;background:#fbf0cf;border:1px solid #dcc58a;padding:12px 13px">
<div style="font:700 19px/1 Cormorant;color:#2e1f15;margin-bottom:6px">К Новому году</div>
{ci('Гирлянда', True)}{ci('Мандарины')}{ci('Подарок маме')}</div>'''
def wquick(x, y, s=158):
    b = lambda ic: f'<div style="width:{s//2-18}px;height:{s//2-18}px;border-radius:12px;background:rgba(255,253,248,.1);border:1px solid rgba(217,184,106,.4);display:grid;place-items:center">{ic}</div>'
    return f'''<div class="wg" style="left:{x}px;top:{y}px;width:{s}px;height:{s}px;background:linear-gradient(180deg,#5a3d2b,#3e2a1e);border:1px solid #b48a2c;padding:12px;display:grid;grid-template-columns:1fr 1fr;gap:8px;place-items:center">
<div style="width:{s//2-18}px;height:{s//2-18}px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#b0505f,#7b2d3b 60%,#5c1f2b);display:grid;place-items:center">{icon('feather',24,'#ffe9d6',1.8)}</div>
{b(icon('list-checks',24,'#e9cf91',1.8))}{b(icon('mic',24,'#e9cf91',1.8))}{b(leaf(30,9))}</div>'''
def wpinned(x, y, w, h, n=2):
    items = [('К Новому году', 'parchment', 'Мандарины, подарок маме'), ('Идея для сказки', 'lavender', 'Снеговик, который боится весны…'), ('Покупки', 'sage', 'Хлеб, сыр, яблоки'), ('Словарик', 'ivory', 'Оный, чета, кутить…')][:n]
    cells = ''.join(f'<div style="flex:1;min-width:{(w-40)//2}px;background:{COL[c][0]};border:1px solid {COL[c][1]};border-radius:6px;padding:8px 9px"><div style="font:700 16px/1 Cormorant;color:#2e1f15">{t}</div><div style="font:12px/1.3 Lora;color:#5a4a38;margin-top:4px">{s}</div></div>' for t, c, s in items)
    return f'''<div class="wg" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;background:#fbf6ea;border:1px solid #d9b86a;padding:10px 12px">
<div style="display:flex;align-items:center;gap:6px;font:italic 600 17px Cormorant;color:#5a4030;margin-bottom:7px">{leaf(16,8)}Закреплённые<span style="flex:1;height:1px;background:linear-gradient(90deg,#d9b86a,transparent)"></span></div>
<div style="display:flex;gap:8px;flex-wrap:wrap">{cells}</div></div>'''
apps = ''.join(f'<div class="appi" style="left:{28+i%4*86}px;top:{560+i//4*96}px;background:{c}"></div>' for i, c in enumerate(['#e9e3dc', '#6aa0d8', '#7ac08a', '#f0b45a', '#e57a6c', '#b9a0d8', '#5f6f7f', '#d8c69c']))
wios = f'''<div class="phone" id="widgets-ios"><div class="scr"><div class="wall"></div>{status('#fff')}
{wsticker(158,158,28,70)}<div class="wlabel" style="left:28px;top:233px;width:158px">Scriptorium</div>
{wquick(204,70)}<div class="wlabel" style="left:204px;top:233px;width:158px">Scriptorium</div>
{wpinned(28,268,334,150)}<div class="wlabel" style="left:28px;top:423px;width:334px">Scriptorium</div>
{apps}<div class="home-ind" style="background:#fff"></div></div></div>'''
wand = f'''<div class="phone" id="widgets-android"><div class="scr"><div class="wall and"></div>{status('#fff')}
{wsticker(170,186,22,70).replace('border-radius:22px','border-radius:18px')}
{wquick(206,70,150).replace('border-radius:22px','border-radius:18px')}
{wpinned(22,276,346,214,4).replace('border-radius:22px','border-radius:18px')}
{apps.replace('border-radius:15px','border-radius:50%')}<div class="home-ind" style="background:#fff"></div></div></div>'''

html = f'''<!doctype html><html><head><meta charset="utf-8"><style>{''.join(fonts)}{CSS}
.appi{{border-radius:15px}}</style></head><body>
{home}{editor}{style}{drawer}{imp}{sett}{wios}{wand}</body></html>'''
(ROOT / 'mock.html').write_text(html, encoding='utf-8')
print('ok', len(html))
