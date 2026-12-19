// All distances are metres. +Y is up. Look along -Z towards the active landing.
// The world origin is on the ground floor at the plane of the marble facade.
export const floors = [-2, -1, ...Array.from({ length: 12 }, (_, i) => i + 1)];
export const pitch = 3.30;
export const floorY = f => (f > 0 ? f - 1 : f) * pitch;
export function nearestFloor(y) {
  const n = Math.max(-2, Math.min(11, Math.round(y / pitch)));
  return n >= 0 ? n + 1 : n;
}
export const floorLabel = f => f < 0 ? 'B' + -f : String(f);

// Back-projection of the support strips gives runs near x=-1.316,
// -.697 and -.089 m. A two-foot module also puts the image of the
// centre troffer on the hall indicator. See tests/survey.mjs.
const tile=.6096, gridX=-.702, gridZ=.325;
const troffers=[-5,0,3].map(i=>[gridX+(i+.5)*tile,gridZ+1.5*tile]);

// The capacity plaque in f_012 reads 12 passengers, 800 kg. Fitting the plate
// edges, door joints and threshold across frames 4–48 with a 2.10 m door
// gives a .85 opening, .038 jamb and roughly .27 deep reveal.
export const D = {
  doorW: .85, doorH: 2.10, travel: .438, jamb: .038,
  spacing: 2.00, landingZ: -.285, carDoorZ: -.412,
  // Ends of the two sill extrusions, measured independently of the
  // panels on frame 48. Leave 32 mm of running clearance.
  carSill: -.346, landingSill: -.314,
  // Rear rail, glazing and bottom folds from frames 48–56, 69–73.
  // The switch panel in both halves of the image sets the silver's height.
  carW: 1.50, carD: 1.40, carH: 2.32, front: -.46, rear: -1.86,
  shaftW: 1.94, shaftD: 2.27, rail: .90, mirror: 1.014,
  // Dark window and chip in the laminate of the closing leaf, f_074–84.
  badgeX: .594, ledW: .403, ledH: .1, ledY: 2.194, scoreY: 1.657,
  // Course and control heights from f_012, f_025 and f_027.
  hallH: 2.145, courses: [.72, 1.44], groundCourses: [.90, 1.8], tile, gridX, gridZ,
  // The near lip projects as three bright bands on the lift wall.
  troffers, lampOffset: .27,
  // Apparent light positions through the two folds in the metal. These
  // are virtual sources, measured on the door paint and the deep return.
  enamelGlints: [[.876,2.102,.805],[.552,2.031,1.994]],
  revealBands: [[-.416,2.23],[-.925,2.185],[-1.312,2.165]],
  callX: -1, callY: 1.18, callW: .102, callH: .237, callStep: .06,
  displayX: -.61, displayY: 1.997, displayW: .153, displayH: .26,
  plaqueY: 1.775, plaqueW: .169, plaqueH: .093,
  copX: -.622, copZ: -.479, oneY: 1.08, copStep: .05, controlY: 1.41,
  // Triangulated through the 95° turn. See tools/measure-foyer.mjs.
  officeX: -4.25, officeDoorZ: 1.555, hallBack: 2.71, hallRight: 2.64,
  reelZ: .845,
  officeW: 1.711, officeH: 2.0, leafW: 1.14, stairX:-3.17,
  pullX: -2.249, pullY: .922, pullDepth: .0937, pullHeight: .330,
  glassSeam: -2.314, doorPost: -2.597, postFront: 2.578, postRail: .151,
  // The post opposite the car can be seen through the closing slot in f_065.
  eastPost: .805,
  // Reverse view of the paired stiles in the rear car mirror, f_050–052.
  eastSeam:.454, eastHinge:-.475, eastPull:.064, eastY:1.202, eastOffset:.039,
  officeStile: .225, glassTop: 1.834, glassBottom: .126,
  counterX: -6.28, counterZ: 2.385, counterFront: .46, counterAngle: -.589,
  rackX: -3.099, rackZ: 2.505, rackW: .38, rackD: .216, rackAngle: -.165,
  marble: 1.00, marbleStart: [-2.48,.519], cutTile: .666, floorBand: .069,
  inlay: .38, inlaySmall: .194,
  // Locked screen across the inferred basement lift halls.
  parkDoor: -.98, parkWidth: 1.132, parkPush: .143, serviceDoor: .87,
  sideHall: -.99, eye: 1.42, radius: .179
};
export const doorX = [0, -D.spacing];
export const COP = {
  x: D.copX, capZ: D.copZ, keyW: .045, keyH: .043, firstY: D.oneY, openY: D.controlY, dx: .03, dy: D.copStep
};

// Inferred parking beyond the wired screens. Opposing bays share the
// central equipment strip. The two driving aisles are clear of the cars.
export const garage = {
  width:38.5, depth:19.88, columnPitch:5.46, firstColumn:-3.27,
  columnZ:[7.03,12.7], columnGuard:.324,
  aisles:[4.742,20.217], turn:16.236,
  cars:[9.915,15.526], scooters:[8.51,10.681,14.429,16.592],
  carBay:5.02, scooterBay:2.087, stopZ:1.841, stopX:.866,
  stopHeight:.111, stopWidth:.55, stopDepth:.161
};

// Generic Taiwan step-throughs, metres in riding attitude. Local -Z is
// forward and +X is the rider's right. Axle height is the nominal outside
// tyre radius. A 110/70-12, for example, gives .1524 + .110 * .70.
// Nose and end include the two mudguards. The seat datum is the driver's
// hollow, not the highest point on the passenger pad.
function scooter(type,length,base,seat,bars,inches,tyres,body) {
  const [nose,front,step,deck,barY,barZ]=body;
  const [frontWidth,rf,rearWidth,rr]=tyres;
  return Object.freeze({
    type,length,base,seat,bars,inches,frontWidth,rf,rearWidth,rr,
    rim:inches*.0127, nose,end:nose+length, front,rear:front+base,
    step,deck,grip:bars*.5-.068,barY,barZ
  });
}
export const scooters=Object.freeze({
  commuter:scooter('commuter',1.805,1.26,.755,.68,10,
    [.09,.216,.1,.217],[-.895,-.64,.022,.256,.982,-.346]),
  sport:scooter('sport',1.845,1.29,.78,.7,12,
    [.11,.2294,.12,.2364],[-.915,-.65,.038,.271,.995,-.351]),
  city:scooter('city',1.758,1.25,.74,.654,10,
    [.09,.208,.09,.208],[-.862,-.625,.016,.24,.946,-.356]),
  electric:scooter('electric',1.78,1.25,.747,.672,10,
    [.09,.208,.1,.217],[-.88,-.633,.014,.249,.968,-.338])
});
