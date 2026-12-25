from pathlib import Path
from html import escape
import json, shutil, sys
out=Path(__file__).resolve().parents[1]
src=out/'_src'
if len(sys.argv)>1:
    root=Path(sys.argv[1])
    p=root/'polka'
    shutil.copyfile(p/'icons/128.png',out/'polka.png')
    for image in ['cycling','ca-banff','ski','ca-quebec']:
        shutil.copyfile(p/'covers'/(image+'.webp'),out/(image+'.webp'))
    for tag in ['', '.de','.ru']:
        name='preview'+tag+'.png'
        shutil.copyfile(root/'docs'/name,out/name)
    log=json.loads((p/'changes.json').read_text(encoding='utf8'))
    (src/'changes.json').write_text(json.dumps(dict(list(log.items())[:3]),ensure_ascii=False),encoding='utf8')
log=json.loads((src/'changes.json').read_text(encoding='utf8'))
langs={'ru':'Русский','en':'English','de':'Deutsch','fr':'Français','it':'Italiano','es':'Español','zh':'中文'}
copy=[line.split('|') for line in (src/'copy.txt').read_text(encoding='utf8').splitlines()]
assert all(len(x)==7 for x in copy)
git='https://github.com/The-User-Of-The-Universe/polka'
chrome='https://chromewebstore.google.com/detail/polka-new-tab-bookmarks/ddehfnejjmnjlnkchaghichgfbjejbap'
ff='https://addons.mozilla.org/firefox/addon/polka-new-tab-bookmarks/'
def route(lang,page):
    return ('' if lang=='en' else lang+'/')+page+'.html'
