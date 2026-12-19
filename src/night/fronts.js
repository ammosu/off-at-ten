import * as T from 'three';
import { Batch,seedRandom } from './batch.js';
import { NIGHT as n } from './plan.js';
import { Lettering } from './lettering.js';
import { printRoom, shopLight, dispatchRoom, archiveRoom } from './stock.js';
import { Pools } from './pools.js';
import { surfaceShader, surfaceUniforms, worldVertex } from './surfaces.js';

// The shopfronts are in the same plane as the open lobby doors. They can
// share the real view of the passing traffic reflected in those doors.
const z=n.glass;
function panes(ctx) {
  return new T.ShaderMaterial({
    uniforms:surfaceUniforms(ctx.glass),vertexShader:worldVertex,
    transparent:true,depthWrite:false,
    fragmentShader:`
      ${surfaceShader}
      void main(){
        vec3 v=normalize(cameraPosition-world);
        vec2 p=world.xy;
        vec4 mottled=texture2D(grain,p*.033)-.5;
        vec4 smear=texture2D(grain,p*vec2(.21,.041))-.5;
        vec4 dust=texture2D(grain,p*.967)-.5;
        float stain=smoothstep(.021,.26,smear.r*.47+mottled.b*.55+dust.g*.19);
        vec2 offset=.00137*mottled.rg+.00083*smear.rg;
        float fry=pow(1.-abs(v.z),4.);
        float frosting=smoothstep(1.115,1.119,p.y)*(1.-smoothstep(1.173,1.177,p.y));
        frosting+=smoothstep(1.087,1.089,p.y)*(1.-smoothstep(1.095,1.097,p.y));
        vec3 analytic=mix(vec3(.023,.017,.028),vec3(.031,.037,.042),smoothstep(.34,2.74,p.y));
        analytic+=vec3(.074,.067,.04)*pow(sat(dot(v,normalize(vec3(.61,.37,.52)))),11.);
        vec3 sky=reflected(offset,.886+stain+frosting,analytic);
        vec3 hue=mix(vec3(.212,.264,.267),vec3(.196,.163,.151),step(.0,p.x));
        float booth=smoothstep(3.126,3.481,p.x)*(1.-smoothstep(7.334,7.689,p.x));
        float centre=1.-smoothstep(.537,1.951,abs(p.x-5.4));
        float contact=exp(-min(abs(p.y-.195),abs(p.y-2.576))*8.6);
        vec3 base=sky*(.906-.112*booth)+hue*(.063+.063*stain);
        base*=1.-.18*contact;
        base*=.931+.069*smear.x+.041*dust.z;
        base+=frosting*vec3(.14,.157,.148);
        float strength=.439+.259*fry+.064*stain+.158*frosting;
        strength-=booth*(.109+.042*centre);
        gl_FragColor=vec4(base,strength);
        #include <colorspace_fragment>
      }`
  });
}

