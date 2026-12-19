import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { D, floorLabel, garage } from '../dimensions.js';
import { builder, print } from '../parts.js';
import { finish } from '../finish.js';
import { tenant } from '../tenants.js';
import { passageCeiling } from '../upstairs-light.js';
import { layout } from './bays.js';
import { parking } from './parking.js';
import { concrete, fireGlass, floorSurface, metal } from './finishes.js';

const half=Math.PI/2;
const {hallH:h,officeX:l,hallRight:r,hallBack:b,parkDoor:cx,parkWidth:w}=D;
const left=cx-w*.5, right=cx+w*.5;
const silver=0x8e918c, rubber=0x232928, brown=0x504d49, blue=0x536361;
const lamp=finish('Covered tube lights',`
  vec3 finishSurface(vec3 eye){
    float sleeve=.124*bell((mod(at.x+.39,.75)-.374)*69.);
    return vec3(3.41,4.48,4.24)*(1.-sleeve+.162*abs(dot(norm,eye)));
  }
`);
function overhead(p,m) {
  p.box(m,r-l,.068,b,(r+l)*.5,h+.034,b*.5);
  for(const x of [.725,-2.551]){
    const z=1.175;
    p.add(new RoundedBoxGeometry(1.249,.051,.223,1,.008),silver,x,h-.026,z);
    p.box(0x524f48,1.201,.003,.183,x,h-.052,z);
    for(const side of [-1,1]){
      p.box(0x979c95,1.231,.041,.007,x,h-.06,z+side*.1,.265*side);
      p.rod(lamp,.015,.583*2,x,h-.074,z+side*.053,0,0,half);
      for(const end of [-1,1]){
        p.rod(0x3a3833,.016,.015,x+.588*end,h-.074,z+side*.053,0,0,half);
        p.box(0xb1b4ac,.018,.04,.039,x+.599*end,h-.065,z+side*.053);
      }
    }
  }
  p.box(0x645f5b,r-l,.056,.232,(r+l)/2,h-.032,.513);
  p.box(0x8b847c,r-l,.007,.249,(r+l)/2,h-.066,.513);
  for(const [z,y,rad,col] of [[1.928,.067,.035,0x9a3022],[2.121,.043,.019,0x8c8c7f]]){
    p.rod(col,rad,r-l,(l+r)/2,h-y,z,0,0,half);
    for(let i=0;i<6;i++){
      const x=-3.697+i*1.176;
      p.rod(0x524c44,rad+.004,.031,x,h-y,z,0,0,half);
      p.box(0x696860,.027,y,.011,x,h-y*.5,z+rad);
      p.box(silver,.027,.009,.067,x,h-.005,z+rad+.016);
    }
  }
  for(const x of [-3.556,.111,2.26]){
    for(const [y,radius,height,c] of [[.057,.047,.051,0x992d1c],[.093,.022,.041,0x632a1d],[.124,.012,.026,0xaf7f4e],[.139,.025,.004,silver]])p.rod(c,radius,height,x,h-y,1.928);
    p.rod(0xde411f,.005,.02,x,h-.129,1.928);
  }
  // Service inspection plate and circular smoke detector.
  p.box(0x514f4d,.543,.004,.54,-.676,h-.002,1.112);
  p.box(silver,.54,.006,.535,-.676,h-.003,1.112);
  p.box(0x737876,.492,.008,.494,-.676,h-.004,1.112);
  p.rod(0xc6c3b9,.077,.018,-.923,h-.009,.808);
  p.rod(0x565655,.052,.024,-.923,h-.028,.808);
  p.rod(0xb2b1a4,.056,.011,-.923,h-.044,.808);
  for(let i=0;i<20;i++){
    const a=i*Math.PI/10;
    p.box(0xaea99a,.005,.024,.013,-.923+.052*Math.cos(a),h-.029,.808-.052*Math.sin(a),0,a);
  }
  p.rod(0x822a1c,.003,.005,-.923,h-.052,.813);
}

