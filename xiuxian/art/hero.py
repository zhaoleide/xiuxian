"""陆青舟. Build with blender -b -t 4 -P xiuxian/art/hero.py"""
from math import sin, cos, pi, radians, sqrt
from pathlib import Path
import bpy
from mathutils import Vector as V, Quaternion as Q

out = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 100
scene.frame_start = 0
scene.frame_end = 200
data = bpy.data
arm = data.armatures.new("Qingzhou")
rig = data.objects.new("Lu", arm)
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")
pivots = {}
parents = {}


def joint(name, point, parent=None):
    b = arm.edit_bones.new(name)
    b.head = pivots[name] = V(point)
    b.tail = b.head + V((0,.08,0))
    parents[name] = parent
    if parent:
        b.parent = arm.edit_bones[parent]


joint("Hip", (0,0,.99))
joint("Chest", (0,0,1.075), "Hip")
joint("Head", (0,0,1.53), "Chest")
joint("Locks", (0,.07,1.78), "Head")
joint("Silk", (0,.085,1.81), "Head")
sides = ((-1,"R"),(1,"L"))
for s,k in sides:
    joint("Thigh"+k, (.098*s,0,.99), "Hip")
    joint("Shin"+k, (.098*s,0,.54), "Thigh"+k)
    joint("Boot"+k, (.098*s,0,.09), "Shin"+k)
    joint("Upper"+k, (.194*s,0,1.44), "Chest")
    joint("Lower"+k, (.194*s,0,1.125), "Upper"+k)
    joint("Fist"+k, (.194*s,0,.785), "Lower"+k)
    joint("Skirt"+k, (.105*s,.04,1.01), "Hip")
joint("Blade", (-.194,0,.785), "FistR")
joint("Tip", (-.194,-1.075,.785), "Blade")
bpy.ops.object.mode_set(mode="OBJECT")

verts, faces, slots, weights, materials = [], [], [], [], []


def dye(name, rgb, metal=0):
    m = data.materials.new(name)
    c = [((v/255+.055)/1.055)**2.4 for v in bytes.fromhex(rgb)] + [1]
    m.diffuse_color = c
    m.use_nodes = True
    bs = m.node_tree.nodes['Principled BSDF'].inputs
    bs['Base Color'].default_value = c
    bs['Roughness'].default_value = .36 if metal else .77
    bs['Metallic'].default_value = metal
    materials.append(m)
    return len(materials)-1


hair = dye('Ink','171723')
glint = dye('Hair sheen','32313f')
skin = dye('Skin','eeb596')
lip = dye('Warm shade','a45040')
robe = dye('Hemp','f8edda')
shadow = dye('Seam','b8a085')
light = dye('Flax','fffaf0')
teal = dye('Cloud fabric','578493')
blue = dye('Slate','284756')
mist = dye('Surf','94b7bb')
night = dye('Trousers','272432')
boot = dye('Cowhide','342529')
strap = dye('Oak','753d2a')
gold = dye('Brass','ffc573',.26)
silk = dye('Cinnabar','ed2918')
darkred = dye('Vermilion','9e211c')
edge = dye('Silver','eefcff',.12)
steel = dye('Steel','809eba',.24)


def loft(bone, color, rings, cap=True, smooth=True):
    n = len(rings[0])
    start = len(verts)
    for ring in rings:
        verts.extend(ring)
        weights.extend([bone]*n)
    def face(idx, mat):
        faces.append(idx)
        slots.append((mat,smooth))
    for row in range(len(rings)-1):
        i = start+n*row
        for a in range(n if cap else n-1):
            j, h = i+a, i+(a+1)%n
            face([j,h,h+n,j+n], color(a,row) if callable(color) else color)
    if cap:
        m = color(0,0) if callable(color) else color
        face(list(reversed(range(start,start+n))),m)
        face(list(range(len(verts)-n,len(verts))),m)


def profile(b, c, x, rows, n=16, fold=0):
    rings = []
    for z,w,d,*offset in rows:
        y = offset[0] if offset else 0
        ring=[]
        for i in range(n):
            a = i*2*pi/n
            f = 1 + fold*(sin(7*a+4*z)+.45*cos(4*a-8*z))
            ring.append((x+w*f*cos(a), y+d*f*sin(a), z))
        rings.append(ring)
    loft(b,c,rings)


def oval(b,c,x,y,z,w,d,h,n=10):
    profile(b,c,x,[(z+h*sin(t),w*cos(t),d*cos(t),y)
                   for t in (-1.46,-.91,-.42,0,.42,.91,1.46)],n)