function rollingPaint() {
  return new T.ShaderMaterial({
    uniforms:surfaceUniforms(),vertexColors:true,side:T.DoubleSide,vertexShader:worldVertex,
    fragmentShader:`
      ${surfaceShader}
      varying vec3 layer;
      void main() {
        vec3 v=normalize(cameraPosition-world), n=normalize(norm);
        vec2 p=world.xy;
        vec4 stain=texture2D(grain,p*vec2(.013,.08))-.5;
        vec4 brush=texture2D(grain,p*vec2(.031,1.231))-.5;
        vec4 smear=texture2D(grain,p*vec2(.177,.006))-.5;
        float facing=1.-sat(dot(n,v));
        float dirt=smoothstep(.153,.447,stain.r*.7+smear.g*.512+brush.b*.598);
        float scuff=smoothstep(.277,.43,brush.r*.607+brush.g*.393);
        float bay=mod(p.x+${-n.minX},4.32);
        float d=min(bay,4.32-bay);
        float plate=smoothstep(.02,.38,d)*smoothstep(.0,.257,p.y)*(1.-smoothstep(2.51,2.73,p.y));
        float coarse=fract((p.y+.043)/.072);
        float rib=.688+.312*smoothstep(.046,.839,coarse);
        rib=mix(rib,.89,smoothstep(.016,.041,fwidth(p.y)));
        float glaze=sat(dot(normalize(vec3(.68,.151,.782)),reflect(-v,n)));
        float broad=atten((p-vec2(-6.983,2.21))*vec2(.596,.811));
        float corner=atten((p-vec2(9.891,1.978))*vec2(.731,.437));
        vec3 light=vec3(.58,.582,.591)+vec3(.59,.645,.724)*broad+vec3(.632,.452,.244)*corner;
        vec3 paint=layer*light*rib*(.81+.19*plate);
        paint*=.86+.171*stain.r+.105*smear.g+.208*brush.g-.26*dirt;
        paint+=.012*glaze+.006*scuff+.016*facing;
        paint+=vec3(.011,.008,.004)*smoothstep(.741,.981,coarse);
        float gate=1.-step(-5.39,p.x);
        float outside=smoothstep(9.21,14.48,abs(p.x));
        float notch=mod(p.x+5.4,4.32)-2.16;
        float seam=1.-smoothstep(.0,.067,1.913-abs(notch));
        float mm=abs(fract(coarse+.5)-.5);
        float aa=max(.005,fwidth(p.y)*6.94);
        float channel=min(.019/aa,sat((aa+.019-mm)/(2.*aa)));
        float bar=1.-smoothstep(.076,.172,abs(coarse-.759));
        vec3 r=reflect(-v,n);
        float end=smoothstep(1.286,1.891,abs(notch));
        float line=sin(p.x*17.75+stain.g*.533);
        float dent=atten((p-vec2(-7.684,.659))*vec2(3.111,9.041));
        float vane=smoothstep(.154,.84,coarse)-.5;
        float bent=r.x+.101*stain.b+.029*smear.g+.371*dent;
        float beam=pow(sat(dot(r,normalize(vec3(.041,.77,.791)))),5.);
        float gold=exp(-abs(bent-.381-.047*line)*6.84);
        float silver=exp(-abs(bent+.817)*6.19);
        float glint=pow(sat(dot(r,normalize(vec3(.321,.435,.781)))),21.);
        float lip=(.476+.711*bar+.591*vane)*max(0.,1.-aa*2.1);
        float film=texture2D(grain,p*vec2(.173,.006)).b;
        float puddle=smoothstep(.394,.859,film+.39*stain.r);
        float weather=exp(-p.y*3.62)*(.617+.88*puddle);
        float flake=smoothstep(.221,.448,smear.x*.573+.581*brush.g);
        float rub=exp(-abs(abs(notch)-1.842)*26.);
        float run=exp(-abs(abs(notch)-1.779+.021*stain.y)*44.);
        float crown=1.-smoothstep(2.171,2.65,p.y);
        paint*=.671+.319*plate;
        paint*=1.-.411*seam-.188*end-.314*weather-.291*channel;
        paint*=.546+.454*crown;
        paint*=1.-.25*run*(.48+.87*puddle);
        paint+=vec3(.019,.012,.009)*weather*line;
        paint+=vec3(.034,.026,.019)*rub*(.671+flake);
        paint+=vec3(.036,.021,.011)*run*flake;
        vec3 pool=vec3(.091,.068,.035)*gold+vec3(.025,.043,.069)*silver;
        pool+=vec3(.039,.028,.017)*beam+vec3(.046,.041,.026)*glint;
        paint+=pool*(.213+.379*lip)*(.813+.412*film)*(.83+.17*crown);
        paint*=1.-.113*outside;
        float wheel=length((p-vec2(-8.331,.341))*vec2(4.341,5.372));
        float damage=exp(-abs(wheel-1.)*14.19)*smoothstep(.408,.778,film);
        paint*=1.-.138*damage-.207*dent;
        paint+=vec3(.018,.014,.009)*dent*smoothstep(.647,.791,film+smear.g*.219);
        vec2 kit=abs(p-vec2(-9.661,1.211))-vec2(.089,.139);
        paint*=1.-.516*exp(-length(max(vec2(0.),kit))*21.);
        paint*=mix(vec3(1.035,1.,.956),vec3(.912,.989,1.031),gate);
        gl_FragColor=vec4(max(paint,vec3(.001)),1.);
        #include <colorspace_fragment>
      }`
  });
}

