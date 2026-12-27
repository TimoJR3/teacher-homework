# Atelier: millimetre-scale woven cloth and foil for the 4.52 x 6 board.
# Blender 4.3.2. Run on a new scene. This edition uses the original Atelier animation rig.
import bpy as b, os, numpy as np, base64, ctypes as ct
from mathutils import Vector
from math import sin,cos,pi
tone=os.environ.get("COVER","sage")
width=int(os.environ.get("WIDTH","1440"))
height=width*4//3
samples=int(os.environ.get("SAMPLES","6"))
s=b.context.scene
s.render.engine='CYCLES'
s.cycles.samples=samples
s.cycles.max_bounces=1
s.cycles.use_denoising=False
s.world.use_nodes=True
s.world.node_tree.nodes.get('Background').inputs[0].default_value=(.94,.97,1.,1)
s.world.node_tree.nodes.get('Background').inputs[1].default_value=.145
b.ops.object.select_all(action='SELECT')
b.ops.object.delete()
def matte(name,color,cloth=False,metal=False):
 mat=b.data.materials.new(name)
 mat.use_nodes=True
 nt=mat.node_tree
 new=nt.nodes.new
 link=nt.links.new
 bs=nt.nodes.get("Principled BSDF")
 bs.inputs['Base Color'].default_value=(*color,1)
 bs.inputs['Roughness'].default_value=.71 if cloth else .45
 bs.inputs['Metallic'].default_value=.24 if metal else 0
 if cloth:
  pos=new('ShaderNodeTexCoord').outputs['Object']
  def wave(axis,k):
   t=new('ShaderNodeTexWave')
   t.bands_direction=axis
   t.inputs['Scale'].default_value=k
   t.inputs['Distortion'].default_value=.38
   t.inputs['Detail Scale'].default_value=.8
   link(pos,t.inputs['Vector'])
   return t.outputs[0]
  def combine(x,y,op):
   n=new("ShaderNodeMath");n.operation=op
   link(x,n.inputs[0]);link(y,n.inputs[1]);return n.outputs[0]
  noise=new('ShaderNodeTexNoise')
  noise.inputs['Scale'].default_value=81
  link(pos,noise.inputs['Vector'])
  thread=combine(combine(wave('X',13),wave('Y',10.7),'MULTIPLY'),noise.outputs[0],'ADD')
  bump=new('ShaderNodeBump')
  bump.inputs['Strength'].default_value=.55
  bump.inputs['Distance'].default_value=.00225
  link(thread,bump.inputs['Height']);link(bump.outputs[0],bs.inputs['Normal'])
  bs.inputs['Sheen Weight'].default_value=.08
 return mat
col,ink={'sage':((.236,.36,.285),(.004,.021,.015)),'iris':((.36,.34,.51),(.017,.01,.039)),'rose':((.56,.325,.28),(.062,.014,.017))}[tone]
linen=matte('Washed linen',col,True)
band=matte('Book cloth',tuple(c*.66 for c in col),True)
printInk=matte('Pigment',ink)
gold=matte('Champagne foil',(.89,.54,.2),False,True)
shade=matte('Pressed edge',tuple(c*.48 for c in col))
glint=matte('Glint',(.96,.81,.56))
def block(name,x,y,z,w,h,d,m,r=0):
 b.ops.mesh.primitive_cube_add(size=1,location=(x,y,z))
 ob=b.context.object; ob.name=name; ob.dimensions=(w,h,d)
 b.ops.object.transform_apply(location=False,rotation=False,scale=True)
 ob.data.materials.append(m)
 if r:
  edge=ob.modifiers.new('Turn-in','BEVEL');edge.width=r;edge.segments=7
  ob.modifiers.new('Normals','WEIGHTED_NORMAL')
 return ob
block('Linen',0,0,.038,4.52,6,.076,linen,.035)
block('Case joint',-2.125,0,.043,.266,6,.103,band,.047)
block('Hinge shadow',-1.956,0,.075,.026,6,.005,shade,.002)
block('Hinge highlight',-1.935,0,.076,.008,6,.003,linen)
root='/usr/share/fonts/truetype/artifacts/playfair-display/'
def text_obj(name,body,y,w,font,m,sp=1):
 b.ops.object.text_add()
 ob=b.context.object; ob.name=name
 curve=ob.data
 curve.body=body;curve.align_x='CENTER';curve.align_y='CENTER'
 curve.font=b.data.fonts.load(root+'PlayfairDisplay_400Regular'+font+'.ttf',check_existing=True)
 curve.space_character=sp;curve.resolution_u=18;curve.extrude=.003;curve.bevel_depth=.00025;curve.bevel_resolution=3
 b.context.view_layer.update()
 factor=w/ob.dimensions.x;ob.scale=(factor,factor,1)
 corners=ob.bound_box
 ob.location=(.1-(corners[0][0]+corners[6][0])*factor/2,y-(corners[0][1]+corners[6][1])*factor/2,.079)
 b.ops.object.convert(target='MESH')
 ob.data.materials.append(m)
 return ob
