"""Motion capture (Microsoft Rocketbox, MIT) to one small file: per frame, how far each bone has turned from the
avatar's own rest pose, and where the hips went. y up, z to the front, metres."""
import os; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
import bpy, json, base64, math, numpy as np
from mathutils import Quaternion
A = '/tmp/assets/rb/Assets/Avatars/Adults/'; M = '/tmp/assets/mocap/'
BONES = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [f'{s} {b}' for s in 'LR' for b in ('Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot', 'Toe0')]
CLIPS = dict(idle=('idle_angry_01', 30, 270, 3), walk=('walk_fast_01', None, None, 1), run=('run_neutral', None, None, 1), cheer=('cheer_02', 60, 240, 2), dizzy=('idle_drunk_01', 30, 210, 3))
def load(f): bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=f); return next(o for o in bpy.data.objects if o.type == 'ARMATURE')
W = lambda a, n: a.matrix_world @ a.pose.bones['Bip01 ' + n].matrix
out = dict(bones=[b.replace(' ', '') for b in BONES], people=[])
for sex, av in (('m', 'Male_Adult_16'), ('f', 'Female_Adult_01')):
    a = load(f'{A}{av}/Export/{av}.fbx'); rest = {b: W(a, b).to_quaternion().inverted() for b in BONES}; hip0 = W(a, 'Pelvis').translation.z; who = {}
    for name, (f, lo, hi, step) in CLIPS.items():
        r = load(f'{M}{sex}_{f}.max.fbx'); S = bpy.context.scene; f0, f1 = map(int, r.animation_data.action.frame_range); cyc = lo is None; fr = list(range(f0, f1)) if cyc else list(range(lo, min(hi, f1), step)); Q, H, foot = [], [], []
        for i in fr + ([f1] if cyc else []):
            S.frame_set(i); row = []
            for b in BONES: q = W(r, b).to_quaternion() @ rest[b]; row.append((q.x, q.z, -q.y, q.w))
            Q.append(row); p = W(r, 'Pelvis').translation; H.append((p.x, p.z, -p.y)); foot.append([-(W(r, s + ' Foot').translation.y - p.y) for s in 'LR'])
        Q, H, foot = np.array(Q), np.array(H), np.array(foot); T = len(fr); travel = 0
        if cyc:
            gap = np.abs(Q[-1] - Q[0]).max(); travel = float(H[-1, 2] - H[0, 2]); H = H - (H[-1] - H[0]) * np.linspace(0, 1, T + 1)[:, None]; Q, H, foot = Q[:-1], H[:-1], foot[:-1]; k = int(np.argmax(foot[:, 0])); Q, H = np.roll(Q, -k, 0), np.roll(H, -k, 0)   # frame 0: left foot furthest forward
        else:   # fold the end into the start, so it loops without a jump
            n = min(20, T // 4); w = np.linspace(0, 1, n)[:, None, None]; e = Q[-n:]; s = Q[:n]; e = np.where((e * s).sum(-1, keepdims=True) < 0, -e, e); m = e * (1 - w) + s * w; Q[:n] = m / np.linalg.norm(m, axis=-1, keepdims=True); H[:n] = H[-n:] * (1 - w[..., 0]) + H[:n] * w[..., 0]; Q, H = Q[:-n], H[:-n]; gap = 0
        H = H - [H[:, 0].mean(), hip0, H[:, 2].mean()]; T = len(Q); print(sex, name, T, 'travel %.2f' % travel, 'gap %.2f' % gap, 'hip', H[:, 1].min().round(3), H[:, 1].max().round(3), flush=True)
        who[name] = dict(n=T, fps=30 / step, travel=round(travel, 3), q=base64.b64encode((np.clip(Q, -1, 1) * 32767).astype('<i2').tobytes()).decode(), h=base64.b64encode((np.clip(H, -1, 1) * 32767).astype('<i2').tobytes()).decode())
    out['people'].append(who)
json.dump(out, open(OUT + '/moves.json', 'w'))
