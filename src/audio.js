import { D, nearestFloor } from './dimensions.js';
import { timing } from './lift.js';
import { NIGHT, matBounds, traffic } from './night/plan.js';
import { gait } from './visitor/stride.js';

// A small library of procedural sources. All sound is made here, including the
// room responses. Loop material is generated a little past the splice
// and overlapped so that filtered noise never clicks at the join.
const rate = 24000;
const tau = 2 * Math.PI;
const tone = (hz, t) => Math.sin(tau * hz * t);
const clamp = n => Math.max(0, Math.min(1, n));
function fade(a, b, x) {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
}
function white(seed) {
  return () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return seed / 2147483648;
  };
}
function band(lo, hi) {
  let bass = 0, treble = 0;
  const low = 1 - Math.exp(-tau * lo / rate);
  const high = 1 - Math.exp(-tau * hi / rate);
  return x => {
    bass += (x - bass) * low;
    treble += (x - treble) * high;
    return treble - bass;
  };
}
// Two-pole resonator. Excite with noise for a hollow, narrow-band sound.
function cavity(hz, bandwidth) {
  const w = tau * hz / rate;
  const r = Math.exp(-Math.PI * bandwidth / rate);
  const a = 2 * r * Math.cos(w), b = r * r, feed = 2 * Math.sin(w) * Math.sqrt(1 - r);
  let y1 = 0, y2 = 0;
  return n => {
    const value = feed * n + a * y1 - b * y2;
    y2 = y1;
    y1 = value;
    return value;
  };
}
function* source(seconds, signal, loop = false, seed = 0) {
  const count = Math.round(seconds * rate);
  const overlap = loop ? 1200 : 0;
  const buffer = new AudioBuffer({ numberOfChannels: 1, length: count, sampleRate: rate });
  const data = buffer.getChannelData(0);
  const noise = white(0x67af372 ^ count ^ seed);
  // The room and exhaust resonators leave some power below the useful
  // range of a small loudspeaker. Roll it off before loop matching.
  const highPass = 1 - Math.exp(-tau * 32 / rate);
  let bass = 0;
  // Retain every oscillator and filter state across idle callbacks. A
  // long source can yield after a few thousand samples without a splice.
  function fill(from, to) {
    for (let i = from; i < to; i++) {
      const raw = signal(i / rate, noise());
      bass += highPass * (raw - bass);
      const x = raw - bass;
      if (i < count) data[i] = x;
      else {
        const j = i - count;
        data[j] += (x - data[j]) * (1 - fade(0, overlap, j));
      }
    }
  }
  const end = count + overlap, chunk = 4096;
  for (let i = 0; i < end; i += chunk) {
    fill(i, Math.min(end, i + chunk));
    if (i + chunk < end) yield;
  }
  let peak = .00001, power = 0, sum = 0;
  for (let i = 0; i < count; i++) {
    if (!loop && count - i < 320) data[i] *= (count - i) / 320;
    peak = Math.max(peak, Math.abs(data[i]));
    power += data[i] * data[i];
    sum += data[i];
  }
  const mean = loop ? sum / count : 0;
  const scale = loop ? .2 / Math.sqrt(power / count - mean * mean) : 1 / peak;
  for (let i = 0; i < count; i++) data[i] = (data[i] - mean) * scale;
  return buffer;
}

// Each job produces one AudioBuffer, or four variants for a shoe sole.
function jobs(constructors, priority = []) {
  function* build(make) {
    const plan = make();
    if (!Array.isArray(plan)) return yield* plan;
    const clips = [];
    for (const clip of plan) clips.push(yield* clip);
    return clips;
  }
  const names = new Set([...priority, ...Object.keys(constructors)]);
  return new Map(Array.from(names, name => [name, build(constructors[name])]));
}

// Impact envelopes and resonances of the bell, plastic, metal and shoe sole.
function ring(t, hz, decay) {
  return t < 0 ? 0 : tone(hz, t) * Math.exp(-t / decay);
}
function pulse(t, decay, attack = .0006) {
  return t < 0 ? 0 : Math.exp(-t / decay) * Math.min(1, t / attack);
}
function bell(t, f) {
  if (t < 0) return 0;
  return Math.min(1, t / .002) * (ring(t, f, .368) + .33 * ring(t, f + 2.1, .33) +
    .39 * ring(t, f * 2.014, .202) + .18 * ring(t, f * 3.69, .091) +
    .15 * ring(t, f * 5.15, .043) + .35 * ring(t, f / 2, .092));
}
function footstep(surface, variant) {
  const soft = surface === 'carpet', stone = surface === 'granite', film = surface === 'mat';
  const rough = surface === 'concrete', sill = surface === 'sill';
  const seed = 934131 * (variant + 1) + surface.charCodeAt(0) * 163 + surface.charCodeAt(2) * 7;
  const noise = white(seed), v = 1 + .11 * noise();
  const delay = .102 + .029 * noise();
  const heel = cavity((soft ? 94 : stone ? 151 : rough ? 109 : 129) * v, 82);
  const sole = cavity((stone ? 550 : rough ? 318 : 397) * v, 244);
  const grit = band(soft ? 470 : film ? 445 : rough ? 588 : 920,
    soft ? 1080 : film ? 1650 : rough ? 2960 : 4275);
  const hardness = (soft ? .04 : film ? .22 : stone ? .72 : rough ? .53 : .92) * (1 + .28 * noise());
  const toe = .58 + .29 * noise(), scuff = .072 + .42 * (.5 + .5 * noise()) ** 2;
  return source(.43, (time, n) => {
    const t = time - .035, u = t - delay;
    const heelFall = pulse(t, .039, .007), toeFall = toe * pulse(u, .026, .008);
    const body = heel(n) * (heelFall + .68 * toeFall);
    const tap = sole(n) * (pulse(t, .022, .003) + .84 * toeFall) * hardness;
    const slide = .15 * pulse(time, .022, .027) + scuff * pulse(u - .02, .036, .026);
    const gritNoise = grit(n) * (hardness * pulse(t, .012) + .2 * toeFall +
      (film ? .69 : rough ? 2.14 : 1) * slide);
    // The protective sheet crinkles under the ball of the foot. The two
    // aluminium guides instead make a little pitched, double impact.
    const flex = film ? .096 * n * (pulse(u - .019, .018, .006) + .47 * pulse(u - .054, .021)) : 0;
    const rail = sill ? .33 * ring(t, 673, .052) + .25 * ring(t, 1141, .026) +
      .17 * ring(t - .027 * v, 2188, .021) + .16 * ring(u, 673, .033) : 0;
    return .82 * body + .54 * tap + 1.18 * gritNoise + .18 * ring(t, 115 * v, .034) + rail + flex;
  }, false, seed);
}

