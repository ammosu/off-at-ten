// Distances in metres. Origin is at the face of the lift lobby at 1F.
// Looking towards the street (increasing Z), positive X is screen left.
export const NIGHT = Object.freeze({
  minX: -5.4, maxX: 3.24, height: 2.7, glass: 4.8, entry: -.80, gap: 1.90,
  canopy: 8.73, arcadeH: 3.32, kerb: 11.8, roadY: -.096, streetMin: -14, streetMax: 13, walkEnd: 9.65,
  chairX: 1.575, chairZ: 4.48, columnZ: 8.00, radius: .48,
  doorH: 2.50, stripe: 1.242, treeZ: 11.24, bay: 10.73, median: 18.49, far: 25.1,
  matX: -1.245, matW: .94, matEnd: 4.705, matLength: 3.64,
  matSkew: .157, sheetLength: 1.451,
  tileX: -.289, tileZ: 3.648, tileW: .932, tileD: .558,
  padX: -.755, padZ: 6.049, padW: 1.263,
  standardX: 5.551, standardZ: 11.701, standardR: .097,
  drainOffset: 1.558, drainW: .446, drainInset: .268
});

const n = NIGHT;
// The covers cross the room diagonally. Projecting the same taped corner
// from f093–095 puts it at X −1.00, the leading edge at X −.77.
export function matBounds(z) {
  const centre=n.matX-(n.matEnd-z)*n.matSkew;
  return [centre-n.matW*.5,centre+n.matW*.5];
}

export const nightBoxes = [
  [n.minX - 22, n.minX, -1, n.glass], [n.maxX, n.maxX + 22, -1, n.glass],
  [n.minX, n.entry - n.gap / 2, n.glass - .035, n.glass + .035],
  [n.entry + n.gap / 2, n.maxX, n.glass - .035, n.glass + .035],
  [n.chairX - .24, n.chairX + .24, n.chairZ - .26, n.chairZ + .26],
  [1.17, 1.96, 6.54, 8.42] // full-size sport scooter under the arcade
];
export const nightPosts = Array.from({length: 5}, (_, i) =>
  [-4.08 + (i - 2) * 8.64, n.columnZ, n.radius]);
export const streetTrees = [-17.15, -8.52, .135, 8.92, 17.65];

// X is the axis of the road. Pass times are measured when the vehicle
// is centred opposite the right-hand lift. Shared with the audio graph.
const timetable = [
  [47.376, 14.806, -4.306, 0xfffdfb, 'wagon'],
  [45.13, 21.41,  6.89, 0xf8efe2, 'wagon'],
  [46.16, 23.47,  7.74, 0xf1f0ef, 'saloon'],
  [45.82, 16.839, -9.62, 0xe9e7e2, 'saloon'],
  [48.42, 23.47,  7.74, 0x797679, 'saloon'],
  [52.30, 14.806, -4.306, 0x2b2e39, 'saloon'],
  [52.73, 21.41,  6.89, 0x372c2d, 'wagon'],
  [40.80, 16.839, -9.62, 0xe9b640, 'saloon'],
  [45.54, 14.806, -4.306, 0x555357, 'scooter', 0x343238],
  [46.081, 12.39, -6.62, 0x414440, 'scooter', 0xe2d9d5],
  [48.343, 13.216, -7.36, 0x346386, 'scooter', 0xe3c6a8],
  [49.00, 16.839, -9.62, 0x323437, 'scooter', 0xc05b6f],
  [50.347, 16.839, -9.62, 0x454e6b, 'scooter', 0x518eae],
  [49.854, 12.39, -6.62, 0x272737, 'scooter', 0xd6c6ac],
  [43.16, 21.41,  6.89, 0x845949, 'scooter', 0xdee3c8],
  [51.96, 23.47,  7.74, 0x383635, 'scooter', 0x8ca9c2],
  // Two lines of riders overtake the wagon along the kerb. Speeds
  // stay equal in each lane to preserve separation when they loop.
  [45.165, 13.216, -7.36, 0x381d34, 'scooter', 0xeb5931],
  [45.948, 13.216, -7.36, 0x8e7761, 'scooter', 0x282931],
  [46.484, 13.216, -7.36, 0x945042, 'scooter', 0x403e46],
  [46.839, 13.216, -7.36, 0x31394a, 'scooter', 0x282431]
];
export function traffic(t) {
  return timetable.map(([time,z,velocity,col,type,jacket])=>{
    const pass = velocity * (t - time);
    return {x: pass - 120 * Math.round(pass / 120), z, velocity, col, type, jacket, scooter:type==='scooter'};
  });
}