function service(p,m){
  const z=D.serviceDoor;
  p.box(m,.095,h,b,l-.0475,h/2,b/2);
  p.box(0x343632,.023,.087,b,l+.012,.0435,b/2);
  p.box(0x373934,.032,2.04,1.017,l+.016,1.02,z);
  p.box(blue,.032,1.966,.908,l+.026,.993,z);
  p.box(0x232825,.021,.323,.688,l+.052,.324,z);
  for(let j=0;j<13;j++)p.box(0x556561,.026,.013,.669,l+.064,.201+j*.022,z,0,0,.41);
  for(const s of [-1,1]){
    p.box(0x75837e,.05,1.992,.05,l+.026,.996,z+s*.481);
    p.box(0x82928e,.016,.32,.022,l+.063,.324,z+s*.333);
  }
  p.box(0x6e7775,.048,.048,1.01,l+.026,2.017,z);
  for(const y of [.145,.892,1.808])p.rod(silver,.007,.115,l+.049,y,z+.439);
  for(const y of [.915,1.005]){
    p.rod(silver,.033,.018,l+.048,y,z-.37,0,0,half);
    p.rod(brown,.025,.017,l+.056,y,z-.37,0,0,half);
    p.rod(silver,.014,.062,l+.082,y,z-.37,0,0,half);
  }
  p.rod(silver,.011,.151,l+.112,1.005,z-.308,half);
  const plate=print(512,164,(c,w,h)=>{
    c.fillStyle='#343f3c';c.fillRect(0,0,w,h);
    c.strokeStyle='#9fa9a0';c.lineWidth=4;c.strokeRect(7,7,w-14,h-14);
    c.fillStyle='#dddcc9';c.textAlign='center';
    c.font='bold 71px Microsoft JhengHei';c.fillText('機 電 設 備',256,87);
    c.font='34px Microsoft JhengHei';c.fillText('非工作人員請勿進入',256,135);
  });
  p.plane(plate,.316,.101,l+.046,1.55,z,0,half);
}