// Mechanical services audible through the closed glass on an upper
// landing. Level and speed describe the continuous forced air. The last
// entry, where present, is an occasional sound and its spacing in seconds.
// The two filmed floors retain their original light and street beds.
const landings = {
  '-2': {level:.069, speed:.935, event:'parking', spacing:49},
  '-1': {level:.064, speed:1.017, event:'parking', spacing:37},
   2: {level:.026, speed:.86, event:'feed', spacing:23},     // mailroom
   3: {level:.022, speed:1.05, event:'paper', spacing:34},
   4: {level:.076, speed:1.27},                              // equipment racks
   5: {level:.017, speed:.81, event:'relay', spacing:47},
   6: {level:.031, speed:.95, event:'feed', spacing:31},     // plotter
   7: {level:.019, speed:.84, event:'paper', spacing:41},
   8: {level:.036, speed:1.19, event:'relay', spacing:53},   // projector
   9: {level:.028, speed:.93, event:'paper', spacing:29},
  11: {level:.020, speed:.88, event:'feed', spacing:51},
  12: {level:.014, speed:1.14, event:'relay', spacing:62}
};

function landingSources() {
  const exhaust = band(39, 564), duct = cavity(148, 23), box = cavity(63, 19);
  const rack = band(166, 2450), intake = cavity(365, 94), vent = cavity(511, 67);
  const idler = cavity(282, 127), paper = band(540, 4150), sheet = band(661, 5480);
  const clack = cavity(472, 226), tyre = band(86, 749), bay = cavity(88, 52);
  return {
    concrete: () => [0, 1, 2, 3].map(i => footstep('concrete', i)),
    // A five-blade extractor on a slightly wandering induction motor.
    // Turbulence passes through the long duct in bursts at blade rate.
    exhaust: () => source(5.41, (t,n) => {
      const phase = t + .00135*tone(.34,t) + .00019*tone(1.94,t);
      const blade = tone(73.3,phase);
      const rush = exhaust(n) + .127*duct(n) + .21*box(n);
      return rush*(.93 + .16*blade + .081*tone(14.66,phase)) +
        .132*blade + .065*tone(146.6,phase) + .063*tone(58.57,phase);
    }, true),
    // Broad air noise with two independent small impellers beating.
    rack: () => source(3.79, (t,n) => {
      const p = t+.00022*tone(.79,t);
      return .69*rack(n) + .102*intake(n) + .073*vent(n) +
        .064*tone(162.7,p) + .029*tone(165.3,t) + .036*tone(325.4,p);
    }, true),
    // Two short servo movements, paper take-up and a stop against the tray.
    feed: () => source(1.79, (t,n) => {
      const run = fade(0,.093,t)*fade(.41,.36,t) + fade(.48,.565,t)*fade(1.51,1.37,t);
      const p = t-.021*Math.exp(-Math.abs(t-.48)*9)+.00024*tone(6.3,t);
      const feed = idler(n) + .6*tone(192,p) + .31*tone(384,p) + .14*tone(775,p);
      const grab = pulse(t,.04)+.57*pulse(t-.411,.028)+pulse(t-1.52,.057);
      return feed*.28*run + clack(n)*grab +
        .54*paper(n)*(pulse(t-.31,.15,.08)+pulse(t-1.29,.16,.089));
    }),
    paper: () => source(.912, (t,n) => {
      const flex = pulse(t,.073,.037)+.51*pulse(t-.15,.092,.047)+.71*pulse(t-.39,.096,.046);
      return sheet(n)*flex*(1+.26*tone(38.61,t))+.088*ring(t-.51,292,.028);
    }),
    relay: () => source(.152, (t,n) => {
      const click = pulse(t,.005)+.35*pulse(t-.032,.016);
      return n*click+.31*ring(t,388,.014)+.23*ring(t-.032,844,.008);
    }),
    // A distant tyre roll and engine, already behind the safety glass.
    parking: () => source(4.92,(t,n)=>{
      const roll = fade(0,2.24,t)*fade(4.92,2.57,t);
      const p = 57*t+.9*t*t+.02*tone(1.19,t);
      return roll*(.73*tyre(n)+.29*bay(n)+.24*tone(1,p)+.146*tone(2,p));
    })
  };
}

