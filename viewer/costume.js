// Atelier wardrobe. Segments use joint-local metres, with +Z toward the toes.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const {PI,sin,cos,abs,pow,exp,min,max}=Math
const TAU=2*PI
const mix=(a,b,t)=>a+(b-a)*t
const sat=x=>max(0,min(1,x))
const bell=x=>exp(-x*x)
const smooth=x=>sat(x)**2*(3-2*sat(x))
const signpow=(x,p)=>Math.sign(x)*abs(x)**p
const texCache=new Map()

// Yarn-dyed patterns baked to ordinary glTF-compatible RGBA texture maps.
function textile(type){
  if(texCache.has(type))return texCache.get(type)
  const n=256, pixels=new Uint8Array(4*n*n)
  const bands=t=>{
    t=abs(t-.5)
    if(t<.026)return [226,224,198]
    if(t<.051)return [99,112,123]
    if(t<.105)return [22,30,44]
    if(t<.120)return [197,193,168]
    if(t<.158)return [84,98,113]
    if(t<.26)return [37,50,69]
    if(t<.311)return [59,77,99]
    if(t<.351)return [148,158,160]
    if(t<.379)return [31,40,57]
    if(t<.396)return [232,222,193]
    return [31,46,64]
  }
  let seed=8496
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    const noise=seed/4294967296-.5
    const u=i/n,v=j/n,diag=(i+j)%4, twill=diag<2
    const a=bands(u),b=bands(v)
    let dye
    if(type==='plaid')dye=a.map((c,k)=>mix(c,b[k],twill?.19:.81))
    else if(type==='print'){
      const r=Math.hypot((u-.5)*1.2,v-.5),theta=Math.atan2(v-.5,u-.5)
      const petal=sat(.12-abs(r-.28-.12*sin(theta*5)))
      dye=petal>.085||abs(r-.1)<.017?[198,145,69]:petal>0?[33,129,130]:[21,32,38]
    }else{
      const grain=type==='denim' ? (twill?14:-16)+sin(i*3.04)*5+noise*30
                                : (twill?6:-7)+noise*20
      dye=[232+grain,232+grain,232+grain]
    }
    for(let k=0;k<3;k++)pixels[(j*n+i)*4+k]=max(0,min(255,dye[k]+noise*14))
    pixels[(j*n+i)*4+3]=255
  }
  const tex=new T.DataTexture(pixels,n,n,T.RGBAFormat)
  tex.name='Atelier / '+type
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.magFilter=T.LinearFilter
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  tex.generateMipmaps=true
  tex.needsUpdate=true
  texCache.set(type,tex)
  return tex
}

// Horizontal tailoring sections listed from hem to shoulder.
// Each row is [height, half width, half depth, forward shift, lateral shift].
function sample(rows,{power=.95,fold=0,phase=0,crease=[],tailor}={}){
  const lo=rows[0][0],hi=rows.at(-1)[0]
  const surface=(a,y,offset=0)=>{
    let i=0
    while(i<rows.length-2 && y>rows[i+1][0])i++
    const B=rows[i],C=rows[i+1],A=rows[i-1]||B,D=rows[i+2]||C
    const h=C[0]-B[0],t=sat((y-B[0])/h)
    const curve=k=>{
      const b=B[k]||0,c=C[k]||0
      const m=(c-(A[k]||0))*h/(C[0]-A[0])
      const n=((D[k]||0)-b)*h/(D[0]-B[0])
      return mix(b,c,t*t*(3-2*t))+t*(1-t)*(m*(1-t)-n*t)
    }
    const s=sin(a),c=cos(a)
    let d=0
    if(fold){
      const longitudinal=.41*sin(8*a+3*y+phase)+.18*cos(15*a-7*y)+.14*sin(21*a+6*y)
      const diagonal=.27*sin(72*y+3.7*s+phase+sin(a*2-19*y))+.16*sin(135*y-4*c+2*s+phase)
      d=fold*(longitudinal+diagonal)
      for(const [height,tilt,strength] of crease){
        const x=(y-height-tilt*sin(a+phase)-.006*cos(3*a+phase))/.012
        d+=strength*(.73+.26*sin(3*a+height*56))*(bell(x)-.68*bell(x-1.28))
      }
      d*=smooth((y-lo)/.021)*smooth((hi-y)/.026)
    }
    const x=curve(4)+(curve(1)+d+offset)*signpow(s,power)
    const z=curve(3)+(curve(2)+d+offset)*signpow(c,power)
    return tailor?tailor(x,y,z,a):[x,y,z]
  }
  return Object.assign(surface,{lo,hi})
}