def cord(b,c,rows,n=8):
    points = [V(r[:3]) for r in rows]
    rings = []
    u=V((1,0,0))
    for i,(_,_,_,w,*depth) in enumerate(rows):
        t=(points[min(i+1,len(points)-1)]-points[max(i-1,0)]).normalized()
        if abs(u.dot(t))>.98:
            u=V((0,0,1))
        v=t.cross(u).normalized()
        u=v.cross(t)
        d = depth[0] if depth else w
        rings.append([points[i]+u*(w*cos(j*2*pi/n))+v*(d*sin(j*2*pi/n)) for j in range(n)])
    loft(b,c,rings)


# Short crossed coat. Woven lapels wrap the neck, gathered above a double belt.
profile('Chest',robe,0,[(1.008,.138,.116),(1.084,.156,.121),(1.113,.177,.139),
        (1.15,.151,.124),(1.32,.195,.14),(1.405,.215,.132),(1.453,.202,.111),
        (1.478,.164,.093),(1.52,.077,.076)],32,.039)
profile('Chest',skin,0,[(1.47,.068,.073),(1.6,.057,.064)])
for s,k in sides:
    for color,w,dy in [(shadow,.037,0),(light,.029,-.006)]:
        cord('Chest',color,[(s*.043,.054,1.535,w,.018),(s*.087,-.028,1.51,w,.017),
            (s*.078,-.101+dy,1.435,w,.018),(s*.026,-.139+dy,1.358,w,.016),
            (-s*.086,(-.132 if s==1 else -.076)+dy,1.265 if s==1 else 1.206,w,.011),
            (-s*.142,-.05,1.12,.016,.008)])
profile('Hip',night,0,[(.884,.165,.126),(1.02,.162,.122),(1.083,.157,.128)])
for z,w,h,col in [(1.038,.173,.052,boot),(1.083,.173,.009,strap),(.992,.179,.008,strap),
                  (1.022,.18,.012,strap),(1.045,.177,.005,gold)]:
    profile('Hip',col,0,[(z-h,w,w*.775),(z+h,w,w*.775)],24)
oval('Hip',gold,0,-.14,1.038,.05,.017,.046,8)
oval('Hip',teal,0,-.15,1.038,.033,.014,.032,8)
for s,k in sides:
    x=s*.098
    profile('Thigh'+k,night,x,[(.492,.076,.073),(.536,.093,.093),
        (.59,.09,.091),(.76,.115,.122),(.94,.106,.106),(.989,.082,.079)],20,.05)
    profile('Shin'+k,night,x,[(.373,.072,.074),(.438,.101,.101),(.469,.089,.091),
        (.487,.095,.096),(.54,.083,.086),(.58,.052,.056)],20,.058)
    profile('Shin'+k,boot,x,[(.059,.053,.06),(.149,.053,.067),
        (.285,.068,.08),(.379,.071,.075),(.41,.075,.076)])
    for z,w,col in [(.135,.062,strap),(.166,.061,night),(.358,.077,strap),(.388,.079,gold)]:
        profile('Shin'+k,col,x,[(z-.008,w,w+.008),(z+.008,w,w+.008)])
    profile('Boot'+k,hair,x,[(0,.062,.142,-.067),(.027,.068,.151,-.067)])
    profile('Boot'+k,boot,x,[(.026,.069,.152,-.067),(.066,.066,.15,-.067),
        (.089,.062,.117,-.04),(.119,.056,.076),(.151,.05,.048)])
    # Layered, fluted coat tails. Panel borders follow the hem.
    for panel,(start,end,length,col,trim) in enumerate([
            (-.82,1.68,.532,blue,teal),(-.32,1.09,.59,teal,mist),(.89,1.65,.49,blue,gold)]):
        rings=[]
        for t in (0,.22,.48,.72,.934,.951,.99,1):
            ring=[]
            for i in range(19):
                a=start+(end-start)*i/18
                f=1+.078*sin(8*a+t*3)+.037*cos(17*a-3*t)
                w=(.161+.159*t+.02*panel*t)*f
                ring.append((s*w*cos(a),(.114+t*.137)*sin(a)*f+t*t*.237,
                             1.015-length*t+.037*t*t*sin(4*a+panel)))
            rings.append(ring[::s])
        loft("Skirt"+k,lambda i,r:trim if r in [4,6] or i==0 else col,rings,False)
    cord("Skirt"+k,strap,[(.14*s,-.052,1.015,.015),(.16*s,.072,.997,.014),
         (.167*s,.178,.933,.012),(.174*s,.346,.864,.009),(.163*s,.452,.741,.004)])
    oval("Skirt"+k,gold,.167*s,.178,.933,.023,.023,.024,8)
    # Full, turned sleeves and leather wrist guards
    x=s*.194
    profile('Upper'+k,robe,x,[(1.104,.079,.082),(1.138,.108,.117),
        (1.193,.102,.106),(1.26,.106,.11),(1.37,.098,.107),
        (1.432,.093,.1),(1.473,.074,.071),(1.488,.041,.039)],24,.058)
    profile('Lower'+k,robe,x,[(1.037,.082,.084),(1.067,.105,.109),
        (1.106,.105,.106),(1.144,.087,.091),(1.18,.06,.064)],24,.059)
    profile('Lower'+k,shadow,x,[(1.028,.091,.096),(1.053,.096,.101)])
    profile('Lower'+k,light,x,[(1.036,.096,.1),(1.06,.1,.105)],20,.04)
    profile('Lower'+k,boot,x,[(.828,.046,.05),(.978,.074,.073),(1.047,.069,.07)])
    for z,w,col in [(.852,.054,strap),(.869,.055,gold),(.978,.078,strap),(.995,.076,gold)]:
        profile('Lower'+k,col,x,[(z-.007,w,w),(z+.007,w,w)])
    oval('Fist'+k,skin,x,0,.787,.049,.058,.073)
    for j in range(4):
        yy=.04-j*.025
        end=.743 if k=='R' else .676+.008*abs(j-2)
        cord('Fist'+k,skin,[(x,yy,.793,.015),(x-s*.023,yy,end,.014),
                           (x-s*.042,yy,end+.009,.009)],6)
    oval('Fist'+k,skin,x-s*.039,-.028,.802,.022,.033,.04)