function rollDoor(b,metal,shutter,x,post,i) {
  const y=1.336;
  const palette=post?[0x635e5a,0x736a63,0x615e5c]:[0x4e4c49,0x5d5953,0x635c56];
  const paint=palette[i%3];
  b.box(0x332c2c,x,y,z-.071,3.884,2.675,.041);
  for(let j=0;j<37;j++){
    const yy=.05+j*.072;
    shutter.box(paint,x,yy,z-.033,3.873,.069,.03,0,.137);
  }
  b.box(0x241f22,x,.018,z-.014,3.925,.036,.075);
  metal.box(0x766859,x,.085,z-.012,3.932,.133,.068);
  metal.box(0xb9a890,x,.152,z+.014,3.91,.008,.038);
  for(const side of [-1,1]) {
    const xx=x+side*1.956;
    metal.box(0x766b62,xx,y,z-.004,.059,2.671,.111);
    b.box(0x413831,xx-side*.031,y,z+.026,.011,2.665,.034);
    for(let k=0;k<6;k++)
      b.cylinder(0x4b413a,xx,.219+.45*k,z+.056,.005,.012,6,Math.PI/2);
    b.box(0x231f26,x+.863*side,.096,z+.031,.181,.033,.015);
    metal.box(0x9f9270,x+.863*side,.087,z+.039,.147,.018,.027);
  }
  if(post) {
    // Two staggered rows of perforations in the upper laths and a key switch.
    for(let j=0;j<2;++j)for(let k=0;k<24;++k) {
      const xx=x+(k-11.5)*.144+.03*j;
      b.box(0x2e2928,xx,2.216+j*.072,z-.012,.081,.016,.012);
    }
    // A small key switch, optical warning above it, and protective
    // stainless guards. The fixed return carries the cable into the head.
    const key=x-2.061;
    for(const side of [-1,1]){
      b.box(0x403b37,key+side*.064,1.957,z+.069,.011,1.459,.014);
      metal.box(0x766958,key+side*.058,1.957,z+.079,.006,1.458,.007);
      b.box(0x453e32,key+side*.058,1.21,z+.073,.009,.286,.027);
    }
    metal.box(0x8b8071,key,1.211,z+.068,.131,.286,.032);
    b.box(0x312e2b,key,1.212,z+.085,.104,.239,.014);
    metal.box(0x777268,key,1.188,z+.092,.091,.127,.007);
    b.cylinder(0x343333,key,1.192,z+.097,.031,.008,14,Math.PI/2);
    metal.cylinder(0xb0ae9b,key,1.192,z+.101,.024,.009,14,Math.PI/2);
    b.box(0x312728,key-.002,1.192,z+.106,.004,.031,.003);
    b.cylinder(0x973d31,key,1.282,z+.093,.018,.009,12,Math.PI/2);
    b.oval(0xf95941,key,1.282,z+.099,.026,.024,.013);
    for(const dx of [-.044,.044])for(const dy of [-.128,.128]) {
      b.cylinder(0x60564a,key+dx,1.211+dy,z+.085,.005,.007,8,Math.PI/2);
      b.box(0x342f27,key+dx,1.211+dy,z+.089,.006,.001,.002,0,0,-.471);
    }
    b.box(0x463f31,key,2.538,z+.073,.112,.162,.038);
    metal.box(0x856d52,key,2.527,z+.081,.105,.149,.033);
    b.cylinder(0x54332a,key,2.521,z+.098,.041,.009,16,Math.PI/2);
    b.oval(0xcd6544,key,2.521,z+.102,.069,.076,.022);
    for(let k=-2;k<=2;k++)
      b.box(0x674332,key+k*.016,2.522,z+.112,.003,.084,.004);
    for(const dx of [-.714,.714]) {
      metal.box(0x635644,x+dx,2.767,z+.013,.163,.017,.113);
      b.box(0x7b6c59,x+dx,2.801,z+.012,.133,.058,.081);
      b.box(0xeac582,x+dx,2.756,z+.013,.137,.009,.089);
    }
  }
  b.box(0x453733,x,2.94,z-.049,3.912,.456,.063);
}

function grille(b,x,seed) {
  const y=1.28;
  b.box(0x27242a,x,y,z-.592,3.922,2.56,.135);
  for(let j=0;j<3;j++){
    const xx=x+(j-1)*1.269;
    b.box(j%2?0x322d2b:0x383533,xx,y,z-.481,1.227,2.547,.08);
    for(let k=0;k<24;k++){
      const col=k%7===0?0x544a40:0x473f3d;
      b.box(col,xx,2.455-k*.09,z-.397,1.216,.072,.036,0,.242);
    }
    if(seed>.56)b.box(0x282730,xx,1.571,z-.301,.017,1.71,.039);
  }
  b.box(0x393533,x,.137,z-.334,3.917,.274,.626);
}