function surfaceGrid(f,nu,nv,uv,wrap=false,caps=false){
  const positions=[],indices=[],coords=[]
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
    const u=i/nu,v=j/nv
    positions.push(...f(u,v))
    coords.push(...uv(u,v))
    if(i<nu&&j<nv){
      const k=i+j*(nu+1),l=k+nu+1
      indices.push(k,k+1,l+1,k,l+1,l)
    }
  }
  if(caps){
    const top=nv*(nu+1)
    for(let i=1;i<nu-1;i++)indices.push(0,i+1,i,top,top+i,top+i+1)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(coords,2))
  g.setIndex(indices)
  g.computeVertexNormals()
  if(wrap){
    const normal=g.attributes.normal, a=new T.Vector3(),b=new T.Vector3()
    for(let j=0;j<=nv;j++){
      const k=j*(nu+1)
      a.fromBufferAttribute(normal,k).add(b.fromBufferAttribute(normal,k+nu)).normalize()
      normal.setXYZ(k,a.x,a.y,a.z)
      normal.setXYZ(k+nu,a.x,a.y,a.z)
    }
  }
  return g
}

export function costume(kind){
  if(!['jacket','plaid'].includes(kind))throw new Error('Choose jacket or plaid')
  const j=kind==='jacket'
  const mat=(name,color,roughness=.7,pattern,metalness=0)=>{
    const m=new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide})
    m.name=kind+' / '+name
    if(pattern)m.map=textile(pattern)
    return m
  }
  const skin=mat('Skin',j?0xd9a378:0xcd8c67,.63)
  const black=mat('Charcoal rib',0x1d1e21,.78,'rib')
  const upper=j?mat('Black ripstop',0x242329,.51,'weave'):mat('Indigo flannel',0xffffff,.88,'plaid')
  const lower=j?mat('Cargo twill',0x2a292a,.79,'denim'):mat('Stonewashed denim',0x465f7c,.79,'denim')
  const piping=mat('Topstitch',j?0x736e65:0xa7a193,.77)
  const detail=mat('Seam shade',j?0x171719:0x304257,.85)
  const silver=mat('Snap',0xbab8ae,.38,null,.52)
  const salt=mat('Bone',0xf1ece0,.65)
  const yellow=mat('Golden lining',0xffbd15,.42,'weave')
  const tee=mat('Printed shirt',0xffffff,.7,'print')
  const chevron=mat('Reflective bands',0xb9b7ad,.38)
  const sneaker=mat('Trainer knit',j?0xe2dfd3:0x7f817e,.82,'weave')
  const welt=mat('Overlay',j?0xbab7ae:0x575b60,.42)
  const heel=mat('Heel tab',j?0xdc6441:0x42464a,.62)
  const darkSock=mat('Sock',0x252631,.85,'rib')

  function part(name,draw){
    const bins=new Map()
    const put=(m,g)=>{
      if(!bins.has(m))bins.set(m,[])
      bins.get(m).push(g)
    }
    const body=(material,rows,opt={})=>{
      const {around=24,along=rows.length*2,repeat=3,tile=.128}=opt
      const surf=sample(rows,opt)
      const end=opt.capSeam??surf.hi
      const main=surfaceGrid((u,v)=>surf((u-.5)*TAU,mix(surf.lo,end,v)),around,along,
          (u,v)=>[(u-.5)*repeat+.29,mix(surf.lo,end,v)/tile+.15],true,true)
      if(opt.join!==undefined){
        // Both sides of an articulated knee shade like one continuous trouser leg.
        const {position:p,normal:n}=main.attributes
        const a=new T.Vector3(),b=new T.Vector3()
        for(let k=0;k<p.count;k++){
          const weight=.85*smooth((.066-abs(p.getY(k)-opt.join))/.032)
          b.set(p.getX(k),0,p.getZ(k)).normalize()
          a.fromBufferAttribute(n,k).lerp(b,weight).normalize()
          n.setXYZ(k,a.x,a.y,a.z)
        }
      }
      put(material,main)
      // A separate flat pattern piece keeps the plaid from pinching into
      // a star at the top of a raised shoulder.
      if(end!==surf.hi){
        const cap=(u,v)=>surf((u-.5)*TAU,mix(end,surf.hi,v))
        put(material,surfaceGrid(cap,around,8,(u,v)=>{
          const [x,,z]=cap(u,v)
          return [x/tile+.28,z/tile+.17]
        },true,true))
      }
      return surf
    }
    const patch=(m,point,nu=10,nv=6,uv=(u,v)=>[u,v])=>put(m,surfaceGrid(point,nu,nv,uv))
    const orb=(m,p,r,rot=[0,0,0],n=12)=>{
      const g=new T.SphereGeometry(1,n,max(6,n>>1))
      g.scale(...r).rotateX(rot[0]).rotateY(rot[1]).rotateZ(rot[2]).translate(...p)
      put(m,g)
    }
    const cord=(m,points,r=.0015,sides=5)=>{
      const spline=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
      put(m,new T.TubeGeometry(spline,points.length*2,r,sides,false))
    }
    const seam=(m,point,r=.0015,count=12)=>cord(m,Array.from({length:count+1},(_,i)=>point(i/count)),r)
    draw({body,patch,orb,cord,seam})
    const group=new T.Group()
    group.name=kind+' / '+name
    for(const [m,geos] of bins){
      const batch=mergeGeometries(geos)
      const o=new T.Mesh(batch,m)
      o.name=group.name+' / '+m.name.split(' / ')[1]
      o.castShadow=o.receiveShadow=true
      group.add(o)
      for(const g of geos)g.dispose()
    }
    return group
  }

  function upperArm(side){
    return part('Upper sleeve',({body,patch,seam})=>{
      const jacket=j?.005:0
      const sleeve=body(upper,[
        [-.362,.013,.014],[-.345,.042,.047],[-.313,.058,.061],[-.272,.06,.063],
        [-.203,.065,.073],[-.128,.069,.078],[-.06,.074,.08],[0,.069,.072],
        [.025,.058,.065],[.04,.037,.046],[.045,.021,.028],[.047,.007,.008]
      ].map(([h,w,d])=>[h,w+jacket,d+jacket,0,-side*.02*smooth((h+.13)/.17)]),{
        repeat:4,around:28,along:46,phase:side*.8,fold:.0035,capSeam:j?undefined:.013,
        crease:[[-.286,.012,.004],[-.227,-.014,.003],[-.07,.012,.002]]
      })
      const a=side*PI/2
      if(j){
        for(let i=0;i<3;i++){
          const band=(u,v)=>{
            const k=2*u-1
            const angle=a+1.18*k
            const y=-.094-i*.054+.029*v+.026*max(0,1-abs(k)*1.72)
            return sleeve(angle,y,.0028)
          }
          patch(chevron,band,24,5)
          seam(salt,t=>band(t,.97),.001,19)
          seam(piping,t=>band(t,.015),.001,19)
        }
        seam(piping,t=>sleeve(a+1.32*side,mix(-.313,.013,t),.0015),.0014,20)
      }else seam(detail,t=>sleeve(a+1.64*side,mix(-.34,.005,t),.001),.0013,17)
    })
  }

  function forearm(side){
    return part('Sleeve and wrist',({body,patch,orb,seam})=>{
      const sleeve=body(upper,[[-.225,.039,.042],[-.201,.053,.055],[-.174,.053,.054],[-.108,.059,.066],[-.051,.061,.066],[0,.06,.062],[.03,.049,.05],[.045,.022,.022],[.05,.006,.006]],{
        repeat:3,along:36,phase:side*1.7,fold:.0038,crease:[[-.19,.015,.0045],[-.156,-.013,.005],[-.073,.019,.005],[-.036,-.012,.0065]]
      })
      body(skin,[[-.293,.027,.024],[-.274,.031,.027],[-.252,.029,.027],[-.2,.036,.034]])
      const cuff=body(j?black:upper,[[-.252,.036,.034],[-.248,.041,.04],[-.228,.043,.043],[-.209,.044,.044],[-.204,.041,.041]],{fold:.002,around:20,repeat:2})
      if(j){
        seam(piping,t=>sleeve(side*2.7,mix(-.20,0,t),.002),.0013)
        if(side===-1)body(black,[[-.272,.032,.03],[-.269,.033,.031],[-.265,.032,.03]],{around:16})
      }else{
        patch(upper,(u,v)=>cuff(side*PI*.5+.57*(u-.5),mix(-.25,-.21,v),.002),5,5,(u,v)=>[u*.21,v*.38])
        orb(salt,cuff(side*PI*.5,-.231,.005),[.0027,.005,.005])
      }
    })
  }

  function thigh(side){
    return part('Thigh',({body,patch,orb,cord,seam})=>{
      const leg=body(lower,[[-.49,.021,.02],[-.472,.052,.052],[-.43,.068,.07],[-.37,.074,.074],[-.31,.077,.081],[-.235,.084,.095],[-.119,.089,.106,.004],[-.056,.095,.111],[-.003,.094,.11],[.046,.069,.078],[.063,.028,.047]],{
        along:63,around:28,power:.939,fold:.0042,phase:side*.7,join:-.43,
        crease:[[-.397,-.012,.006],[-.348,.018,.007],[-.312,-.018,.003],[-.131,.025,.003],[-.096,.03,.005]]
      })
      const out=side*PI/2
      seam(detail,v=>leg(out,mix(-.419,0,v),.0025),.0022,23)
      if(j){
        // Bellows pockets, woven tags and a free webbing end on each leg.
        const pocket=(u,v,d=0)=>{
          const a=out+(u-.5)*1.52
          const y=-.303+.162*v+.004*cos(u*PI)
          return leg(a,y,.004+d+.016*pow(max(0,sin(PI*u)*sin(PI*v)),.49))
        }
        patch(lower,pocket,14,16)
        for(const t of [0,1])seam(black,v=>pocket(t,v),.0024,14)
        seam(detail,u=>pocket(u,0),.0027)
        const flap=(u,v)=>pocket(u,.74+.27*v,.006*(1-v)+.003)
        patch(black,flap,13,6)
        seam(detail,u=>flap(u,0),.0016)
        patch(salt,(u,v)=>pocket(.29+.42*u,.786+.163*v,.012),7,3)
        for(let i=0;i<2;i++)patch(black,(u,v)=>pocket(.342+.247*u,.817+.05*i+.022*v,.013),6,2)
        const a=leg(out,-.284,.013)
        patch(black,(u,v)=>[a[0]+side*(.009*sin(v*5)+.013*v),a[1]-.204*v,a[2]+.021*(u-.5)-.055*v*v],2,10)
      }else{
        seam(piping,v=>leg(out+.037,mix(-.415,-.009,v),.002),.001,22)
        seam(detail,t=>leg(side*mix(.68,1.47,t),-.018-.088*t,.002),.0028)
        orb(silver,leg(side*1.45,-.104,.006),[.002,.003,.003])
      }
    })
  }

  function shin(side){
    return part('Calf',({body,patch,seam})=>{
      const bottom=j?-.281:-.403
      const rows=[
        [bottom,.046,.046],[bottom+.021,.055,.057],[bottom+.042,.057,.061],
        [-.20,.061,.065,-.006],[-.14,.067,.073,-.008],[-.063,.066,.071],[0,.061,.064],
        [.04,.047,.051],[.057,.012,.014]
      ]
      const leg=body(lower,rows,{fold:.0043,phase:side*2,along:53,around:24,join:0,crease:[[bottom+.028,-.011,.006],[bottom+.059,.016,.0055],[-.091,.018,.004],[-.066,-.02,.005],[-.022,.009,.005]]})
      seam(detail,t=>leg(side*PI/2,mix(bottom+.018,.01,t),.002),.002,20)
      body(j?black:lower,[[bottom-.01,.044,.046],[bottom-.007,.048,.049],[bottom+.011,.05,.053],[bottom+.015,.048,.049]],{fold:.001,around:20})
      if(j){
        body(skin,[[-.397,.033,.035],[-.345,.035,.039],[-.278,.041,.043],[-.258,.043,.047]])
        body(darkSock,[[-.457,.036,.037],[-.422,.039,.042],[-.362,.038,.042],[-.351,.039,.043]],{around:18})
        if(side===-1)body(yellow,[[-.371,.039,.043],[-.353,.04,.044]],{around:18})
        patch(heel,(u,v)=>[side*(.041+.002*v),-.412+.025*v,-.005+.017*(u-.5)+.005*sin(8*v)],3,7)
      }else{
        body(darkSock,[[-.452,.035,.041],[-.433,.039,.044],[-.366,.039,.044]],{around:16})
      }
    })
  }

  function shoe(side){
    return part('Trainer',({body,orb,patch,cord,seam})=>{
      // Shoe-last coordinates stay in the ankle frame, with rolled heel and toe rocker.
      const foot=(x,y,z,a)=>[
        x*(.86+.17*smooth((z+.049)/.172))-.006*side*smooth(z/.19),
        y+.022*smooth((z-.121)/.095)+.009*smooth((-z-.047)/.045),
        z
      ]
      const midsole=body(salt,[[-.082,.054,.13,.062],[-.078,.059,.137,.062],[-.06,.06,.14,.062],[-.05,.058,.139,.062],[-.048,.056,.133,.062]],{
        tailor:foot,power:.72,around:32
      })
      body(j?salt:black,[[-.085,.054,.13,.062],[-.08,.057,.134,.062],[-.077,.057,.133,.062]],{tailor:foot,power:.74,around:28})
      const last=body(sneaker,[[-.053,.057,.135,.063],[-.039,.057,.134,.063],[-.025,.054,.127,.056],[-.015,.053,.111,.043],[0,.052,.083,.019],[.02,.049,.066,.001],[.034,.047,.058,-.006],[.042,.04,.05,-.008]],{tailor:foot,power:.75,around:32,along:21})
      for(const sign of [-1,1]){
        patch(welt,(u,v)=>last(sign*(.865+u*1.06+v*.46),-.049+.045*v,.0015),16,8)
        for(let i=0;i<3;i++)seam(sneaker,t=>last(sign*(1.12+i*.22+t*.47),-.046+.038*t,.003),.0023)
        patch(heel,(u,v)=>last(sign*mix(PI*.58,PI,u),-.05+.024*v,.003),14,4)
        if(j)for(let i=0;i<7;i++)orb(welt,midsole(sign*(.552+i*.307),-.067),[.004,.0034,.007])
      }
      const collar=(u,v)=>last(mix(.92,TAU-.92,u),.018+.022*v,.001)
      patch(welt,collar,22,4)
      seam(welt,u=>collar(u,1),.003)
      orb(sneaker,[0,.017,.056],[.034,.015,.062],[.61,0,0])
      for(let i=0;i<5;i++){
        const z=.046+i*.018
        const h=.042-.0105*i
        const width=.027+.0015*i
        cord(j?salt:detail,[[-width,h-.013,z-.006],[0,h+.002,z],[width,h-.013,z+.006]],.0026)
        cord(j?salt:detail,[[width,h-.013,z-.006],[0,h+.001,z],[-width,h-.013,z+.006]],.0024)
      }
      for(const s of [-1,1])cord(j?salt:detail,[[0,.042,.048],[s*.035,.049,.041],[s*.039,.039,.059],[s*.009,.041,.054],[s*.031,.023,.081]],.0023)
    })
  }

  function hips(){
    return part('Pelvis',({body,seam})=>{
      const pelvis=body(lower,[[-.089,.086,.071],[-.064,.146,.101],[-.018,.172,.116],[.043,.169,.105],[.072,.141,.099],[.104,.119,.088]],{power:.84,fold:.0025,around:32})
      seam(detail,u=>pelvis((u-.5)*TAU,.011,.0012),.00135,28)
    })
  }
  function neck(){
    return part('Neck',({body})=>{
      // The base is 57 mm above the clavicles. Flared trapezius into
      // the collar, then two subtle sternomastoid ridges below the jaw.
      body(skin,[[-.077,.088,.074,-.008],[-.044,.078,.073,-.01],[-.013,.066,.065,-.009],
        [.017,.059,.06,-.012],[.047,.054,.055,-.01],[.073,.052,.057,-.006],[.108,.053,.054,.004]],{
        around:36,along:24,tailor:(x,y,z,a)=>{
          const ridge=.0035*bell((abs(a)-.67-4.7*y)/.193)
          return [x+ridge*sin(a),y,z+ridge*cos(a)]
        }})
    })
  }
  function torso(){
    return part('Torso',({body,patch,orb,cord,seam})=>{
      const rows=[[-.04,.147,.109,.003],[-.023,.161,.122],[.014,.169,.129],[.072,.166,.124],[.16,.163,.117],[.24,.162,.114],[.33,.174,.121,.003],[.405,.19,.128,.002],[.465,.202,.119,-.002],[.5,.199,.107,-.008],[.528,.191,.094,-.009],[.55,.138,.078,-.012],[.56,.058,.06,-.014]]
      const shape={power:.87,fold:.004,phase:1.5,crease:[[.065,.022,.006],[.106,-.009,.004],[.305,-.029,.003]],around:48,along:64,repeat:8}
      if(!j)shape.tailor=(x,y,z,a)=>{
        const t=smooth((.29-y)/.27)
        return [x*(1+.162*t),y-.028*smooth((.092-y)/.1)*cos(a)**2,z*(1+.079*t)]
      }
      const core=body(j?tee:upper,rows,j?{...shape,repeat:15,tile:.058}:shape)
      if(j){
        // An open outer shell, a contrasting facing and individually bound edges.
        const shell=sample(rows.map(([y,x,z,d])=>[y+.03*smooth((.18-y)/.16),x+.019,z+.02,d]),{
          ...shape,fold:.005,crease:[[.078,.009,.008],[.138,-.029,.006],[.183,.027,.004],[.38,-.031,.005]]
        })
        const edge=y=>.135+.107*smooth((.14-y)/.12)+.55*smooth((y-.35)/.19)
        for(const s of [-1,1]){
          const opening=(y,d=0)=>shell(s*edge(y),y,d)
          const panel=(u,v)=>{
            const y=mix(shell.lo,shell.hi,v)
            return shell(s*mix(edge(y),PI,s>0?u:1-u),y)
          }
          patch(upper,panel,30,60,(u,v)=>[u*4,v*4])
          patch(yellow,(u,v)=>{
            const y=mix(shell.lo,shell.hi,v)
            const a=opening(y),b=core(s*(edge(y)-.039),y,.002)
            return a.map((x,i)=>mix(x,b[i],u))
          },3,39)
          seam(piping,v=>opening(mix(shell.lo,.543,v),.0015),.0024,30)
          seam(black,v=>opening(mix(shell.lo,.543,v),.0038),.0013,30)
          seam(piping,v=>shell(s*1.68,mix(.03,.49,v),.002),.0013,24)
          const pocket=v=>shell(s*mix(.54,1.21,v),mix(.091,.202,v),.005)
          seam(black,pocket,.0065)
          seam(piping,pocket,.0015)
          orb(silver,pocket(.9),[.005,.009,.004])
          patch(black,(u,v)=>shell(s*mix(edge(.014),PI,u),mix(shell.lo,.026,v),.003),26,4)
          patch(upper,(u,v)=>shell(s*mix(.58,1.31,u),.148+.069*v+.027*u,.004))
          if(s===1)patch(salt,(u,v)=>shell(mix(.81,1.06,u),.194+.019*v,.006),6,3)
        }
        // The hood sits behind the neck. Its opening broadens into two lapels.
        const hood=(a,v,d=0)=>{
          const slump=.014*cos(3*a)*sin(PI*v)+.008*sin(6*a+v*8)
          const radius=.115+.042*sin(v*2.16)+d+slump
          return [radius*sin(a),.482+.121*v-.096*(1-v)*smooth(-cos(a))-.023*cos(a)+.013*cos(3*a),-.05+(.132+.025*sin(v*2.4)+d+slump)*cos(a)]
        }
        const hoodPanel=(u,v,d=0)=>hood(mix(.68,TAU-.68,u),v,d)
        patch(upper,hoodPanel,36,10,(u,v)=>[u*4,v])
        patch(yellow,(u,v)=>hoodPanel(u,v,-.006),36,10)
        seam(yellow,u=>hoodPanel(u,1,-.003),.004,28)
        for(const s of [-1,1]){
          const lapel=(u,v)=>{
            const a=shell(s*edge(.335+.195*v),.335+.195*v,.003)
            const b=hood(s*.68,v)
            return a.map((x,k)=>mix(x,b[k],u*(.015+.985*v)))
          }
          patch(yellow,lapel)
          seam(black,v=>lapel(1,v),.0035)
          cord(black,[[s*.098,.543,.078],[s*.081,.492,.136],[s*.081,.397,.146],[s*.069,.35,.156]],.0027)
          orb(silver,[s*.069,.348,.156],[.0036,.009,.0036])
        }
      }else{
        const buttons=y=>core(0,y,.008)
        patch(upper,(u,v)=>core((u-.5)*.16,mix(-.037,.537,v),.004),5,36,(u,v)=>[u*.22,v*4.4])
        for(let i=0;i<7;i++)orb(salt,buttons(.001+i*.077),[.0055,.0055,.0025])
        for(const s of [-1,1]){
          const patchPoint=(u,v)=>{
            const a=s*mix(.18,.80,u),y=.29+.123*v-.013*(1-abs(2*u-1))*(1-v)
            return core(a,y,.004)
          }
          patch(upper,patchPoint,14,13,(u,v)=>[(u-v)*.64,(u+v)*.64])
          seam(piping,t=>patchPoint(t,0),.001)
          const flap=(u,v)=>core(s*mix(.16,.82,u),.386+.033*v-.019*(1-abs(2*u-1))*(1-v),.008)
          patch(upper,flap,14,5,(u,v)=>[(u-.5)*.98,.25*v])
          seam(detail,t=>flap(t,0),.002)
          orb(salt,flap(.5,.36),[.006,.006,.003])
          const collar=(u,v)=>{
            const a=[s*.012,.487,.114],b=[s*.088,.454,.115]
            const c=[s*.059,.589,.019],d=[s*.118,.536,.047]
            return a.map((x,k)=>mix(mix(x,b[k],u),mix(c[k],d[k],u),v)+(k===2?.02*sin(v*PI):0))
          }
          patch(upper,collar,9,11,(u,v)=>[.8*u,.9*v])
          seam(detail,u=>collar(u,0),.002)
          seam(detail,v=>collar(0,v),.002)
        }
        body(upper,[[.521,.096,.084,-.015],[.546,.089,.088,-.021],[.581,.075,.073,-.024]],{repeat:4})
      }
    })
  }
  return {torso,hips,neck,upperArm,forearm,thigh,shin,shoe}
}