# Jaw, brow, tied hair and free strands
profile("Head",skin,0,[(1.534,.024,.04,-.055),(1.567,.064,.08,-.023),
    (1.61,.085,.096,-.011),(1.65,.092,.098,-.009),(1.7,.093,.111),
    (1.76,.077,.088),(1.79,.046,.054)],24)
profile("Head",skin,0,[(1.604,.012,.017,-.106),(1.612,.016,.022,-.105),
                         (1.671,.009,.009,-.1)])
oval("Head",lip,0,-.105,1.582,.023,.003,.004)
oval("Head",hair,0,.025,1.705,.115,.117,.116,20)
for s,k in sides:
    oval("Head",skin,s*.093,0,1.623,.017,.018,.03)
    cord("Head",hair,[(s*.015,-.107,1.652,.005),(s*.05,-.093,1.663,.007),
        (s*.068,-.08,1.663,.001)])
    cord("Head",hair,[(s*.017,-.106,1.636,.002),(s*.037,-.099,1.636,.006),
        (s*.062,-.084,1.641,.002)])
    for i in range(5):
        t=i*.01
        cord("Head",hair if i!=2 else glint,[(s*.01,-.078+t,1.743+t,.028),
            (s*.073,-.078+t,1.697+t,.033),(s*.09,-.042+t,1.679+t,.026),
            (s*.081,.067,1.725+t,.034),(0,.099,1.793,.026)])
    cord("Head",hair,[(s*.028,-.083,1.752,.024),(s*.07,-.1,1.683,.017),
                      (s*.077,-.085,1.589,.009),(s*.064,-.101,1.517-.026*s,.001)])
    cord("Head",hair,[(s*.084,.025,1.69,.021),(s*.074,.051,1.56,.017),
                      (s*.094,-.04,1.421,.002)])
oval("Head",hair,0,.083,1.816,.065,.062,.063)
for z,col,r in [(1.793,darkred,.074),(1.81,gold,.068)]:
    profile("Head",col,0,[(z-.007,r,r,.085),(z+.007,r,r,.085)])
cord("Head",gold,[(-.115,.087,1.819,.002),(.113,.084,1.834,.007)])
for i in range(-3,4):
    x=i*.018
    cord("Locks",hair if i!=1 else glint,[(0,.098,1.81,.047),(x*.74,.182,1.742,.037),
        (x,.204,1.63,.033),(x,.246+.01*i,1.509,.027),
        (x+.024,.318,1.411+.019*i,.015),(x-.011,.403+.034*sin(i),1.379+.041*i,.001)])