function synthesis() {
  const air = band(85, 420), draft = band(45, 420), grit = band(830, 3420);
  const duct = cavity(155, 44), grille = cavity(322, 60);
  const whirr = cavity(80, 24), wire = band(275, 1250), bearing = cavity(221, 180);
  const track = cavity(623, 213), hiss = band(570, 3100), pulley = cavity(440, 55);
  const town = cavity(107, 87), block = cavity(277, 152), rumble = band(84, 684);
  const wheel = band(174, 1710), wash = cavity(924, 495), tyre = cavity(312, 153);
  const engine = cavity(193, 56), inlet = band(355, 1930), rattle = cavity(421, 53);
  const crank = cavity(676, 218), chain = band(775, 3240), guide = cavity(174, 49);
  const plate = band(86, 780), tick = band(570, 5200);
  const brakeShoe = cavity(172, 62), latch = cavity(580, 174);
  let cableSkin = 0, tyreSkin = 0, hallAir = 0, fanAir = 0, lateAir = 0;
  const sound = {
    // Keep mains harmonics locked while the air currents drift in speed.
    // The close line produces a slow beat between the ceiling fixtures.
    hall: () => source(4.35, (t, n) => {
      hallAir += .315 * (air(n) - hallAir);
      return .55 * hallAir + .13 * duct(n) + .021 * grit(n);
    }, true),
    lamps: () => source(2, t => {
      const flux = tone(120, t);
      return .044 * tone(60, t) + .093 * flux + .017 * tone(120.5, t) +
        .037 * tone(240, t) + .021 * tone(360, t) + .013 * tone(480, t) +
        .02 * (.5 + .5 * flux) ** 6;
    }, true),
    fan: () => source(2.86, (t, n) => {
      fanAir += .375 * (draft(n) - fanAir);
      return (fanAir + .105 * grille(n)) * (1 + .11 * tone(21.4, t)) +
        .09 * tone(84, t) + .036 * tone(252, t);
    }, true),
    // Even the full B2 to 12 run has less than eight seconds at governed
    // speed. Let the acceleration and braking mask any repeat of the motor.
    drive: () => source(8.54, (t, n) => {
      const p = t + .00043 * tone(.53, t) + .000078 * tone(5.34, t);
      const shoe = .083 * guide(n) * (1 + .21 * tone(3.18, t));
      return .191 * whirr(n) + shoe + .111 * tone(65, p) + .115 * tone(130, p) +
        .042 * tone(261, p) + .024 * tone(523, p) + .011 * tone(1062, p);
    }, true),
    cable: () => source(3.33, (t, n) => {
      cableSkin += .36 * (wire(n) - cableSkin);
      return (cableSkin + .137 * pulley(n)) * (1 + .16 * tone(11.2, t) + .14 * tone(.91, t)) +
        .017 * tone(743, t);
    }, true),
    rollers: () => source(2.77, (t, n) => {
      const seam = .66 + .34 * Math.sin(t * 23 + .48 * tone(2.9, t)) ** 8;
      return bearing(n) * seam + .31 * track(n) * seam + .195 * tone(127, t) +
        .114 * tone(360, t) + .05 * tone(1223, t + .00027 * tone(3.38, t)) * seam;
    }, true),
    // The diffuse road wash sits underneath discrete, moving vehicles.
    road: () => source(6.24, (t, n) => {
      const tires = (.183 * hiss(n) + .47 * rumble(n)) * (1 + .37 * tone(.29, t));
      return (.52 * town(n) + .25 * block(n)) * (.78 + .13 * tone(.38, t) + .1 * tone(.16, t)) + tires;
    }, true),
    car: () => source(2.73, (t, n) => {
      const p = t + .0015 * tone(1.18, t) + .00014 * tone(5.42, t);
      const spray = .84 + .12 * tone(4.1, t) + .23 * tone(.73, t) + .092 * tone(13.4, t);
      tyreSkin += .39 * (wheel(n) - tyreSkin);
      return (.77 * tyreSkin + .236 * wash(n) + .151 * tyre(n)) * spray +
        .17 * tone(73, p) + .149 * tone(146, p) + .073 * tone(295, p) + .025 * tone(441, p);
    }, true),
    scooter: () => source(3.91, (t, n) => {
      // One exhaust pulse per two turns of a single-cylinder engine.
      // Uneven firing and intake noise soften the harmonic pitch.
      const p = t + .0026 * tone(.79, t) + .00012 * tone(9.42, t) + .00028 * tone(3.08, t);
      const fire = (.5 + .5 * tone(47, p)) ** 7;
      const pipe = .28 * tone(47, p) + .51 * tone(94, p) + .39 * tone(141, p) +
        .35 * tone(188, p) + .2 * tone(235, p) + .23 * tone(282, p) +
        .21 * tone(376, p) + .14 * tone(517, p) + .091 * tone(705, p);
      const intake = .47 * inlet(n) + .16 * crank(n) + .15 * chain(n);
      return pipe * (.75 + .13 * tone(5.23, t) + .27 * fire) + (.43 * engine(n) + .23 * rattle(n)) *
        (.63 + .82 * fire) + intake * (.68 + 1.1 * fire);
    }, true),
    signal: () => source(.44, (t, n) => {
      const b = t - .17;
      return (tone(1410 + 260 * t, t) + .04 * n) * pulse(t, .043, .014) +
        tone(1180 - 350 * b, b) * pulse(b, .064, .014);
    }),
    ding: () => source(2.34, t => bell(t, 988) + .89 * bell(t - .39, 739)),
    key: () => source(.205, (t, n) => {
      const u = t - .103;
      return tick(n) * (pulse(t, .007) + .68 * pulse(u, .008)) + .31 * ring(t, 537, .009) +
        .14 * ring(t - .012, 1360, .005) + .24 * ring(u, 668, .009);
    }),
    // A local intercom acknowledgement only.
    // Two bowed notes a few cycles apart, with breath through a long duct.
    // The upper partials keep it audible on a phone loudspeaker.
    dread: () => source(8, (t, n) => {
      lateAir += .06 * (draft(n) - lateAir);
      return .6 * tone(55, t) + .5 * tone(58.25, t) + .2 * tone(110.5, t) * (1 + tone(.125, t)) +
        .1 * tone(233, t) * (1 - tone(.25, t)) + 5 * lateAir;
    }, true),
    phone: () => source(.67, t => (.75 * tone(445, t) + tone(482, t)) *
      (pulse(t, .08, .02) + pulse(t - .25, .08, .02))),
    knock: () => source(.49, (t, n) => {
      const u = t - .042;
      return .9 * ring(t, 89, .046) + .44 * ring(t, 181, .028) + .12 * ring(u, 754, .065) +
        plate(n) * (3 * pulse(t, .025) + 1.5 * pulse(u, .023));
    }),
    // A low, damped brake release up the shaft after the doors seat.
    brake: () => source(.39, (t, n) =>
      .8 * brakeShoe(n) * pulse(t, .055, .008) + .24 * latch(n) * pulse(t - .047, .013, .002) +
      .26 * ring(t, 114, .034) + .15 * ring(t - .018, 223, .021)),
  };
  for (const floor of ['marble', 'granite', 'carpet', 'mat', 'sill']) {
    sound[floor] = () => [0, 1, 2, 3].map(v => footstep(floor, v));
  }
  return sound;
}

