// Fictional directory shared by the ground floor and the landings.
// Keys are the numbered lift buttons, with negative values for basements.
// The only suite visible in the footage is 10. For the others, a label,
// accent and finish are shared between door notices and glass graphics.
import { D } from './dimensions.js';

const directory=new Map([
  [12,['會議中心','CONFERENCE',  'bronze', '#a9824a','#392f29','請先至櫃檯報到','請保持會議區安靜']],
  [11,['事務所',  'OFFICES',     'fluted', '#635c4e','#b6a897','訪客請按門鈴','文件請交收發室']],
  [10,['辦公區',  'OFFICES',     'clear',  '#8a3428','#bc9f7d']],
  [ 9,['室內設計','INTERIORS',   'ribbon', '#b66541','#c5b195','材質樣品室','請洽櫃檯借閱']],
  [ 8,['研習中心','TRAINING',    'grid',   '#4f7b73','#d7d7ce','教室使用須知','離開請關閉空調']],
  [ 7,['建築規劃','PLANNING',    'frost',  '#737463','#d9c6ac','會客室','來賓請先登記']],
  [ 6,['製圖室',  'DRAFTING',    'plan',   '#375475','#b3c1c6','出圖服務','請自行備妥圖筒']],
  [ 5,['商務辦公','BUSINESS',    'blind',  '#81433c','#ad997e','辦公區域','進出請隨手關門']],
  [ 4,['資訊服務','IT SERVICES', 'dot',    '#365b70','#95b5c1','門禁管制','請勿攜帶飲料入內']],
  [ 3,['聯合辦公','SHARED SPACE','arc',    '#6f7747','#dbc78a','交流空間','用畢請將桌椅歸位']],
  [ 2,['收發室',  'DELIVERIES',  'stripe', '#ab7833','#c5b7a6','包裹收發','請備妥取件憑證']],
  [ 1,['一樓大廳','LOBBY']],
  [-1,['機車停車場','SCOOTERS',   'park',   '#287c70','#d1c7aa']],
  [-2,['停車場','CAR PARK',      'park',   '#9b5d35','#d2bf9d']]
]);
export function tenant(f) {
  const [name,en,finish,accent,paper,title,detail]=directory.get(f);
  return {name,en,finish,accent,paper,title,detail};
}
export const floorUse=f=>directory.get(f)?.[0];

// Fittings in the passage itself. All positions are footprint centres with
// the last two entries giving their full dimensions along X and Z.
const rack=['stand',D.rackX,D.rackZ,D.rackW+.037,D.rackD+.066];
export const fittings=new Map([
  [12,[['palm',1.993,2.305,.433,.439],['lectern',-3.271,2.388,.475,.492]]],
  [11,[['pot',-3.161,2.412,.393,.396]]],
  [10,[rack]],
  [9,[['palm',-3.188,2.313,.434,.434]]],
  [8,[rack,['leaflets',2.12,2.461,.421,.347]]],
  [7,[['tubes',-3.203,2.414,.402,.427]]],
  [6,[['tubes',2.281,2.377,.396,.428],rack]],
  [5,[rack,['pot',2.217,2.425,.396,.396]]],
  [4,[]],
  [3,[['palm',2.19,2.296,.423,.446],['leaflets',-3.263,2.439,.421,.346]]],
  [2,[['cart',1.742,2.283,1.017,.64],['mail',-3.369,2.464,.696,.445]]]
]);

export const furnitureBounds=new Map([...fittings].map(([floor,list])=>[
  floor,list.map(([,x,z,w,d])=>[x-w/2,x+w/2,z-d/2,z+d/2])
]));
