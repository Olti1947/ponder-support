"""Exports the 3D Pip for the website: docs/pip/pip.bin.gz (positions, triangles, bone weights).

    blender -b --factory-startup -P site/export_pip.py -- <folder with pip_char.py>

Everything stays in the rig's own axes (Z up, Pip faces -Y); site/pip.js poses it the way pip_char.py does."""
import bpy, gzip, json, os, sys
import numpy as np

SRC = sys.argv[sys.argv.index('--') + 1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'docs', 'pip')
sys.path.insert(0, SRC)
sys.dont_write_bytecode = True
from pip_char import Pip
os.makedirs(OUT, exist_ok=True)
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
pip = Pip()
for o in pip.coll.objects:           # props start at scale 0, which has no inverse
    if o.type == 'EMPTY':
        o.scale = (1, 1, 1)
bpy.context.view_layer.update()
BONES = ['root', 'body', 'head', 'arm.L', 'hand.L', 'arm.R', 'hand.R', 'foot.L', 'foot.R']
blob, parts = bytearray(), []


def put(a):
    while len(blob) % 4:
        blob.append(0)
    at = len(blob)
    blob.extend(a.tobytes())
    return at


def anchor(o):
    """The empty this object hangs from (eye, aim or prop), or None for the skin."""
    while o.parent and o.parent != pip.rig:
        o = o.parent
        if o.type == 'EMPTY':
            return o
    return None


for o in pip.coll.objects:
    if o.type not in ('MESH', 'CURVE'):
        continue
    hidden = o.hide_viewport
    o.hide_viewport = False
    bpy.context.view_layer.update()
    a = anchor(o)
    me = o.data if o.type == 'MESH' else bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    m = o.matrix_local.copy()
    p = o.parent
    while p is not None and p not in (a, pip.rig):
        m = p.matrix_local @ m
        p = p.parent
    if a is None:
        m.identity()
    v = np.array([tuple(m @ x.co) for x in me.vertices], np.float32)
    me.calc_loop_triangles()
    t = np.array([tuple(x.vertices) for x in me.loop_triangles], np.uint16)
    assert len(v) < 65536
    s = float(np.abs(v).max())
    d = dict(name=o.name, on=a.name if a else None, color=o.data.materials[0].name, scale=s, nv=len(v), ni=t.size,
             flat=o.type == 'CURVE' and 'Pip' not in o.name and 'Ray' not in o.name or 'Spark' in o.name,
             pos=put(np.round(v / s * 32767).astype(np.int16)), idx=put(t))
    if a is None:
        w = np.zeros((len(v), len(BONES)))
        names = [g.name for g in o.vertex_groups]
        for i, x in enumerate(me.vertices):
            for g in x.groups:
                w[i, BONES.index(names[g.group])] = g.weight
        # no vertex has more than two bones
        j = np.argsort(-w, 1)[:, :2]
        ww = np.take_along_axis(w, j, 1)
        ww /= ww.sum(1, keepdims=True)
        d['joint'], d['weight'] = put(j.astype(np.uint8)), put(np.round(ww * 255).astype(np.uint8))
    parts.append(d)
    o.hide_viewport = hidden

inv = pip.rig.matrix_world.inverted()
empties = {}
for o in pip.coll.objects:
    if o.type == 'EMPTY' and o.name != 'Pip props':
        m = inv @ o.matrix_world
        empties[o.name] = dict(on=o.parent.name if o.parent and o.parent.type == 'EMPTY' and o.parent.name != 'Pip props' else ('head' if o.parent_bone else None),
                               m=[round(x, 6) for r in m for x in r])
mats = {m.name: '#%02x%02x%02x' % tuple(round(255 * (c * 12.92 if c <= .0031308 else 1.055 * c ** (1 / 2.4) - .055)) for c in m.diffuse_color[:3])
        for m in bpy.data.materials if m.users}
bones = {b.name: [list(b.head_local), b.parent.name if b.parent else None] for b in pip.rig.data.bones}
head = json.dumps(dict(parts=parts, empties=empties, mats=mats, bones=bones, order=BONES)).encode()
head += b' ' * (-len(head) % 4)
data = np.uint32(len(head)).tobytes() + head + bytes(blob)
with open(os.path.join(OUT, 'pip.bin.gz'), 'wb') as fh:
    fh.write(gzip.compress(data, 9, mtime=0))
print('EXPORTED', len(parts), 'parts', sum(p['nv'] for p in parts), 'verts', len(data), 'bytes, gz', os.path.getsize(os.path.join(OUT, 'pip.bin.gz')))
print({k: (v['on']) for k, v in empties.items()}, mats, bones)