// First wall returns, then a diffuse, progressively darker tail. Independent
// reflection times in the two channels keep short sounds from feeling mono.
function room(ctx, bus, output, kind) {
  const small = kind === 'cab', garage = kind === 'garage';
  const decay = small ? .19 : garage ? 1.91 : .69;
  const ir = ctx.createBuffer(2, Math.round(ctx.sampleRate * decay), ctx.sampleRate);
  const noise = white(small ? 86235 : garage ? 59457 : 273);
  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch);
    let low = 0;
    const returns = small ? [3.2, 5.5, 7.8, 11, 15] :
      garage ? [12, 19, 33, 48, 72, 99, 132, 181] : [8, 13, 18, 24, 37];
    returns.forEach((ms, i) => {
      data[Math.round((ms + noise() * .87) * ctx.sampleRate / 1000)] =
        (i % 2 ? -.54 : .54) / (1 + i*(garage ? .48 : 1));
    });
    for (let i = Math.round(ctx.sampleRate * decay * (garage ? .029 : .055)); i < data.length; i++) {
      const t = i / data.length;
      low += (.46 - .38 * t) * (noise() - low);
      data[i] += low * Math.exp(-t * 7) * 18 / Math.sqrt(data.length);
    }
  }
  const reverb = ctx.createConvolver(), send = ctx.createGain();
  reverb.normalize = false;
  reverb.buffer = ir;
  send.gain.value = 0;
  bus.connect(send).connect(reverb).connect(output);
  return send.gain;
}

function voice(ctx, output, buffer, start, loop, level = 0, rate = 1, pan = 0, offset = 0) {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = loop;
  source.playbackRate.value = rate;
  const gain = ctx.createGain();
  gain.gain.value = level;
  const panner = ctx.createStereoPanner();
  panner.pan.value = pan;
  source.connect(gain).connect(panner).connect(output);
  source.start(start, offset % buffer.duration);
  return { level: gain.gain, rate: source.playbackRate, pan: panner.pan };
}

function floorSurface(x, z, ground, floor) {
  if (Math.abs(x) < D.carW / 2 && z < D.front + .013) return 'carpet';
  if (Math.abs(x) < D.doorW / 2 && z < D.landingZ + .018) return 'sill';
  if (floor < 0) return 'concrete';
  if (ground < .5) return 'marble';
  if (z > NIGHT.matEnd - NIGHT.matLength && z < NIGHT.matEnd) {
    const [left, right] = matBounds(z);
    if (x > left && x < right) return 'mat';
  }
  return 'granite';
}

export class Soundscape {
  constructor() {
    this.muted = false;
    this.paused = true;
    this.prev = null;
    this.targets = new WeakMap();
    this.shots = [];
    this.dryUntil = 0;
    this.phoneUntil = 0;
    this.keyPosition = null;
    this.stepIndex = 0;
    this.stride = .26;
    this.still = 0;
    this.bank = {};
    this.pending = jobs(synthesis(), ['hall','lamps','marble','key','knock','fan','carpet']);
    this.extra = jobs(landingSources());
    // Warm in small slices of a spare frame. This needs neither an
    // AudioContext nor permission for autoplay on the title screen.
    const enqueue = () => {
      if (globalThis.requestIdleCallback) requestIdleCallback(warm, {timeout:96});
      else setTimeout(() => warm({timeRemaining:()=>3}), 32);
    };
    const warm = deadline => {
      const queue = this.pending.size ? this.pending : this.extra;
      if (!queue.size) return;
      const budget = Math.max(.25, Math.min(3, deadline.timeRemaining() - 1.5));
      this._buffer(queue.keys().next().value, performance.now() + budget);
      if (this.pending.size || this.extra.size) enqueue();
    };
    if (globalThis.document && globalThis.AudioBuffer) enqueue();
  }

