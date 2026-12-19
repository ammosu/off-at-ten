import * as THREE from 'three';
import { D, COP, floors } from '../dimensions.js';
import { buttonCollection } from './buttons.js';
import { createLED } from './led.js';
import { film } from './film.js';
import { printer } from './printing.js';
import { access, dots, hatch, lockTurn, lockY, wallet } from './layout.js';

const pi = Math.PI;

function locks(A, finish, print) {
  const { steel, dark } = finish;
  for (const side of [-1,1]) {
    const x=COP.x+side*.031, y=lockY, z=D.front-.013;
    A.detail(A.rod(dark,.0181,.0018,x,y,z-.0009,pi/2));
    A.detail(A.rod(steel,.0176,.0027,x,y,z-.002,pi/2));
    print(side===1 ? 'lockA':'lockB',.033,0,x,y,z-.0035);
    A.detail(A.part(new THREE.TorusGeometry(.0168,.00094,7,40),steel,x,y,z-.0036));
    A.detail(A.rod(dark,.0096,.001,x,y,z-.004,pi/2));
    A.detail(A.part(new THREE.TorusGeometry(.0083,.00084,7,36),steel,x,y,z-.0049));
    A.detail(A.rod(steel,.0076,.0024,x,y,z-.0053,pi/2),
      new THREE.CircleGeometry(.0076,8).rotateY(pi).translate(x,y,z-.0065));
    const angle=lockTurn[side===1?0:1];
    A.detail(A.box(dark,.00157,.0094,.0004,x,y,z-.00655,0,0,angle));
    A.detail(A.rod(dark,.00225,.0004,x-.0016*Math.sin(angle),y+.0016*Math.cos(angle),z-.0066,pi/2));
  }
}

function consoleTrim(A, finish, print) {
  const { box, rod } = A;
  const { steel, dark, satin } = finish;
  const { x } = COP;
  const z = D.front;
  // The two satin returns slope towards the column. Folded tape follows
  // the same 13 mm bevel under the clear film. A dark gasket closes
  // the top while following the same tapered cross-section.
  function bent(width,height,depth,y,material) {
    const plate = new THREE.BoxGeometry(width,height,depth);
    const wall = plate.attributes.position;
    for(let i=0;i<wall.count;i++) if(wall.getZ(i)<0) wall.setX(i,wall.getX(i)*.793);
    plate.computeVertexNormals();
    A.part(plate,material,x,y,z-depth*.5);
  }
  bent(.22,1.78,.013,.91,satin);
  bent(.221,.009,.0136,1.801,dark);
  for (const side of [-1,1]) {
    box(steel,.0008,.896,.0008,x+side*.087,.468,z-.013);
    box(steel,.0008,.349,.0008,x+side*.087,1.624,z-.013);
  }
  box(dark,.116,.172,.004,x,1.677,z-.015);
  print('speaker',.114,.17,x,1.677,z-.0171);
  print('line',.069,.013,x+.013,1.581,z-.0136);
  box(satin,.227,.123,.002,x,1.918,z-.001);
  print('service',.225,.121,x,1.918,z-.0022);
  print('sticker',.109,.109,x+.018,2.128,z-.001,-.023);
  const {base,pull,barrel,lip}=hatch;
  const height=pull-base, centre=(base+pull)*.5;
  box(dark,.111,height+.004,.001,x,centre,z-.0135);
  box(satin,.107,height,.001,x,centre,z-.0145);
  // A folded return below the keyhole serves as the cabinet pull.
  box(dark,.105,.005,.002,x,pull,z-.0165);
  box(satin,.104,.0022,z-.015-lip,x,pull+.003,(z-.015+lip)*.5);
  box(satin,.104,.0064,.0024,x,pull,lip);
  A.detail(rod(steel,.0014,.104,x,pull+.0025,lip,0,0,pi/2));
  rod(dark,.0075,.001,x,barrel,z-.0134,pi/2);
  rod(steel,.0067,.0025,x,barrel,z-.014,pi/2);
  box(dark,.00152,.0097,.0008,x,barrel,z-.0156,0,0,.68);
  print('instruction',.112,.099,x,.615,z-.0135);
  locks(A,finish,print);
}

