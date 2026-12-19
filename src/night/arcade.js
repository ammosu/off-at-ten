import { Color } from 'three';
import { Batch,seedRandom } from './batch.js';
import { Pools } from './pools.js';
import { floorUse } from '../tenants.js';
import { chair, serviceFittings } from './concierge.js';
import { NIGHT as n, nightPosts } from './plan.js';
import { paving } from './paving.js';
import { alongArcade } from './fronts.js';
import { Lettering } from './lettering.js';
import { brushed, ceilings, cover, glazing, wallStone } from './joinery.js';

// White peel-and-stick arrows are cut to shape and backed in cool blue.
// The lettering reads in both directions through the two plies of glass.
function arrows(signs) {
  return [1,-1].map(direction=>signs.print(120,40,c=>{
    c.save();
    if(direction<0) {c.translate(120,0);c.scale(-1,1);}
    c.fillStyle='#ecedee';
    c.beginPath();
    c.moveTo(2,2); c.lineTo(100,2); c.lineTo(119,20);
    c.lineTo(100,38); c.lineTo(2,38); c.closePath(); c.fill();
    c.fillStyle='#a1c0dc';
    c.fillRect(5,5,86,30);
    c.strokeStyle='#336485'; c.lineWidth=3;
    c.beginPath(); c.moveTo(99,12); c.lineTo(106,20); c.lineTo(99,28); c.stroke();
    c.restore();
    c.fillStyle='#11405f'; c.textAlign='center'; c.textBaseline='middle';
    c.font='700 23px "Microsoft JhengHei", Arial, sans-serif';
    c.fillText('自動門',direction>0?48:72,21,82);
  }));
}

