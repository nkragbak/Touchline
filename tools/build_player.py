"""Build Touchline's footballer: a chunky block body skinned to the CC0 Quaternius UAL skeleton,
the library's locomotion clips, and hand-keyed football moves. Exports player.glb."""
import bpy, bmesh, math, sys
from mathutils import Matrix, Vector, Quaternion

SRC = '/home/user/iafahim/quaternius.universalanimationlibrary.standard/UAL1_Standard.fbx'
OUT = sys.argv[-1] if sys.argv[-1].endswith('.glb') else '/tmp/player.glb'

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=SRC)
arm = bpy.data.objects['Armature']
bpy.data.objects.remove(bpy.data.objects['Mannequin'], do_unlink=True)
for m in list(bpy.data.meshes):
    if m.users == 0: bpy.data.meshes.remove(m)

# ---------- keep the clips we use, under short names ----------
KEEP = {'Idle_Loop': 'Idle', 'Jog_Fwd_Loop': 'Jog', 'Sprint_Loop': 'Sprint'}
for a in list(bpy.data.actions):
    short = a.name.split('|')[-1]
    if short in KEEP: a.name = KEEP[short]; a.use_fake_user = True
    else: bpy.data.actions.remove(a)

# ---------- drop finger bones (no mesh uses them) ----------
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='EDIT')
for eb in list(arm.data.edit_bones):
    if any(f in eb.name for f in ('index', 'middle', 'pinky', 'ring', 'thumb', 'leaf')):
        arm.data.edit_bones.remove(eb)
bpy.ops.object.mode_set(mode='OBJECT')

# ---------- materials ----------
MATS = {}
for name, col in [('Shirt', (0.85, 0.1, 0.1)), ('Shorts', (0.95, 0.95, 0.95)), ('Socks', (0.85, 0.1, 0.1)),
                  ('Trim', (0.95, 0.95, 0.95)), ('Boots', (0.08, 0.08, 0.09)), ('Skin', (0.86, 0.62, 0.46)),
                  ('Hair', (0.25, 0.15, 0.08)), ('Eyes', (0.05, 0.05, 0.07))]:
    m = bpy.data.materials.new(name); m.diffuse_color = (*col, 1)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*col, 1); bsdf.inputs['Roughness'].default_value = 0.8
    MATS[name] = m
MAT_I = {n: i for i, n in enumerate(MATS)}

# ---------- body: rounded blocks, each bound fully to one bone ----------
bm = bmesh.new(); dl = bm.verts.layers.deform.verify()
BONES = [b.name for b in arm.data.bones]
def part(center, size, mat, bone, bevel=0.3, rot=None, seg=2, cuts=None, taper=None, weights=None):
    r = bmesh.ops.create_cube(bm, size=1.0)
    vs = r['verts']
    bmesh.ops.scale(bm, vec=Vector(size), verts=vs)
    edges = list({e for v in vs for e in v.link_edges})
    bmesh.ops.bevel(bm, geom=vs + edges, offset=min(size) * bevel, segments=seg, profile=0.5, affect='EDGES')
    new = [v for v in bm.verts if not v[dl]]
    for c in cuts or []:
        geom = [g for g in set(bm.verts) | set(bm.edges) | set(bm.faces) if (g in new) or (not isinstance(g, bmesh.types.BMVert) and all(v in new for v in g.verts))]
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=Vector((0, 0, c - center[2])), plane_no=Vector((0, 0, 1)))
        new = [v for v in bm.verts if not v[dl]]
    if taper:
        for v in new: k = taper(v.co.z + center[2]); v.co.x *= k; v.co.y *= (1 + (k - 1) * 0.4)
    if rot: bmesh.ops.rotate(bm, verts=new, cent=Vector((0, 0, 0)), matrix=Matrix.Rotation(math.radians(rot[1]), 3, rot[0]))
    bmesh.ops.translate(bm, vec=Vector(center), verts=new)
    gi = BONES.index(bone)
    for v in new:
        if weights:
            for b, w in weights(v.co).items():
                if w > 0.001: v[dl][BONES.index(b)] = w
        else: v[dl][gi] = 1.0
        for f in v.link_faces: f.material_index = MAT_I[mat]
