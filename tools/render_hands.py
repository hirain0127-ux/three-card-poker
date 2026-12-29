"""產生咪牌的兩隻手（public/hands/*.webp）。

手是自己建的立體模型：沿關節放球、平滑接成曲面，再加指節皺紋與指甲，用 Blender 的 Cycles 算圖。
單位是影片下半部 720 寬座標的像素：x 右、y 下、z 朝觀眾，牌面在 z=0。
比例與明暗依咪牌影片量測：指甲寬是指寬的 0.71、長 0.80，朝手指上緣側轉 37 度。

需要 Python 3.13 與 bpy、numpy、scipy、scikit-image、pillow：
    python tools/render_hands.py 輸出資料夾 [倍率 1.6] [取樣 48]
影片裡看不到右手牌後的手指，所以只做拇指。
每層各開一個程序依序算，記憶體上限 3GB（實際約 1GB）。
"""
import os, resource, subprocess, sys, time

LAYERS = ['left-back', 'left-front', 'left-thumb', 'right-thumb']
X0, Y0, X1, Y1 = -220, 0, 940, 1220
LIMIT = 3 << 30


def run_layer(out, scale, samples, layer):
    def limit():
        os.nice(10)
        resource.setrlimit(resource.RLIMIT_DATA, (LIMIT, LIMIT))

    args = [sys.executable, '-I', os.path.abspath(__file__), '--layer', out, scale, samples, layer]
    process = subprocess.Popen(args, stdout=subprocess.DEVNULL, preexec_fn=limit)
    peak = 0
    while process.poll() is None:
        try:
            with open(f'/proc/{process.pid}/statm') as f:
                peak = max(peak, int(f.read().split()[1]) * resource.getpagesize())
        except (OSError, IndexError):
            pass
        if peak > LIMIT * 0.93:
            process.kill()
            raise SystemExit(f'{layer}: 記憶體超過上限，已中止')
        time.sleep(0.2)
    if process.returncode:
        raise SystemExit(f'{layer}: 失敗 {process.returncode}')
    print(layer, 'peak MB', peak >> 20, flush=True)


def pack(out, scale):
    """調出影片取樣的明暗層次、合上投在牌上的影子，裁邊存 webp，並印出 src/ui/hands.ts 要的位置。"""
    import numpy as np
    from PIL import Image, ImageDraw, ImageFilter

    size = (int((X1 - X0) * scale), int((Y1 - Y0) * scale))
    # 影子只落在牌上：牌的範圍，右邊多留拉牌的距離
    mask = Image.new('L', size, 0)
    card = [(141, 95), (720, 176), (617, 836), (40, 750)]
    ImageDraw.Draw(mask).polygon([((x - X0) * scale, (y - Y0) * scale) for x, y in card], fill=255)
    mask = np.asarray(mask.filter(ImageFilter.GaussianBlur(3 * scale))) / 255
    x = np.linspace(X0, X1, size[0])[None, :]
    y = np.linspace(Y0, Y1, size[1])[:, None]
    # 食指夾在牌和右手拇指之間，影片裡最暗；小指從指根到指尖漸亮
    index = np.clip((x - 480) / 80, 0, 1) * np.clip((468 - y) / 24, 0, 1)
    level = {
        'left-back': (0.88 - 0.30 * np.clip((x - 150) / 350, 0, 1)) * (1 - 0.42 * index),
        'left-front': np.interp(x, [120, 262, 420, 570], [0.64, 0.60, 0.635, 0.76]),
    }
    for layer in LAYERS:
        image = Image.open(f'{out}/{layer}.png').convert('RGBA')
        a = np.asarray(image).astype(float) / 255
        rgb, alpha = a[..., :3], a[..., 3]
        soft = np.asarray(image.convert('RGB').filter(ImageFilter.GaussianBlur(0.9))) / 255
        # 只抹掉算圖雜點，邊緣與皺紋保留原樣
        flat = np.exp(-(np.abs(rgb - soft).max(-1) / 0.045) ** 2)[..., None] * (alpha > 0.99)[..., None]
        rgb = rgb * (1 - flat) + soft * flat
        if layer in level:
            g = np.broadcast_to(level[layer], alpha.shape)[..., None]
            k = np.clip((0.9 - g) / 0.35, 0, 1)
            rgb = rgb * g * (1 - k + k * np.array([1.16, 0.88, 0.80]))
        if os.path.exists(f'{out}/{layer}-shadow.png'):
            shade = Image.open(f'{out}/{layer}-shadow.png').convert('RGBA').getchannel('A')
            shade = np.asarray(shade.filter(ImageFilter.GaussianBlur(4 * scale))) / 255 * mask
            total = alpha + shade * (1 - alpha)
            rgb = rgb * (alpha / np.maximum(total, 1e-6))[..., None]
            alpha = total
        result = Image.fromarray((np.dstack([rgb.clip(0, 1), alpha]) * 255).round().astype('uint8'), 'RGBA')
        box = result.getchannel('A').point(lambda v: 255 if v > 2 else 0).getbbox()
        result = result.crop(box)
        result.save(f'{out}/{layer}.webp', quality=88, method=6)
        left, top, w, h = box[0] / scale + X0, box[1] / scale + Y0, result.width / scale, result.height / scale
        print(f"  '{layer}': {{ x: {left:g}, y: {top:g}, width: {w:g}, height: {h:g} }},")