function door(parent,ctx,b,metal,signs) {
  const c = (n.minX + n.maxX) / 2, w = n.maxX - n.minX;
  const stickers=arrows(signs);
  for (const side of [1,-1]) {
    const inner = n.entry + side*n.gap/2;
    const width = side < 0 ? inner-n.minX : n.maxX-inner;
    const mid = inner + side*width/2;
    glazing(parent,ctx,mid,width);
    const edge = inner + .005*side;
    b.box(0x3a3429,edge,n.doorH/2,n.glass,.005,n.doorH,.012);
    b.box(0xa8b9b0,edge+.022*side,n.doorH/2,n.glass+.006,.0029,n.doorH,.0017);
    b.box(0xc8b487,edge+.002*side,.5*n.doorH,n.glass-.006,.0021,n.doorH,.002);
    // The moving shoe passes under the fixed head box when retracted.
    // A separate lower gasket and cover plate flank the clear aperture.
    const head = inner + side*.511;
    metal.box(0x948a7e,head,2.463,n.glass,1.022,.074,.069);
    metal.box(0xc4bcb4,head,2.438,n.glass,1.022,.006,.078);
    b.box(0x494744,head,2.424,n.glass,1.022,.011,.055);
    for(const dx of [.088,.936]){
      metal.cylinder(0x584b42,inner+side*dx,2.465,n.glass-.036,.006,.004,8,Math.PI/2);
    }
    const post = inner + side*1.07;
    metal.box(0x948e8b,post,n.doorH/2,n.glass,.074,n.doorH,.086);
    b.box(0x504c4e,post-.025*side,n.doorH/2,n.glass-.045,.007,n.doorH,.008);
    // Two lower shoes and an overlapping, thinner glass edge behind the
    // fixed panel make the travel of the automatic doors legible.
    const shoe=inner+side*.512;
    metal.box(0xc2c5d1,shoe,.058,n.glass,1.024,.097,.037);
    metal.box(0xe5e7eb,shoe,.104,n.glass,1.024,.004,.042);
    metal.box(0x32313a,shoe,.007,n.glass,1.024,.012,.038);
    metal.box(0x92919a,shoe,.015,n.glass,1.024,.005,.039);
    metal.box(0x8b8986,shoe,.099,n.glass,1.024,.002,.040);
    if(width>1.144) {
      const w=width-1.044, panel=inner+side*(1.044+w*.5);
      metal.box(0xaaa6a7,panel,.046,n.glass,w,.092,.051);
      metal.box(0x434246,panel,.009,n.glass,w,.015,.054);
    }
    b.box(0x73837d,inner+.978*side,1.277,n.glass+.031,.009,2.43,.011);
    for(const dx of [.12,.879]) for(const facing of [-1,1]) {
      metal.cylinder(0x8a8781,inner+side*dx,.052,n.glass+.019*facing,.0104,.003,12,Math.PI/2);
      metal.cylinder(0x47474f,inner+side*dx,.052,n.glass+.021*facing,.0078,.002,10,Math.PI/2);
      b.box(0x252323,inner+side*dx,.052,n.glass+.0222*facing,.011,.0016,.001,0,0,.261);
    }
    // The three strips of safety film are sampled on the glass itself.
    for(const face of [-1,1]) {
      const sticker=stickers[side===face?0:1];
      sticker(inner+side*.071,1.323,n.glass+.009*face,.113,.037,face>0?0:Math.PI);
    }
  }
  glazing(parent,ctx,c,w,true);
  b.box(0x222125,c,3.017,n.glass-.065,w,.641,.086);
  b.box(0x332e2c,c,2.601,n.glass,w,.196,.224);
  b.box(0x352d28,n.entry,2.486,n.glass,n.gap,.041,.197);
  for(const side of [-1,1])
    b.box(0x5c493f,n.entry,2.469,n.glass+.065*side,n.gap,.008,.015);
  for(let i=0;i<=6;i++) {
    const tx=n.minX+i*1.44;
    b.box(0x292422,tx,3.013,n.glass+.006,.034,.626,.021);
    metal.box(0x61564c,tx,3.013,n.glass+.018,.019,.626,.014);
    for(const y of [2.741,3.206])
      b.cylinder(0x302d2b,tx,y,n.glass+.029,.004,.012,7,Math.PI/2);
  }
  metal.box(0x98816c,c,3.289,n.glass+.019,w,.055,.051);
  b.box(0x272323,c,3.251,n.glass+.009,w,.018,.019);
  b.box(0x282427,c,2.704,n.glass+.032,w,.023,.074);
  metal.box(0x867a6f,c,2.712,n.glass+.073,w,.009,.009);
  metal.box(0xa79b92,c,2.681,n.glass+.122,w,.011,.018);
  b.box(0x443f3b,c,2.67,n.glass+.121,w,.004,.014);
  for(const edge of [n.minX,n.maxX]) {
    metal.box(0x948270,edge,1.35,n.glass,.062,2.7,.119);
    b.box(0x373236,edge+.002,2.5,n.glass,.077,.014,.151);
  }
  metal.box(0xaa9b8a,c,2.588,n.glass+.115,w,.217,.009);
  for(const dz of [-.082,.073]) {
    metal.box(0x82736c,c,2.492,n.glass+dz,w,.019,.057);
    for(const sign of [-1,1]) {
      const width=Math.abs(n.entry-(sign<0?n.minX:n.maxX))-n.gap*.5;
      const x=sign<0?n.minX+width*.5:n.maxX-width*.5;
      b.box(0x88827d,x,.0004,n.glass+dz*.073,width,.003,.004);
    }
  }
  // A raised pair of guide rails crosses the entry threshold. A dark
  // gasket separates the brushed interior and exterior lips.
  b.box(0x473e3e,n.entry,.0007,n.glass,n.gap,.0021,.018);
  for(const side of [-1,1]) {
    const z=n.glass+side*.00585;
    metal.box(side<0?0xb8b8b7:0x8f8981,n.entry,.0015,z,n.gap-.046,.0025,.0058);
    for (const dx of [-.788,0,.788]) {
      b.box(0x4e4241,n.entry+dx,.0029,z,.018,.0012,.0063);
      b.cylinder(0x929095,n.entry+dx,.0034,z,.0026,.001,6);
    }
  }
  // Reflected plenum and grille in the stainless operator above the glass.
  // Inverse rays at f092–093 place the two lamp edges near x -.17 / -1.09.
  const centre=-.639;
  b.box(0x9f9687,centre,2.693,4.175,.795,.014,.412);
  b.box(0x716757,centre,2.685,4.175,.483,.007,.336);
  b.box(0x413b38,centre,2.678,4.175,.439,.012,.306);
  for(let k=0;k<11;k++) {
    b.box(0x938a7f,centre,2.671,4.048+k*.025,.419,.008,.009);
  }
  b.box(0x1c1d24,centre,2.689,4.544,.811,.022,.306);
  for(let k=0;k<34;k++)
    b.box(0x313237,centre+(k-16.5)*.0233,2.674,4.537,.014,.009,.265);
  for(const side of [-1,1]) {
    b.box(0x928879,centre+.393*side,2.678,4.175,.012,.011,.401);
    b.box(0x605952,centre,2.678,4.175+.199*side,.778,.013,.009);
    b.cylinder(0x23242a,centre+.24*side,2.642,4.535,.079,.065,16);
    b.cylinder(0x1f2124,centre+.24*side,2.609,4.535,.072,.021,16);
    b.oval(0x1f2124,centre+.24*side,2.601,4.535,.125,.054,.128);
    for(const sign of [-1,1]) {
      metal.cylinder(0x67605a,centre+.365*side,2.676,4.176+.166*sign,.006,.008,8);
    }
  }
  b.box(0x969aa1,centre-.111,2.654,n.glass-.439,.188,.044,.064);
  b.box(0x1c1e22,centre-.111,2.641,n.glass-.473,.164,.011,.007);
  b.oval(0xf76342,centre-.055,2.641,n.glass-.478,.007,.006,.004);
  b.box(0x494449,n.entry,2.606,n.glass+.151,.217,.061,.063);
  b.box(0x19191d,n.entry,2.608,n.glass+.182,.143,.039,.014);
  for(const s of [-1,1])
    b.cylinder(0x3b3531,n.entry+s*.089,2.608,n.glass+.185,.004,.009,8,Math.PI/2);
  b.oval(0xff7247,n.entry-.042,2.606,n.glass+.191,.009,.009,.004);
  for(const x of [-4.796,-3.661,-2.528,-1.942,.343,1.295,2.48]) {
    for(const side of [-1,1]) {
      metal.cylinder(0x7d7365,x,2.524,n.glass+.121*side,.006,.004,8,Math.PI/2);
      b.box(0x494544,x,2.524,n.glass+.1235*side,.001,.007,.001,0,0,.233);
    }
  }
}