function slidingDoor(b,metal,fronts,x) {
  const w=3.902,h=2.644;
  const l=x-w*.5,r=x+w*.5;
  fronts.quad(0xffffff,[l,.05,z],[r,.05,z],[r,h,z],[l,h,z]);
  b.box(0x322d2d,x,2.936,z-.061,3.99,.467,.116);
  metal.box(0x84776c,x,2.638,z-.012,3.949,.123,.092);
  b.box(0x282626,x,2.553,z-.013,3.949,.019,.074);
  for(let i=0;i<=3;i++) {
    const xx=x+(i-1.5)*1.286;
    b.box(0x2f2928,xx,1.318,z-.006,.049,2.636,.083);
    metal.box(0x948b80,xx,1.32,z+.016,.038,2.621,.077);
    b.box(0x252526,xx+.031,1.321,z+.021,.006,2.649,.018);
  }
  for(const s of [-1,1]) {
    const xx=x+.642+s*.114;
    metal.cylinder(0xbcb4a9,xx,1.19,z+.082,.016,.697);
    for(const dy of [-.257,.257]) {
      metal.cylinder(0x999385,xx,1.19+dy,z+.051,.013,.062,8,Math.PI/2);
      metal.cylinder(0x938478,xx,1.19+dy,z+.024,.03,.017,10,Math.PI/2);
    }
    b.box(0x413c35,xx,.654,z+.019,.047,.117,.029);
    metal.cylinder(0xb4a179,xx,.655,z+.039,.018,.017,10,Math.PI/2);
    b.box(0x222126,xx,.655,z+.049,.004,.026,.003);
  }
  b.box(0x211e1c,x,.022,z-.016,3.953,.032,.117);
  metal.box(0x9c9087,x,.094,z+.006,3.933,.117,.054);
  b.box(0x54453d,x,.098,z+.038,3.804,.007,.012);
}

function trim(b,metal,x,side) {
  const xx=x+side*2.046;
  b.box(0x3a302d,x+side*2.16,n.arcadeH*.5,z-.452,.496,n.arcadeH,.943);
  metal.box(0x766f68,xx,n.arcadeH*.5,z+.005,.144,n.arcadeH,.113);
  b.box(0x3e3932,xx-.056,n.arcadeH*.5,z+.064,.006,n.arcadeH,.006);
  b.box(0x292729,xx,.037,z+.016,.193,.073,.139);
  metal.box(0x9c9181,xx,.094,z+.017,.174,.039,.138);
}