# every new vert lacks a deform entry until assigned: mark existing ones first
def mirror(fn):
    for s, x in (('l', -1), ('r', 1)): fn(s, x)

part((0, 0, 0.93), (0.40, 0.27, 0.22), 'Shorts', 'pelvis')
SPINE = [('pelvis', 0.99), ('spine_01', 1.10), ('spine_02', 1.24), ('spine_03', 1.40)]
def spine_w(co):
    z = co.z
    if z <= SPINE[0][1]: return {SPINE[0][0]: 1}
    if z >= SPINE[-1][1]: return {SPINE[-1][0]: 1}
    for (a, za), (b, zb) in zip(SPINE, SPINE[1:]):
        if za <= z <= zb: t = (z - za) / (zb - za); return {a: 1 - t, b: t}
part((0, 0, 1.25), (0.56, 0.31, 0.50), 'Shirt', 'spine_02', bevel=0.22, seg=3, cuts=[1.06, 1.13, 1.20, 1.27, 1.34, 1.41],
     taper=lambda z: 0.80 + 0.20 * min(1, max(0, (z - 1.02) / 0.34)), weights=spine_w)
part((0, 0.01, 1.505), (0.24, 0.22, 0.05), 'Trim', 'spine_03', bevel=0.4)
part((0, 0.0, 1.53), (0.13, 0.13, 0.10), 'Skin', 'neck_01')
part((0, 0.01, 1.71), (0.36, 0.34, 0.35), 'Skin', 'Head', bevel=0.38, seg=3)
part((0, -0.012, 1.84), (0.38, 0.36, 0.14), 'Hair', 'Head', bevel=0.4, seg=3)
part((0, -0.09, 1.74), (0.38, 0.19, 0.24), 'Hair', 'Head', bevel=0.4, seg=3)
mirror(lambda s, x: part((x * 0.075, 0.176, 1.71), (0.05, 0.02, 0.075), 'Eyes', 'Head', bevel=0.4))
part((0, 0.186, 1.66), (0.055, 0.035, 0.055), 'Skin', 'Head', bevel=0.4)          # nose
mirror(lambda s, x: part((x * 0.29, -0.02, 1.43), (0.24, 0.21, 0.21), 'Shirt', 'upperarm_' + s, bevel=0.35))
mirror(lambda s, x: part((x * 0.405, -0.02, 1.43), (0.035, 0.215, 0.215), 'Trim', 'upperarm_' + s, bevel=0.3))
mirror(lambda s, x: part((x * 0.445, -0.03, 1.43), (0.10, 0.155, 0.155), 'Skin', 'upperarm_' + s))
mirror(lambda s, x: part((x * 0.60, -0.04, 1.43), (0.27, 0.14, 0.14), 'Skin', 'lowerarm_' + s))
mirror(lambda s, x: part((x * 0.78, -0.05, 1.43), (0.13, 0.12, 0.14), 'Skin', 'hand_' + s, bevel=0.42))
mirror(lambda s, x: part((x * 0.105, 0.0, 0.80), (0.23, 0.25, 0.25), 'Shorts', 'thigh_' + s))
mirror(lambda s, x: part((x * 0.10, 0.0, 0.62), (0.19, 0.20, 0.21), 'Skin', 'thigh_' + s))
mirror(lambda s, x: part((x * 0.095, -0.015, 0.48), (0.18, 0.19, 0.07), 'Trim', 'calf_' + s))
mirror(lambda s, x: part((x * 0.093, -0.02, 0.30), (0.17, 0.185, 0.36), 'Socks', 'calf_' + s))
mirror(lambda s, x: part((x * 0.093, 0.0, 0.065), (0.16, 0.27, 0.13), 'Boots', 'foot_' + s, bevel=0.35))
mirror(lambda s, x: part((x * 0.093, 0.155, 0.05), (0.155, 0.11, 0.105), 'Boots', 'ball_' + s, bevel=0.4))