for s,k in sides:
    cord("Silk",silk if s>0 else darkred,[(0,.113,1.809,.018,.008),
        (.034*s,.216,1.801,.028,.009),(.063*s,.341,1.73+.035*s,.032,.01),
        (.04*s,.496,1.716+.048*s,.032,.008),(.06*s,.62+.07*s,1.745+.029*s,.025,.007),
        (.09*s,.751+.086*s,1.661+.043*s,.001,.003)],6)

# Scabbard and brass ferrules at the left hip
for a,b,w,c in [(0,1,.031,boot),(0,.07,.036,gold),(.19,.25,.037,strap),
                (.44,.46,.034,gold),(.95,1.02,.032,gold)]:
    cord("Hip",c,[(.197+t*.13,-.102+t*.835,1.044-t*.5,w*.71,w) for t in (a,b)])

# Blade has a diamond cross section and a bright cutting edge
x,z=-.194,.785
for a,b,w,c in [(-.167,.139,.023,boot),(-.17,-.139,.034,gold),(.088,.124,.031,gold)]:
    cord("Blade",c,[(x,-a,z,w),(x,-b,z,w)])
cord("Blade",gold,[(x,-.156,z-.102,.013),(x,-.121,z-.056,.021),
                   (x,-.124,z,.034),(x,-.121,z+.056,.021),(x,-.156,z+.102,.013)])
cord("Blade",lambda i,r: edge if i in [0,2] else steel,[
    (x,-.123,z,.011,.042),(x,-.196,z,.01,.036),(x,-.943,z,.007,.025),
    (x,-1.075,z,.0004,.0006)],4)

mesh = data.meshes.new("Wu")
mesh.from_pydata(verts,[],faces)
hero = data.objects.new("Qingzhou",mesh)
scene.collection.objects.link(hero)
for mat in materials:
    mesh.materials.append(mat)
for face,(slot,smooth) in zip(mesh.polygons,slots):
    face.material_index=slot
    face.use_smooth=smooth
for name in pivots:
    ids = [i for i,b in enumerate(weights) if name==b]
    hero.vertex_groups.new(name=name).add(ids,1,'REPLACE')
hero.parent=rig
hero.modifiers.new('Deform','ARMATURE').object=rig

# Two-link inverse kinematics. Solve hands and planted feet in world space.
down = V((0,0,-1))
X,Y,Z = (1,0,0),(0,1,0),(0,0,1)
def rot(axis,a):
    return Q(axis,radians(a))


def limb(start,end,pole,a,b):
    delta = end-start
    d = min(delta.length,a+b-.0001)
    t = delta.normalized()
    side = (V(pole)-t*t.dot(V(pole))).normalized()
    l = (a*a-b*b+d*d)/(2*d)
    mid = start+t*l+side*sqrt(max(0,a*a-l*l))
    return down.rotation_difference(mid-start),down.rotation_difference(start+t*d-mid)


