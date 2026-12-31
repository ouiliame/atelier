"""Vector footprint drawing derived from the saved scene and its spline guides."""
from kit import *
import html
from collections import defaultdict
from mathutils.geometry import convex_hull_2d
bpy.ops.wm.open_mainfile(filepath=str(OUT/'Atelier.blend'))
s=bpy.data.scenes['01 Daylight'];v=[];add=v.append
add('''<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" viewBox="-2 -3.6 53 26.6" width="2120" height="1064">
<title>The Atelier SF • reconstruction plan</title>
<rect x="-2" y="-3.6" width="53" height="26.6" fill="#f7f5ef"/>
<g fill="#202728" font-family="Helvetica,Arial,sans-serif"><text x="0" y="-1.39" font-size="1.12" font-family="Georgia,serif">The Atelier</text><text x="48.98" y="-1.47" text-anchor="end" font-size=".365" letter-spacing=".057">SUITE 700   /   SAN FRANCISCO</text>
<text x="0" y="22.15" font-size=".372">Approximate furniture plan  ·  Service rooms are schematic.</text>
<text x="49" y="22.15" font-size=".37" text-anchor="end">5 m</text>
<path stroke="#202728" stroke-width=".08" d="M42.9 21.84v.36m0-.18h5m0-.18v.36"/></g>
<g transform="translate(0 20.45) scale(1 -1)" stroke-linejoin="round" stroke-width=".016" stroke="#3d4244">''')
def xy(p):return '%.3f,%.3f'%(p[0],p[1])
def start(n):add(f'<g id="{n.replace(" ","_")}" inkscape:groupmode="layer" inkscape:label="{n}">')
def end():add('</g>')
def contour(o,fill):
 pts=[o.matrix_world@Vector(b) for b in o.bound_box]
 ids=convex_hull_2d([p.to_2d() for p in pts])
 if len(ids)>2:add(f'<path d="M{" L".join(xy(pts[i]) for i in ids)}Z" fill="{fill}"><title>{html.escape(o.name)}</title></path>')
for c in sorted(bpy.data.collections,key=lambda c:c.name):
 n=int(c.name[:2])
 if n not in (1,2,3,7,8,9,10,11,12,13,17):continue
 start(c.name)
 for o in c.objects:
  if n==17 and o.type=='CURVE':
   for a in o.data.splines:
    line=' L'.join(xy(p.co) for p in a.points)
    style='stroke="#884623" stroke-width=".011" stroke-dasharray=".16 .11"' if 'axis' in o.name else 'stroke="#212729" stroke-width=".034"'
    add(f'<path d="M{line}" fill="none" {style}/>')
  if o.type!='MESH' or o.matrix_world.translation.z>2.26:continue
  if n==1:contour(o,'#e9e5da' if 'Loop pile' in o.name else '#fdfbf5')
  elif n==2:
   if o.name.startswith(('Masonry pier','Brick apron')):contour(o,'#465353' if 'Masonry' in o.name else '#bfd1d0')
  elif n==3:
   if o.name.startswith(('Shoe','Lower boot')):contour(o,'#33413d')
  elif n==7:
   if o.name.startswith(('Door leaf','Skirt','Full glass','Painted stud wall')):contour(o,'#92b4b9' if 'glass' in o.name else '#c8a076' if 'Door' in o.name else '#384346')
  elif n==13:
   if o.name.startswith(('Compost','Soil')):
    x,y,_=o.matrix_world.translation;add(f'<circle cx="{x}" cy="{y}" r=".285" fill="#80967d"/>')
  else:
   if max(o.dimensions)<.307 or min(o.dimensions[:2])<.127:continue
   mat=o.data.materials[0].name
   contour(o,{'walnut':'#ac8a6e','oak':'#d8b986','velvet':'#a3584f','rug':'#d9a598','coal':'#626261','rose':'#b56358','garnet':'#924032','ochre':'#c0823b','wine':'#8b4937','stone':'#475352','onyx':'#55544e','linen':'#fffdf5','paper':'#f7f4ee'}.get(mat,'#b6b8ac' if n in (8,9) else '#dfceb1'))
 end()
end()
start('Room labels')
for x,y,label in [(9.11,11.83,'STUDIO'),(19.53,17.67,'MAKER'),(24,8.56,'KITCHEN'),(25.04,5.23,'DINING'),(30.36,5.8,'SALON'),(40.23,16.59,'EVENTS'),(45.9,14.99,'TEA LOUNGE'),(40.26,8.28,'LOBBY'),(12.86,1.52,'STAIR'),(35.97,8.13,'HUDDLE')]:
 w=len(label)*.257+.535
 add(f'<rect x="{x-w/2}" y="{20.45-y-.3}" width="{w}" height=".6" rx=".09" fill="#142422"/><text x="{x}" y="{20.45-y+.11}" text-anchor="middle" fill="#fffefa" font-family="Helvetica,Arial,sans-serif" font-weight="500" letter-spacing=".034" font-size=".333">{label}</text>')
end();add('</svg>');(OUT/'Plan.svg').write_text('\n'.join(v))
