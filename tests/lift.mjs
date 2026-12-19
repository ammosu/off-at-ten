import assert from 'node:assert/strict';
import { Lift, replayLift, replayPresses, timing } from '../src/lift.js';
import { floorY, floors, nearestFloor } from '../src/dimensions.js';

const close = (a, b, tolerance = 1e-9) => assert.ok(Math.abs(a - b) <= tolerance, a + ' vs ' + b);

function safe(s) {
  assert.ok(s.door >= 0 && s.door <= 1);
  assert.ok(s.edge >= 0 && s.edge <= .019);
  assert.ok(s.y >= floorY(floors[0]) && s.y <= floorY(floors.at(-1)));
  assert.equal(s.display, nearestFloor(s.y));
  assert.ok(floors.includes(s.floor) && floors.includes(s.display));
  assert.ok([-1, 0, 1].includes(s.dir));
  if (s.door !== 0 || s.doorSpeed !== 0) {
    assert.equal(s.y, floorY(s.display));
    assert.equal(s.velocity, 0);
    assert.equal(s.acceleration, 0);
    assert.equal(s.target, null);
  }
  if (s.phase === 'moving') {
    assert.equal(s.door, 0);
    assert.equal(s.edge, 0);
    assert.equal(s.dir, Math.sign(s.target - s.floor));
    assert.ok(s.dir * s.velocity >= 0);
  }
  assert.ok(Math.abs(s.velocity) <= timing.maxSpeed + 1e-9);
  assert.ok(Math.abs(s.acceleration) <= 1.55);
}

// All 196 pairs, including same-floor button presses and the B1–1 transition.
let journeys = 0;
for (const from of floors) {
  for (const to of floors) {
    const car = new Lift(from);
    assert.ok(car.press(to));
    assert.ok(car.press(to));
    let previous = car.snapshot();
    assert.deepEqual(previous.lit, from === to ? [] : [to]);
    const dt = 1 / 60;
    let t = 0;
    while (t < 20 && car.phase !== 'open') {
      car.step(dt);
      t += dt;
      const s = car.snapshot();
      safe(s);
      close(car.y, s.y);
      close(car.door, s.door);
      // Bound changes across every jerk, cruise and leveling boundary.
      close(s.acceleration, previous.acceleration, 3.08 * dt);
      close(s.velocity, previous.velocity + dt * previous.acceleration, 1.55 * dt ** 2);
      close(s.y, previous.y + dt * previous.velocity, .78 * dt ** 2);
      previous = s;
    }
    assert.equal(previous.phase, 'open');
    assert.equal(previous.floor, to);
    assert.equal(previous.y, floorY(to));
    assert.deepEqual(previous.lit, []);
    if (from !== to) assert.ok(t > 5.9 && t < 16.5);
    else close(t, 2.2, dt);
    car.step(5.95);
    assert.equal(car.door, 1);
    car.step(2.5);
    assert.equal(car.phase, 'idle');
    assert.equal(car.dir, 0);
    journeys++;
  }
}

function stops(car, dt = 1 / 30) {
  const result = [];
  for (let t = 0; car.phase !== 'idle' && t < 400; t += dt) {
    const was = car.phase;
    car.step(dt);
    if (car.phase === 'opening' && was !== 'opening') result.push(car.floor);
  }
  assert.equal(car.phase, 'idle');
  assert.deepEqual(car.snapshot().lit, []);
  assert.deepEqual(car.snapshot().calls, []);
  return result;
}

// Collective service in both directions, duplicate buttons and a stop added
// during the run. A call too late for braking must survive until the return.
{
  const car = new Lift(2);
  car.press(10);
  car.press(6);
  car.call(8, -1);
  car.call(8, -1);
  car.call(3, 1);
  car.call(-1, 1);
  assert.equal(car.snapshot().calls.length, 3);
  assert.deepEqual(stops(car), [3, 6, 10, 8, -1]);
  car.press(11);
  car.step(4);
  const y = car.y;
  car.press(7);
  assert.equal(car.target, 7);
  close(car.y, y);
  car.press(3);
  assert.equal(car.target, 7);
  assert.deepEqual(stops(car), [7, 11, 3]);
  car.call(3, -1);
  assert.equal(car.phase, 'opening');
  assert.deepEqual(car.snapshot().calls, []);
}

