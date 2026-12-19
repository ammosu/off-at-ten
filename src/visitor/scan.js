// A scanned-looking visitor: a rigged, textured model (AI-generated outside
// this project, see people/README.md) that replaces the procedural figure when the page is opened with
// ?person=a or ?person=b. It is only ever drawn in reflections, with both
// hands empty.
//
// The camera in this scene is a phone held in front of the chest, so the
// procedural figure is welded to it. A person without a phone should not be:
// here the body follows the camera loosely. The feet go where the camera
// goes, a little late and without its hand-held jitter; the shoulders turn
// after the head; the legs only walk as fast as the body really travels.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { stance } from './stride.js';
import { replayLift } from '../lift.js';
import { cameraAt } from '../path.js';
import { fade } from './shape.js';
import { D } from '../dimensions.js';

export const people = {
  a: { url: 'people/web/a.glb', height: 1.74 },
  b: { url: 'people/web/b.glb', height: 1.62 }
};

const rad = Math.PI / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const wrap = a => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
const HZ = 60;

// One step of the loose follow. `raw` is where the welded figure would be.
function follow(s, raw, dt) {
  if (!s || dt <= 0 || dt > .3 || Math.hypot(raw.x - s.x, raw.z - s.z) > 1.2) {
    return { x: raw.x, z: raw.z, yaw: raw.yaw, vx: 0, vz: 0, rate: 0, phase: 0, walk: 0 };
  }
  // In the car the mirrors show the body from a metre away: keep it right
  // behind the lens there, as the person filming was.
  const k = 1 - Math.exp(-dt / (raw.inCar ? .06 : .13));
  const x = s.x + (raw.x - s.x) * k, z = s.z + (raw.z - s.z) * k;
  const kv = 1 - Math.exp(-dt / .16);
  const vx = s.vx + ((x - s.x) / dt - s.vx) * kv, vz = s.vz + ((z - s.z) / dt - s.vz) * kv;
  // Shoulders: a lagging turn with a ceiling on how fast a body can pivot.
  // While really travelling, the body faces where it is going and only the
  // head keeps to the camera: walking one way while facing another reads as
  // sliding sideways.
  const pace = Math.hypot(vx, vz);
  const going = fade(.3, .8, pace) * (raw.inCar ? .2 : 1);
  const off = clamp(wrap(Math.atan2(-vx, -vz) - raw.yaw), -65 * rad, 65 * rad);
  const face = raw.yaw + (Math.abs(off) < 110 * rad ? off * going : 0);
  const want = wrap(face - s.yaw) * (1 - Math.exp(-dt / (.42 - .2 * going)));
  const turn = clamp(want, -165 * rad * dt, 165 * rad * dt);
  const rate = s.rate + (turn / dt - s.rate) * (1 - Math.exp(-dt / .12));
  const yaw = s.yaw + turn;
  const speed = Math.hypot(vx, vz);
  // Body faces -Z at yaw 0.
  const ahead = -(vx * Math.sin(yaw) + vz * Math.cos(yaw));
  const pivot = Math.abs(rate) / rad;
  const target = Math.max(fade(.10, .55, speed), .5 * fade(28, 85, pivot));
  const walk = s.walk + (target - s.walk) * (1 - Math.exp(-dt / .14));
  // A half-strength stride covers half the ground, so it has to come round
  // sooner, or the feet skate while the body starts and stops.
  const steps = Math.min(1.15, speed / (1.32 * Math.max(walk, .38)));
  const cadence = steps * (ahead < -.05 ? -1 : 1) + pivot / 210;
  return { x, z, yaw, vx, vz, rate, phase: s.phase + cadence * dt, walk };
}

// The replay is a fixed path, so run the follow once and look frames up.
// A seek to any time then gives the same pose whatever was shown before.
let table;
function replayState(t) {
  if (!table) {
    table = [];
    let s;
    for (let i = -HZ; i <= 51 * HZ; i++) {
      const time = Math.max(0, i / HZ), lift = replayLift(time);
      const raw = stance({ t: time, lift, mode: 'replay', pose: cameraAt(time, lift) });
      s = follow(s, raw, 1 / HZ);
      if (i >= 0) table.push(s);
    }
  }
  const u = clamp(t, 0, 50.99) * HZ, i = Math.floor(u), f = u - i;
  const a = table[i], b = table[i + 1], out = {};
  for (const key in a) out[key] = a[key] + (b[key] - a[key]) * f;
  return out;
}

