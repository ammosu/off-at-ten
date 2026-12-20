// The optional rigged visitors (?person=a or ?person=b) are generated
// outside this project. See people/README.md. A first-person camera
// only sees them in reflections. The external watch camera sees them
// directly as well.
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
import { scanFinish } from './scan-finish.js';
import { grounding } from './grounding.js';
import { poseBounds } from './bounds.js';

export const people = {
  a: { url: 'people/web/a.glb', height: 1.74 },
  b: { url: 'people/web/b.glb', height: 1.62 }
};

const rad = Math.PI / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const wrap = a => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
const HZ = 60;
// Ground covered by one full walk cycle at full strength; measured from the
// clip once the model is in.
let AMP = .86, STRIDE = 1.32;

// One step of the loose follow. `raw` is where the welded figure would be.
function follow(s, raw, dt) {
  if (!s || dt <= 0 || dt > .3 || Math.hypot(raw.x - s.x, raw.z - s.z) > 1.2) {
    return { x: raw.x, z: raw.z, yaw: raw.yaw, vx: 0, vz: 0, rate: 0, phase: 0, walk: 0, odo: s && dt > 0 && dt <= .3 ? s.odo : 0 };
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
  // People walking slowly indoors take short, quick steps; they do not play
  // a full stride in slow motion. Pick the cadence a person would use at
  // this speed and let the stride length follow from it.
  const beat = .4 + .42 * speed;
  const target = Math.max(Math.min(fade(.10, .55, speed), AMP, speed / (STRIDE * beat)), 0);
  const walk = s.walk + (target - s.walk) * (1 - Math.exp(-dt / .14));
  // A half-strength stride covers half the ground, so it has to come round
  // sooner, or the feet skate while the body starts and stops.
  const steps = Math.min(1.15, speed / (STRIDE * Math.max(walk, .38)));
  const cadence = steps * (ahead < -.05 ? -1 : 1) + pivot / 210 * fade(.15, .5, speed);
  // Ground covered and turned through, for the shuffle steps of a body
  // that is standing but not quite still.
  const odo = s.odo + Math.hypot(x - s.x, z - s.z) + Math.abs(turn) * .22;
  return { x, z, yaw, vx, vz, rate, phase: s.phase + cadence * dt, walk, odo };
}

// The replay is a fixed path, so run the follow once and look frames up.
// A seek to any time then gives the same pose whatever was shown before.
let table;
function replayState(t) {
  if (!table) {
    table = [];
    // The camera's own track has the kinks of a hand-held phone: a sidestep
    // before the lift door, a wobble at a turn. A person carries on in one
    // easy line, so outside the car the body takes a smoothed version of
    // the track, looking a little ahead as well as behind. Inside the car
    // it keeps to the lens, because the mirrors show exactly where it is.
    const raws = [];
    for (let i = -HZ; i <= 52 * HZ; i++) {
      const time = clamp(i / HZ, 0, 50.99), lift = replayLift(time);
      raws.push(stance({ t: time, lift, mode: 'replay', pose: cameraAt(time, lift) }));
    }
    const R = Math.round(1.1 * HZ), sigma = .42 * HZ, easy = [];
    for (let i = 0; i < raws.length; i++) {
      let x = 0, z = 0, sum = 0, car = 0, n = 0;
      for (let k = -R; k <= R; k++) {
        const r = raws[clamp(i + k, 0, raws.length - 1)];
        if (Math.abs(r.ground - raws[i].ground) > .5 || Math.hypot(r.x - raws[i].x, r.z - raws[i].z) > 2.5) continue;
        const w = Math.exp(-k * k / (2 * sigma * sigma));
        x += r.x * w; z += r.z * w; sum += w;
        if (Math.abs(k) <= HZ * .35) { car += r.inCar ? 1 : 0; n++; }
      }
      const keep = car / n;
      easy.push({ ...raws[i], x: x / sum * (1 - keep) + raws[i].x * keep, z: z / sum * (1 - keep) + raws[i].z * keep });
    }
    let s;
    for (let i = 0; i <= 51 * HZ + HZ; i++) {
      s = follow(s, easy[i], 1 / HZ);
      if (i >= HZ) table.push(s);
    }
  }
  const u = clamp(t, 0, 50.99) * HZ, i = Math.floor(u), f = u - i;
  const a = table[i], b = table[i + 1], out = {};
  for (const key in a) out[key] = a[key] + (b[key] - a[key]) * f;
  return out;
}

export function createScan(parent, id, onReady) {
  const spec = people[id];
  const body = new T.Group();
  body.name = 'Visitor (model) · reflections only';
  body.visible = false;
  parent.add(body);
  const finishes = [];
  const facade = {chest:new T.Vector4(0,0,0,0),palm:new T.Vector4(0,0,0,0)};
  const params = new URLSearchParams(location.search);
  const gain = Number(params.get('gain')) || 1;
  const tuck = (params.has('tuck') ? Number(params.get('tuck')) : 7) * rad;
  const reachGap = Number(params.get('gap')) || .29;
  const footLock = params.get('lock') !== '0';
  const rise = { y: 0 };
  const tall = params.has('tall') ? Number(params.get('tall')) : 1;
  let mixer, idle, stride, bone, last, live, liveT;
  const hist = [], feet = { L: null, R: null }, STEPS = 64;
  const lopsided = id === 'a' ? 1 : -1;

  // The models sit beside the page, or one level up from dist/.
  const loader = new GLTFLoader();
  const ready = gltf => {
    const model = gltf.scene;
    // The source is one unit tall and faces +X. The visitor faces -Z.
    model.rotation.y = Math.PI / 2;
    model.scale.setScalar(spec.height);
    model.traverse(o => {
      if (!o.isMesh) return;
      finishes.push(poseBounds(o));
      finishes.push(scanFinish(o, id, gain));
      finishes.push(grounding(parent, o, id, spec.height, facade));
    });
    bone = Object.fromEntries(['Spine02', 'NeckTwist01', 'Head', 'L_Upperarm', 'R_Upperarm', 'L_Forearm', 'L_Hand',
      'L_Index1', 'L_Index2', 'L_Index3', 'L_Mid1', 'L_Mid2', 'L_Mid3', 'L_Ring1', 'L_Ring2', 'L_Ring3', 'L_Pinky1', 'L_Pinky2', 'L_Pinky3',
      'L_Thigh', 'L_Calf', 'L_Foot', 'R_Thigh', 'R_Calf', 'R_Foot']
      .map(n => [n, model.getObjectByName(n)]));
    body.add(model);
    mixer = new T.AnimationMixer(model);
    idle = mixer.clipAction(gltf.animations.find(c => c.name === 'idle'));
    stride = mixer.clipAction(gltf.animations.find(c => c.name === 'walk'));
    idle.play();
    stride.play();
    measureFeet();
    // Library idles stand like a game character: one foot out in front with
    // the heel up and both knees bent. Bring the feet level and closer to
    // under the hips, so that lifting the hips can straighten both legs.
    const floor = Math.min(feet.L.idle.y, feet.R.idle.y), mid = (feet.L.idle.z + feet.R.idle.z) / 2;
    for (const side of ['L', 'R']) {
      const p = feet[side].idle;
      p.y = floor; p.z = mid + (p.z - mid) * .35; p.x *= .8;
    }
    STRIDE = clamp(feet.L.reach + feet.R.reach, .9, 1.6); table = null;
    window.__stride = [STRIDE, feet.L.on.filter(Boolean).length, feet.R.on.filter(Boolean).length];
    if (last) update(last.frame, last.reach);
    window.__person = { bone, body };
    onReady?.();
    window.__personReady = true;
  };
  // Start the transfer after the synchronous scene preparation. Request
  // the project-relative asset first on the bundled page to avoid a 404.
  const bundled = /\/dist\/(?:index\.html)?$/.test(location.pathname);
  const paths = [spec.url, '../' + spec.url];
  if (bundled) paths.reverse();
  // These GLBs are self-contained. Read the entire binary once, without
  // a second progress-tracking stream for each transfer.
  async function read(path) {
    const response = await fetch(path);
    if (!response.ok) throw new Error('Visitor load failed (' + response.status + ')');
    return response.arrayBuffer();
  }
  setTimeout(() => read(paths[0]).catch(() => read(paths[1]))
    .then(buffer => loader.parseAsync(buffer, '')).then(ready), 0);

  // Where each ankle is, in the body's own frame, through the walk cycle and
  // when standing, and the part of the cycle in which that foot is down.
  function measureFeet() {
    const dur = stride.getClip().duration;
    for (const side of ['L', 'R']) feet[side] = { walk: [], on: [], soft: [], idle: null };
    const sample = side => body.worldToLocal(at(bone[side + '_Foot']));
    stride.setEffectiveWeight(1); idle.setEffectiveWeight(0);
    for (let i = 0; i < STEPS; i++) {
      stride.time = i / STEPS * dur; mixer.update(0); body.updateMatrixWorld(true);
      for (const side of ['L', 'R']) feet[side].walk.push(sample(side));
    }
    stride.setEffectiveWeight(0); idle.setEffectiveWeight(1); idle.time = 0; mixer.update(0); body.updateMatrixWorld(true);
    for (const side of ['L', 'R']) {
      const f = feet[side];
      f.idle = sample(side);
      const low = Math.min(...f.walk.map(v => v.y));
      f.on = f.walk.map(v => v.y < low + .026);
      // The clip walks on the spot: while a foot is down it slides back by
      // half a stride.
      const back = f.walk.filter((_, i) => f.on[i]).map(v => v.z);
      f.reach = Math.max(...back) - Math.min(...back);
      // Take hold just after the foot lands, let go a little after it lifts.
      f.soft = f.on.map((_, i) => {
        let since = 0;
        if (f.on[i]) { while (since < 5 && f.on[(i - since - 1 + STEPS) % STEPS]) since++; }
        else { while (since < 5 && !f.on[(i - since - 1 + STEPS) % STEPS]) since++; since = 3 - since; }
        const u = clamp((since + 1) / 5, 0, 1);
        return u * u * (3 - 2 * u);
      });
    }
  }
  const step = phase => Math.floor((((phase % 1) + 1) % 1) * STEPS) % STEPS;
  function ankle(side, st) {
    const f = feet[side], phase = (((st.phase % 1) + 1) % 1) * STEPS, i = Math.floor(phase) % STEPS;
    const w = f.walk[i].clone().lerp(f.walk[(i + 1) % STEPS], phase - Math.floor(phase));
    return f.idle.clone().lerp(w, st.walk);
  }
  // A foot that is down stays where it came down. Look back through the
  // motion to the moment this foot landed (or the body came to rest) and
  // return that spot: a pure function of the past, so a seek gives the same
  // answer as playing up to it.
  function planted(side, get, i) {
    const f = feet[side], now = get(i), still = now.walk < .5;
    // Standing feet do not stay for ever either: each time the body has
    // crept or turned a short step's worth, a foot is picked up and put down
    // again, left and right in turn.
    const PACE = .26, lap = st => Math.floor(st.odo / PACE + (side === 'L' ? 0 : .5));
    const here = lap(now);
    const held = still ? st => st.walk < .5 && lap(st) === here : st => st.walk >= .5 && f.soft[step(st.phase)] > 0;
    if (!held(now)) return null;
    let k = i;
    for (let n = 0; k > 0 && n < 3000 && held(get(k - 1)); n++) k--;
    const st = get(k), p = ankle(side, st), c = Math.cos(st.yaw), sn = Math.sin(st.yaw);
    return { x: st.x + p.x * c + p.z * sn, z: st.z - p.x * sn + p.z * c, yaw: st.yaw, age: i - k, from: k, still };
  }
  // Two-bone solve shared by the legs: bend at the middle joint towards the
  // side it was already bending.
  function limb(upper, mid, end, target) {
    const S = at(upper), E = at(mid), W = at(end);
    const a = S.distanceTo(E), b = E.distanceTo(W);
    const line = target.clone().sub(S);
    const d = clamp(line.length(), Math.abs(a - b) + .01, (a + b) * .995);
    line.normalize();
    const pole = E.clone().sub(S);
    pole.addScaledVector(line, -pole.dot(line));
    if (pole.lengthSq() < 1e-6) pole.set(0, 0, -1).applyQuaternion(body.quaternion).addScaledVector(line, -line.z);
    pole.normalize();
    const along = (a * a + d * d - b * b) / (2 * d);
    const knee = S.clone().addScaledVector(line, along).addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along)));
    turnWorld(upper, new T.Quaternion().setFromUnitVectors(E.sub(S).normalize(), knee.sub(S).normalize()));
    upper.updateMatrixWorld(true);
    const E2 = at(mid), W2 = at(end);
    turnWorld(mid, new T.Quaternion().setFromUnitVectors(W2.sub(E2).normalize(), S.clone().addScaledVector(line, d).sub(E2).normalize()));
    mid.updateMatrixWorld(true);
  }
  function standOn(side, s, get, i, ground, facing, A) {
    const foot = bone[side + '_Foot'], was = foot.getWorldQuaternion(new T.Quaternion());
    const lock = footLock ? planted(side, get, i) : null;
    const w = !lock ? 0 : lock.still ? fade(.5, .14, s.walk) : feet[side].soft[step(s.phase)] * fade(.5, .62, s.walk);
    const target = A.clone();
    let turn = 0;
    if (lock && w > 0 && Math.hypot(lock.x - A.x, lock.z - A.z) < .6) {
      // A shuffle step when standing: from the last spot to the new one.
      const SHUFFLE = 14;
      if (lock.still && lock.age < SHUFFLE && lock.from > 0) {
        const prev = planted(side, get, lock.from - 1);
        if (prev && prev.still && Math.hypot(prev.x - lock.x, prev.z - lock.z) < .5) {
          const u = (lock.age + 1) / SHUFFLE, e = u * u * (3 - 2 * u);
          lock.x = prev.x + (lock.x - prev.x) * e; lock.z = prev.z + (lock.z - prev.z) * e;
          lock.yaw = prev.yaw + wrap(lock.yaw - prev.yaw) * e;
          target.y += .03 * Math.sin(Math.PI * u) * w;
        }
      }
      target.x += (lock.x - A.x) * w; target.z += (lock.z - A.z) * w;
      // The lean and sway of the trunk must not lift or sink a standing foot.
      target.y += (ground + ankle(side, s).y - A.y) * w;
      turn = wrap(lock.yaw - facing) * w;
      // Letting go of a standing foot is the first step: lift it a little.
      if (lock.still) target.y += .1 * w * (1 - w);
    }
    limb(bone[side + '_Thigh'], bone[side + '_Calf'], foot, target);
    const now = foot.getWorldQuaternion(new T.Quaternion());
    turnWorld(foot, about(new T.Vector3(0, 1, 0), turn).multiply(was).multiply(now.invert()));
  }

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
    let get, at0;
    if (mode === 'replay') {
      s = replayState(t); live = null; hist.length = 0;
      get = i => table[i]; at0 = Math.floor(clamp(t, 0, 50.99) * HZ);
    } else {
      s = live = follow(live, root, t - liveT); liveT = t;
      if (s.walk === 0 && s.phase === 0 && !s.vx) hist.length = 0;
      hist.push(s); if (hist.length > 1600) hist.shift();
      get = i => hist[i]; at0 = hist.length - 1;
    }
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
    const shift = s.walk * (.021 * Math.sin(beat) + .006 * drift(.83, 1.9, 1)) + still * (.021 * drift(.23, .52, 2) + .004 * lopsided);
    // Into the turn when walking round a corner, and never quite level.
    const corner = clamp(s.rate * Math.hypot(s.vx, s.vz) * 1.7, -3.2, 3.2);
    const roll = s.walk * (1.9 * Math.sin(beat + .5) + .7 * drift(.7, 1.6, 3)) + still * 1.2 * drift(.23, .52, 2.4) + corner + .5 * lopsided;
    const lean = s.walk * (1.1 + .6 * Math.sin(2 * beat + .9)) + still * .5 * drift(.33, .81, 5);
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
    // The trunk rocks; the eyes do not. Most of the roll and sway is taken
    // out again at the neck, with a slight habitual tilt left in.
    turnWorld(bone.NeckTwist01, about(forward, -roll * rad * .35));
    turnWorld(bone.Head, about(forward, (-roll * .4 + 1.3 * lopsided) * rad));
    turnWorld(bone.Head, about(up, -sway * .8));
    // Breathing, a little deeper when standing still.
    turnWorld(bone.Spine02, about(side, (.5 + .5 * still) * Math.sin(t * 1.65 + lopsided) * rad));

    // Feet last: whatever the trunk did, a foot on the ground stays put.
    body.updateMatrixWorld(true);
    // Library walks keep both knees bent the whole way round, which reads
    // as a crouch. A person stands tall on the supporting leg: lift the
    // hips until the straighter leg is nearly straight, feet left where
    // they were.
    window.__gait = s;
    for (const leg of ['L', 'R']) standOn(leg, s, get, at0, root.ground, s.yaw + sway, at(bone[leg + '_Foot']));
    const put = {}, room = [];
    for (const leg of ['L', 'R']) {
      const foot = bone[leg + '_Foot'], H = at(bone[leg + '_Thigh']), K = at(bone[leg + '_Calf']);
      put[leg] = { at: at(foot), q: foot.getWorldQuaternion(new T.Quaternion()) };
      const d = H.distanceTo(put[leg].at);
      room.push(((H.distanceTo(K) + K.distanceTo(put[leg].at)) * .994 - d) / Math.max(.6, (H.y - put[leg].at.y) / d));
    }
    // The smaller of the two, without the corner where they cross.
    const least = -Math.log(Math.exp(-50 * room[0]) + Math.exp(-50 * room[1])) / 50;
    // Eased over a few frames so a change of supporting leg does not pop;
    // after a jump in time it starts again from the value for that moment.
    const want = clamp(least, 0, .09) * tall, clock = performance.now(), key = frame.t;
    if (rise.key !== key) {
      const gap = rise.at === undefined ? 9 : Math.abs((frame.t ?? 0) - rise.at);
      rise.y = gap > .12 ? want : rise.y + (want - rise.y) * (1 - Math.exp(-Math.max(gap, 1 / 120) / .07));
      rise.key = key; rise.at = frame.t ?? 0;
    }
    body.position.y += rise.y;
    body.updateMatrixWorld(true);
    for (const leg of ['L', 'R']) {
      const foot = bone[leg + '_Foot'];
      limb(bone[leg + '_Thigh'], bone[leg + '_Calf'], foot, put[leg].at);
      turnWorld(foot, put[leg].q.multiply(foot.getWorldQuaternion(new T.Quaternion()).invert()));
    }

    if (reach && reach.amount > 0) {
      reachFor(reach.wrist, out, toWall);
    }

    // Sample the finished pose for all passes, including reflected eyes.
    body.updateMatrixWorld(true);
    for (const finish of finishes) finish(root, frame);
  }
  return { body, update, facade, ownHand: true, get occluder() { return mixer ? body.position : null; } };
}