// Do not make an empty stop at an opposite hall call if an onward
// request arrives before the drive commits. Preserve the whole trajectory
// for late calls, with no step in position, velocity or acceleration.
for (const [from, turn, beyond, dir] of [[1,7,11,1], [12,7,3,-1], [-2,-1,7,1], [2,1,-2,-1]]) {
  for (const kind of ['car','hall','both','late']) {
    const car = new Lift(from);
    car.call(turn,-dir);
    car.step(timing.lock+.08);
    if (kind==='both') car.press(turn);
    if (kind==='late') car.step(car.trip.commit-car.elapsed+.01);
    const before = car.snapshot();
    if (kind==='hall') car.call(beyond,-dir);
    else car.press(beyond);
    const after = car.snapshot();
    for (const key of ['y','velocity','acceleration']) close(before[key],after[key]);
    const keep = kind==='late'||kind==='both';
    assert.equal(car.target,keep?turn:beyond);
    assert.deepEqual(stops(car), keep?[turn,beyond,turn]:[beyond,turn]);
  }
}

// A descending hall call stays latched during an ascending service stop.
{
  const car = new Lift(1);
  car.press(5);
  car.press(7);
  car.call(5, 1);
  car.call(5, -1);
  car.step(8);
  assert.equal(car.floor, 5);
  assert.equal(car.dir, 1);
  assert.deepEqual(car.snapshot().calls, [{ floor: 5, dir: -1 }]);
  assert.deepEqual(car.snapshot().lit, [7]);
  assert.deepEqual(stops(car), [7, 5]);
}

// At the end of a sweep the indicator points towards the next
// passenger's destination as the doors part.
for (const [from,top,last,dir] of [[5,12,2,-1],[9,-2,12,1]]) {
  const car = new Lift(from);
  car.press(top);
  car.press(last);
  while(car.phase !== 'opening') car.step(.02);
  assert.equal(car.floor,top);
  assert.equal(car.dir,dir);
  assert.deepEqual(stops(car),[last]);
}

// Door beam, door controls, same-floor hall reopen and interlocks.
for (const how of ['beam', 'open', 'hall']) {
  const car = new Lift(10);
  car.press('open');
  car.step(2.5);
  car.press(1);
  car.press('close');
  car.step(1.4);
  const gap = car.door;
  assert.ok(gap > 0 && gap < 1);
  if (how === 'open') car.press('open');
  if (how === 'hall') car.call(10, -1);
  car.step(.2, how === 'beam');
  assert.ok(car.door > gap);
  car.step(20, true);
  assert.equal(car.door, 1);
  car.press('close');
  car.step(5, true);
  assert.equal(car.door, 1);
  car.step(5);
  assert.equal(car.phase, 'moving');
  car.press('open');
  car.step(.1, true);
  assert.equal(car.phase, 'moving');
  assert.equal(car.door, 0);
  assert.deepEqual(stops(car), [1]);
}

// A request to close during opening still allows a full opening. Interrupt
// from the first frame of closure right up to the last millisecond.
for (const intoClose of [0, .01, .3, 1, 2.369]) {
  const car = new Lift(4);
  car.press('open');
  car.step(1.25);
  car.press('close');
  car.step(1);
  assert.equal(car.door, 1);
  car.step(.65 + intoClose);
  assert.equal(car.phase, 'closing');
  const gap = car.door;
  car.step(0, true);
  assert.ok(car.phase === 'open' || car.phase === 'opening');
  assert.equal(car.door, gap);
  car.step(2.3, true);
  assert.equal(car.door, 1);
}

