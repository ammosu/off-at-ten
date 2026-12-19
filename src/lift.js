// Metres and seconds. The stops and their names come from the same scale model
// as the shaft. Time is consumed at phase boundaries so a dropped frame cannot
// skip an interlock or leave the doors partway open.
import { floors, floorY, nearestFloor, pitch } from './dimensions.js';

export const timing = Object.freeze({
  unlock: .16, open: 2.20, dwell: 6, close: 2.37, lock: .23, seat: .155,
  maxSpeed: 4, ramp: 3.1, jerkTime: .5
});

// Optional reading of the asynchronous LED rows in the footage (8 → 3
// before pickup, then 2 inside). This slower drive has a low-speed winding
// for one and two stop trips. For 16.5 m, 16.5/1.91 + 4.66 = 13.30 s.
// For 6.6 m the lower cap gives 6.6/.96 + 1.34 + .96/a = 9.88 s.
// Each has 800 ms of levelling and unlock before starting the door stroke.
const localDrive = Object.freeze({
  maxSpeed: 1.91, ramp: 4.66, jerkTime: 1.34, shortSpeed: .96, unlock: .8
});
const EPS = 1e-10;
function smooth(u) {
  u = Math.max(0, Math.min(1, u));
  return u * u * (3 - 2 * u);
}

// A symmetric S-curve. With v = a * (r - edge), the two ramps together cover
// v * r metres. On short trips solve for r and omit the cruise altogether.
function route(from, to, drive) {
  const { maxSpeed, ramp, jerkTime: edge } = drive;
  const acc = maxSpeed / (ramp - edge);
  const distance = Math.abs(floorY(to) - floorY(from));
  const local = drive.shortSpeed && distance <= 2 * pitch;
  const limit = local ? edge + drive.shortSpeed / acc : ramp;
  const r = Math.min(limit, (edge + Math.sqrt(edge * edge + 4 * distance / acc)) / 2);
  const v = acc * (r - edge);
  const duration = distance / v + r;
  return { r, v, edge, acc, distance, duration, commit: r < ramp ? r - edge : duration - r };
}

// Integrate the jerk analytically, evaluating braking by time reversal.
function sample({ r, v, edge, acc, distance, duration }, elapsed) {
  const jerk = acc / edge;
  const braking = elapsed > duration / 2;
  const t = Math.min(elapsed, duration - elapsed);
  let a, speed, s;
  if (t < edge) {
    a = jerk * t;
    speed = a * t / 2;
    s = speed * t / 3;
  } else if (t < r - edge) {
    a = acc;
    speed = acc * (t - edge / 2);
    s = acc * (t * (t - edge) / 2 + edge * edge / 6);
  } else if (t < r) {
    const u = r - t;
    a = jerk * u;
    speed = v - a * u / 2;
    s = v * (r / 2 - u) + a * u * u / 6;
  } else {
    a = 0;
    speed = v;
    s = v * (t - r / 2);
  }
  return { distance: braking ? distance - s : s, speed, a: braking ? -a : a };
}

export class Lift {
  constructor(initialFloor = 1, drive = timing) {
    if (!floors.includes(initialFloor)) throw new RangeError('Invalid lift floor');
    this.drive = drive;
    this.floor = initialFloor;
    this.target = null;
    this.dir = 0;
    this.phase = 'idle';
    this.elapsed = 0;
    this.aperture = 0;
    this.seating = 0;
    this.lit = new Set();
    this.calls = [];
    this.push = 0;
    this.button = null;
    this.pressTime = 0;
  }

  // Start a walk or a photograph during a door stroke. The visible
  // fraction is a smoothstep of motor time, so invert that same curve
  // to avoid a jump when the simulation resumes.
  static parked(floor, gap=0, closing=false) {
    const car=new Lift(floor);
    if(!(gap>0))return car;
    car.aperture=.5-Math.sin(Math.asin(1-2*Math.min(1,gap))/3);
    car.phase=closing?'closing':gap>=1?'open':'opening';
    if(gap>=1)car.aperture=1;
    car.wait=timing.dwell;
    if(closing)car.seating=timing.seat;
    return car;
  }

  get y() {
    const start = floorY(this.floor);
    return this.phase === 'moving' ? start + this.dir * sample(this.trip, this.elapsed).distance : start;
  }

