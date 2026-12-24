"""大網の形を、腹腔鏡の位置と正面から簡単な陰影で描く（Cycles）：omview.py 形.npz（V,D）出力名 [両面]"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys; import numpy as np, json, bpy, time
B=ROOT; d=json.load(open(B+'om/dump.json')); Z=np.load(sys.argv[1]); out=sys.argv[2]; t0=time.time()
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc=bpy.context.scene; toB=lambda V:np.stack([V[:,0],-V[:,2],V[:,1]],1)*.1
def add(n,V,I,c,r=.35,sm=True):
    me=bpy.data.meshes.new(n); me.from_pydata(toB(np.asarray(V,float)).tolist(),[],np.asarray(I).tolist()); me.update(); 
    if sm: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    o=bpy.data.objects.new(n,me); sc.collection.objects.link(o); m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=r; me.materials.append(m); return o
COL=dict(stom=(.62,.25,.27),colT=(.78,.45,.36),colA=(.78,.45,.36),colD=(.78,.45,.36),liver=(.28,.07,.08),gb=(.35,.42,.28),spleen=(.2,.02,.05),lomen=(.8,.6,.3),duod=(.7,.35,.3),mcol=(.8,.6,.25))
for k,c in COL.items(): add(k,np.array(d['o'][k]['p']).reshape(-1,3),np.array(d['o'][k]['i']).reshape(-1,3),c)
add('omen',Z['V'],Z['D'],(.80,.47,.08),.4)
if 'V2' in Z: add('omen2',Z['V2'],Z['D2'],(.80,.47,.08),.4)
sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=14; sc.cycles.use_denoising=False; sc.render.resolution_x=640; sc.render.resolution_y=420; w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.02,.02,.02,1)
from mathutils import Vector
def shot(n,p,t,fov,e):
    cam=bpy.data.cameras.new(n); cam.angle=np.radians(fov); o=bpy.data.objects.new(n,cam); sc.collection.objects.link(o); P=Vector(toB(np.array([p],float))[0]); T=Vector(toB(np.array([t],float))[0]); o.location=P; o.rotation_euler=(T-P).to_track_quat('-Z','Y').to_euler(); sc.camera=o
    L=bpy.data.lights.new(n+'l','POINT'); L.energy=e; L.shadow_soft_size=.03; lo=bpy.data.objects.new(n+'l',L); sc.collection.objects.link(lo); lo.location=P; sc.render.filepath=B+'om/%s_%s.png'%(out,n); bpy.ops.render.render(write_still=True); bpy.data.objects.remove(lo)
shot('lap',(0,11.4,-1.0),(0,8.0,-7.5),88,9); shot('lap2',(5.5,10.2,-1.5),(0,8,-9),88,9); shot('front',(0,44,4),(0,4,-8),32,420); shot('side',(26,26,14),(0,6,-9),32,420)
from subprocess import run
print('%.1fs'%(time.time()-t0))