// Seat the safety edges even at a final stop with no dispatch pending.
// A reversal or a new call must start from the current extension.
{
  const contact = timing.open + timing.dwell + timing.close;
  const untilContact = (queued, delay) => {
    const car = new Lift(10);
    car.press('open');
    if (queued) car.press(1);
    car.step(contact + delay);
    return car;
  };
  for (const queued of [false, true]) {
    const car = untilContact(queued, 0);
    assert.equal(car.phase, queued ? 'locking' : 'idle');
    close(car.edge, .019);
    car.step(timing.seat / 2);
    close(car.edge, .0095);
    car.step(timing.seat / 2);
    close(car.edge, 0);
    for (const delay of [-.11, -.008, -.0001, 0, .004, .07, .15, .157]) {
      const lift = untilContact(queued, delay);
      const before = lift.edge;
      lift.press('open');
      close(lift.edge, before);
      for (let i = 0; i < 160; i++) {
        const previous = lift.edge;
        lift.step(.001);
        // The steel lip never steps backward or jumps ahead by more
        // than half a millimetre in a single millisecond.
        assert.ok(lift.edge >= previous - 1e-10 && lift.edge - previous < .0005);
      }
      close(lift.edge, .019);
    }
  }
  const latest = untilContact(false, .056);
  const before = latest.edge;
  latest.press(3);
  assert.equal(latest.phase, 'locking');
  close(latest.edge, before);
  latest.step(.1);
  close(latest.edge, 0);
  assert.equal(latest.phase, 'locking');
  latest.step(.14);
  assert.equal(latest.phase, 'moving');
}

// Long frames cross state boundaries without changing trip duration.
{
  const car = new Lift(10);
  car.press(1);
  car.step(10.914);
  assert.equal(car.phase, 'leveling');
  assert.equal(car.door, 0);
  car.step(.002);
  assert.equal(car.phase, 'opening');
  assert.ok(car.door > 0);
  car.step(300);
  assert.equal(car.phase, 'idle');
  assert.equal(car.floor, 1);
  assert.throws(() => new Lift(0), RangeError);
  assert.throws(() => car.step(-1), RangeError);
  assert.throws(() => car.step(Infinity), RangeError);
  const idle = car.snapshot();
  for (const f of [-3, 0, 13, '1', null, NaN]) {
    assert.equal(car.call(f, 1), false);
    assert.equal(car.press(f), false);
  }
  assert.equal(car.call(1, 0), false);
  assert.equal(car.call(12, 1), false);
  assert.equal(car.call(-2, -1), false);
  assert.deepEqual(car.snapshot(), idle);
}

// Seeded mixed traffic. A lamp can go dark only when its landing is served.
{
  let seed = 14210;
  const random = n => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return Math.floor(seed / 4294967296 * n);
  };
  for (let j = 0; j < 36; j++) {
    const car = new Lift(floors[random(floors.length)]);
    for (let i = 0; i < 480; i++) {
      const before = car.snapshot();
      const f = floors[random(floors.length)];
      switch (random(80)) {
        case 0: car.press('open'); break;
        case 1: car.press('close'); break;
        case 2: case 3: car.press(f); break;
        case 4: case 5: car.call(f, random(2) ? -1 : 1); break;
      }
      car.step(.01 + random(170) / 1000, random(100) < 3);
      const s = car.snapshot();
      safe(s);
      for (const floor of before.lit) if (!s.lit.includes(floor)) assert.equal(s.floor, floor);
      for (const c of before.calls) {
        if (!s.calls.some(d => c.dir === d.dir && c.floor === d.floor)) {
          assert.equal(s.floor, c.floor);
          assert.ok(s.phase === 'open' || s.phase === 'opening');
        }
      }
    }
    stops(car, .18);
  }
}