export function alongArcade(parent,ctx,b,metal) {
  const rand=seedRandom(5885),paint=new Batch(true),glow=new Pools(true);
  const room=new Batch(true,true);
  const labels=new Lettering(1024,512),windows=panes(ctx);
  const shut=labels.label('休　息　中',163,52,'#c6ba95','#7b3f2c',.638);
  const push=labels.label('推',46,65,'#908479','#e6ddd1',.642);
  const pull=labels.label('拉',46,65,'#92847a','#e6ddd1',.642);
  const noParking=labels.label('出  入  口     請 勿 停 車',371,73,'#765943','#e0d3aa',.561);
  const print=labels.label('影  印     ・     裝  訂',327,66,'#4d392d','#e2cca4',.609);
  const dispatch=labels.label('收　件　處',251,69,'#332f31','#b7ab9b',.569);
  const poster=labels.print(177,241,(c,W,H)=>{
    c.fillStyle='#cfc2a0';c.fillRect(0,0,W,H);
    c.fillStyle='#a34726';c.fillRect(6,9,W-12,43);
    c.font='bold 23px "Microsoft JhengHei", sans-serif';c.fillStyle='#fff1c8';c.fillText('裝 訂 服 務',29,39);
    c.fillStyle='#574032';c.font='16px "Microsoft JhengHei", sans-serif';c.fillText('影印 ・ 彩色輸出',21,79);
    c.fillText('少量印刷亦可',26,111);
    c.fillStyle='#674a36';c.fillRect(19,121,W-38,1);c.fillRect(19,182,W-38,1);
    c.fillStyle='#7f4a3a';c.fillRect(19,142,37,27);c.fillRect(65,142,37,27);c.fillRect(111,142,37,27);
    c.fillStyle='#bd9942';c.fillRect(23,137,37,27);c.fillRect(69,137,37,27);c.fillRect(115,137,37,27);
    c.fillStyle='#694b34';c.fillText('歡 迎 洽 詢',42,215);
  });
  const records=labels.label('文　件　服　務',256,61,'#514435','#c6af85',.611);
  const filing=labels.label('夜 間 休 息',143,59,'#bcac89','#6d3d33',.536);
  const gate=labels.label('車道',73,51,'#444448','#b5b3a1',.597);
  const warning=labels.print(109,156,(c,W,H)=>{
    c.fillStyle='#ad9c78';c.fillRect(0,0,W,H);
    c.fillStyle='#913a26';c.fillRect(4,4,W-8,H-8);
    c.fillStyle='#dcc9a1';c.font='600 17px "Microsoft JhengHei",sans-serif';c.textAlign='center';
    c.fillText('注意',55,101);c.fillText('車輛進出',55,131);
    c.lineWidth=5;c.strokeStyle='#e0c1a1';c.beginPath();c.arc(55,43,27,0,6.29);c.stroke();
    c.fillStyle='#e1c8a3';c.font='bold 38px Arial,sans-serif';c.fillText('!',55,57);
  });
  const tintPlate=labels.label('裝 卸 區',222,66,'#3c3938','#b9b6a8',.571);
  const service=labels.label('裝 卸 請 走 側 門',248,69,'#534239','#b3a481',.491);
  for(const sign of [1,-1]) {
    const x0=sign===1?n.maxX:n.minX,fronts=new Batch(true);
    b.box(0x4a423c,x0+sign*.117,n.arcadeH*.5,z-.431,.229,n.arcadeH,.873);
    metal.box(0x827468,x0+sign*.092,n.arcadeH*.5,z+.017,.184,n.arcadeH,.047);
    b.box(0x26242a,x0+sign*19.255,2.014,n.glass-2.42,38.5,4.027,.58);
    b.box(0x3e3532,x0+sign*19.255,3.213,n.glass-.031,38.5,.243,.124);
    b.box(0x292326,x0+sign*19.255,2.701,n.glass-.127,38.5,.458,.159);
    b.box(0x38332e,x0+sign*19.255,.033,n.glass-.23,38.5,.066,.424);
    for(let i=0;i<9;++i) {
      const x=x0+sign*(2.16+i*4.32);
      trim(b,metal,x,sign);
      if((i+1+sign)%3===0 || (sign===-1&&i===1)) {
        rollDoor(b,metal,paint,x,i===0,i);
        if(i===0){
          noParking(x,2.94,z-.009,1.87,.375);
          warning(x-2.061,1.569,z+.091,.127,.181);
          b.box(0x4f392f,x-2.061,1.569,z+.082,.131,.187,.016);
          gate(x-2.061,2.383,z+.087,.111,.077);
          b.box(0x343333,x-2.061,2.383,z+.074,.114,.08,.023);
        }
        if(i===1&&sign===-1)tintPlate(x,2.939,z+.007,1.07,.316);
        if(i===1&&sign===1)service(x,2.938,z+.005,.899,.25);
        continue;
      }
      if(i===0){
        printRoom(room,x,glow,rand);
        print(x,2.947,z+.005,1.952,.397);
        poster(x-1.213,1.585,z+.004,.342,.466);
        shut(x+.18,1.442,z+.009,.312,.095);
        b.rod(0x918066,[x+.179,1.636,z+.008],[x+.056,1.474,z+.01],.002,4);
        b.rod(0x918066,[x+.179,1.636,z+.008],[x+.306,1.474,z+.01],.002,4);
      } else {
        if(i===2) {
          if(sign===-1)dispatchRoom(room,x,glow);
          else archiveRoom(room,x);
        } else grille(b,x,rand());
        if(i===2&&sign===1) {
          records(x,2.948,z+.005,1.432,.343);
          filing(x-.979,1.532,z+.005,.315,.144);
          b.box(0x4e4539,x-.979,1.533,z-.004,.328,.154,.014);
        }
        if(i===2&&sign===-1) {
          dispatch(x,2.944,z+.004,1.298,.351);
          shut(x-.535,1.473,z+.007,.309,.098);
        }
      }
      slidingDoor(b,metal,fronts,x);
      if(i<4) {
        push(x+.521,1.645,z+.006,.048,.078);
        pull(x+.769,1.645,z+.006,.048,.078);
      }
    }
    const mesh=fronts.mesh(parent,'1F / Recessed arcade shops',windows);
    mesh.userData.glass=true;
  }
  room.mesh(parent,'1F / Copy, dispatch and records counters',shopLight());
  paint.mesh(parent,'1F / Painted roll doors',rollingPaint());
  labels.finish(parent,'1F / Neighbouring shops');
  glow.finish(parent,'1F / Task light');
}