text_obj('Title','Тетрадь',.65,2.95,'',printInk)
text_obj('Subtitle','с пометками',.01,2.4,'_Italic',printInk,1.04)
def stripe(x,y,w,d,m):
 block('Foil rule',x,y,.078,w,d,.0038,m,.0017)
for offset in [-1,1]:
 stripe(.1+offset*.67,1.46,1.07,.0085,gold)
stripe(.1,-.507,2.42,.009,gold)
def diamond(x,y,w,h):
 verts=[(x-w,y,.079),(x,y+h,.079),(x+w,y,.079),(x,y-h,.079),(x-.007,y+.006,.094)]
 mesh=b.data.meshes.new('Stamp');mesh.from_pydata(verts,[],[(i,4,(i+1)%4) for i in range(4)])
 ob=b.data.objects.new('Stamp',mesh); s.collection.objects.link(ob)
 mesh.materials.append(gold); mesh.materials.append(glint)
 mesh.polygons[0].material_index=1
diamond(.1,1.46,.065,.091)
for a in [-1,1]:
 stripe(.105+1.81*a,0,.013,5.25,gold)
for a in [-1,1]:stripe(.105,a*2.625,3.63,.013,gold)
text_obj('Colophon','ENGLISH',-2.18,.92,'',printInk,1.55)
for ob in list(s.objects):
 if ob.type=='MESH':ob.select_set(True)
b.ops.object.light_add(type='SUN',location=(-3,4,5))
sun=b.context.object;sun.rotation_euler=(.47,-.64,0);sun.data.energy=3.35;sun.data.angle=.12
b.ops.object.light_add(type='SUN',location=(3,-4,5))
fill=b.context.object;fill.rotation_euler=(-.5,.44,0);fill.data.energy=1.1;fill.data.angle=.18
b.ops.mesh.primitive_plane_add(size=2,location=(0,0,0))
plane=b.context.object;plane.name='Bake target';plane.scale=(2.26,3,1)
b.ops.object.transform_apply(location=False,rotation=False,scale=True)
im=b.data.images.new("Front",width=width,height=height,float_buffer=True)
mat=b.data.materials.new('Target');mat.use_nodes=True
plane.data.materials.append(mat)
tex=mat.node_tree.nodes.new('ShaderNodeTexImage');tex.image=im
mat.node_tree.nodes.active=tex
for ob in s.objects:ob.select_set(ob.type=='MESH')
b.ops.object.bake(type='COMBINED',use_selected_to_active=True,cage_extrusion=.2,max_ray_distance=.3,margin=2)
pixels=np.empty(width*height*4,dtype=np.float32)
im.pixels.foreach_get(pixels)
rgb=pixels.reshape(height,width,4)[::-1,:,:3]
rgb=np.clip(rgb,0,1)
pixels=np.ascontiguousarray((np.where(rgb<.0031308,12.92*rgb,1.055*rgb**(1/2.4)-.055)*255+.5).astype('uint8'))
lib=ct.CDLL('libwebp.so.7')
pointer=ct.c_void_p()
n=lib.WebPEncodeRGB(ct.c_void_p(pixels.ctypes.data),width,height,width*3,ct.c_float(82),ct.byref(pointer))
print('REPORT',tone,width,height,n,len(s.objects))
print("WEBP",base64.b64encode(ct.string_at(pointer,n)).decode())
lib.WebPFree(pointer)

import bpy as b, math, json
from math import sin, cos, pi
from mathutils import Vector
s=b.context.scene

# Rebuild the hinge assembly directly from the Atelier motion source.
# Use the meshes from the cloth bake, without any archive dependency.
b.data.objects.remove(plane,do_unlink=True)
board=[ob for ob in s.objects if ob.type=='MESH']
def empty(name):
 ob=b.data.objects.new(name,None)
 s.collection.objects.link(ob)
 return ob
book=empty('Тетрадь.001')
pivot=empty('Переплёт • ось обложки')
pivot.parent=book
for ob in board:
 ob.parent=pivot;ob.location+=Vector((2.26,0,-.045))
paper=matte('Paper',(.955,.924,.83))
for i in range(9):
 leafblock=block('Page block',0,0,.081+i*.039,4.4,5.86,.039,paper,.009)
 leafblock.parent=book