function directory(b,metal,signs) {
  const z=2.42;
  // Visitors' directory, set in from the entrance at the quiet end of the lobby.
  const x=n.minX;
  b.box(0x473d37,x+.023,1.46,z,.044,1.35,1.23);
  metal.box(0xa38865,x+.039,1.46,z,.035,1.331,1.218);
  const directory=signs.print(504,602,(c,W,H)=>{
    c.fillStyle='#292b33';c.fillRect(0,0,W,H);
    c.fillStyle='#dac79f';c.font='30px "Microsoft JhengHei",sans-serif';
    c.fillText('樓    層    索    引',42,54);
    c.font='13px Arial';c.fillText('D I R E C T O R Y',338,54);
    c.font='20px "Microsoft JhengHei",sans-serif';
    const places=Array.from({length:14},(_,i)=>floorUse(i<12?12-i:11-i));
    places.forEach((name,i)=>{
      const y=107+i*35.5;
      c.fillStyle='#746149'; c.fillRect(40,y-26,424,1);
      c.fillStyle='#dac79f'; c.fillText(i<12?(12-i)+'F':'B'+(i-11),45,y);
      c.fillStyle='#cdccc3';c.fillText(name,132,y);
      c.fillStyle='#aaa396';c.fillText(i===11?'●':i<11?'辦公':'停車',400,y);
    });
  });
  directory(x+.058,1.46,z,1.175,1.296,Math.PI/2);
  for(const u of [-1,1]){
    metal.box(0x978367,x+.062,1.46+u*.651,z,.009,.012,1.183);
    metal.box(0x877456,x+.062,1.46,z+u*.596,.012,1.309,.012);
    for(const v of [-1,1]){
      const y=1.46+u*.621,zz=z+v*.561;
      metal.cylinder(0xb39973,x+.063,y,zz,.012,.009,10,0,Math.PI/2);
      b.box(0x57412b,x+.069,y,zz,.004,.0017,.015,0,1.98);
    }
  }
  // A bank of small letter boxes opposite. Each front has an inset pull,
  // a label recess and a black keyhole.
  const x2=n.maxX;
  const rand=seedRandom(6991);
  b.box(0x3c3632,x2-.036,1.283,2.11,.072,1.34,2.06);
  metal.box(0x8d7a69,x2-.067,1.949,2.11,.072,.011,2.064);
  b.box(0x312b2d,x2-.069,.608,2.11,.068,.019,2.048);
  const directions=['收發','管理','公用','停車','通知','郵件'];
  for(let j=0;j<6;++j) for(let i=0;i<5;++i) {
    const zi=2.11+(i-2)*.402,yj=1.281+(j-2.5)*.218;
    const id=(5-j)*5+i;
    const face=rand()>.81?0x9c8d7e:0x9d8a79;
    metal.box(face,x2-.07,yj,zi,.034,.212,.394);
    b.box(0x262428,x2-.089,yj+.056,zi,.008,.018,.306);
    metal.box(0x82776e,x2-.096,yj+.072,zi,.021,.009,.317,0,0,-.177);
    metal.box(0xbeab96,x2-.089,yj-.098,zi,.008,.004,.387);
    metal.box(0x725f53,x2-.092,yj-.041,zi-.087,.013,.053,.123);
    b.box(0x3a3330,x2-.099,yj-.041,zi-.087,.003,.041,.111);
    const text=id<24?(12-Math.floor(id/2))+'F '+(id%2?'乙':'甲'):directions[id-24];
    const paper=rand()>.84?'#bbac93':rand()>.742?'#c8c5ad':'#bcb19d';
    signs.label(text,88,31,paper,'#443c35',.681)(x2-.102,yj-.041,zi-.087,.105,.037,-Math.PI*.5);
    const lockY=yj-.031,lockZ=zi+.132;
    b.cylinder(0x302b28,x2-.091,lockY,lockZ,.019,.014,10,0,Math.PI/2);
    metal.cylinder(0xb2a590,x2-.099,lockY,lockZ,.016,.011,10,0,Math.PI/2);
    b.box(0x171519,x2-.106,lockY,lockZ,.003,.004,.023,0,.195+rand()*.861);
    metal.box(0x7f705f,x2-.092,yj-.097,zi+.14,.019,.013,.059);
    if(id===4||id===16||id===22) {
      // The folded edge of a blank circular protrudes from a few slots.
      b.box(0xddd4bf,x2-.12,yj+.05,zi+.016,.067,.002,.215,.013,0,.194);
      b.box(0xb4ab95,x2-.151,yj+.043,zi+.017,.005,.006,.211);
    }
  }
  b.box(0x54473e,x2-.031,2.067,2.11,.063,.128,.622);
  signs.label('信　件　收　發',288,48,'#55493f','#d4c9b9',.66)
    (x2-.065,2.068,2.11,.58,.097,-Math.PI/2);
}

