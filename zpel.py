"""Z-Anatomy の骨盤部の形を、アプリの座標（x 左＋, y 腹側＋, z 尾側＋, cm）で書き出す → zpel.npz"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import bpy, numpy as np, re, json, time
t=time.time(); bpy.ops.wm.open_mainfile(filepath=ROOT+'zsrc/blend/Startup.blend', load_ui=False, use_scripts=False)
dg=bpy.context.evaluated_depsgraph_get(); O={}; info=[]
bad=re.compile(r'\.(i|j|ol|or|el|er|e\d+[lr]?|o\d+[lr]?|g|st|t)$')
lo=np.array([-14,-11,-3.]); hi=np.array([14,12,27.])
for o in bpy.data.objects:
    if o.type not in('MESH','CURVE') or bad.search(o.name): continue
    try: e=o.evaluated_get(dg); m=e.to_mesh()
    except Exception as ex: continue
    if m is None or len(m.polygons)<8: 
        if m is not None: e.to_mesh_clear()
        continue
    V=np.empty(len(m.vertices)*3); m.vertices.foreach_get('co',V); V=V.reshape(-1,3); M=np.array(o.matrix_world); V=V@M[:3,:3].T+M[:3,3]
    V=np.c_[V[:,0]*100,-V[:,1]*100,100*(1.040-V[:,2])]
    a,b=V.min(0),V.max(0); inside=((V>lo)&(V<hi)).all(1).mean()
    if inside<.25: e.to_mesh_clear(); continue
    m.calc_loop_triangles(); F=np.empty(len(m.loop_triangles)*3,'i4'); m.loop_triangles.foreach_get('vertices',F); F=F.reshape(-1,3)
    O[o.name+'|V']=V.astype('f4'); O[o.name+'|F']=F[:,::-1]; info.append([o.name,len(V),a.round(1).tolist(),b.round(1).tolist(),round(float(inside),2)]); e.to_mesh_clear()
np.savez_compressed(ROOT+'zpel.npz',**O); json.dump(info,open(ROOT+'zpel.json','w'),ensure_ascii=False)
print('OK',len(info),round(time.time()-t,1),'s')