  get door() {
    return smooth(this.aperture);
  }

  // The thin steel safety edges compress together after the clear gap has
  // vanished (f_066–067). Keep any remaining extension when a closing
  // or freshly seated door reopens. At full travel the jamb hides it.
  get edge() {
    const stroke = smooth(this.door / .008);
    const exposed = stroke + (1 - stroke) * smooth(this.seating / timing.seat);
    return .019 * exposed * (1 - smooth((this.door - .8) / .2));
  }

  snapshot() {
    const flight = this.phase === 'moving' && sample(this.trip, this.elapsed);
    const y = floorY(this.floor) + (flight ? this.dir * flight.distance : 0);
    const rate = this.phase === 'opening' ? 1 / timing.open : this.phase === 'closing' ? -1 / timing.close : 0;
    return {
      phase: this.phase, floor: this.floor, target: this.target, dir: this.dir,
      y, display: nearestFloor(y),
      velocity: flight ? flight.speed * this.dir : 0,
      acceleration: flight ? flight.a * this.dir : 0,
      door: this.door, edge: this.edge, doorSpeed: rate * 6 * this.aperture * (1 - this.aperture),
      lit: [...this.lit], calls: this.calls.map(c => ({ ...c })),
      push: this.push, button: this.button, pressed: this.pressTime > 0 ? this.button : null,
      pressTime: this.pressTime
    };
  }

  _click(action) {
    this.push++;
    this.button = action;
    this.pressTime = .17;
  }

  call(floor, dir) {
    if (!floors.includes(floor) || ![1, -1].includes(dir) ||
        floor === (dir > 0 ? floors.at(-1) : floors[0])) return false;
    this._click(dir > 0 ? 'up' : 'down');
    if (!this.calls.some(c => c.floor === floor && c.dir === dir)) this.calls.push({ floor, dir });
    this._request(floor);
    return true;
  }

  press(action) {
    if (!floors.includes(action) && !['open', 'close', 'phone'].includes(action)) return false;
    this._click(action);
    if (typeof action === 'number') {
      this.lit.add(action);
      this._request(action);
      if (this.phase === 'open') this.wait = Math.max(1.2, this.wait);
    } else if (action === 'open' && !['moving', 'leveling'].includes(this.phase)) {
      this._open();
    } else if (action === 'close' && (this.phase === 'open' || this.phase === 'opening')) {
      // Never reverse opening leaves. If Close arrives early, shorten the
      // dwell after the door has reached its fully open limit switch.
      this.wait = Math.min(this.wait, this.phase === 'open' ? .09 : .7);
    }
    return true;
  }

  _request(floor) {
    if (this.phase === 'leveling') return;
    if (this.phase !== 'moving' && floor === this.floor) {
      this._open();
    } else if (this.phase === 'idle' || this.phase === 'locking') {
      this._dispatch();
    } else if (this.phase !== 'moving' && !this._ahead(this.dir).length) {
      this.dir = Math.sign(floor - this.floor);
    } else if (this.phase === 'moving' && (floor - this.floor) * this.dir > 0) {
      // A compatible pickup can shorten the run. When the old target
      // was just the end of a sweep (an opposite hall call), extend
      // the run instead of opening there twice.
      const order = (floor - this.target) * this.dir;
      const insert = order < 0 && this._matches(floor, this.dir);
      const extend = order > 0 && !this._matches(this.target, this.dir);
      if (insert || extend) {
        const next = route(this.floor, floor, this.drive);
        // BOTH trips must still share their acceleration history. A
        // short trip may begin tapering acceleration before cruise.
        if (this.elapsed <= Math.min(this.trip.commit, next.commit)) {
          this.trip = next;
          this.target = floor;
        }
      }
    }
  }

  _matches(f, d) {
    return this.lit.has(f) || this.calls.some(c => c.floor === f && c.dir === d);
  }

  _ahead(d) {
    return floors.filter(f => (f - this.floor) * d > 0 &&
      (this.lit.has(f) || this.calls.some(c => c.floor === f)));
  }