privacy=json.loads((src/'privacy.json').read_text(encoding='utf8'))
assert privacy.keys()==langs.keys()
for i,lang in enumerate(langs):
    info=list(map(escape,privacy[lang]))
    info[3]=info[3].replace("\n","</p><p>").replace("Polka Helper",'<a href="https://the-user-of-the-universe.github.io/polka/helper/">Polka Helper</a>')
    assert len(info)==17
    name='Полка' if lang=='ru' else 'Polka'
    t=[escape(row[[1,0,2,3,4,5,6][i]]) for row in copy]
    b='' if lang=='en' else '../'
    for page,title in [('index',t[3]),('privacy',t[2]),('terms',t[28]),('changes',t[25])]:
        dest=out/route(lang,page)
        dest.parent.mkdir(exist_ok=True)
        switch=''.join(f'<a href="{b}{route(k,page)}" hreflang="{k}" lang="{k}">{langs[k]}</a>' for k in ("en","de","fr","it","es","ru","zh"))
        brand=f'<a class="brand" href="index.html"><img src="{b}polka.png" alt="" width="36" height="36">{name}</a>'
        html=f"""<!doctype html>
<html lang="{lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{name} · {title}</title><meta name="description" content="{t[6] if page=='index' else title}">
<link rel="icon" href="{b}polka.png"><link rel="stylesheet" href="{b}site.css"><script defer src="{b}site.js"></script></head>
<body><header>{brand}<nav><a href="index.html#features">{t[0]}</a><a href="index.html#guide">{t[1]}</a><a href="changes.html">{t[25]}</a><a href="privacy.html">{t[2]}</a></nav>
<details class="lang"><summary aria-label="{t[34]}"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.5" ry="10"/><path d="M2 12h20"/></svg>{langs[lang]} ▾</summary><div>{switch}</div></details></header><main>"""
        if page=='index':
            preview='preview'+('.'+lang if lang in ['ru','de'] else '')+'.png'
            html+=f"""<section class="hero">
<img class="view" src="{b}cycling.webp" alt="" fetchpriority="high">
<div class="intro"><h1>{t[4]} <em>{t[5]}</em></h1><p>{t[6]}</p>
<div class="buttons"><a class="primary" href="{chrome}"><svg width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4"/><path d="M12 8h9M8.5 14L4 6M15.5 14l-4.5 8"/></svg>{t[7]}</a><a href="{ff}">Firefox ↗</a><a href="{git}">GitHub ↗</a></div><small>{t[8]}</small></div>
<div class="switch" data-ch="{t[9]}" data-ca="{t[10]}"><span aria-live="polite">{t[9]} · 1 / 4</span><button aria-label="{t[11]} ←">←</button><button aria-label="{t[11]} →">→</button></div></section>
<section class="split" id="features"><div><h2>{t[12]}</h2>"""
            for j in [13,15,17]:
                html+=f'<div class="feature"><span>0{(j-11)//2}</span><div><h3>{t[j]}</h3><p>{t[j+1]}</p></div></div>'
            html+=f"""</div><a class="shot" href="{b}{preview}"><img loading="lazy" width="1240" height="800" src="{b}{preview}" alt="Polka · {t[13]}"></a></section>
<section id="guide"><h2>{t[1]}</h2><div>"""
            title,*steps=json.loads((src/'files.json').read_text(encoding='utf8'))[lang]
            html+=f'<details id="files"><summary>{escape(title)}</summary>'+''.join('<p>'+escape(text)+'</p>' for text in steps)+f'<p><a href="https://the-user-of-the-universe.github.io/polka/helper/">Polka Helper ↗</a> · DOCX, XLSX, PPTX, PDF, TXT, ODT, ODS, ODP, PNG, JPG, JPEG, WebP</p></details>'
            for j in [19,23,21]:
                label='Google Calendar · '+t[j] if j==21 else t[j]
                html+=f'<details><summary>{label}</summary><p>{t[j+1]}</p></details>'
            html+='</div></section>'
        else:
            html+=f'<article><a href="index.html">← {name}</a><h1>{title}</h1>'
            if page=='changes':
                for v,entry in log.items():
                    rows=''.join('<li>'+escape(row[i])+'</li>' for key in ['features','fixes'] for row in entry.get(key,[]) if row[i])
                    html+=f'<h2><a href="{git}/releases/tag/v{v}">v{v} ↗</a></h2><ul>{rows}</ul>'
                html+=f'<a href="{git}/releases">{t[33]} ↗</a>'
            elif page=='privacy':
                html+=f"""<p>{t[30]}</p>
<h2>{info[0]}</h2><p>{info[1]}</p><p><a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub Pages ↗</a></p>
<h2>{info[13]}</h2><p>{info[14]}</p><p>{info[15]}</p><p>{info[16]}</p>
<h2>{info[11]}</h2><p>{info[12]}</p>
<h2>{info[2]}</h2><p>{info[3]}</p>
<h2>{info[4]}</h2><p>{info[5]}</p><p>{info[6]}</p>
<h2>{info[7]}</h2><p>{info[8]}</p><p>{info[9]}</p>
<h2>Google Calendar</h2><p>{info[10]}</p><p>{t[31]}</p><p><a href="mailto:mactepflomactep2000@gmail.com">mactepflomactep2000@gmail.com</a></p>
<p><a href="https://myaccount.google.com/connections">{t[32]} ↗</a> · <a href="https://developers.google.com/terms/api-services-user-data-policy">Google Limited Use ↗</a></p>
<h2>{t[2]}</h2><p><a href="{git}/blob/main/docs/STORE-PRIVACY.md">Chrome Web Store (EN) ↗</a> · <a href="{git}/blob/main/PRIVACY.md">GitHub (EN) ↗</a></p>"""
            else:
                html+=f'<p>{t[29]}</p><a href="privacy.html">{t[2]}</a>'
            html+=f'<h2>{t[26]}</h2><a href="{git}/issues">GitHub Issues ↗</a></article>'
        html+=f"""</main><footer>{brand}<a href="privacy.html">{t[2]}</a><a href="terms.html">{t[28]}</a><a href="changes.html">{t[25]}</a><a href="{git}/issues">{t[26]} ↗</a><a href="https://ko-fi.com/tuotu">{t[27]} ↗</a></footer></body></html>"""
        dest.write_text(html,encoding='utf8')
