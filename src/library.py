"""Build a local visual index with a direct link to each full-size, metre-scaled GLB."""
from pathlib import Path
import json
b=Path(__file__).resolve().parent.parent
p=b/'Atelier' if (b/'Atelier').exists() else b
catalog=json.loads((p/'Catalog.json').read_text())
groups={'Rooms':['salon','tea-lounge','kitchen','maker-station','island'],
 'Tables':['refectory-table','banquet-table','tea-table','salon-table','cocktail-velvet','cocktail-linen','event-desk'],
 'Seating':['chesterfield','sling-chair','sofa','club-chair','beanbag','barrel-chair','bar-stool','office-chair','quilted-cushion','round-cushion'],
 'Work':['workstation-equipped','workstation-risers','workstation','meeting-table','solo-bench','projector-screen','projector'],
 'Architecture':['arched-window','factory-window','column','tea-silks','woven-pendant','marquee','floor-lamp','high-bay'],
 'Details':['coffee-brewer','taps','tea-service','dragon-tree','palm','ficus','garland','extinguisher']}
labels={'salon':'Salon and dining area','kitchen':'Kitchen and coffee bar','maker-station':'Fabrication bench','island':'Kitchen island','sling-chair':'Ochre sling chair','beanbag':'Low leather chair','sofa':'Charcoal sofa','chesterfield':'Garnet Chesterfield','workstation':'Shared desk','workstation-equipped':'Equipped desk','workstation-risers':'Sit-stand desk','taps':'Twin taps','tea-silks':'Draped silk canopy','marquee':'Brass chandelier','cocktail-velvet':'Velvet cocktail table','cocktail-linen':'Linen cocktail table','high-bay':'High bay pendant','column':'Padded column','garland':'Climbing vine'}
assert {i for g in groups.values() for i in g}==set(catalog)
tiles=[];buttons=[]
for group,files in groups.items():
 buttons.append(f'<button aria-pressed="false">{group}</button>')
 for slug in files:
  m=catalog[slug];x,h,z=m['dimensions_xyz_m'];name=labels.get(slug,slug.replace('-',' ').capitalize())
  assert (p/m['file']).exists() and (p/'Thumbnails'/(slug+'.jpg')).exists()
  tiles.append(f'''<a class="tile" data-category="{group}" download href="{m['file']}" aria-label="Download {name} as GLB"><div><img loading="lazy" src="Thumbnails/{slug}.jpg" alt="{name}" width="584" height="438"></div><span><strong>{name}</strong><b>GLB <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2v14m-6-6 6 6 6-6M3 16v5h18v-5"/></svg></b></span><small>{x:.2f} × {z:.2f} × {h:.2f} m</small></a>''')
body='''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>The Atelier • Model library</title>
<style>
*{box-sizing:border-box}body{font:16px -apple-system,BlinkMacSystemFont,"Helvetica Neue",sans-serif;color:#15212e;background:#fdfdfd;margin:0}header{background:#101a26;color:#f8f8f4;padding:19px 4%;display:flex;gap:2rem;align-items:center}header strong{font-size:22px;letter-spacing:-.6px;display:flex;align-items:center;gap:12px;margin-right:auto}a{text-decoration:none;color:inherit}header a:hover{color:#f8c17a}main{margin:0 auto;padding:0 4% 4%;max-width:2000px}h1{font-weight:540;font-size:clamp(33px,3.5vw,60px);line-height:1.15;letter-spacing:-.046em;margin:44px 0 10px}p{margin:0;color:#515c65;line-height:1.6}nav{display:flex;align-items:center;overflow:auto;padding:12px 0;gap:6px;margin:15px 0}nav button{font:inherit;white-space:nowrap;border:0;background:none;color:#53606d;border-radius:7px;cursor:pointer;padding:9px 14px}button:hover{background:#e8ebec}button[aria-pressed=true]{background:#15212e;color:white}#count{font-size:14px;margin-left:auto;color:#56636f;font-variant-numeric:tabular-nums;padding:0 10px;white-space:nowrap}section{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(265px,100%),1fr));gap:32px 20px}.tile div{overflow:hidden;background:#efedeb;border-radius:6px}.tile img{width:100%;height:auto;display:block;mix-blend-mode:multiply;transition:transform .32s}.tile:hover img{transform:scale(1.06)}.tile span{display:flex;align-items:center;justify-content:space-between;margin:12px 0 6px;gap:9px}.tile strong{font-weight:580;letter-spacing:-.02em}.tile b{display:flex;align-items:center;gap:4px;color:#37566a;font-size:12px;font-weight:580}.tile:hover b{color:#a04929}small{font-size:14px;color:#53606d;font-variant-numeric:tabular-nums}a:focus-visible,button:focus-visible{outline:3px solid #bc521f;outline-offset:2px}
@media(max-width:620px){header{gap:13px;font-size:14px}header strong{font-size:18px;gap:7px}header svg{width:29px}h1{margin-top:28px}nav{margin-top:9px;font-size:14px}section{grid-template-columns:repeat(2,minmax(0,1fr));gap:26px 10px}.tile span{flex-wrap:wrap;font-size:14px}.tile small{font-size:12px}.tile b{display:none}p{font-size:14px}}@media(prefers-reduced-motion:reduce){.tile img{transition:none}}
</style>
<header><strong><svg width="39" height="29" viewBox="0 0 48 32" stroke-width="1.65" stroke="#ffcc86" fill="none" aria-hidden="true"><path d="M2 30V9a6 6 0 0 1 12 0v21M18 30V9a6 6 0 0 1 12 0v21M34 30V9a6 6 0 0 1 12 0v21M2 14h12m4 0h12m4 0h12"/></svg>The Atelier</strong><a href="https://ouiliame.github.io/atelier/">Explore in 3D</a><a href="Plan.svg">Plan</a><a href="Credits.md">Credits</a></header>
<main><h1>Model library</h1><p>Select a model to download its GLB. Dimensions show approximate width, depth and height.</p>
<nav aria-label="Filter by type"><button aria-pressed="true">All</button>''' + ''.join(buttons) + '''<output id="count"></output></nav><section>''' + ''.join(tiles)+'''</section></main><script>
const filters=[...document.querySelectorAll("button")],items=[...document.querySelectorAll(".tile")]
for(const button of filters)button.onclick=()=>{
for(const b of filters)b.setAttribute("aria-pressed",b===button)
for(const card of items)card.hidden=button!==filters[0]&&button.textContent!==card.dataset.category
document.querySelector("#count").textContent=items.filter(i=>!i.hidden).length+" models"
}
filters[0].click()</script></html>'''
(p/'Library.html').write_text(body)