if __name__ == '__main__' and '--layer' not in sys.argv:
    folder = os.path.abspath(sys.argv[1])
    ratio, count = (sys.argv[2:] + ['1.6', '48'][len(sys.argv) - 2:])[:2]
    os.makedirs(folder, exist_ok=True)
    chosen = sys.argv[4].split(',') if len(sys.argv) > 4 else LAYERS
    for item in chosen:
        run_layer(folder, ratio, count, item)
    pack(folder, float(ratio))
    raise SystemExit

# ---- 以下在單層程序裡執行 ----
import math
import bpy, numpy as np
from mathutils import Matrix, Vector
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, spline_filter
from skimage.measure import marching_cubes

OUT, Q, SAMPLES, LAYER = sys.argv[2], float(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
NEED={'left-back':'palm index middle ring|thumbL thumbR','left-front':'pinky|thumbL ring','left-thumb':'thumbL|thumbR','right-thumb':'thumbR|'}
HI,LO=[part.split() for part in NEED[LAYER].split('|')]   # 入鏡的高細節網格 | 只負責投影的粗網格

rng=np.random.default_rng(5)
NOISE=gaussian_filter(rng.standard_normal((96,96,96)),1.2,mode='wrap'); NOISE/=NOISE.std()
def noise(p,scale): return map_coordinates(NOISE,(p/scale).T,order=1,mode='grid-wrap')
def cr(P,n):
    P=np.array(P,float); P=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]); o=[]
    for i in range(1,len(P)-2):
        a,b,c,d=P[i-1:i+3]
        for t in np.linspace(0,1,n,endpoint=False): o.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    o.append(P[-2]); return np.array(o)
def smin(a,b,k):
    h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def chain_sdf(g,P,flat=1.0,n=7):
    C=cr(P,n).astype('f4'); d=np.full(g[0].shape,1e9,'f4')
    for a,b in zip(C[:-1],C[1:]):
        ab=b[:3]-a[:3]; L=float(ab@ab)+1e-6
        t=np.clip(((g[0]-a[0])*ab[0]+(g[1]-a[1])*ab[1]+(g[2]-a[2])*ab[2])/L,0,1)
        x=g[0]-a[0]-t*ab[0]; y=g[1]-a[1]-t*ab[1]; z=(g[2]-a[2]-t*ab[2])/flat
        d=np.minimum(d,np.sqrt(x*x+y*y+z*z)-(a[3]+t*(b[3]-a[3])))
    return d