export function createScan(parent, id) {
  const spec = people[id];
  const body = new T.Group();
  body.name = 'Visitor (model) · reflections only';
  body.visible = false;
  parent.add(body);
  const materials = [];
  const params = new URLSearchParams(location.search);
  const gain = Number(params.get('gain')) || 1;
  const tuck = (params.has('tuck') ? Number(params.get('tuck')) : 7) * rad;
  const reachGap = Number(params.get('gap')) || .29;
  let mixer, idle, stride, bone, last, live, liveT;

  // The models sit beside the page, or one level up from dist/.
  const loader = new GLTFLoader();
  const ready = gltf => {
    const model = gltf.scene;
    // The source is one unit tall and faces +X. The visitor faces -Z.
    model.rotation.y = Math.PI / 2;
    model.scale.setScalar(spec.height);
    model.traverse(o => {
      if (!o.isMesh) return;
      o.frustumCulled = false;
      o.material.side = T.DoubleSide;
      o.material.metalness = 0;
      o.material.metalnessMap = null;
      o.material.needsUpdate = true;
      materials.push(o.material);
    });
    bone = Object.fromEntries(['Spine02', 'NeckTwist01', 'Head', 'L_Upperarm', 'R_Upperarm', 'L_Forearm', 'L_Hand',
      'L_Index1', 'L_Index2', 'L_Index3', 'L_Mid1', 'L_Mid2', 'L_Mid3', 'L_Ring1', 'L_Ring2', 'L_Ring3', 'L_Pinky1', 'L_Pinky2', 'L_Pinky3']
      .map(n => [n, model.getObjectByName(n)]));
    body.add(model);
    mixer = new T.AnimationMixer(model);
    idle = mixer.clipAction(gltf.animations.find(c => c.name === 'idle'));
    stride = mixer.clipAction(gltf.animations.find(c => c.name === 'walk'));
    idle.play();
    stride.play();
    if (last) update(last.frame, last.reach);
    window.__person = { bone, body };
    window.__personReady = true;
  };
  loader.load(spec.url, ready, undefined, () => loader.load('../' + spec.url, ready));

  // The mixer only writes a bone when its animated value changes, so an
  // adjustment made here could otherwise pile up on a still frame.
  function animated(b) {
    const d = b.userData;
    if (d.set && b.quaternion.equals(d.set)) b.quaternion.copy(d.base);
    else d.base = b.quaternion.clone();
    return b;
  }
  const P = new T.Quaternion(), R = new T.Quaternion();
  // Rotate a bone by a world-space rotation, whatever its own axes are.
  function turnWorld(b, q) {
    b.parent.getWorldQuaternion(P);
    b.quaternion.premultiply(P).premultiply(q).premultiply(P.invert());
    b.userData.set = b.quaternion.clone();
  }
  const about = (axis, angle) => R.setFromAxisAngle(axis, angle).clone();
  const at = b => b.getWorldPosition(new T.Vector3());

  // Press with the left hand: elbow bent and low, wrist straight, index
  // finger leading and the other fingers folded, the way a hand meets a
  // wall button. A straight swing of the arm bones alone leaves the palm
  // wherever the walk cycle had it.
  function reachFor(target, amount, toWall) {
    const { L_Upperarm: upper, L_Forearm: fore, L_Hand: hand } = bone;
    body.updateMatrixWorld(true);
    const S = at(upper), E = at(fore), W = at(hand);
    const a = S.distanceTo(E), b = E.distanceTo(W);
    const goal = W.clone().lerp(target, amount);
    const line = goal.clone().sub(S);
    const d = clamp(line.length(), Math.abs(a - b) + .01, (a + b) * .9);
    line.normalize();
    const pole = new T.Vector3(-.55, -1, .15).applyQuaternion(body.quaternion);
    pole.addScaledVector(line, -pole.dot(line)).normalize();
    const along = (a * a + d * d - b * b) / (2 * d);
    const elbow = S.clone().addScaledVector(line, along).addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along)));
    turnWorld(upper, new T.Quaternion().setFromUnitVectors(E.sub(S).normalize(), elbow.clone().sub(S).normalize()));
    upper.updateMatrixWorld(true);
    const E2 = at(fore), W2 = at(hand);
    const end = S.clone().addScaledVector(line, d);
    turnWorld(fore, new T.Quaternion().setFromUnitVectors(W2.sub(E2).normalize(), end.sub(E2).normalize()));
    fore.updateMatrixWorld(true);

    // Hand frame from the knuckles: where the fingers point and which way
    // the back of the hand faces.
    const H = at(hand);
    const fingers = at(bone.L_Mid1).sub(H).normalize();
    const back = at(bone.L_Index1).sub(H).cross(at(bone.L_Pinky1).sub(H)).normalize();
    const have = new T.Matrix4().makeBasis(new T.Vector3().crossVectors(back, fingers).normalize(), back, fingers);
    // Mostly along the forearm, lifted towards the button: a wrist only bends so far.
    const point = toWall.clone().multiplyScalar(.74).add(new T.Vector3(0, .62, 0)).normalize()
      .multiplyScalar(.42).addScaledVector(H.clone().sub(at(fore)).normalize(), .58).normalize();
    // Back of the hand up and a little outwards.
    const out = new T.Vector3(-.35, 1, 0).applyQuaternion(body.quaternion);
    out.addScaledVector(point, -out.dot(point)).normalize();
    const want = new T.Matrix4().makeBasis(new T.Vector3().crossVectors(out, point).normalize(), out, point);
    const q = new T.Quaternion().setFromRotationMatrix(want.multiply(have.invert()));
    turnWorld(hand, new T.Quaternion().slerp(q, amount));
    hand.updateMatrixWorld(true);
    const fold = new T.Vector3().crossVectors(point, out).negate().normalize();
    for (const finger of ['Mid', 'Ring', 'Pinky']) {
      for (const n of [1, 2, 3]) turnWorld(bone[`L_${finger}${n}`], about(fold, 38 * rad * amount));
    }
    for (const n of [1, 2, 3]) turnWorld(bone[`L_Index${n}`], about(fold, -13 * rad * amount));
  }

  function update(frame, reach) {
    last = { frame, reach };
    const { pose, t, mode } = frame;
    const root = stance(frame);
    let s;
    if (mode === 'replay') { s = replayState(t); live = null; }
    else { s = live = follow(live, root, t - liveT); liveT = t; }
    // Stand at a comfortable distance from the button while the arm is
    // out: near enough for a bent elbow, not so near that it folds.
    const out = reach ? reach.amount * reach.amount * (3 - 2 * reach.amount) : 0;
    let x = s.x, z = s.z;
    const toWall = new T.Vector3(-Math.sin(s.yaw), 0, -Math.cos(s.yaw));
    if (out) {
      const dx = x - reach.wrist.x, dz = z - reach.wrist.z, gap = Math.hypot(dx, dz) || 1;
      const stand = clamp(gap, reachGap - .04, reachGap + .05);
      x += (reach.wrist.x + dx / gap * stand - x) * out;
      z += (reach.wrist.z + dz / gap * stand - z) * out;
      toWall.set(-dx / gap, 0, -dz / gap);
    }
    if (root.inCar) {
      x = clamp(x, -D.carW / 2 + .33, D.carW / 2 - .33);
      z = Math.max(z, D.rear + .3);
    }
    // Nobody walks like a ruler. Weight goes from foot to foot, the trunk
    // tips a little over the standing leg and leans into the walk, and when
    // standing the body keeps drifting slowly; none of it quite regular.
    const beat = 2 * Math.PI * s.phase;
    const drift = (a, b, c) => Math.sin(t * a + c) * .6 + Math.sin(t * b + c * 2.3) * .4;
    const still = 1 - s.walk;
    const shift = s.walk * (.021 * Math.sin(beat) + .006 * drift(.83, 1.9, 1)) + still * .012 * drift(.47, 1.13, 2);
    const roll = s.walk * (1.9 * Math.sin(beat + .5) + .7 * drift(.7, 1.6, 3)) + still * .9 * drift(.41, .97, 4);
    const lean = s.walk * (2.6 + .8 * Math.sin(2 * beat + .9)) + still * .5 * drift(.33, .81, 5);
    const sway = (s.walk * (2.2 * Math.sin(beat + 1.2) + 1.3 * drift(.6, 1.45, 6)) + still * 1.4 * drift(.29, .74, 7)) * rad;
    x += shift * Math.cos(s.yaw); z -= shift * Math.sin(s.yaw);
    body.position.set(x, root.ground, z);
    body.rotation.set(-lean * rad, s.yaw + sway, roll * rad, 'YXZ');
    if (!mixer) return;
    const cycle = ((s.phase % 1) + 1) % 1;
    stride.time = cycle * stride.getClip().duration;
    idle.time = t % idle.getClip().duration;
    stride.setEffectiveWeight(s.walk);
    idle.setEffectiveWeight(1 - s.walk);
    mixer.update(0);
    for (const b of Object.values(bone)) animated(b);

    // Arms hang closer to the body than the pose the model was made in.
    const forward = new T.Vector3(0, 0, -1).applyQuaternion(body.quaternion);
    body.updateMatrixWorld(true);
    turnWorld(bone.L_Upperarm, about(forward, -tuck));
    turnWorld(bone.R_Upperarm, about(forward, tuck));

    // The head looks where the camera looks; the shoulders are still coming.
    const look = clamp(wrap(pose.yaw * rad - s.yaw), -72 * rad, 72 * rad);
    const up = new T.Vector3(0, 1, 0);
    turnWorld(bone.Spine02, about(up, look * .16));
    turnWorld(bone.NeckTwist01, about(up, look * .22));
    turnWorld(bone.Head, about(up, look * .52));
    const side = new T.Vector3(1, 0, 0).applyAxisAngle(up, s.yaw + look * .9);
    turnWorld(bone.Head, about(side, clamp(pose.pitch * .38, -22, 14) * rad));

    if (reach && reach.amount > 0) {
      reachFor(reach.wrist, out, toWall);
    }

    // Match the cool office light, the warm car and the dark street lobby.
    const inside = fade(.34, -.72, pose.z) * fade(1.16, .75, Math.abs(pose.x));
    const night = fade(2, .5, Math.abs(root.ground)) * fade(-1.3, 2, pose.z);
    const level = gain * (1 - .5 * night);
    for (const m of materials) {
      m.color.setRGB(level * (.95 + .08 * inside), level * .985, level * (1.035 - .118 * inside));
    }
  }
  return { body, update, ownHand: true };
}