me = bpy.data.meshes.new('Body'); bm.to_mesh(me); bm.free()
body = bpy.data.objects.new('Body', me); bpy.context.collection.objects.link(body)
for m in MATS.values(): me.materials.append(m)
for b in BONES: body.vertex_groups.new(name=b)
# bmesh deform layer indices map to vertex groups by index, created in the same order
body.parent = arm; body.matrix_parent_inverse = arm.matrix_world.inverted()
mod = body.modifiers.new('Armature', 'ARMATURE'); mod.object = arm
for p in me.polygons: p.use_smooth = False

# ---------- hand-keyed football moves ----------
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='POSE')
PB = arm.pose.bones
for pb in PB: pb.rotation_mode = 'QUATERNION'
MW = arm.matrix_world.copy(); MWI = MW.inverted()
DEPTH = sorted(PB, key=lambda p: len(p.parent_recursive))
AX = {'x': Vector((1, 0, 0)), 'y': Vector((0, 1, 0)), 'z': Vector((0, 0, 1))}

def apply_pose(pose):
    """pose: {bone: [(axis, deg), ...], '_off': (dx,dy,dz)}; rotations are about axes of the body as the
    parent currently stands (x = the player's right, y = forward, z = up), at the bone's own joint."""
    for pb in PB: pb.rotation_quaternion = Quaternion(); pb.location = (0, 0, 0)
    bpy.context.view_layer.update()
    for pb in DEPTH:
        ops = pose.get(pb.name); off = pose.get('_off') if pb.name == 'pelvis' else None
        if not ops and not off: continue
        bpy.context.view_layer.update()
        inh = MW @ pb.matrix
        par_delta = (MW @ pb.parent.matrix).to_3x3() @ (MW @ pb.parent.bone.matrix_local).to_3x3().inverted() if pb.parent else Matrix.Identity(3)
        R = Matrix.Identity(3)
        for ax, deg in ops or []:
            a = (par_delta @ AX[ax]).normalized()
            R = Matrix.Rotation(math.radians(deg), 3, a) @ R
        h = inh.translation.copy()
        new = Matrix.Translation(h) @ R.to_4x4() @ Matrix.Translation(-h) @ inh
        if off: new = Matrix.Translation(Vector(off)) @ new
        pb.matrix = MWI @ new
    bpy.context.view_layer.update()

def key_action(name, frames, loop=False):
    act = bpy.data.actions.new(name); act.use_fake_user = True
    arm.animation_data_create(); arm.animation_data.action = act
    for f, pose in frames:
        apply_pose(pose)
        for pb in PB:
            pb.keyframe_insert('rotation_quaternion', frame=f)
            if pb.name == 'pelvis': pb.keyframe_insert('location', frame=f)
    return act

def P(**kw):
    """Standing base (arms down, soft knees) merged with overrides; '_' replaces a bone's list."""
    base = {'upperarm_l': [('y', -72)], 'upperarm_r': [('y', 72)], 'lowerarm_l': [('z', -12)], 'lowerarm_r': [('z', 12)],
            'thigh_l': [('x', 4)], 'thigh_r': [('x', 4)], 'calf_l': [('x', -8)], 'calf_r': [('x', -8)]}
    off = kw.pop('off', None)
    for k, v in kw.items(): base[k] = v
    if off: base['_off'] = off
    return base

def mirrorP(p):
    out = {}
    for k, v in p.items():
        if k == '_off': out[k] = (-v[0], v[1], v[2]); continue
        k2 = k[:-2] + ('_r' if k.endswith('_l') else '_l') if k[-2:] in ('_l', '_r') else k
        out[k2] = [(a, d if a == 'x' else -d) for a, d in v]
    return out