  _dispatch() {
    // Collective control. Pick up in the current direction first. Go as far
    // as the last opposite-direction hall request before reversing.
    const first = this.lit.values().next().value ?? this.calls[0]?.floor;
    if (first === undefined) {
      this.phase = 'idle';
      this.dir = 0;
      this.target = null;
      return;
    }
    let d = this.dir || Math.sign(first - this.floor);
    if (!this._ahead(d).length) d *= -1;
    const ahead = this._ahead(d);
    if (d < 0) ahead.reverse();
    this.dir = d;
    this.target = ahead.find(f => this._matches(f, d)) ?? ahead.at(-1);
    if (this.phase !== 'locking') this.wait = timing.lock;
    this.phase = 'locking';
  }

  _open() {
    const here = this.floor;
    this.lit.delete(here);
    const requested = this.calls.find(c => c.floor === here);
    // Passing through on an up run must not extinguish a down call merely
    // because someone got out here. At a turn the waiting rider sets direction.
    const onward = this._ahead(this.dir).length > 0;
    if (!onward) {
      if (requested) this.dir = requested.dir;
      else if (this._ahead(-this.dir).length) this.dir *= -1;
    }
    this.calls = this.calls.filter(c => c.floor !== here || (onward && c.dir !== this.dir));
    this.phase = this.aperture === 1 ? 'open' : 'opening';
    this.wait = timing.dwell;
    this.target = null;
  }

  step(dt, obstructed = false) {
    if (!(dt >= 0 && Number.isFinite(dt))) throw new RangeError('Invalid lift time step');
    this.pressTime = Math.max(0, this.pressTime - dt);
    if (obstructed && this.phase === 'closing') this._open();
    while (dt > EPS) {
      // Even with no calls left, the last 19 mm of travel take time.
      // Start seating only once the tips meet. It finishes before the
      // lock permits travel and does not extend dispatch time.
      if (this.phase === 'idle' || this.phase === 'locking') {
        this.seating = Math.max(0, this.seating - dt);
        if (this.phase === 'idle') break;
      }
      if (this.phase === 'open' && obstructed) {
        this.wait = Math.max(2, this.wait - dt);
        break;
      }
      if (this.phase === 'moving') {
        const left = this.trip.duration - this.elapsed;
        if (dt < left - EPS) {
          this.elapsed += dt;
          break;
        }
        dt -= left;
        this.floor = this.target;
        this.phase = 'leveling';
        this.wait = this.drive.unlock;
      } else if (this.phase === 'opening' || this.phase === 'closing') {
        const opening = this.phase === 'opening';
        const rate = opening ? 1 / timing.open : -1 / timing.close;
        const end = opening ? 1 : 0;
        const left = (end - this.aperture) / rate;
        if (dt < left - EPS) {
          this.aperture += dt * rate;
          break;
        }
        dt -= left;
        this.aperture = end;
        if (opening) {
          this.phase = 'open';
          if (obstructed) this.wait = timing.dwell;
        } else this._dispatch();
      } else if (dt < this.wait - EPS) {
        this.wait -= dt;
        break;
      } else {
        dt -= this.wait;
        if (this.phase === 'locking') {
          this.phase = 'moving';
          this.elapsed = 0;
          this.trip = route(this.floor, this.target, this.drive);
        } else if (this.phase === 'leveling') this._open();
        else if (this.phase === 'open') {
          this.phase = 'closing';
          this.seating = timing.seat;
        }
      }
    }
  }
}

export const replayPresses = Object.freeze({ down: 7.95, one: 28.36, close: 30 });

// Start partway through a previous stop at B2. The lift is finishing its door
// cycle when called. Only inputs are timed, never door positions or indicators.
export function replayLift(t, origin = 10) {
  if (origin !== 3 && origin !== 10) throw new RangeError('Invalid replay departure');
  const car = origin === 3 ? new Lift(8, localDrive) : new Lift(-2);
  if (origin === 10) {
    car.press('open');
    car.step(.855);
  }
  let cursor = 0;
  const at = (time, act) => {
    if (t >= time) {
      car.step(time - cursor);
      act();
      cursor = time;
    }
  };
  at(replayPresses.down, () => car.call(origin, -1));
  at(replayPresses.one, () => car.press(1));
  at(replayPresses.close, () => car.press('close'));
  car.step(Math.max(0, t - cursor));
  const state = car.snapshot();
  state.origin = origin;
  return state;
}