function notices(A, finish, print) {
  const { box }=A;
  const { steel, dark, satin }=finish;
  const { front:z }=D;
  const {cardX:cx,cardY:cy,x,width:w,height:h,paperWidth,paperHeight}=wallet;
  box(satin,.154,.156,.007,cx,cy,z-.0035);
  print('inspection',.149,.149,cx,cy,z-.0078,-.013);
  box(dark,.153,.005,.008,cx,cy+.077,z-.0045);
  box(steel,.156,.003,.011,cx,cy+.079,z-.0055);
  print('tag',.15,.021,cx,1.864,z-.0007,-.008);
  for (const name of ['record','notice']) {
    const y=wallet[name];
    box(dark,w-.001,h-.001,.0034,x,y,z-.0017);
    box(satin,w,h,.0036,x,y,z-.0052);
    print(name,paperWidth,paperHeight,x,y+.004,z-.0082,name==='record'?.004:-.003);
    // Folded returns are deeper at the lip. Push the rim back a little
    // at the top, where the sheet slides out of the pocket.
    const lip=(w-paperWidth)*.5-.0006;
    for (const side of [-1,1])
      box(satin,lip,h-.001,.0027,x+(w-lip)*side*.5,y,z-.00835);
    box(satin,w-lip*2,.0084,.0027,x,y-h*.5+.0047,z-.00835);
  }
}

function accessible(A,finish,print,panel) {
  const { x,y,z,width,height,keys }=access;
  const face=x+.0048;
  A.box(finish.satin,.024,height+.012,width+.012,x+.017,y,z);
  print('access',width,height,face,y,z,0,-pi/2);
  for(const {action,u,v} of keys) {
    if(action!=='symbol') panel.add(action,x,y+v,z+u,-pi/2);
  }
  // Pins stand just proud of the plate and catch a spot of the diffuser.
  const pin=new THREE.SphereGeometry(.00107,7,2,0,pi*2,0,pi/2).scale(1,.77,1);
  for(const [u,v] of dots) {
    A.detail(A.part(pin.clone(),finish.steel,face,y+v,z+u,0,0,pi/2));
  }
  for(const s of [-1,1]) for(const t of [-1,1]) {
    A.detail(A.rod(finish.steel,.0028,.00081,face-.00021,y+.108*s,z+.171*t,0,0,pi/2));
    A.detail(A.box(finish.dark,.00016,.00049,.0038,
      face-.00064,y+.108*s,z+.171*t,.47*s+.3*t));
  }
}

export function controls(A, finish) {
  const { x, dx, firstY, openY, dy, capZ } = COP;
  const { front } = D;
  const panel = buttonCollection(A);
  const print = printer(A);
  consoleTrim(A,finish,print);
  const deform=film(A);
  notices(A,finish,print);
  // The video shows 6 opposite B1 and a blank row opposite 12 (f_071).
  for (const f of floors) {
    const row = f < 0 ? f : f > 5 ? f-7 : f-1;
    panel.add(f, x+(f>5?-dx:dx), firstY + dy * row, capZ, pi);
  }
  panel.add('open', x+dx, openY, capZ, pi);
  panel.add('close', x-dx, openY, capZ, pi);
  // The intercom fascia projects beyond the covered destination panel.
  // Leave room for the full switch travel above the printed face.
  panel.add('phone', x+dx, 1.62, capZ-.0023, pi);
  accessible(A,finish,print,panel);
  const display = createLED(D.ledW,D.ledH,true);
  display.mesh.rotation.y = pi;
  display.mesh.position.set(0,D.ledY,front-.002);
  A.parent.add(display.mesh);
  const batch = panel.finish();
  return {
    buttons: batch.buttons,
    update(lift,t,activeButton) {
      deform(batch.update(lift,activeButton),batch.buttons);
      display.update(lift.display, lift.dir, t);
    }
  };
}