// Native Three skinning in the interactive viewer. Attach the tailoring to
// the shared anatomical armature in its neutral stance, before any IK solve.
// A half-angle joint between each pair of long bones retains fabric volume
// around a deeply bent elbow or knee. Hard props and soles remain rigid.
export function bindWardrobe(actor,rig,parts,limbs) {
  const {skeleton,pelvis,lumbar,thorax,chest,cervical,cranium}=rig
  actor.add(pelvis)
  const ids=new Map(skeleton.bones.map((b,i)=>[b,i]))
  function bind(group,base,weights){
    for(const mesh of group.children.slice()){
      const g=mesh.geometry, pos=g.getAttribute('position')
      const joints=new Uint16Array(pos.count*4),weights4=new Float32Array(pos.count*4)
      for(let i=0;i<pos.count;i++){
        const [first,second,t]=weights(pos.getY(i))
        joints[i*4]=ids.get(first);joints[i*4+1]=ids.get(second)
        weights4[i*4]=1-t;weights4[i*4+1]=t
      }
      g.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4))
      g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights4,4))
      const tailored=new T.SkinnedMesh(g,mesh.material)
      tailored.name=mesh.name
      tailored.castShadow=mesh.castShadow
      tailored.receiveShadow=mesh.receiveShadow
      // Bind matrices are in the neutral actor frame. Attached mode
      // removes the animated part transform before Three applies skinning.
      tailored.bind(skeleton,base.matrixWorld)
      g.computeBoundingSphere()
      tailored.boundingSphere=g.boundingSphere.clone()
      tailored.boundingSphere.radius+=.16
      mesh.removeFromParent()
      group.add(tailored)
    }
  }
  bind(parts.body,pelvis,y=>y<.17?[pelvis,lumbar,smooth((y-.006)/.164)]:
    y<.365?[lumbar,thorax,smooth((y-.17)/.195)]:[thorax,chest,smooth((y-.365)/.128)])
  bind(parts.neck,cervical,y=>y<.02?[chest,cervical,smooth((y+.055)/.075)]:
    [cervical,cranium,.61*smooth((y-.02)/.098)])
  for(const limb of limbs){
    const b=limb.chain
    const upper=(part,base,crease,radius)=>bind(part,base,y=>[base,crease,smooth((crease.position.y+radius-y)/radius)])
    const lower=(part,base,crease,radius)=>bind(part,base,y=>[base,crease,smooth(1+y/radius)])
    upper(limb.thigh,b.thigh,b.kneeFold,.123)
    lower(limb.shin,b.shin,b.kneeFold,.112)
    upper(limb.bicep,b.humerus,b.elbowFold,.096)
    lower(limb.forearm,b.radius,b.elbowFold,.092)
  }
}