// Compare arbitrary seeks against a fixed-step run, including deliberate
// scrubbing backwards through both thresholds.
{
  const car = new Lift(-2);
  car.press('open');
  car.step(.855);
  const fps = 100;
  for (let i = 0; i <= fps * 50; i++) {
    const t = i / fps;
    if (t === replayPresses.down) car.call(10, -1);
    if (t === replayPresses.one) car.press(1);
    if (t === replayPresses.close) car.press('close');
    const s = replayLift(t);
    safe(s);
    close(s.door, car.door);
    close(s.edge, car.edge);
    close(s.y, car.y);
    assert.equal(s.phase, car.phase);
    assert.deepEqual(s.lit, car.snapshot().lit);
    assert.deepEqual(s.calls, car.snapshot().calls);
    car.step(1 / fps);
  }
  for (const t of [44.5, 45, 32, 43.5, 15, 8, 28.5, 0, 23.5]) {
    assert.deepEqual(replayLift(t), replayLift(t));
  }
  assert.deepEqual(replayLift(8.5).calls, [{ floor: 10, dir: -1 }]);
  assert.deepEqual(replayLift(22.5).calls, []);
  assert.equal(replayLift(22).door, 0);
  close(replayLift(23).door, .25, .015);
  close(replayLift(23.5).door, .58, .015);
  assert.equal(replayLift(24.5).door, 1);
  assert.deepEqual(replayLift(28.5).lit, [1]);
  assert.equal(replayLift(30).pressed, 'close');
  close(replayLift(32).door, .1, .015);
  assert.equal(replayLift(32.5).door, 0);
  assert.ok(replayLift(32.5).edge > .012);
  assert.equal(replayLift(33).edge, 0);
  assert.equal(replayLift(43.5).edge, .019);
  assert.deepEqual(replayLift(43).lit, [1]);
  assert.equal(replayLift(43).door, 0);
  assert.deepEqual(replayLift(43.5).lit, []);
  assert.equal(replayLift(43.5).floor, 1);
  close(replayLift(44).door, .2, .015);
  close(replayLift(44.5).door, .52, .015);
  assert.equal(replayLift(46).door, 1);
}

// Independent reading of the hall and car diodes. Both drives must
// reach the same open door and land within a fraction of a video frame.
{
  const marks=[[2.5,8],[3,8],[12,7],[12.5,7],[13,7],[13.5,6],[14,6],[14.5,6],
    [15,5],[15.5,5],[16,5],[16.5,5],[17,4],[18.5,3],[19,3],[19.5,3],[20,3],
    [36.5,2],[37,2],[37.5,2],[38,2],[38.5,2]];
  for(const [t,floor] of marks){
    const s=replayLift(t,3);
    assert.equal(s.display,floor);
    if(t>8)assert.equal(s.dir,-1);
  }
  let last;
  for(let i=0;i<=5000;i++) {
    const t=i/100;
    const s=replayLift(t,3);
    safe(s);
    if(last) {
      close(s.y-last.y,.005*(s.velocity+last.velocity),1e-7);
      close(s.velocity-last.velocity,.005*(s.acceleration+last.acceleration),1.2e-5);
    }
    if(t>=16) close(s.door,replayLift(t).door,.001);
    if(t>7.95 && t<22.27) assert.deepEqual(s.calls,[{floor:3,dir:-1}]);
    if(t>=22.28 && t<=32.68)assert.equal(s.y,floorY(3));
    if(t>43.38)assert.equal(s.y,0);
    last=s;
  }
  assert.throws(()=>replayLift(12,7),RangeError);
  console.log('Alternate pickup, 22 indicator readings and 5,001 motion samples passed.');
}

// Sample both sides of the last instant at which two routes have
// identical histories. Include short runs that cannot reach cruise.
{
  let accepted=0, deferred=0;
  for(const from of floors) for(const mid of floors) for(const far of floors) {
    const d=Math.sign(far-from);
    if(d*(mid-from)<=0 || d*(far-mid)<=0)continue;
    for(const insert of [true,false]) for(const dt of [-1e-4,0,1e-4]) {
      const before=insert?far:mid, after=insert?mid:far;
      const lift=new Lift(from), alternate=new Lift(from);
      if(insert)lift.press(before);
      else lift.call(before,-d);
      alternate.press(after);
      lift.step(timing.lock);
      alternate.step(timing.lock);
      lift.step(Math.min(lift.trip.commit,alternate.trip.commit)+dt);
      const a=lift.snapshot();
      lift.press(after);
      const b=lift.snapshot();
      for(const key of ['y','velocity','acceleration'])close(a[key],b[key],1e-8);
      assert.equal(b.target,dt>0?before:after);
      if(dt>0)deferred++;
      else accepted++;
      lift.step(lift.trip.duration-lift.elapsed);
      assert.equal(lift.phase,'leveling');
      close(lift.y,floorY(b.target));
      lift.step(300);
      assert.equal(lift.phase,'idle');
      assert.equal(lift.lit.size+lift.calls.length,0);
    }
  }
  console.log('Braking boundary passed',accepted,'retargeted and',deferred,'deferred trips.');
}
console.log('Lift passed', journeys, 'floor pairs, collective calls, interlocks, timing and 5,001 replay samples');