stand = P()
# shot with the right foot
key_action('Kick', [
    (0, stand),
    (7, P(thigh_r=[('x', -38)], calf_r=[('x', -85)], foot_r=[('x', 15)], thigh_l=[('x', 12)], calf_l=[('x', -22)],
          spine_01=[('x', 6), ('z', -14)], upperarm_l=[('y', -40), ('z', 25)], upperarm_r=[('y', 60), ('z', 30)], off=(0, 0, -0.04))),
    (11, P(thigh_r=[('x', 48)], calf_r=[('x', -18)], foot_r=[('x', -35)], thigh_l=[('x', 14)], calf_l=[('x', -20)],
           spine_01=[('x', 8), ('z', 10)], upperarm_l=[('y', -35), ('z', -10)], upperarm_r=[('y', 55), ('z', -20)], off=(0, 0, -0.05))),
    (16, P(thigh_r=[('x', 78)], calf_r=[('x', -6)], foot_r=[('x', -25)], thigh_l=[('x', 6)], calf_l=[('x', -10)],
           spine_01=[('x', 14), ('z', 16)], upperarm_l=[('y', -30), ('z', -25)], upperarm_r=[('y', 45), ('z', 10)], off=(0, 0, 0.03))),
    (26, stand)])
# side-foot pass with the right foot
key_action('Pass', [
    (0, stand),
    (6, P(thigh_r=[('x', -22), ('z', -30)], calf_r=[('x', -45)], thigh_l=[('x', 10)], calf_l=[('x', -18)], spine_01=[('z', -8)], off=(0, 0, -0.03))),
    (10, P(thigh_r=[('x', 25), ('z', -35)], calf_r=[('x', -15)], foot_r=[('z', -20)], thigh_l=[('x', 10)], calf_l=[('x', -18)], spine_01=[('z', 6)], off=(0, 0, -0.03))),
    (14, P(thigh_r=[('x', 40), ('z', -30)], calf_r=[('x', -10)], thigh_l=[('x', 6)], calf_l=[('x', -10)], spine_01=[('z', 8)])),
    (22, stand)])
# slide tackle: drop, lean back, right leg out, left leg folded
slide = P(pelvis=[('x', 62)], thigh_r=[('x', 22)], calf_r=[('x', 0)], foot_r=[('x', -10)], thigh_l=[('x', -12)], calf_l=[('x', -105)],
          spine_01=[('x', -18)], spine_03=[('x', -10)], neck_01=[('x', -18)],
          upperarm_l=[('y', -45), ('x', -40)], upperarm_r=[('y', 20), ('x', 30)], off=(0, -0.1, -0.68))
key_action('Slide', [
    (0, stand),
    (6, P(pelvis=[('x', 20)], thigh_r=[('x', 30)], calf_r=[('x', -10)], thigh_l=[('x', -10)], calf_l=[('x', -50)], upperarm_r=[('y', 40)], off=(0, 0, -0.25))),
    (12, slide), (30, slide),
    (40, P(pelvis=[('x', 30)], thigh_r=[('x', 40)], calf_r=[('x', -60)], thigh_l=[('x', 30)], calf_l=[('x', -110)], spine_01=[('x', -20)], off=(0, 0, -0.45))),
    (50, stand)])
# keeper dive to his right (+x): body goes horizontal, arms overhead
dive_set = P(thigh_l=[('x', 25)], thigh_r=[('x', 25)], calf_l=[('x', -45)], calf_r=[('x', -45)], spine_01=[('x', -15)],
             upperarm_l=[('y', -40), ('x', -45)], upperarm_r=[('y', 40), ('x', -45)], lowerarm_l=[('z', -30)], lowerarm_r=[('z', 30)], off=(0, 0, -0.14))
dive_air = P(pelvis=[('y', 78)], upperarm_l=[('y', 75)], upperarm_r=[('y', -80)], thigh_l=[('z', -10)], thigh_r=[('z', 12)], calf_l=[('x', -20)],
             neck_01=[('y', -15)], off=(0.25, 0, -0.18))
