#!/usr/bin/env python3
"""Build a rigged MMA fighter GLB.

Body: MakeHuman hm08 base mesh + macro targets (CC0, makehumancommunity/makehuman).
Rig:  Mesh2Motion "human" skeleton (CC0, Mesh2Motion/mesh2motion-app), so every
      Mesh2Motion animation clip plays on the result unchanged.

The skeleton is fitted into the MakeHuman body: each bone keeps the Mesh2Motion
rest orientation multiplied by a "fit" rotation that maps the Mesh2Motion limb
direction (and a secondary reference axis) onto the MakeHuman limb.  The mesh is
bound in that fitted pose, so local rotations from Mesh2Motion clips reproduce
the same world-space pose on this body.

usage: python3 build_fighter.py <assets_dir> <out.glb>
"""
import json, struct, sys, os
import numpy as np

A = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', 'assets')
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(A, 'fighter.glb')
SRC = os.path.join(A, 'src')
HEIGHT = 1.80

# ---------------------------------------------------------------- OBJ
V, VT, G = [], [], {}
grp = None
for line in open(os.path.join(SRC, 'base.obj')):
    if line.startswith('v '):
        V.append([float(x) for x in line.split()[1:4]])
    elif line.startswith('vt '):
        VT.append([float(x) for x in line.split()[1:3]])
    elif line.startswith('g '):
        grp = line.split()[1]
    elif line.startswith('f '):
        G.setdefault(grp, []).append([tuple(int(p) - 1 for p in t.split('/')[:2]) for t in line.split()[1:]])
V0 = np.array(V, dtype=np.float64)
VT = np.array(VT, dtype=np.float64)
NV = len(V0)


def load_target(name):
    d = np.zeros((NV, 3))
    for line in open(os.path.join(SRC, 'targets', name + '.target')):
        if not line[:1].isdigit():
            continue
        p = line.split()
        d[int(p[0])] = [float(p[1]), float(p[2]), float(p[3])]
    return d


T = {n[:-7]: load_target(n[:-7]) for n in os.listdir(os.path.join(SRC, 'targets')) if n.endswith('.target')}
MUSCLE = 0.75  # 0 = average, 1 = max
base_delta = (T['caucasian-male-young']
              + MUSCLE * T['universal-male-young-maxmuscle-averageweight']
              + MUSCLE * T['prop-male-young-maxmuscle-averageweight-idealproportions']
              + (1 - MUSCLE) * T['prop-male-young-averagemuscle-averageweight-idealproportions'])
VB = V0 + base_delta
MORPHS = {
    'african': T['african-male-young'] - T['caucasian-male-young'],
    'asian': T['asian-male-young'] - T['caucasian-male-young'],
    'heavy': T['universal-male-young-maxmuscle-maxweight'] - T['universal-male-young-maxmuscle-averageweight'],
    'lean': T['universal-male-young-maxmuscle-minweight'] - T['universal-male-young-maxmuscle-averageweight'],
}

# ---------------------------------------------------------------- MH skeleton joints
SK = json.load(open(os.path.join(SRC, 'default.mhskel')))
MHJ = SK['joints']


def mhj(name, verts=VB):
    return verts[MHJ[name]].mean(0)


body_faces = G['body']
body_vidx = sorted(set(v for f in body_faces for v, _ in f))
floor_y = VB[body_vidx, 1].min()
top_y = VB[body_vidx, 1].max()
S = HEIGHT / (top_y - floor_y)
hipmid_mh = (mhj('upperleg01.L____head') + mhj('upperleg01.R____head')) / 2
OFF = np.array([0.0, floor_y, hipmid_mh[2]])


def tf(p):  # MH units -> metres, feet on y=0, hips at z=0
    return (np.asarray(p) - OFF) * S


VF = tf(VB)  # final bind-pose vertex positions (all vertices incl. helpers)
MORPHS = {k: v * S for k, v in MORPHS.items()}

# ---------------------------------------------------------------- Mesh2Motion skeleton