function screen(p,glass) {
  // Two leaves of fixed glazing either side of the secured door.
  const cuts=[l+.037,(l+left)*.5,left,right,(r+right)*.5,r-.037];
  for(const x of cuts){
    p.box(0x3c423e,.084,h,.076,x,h/2,b);
    p.box(silver,.066,h,.012,x,h/2,b-.044);
    p.box(brown,.064,h,.009,x,h/2,b+.043);
  }
  // The jamb carries the card reader. Two different sight lines above and
  // below the push rail give the frame a solid, fire-rated appearance.
  for(let i=0;i<cuts.length-1;i++){
    const u=cuts[i],v=cuts[i+1],mid=(u+v)/2,span=v-u;
    p.box(rubber,span-.078,.11,.071,mid,h-.055,b);
    p.box(blue,span-.079,.096,.016,mid,h-.048,b-.042);
    if(i===2)continue;
    p.box(0x566562,span-.079,.378,.063,mid,.189,b);
    p.box(rubber,span-.079,.063,.054,mid,.409,b);
    p.box(silver,span-.079,.014,.081,mid,.427,b);
    p.box(brown,span-.079,.041,.074,mid,.027,b);
    p.box(0x394845,span-.079,.057,.047,mid,1.008,b);
    p.box(silver,span-.082,.049,.014,mid,1.008,b-.027);
    for(const s of [-1,1]){
      const x=mid+s*(span-.086)/2;
      p.box(rubber,.012,1.642,.028,x,1.239,b);
      p.box(0x6d7573,.011,1.642,.036,x-s*.008,1.239,b);
    }
  }
  const jamb=0x748180;
  p.box(rubber,w-.076,.323,.068,cx,.168,b);
  p.box(blue,w-.086,.306,.074,cx,.166,b);
  p.box(silver,w-.107,.164,.078,cx,.113,b);
  p.box(blue,w-.088,.076,.067,cx,1.991,b);
  p.box(blue,w-.092,.122,.071,cx,1.008,b);
  for(const s of [-1,1]){
    const x=cx+s*(w-.171)/2;
    p.box(0x22292b,.087,1.737,.058,x,1.085,b);
    p.box(jamb,.074,1.723,.072,x,1.096,b);
    p.box(silver,.016,1.731,.013,x+s*.033,1.096,b-.041);
    p.box(0x84918c,.02,.12,.057,x,1.008,b-.058);
  }
  p.rod(rubber,.021,w-.205,cx,1.008,b-D.parkPush+.021,0,0,half);
  p.rod(silver,.0216,w-.299,cx,1.008,b-D.parkPush+.021,0,0,half);
  for(const s of [-1,1]){
    const x=cx+s*(w-.207)/2;
    p.add(new RoundedBoxGeometry(.057,.071,.114,2,.016),rubber,x,1.008,b-.089);
    p.rod(silver,.011,.009,x,1.008,b-.148,half);
    p.box(0x474846,.011,.0019,.003,x,1.008,b-.153,0,0,s*.3);
  }
  p.box(0x293531,w-.109,.009,.122,cx,.0045,b);
  for(let j=0;j<7;j++)p.box(j%2?silver:0x3b4243,w-.109,.004,.004,cx,.009,b-.024-.005*j);
  for(const y of [.219,.806,1.832])p.rod(silver,.01,.134,left+.043,y,b-.049);
  p.add(new RoundedBoxGeometry(.238,.059,.044,2,.008),silver,left+.227,1.991,b-.064);
  p.rod(0x555d58,.014,.032,left+.284,2.033,b-.074);
  p.box(brown,.166,.009,.018,left+.211,2.05,b-.091,0,-.247);
  p.box(silver,.183,.008,.015,left+.072,2.06,b-.078,0,.389);
  p.add(new RoundedBoxGeometry(.123,.186,.041,2,.012),rubber,right+.039,1.229,b-.062);
  p.box(0x434953,.103,.155,.003,right+.039,1.229,b-.083);
  p.box(0x9e2d21,.046,.006,.002,right+.039,1.284,b-.086);
  const reader=print(208,300,(c,w,h)=>{
    c.lineWidth=6;c.strokeStyle='#a7ada4';
    for(let j=0;j<3;j++){
      c.beginPath();c.arc(103,188,41+j*21,-2.27,-.88);c.stroke();
    }
    c.fillStyle='#c0c4bc';c.font='bold 36px Microsoft JhengHei';c.textAlign='center';c.fillText('感 應 區',104,252);
  },{alphaTest:.42});
  p.plane(reader,.099,.149,right+.039,1.229,b-.087,0,Math.PI);

  const instruction=print(640,154,(c,w,h)=>{
    c.fillStyle='#b9c9b7';c.fillRect(0,0,w,h);
    c.fillStyle='#3d493f';c.fillRect(0,0,132,h);
    c.fillStyle='#f3eddf';c.font='bold 91px Microsoft JhengHei';c.fillText('推',19,107);
    c.font='bold 53px Microsoft JhengHei';c.fillStyle='#344841';
    c.fillText('請 刷 卡 進 出',180,71);
    c.font='bold 24px Arial';c.fillText('A C C E S S    C A R D    O N L Y',181,118);
  });
  p.plane(instruction,.375,.09,cx,1.393,b-.003,0,Math.PI);
  const warning=print(512,186,(c,w,h)=>{
    c.fillStyle='#dad3c4';c.fillRect(0,0,w,h);
    c.fillStyle='#8b382b';c.fillRect(0,0,w,102);
    c.fillStyle='#ede7d1';c.font='bold 62px Microsoft JhengHei';c.textAlign='center';
    c.fillText('防 火 門',256,72);
    c.fillStyle='#6f342e';c.font='bold 35px Microsoft JhengHei';c.fillText('請勿阻擋  隨時關閉',256,155);
  });
  p.plane(warning,.292,.106,cx,1.803,b-.004,0,Math.PI);
  const stripe=print(1024,128,(c,w,h)=>{
    c.fillStyle='#d8d2bc';c.fillRect(0,0,w,h);
    c.fillStyle='#563f30';
    c.beginPath();c.moveTo(24,14);c.lineTo(96,64);c.lineTo(24,114);c.lineTo(68,114);c.lineTo(141,64);c.lineTo(68,14);c.fill();
    c.font='bold 56px Microsoft JhengHei';c.fillText('車 輛 出 入   請 注 意 安 全',198,84);
  });
  for(const x of [(left+l)*.5,(right+r)*.5]){
    for(const side of [-1,1])p.plane(stripe,.505,.063,x+side*.582,1.337,b-.003,0,Math.PI);
  }
  const pane=builder(p.parent);
  pane.plane(glass,r-l,h,(r+l)/2,h/2,b,0,Math.PI);
  pane.flush()[0].userData.office=true;
}