dive_land = P(pelvis=[('y', 88)], upperarm_l=[('y', 80)], upperarm_r=[('y', -85)], thigh_l=[('x', 20)], calf_l=[('x', -40)], neck_01=[('y', -20)], off=(0.4, 0, -0.62))
key_action('DiveR', [(0, dive_set), (5, P(**{k: v for k, v in dive_set.items() if k != '_off'}, pelvis=[('y', 20)], off=(0.05, 0, -0.2))), (12, dive_air), (22, dive_land), (40, dive_land)])
key_action('DiveL', [(f, mirrorP(p)) for f, p in [(0, dive_set), (5, P(**{k: v for k, v in dive_set.items() if k != '_off'}, pelvis=[('y', 20)], off=(0.05, 0, -0.2))), (12, dive_air), (22, dive_land), (40, dive_land)]])
key_action('KeeperReady', [(0, dive_set), (20, P(**{k: v for k, v in dive_set.items() if k != '_off'}, off=(0, 0, -0.16))), (40, dive_set)], loop=True)
# header: crouch, jump, snap forward
key_action('Header', [
    (0, stand),
    (6, P(thigh_l=[('x', 35)], thigh_r=[('x', 35)], calf_l=[('x', -60)], calf_r=[('x', -60)], spine_01=[('x', -10)], upperarm_l=[('y', -40), ('x', -30)], upperarm_r=[('y', 40), ('x', -30)], off=(0, 0, -0.2))),
    (13, P(thigh_l=[('x', 10)], thigh_r=[('x', -5)], calf_l=[('x', -40)], calf_r=[('x', -30)], spine_01=[('x', 12)], spine_03=[('x', 8)], neck_01=[('x', 10)],
           upperarm_l=[('y', -20), ('x', -40)], upperarm_r=[('y', 20), ('x', -40)], off=(0, 0, 0.45))),
    (17, P(thigh_l=[('x', 20)], thigh_r=[('x', 10)], calf_l=[('x', -40)], calf_r=[('x', -30)], spine_01=[('x', -22)], spine_03=[('x', -10)], neck_01=[('x', -20)],
           upperarm_l=[('y', -30), ('x', 30)], upperarm_r=[('y', 30), ('x', 30)], off=(0, 0, 0.42))),
    (24, P(thigh_l=[('x', 20)], thigh_r=[('x', 20)], calf_l=[('x', -40)], calf_r=[('x', -40)], off=(0, 0, -0.08))),
    (32, stand)])
# celebration: both arms punching up, bouncing
up = lambda b: P(upperarm_l=[('y', 70 + b)], upperarm_r=[('y', -70 - b)], lowerarm_l=[('z', -20)], lowerarm_r=[('z', 20)], spine_01=[('x', 8)], neck_01=[('x', 12)],
                 thigh_l=[('x', 8)], thigh_r=[('x', 8)], calf_l=[('x', -14)], calf_r=[('x', -14)])
key_action('Celebrate', [(0, up(0)), (8, P(**up(25), off=(0, 0, 0.12))), (16, up(0))], loop=True)
knee = P(thigh_l=[('x', 0)], thigh_r=[('x', 0)], calf_l=[('x', -92)], calf_r=[('x', -92)], foot_l=[('x', 40)], foot_r=[('x', 40)],
         spine_01=[('x', 8)], spine_03=[('x', 8)], neck_01=[('x', 14)], upperarm_l=[('y', 15), ('z', 30)], upperarm_r=[('y', -15), ('z', -30)],
         lowerarm_l=[('y', 20)], lowerarm_r=[('y', -20)], off=(0, 0, -0.42))
key_action('KneeSlide', [(0, stand), (8, P(thigh_l=[('x', 40)], calf_l=[('x', -70)], thigh_r=[('x', -10)], calf_r=[('x', -60)], off=(0, 0, -0.2))), (16, knee), (60, knee)])

arm.animation_data.action = bpy.data.actions['Idle']
bpy.ops.object.mode_set(mode='OBJECT')

# ---------- export ----------
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animation_mode='ACTIONS', export_force_sampling=True,
                          export_frame_step=1, export_apply=False, export_yup=True, export_skins=True, export_morph=False,
                          export_materials='EXPORT', export_optimize_animation_size=True)
print('ACTIONS', sorted(a.name for a in bpy.data.actions))
print('VERTS', len(me.vertices), 'FACES', len(me.polygons))
