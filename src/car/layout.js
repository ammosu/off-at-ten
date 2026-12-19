import { D, floors, floorLabel } from '../dimensions.js';

// Measured at the centre of the chrome surround, above the two door
// switches. Shared by the barrel, enamel lettering and contact shadows.
export const lockY=D.controlY+.104;
// Cylinder slot angles in the pressed steel panel. The left switch
// is turned clockwise as viewed by the passenger, the right near vertical.
export const lockTurn=[-.772,.156];
// Service hatch below the button bank. The handle and lock move with
// the console if its surveyed height above the carpet changes.
export const hatch={
  base:D.oneY-.397,pull:D.oneY-.231,barrel:D.oneY-.205,lip:D.front-.027
};

// Five recessed lamps along each side. Measured from the repeated rows
// at the top of f_054. The first lamp is furthest from the car doors.
export const lamps={
  x:.582, z:(D.front+D.rear)*.5-.061, pitch:.188, radius:.047,
  srgb:[
    [.920,.949,.909],
    [1.448,1.493,1.430],
    [1.314,1.334,1.244],
    [1.234,1.001,.513],
    [1.646,1.242,.444]
  ]
};

// Centres fitted to both visible corners in each of f_076 and f_077.
// The wallet is slightly to the right of the inspection card when
// facing the door. The document slides in from the open top.
export const wallet={
  x:D.badgeX-.008, record:1.674, notice:1.314, width:.238, height:.327,
  paperWidth:.210, paperHeight:.316,
  cardX:D.badgeX+.005, cardY:1.955
};

// Shared by the key cap, stretched clear cover and fingertip. The
// actuator snaps in, stays seated, then springs back a little slower.
export const buttonTravel=.0023;
export function buttonDepth(remaining=0) {
  const t=Math.max(0,Math.min(1,(.17-remaining)/.024,remaining/.037));
  return t*t*(3-2*t);
}

// Compact lower station on the right when entering the cabin. Its six
// columns fit just behind the entrance jamb. Offsets are local to the
// printed face, positive to the right and up when looking at it.
export const access = {
  width: .365,
  height: .24,
  x: D.carW / 2 - .028,
  y: .869,
  z: D.front - .224,
  keys: [...floors,'open','close','phone','symbol'].map((action, i) => ({
    action, u: (i % 6 - 2.5) * .056, v: (Math.floor(i / 6) - 1) * .068 - .004
  }))
};

// Coordinates on the plate are shared by the pressed dots and by the
// little counterbores printed underneath. Prefix the digits with ⠼.
const brailleDigits = ['245','1','12','14','145','15','124','1245','125','24'];
export const dots = [];
for (const {action,u,v} of access.keys) {
  if(typeof action!=='number') continue;
  const label=floorLabel(action);
  const cells=[...label].map(d=>d==='B'?'12':brailleDigits[d]);
  cells.splice(action<0?1:0,0,'3456');
  cells.forEach((digit,i)=>{
    for(const n of digit) dots.push([
      u+(i-cells.length*.5)*.0087+.0025+(n>3?.0035:0),
      v-.026-((n-1)%3)*.00315
    ]);
  });
}