function canopy(b,metal,parent) {
  const glow = new Pools(true);
  const h=n.arcadeH;
  b.box(0x312b29,0,h+.16,(n.canopy+n.glass)/2,82,.31,n.canopy-n.glass);
  metal.box(0x726657,0,h+.175,n.canopy,82,.354,.063);
  // A weatherproof camera at the end of the lintel and a cable run.
  const mount=-4.806, lensZ=n.glass+.263;
  b.box(0x504b49,mount,3.279,lensZ,.232,.074,.242);
  b.cylinder(0xb4ab9a,mount,3.227,lensZ,.104,.052,20);
  b.cylinder(0x746e66,mount,3.195,lensZ,.092,.016,20);
  metal.oval(0x333031,mount,3.184,lensZ,.172,.162,.172,0,0,0,18,8);
  b.oval(0x151317,mount+.043,3.148,lensZ+.044,.051,.046,.05);
  b.oval(0xd95947,mount-.029,3.211,lensZ+.099,.008,.008,.006);
  b.rod(0x8d8171,[mount,3.298,lensZ],[n.minX+.048,3.298,lensZ],.012);
  b.rod(0x8d8171,[n.minX+.048,3.298,lensZ],[n.minX+.048,3.298,n.glass+.03],.012);
  // Shadows and catches along the outside of the doorway.
  for(const x of [n.minX+.28,n.minX+.434,n.maxX-.154])
    metal.box(0x8d7866,x,2.59,n.glass+.128,.017,.189,.011);
  for(const y of [2.489,2.508]) {
    metal.box(0x77655a,n.entry,y,n.glass+.098,2.021,.007,.012);
    b.box(0x272226,n.entry,y-.004,n.glass+.096,2.038,.004,.009);
  }
  for(const z of [.017,n.glass-.021])
    metal.box(0x837b75,(n.minX+n.maxX)/2,2.689,z,n.maxX-n.minX,.021,.032);
  for(const x of [n.minX+.015,n.maxX-.015]) {
    b.box(0x514b49,x,2.69,n.glass/2,.032,.021,n.glass);
    metal.box(0x918981,x,2.679,n.glass/2,.031,.004,n.glass);
  }
  for (const [x,z,r] of nightPosts) {
    metal.cylinder(0xb5a797,x,h/2,z,r,h,48);
    metal.cylinder(0x968f84,x,.198,z,r+.004,.396,48);
    b.cylinder(0x473930,x,.391,z,r+.005,.007,48);
    metal.cylinder(0x998b78,x,h-.026,z,r+.021,.052,48);
    b.cylinder(0x494038,x,.01,z,r+.008,.02,48);
    // A flush service door follows the radius of the stainless skirt.
    // Thin returns catch the light at either side of its black reveal.
    const corner=(a,y,d=0)=>[x+(r+d)*Math.sin(a),y,z-(r+d)*Math.cos(a)];
    const hinge=x<0?1.169:-1.169;
    for(let j=0;j<5;j++) {
      const a=hinge+(j-2.5)*.109,q=a+.109;
      b.quad(0x493f32,corner(a,.019,.006),corner(q,.019,.006),
        corner(q,.373,.006),corner(a,.373,.006));
      const lo=j===0?a+.012:a,hi=j===4?q-.012:q;
      metal.quad(0x898884,corner(lo,.024,.008),corner(hi,.024,.008),
        corner(hi,.369,.008),corner(lo,.369,.008));
    }
    for(const side of [-1,1]) {
      const a=hinge+side*.259;
      metal.rod(0xad9884,corner(a,.021,.009),corner(a,.37,.009),.0039,6);
      for(const y of [.059,.338]){
        metal.oval(0xb4a997,...corner(hinge+side*.219,y,.009),.017,.017,.009,-hinge-side*.219,0,0,6,3);
      }
    }
    // Folded aluminium profile at the panel seam.
    for(const dx of [-1,1])b.cylinder(0x6f655c,x+dx*r*.671,h/2,z-r*.744,.00191,h-.018,5);
    // Paired downlights at the lip of each bay. The nearest pair
    // appears in both the glass and the rolled skin of the post.
    for(const dx of [-1.051,1.051]) {
      const wall=x+dx, track=z+.143;
      b.box(0x4b433c,wall,h-.047,track,.341,.086,.113);
      for(const off of [-.081,.081]) {
        const spot=wall+off;
        b.cylinder(0x55483c,spot,h-.09,track-.01,.051,.094,12,-.201);
        b.cylinder(0x332c29,spot,h-.136,track,.048,.009,12,-.201);
        b.cylinder(0xfff5ca,spot,h-.141,track+.002,.036,.007,12,-.201);
        glow.halo(spot,h-.148,track+.004,.269,.274,0xfffdcb,.793);
        glow.halo(spot,h-.149,track+.005,.753,.648,0xffcf6a,.191);
      }
    }
  }
  glow.finish(parent,'1F / Reflected downlights');
  // Rolled flanges stand just below the diffuser instead of being
  // painted into it. Four ballasts break up each long ribbon of light.
  for(const cx of [.2,-1.478]) {
    for(const s of [-1,1]) {
      metal.box(0xb9b8b2,cx+s*.385,2.691,2.4,.018,.019,4.704);
      b.box(0x777574,cx+s*.398,2.694,2.4,.008,.012,4.714);
    }
    for(let j=0;j<5;j++) {
      const zz=2.4+(j-2)*1.174;
      metal.box(0xd0cec9,cx,2.694,zz,.761,.013,.011);
      for(const s of [-1,1])
        b.cylinder(0x77706f,cx+s*.339,2.685,zz,.004,.007,7);
    }
  }
  // The mint rectangle glimpsed in the outer glazing at f092–094
  // triangulates to a shallow internal light over the directory.
  const fitting=-2.647, row=3.126;
  b.box(0x5a5b61,fitting,2.686,row,.537,.031,.41);
  metal.box(0x8a9092,fitting,2.672,row,.529,.014,.403);
  b.box(0x303438,fitting,2.664,row,.502,.006,.378);
  b.box(new Color(1.032,1.697,1.499),fitting,2.661,row,.486,.006,.364);
  for(const side of [-1,1]){
    metal.box(0x818988,fitting+.223*side,2.657,row,.01,.005,.367);
    for(const end of [-1,1])
      b.cylinder(0x49473f,fitting+.256*side,2.665,row+.173*end,.004,.005,7);
  }
  for(const z of [1.28,3.46]) {
    const x=-.639;
    b.cylinder(0x77757a,x,n.height-.007,z,.089,.014,24);
    b.cylinder(0xb8b6b3,x,n.height-.026,z,.081,.031,24);
    b.cylinder(0xc9c4b5,x,n.height-.044,z,.072,.015,24);
    b.cylinder(0x4d473e,x,n.height-.053,z,.061,.017,24);
    b.cylinder(0xb2a99c,x,n.height-.067,z,.062,.013,24);
    b.cylinder(0x9e978c,x,n.height-.074,z,.055,.003,24);
    b.cylinder(0xd4ceba,x,n.height-.078,z,.052,.006,24);
    for(let i=0;i<15;i++) {
      const a=i*Math.PI/7.5;
      b.box(0xb5ac9d,x+.059*Math.cos(a),n.height-.057,z+.059*Math.sin(a),.009,.013,.013,-a);
    }
    b.cylinder(0xcf6152,x-.027,n.height-.082,z+.017,.004,.004,7);
  }
}