def pose(name,f,duration):
    t = f/duration
    cycle=2*pi*t
    run=name=="Run"
    attack=name.startswith("Slash")
    j=int(name[-1]) if attack else 0
    breath=sin(cycle) if name=="Idle" else 0
    power=sin(pi*t)**2
    flinch=power if name=="Hurt" else 0
    dash=power if name=="Dodge" else 0
    cast=power if name=="Cast" else 0
    # Interpolate anticipation, sweep, follow-through, then recovery
    def curve(*values):
        ticks=(0,10,12,17,22,26,40)
        for i,(a,b) in enumerate(zip(ticks,ticks[1:])):
            if f<=b:
                u=(f-a)/(b-a)
                return values[i]*(1-u)+values[i+1]*u
    reach=curve(0,-.18,.25,1,1,.86,0) if attack else 0
    wind=curve(0,1,.9,.2,0,0,0) if attack else 0
    swing=curve(0,-1,-.79,0,.85,1,0) if attack else 0
    yaw=12+reach*36+(-36 if j==2 else 29 if j==1 else 0)*swing+cast*23
    lean=6+reach*23+dash*42-flinch*27+breath*1.25-wind*6
    height=.951-.165*reach-.219*dash-.089*flinch-.08*wind
    advance=.139*reach
    if run:
        yaw=15*cos(cycle)
        lean=18
        height=.89-.024*sin(2*cycle+.46)
    hip=V((.012*breath,-advance,height))
    qhip=rot(Z,yaw*.26)
    body=rot(X,lean)@rot(Z,yaw)
    world={"Hip":qhip,"Chest":body,"Head":rot(X,6+lean*.32)@rot(Z,yaw*.18)}
    trail=run*23+reach*24+dash*30
    world["Locks"]=rot(Z,8*sin(cycle)+swing*19)@rot(X,trail+3*sin(cycle))
    world["Silk"]=rot(Z,14+13*sin(cycle)+swing*36)@rot(X,trail*.38+6*sin(cycle))
    chest=hip+qhip@V((0,0,.085))
    for s,k in sides:
        p=(t+(.5 if s>0 else 0))%1
        phase=cos(2*pi*p)
        foot=V((s*(.214+.09*dash),-.131*s-s*reach*.247-.153*dash*s,.09))
        toe=0
        if run:
            if p<.4:
                foot=V((s*.113,-.387+1.935*p,.09))
            else:
                u=(p-.4)/.6
                foot=V((s*.113,.387*cos(pi*u)+.112*sin(2*pi*u),.09+.334*sin(pi*u)**1.5))
                toe=48*sin(pi*u)**1.5
        world["Thigh"+k],world["Shin"+k]=limb(hip+qhip@V((s*.098,0,0)),foot,(.36*s,-1,0),.45,.45)
        world["Boot"+k]=rot(Z,s*(5 if run else 17))@rot(X,toe)
        world["Skirt"+k]=rot(Z,s*5+8*sin(cycle)+swing*23)@rot(X,trail+3*sin(cycle)+run*8*phase)
        shoulder=chest+body@V((s*.194,0,.365))
        hand=V((s*.346,-.303 if s<0 else -.072,-.51 if s<0 else -.556))
        if run:
            hand=V((s*.321,-.217+.374*phase,-.33-.122*phase))
        if s<0:
            hand+=V((.08*dash-.063*cast,.631*dash+.442*cast,.108*flinch+.265*dash))
            if attack:
                hand+=V((.207*reach+(.14 if j==3 else .265)*swing*(-1 if j==2 else 1),
                         -.71*reach+(-.171 if j==2 else .154)*wind,(1.01 if j==3 else .42)*wind+.56*reach-.18*swing))
        else:
            hand+=V((.209*reach-.145*cast,.689*reach+.386*dash-.541*cast,
                     .51*reach+.608*cast+.212*flinch))
        upper,lower=limb(shoulder,chest+hand,(.66*s,1,-.76),.315,.34)
        world["Upper"+k],world["Lower"+k]=upper,lower
        world["Fist"+k]=lower if s>0 else Q()
    angle=-29+breath*2-93*run-103*dash-61*cast
    pitch=-22+breath*2+18*run+dash*25+flinch*44
    if attack:
        angle=curve(-29,-123,-84,3,75,88,-29) if j==1 else (
            curve(-29,92,76,2,-77,-95,-29) if j==2 else curve(-29,-12,-9,2,-6,-11,-29))
        pitch=curve(-22,96,66,-6,-32,-33,-22) if j==3 else (
            curve(-22,-23,-14,3,26,30,-22) if j==2 else curve(-22,31,21,-3,-22,-27,-22))
    world["Blade"]=world["FistR"]=rot(Z,angle)@rot(X,-pitch)
    world["Tip"]=world["Blade"]
    for bone,parent in parents.items():
        pb=rig.pose.bones[bone]
        q=world[parent].inverted()@world[bone] if parent else world[bone]
        if f>0 and pb.rotation_quaternion.dot(q)<0:
            q.negate()
        pb.rotation_quaternion=q
        pb.keyframe_insert("rotation_quaternion",frame=f)
    root=rig.pose.bones["Hip"]
    root.location=hip-pivots["Hip"]
    root.keyframe_insert("location",frame=f)


anim=rig.animation_data_create()
for name,duration,step in [('Idle',200,5),('Run',56,2),('Slash1',40,1),('Slash2',40,1),
                           ('Slash3',40,1),('Dodge',30,2),('Hurt',32,2),('Cast',60,2)]:
    anim.action=data.actions.new(name)
    anim.action.use_fake_user=True
    for f in range(0,duration+1,step):
        pose(name,f,duration)
anim.action=data.actions['Idle']
scene.frame_set(0)
arm.display_type='STICK'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'bridge.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(out.parent/'assets/bridge.glb'),export_format='GLB',
                          export_animation_mode='ACTIONS',export_force_sampling=False,
                          export_frame_range=False,export_yup=True)