  // A gesture or direct jump can arrive in the middle of preparation.
  // Finish that source on demand, keeping replay independent of extras.
  _buffer(name, until) {
    if (this.bank[name]) return this.bank[name];
    const queue = this.pending.has(name) ? this.pending : this.extra;
    const job = queue.get(name);
    do {
      const result = job.next();
      if (result.done) {
        queue.delete(name);
        return this.bank[name] = result.value;
      }
    } while (until === undefined || performance.now() < until);
  }

  // Start from a user gesture. An OfflineAudioContext can be passed for tests.
  start(context) {
    if (!this.ctx) {
      const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Audio && !context) return;
      const ctx = this.ctx = context || new Audio();
      const master = this.master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      const fx = this.fx = ctx.createGain();
      fx.connect(master);
      const returns = this.returns = ctx.createGain();
      returns.connect(master);
      this.cabin = room(ctx, fx, returns, 'cab');
      this.lobby = room(ctx, fx, returns, 'hall');
      // The air and the street pick up a little of the same stereo
      // reflection as a footfall. Keep the bulk of their level dry.
      const ambient = this.ambient = ctx.createGain(), spill = ctx.createGain();
      ambient.gain.value = .87;
      spill.gain.value = .15;
      ambient.connect(master);
      ambient.connect(spill).connect(fx);
      const outside = this.outside = ctx.createBiquadFilter();
      outside.type = 'lowpass';
      outside.Q.value = -.9;
      outside.connect(ambient);
      // Record the wiring now. Start each oscillator or noise loop when
      // it first comes into earshot, so a cold 10F start only needs air
      // and lights. The street motors do no audio work while waiting.
      const loop = (name, bus, offset = 0) => ({ name, bus, offset });
      this.layers = {
        hall: loop('hall', ambient), duct: loop('hall', ambient, 2.07),
        lamps: loop('lamps', ambient), fan: loop('fan', ambient),
        drive: loop('drive', fx),
        cable: loop('cable', fx), rollers: loop('rollers', fx),
        road: loop('road', outside), wash: loop('road', outside, 2.71)
      };
      // Independent gears, loads and throttle rates avoid a chorus of
      // identical tones from vehicles travelling in the same lane.
      const variation = white(73810);
      this.motors = traffic(0).map((v, i) => ({
        ...loop(v.scooter ? 'scooter' : 'car', outside, i * .827),
        pitch: .91 + .18 * ((i * .618 + .347) % 1),
        power: 1 + .13 * variation(), rpm: .73 + .54 * variation(), phase: Math.PI * variation()
      }));
    }
    if (this.ctx.state === 'suspended' && !this.ctx.startRendering) this.ctx.resume().catch(() => {});
  }

  _set(param, value, smoothing = .036) {
    if (!param) return;
    const old = this.targets.get(param);
    // Even after a very slow close, always finish on true silence.
    if (old === value || (value !== 0 && old !== undefined && Math.abs(old - value) < .0001)) return;
    param.setTargetAtTime(value, this.now, smoothing);
    this.targets.set(param, value);
  }

  mute(flag, clock) {
    this.muted = !!flag;
    if (!this.ctx) return;
    this.now = clock ?? this.ctx.currentTime;
    this._set(this.master.gain, this.muted || this.paused ? 0 : 1, .009);
    if (this.muted) this._quiet();
  }

  // Switching scenes, scrubbing or resuming immediately after mute must
  // not carry the previous room's chime or engine through the master fade.
  _quiet() {
    for (const shot of this.shots) {
      if (shot.end > this.now) shot.level.setTargetAtTime(0, this.now, .005);
    }
    this.shots.length = 0;
    this.phoneUntil = 0;
    this.keyPosition = null;
    if (this.prev) {
      // Cutting the excitation leaves an audible tail in each convolver.
      // Suppress old reflections while retaining a smooth dry transition.
      this._set(this.returns.gain, 0, .005);
      this.dryUntil = this.now + .22;
      for (const v of Object.values(this.layers)) this._set(v.level, 0, .012);
      for (const v of this.motors) this._set(v.level, 0, .012);
      if (this.partition) this._set(this.partition.level, 0, .012);
      if (this.garage) this._set(this.garage.gate, 0, .012);
      this.prev = null;
    }
  }

  // The two car keyboards share the same actions. Explore can supply the
  // actual location of the key that was hit before the next update.
  contact({ x, z }) {
    this.keyPosition = { x, z };
  }

  _layer(layer, level, rate = 1, pan = 0) {
    if (!layer.level) {
      if (level < .0001) return;
      const { name, bus, offset } = layer;
      Object.assign(layer, voice(this.ctx, bus, this._buffer(name), this.now, true, 0, rate, pan, offset));
    }
    this._set(layer.level, level);
    this._set(layer.rate, rate);
    this._set(layer.pan, pan);
  }

  _play(buffer, level, rate = 1, pan = 0, bus = this.fx, follow) {
    if (level <= .001) return;
    const v = voice(this.ctx, bus, buffer, this.now, false, level, rate, pan);
    this.shots = this.shots.filter(s => s.end > this.now);
    this.shots.push({ level: v.level, pan: v.pan, end: this.now + buffer.duration / rate, follow });
  }

  _step(x, z, ground, floor, pace, side, index) {
    const surface = floorSurface(x, z, ground, floor);
    const contact = surface === 'carpet' ? .51 : surface === 'mat' ? .75 : 1;
    const gain = (.05 + .068 * Math.min(2, pace)) * contact * (.97 + .075 * Math.cos(index * 2.35));
    const speed = 1 + side * .24 + .055 * Math.sin(1.9 * index);
    this._play(this._buffer(surface)[index % 4], gain, speed, side);
  }

  // All off-camera equipment sits behind the glass to the left. Allocate
  // this path only when a door actually opens on one of those floors.
  _landing(floor, open, x, z, at, t) {
    const ctx = this.ctx, profile = landings[floor];
    const below = floor < 0, wet = below ? open : 0;
    if (wet && !this.garage) {
      const gate = ctx.createGain();
      gate.gain.value = 0;
      gate.connect(this.returns);
      this.garage = {send:room(ctx, this.fx, gate, 'garage'), gate:gate.gain};
    }
    if (this.garage) {
      this._set(this.garage.send, .87*wet, .064);
      this._set(this.garage.gate, wet, .08);
    }
    if (!this.partition) {
      if (!open) return;
      const filter = ctx.createBiquadFilter(), level = ctx.createGain();
      filter.type = 'lowpass';
      filter.Q.value = -2;
      level.gain.value = 0;
      filter.connect(level).connect(this.fx);
      this.partition = {filter,level:level.gain};
    }
    const {filter,level} = this.partition;
    const dx = D.officeX - .56, dz = D.officeDoorZ;
    const distance = Math.hypot(x-dx,z-dz);
    this._set(level, open*(.29 + .81/(1 + .14*distance)), .08);
    if (!open) return;
    this._set(filter.frequency, (below ? 785 : 2140)/(1 + .079*distance), .13);
    const name = below ? 'exhaust' : 'rack';
    const was = this.layers[below ? 'rack' : 'exhaust'];
    if (was) this._set(was.level,0);
    const air = this.layers[name] ??= voice(ctx,filter,this._buffer(name),this.now,true);
    const drift = .013*tone(.087,t) + .009*tone(.203,t);
    this._layer(air, profile.level*(1 + drift*4), profile.speed + drift*.31, at*.183);
    // Independent periods and a moving offset within each period keep
    // occasional mechanisms from sounding like a timer or a stereo loop.
    const last = this.prev;
    if (!profile.event || !last || last.floor !== floor || last.open < .2 || open < .2) return;
    const cycle = Math.floor(t/profile.spacing);
    const phase = .44 + .313*Math.sin(floor*7.429 + 27.401*cycle);
    const onset = (cycle + phase)*profile.spacing;
    if (last.t < onset && t >= onset) {
      const gain = below ? .040 : profile.event==='relay' ? .053 : .042;
      const rate = floor === 6 ? .69 : .835 + .273*phase;
      this._play(this._buffer(profile.event),gain,rate,at*.66,filter,'office');
    }
  }

  // Stay Late: a low, slowly beating room tone under everything, and the odd
  // sound with nobody to make it. Called straight after update().
  haunt(night, cues = []) {
    if (!this.ctx) return;
    const silent = !night || this.paused || this.muted, l = this.layers;
    // When the power goes, the fan and the tubes go with it.
    this.hush = night && { fan: night.power ** 1.5, lamps: 1 - .92 * night.dark };
    if (!night && !l.dread) return;
    if (!silent) l.dread ??= { name: 'dread', bus: this.ambient, offset: 0 };
    if (l.dread) this._layer(l.dread, silent ? 0 : .04 + .3 * night.dread ** 1.3, silent ? 1 : .8 + .2 * night.dread);
    if (silent) return;
    for (const { name, level, side } of cues) {
      if (name === 'step') {
        const i = this.lateStep = ((this.lateStep ?? 0) + 1) % 4;
        this._play(this._buffer('marble')[i], .16 * level, .74, side);
      } else if (name === 'phone') this._play(this._buffer('phone'), .11 * level, .93, side);
      else if (name === 'relay') this._play(this._buffer('knock'), .15 * level, .72, side);
    }
  }

  update({ t, x, y, z, yaw = 0, lift, mode = 'explore', paused = false }, clock) {
    if (!this.ctx) return;
    this.now = clock ?? this.ctx.currentTime;
    this.paused = paused;
    this._set(this.master.gain, this.muted || paused ? 0 : 1, .012);
    if (paused || this.muted) {
      this._quiet();
      return;
    }
    if (this.prev && (mode !== this.prev.mode || t < this.prev.t || t - this.prev.t > .32)) this._quiet();
    if (this.dryUntil && this.now >= this.dryUntil) {
      this._set(this.returns.gain, 1, .095);
      this.dryUntil = 0;
    }

    const angle = yaw * Math.PI / 180;
    const rightX = Math.cos(angle), rightZ = -Math.sin(angle);
    const pan = (sx, sz) => {
      const dx = sx - x, dz = sz - z;
      return .9 * (dx * rightX + dz * rightZ) / Math.hypot(.6, dx, dz);
    };
    const h = y - D.eye, ground = fade(2.7, .67, Math.abs(h));
    const { glass, entry, gap } = NIGHT;
    const lobby = fade(glass + .16, glass - .18, z);
    const glazing = lobby * fade(glass - 3.4, glass - .34, z) *
      fade(gap / 2 - .09, gap / 2 + .73, Math.abs(x - entry));
    const outside = fade(glass - 2.9, glass + .95, z) * (1 - .88 * glazing);
    const dz = z - D.carDoorZ;
    const cabin = fade(.3, -.36, dz) * fade(D.carW / 2 + .13, D.carW / 2, Math.abs(x));
    const doorPan = pan(0, D.carDoorZ);
    // Vertical distance through the shaft muffles the car. Conversely a
    // listener in the car hears the lobby through the actual leaf opening.
    // Mix toward the centre of the gap when the straight ray hits a jamb.
    const near = 1 / (1 + .38 * Math.hypot(x, dz, 2.4 * (h - lift.y))) * fade(17, 3, Math.abs(h - lift.y));
    const audible = cabin + (1 - cabin) * near;
    const opening = Math.sqrt(lift.door);
    const doorWidth = Math.min(D.doorW / 2, D.travel * lift.door);
    function visible(sx, sz) {
      if (!cabin) return 1;
      const ray = x + (sx - x) * clamp(-dz / (sz - z));
      return fade(-.204, .082, doorWidth - Math.abs(ray));
    }
    const streetView = visible(entry, glass);
    const throughDoor = (p, view = streetView) => p +
      (doorPan * (.28 + .72 * opening) - p) * cabin * (1 - .46 * opening * view);
    const seal = cabin * (1 - .83 * opening * (.68 + .32 * streetView));
    const street = ground * (1 - .947 * seal) * (.41 + .59 * outside);
    function streetPath(sx, sz) {
      let side = pan(sx, sz), shade = 0;
      if (lobby) {
        const ray = x + (sx - x) * clamp((glass - z) / (sz - z)) - entry;
        shade = lobby * fade(-.11, .38, Math.abs(ray) - gap / 2);
        const edge = entry + Math.max(-gap * .46, Math.min(gap * .46, ray));
        side += (pan(edge, glass) - side) * .58 * shade;
      }
      return { side: throughDoor(side), power: 1 - .37 * shade };
    }
    // A small speaker on the far side of the arcade. Nearby buildings
    // spread this high, distant tone wider than the direct traffic.
    function signal() {
      const d = Math.hypot(-15 - x, NIGHT.kerb - z);
      const path = streetPath(-15, NIGHT.kerb);
      return { level: .644 * street * path.power / (8 + d),
        side: path.side * (.61 + .18 * fade(16, 4, d)) };
    }
    const speed = Math.abs(lift.velocity) / timing.maxSpeed;
    const wheel = Math.abs(lift.doorSpeed) * 1.45;
    const l = this.layers;
    const floor = nearestFloor(h);
    const behindDoor = fade(.086, -.012, dz)*fade(.81, .75, Math.abs(x));
    const office = landings[floor] ? visible(D.officeX - .56, D.officeDoorZ) : 0;
    const open = landings[floor] ? 1 - behindDoor*(1 - .76*opening*(.78 + .22*office)) : 0;
    const garage = floor < 0 ? open : 0;
    const officePan = throughDoor(pan(D.officeX - .56, D.officeDoorZ), office);
    this._landing(floor, open, x, z, officePan, t);
    // The bell and acknowledgement can outlast a head turn. Hold these
    // sources fixed in the room while the listener moves under them.
    for (const shot of this.shots) {
      const follow = shot.follow;
      if (!follow || shot.end <= this.now) continue;
      if (follow === 'bell') {
        this._set(shot.pan, doorPan * .7);
        this._set(shot.level, .29 * audible);
      } else if (follow === 'signal') {
        const cue = signal();
        this._set(shot.pan, cue.side);
        this._set(shot.level, cue.level);
      } else if (follow === 'office') {
        this._set(shot.pan, officePan * .66);
      } else this._set(shot.pan, pan(follow.x, follow.z));
    }
    this._set(this.cabin, cabin * .32);
    this._set(this.lobby, (1 - seal) * (.54 - .46 * outside) * (1 - .68*garage));
    this._set(this.outside.frequency, 310 + (1 - seal) * (1700 + outside * 7900) * (1 - .6 * glazing), .07);
    const room = .057 * (1 - .86 * seal) * (1 - .96 * outside) * (1 - .48 * ground) * (1 - .49*garage);
    const air = 1 + .015 * tone(.177, t) + .009 * tone(.063, t);
    this._layer(l.hall, room * (.56 + .03 * tone(.14, t)), air, -.25);
    this._layer(l.duct, room * (.56 + .03 * tone(.083, t)), .937 + .023 * tone(.21, t), .25);
    // The hum is strongest directly under the fixtures. Weight their
    // bearings together to avoid hard stereo changes between fixtures.
    let intensity = 0, bearing = 0;
    for (const [u,v] of D.troffers) {
      const strength = .64 / (.64 + (u - x) ** 2 + (v - z) ** 2);
      intensity += strength;
      bearing += pan(u, v) * strength;
    }
    this._layer(l.lamps, (this.hush?.lamps ?? 1) * room * .61 * (.72 + .35 * intensity), 1,
      throughDoor(.37 * bearing / (.4 + intensity)));
    this._layer(l.fan, (this.hush?.fan ?? 1) * .062 * audible * (cabin + (1 - cabin) * (.12 + .63 * lift.door)),
      1 + .006 * Math.sin(.81 * t));
    const strain = Math.sin(lift.y * .93) + .38 * Math.sin(lift.y * 2.27);
    this._layer(l.drive, .135 * audible * Math.sqrt(speed) * (1 + .05 * strain),
      .37 + .71 * speed + .003 * strain, doorPan * .24);
    this._layer(l.cable, .043 * audible * speed * (1 - .12 * strain),
      .53 + .65 * speed - .013 * strain, -.19 * rightX);
    this._layer(l.rollers, .156 * audible * Math.sqrt(wheel), .78 + .32 * wheel, doorPan * .77);
    // Two decorrelated directions for diffuse distant tyres. The stereo
    // field narrows when heard from the lift through the entrance.
    const centre = .62 * (1 - outside) * pan(entry, glass), wing = .18 + .46 * outside;
    this._layer(l.road, street * .071, 1 + .017 * Math.sin(.53 * t) + .009 * Math.sin(1.05 * t),
      throughDoor(centre - wing));
    this._layer(l.wash, street * .071, .94 + .013 * Math.sin(.42 * t) - .01 * Math.sin(1.18 * t),
      throughDoor(centre + wing));
    if (street > .0001) {
      traffic(t).forEach((v, i) => {
        const dx = v.x - x, d = Math.hypot(dx, v.z - z, 1);
        const motor = this.motors[i];
        const level = street * (v.scooter ? .241 : .35) * fade(37, 14, d) / (1 + (d / 9) ** 2);
        if (level < .0001) return this._set(motor.level, 0);
        const doppler = 343 / (343 + v.velocity * dx / d);
        const load = Math.sin(motor.phase + t * motor.rpm);
        const revs = (.77 + .028 * Math.abs(v.velocity)) * motor.pitch * (1 + .01 * load);
        const path = streetPath(v.x, v.z);
        this._layer(motor, level * path.power * motor.power * (1 + .07 * load), revs * doppler, path.side);
      });
    } else for (const motor of this.motors) this._set(motor.level, 0);

    const last = this.prev;
    const dt = last ? t - last.t : 0;
    if (last && dt === 0) return;
    this.prev = { t, x, z, angle, lift, floor, open, mode };
    const key = this.keyPosition;
    this.keyPosition = null;
    if (!last) {
      this.still = 0;
      this.stride = .26;
      this.stepIndex = 0;
      return;
    }

    const was = last.lift;
    const clip = name => this._buffer(name);
    if (lift.push !== was.push) {
      const hall = lift.button === 'up' || lift.button === 'down';
      const side = hall ? pan(D.callX, 0) : pan(key?.x ?? D.copX, key?.z ?? D.copZ);
      this._play(clip('key'), .194, hall ? .94 : 1.025, side);
      if (lift.button === 'phone' && this.now >= this.phoneUntil) {
        const phone = clip('phone');
        this._play(phone, .13, 1, side, this.fx, key ?? {x:D.copX,z:D.copZ});
        this.phoneUntil = this.now + phone.duration;
      }
    }
    if (lift.phase !== 'moving' && was.phase === 'moving') {
      this._play(clip('ding'), .29 * audible, lift.dir < 0 ? .98 : 1.03, doorPan * .7, this.fx, 'bell');
    }
    if (lift.phase === 'moving' && was.phase !== 'moving') this._play(clip('brake'), .103 * audible, .94, doorPan * .26);
    if (cabin && lift.display !== was.display && speed > .3) this._play(clip('knock'), .033 * cabin, .65);
    if (lift.door === 0 && was.door > 0) this._play(clip('knock'), .23 * audible, 1, doorPan * .65);
    if (lift.door === 1 && was.door < 1) this._play(clip('knock'), .14 * audible, 1.26, doorPan * .58);
    if (lift.phase === 'opening' && was.phase !== 'opening') this._play(clip('key'), .087 * audible, .49, doorPan);
    if (lift.phase === 'closing' && was.phase !== 'closing') this._play(clip('key'), .074 * audible, .56, doorPan);
    if (street && Math.floor(t / 1.31) !== Math.floor(last.t / 1.31) && t % 21 < 10) {
      const cue = signal();
      this._play(clip('signal'), cue.level, .99, cue.side, this.outside, 'signal');
    }

    // Replay has a planted shoe trajectory independent of the handheld
    // camera. Each source contains 35 ms of soft scuff before heel contact.
    if (mode === 'replay') {
      const walk = this.walk ??= gait();
      const pickup = .035, step = walk({ t: t + pickup, mode });
      if (step.speed > .1) {
        const i = Math.floor(2 * step.phase + 1e-8);
        const p = step.prints[i];
        if (p.time > last.t + pickup + 1e-9 && p.time <= t + pickup + 1e-9) {
          this._step(p.x, p.z, ground, floor, step.speed * 1.24, i % 2 ? -.12 : .12, i + Math.floor(.37 * p.time));
        }
      }
      return;
    }

    // A phone at arm's length traces a lateral arc during a planted turn.
    // Remove that arc only from slow motion, preserving a walking strafe.
    const dx = x - last.x, travelZ = z - last.z;
    const sideStep = dx * rightX + travelZ * rightZ;
    const forward = dx * rightZ - travelZ * rightX;
    const arc = .68 * Math.sin(angle - last.angle) * fade(.62, .34, Math.hypot(dx, travelZ) / dt);
    const planted = sideStep * arc < 0 ? Math.max(0, Math.abs(sideStep) - Math.abs(arc)) : sideStep;
    const step = Math.hypot(forward, planted), pace = step / dt;
    if (pace < .25 || pace > 4.5) {
      this.still += dt;
      if (this.still > .45) this.stride = .28;
    } else {
      this.still = 0;
      this.stride += step;
      if (this.stride >= .46 + Math.min(.27, pace * .102)) {
        this.stride = 0;
        const i = this.stepIndex++;
        const side = i % 2 === 0 ? -.12 : .12;
        this._step(x + side * rightX, z + side * rightZ, ground, floor, pace, side, i);
      }
    }
  }
}