def refine(v,f,near):
    """near 的點周圍三角形一分為四，交界處的三角形跟著切，不留裂縫。"""
    pairs=np.sort(np.stack([f,np.roll(f,-1,1)],2),2); key=pairs[...,0]*len(v)+pairs[...,1]
    cut=np.unique(key[near[f].any(1)]); index=np.searchsorted(cut,key); hit=cut[np.minimum(index,len(cut)-1)]==key
    m=np.where(hit,index+len(v),-1); v=np.vstack([v,.5*(v[cut//len(v)]+v[cut%len(v)])]); count=hit.sum(1); out=[f[count==0]]
    t,q=f[count==3],m[count==3]; out+=[np.c_[t[:,0],q[:,0],q[:,2]],np.c_[t[:,1],q[:,1],q[:,0]],np.c_[t[:,2],q[:,2],q[:,1]],q]
    for i in range(3):
        a,b,c=i,(i+1)%3,(i+2)%3
        s=(count==1)&hit[:,a]; t,q=f[s],m[s]; out+=[np.c_[t[:,a],q[:,a],t[:,c]],np.c_[q[:,a],t[:,b],t[:,c]]]
        s=(count==2)&~hit[:,a]; t,q=f[s],m[s]; out+=[np.c_[q[:,b],t[:,c],q[:,c]],np.c_[t[:,a],t[:,b],q[:,b]],np.c_[t[:,a],q[:,b],q[:,c]]]
    return v,np.vstack(out)
def build(name,chains,k=30,creases=(),nail=None,tips=()):
    if name not in HI and name not in LO: return None
    hi=name in HI; VOX=4.0 if hi else 9.0
    allp=np.vstack([np.array(c[0],float) for c in chains]); r=allp[:,3:4]
    lo=(allp[:,:3]-r).min(0)-12; up_=(allp[:,:3]+r).max(0)+12; lo[0]=max(lo[0],-250); up_[0]=min(up_[0],970); lo[1]=max(lo[1],-20); up_[1]=min(up_[1],1230); lo[2]=max(lo[2],-260)
    ax=[np.arange(lo[i],up_[i],VOX,dtype='f4') for i in range(3)]; g=np.meshgrid(*ax,indexing='ij')
    D=None
    for P,flat in [(c[0],c[1]) for c in chains]:
        d=chain_sdf(g,P,flat); D=d if D is None else smin(D,d,k)
    D=np.pad(D,1,constant_values=50.)
    v,f,_,_=marching_cubes(D,0); f=f[:,::-1].astype('i8')
    if hi:
        e=np.sort(np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),1); key=e[:,0]*len(v)+e[:,1]; u,inv=np.unique(key,return_inverse=True); inv=inv.reshape(3,-1).T+len(v)
        v=np.vstack([v,.5*(v[u//len(v)]+v[u%len(v)])]); f=np.vstack([np.c_[f[:,0],inv[:,0],inv[:,2]],np.c_[f[:,1],inv[:,1],inv[:,0]],np.c_[f[:,2],inv[:,2],inv[:,1]],inv])
        # 先把點攤勻，擠在一起的小三角形會算出黑點；後面會再貼回曲面
        for _ in range(3):
            i=f[:,[0,1,2]].ravel(); j=f[:,[1,2,0]].ravel(); c=np.bincount(i,minlength=len(v))
            v=np.stack([np.bincount(i,v[j,a],len(v)) for a in range(3)],1)/np.maximum(c,1)[:,None]
        # 指甲邊的細溝比點距還窄，只在指甲附近加密兩次
        for _ in range(2 if nail else 0):
            v,f=refine(v,f,np.linalg.norm((v-1)*VOX+lo-np.array(nail['tip'][:3]),axis=1)<nail['tip'][3]*2.1)
    D=gaussian_filter(np.clip(D,-14,14),.8); co=spline_filter(D,order=3,output='f4'); val=lambda p: map_coordinates(co,p.T,order=3,prefilter=False,mode='nearest')
    def grad(p):
        return np.stack([(val(p+d)-val(p-d))/(2*.5) for d in np.eye(3)*.5],1)
    for _ in range(3): n=grad(v); v=v-n*(val(v)/np.maximum((n*n).sum(1),1e-3))[:,None]*.9
    n=grad(v); n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9
    v=(v-1)*VOX+lo; del D,co; N=len(v)
    me=bpy.data.meshes.new(name); me.vertices.add(N); me.vertices.foreach_set('co',v.astype('f4').ravel()); F=len(f); me.loops.add(F*3); me.loops.foreach_set('vertex_index',f.astype('i4').ravel()); me.polygons.add(F); me.polygons.foreach_set('loop_start',np.arange(0,F*3,3,dtype='i4')); me.update(calc_edges=True)
    o=bpy.data.objects.new(name,me); sc.collection.objects.link(o)
    disp=np.zeros(N); red=np.zeros(N); dark=np.zeros(N); nm=np.zeros(N); lun=np.zeros(N); edge=np.zeros(N)
    # 大塊起伏與皮膚細節
    disp+=1.3*noise(v,34)+.38*noise(v,9)+.16*noise(v,3.4)
    for pts,width,depth in creases:
        C=cr(pts,14)[:,:2]; dm=np.full(N,1e9); tm=np.zeros(N)
        for i in range(len(C)-1):
            a,b=C[i],C[i+1]; ab=b-a; t=np.clip(((v[:,:2]-a)@ab)/(ab@ab),0,1); q=np.hypot(*(v[:,:2]-a-t[:,None]*ab).T); m=q<dm; dm[m]=q[m]; tm[m]=(i+t[m])/(len(C)-1)
        fade=np.sin(np.pi*np.clip(tm,0,1))**.6*np.clip(n[:,2]*2+.2,0,1); w=width*(1+.25*noise(v,26))
        g0=np.exp(-(dm/np.maximum(w,.6))**2); disp+=-depth*fade*g0+depth*.42*fade*np.exp(-((dm-2.6*w)/(1.5*w))**2); dark+=.055*depth*fade*np.exp(-(dm/(1.5*w))**2)
    for c,R in tips: red+=np.exp(-(np.linalg.norm(v-np.array(c),axis=1)/R)**2)
    if nail:
        tc=np.array(nail['tip'][:3],float); r=nail['tip'][3]; a=np.array(nail['axis'],float); a/=np.linalg.norm(a)
        up=np.array([0,-math.sin(math.radians(nail['roll'])),math.cos(math.radians(nail['roll']))]); up-=a*(up@a); up/=np.linalg.norm(up); b=np.cross(a,up)
        q=v-tc; s=q@a; h=q@up; w=q@b; rad=np.hypot(h,w); ph=np.arctan2(w,h)
        half=math.asin(nail['width']); W=ph/half; L=nail['length']*2*r; sf=r-nail['gap']; sb=sf-L
        base=sb+.23*L*np.abs(W)**2.4; front=sf-.20*L*np.abs(W)**2.2
        d=smin((1-np.abs(W))*half*r,smin(s-base,front-s,13),13)   # >0 在指甲內
        near=(np.abs(ph)<2.2)&(s>sb-40)
        ins=np.clip(d/1.6+.5,0,1)*near
        nm=ins
        fr=np.clip((s-(sf-.30*L))/(.35*L),0,1)               # 靠近前緣
        # 指甲面：沿手指弧度微彎，前緣略翹出指腹
        plate=(r*1.0)*(1-.10*np.clip((s-(sf-L*.55))/(L*.55),0,1)**2)*np.sqrt(1/(np.cos(ph)**2+(np.sin(ph)/.97)**2))
        rad2=rad+(np.minimum(plate,rad+13)-rad)*.62
        push=(rad2-rad)*ins
        fold=np.exp(-((d+5.5)/5.0)**2)*near*(1-.85*fr)*(d<0)*3.6; groove=np.exp(-(d/1.9)**2)*near*2.9*(1-.55*fr)
        disp=disp*(1-.93*ins)+fold-groove-1.0*ins
        dirn=(up[None]*np.cos(ph)[:,None]+b[None]*np.sin(ph)[:,None]); v=v+dirn*push[:,None]
        lun=np.clip((sb+.27*L-.18*L*np.abs(W)**2-s)/5+.5,0,1)*ins; edge=np.clip((s-(front-.085*L))/3+.5,0,1)*ins
        dark+=.25*np.exp(-((d+.6)/2.0)**2)*near*(1-.5*fr); red+=.55*np.exp(-((d+7)/9)**2)*near
    v=v+n*disp[:,None]; me.vertices.foreach_set('co',v.astype('f4').ravel()); me.update()
    base=np.array([.70,.435,.285]); warm=np.array([.70,.285,.20]); red=np.clip(red+.10*noise(v,60),0,1)[:,None]
    col=base*(1-red)+warm*red; col*=(1+.035*noise(v,16)+.02*noise(v,5))[:,None]
    pink=np.array([.745,.415,.335]); pale=np.array([.80,.585,.50]); white=np.array([.86,.72,.62])
    nc=pink*(1-lun[:,None]*.8)+pale*lun[:,None]*.8; nc=nc*(1-edge[:,None]*.75)+white*edge[:,None]*.75
    col=col*(1-nm[:,None])+nc*nm[:,None]; col*=(1-np.clip(dark,0,.6))[:,None]*np.array([1,1,1]); col=np.clip(col,.01,1)
    ca=me.color_attributes.new('skin','FLOAT_COLOR','POINT'); ca.data.foreach_set('color',np.hstack([col,np.ones((N,1))]).astype('f4').ravel())
    na=me.attributes.new('nail','FLOAT','POINT'); na.data.foreach_set('value',nm.astype('f4'))
    me.shade_smooth(); me.materials.append(mat); return o
def nail_edge(host,tip,r,axis,roll):
    """指腹朝鏡頭的手指：指甲在背面，只從指尖後方露出前緣。影片量到露出的高約指寬一半、厚約指寬一成。"""
    if host not in HI: return
    a=np.array(axis,float); a/=np.linalg.norm(a); up=np.array([0,-math.sin(math.radians(roll)),math.cos(math.radians(roll))]); up-=a*(up@a); up/=np.linalg.norm(up); b=np.cross(a,up)
    W,T=np.meshgrid(np.linspace(-1,1,49),np.linspace(0,1,25),indexing='ij'); half=math.asin(.71); y=np.sin(W*half)
    s=-.45+T*(.45+np.sqrt(1-y*y)+.12*np.clip(1-(y/.6)**4,0,1)-1.3*np.clip(np.abs(y)-.48,0,1)); R=.97*(1-.30*np.clip(s,0,1.2)**2)
    v=np.array(tip,float)+r*(s[...,None]*a+(R*np.cos(W*half))[...,None]*up+y[...,None]*b); v=v.reshape(-1,3)
    i=np.arange(48)[:,None]*25+np.arange(24)[None]; i=i.ravel(); me=bpy.data.meshes.new(host+'-nail'); me.from_pydata(v.tolist(),[],np.c_[i,i+25,i+26,i+1].tolist())
    ca=me.color_attributes.new('skin','FLOAT_COLOR','POINT'); ca.data.foreach_set('color',np.tile([.88,.70,.57,1],(len(v),1)).astype('f4').ravel())
    na=me.attributes.new('nail','FLOAT','POINT'); na.data.foreach_set('value',np.ones(len(v),'f4')); me.shade_smooth(); me.materials.append(mat)
    o=bpy.data.objects.new(host+'-nail',me); sc.collection.objects.link(o); m=o.modifiers.new('t','SOLIDIFY'); m.thickness=3; m.offset=0; HI.append(o.name)
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
mat=bpy.data.materials.new('skin'); mat.use_nodes=True; nt=mat.node_tree; B=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
A=nt.nodes.new('ShaderNodeAttribute'); A.attribute_name='skin'; nt.links.new(A.outputs['Color'],B.inputs['Base Color'])
A2=nt.nodes.new('ShaderNodeAttribute'); A2.attribute_name='nail'
def mix(lo,hi,sock):
    m=nt.nodes.new('ShaderNodeMapRange'); m.inputs['To Min'].default_value=lo; m.inputs['To Max'].default_value=hi; nt.links.new(A2.outputs['Fac'],m.inputs['Value']); nt.links.new(m.outputs['Result'],B.inputs[sock])
mix(.50,.27,'Roughness'); mix(.30,.12,'Subsurface Weight'); B.inputs['Subsurface Radius'].default_value=(1,.38,.2); B.inputs['Subsurface Scale'].default_value=17; B.inputs['Specular IOR Level'].default_value=.38
# 姿勢照咪牌影片放關節：每個點是 (x, y, z, 半徑)
LIGHT=(2.9e7,4.2e6,.30)
thumbL=[(-300,690,-10,215),(-120,650,0,205),(40,598,25,176),(160,535,62,118),(262,488,88,79),(368,446,92,65),(440,417,74,59),(499,393,52,56)]
heelT=[(-300,760,-40,190),(-60,700,-20,150),(70,650,0,110)]
o_thumbL=build('thumbL',[(thumbL,.82),(heelT,.8)],k=50,tips=[((520,385,40),75)],nail=dict(tip=(499,393,52,56),axis=(.90,-.37,-.24),roll=37,width=.71,length=.80,gap=8),creases=[
 ([(338,392),(350,420),(352,455),(346,482)],2.4,3.6),([(356,386),(371,414),(375,448),(368,478)],2.8,4.2),([(376,382),(391,408),(396,440),(388,468)],2.2,3.2),([(322,404),(332,432),(330,470)],2.0,2.0),([(398,384),(408,404),(410,430)],1.8,1.6),
 ([(-60,505),(40,482),(130,492),(232,548)],7,2.6),([(-20,566),(60,536),(140,552),(214,604)],8,3.4),([(20,600),(90,584),(150,604),(192,640)],7,2.6),([(60,470),(150,470),(240,500),(290,540)],6,1.6)])
pinky=[(-300,1040,-70,176),(-120,985,-50,168),(40,930,-30,142),(170,882,-20,114),(262,868,2,93),(372,859,24,79),(480,855,28,71),(568,857,14,61)]
o_pinky=build('pinky',[(pinky,.92),([(-300,900,-60,130),(-60,860,-50,110),(90,850,-40,88)],.8)],k=40,tips=[((590,860,20),95),((372,860,60),45)],creases=[
 ([(214,775),(200,830),(188,890),(176,955)],7,10),([(228,775),(222,830),(212,890)],3,3.5),([(66,780),(54,850),(46,930)],8,9),([(362,794),(372,850),(364,925)],3,4),([(378,794),(388,850),(380,925)],2.4,3),([(478,796),(487,850),(480,915)],2.6,3.4)])
def back(name,y,tipx,z,r,root=-30): return build(name,[([(120,y+root,-120,r),(330,y-10,-150,r),(520,y,-128,r),(tipx-r-52,y,-84,r*.99),(tipx-r*.9,y,-48,r*.90)],.95)],k=20,tips=[((tipx-20,y,-20),90)],creases=[([(tipx-128,y-r),(tipx-120,y),(tipx-127,y+r)],3,3.4)])
o_index=back('index',384,694,0,58,60); o_middle=back('middle',535,708,0,70); o_ring=back('ring',734,704,0,71)
for host,y,tipx,r in (('index',384,694,58),('middle',535,708,70),('ring',734,704,71)): nail_edge(host,(tipx-r*.9,y,-48),r*.9,(1,0,0),171)
nail_edge('pinky',(568,857,14),61,(1,0,0),171)
o_palm=build('palm',[([(-300,440,-120,120),(-60,430,-120,102),(80,425,-125,96),(200,430,-130,90)],.8),([(-300,700,-160,200),(0,680,-170,190),(180,640,-170,170)],.6)],k=60,creases=[([(20,320),(60,360),(110,390)],5,4)])
thumbR=[(1040,300,60,200),(930,286,70,166),(800,262,84,125),(690,236,92,96),(618,216,76,77),(548,197,52,62)]
o_thumbR=build('thumbR',[(thumbR,.85)],k=30,tips=[((522,190,40),85)],nail=dict(tip=(548,197,52,62),axis=(-.93,-.25,-.26),roll=37,width=.71,length=.80,gap=8),creases=[
 ([(672,158),(684,200),(682,245),(668,290)],2.6,4),([(690,154),(704,200),(702,250),(686,300)],3,4.6),([(710,152),(724,200),(722,250),(708,300)],2.4,3.4),([(655,164),(664,200),(660,240)],2,2),([(735,155),(746,200),(742,240)],2,1.8)])
# 牌（只投影、不入鏡）
def quad(name,w,h,z,cx=353,cy=455,deg=8,dx=0):
    c,s=math.cos(math.radians(deg)),math.sin(math.radians(deg)); P=[(cx+dx+x*c-y*s,cy+x*s+y*c,z) for x,y in((-w/2,-h/2),(w/2,-h/2),(w/2,h/2),(-w/2,h/2))]
    m=bpy.data.meshes.new(name); m.from_pydata(P,[],[(0,1,2,3)]); o=bpy.data.objects.new(name,m); sc.collection.objects.link(o); return o
card=quad('card',472,661,-3); wm=bpy.data.materials.new('w'); wm.use_nodes=True; next(n for n in wm.node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs['Base Color'].default_value=(.8,.8,.78,1); card.data.materials.append(wm)
catch=quad('catch',1500,1500,-1); catch.is_shadow_catcher=True; catch.data.materials.append(wm)
sc.render.engine='CYCLES'; sc.cycles.samples=SAMPLES; sc.cycles.use_denoising=False; sc.cycles.use_auto_tile=True; sc.cycles.tile_size=512; sc.cycles.device='CPU'; sc.render.threads_mode='FIXED'; sc.render.threads=4; sc.render.film_transparent=True; sc.view_settings.view_transform='Standard'
sc.render.resolution_x=int((X1-X0)*Q); sc.render.resolution_y=int((Y1-Y0)*Q)
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); cam.data.type='ORTHO'; cam.data.ortho_scale=max(X1-X0,Y1-Y0); cam.data.clip_end=5000; sc.collection.objects.link(cam); sc.camera=cam
# 座標 y 向下，算出來的圖上下顛倒，存檔時翻回來
cam.matrix_world=Matrix(((1,0,0,(X0+X1)/2),(0,1,0,(Y0+Y1)/2),(0,0,1,2000),(0,0,0,1)))
def area(pos,target,size,power,color):
    l=bpy.data.lights.new('a','AREA'); l.shape='DISK'; l.size=size; l.energy=power; l.color=color; o=bpy.data.objects.new('a',l); o.location=pos; o.rotation_euler=(Vector(target)-Vector(pos)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o)
area((-250,-900,1150),(330,430,0),520,LIGHT[0],(1,.95,.86)); area((1300,300,900),(400,500,0),900,LIGHT[1],(1,.80,.72))
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(LIGHT[2],LIGHT[2]*.93,LIGHT[2]*.86,1)
hands=[o for o in bpy.data.objects if o.name in HI+LO]
def shot(path):
    sc.render.filepath=path; bpy.ops.render.render(write_still=True)
    im=Image.open(path); im.transpose(Image.FLIP_TOP_BOTTOM).save(path)
for o in hands: o.visible_camera=o.name in HI
bb=np.vstack([np.array(o.bound_box) for o in hands if o.name in HI]); sc.render.use_border=True
def border(e):
    sc.render.border_min_x=max(0,(bb[:,0].min()-e-X0)/(X1-X0)); sc.render.border_max_x=min(1,(bb[:,0].max()+e-X0)/(X1-X0)); sc.render.border_min_y=max(0,(bb[:,1].min()-e-Y0)/(Y1-Y0)); sc.render.border_max_y=min(1,(bb[:,1].max()+e-Y0)/(Y1-Y0))
border(8); card.visible_camera=False; catch.hide_render=True; shot(f'{OUT}/{LAYER}.png')
if LAYER in ('left-front','left-thumb','right-thumb'):
    for o in hands: o.visible_camera=False; o.hide_render=o.name not in HI
    border(170); card.hide_render=True; catch.hide_render=False; shot(f'{OUT}/{LAYER}-shadow.png')