function labels(p) {
  p.box(rubber,.039,.569,.77,l+.021,1.403,2.021);
  p.box(silver,.006,.549,.75,l+.043,1.403,2.021);
  const map=print(1024,768,()=>{});
  p.plane(map,.728,.53,l+.047,1.403,2.021,0,half);
  const floor=print(1024,512,()=>{});
  p.plane(floor,.711,.356,1.482,1.649,.003);
  const sheets=new Map();
  return f=>{
    if(!sheets.has(f)){
      const {name,en,accent}=tenant(f);
      const drawing=print(1280,936,(c,w,h)=>{
        c.fillStyle='#cccdc1';c.fillRect(0,0,w,h);
        c.fillStyle=accent;c.fillRect(0,0,w,167);
        c.fillStyle='#ecede0';c.font='bold 110px Arial';c.fillText(floorLabel(f),38,121);
        c.font='bold 60px Microsoft JhengHei';c.fillText(name+' 平面圖',252,88);
        c.font='bold 26px Arial';c.fillText(en+'   /   FLOOR PLAN',256,132);
        // Draw the actual grid, using the same assignments as the deck.
        const scale=24.2, ox=638, oz=269;
        const x=u=>ox+u*scale, z=v=>oz+(v-b)*scale;
        const edge=x(garage.width/2), start=x(-garage.width/2);
        c.fillStyle='#b7bab3';c.fillRect(start,oz,edge-start,garage.depth*scale);
        c.fillStyle='#606962';c.fillRect(x(l),z(0),x(r)-x(l),oz-z(0));
        c.fillStyle='#9fa9a1';c.fillRect(x(l)+4,z(0)+4,x(r)-x(l)-8,oz-z(0)-5);
        c.fillStyle='#46524d';c.font='bold 33px Microsoft JhengHei';c.fillText('電梯廳',560,248);
        c.strokeStyle='#676f69';c.lineWidth=3;
        for(const {x:u,z:v,length:d,width:w} of layout(f)){
          c.strokeRect(x(u-w/2),z(v-d/2),w*scale,d*scale);
        }
        c.fillStyle='#6b726a';
        for(let i=-2;i<=3;i++)for(const v of garage.columnZ){
          c.fillRect(x(garage.firstColumn+i*garage.columnPitch)-9,z(v)-9,18,18);
        }
        c.strokeStyle='#555c58';c.lineWidth=6;c.strokeRect(start,oz,edge-start,garage.depth*scale);
        const [a,k]=garage.aisles.map(z), end=x(garage.turn);
        c.beginPath();c.moveTo(start-36,k);c.lineTo(end,k);c.lineTo(end,a);c.lineTo(start-44,a);
        c.strokeStyle=accent;c.lineWidth=38;c.lineJoin='round';c.stroke();
        c.fillStyle='#f1eee1';c.font='bold 32px Microsoft JhengHei';
        c.fillText('← 往出口',194,a+11);c.fillText('入口 →',203,k+11);
        c.fillText('←',874,a+11);c.fillText('→',874,k+11);c.fillText('↑',end-17,(k+a)/2);
        c.fillStyle='#9e3427';c.beginPath();c.arc(x(l+.56),z(2.021),13,0,Math.PI*2);c.fill();
        c.font='bold 32px Microsoft JhengHei';c.fillText('您在此處',408,252);
        c.fillStyle='#253e38';c.font='bold 38px Microsoft JhengHei';
        c.fillText('請依箭頭方向行駛　車道請勿停放車輛',170,850);
      });
      const legend=print(1024,512,(c,w,h)=>{
        c.fillStyle=accent;c.fillRect(0,0,w,h);
        c.fillStyle='#edebd9';c.font='bold 295px Arial';c.fillText(floorLabel(f),44,342);
        c.fillRect(493,94,4,341);
        c.font='bold 74px Microsoft JhengHei';c.fillText(name,550,221);
        c.font='bold 49px Arial';c.fillText(en,553,317);
      });
      sheets.set(f,[drawing.map,legend.map]);
    }
    [map.map,floor.map]=sheets.get(f);
  };
}

export function basement(parent,ctx){
  const shared={accent:{value:new T.Color()}};
  const p=builder(parent);
  const m=concrete(shared);
  service(p,m);
  overhead(p,m);
  screen(p,fireGlass(ctx));
  const updateSigns=labels(p);
  const hardware=metal(shared);
  for(const mesh of p.flush())if(mesh.material.vertexColors)mesh.material=hardware;
  passageCeiling(parent);
  floorSurface(parent,ctx,shared);
  const updateGarage=parking(parent,ctx,shared);
  let current;
  return f=>{
    if(f===current)return;
    shared.accent.value.set(tenant(f).accent);
    updateGarage(f);
    updateSigns(f);
    current=f;
  };
}