block('Back cover',0,0,.032,4.52,6,.064,linen,.03).parent=book
b.ops.object.camera_add()
s.camera=b.context.object
s.frame_start=1
s.frame_end=139
s.render.fps=60
s.render.resolution_x=1500
s.render.resolution_y=1080
s.render.resolution_percentage=100
s.frame_set(1)
# Скруглённый тканевый корешок на задней крышке.
b.ops.mesh.primitive_cube_add(size=1,location=(-2.253,0,.224))
spine=b.context.object
spine.name='Льняной корешок'
spine.dimensions=(.136,5.975,.443)
b.ops.object.transform_apply(location=False,rotation=False,scale=True)
spine.parent=book
spine.data.materials.append(b.data.objects['Linen'].data.materials[0])
edge=spine.modifiers.new('Закругление','BEVEL')
edge.width=.063
edge.segments=8
spine.modifiers.new('Нормали','WEIGHTED_NORMAL')
# Полоска соединяет первый лист с блоком бумаги на всём пути.
gutter=b.data.meshes.new('Проклейка')
gutter.from_pydata([(0,0,0)]*12,[],[(i,i+2,i+3,i+1) for i in range(0,10,2)])
joint=b.data.objects.new('Сгиб у корешка',gutter)
s.collection.objects.link(joint)
joint.parent=book
joint.data.materials.append(paper)
for poly in gutter.polygons:poly.use_smooth=True
# Форзац сохраняет длину при изгибе. Свободный край движется с задержкой.
N=16
verts=[(0,0,0)]*(2*N+2)
mesh=b.data.meshes.new('Форзац • бумага')
mesh.from_pydata(verts,[],[(2*j,2*j+2,2*j+3,2*j+1) for j in range(N)])
leaf=b.data.objects.new('Форзац',mesh)
s.collection.objects.link(leaf)
leaf.parent=book
leaf.data.materials.append(paper)
leaf.modifiers.new('Толщина бумаги','SOLIDIFY').thickness=.004
sub=leaf.modifiers.new('Сгиб','SUBSURF')
sub.levels=2
for f in mesh.polygons:f.use_smooth=True
camera=s.camera
camera.data.type='PERSP'
camera.data.sensor_fit='HORIZONTAL'
camera.data.sensor_width=36
camera.data.lens=72
camera.data.dof.use_dof=False
def key(obj,prop,v,f):
 setattr(obj,prop,v); obj.keyframe_insert(data_path=prop,frame=f)
def ease(t):
 t=max(0,min(1,t))
 return t*t*t*(10+t*(-15+6*t))
for f,name in [(1,'Обложка'),(16,'Начало'),(62,'Переплёт'),(94,'Форзац'),(133,'Вход')]:
 s.timeline_markers.new(name,frame=f)
for f in range(1,140,2):
 t=(f-1)/60
 p=ease((t-.04)/1.76)
 r=ease((t-.04)/2.12)
 a=pi*p
 height=.464*(1-p)+.058*p+.14*sin(a)
 key(pivot,'location',(-2.26-.043*p,0,height),f)
 key(pivot,'rotation_euler',(0,-a,0),f)
 key(camera,'location',(-2.26*r,0,20.41-.27*(1-r)+3.35*sin(pi*r)),f)
 key(camera,'rotation_euler',(0,0,-.065*(1-r)),f)
 q=ease((t-.45)/1.62)
 x=-2.202-.135*q; z=.419-.304*q+.075*sin(pi*q)
 for i in range(6):
  u=i/5
  for j in range(2):
   key(gutter.vertices[2*i+j],'co',(-2.154*(1-u)+x*u,(-1+2*j)*2.925,.414*(1-u)+z*u+.012*sin(pi*u)),f)
 for i in range(N+1):
  if i:
   u=(i-.5)/N
   angle=pi*ease((t-.45-.21*u)/1.565)
   x+=4.386/N*cos(angle); z+=4.386/N*sin(angle)
  for j in range(2):
   key(mesh.vertices[2*i+j],'co',(x,(-1+2*j)*2.925,z),f)
for owner in (pivot,camera,mesh,gutter):
 for fc in owner.animation_data.action.fcurves:
  for k in fc.keyframe_points:k.interpolation='LINEAR'
s.frame_set(1)
assert not any(ob.name.startswith('Slot') or (ob.name.startswith('Mark.') and 2<=int(ob.name.split('.')[-1])<=33) for ob in book.children_recursive)
assert spine.visible_camera and not spine.hide_render
print('BINDING',spine.name,'0 rings, 0 slots')
frames=[]
for f in range(1,140,2):
 s.frame_set(f)
 b.context.view_layer.update()
 frames.append([round(x,5) for x in [camera.location.x,camera.location.z,camera.rotation_euler.z,pivot.location.x,pivot.location.z,-pivot.rotation_euler.y]+[d for v in list(mesh.vertices)[::2] for d in (v.co.x,v.co.z)]])
s.frame_set(1)
print("ANIMDATA",json.dumps(frames,separators=(',',':')))
print("ANIMREPORT",s.render.fps,s.frame_end,len(s.objects),[len(ob.animation_data.action.fcurves) for ob in (pivot,camera,mesh,gutter)])