export function arcade(parent, ctx, lights) {
  const b = new Batch(false,true), metal = new Batch(true,true), signs = new Lettering();
  paving(parent,ctx,lights);
  ceilings(parent);
  cover(parent);
  for(const side of [-1,1]) {
    const x=side===1?n.maxX:n.minX;
    wallStone(parent,x);
    b.box(0x27252b,x-.012*side,.044,n.glass/2,.025,.088,n.glass);
    metal.box(0x87827f,x-.016*side,.087,n.glass/2,.027,.006,n.glass);
  }
  door(parent,ctx,b,metal,signs);
  chair(b,metal);
  serviceFittings(b,metal,signs);
  directory(b,metal,signs);
  alongArcade(parent,ctx,b,metal);
  canopy(b,metal,parent);
  // Thin anti-slip bar in the arcade, held by four countersunk screws.
  b.box(0x231e19,n.padX,.0037,n.padZ,n.padW,.0072,.111);
  metal.box(0x7a665c,n.padX,.0078,n.padZ,n.padW-.011,.002,.094);
  for(const side of [-1,1]) {
    metal.box(0x766962,n.padX,.0073,n.padZ+.051*side,n.padW-.01,.002,.009,0,.354*side);
    const x=n.padX+side*(n.padW*.5-.023);
    metal.box(0x695849,n.padX+side*(n.padW*.5-.003),.0076,n.padZ,.006,.002,.098,0,0,-.436*side);
    for(const dz of [-.029,.029]) {
      metal.cylinder(0x968f86,x,.009,n.padZ+dz,.0064,.002,9);
      b.cylinder(0x544b47,x,.0096,n.padZ+dz,.0049,.0016,9);
      b.box(0x282221,x,.0106,n.padZ+dz,.0023,.0006,.009,.727);
    }
  }
  b.mesh(parent,'1F / Arcade fixtures');
  metal.mesh(parent,'1F / Spun aluminium and steel',brushed());
  signs.finish(parent,'1F / Door decals and directory');
}