def read_glb_json(path):
    b = open(path, 'rb').read()
    cl, ct = struct.unpack('<II', b[12:20])
    return json.loads(b[20:20 + cl])


def qmat(q):
    x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def mat_quat(m):
    t = m[0, 0] + m[1, 1] + m[2, 2]
    if t > 0:
        s = np.sqrt(t + 1.0) * 2
        w, x, y, z = 0.25 * s, (m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s
    elif m[0, 0] > m[1, 1] and m[0, 0] > m[2, 2]:
        s = np.sqrt(1.0 + m[0, 0] - m[1, 1] - m[2, 2]) * 2
        w, x, y, z = (m[2, 1] - m[1, 2]) / s, 0.25 * s, (m[0, 1] + m[1, 0]) / s, (m[0, 2] + m[2, 0]) / s
    elif m[1, 1] > m[2, 2]:
        s = np.sqrt(1.0 + m[1, 1] - m[0, 0] - m[2, 2]) * 2
        w, x, y, z = (m[0, 2] - m[2, 0]) / s, (m[0, 1] + m[1, 0]) / s, 0.25 * s, (m[1, 2] + m[2, 1]) / s
    else:
        s = np.sqrt(1.0 + m[2, 2] - m[0, 0] - m[1, 1]) * 2
        w, x, y, z = (m[1, 0] - m[0, 1]) / s, (m[0, 2] + m[2, 0]) / s, (m[1, 2] + m[2, 1]) / s, 0.25 * s
    q = np.array([x, y, z, w])
    return q / np.linalg.norm(q)


SJ = read_glb_json(os.path.join(A, 'human', 'skeleton.glb'))
nodes = SJ['nodes']
parent = {}
for i, n in enumerate(nodes):
    for c in n.get('children', []):
        parent[c] = i


def local_m(n):
    M = np.eye(4)
    M[:3, :3] = qmat(n.get('rotation', [0, 0, 0, 1])) @ np.diag(n.get('scale', [1, 1, 1]))
    M[:3, 3] = n.get('translation', [0, 0, 0])
    return M


WM = {}


def world_m(i):
    if i not in WM:
        WM[i] = local_m(nodes[i]) if i not in parent else world_m(parent[i]) @ local_m(nodes[i])
    return WM[i]


joint_idx = SJ['skins'][0]['joints']
JN = [nodes[i]['name'] for i in joint_idx]
name2node = {nodes[i]['name']: i for i in range(len(nodes))}
M2W = {nodes[i]['name']: world_m(i) for i in range(len(nodes))}
MP = {k: v[:3, 3] for k, v in M2W.items()}  # Mesh2Motion rest joint positions
MR = {k: v[:3, :3] for k, v in M2W.items()}
arm_name = nodes[[i for i in range(len(nodes)) if i not in parent][0]]['name']

# ---------------------------------------------------------------- joint targets
P = {}
P['root'] = np.zeros(3)
hip = tf(hipmid_mh)
k = HEIGHT / 1.83
P['pelvis'] = hip + np.array([0, -0.015, -0.05]) * k
# spine: sample MH spine curve at Mesh2Motion height fractions
spine_mh = [tf(mhj(n + '____head')) for n in ['spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01']]
P['neck_01'] = spine_mh[-1]
curve = [P['pelvis']] + spine_mh[1:]
m_lo, m_hi = MP['pelvis'][1], MP['neck_01'][1]
for sn in ['spine_01', 'spine_02', 'spine_03']:
    f = (MP[sn][1] - m_lo) / (m_hi - m_lo)
    ty = P['pelvis'][1] + f * (P['neck_01'][1] - P['pelvis'][1])
    for a, b in zip(curve[:-1], curve[1:]):
        if a[1] <= ty <= b[1]:
            t = (ty - a[1]) / (b[1] - a[1])
            P[sn] = a + t * (b - a)
            break
P['head'] = tf(mhj('head____head'))
P['head_leaf'] = P['head'] + (MP['head_leaf'] - MP['head']) * k
for s, S_ in (('l', 'L'), ('r', 'R')):
    P['clavicle_' + s] = tf(mhj('clavicle.%s____head' % S_))
    P['upperarm_' + s] = tf(mhj('upperarm01.%s____head' % S_))
    P['lowerarm_' + s] = tf(mhj('lowerarm01.%s____head' % S_))
    P['hand_' + s] = tf(mhj('wrist.%s____head' % S_))
    for fi, fname in ((1, 'thumb'), (2, 'index'), (3, 'middle'), (4, 'ring'), (5, 'pinky')):
        for seg in (1, 2, 3):
            P['%s_0%d_%s' % (fname, seg, s)] = tf(mhj('finger%d-%d.%s____head' % (fi, seg, S_)))
        P['%s_04_leaf_%s' % (fname, s)] = tf(mhj('finger%d-3.%s____tail' % (fi, S_)))
    P['thigh_' + s] = tf(mhj('upperleg01.%s____head' % S_))
    P['calf_' + s] = tf(mhj('lowerleg01.%s____head' % S_))
    P['foot_' + s] = tf(mhj('foot.%s____head' % S_))
    balls = [tf(mhj('toe%d-1.%s____head' % (t, S_))) for t in range(1, 6)]
    P['ball_' + s] = np.mean(balls, axis=0)
    tips = [tf(mhj('toe%d-%d.%s____tail' % (t, 3 if t > 1 else 2, S_))) for t in range(1, 6)]
    P['ball_leaf_' + s] = np.mean(tips, axis=0)
missing = [j for j in JN if j not in P]
assert not missing, missing

# ---------------------------------------------------------------- fit rotations
children = {}
for j in JN:
    pi = parent.get(name2node[j])
    if pi is not None:
        children.setdefault(nodes[pi]['name'], []).append(j)
MAIN_CHILD = {'pelvis': 'spine_01', 'spine_03': 'neck_01', 'hand_l': 'middle_01_l', 'hand_r': 'middle_01_r',
              'root': None}


def basis(d, r):
    y = d / np.linalg.norm(d)
    x = r - np.dot(r, y) * y
    x /= np.linalg.norm(x)
    z = np.cross(x, y)
    return np.stack([x, y, z], axis=1)


def palm_ref(pos, s):
    w = pos['hand_' + s]
    a = pos['index_01_' + s] - w
    b = pos['pinky_01_' + s] - w
    return np.cross(a, b)


def arm_hinge_mh(s):
    u = P['lowerarm_' + s] - P['upperarm_' + s]
    f = P['hand_' + s] - P['lowerarm_' + s]
    return np.cross(u, f)


FIT = {}
X = np.array([1.0, 0, 0])
UP = np.array([0, 1.0, 0])
for j in JN:
    ch = MAIN_CHILD.get(j, (children.get(j) or [None])[0])
    if j == 'root' or ch is None:
        continue
    dm = MP[ch] - MP[j]
    dh = P[ch] - P[j]
    s = j[-1]
    if j.startswith(('upperarm', 'lowerarm')):
        rm = MR[j][:, 0]  # Mesh2Motion local X == elbow flexion axis
        rh = arm_hinge_mh(s)
    elif j.startswith(('hand', 'thumb', 'index', 'middle', 'ring', 'pinky')):
        rm = palm_ref(MP, s)
        rh = palm_ref(P, s)
    elif j.startswith('clavicle'):
        rm = rh = UP
    else:
        rm = rh = X
    FIT[j] = basis(dh, rh) @ basis(dm, rm).T
# leaves inherit their parent's fit
for j in JN:
    if j not in FIT and j != 'root':
        p = nodes[parent[name2node[j]]]['name']
        FIT[j] = FIT.get(p, np.eye(3))
FIT['root'] = np.eye(3)

BW = {}  # bind world matrices
for j in JN:
    M = np.eye(4)
    M[:3, :3] = FIT[j] @ MR[j]
    M[:3, 3] = P[j]
    BW[j] = M

# ---------------------------------------------------------------- weights
W = json.load(open(os.path.join(SRC, 'default_weights.mhw')))['weights']
JI = {n: i for i, n in enumerate(JN)}
spine_chain = ['pelvis', 'spine_01', 'spine_02', 'spine_03']
spine_y = [P[n][1] for n in spine_chain] + [P['neck_01'][1]]
spine_c = [(spine_y[i] + spine_y[i + 1]) / 2 for i in range(4)]


def spine_split(y):
    if y <= spine_c[0]:
        return [(0, 1.0)]
    if y >= spine_c[-1]:
        return [(3, 1.0)]
    for i in range(3):
        if spine_c[i] <= y <= spine_c[i + 1]:
            t = (y - spine_c[i]) / (spine_c[i + 1] - spine_c[i])
            return [(i, 1 - t), (i + 1, t)]


def map_bone(b):
    side = {'L': 'l', 'R': 'r'}.get(b[-1]) if b[-2:] in ('.L', '.R') else None
    core = b[:-2] if side else b
    if core in ('root', 'spine05', 'spine04', 'spine03', 'spine02', 'spine01'):
        return 'SPINE'
    if core == 'pelvis':
        return [('pelvis', 1)]
    if core == 'breast':
        return [('spine_03', 1)]
    if core in ('neck01', 'neck02'):
        return [('neck_01', 1)]
    if core == 'neck03':
        return [('neck_01', .5), ('head', .5)]
    if core == 'clavicle':
        return [('clavicle_' + side, 1)]
    if core == 'shoulder01':
        return [('clavicle_' + side, .35), ('upperarm_' + side, .65)]
    if core.startswith('upperarm'):
        return [('upperarm_' + side, 1)]
    if core.startswith('lowerarm'):
        return [('lowerarm_' + side, 1)]
    if core in ('wrist',) or core.startswith('metacarpal'):
        return [('hand_' + side, 1)]
    if core.startswith('finger'):
        fi, seg = core[6:].split('-')
        fname = {'1': 'thumb', '2': 'index', '3': 'middle', '4': 'ring', '5': 'pinky'}[fi]
        return [('%s_0%s_%s' % (fname, seg, side), 1)]
    if core.startswith('upperleg'):
        return [('thigh_' + side, 1)]
    if core.startswith('lowerleg'):
        return [('calf_' + side, 1)]
    if core == 'foot':
        return [('foot_' + side, 1)]
    if core.startswith('toe'):
        return [('ball_' + side, 1)]
    return [('head', 1)]  # face, jaw, eyes, tongue ...


acc = [dict() for _ in range(NV)]
for b, lst in W.items():
    mp = map_bone(b)
    for vi, w in lst:
        if mp == 'SPINE':
            for si, f in spine_split(VF[vi][1]):
                a = acc[vi]
                a[JI[spine_chain[si]]] = a.get(JI[spine_chain[si]], 0) + w * f
        else:
            for jn, f in mp:
                a = acc[vi]
                a[JI[jn]] = a.get(JI[jn], 0) + w * f
J4 = np.zeros((NV, 4), dtype=np.uint16)
W4 = np.zeros((NV, 4), dtype=np.float32)
for vi in range(NV):
    items = sorted(acc[vi].items(), key=lambda kv: -kv[1])[:4]
    if not items:
        items = [(JI['pelvis'], 1.0)]
    tot = sum(w for _, w in items)
    for k_, (ji, w) in enumerate(items):
        J4[vi, k_] = ji
        W4[vi, k_] = w / tot

# race morphs only change the head/face (body proportions stay rig-compatible)
head_mask = np.zeros(NV)
for vi in range(NV):
    for k_ in range(4):
        jn = JN[J4[vi, k_]]
        if jn == 'head':
            head_mask[vi] += W4[vi, k_]
        elif jn == 'neck_01':
            head_mask[vi] += 0.35 * W4[vi, k_]
head_mask = np.clip(head_mask, 0, 1)
for m in ('african', 'asian'):
    MORPHS[m] = MORPHS[m] * head_mask[:, None]

# ---------------------------------------------------------------- geometry


def vertex_normals(pos, faces):
    n = np.zeros_like(pos)
    for f in faces:
        idx = [v for v, _ in f]
        p = pos[idx]
        if len(idx) == 4:
            fn = np.cross(p[2] - p[0], p[3] - p[1])
        else:
            fn = np.cross(p[1] - p[0], p[2] - p[0])
        n[idx] += fn
    l = np.linalg.norm(n, axis=1, keepdims=True)
    l[l == 0] = 1
    return n / l


def build_prim(faces, pos, nrm, uv_override=None):
    """Split (v,vt) corners into unique vertices, triangulate quads."""
    key = {}
    vsrc, vuv, idx = [], [], []
    for f in faces:
        corners = []
        for v, t in f:
            kk = (v, t)
            if kk not in key:
                key[kk] = len(vsrc)
                vsrc.append(v)
                vuv.append(VT[t] if t >= 0 else (0, 0))
            corners.append(key[kk])
        if len(corners) == 4:
            idx += [corners[0], corners[1], corners[2], corners[0], corners[2], corners[3]]
        else:
            idx += corners[:3]
    vsrc = np.array(vsrc)
    uv = np.array(vuv, dtype=np.float32)
    uv[:, 1] = 1 - uv[:, 1]
    return vsrc, uv, np.array(idx, dtype=np.uint32)


NB = vertex_normals(VF, body_faces)
morph_normals = {}
for kname, d in MORPHS.items():
    morph_normals[kname] = vertex_normals(VF + d, body_faces) - NB

b_src, b_uv, b_idx = build_prim(body_faces, VF, NB)

# shorts & gloves: shells cut from the body mesh itself (same skin weights -> no poke-through)
def dominant(vi):
    return JN[J4[vi, 0]] if W4[vi, 0] > 0 else 'pelvis'


def thigh_t(v, s):
    a, b = P['thigh_' + s], P['calf_' + s]
    ax = b - a
    return np.dot(VF[v] - a, ax) / np.dot(ax, ax)


waist_y = P['spine_01'][1] + 0.035
HEM_T = 0.36


SHORTS_BONES = {'pelvis', 'spine_01', 'spine_02', 'thigh_l', 'thigh_r'}


def shorts_t(v):
    """>1 means outside the shorts (above the waist or below the hem)."""
    p = VF[v]
    s = 'l' if p[0] >= 0 else 'r'
    return max(thigh_t(v, s) / HEM_T, (p[1] - (waist_y - 0.25)) / 0.25)


def shorts_ok(v):
    return dominant(v) in SHORTS_BONES


sh_faces = [f for f in body_faces if all(shorts_ok(v) for v, _ in f) and min(shorts_t(v) for v, _ in f) <= 1.0]
s_src, s_uv, s_idx = build_prim(sh_faces, VF, NB)
s_pos = VF[s_src].copy()
for i, v in enumerate(s_src):  # snap overhanging vertices onto the hem plane / waist line
    p = VF[v]
    s = 'l' if p[0] >= 0 else 'r'
    t = thigh_t(v, s)
    if t > HEM_T:
        ax = P['calf_' + s] - P['thigh_' + s]
        s_pos[i] -= (t - HEM_T) * ax
    if s_pos[i][1] > waist_y:
        s_pos[i][1] = waist_y
tt = np.array([min(max(thigh_t(v, 'l' if VF[v][0] >= 0 else 'r'), 0), HEM_T) for v in s_src])
infl = 0.010 + 0.022 * np.clip(tt / HEM_T, 0, 1) ** 1.5
s_pos += NB[s_src] * infl[:, None]
s_nrm = NB[s_src]
hem_y = float(P['thigh_l'][1] - HEM_T * (P['thigh_l'][1] - P['calf_l'][1]))

# gloves: back of hand + knuckles + proximal phalanges + wrist cuff
GLOVE_BONES = set()
for s in ('l', 'r'):
    GLOVE_BONES |= {'hand_' + s, 'index_01_' + s, 'middle_01_' + s, 'ring_01_' + s, 'pinky_01_' + s,
                    'thumb_01_' + s, 'thumb_02_' + s}


def in_glove(v):
    d = dominant(v)
    if d in GLOVE_BONES:
        return True
    if d.startswith('lowerarm'):
        s = d[-1]
        return np.linalg.norm(VF[v] - P['hand_' + s]) < 0.075
    return False


gl_faces = [f for f in body_faces if all(in_glove(v) for v, _ in f)]
g_src, g_uv, g_idx = build_prim(gl_faces, VF, NB)
g_pos = VF[g_src].copy()
g_inf = np.zeros(len(g_src))
for i, v in enumerate(g_src):
    d = dominant(v)
    s = d[-1]
    back = palm_ref(P, s)
    back = back / np.linalg.norm(back)
    side = -1.0 if s == 'l' else 1.0
    facing_back = np.dot(NB[v], back * side)
    if d.startswith('lowerarm'):
        g_inf[i] = 0.007
    elif d.startswith('thumb'):
        g_inf[i] = 0.006
    else:
        g_inf[i] = 0.005 + 0.011 * max(facing_back, 0)
g_pos += NB[g_src] * g_inf[:, None]
g_nrm = NB[g_src]

# eyes: UV spheres (pole looks forward) at the helper-eye centres
EYES = []
eye_faces_pos, eye_idx = [], []
for side, g in (('l', 'helper-l-eye'), ('r', 'helper-r-eye')):
    ev = sorted(set(v for f in G[g] for v, _ in f))
    c = VF[ev].mean(0)
    r = np.linalg.norm(VF[ev] - c, axis=1).mean() * 0.93
    EYES.append((side, c, r, ev))
SEG_U, SEG_V = 24, 16
e_pos, e_nrm, e_uv, e_idx, e_src_eye = [], [], [], [], []
for ei, (side, c, r, ev) in enumerate(EYES):
    base = len(e_pos)
    for iv in range(SEG_V + 1):
        th = np.pi * iv / SEG_V  # 0 at front pole
        for iu in range(SEG_U + 1):
            ph = 2 * np.pi * iu / SEG_U
            n = np.array([np.sin(th) * np.cos(ph), np.sin(th) * np.sin(ph), np.cos(th)])
            e_pos.append(c + n * r)
            e_nrm.append(n)
            e_uv.append([iu / SEG_U, iv / SEG_V])
            e_src_eye.append(ei)
    for iv in range(SEG_V):
        for iu in range(SEG_U):
            a = base + iv * (SEG_U + 1) + iu
            b = a + SEG_U + 1
            e_idx += [a, b, a + 1, a + 1, b, b + 1]
e_pos = np.array(e_pos)
e_nrm = np.array(e_nrm)
e_uv = np.array(e_uv, dtype=np.float32)
e_idx = np.array(e_idx, dtype=np.uint32)
e_src_eye = np.array(e_src_eye)

# ---------------------------------------------------------------- write glTF
bin_parts = []
bufviews, accessors = [], []


def add_acc(arr, ctype, typ, target=None, minmax=False, normalized=False):
    arr = np.ascontiguousarray(arr)
    data = arr.tobytes()
    off = sum(len(p) for p in bin_parts)
    pad = (-off) % 4
    if pad:
        bin_parts.append(b'\0' * pad)
        off += pad
    bin_parts.append(data)
    bv = {'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}
    if target:
        bv['target'] = target
    bufviews.append(bv)
    a = {'bufferView': len(bufviews) - 1, 'componentType': ctype, 'count': int(arr.shape[0]), 'type': typ}
    if normalized:
        a['normalized'] = True
    if minmax:
        a['min'] = [float(x) for x in arr.min(0)]
        a['max'] = [float(x) for x in arr.max(0)]
    accessors.append(a)
    return len(accessors) - 1


F32, U16, U32, U8 = 5126, 5123, 5125, 5121
ARR, ELEM = 34962, 34963
MORPH_NAMES = list(MORPHS.keys())


def prim(pos, nrm, uv, jnt, wgt, idx, mat, morph_pos, morph_nrm):
    attrs = {
        'POSITION': add_acc(pos.astype(np.float32), F32, 'VEC3', ARR, minmax=True),
        'NORMAL': add_acc(nrm.astype(np.float32), F32, 'VEC3', ARR),
        'TEXCOORD_0': add_acc(uv.astype(np.float32), F32, 'VEC2', ARR),
        'JOINTS_0': add_acc(jnt.astype(np.uint16), U16, 'VEC4', ARR),
        'WEIGHTS_0': add_acc(wgt.astype(np.float32), F32, 'VEC4', ARR),
    }
    targets = []
    for mn in MORPH_NAMES:
        t = {'POSITION': add_acc(morph_pos[mn].astype(np.float32), F32, 'VEC3', ARR, minmax=True)}
        if morph_nrm is not None:
            t['NORMAL'] = add_acc(morph_nrm[mn].astype(np.float32), F32, 'VEC3', ARR)
        targets.append(t)
    return {'attributes': attrs, 'indices': add_acc(idx, U32, 'SCALAR', ELEM), 'material': mat, 'targets': targets}


prims = []
prims.append(prim(VF[b_src], NB[b_src], b_uv, J4[b_src], W4[b_src], b_idx, 0,
                  {m: MORPHS[m][b_src] for m in MORPH_NAMES}, {m: morph_normals[m][b_src] for m in MORPH_NAMES}))
prims.append(prim(s_pos, s_nrm, s_uv, J4[s_src], W4[s_src], s_idx, 1,
                  {m: MORPHS[m][s_src] for m in MORPH_NAMES}, None))
prims.append(prim(g_pos, g_nrm, g_uv, J4[g_src], W4[g_src], g_idx, 3,
                  {m: MORPHS[m][g_src] for m in MORPH_NAMES}, None))
# eye morphs: rigid translation by the mean helper delta
eye_morph = {}
for m in MORPH_NAMES:
    d = np.zeros_like(e_pos)
    for ei, (_, _, _, ev) in enumerate(EYES):
        d[e_src_eye == ei] = MORPHS[m][ev].mean(0)
    eye_morph[m] = d
EJ = np.zeros((len(e_pos), 4), dtype=np.uint16)
EJ[:, 0] = JI['head']
EW = np.zeros((len(e_pos), 4), dtype=np.float32)
EW[:, 0] = 1
prims.append(prim(e_pos, e_nrm, e_uv, EJ, EW, e_idx, 2, eye_morph, None))

# nodes: 0 = scene root "Fighter", 1 = mesh, 2.. = Armature + joints (same names / order as Mesh2Motion)
gl_nodes = [{'name': 'Fighter', 'children': [1, 2]}, {'name': 'FighterMesh', 'mesh': 0, 'skin': 0}]
arm_world = np.eye(4)
order = [arm_name] + JN
nidx = {n: 2 + i for i, n in enumerate(order)}
WORLD = dict(BW)
WORLD[arm_name] = arm_world
for n in order:
    nd = {'name': n}
    src = nodes[name2node[n]]
    ch = [nodes[c]['name'] for c in src.get('children', [])]
    ch = [c for c in ch if c in nidx]
    if ch:
        nd['children'] = [nidx[c] for c in ch]
    if n != arm_name:
        pn = nodes[parent[name2node[n]]]['name']
        L = np.linalg.inv(WORLD[pn]) @ WORLD[n]
        R = L[:3, :3]
        nd['translation'] = [float(x) for x in L[:3, 3]]
        nd['rotation'] = [float(x) for x in mat_quat(R)]
    gl_nodes.append(nd)
ibm = np.stack([np.linalg.inv(BW[j]).T for j in JN]).astype(np.float32)  # column-major
ibm_acc = add_acc(ibm.reshape(len(JN), 16), F32, 'MAT4')

extras = {
    'source': 'MakeHuman hm08 (CC0) body + Mesh2Motion human rig (CC0)',
    'height': HEIGHT,
    'pelvisHeight': float(P['pelvis'][1]),
    'm2mPelvisHeight': float(MP['pelvis'][1]),
    'eyes': [{'side': s, 'center': [float(x) for x in c], 'radius': float(r)} for s, c, r, _ in EYES],
    'landmarks': {k_: [float(x) for x in P[k_]] for k_ in ('head', 'neck_01', 'spine_03', 'pelvis', 'hand_l', 'hand_r', 'lowerarm_l', 'lowerarm_r', 'foot_l', 'foot_r', 'middle_01_l', 'middle_01_r')},
    'waistY': float(waist_y), 'hemY': float(hem_y),
}
_navel_y = P['spine_01'][1] + 0.025
_cand = [v for v in body_vidx if abs(VF[v][0]) < 0.012 and abs(VF[v][1] - _navel_y) < 0.03]
_nv = max(_cand, key=lambda v: VF[v][2])
extras['face'] = {
    'mouth': [float(x) for x in (tf(mhj('oris05____head')) + tf(mhj('oris02____head'))) / 2],
    'chin': [float(x) for x in tf(mhj('jaw____tail'))],
    'nose': [float(x) for x in tf(mhj('special03____tail'))],
    'nipple': [float(x) for x in tf(mhj('breast.L____tail'))],
    'navel': [float(x) for x in VF[_nv]],
    'top': float(VF[body_vidx, 1].max()),
}
gltf = {
    'asset': {'version': '2.0', 'generator': 'iron-cage build_fighter.py', 'copyright': 'CC0: MakeHuman + Mesh2Motion'},
    'scene': 0,
    'scenes': [{'nodes': [0]}],
    'nodes': gl_nodes,
    'meshes': [{'name': 'Fighter', 'primitives': prims, 'extras': {'targetNames': MORPH_NAMES},
                'weights': [0.0] * len(MORPH_NAMES)}],
    'skins': [{'joints': [nidx[j] for j in JN], 'inverseBindMatrices': ibm_acc, 'skeleton': nidx[arm_name]}],
    'materials': [
        {'name': 'skin', 'pbrMetallicRoughness': {'baseColorFactor': [0.8, 0.6, 0.5, 1], 'metallicFactor': 0, 'roughnessFactor': 0.6}},
        {'name': 'shorts', 'pbrMetallicRoughness': {'baseColorFactor': [0.7, 0.05, 0.05, 1], 'metallicFactor': 0, 'roughnessFactor': 0.8}, 'doubleSided': True},
        {'name': 'eyes', 'pbrMetallicRoughness': {'baseColorFactor': [1, 1, 1, 1], 'metallicFactor': 0, 'roughnessFactor': 0.2}},
        {'name': 'gloves', 'pbrMetallicRoughness': {'baseColorFactor': [0.05, 0.05, 0.05, 1], 'metallicFactor': 0, 'roughnessFactor': 0.45}},
    ],
    'accessors': accessors,
    'bufferViews': bufviews,
    'buffers': [{'byteLength': 0}],
    'extras': extras,
}
binary = b''.join(bin_parts)
binary += b'\0' * ((-len(binary)) % 4)
gltf['buffers'][0]['byteLength'] = len(binary)
js = json.dumps(gltf, separators=(',', ':')).encode()
js += b' ' * ((-len(js)) % 4)
glb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(binary))
glb += struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(binary), 0x004E4942) + binary
open(OUT, 'wb').write(glb)
print('wrote', OUT, len(glb), 'bytes; body verts', len(b_src), 'tris', len(b_idx) // 3,
      '; shorts tris', len(s_idx) // 3, '; glove tris', len(g_idx) // 3, '; scale', round(S, 4), '; pelvis', np.round(P['pelvis'], 3),
      '; m2m pelvis', np.round(MP['pelvis'], 3))

if os.environ.get('DUMP_LANDMARKS'):
    for jn in ['oris01', 'oris02', 'oris03.L', 'oris04.L', 'oris05', 'oris06', 'oris06.L', 'oris07.L', 'jaw', 'special04', 'special01', 'special03', 'breast.L', 'levator06.L', 'orbicularis03.L', 'eye.L', 'temporalis01.L', 'temporalis02.L']:
        for e in ('head', 'tail'):
            k_ = jn + '____' + e
            if k_ in MHJ:
                print(k_, np.round(tf(mhj(k_)), 3))
