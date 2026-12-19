import * as T from 'three';
import { NIGHT } from './plan.js';
import { surfaceShader, surfaceUniforms, worldVertex } from './surfaces.js';
const z=NIGHT.glass;

// Low task lighting behind the closed storefront. The two rooms share
// one draw and receive light both from under the shelf and the arcade.
export function shopLight() {
  return new T.ShaderMaterial({
    uniforms:surfaceUniforms(),vertexColors:true,side:T.DoubleSide,
    vertexShader:worldVertex,
    fragmentShader:`
      ${surfaceShader}
      varying vec3 layer;
      void main() {
        vec3 p=world;
        vec3 N=normalize(norm);
        vec3 V=normalize(cameraPosition-p);
        float copy=step(0.,p.x);
        float storage=step(9.,p.x);
        float bay=mix(-16.2,5.4,copy)+storage*8.64;
        vec2 local=p.xy-vec2(bay,1.328);
        vec2 uv=p.xy+p.z*vec2(.77,.42);
        vec4 broad=texture2D(grain,uv*vec2(.033,.057))-.5;
        vec4 grainline=texture2D(grain,uv*vec2(.702,.042))-.5;
        vec4 dirt=texture2D(grain,uv*.822)-.5;
        vec3 paper=layer*(1.+.234*broad.x+.151*grainline.r+.173*dirt.b);
        vec3 white=vec3(1.,.724,.513);
        vec3 blue=vec3(.571,.776,1.213);
        // Project onto a 2.15 m fluorescent strip, using the nearest
        // point rather than a point source above the middle of the counter.
        vec3 source=vec3(mix(-16.016,4.742,copy),2.16,3.52);
        source.x+=clamp(p.x-source.x,-1.072,1.072);
        vec3 delta=source-p;
        vec3 L=normalize(delta);
        float distance2=dot(delta,delta);
        float ceiling=smoothstep(1.989,2.321,p.y);
        float incoming=sat(dot(N,normalize(vec3(-.319,.347,.98))));
        float key=sat(dot(N,L));
        float beam=(.404+1.221*key)/(1.+distance2*2.08);
        vec3 fluorescent=mix(vec3(.493,.621,.613),white,copy);
        vec3 natural=mix(white,blue,copy);
        vec3 illumination=fluorescent*beam*mix(1.19,1.731,copy);
        illumination*=1.-.62*ceiling;
        illumination+=vec3(.149,.127,.109)+natural*(.058+.328*incoming);
        float contact=smoothstep(.018,.272,min(1.966-abs(local.x),1.32-abs(local.y)));
        float shade=1.-smoothstep(1.172,1.276,p.y);
        float under=1.-smoothstep(.168,.432,local.x);
        illumination*=.418+.582*contact;
        illumination*=1.-.58*under*shade*copy;
        illumination*=.481+.519*smoothstep(.057,.773,p.y);
        float rear=1.-smoothstep(3.194,3.623,p.z);
        float shelf=abs(fract((p.y-1.077)/.351+.5)-.5);
        illumination*=1.-.332*rear*exp(-shelf*7.51);
        vec3 color=paper*illumination;
        vec3 R=reflect(-V,N);
        float gloss=pow(sat(dot(R,L)),20.);
        color+=white*gloss*.184/(1.+2.321*distance2);
        float window=pow(sat(dot(R,normalize(vec3(-.371,.12,.927)))),14.);
        color+=natural*.039*window*smoothstep(3.638,4.492,p.z);
        float light=1.-smoothstep(.042,.107,length(delta));
        color+=light*fluorescent*(.37+1.57*smoothstep(.327,.782,layer.x));
        color+=vec3(.0036,.0024,.0025)*smoothstep(.13,.672,p.y);
        float gap=1.-smoothstep(.002,.026,abs(mod(p.x-12.21,.059)-.027));
        float wash=atten((p.xy-vec2(12.878,1.856))*vec2(.941,.779));
        color+=storage*paper*vec3(.731,.523,.247)*(gap*wash*.637+.244);
        color*=1.-.31*rear*smoothstep(1.371,1.76,p.y);
        color=mix(color,layer,smoothstep(.865,1.44,max(max(layer.x,layer.y),layer.z)));
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  });
}

export function printRoom(b,x,glow,rand) {
  const width=3.917;
  // Compact copy counter closing for the night. A single task light
  // illuminates the rear shelf and silhouettes the rolls of paper.
  b.box(0x997552,x,1.312,z-1.713,width,2.623,.113);
  b.box(0x3b3032,x,.047,z-.876,width,.093,1.56);
  b.box(0x554139,x,2.487,z-.937,width,.263,1.697);
  for(const side of [-1,1]) b.box(0x513e31,x+side*1.949,1.326,z-.976,.097,2.652,1.782);
  b.box(0x675348,x-.75,.629,z-.572,2.059,1.151,.716);
  b.box(0xa38654,x-.761,1.231,z-.585,2.142,.075,.836);
  b.box(0x382f29,x-.756,1.189,z-.177,2.027,.048,.047);
  for(let j=0;j<12;j++)
    b.box(0x977457,x-1.694+j*.171,.683,z-.197,.018,.896,.083);
  b.box(0x5b5143,x-.721,1.721,z-1.468,2.354,.046,.375);
  glow.halo(x-.642,2.143,z-1.292,2.95,1.236,0xffc284,.194);
  b.box(0x222222,x-.11,1.459,z-.498,.429,.288,.057,0,.113);
  b.box(0x333233,x-.11,1.308,z-.488,.047,.167,.051);
  b.box(0x514842,x-.11,1.274,z-.488,.267,.024,.192);
  for(let k=0;k<9;k++) {
    const h=.256+rand()*.398;
    b.cylinder([0xcfb687,0x926751,0xcdbd97,0xb8694b][k%4],x-1.516+k*.086,1.278+h*.5,z-.478,.039,h,8);
    b.cylinder(0x5d503b,x-1.516+k*.086,1.278+h,z-.478,.022,.004,7);
  }
  for(let i=0;i<5;i++)
    b.box(i%2?0x9d895b:0xbfaf8e,x-.55,1.293+i*.043,z-.514,.309,.039,.231,rand()*.169);
  const xc=x+1.322;
  b.box(0x8d8578,xc,.607,z-1.07,.725,1.042,.668);
  b.box(0x343033,xc,1.078,z-1.039,.689,.237,.676);
  b.box(0xa69e8a,xc,1.216,z-1.061,.736,.084,.772);
  b.box(0xa29884,xc,1.317,z-1.061,.679,.141,.728);
  b.box(0x2d2c32,xc+.067,1.214,z-.63,.231,.122,.207,0,-.343);
  for(let i=0;i<3;i++){
    b.box(0xa79d8c,xc,.258+i*.214,z-.723,.636,.188,.091);
    b.box(0x373233,xc,.277+i*.214,z-.667,.244,.059,.028);
  }
  for(let i=0;i<3;i++) {
    const xx=x-.992+i*.353;
    b.box(0x9a785f,xx,1.765,z-1.627,.301,.417,.016);
    for(let k=0;k<6;++k)b.box(0x614133,xx,1.674+k*.036,z-1.613,.237-.022*(k%2),.008,.003);
  }
  // Paper reams by weight on the rear shelf. The broken horizontal
  // bands are the coloured flaps of their wrappers.
  const paper=[0xd1c9b6,0xd5c7aa,0xe7d7bb,0xb3b3a1,0xcfc5ad];
  const cuffs=[0x997549,0x865e4b,0x40656b,0x827568,0x526784];
  for(let j=0;j<8;j++) {
    const xx=x-1.653+j*.274;
    for(let k=0;k<2+(j%3?1:0);k++) {
      const at=1.763+.046*k;
      const off=rand()*.023;
      b.box(paper[j%5],xx,at,z-1.45+off,.265,.044,.283);
      b.box(cuffs[j%5],xx+.04,at,z-1.307+off,.111,.038,.006);
      b.box(paper[j%5],xx+.051,at,z-1.302+off,.042,.024,.003);
    }
  }
  b.box(0x483e39,x-.665,2.196,z-1.358,2.229,.057,.119);
  b.box(0x79634a,x-.675,2.172,z-1.319,2.211,.042,.031);
  b.box(new T.Color(2.348,1.829,1.173),x-.661,2.146,z-1.34,2.163,.019,.061);
  for(let j=0;j<8;j++) {
    const xx=x-1.665+j*.242, yy=1.15+rand()*.19;
    b.box(cuffs[(j+2)%5],xx,yy,z-1.427,.214,.37,.357);
    b.box(0xcac1ad,xx-.019,yy+.039,z-1.247,.108,.114,.007);
    b.box(0x302924,xx-.013,yy-.097,z-1.247,.068,.025,.007);
  }
  // The back of a small monitor, a tally pad and a pair of wire in-trays.
  for(const s of [-1,1])b.box(0x373337,x-.546+s*.162,1.385,z-.351,.013,.234,.015);
  b.box(0x3c3737,x-.107,1.464,z-.453,.39,.256,.026,0,.113);
  for(let k=0;k<8;k++)
    b.box(0x211e23,x-.167+k*.017,1.544,z-.424,.011,.029,.008,0,.113);
  b.box(0xa08f77,x-.111,1.403,z-.433,.069,.031,.006,0,.113);
  b.box(0x3b3330,x-.258,1.289,z-.262,.124,.039,.138,0,.114,-.013);
  b.box(0xd0c5ae,x-.26,1.315,z-.253,.116,.012,.131,0,.114,-.013);
  for(let k=0;k<4;k++)b.box(0x816449,x-.258,1.319,z-.204-.02*k,.09,.002,.006);
  b.box(0x454140,x-.543,1.287,z-.727,.303,.036,.151,.059);
  for(let j=0;j<2;j++) {
    const at=1.529+j*.092;
    b.box(0x493f37,x-.546,at,z-.477,.35,.014,.268);
    for(const s of [-1,1])b.rod(0x4b4742,[x-.546+s*.162,at-.099,z-.378],[x-.546+s*.162,at,z-.348],.006,5);
    b.box(paper[j],x-.536,at+.026,z-.449,.294,.035,.216,j*.102);
  }
  for(const s of [-1,1]) {
    const bend=[x-.097+s*.077,1.299,z-.336];
    b.rod(0x25252b,[x-.11,1.422,z-.426],bend,.004,5);
    b.rod(0x25252b,bend,[x-.097+s*.094,1.261,z-.331],.004,5);
    b.box(0x29272a,x-.743+s*1.042,.114,z-.561,.016,.104,.691);
  }
  // Copier vents, lid, curved feed tray, small display and guide marks.
  b.box(0x28262a,xc,.966,z-.72,.601,.153,.063);
  b.box(0x7f7668,xc,.899,z-.612,.559,.015,.208,0,-.193);
  b.box(0xccc4ab,xc+.037,.918,z-.634,.34,.013,.194,-.028,-.193);
  b.box(0x312e2e,xc-.016,1.381,z-1.041,.622,.032,.654);
  b.box(0x837d72,xc-.059,1.417,z-1.144,.48,.054,.419,.008);
  b.box(0x55514b,xc-.066,1.439,z-1.121,.257,.041,.389,.008);
  for(const s of [-1,1]) {
    b.box(0x928775,xc-.066+s*.119,1.483,z-1.129,.017,.068,.249);
    b.box(0x625d54,xc+s*.32,1.139,z-.643,.016,.114,.132);
  }
  b.box(0x313136,xc+.054,1.219,z-.524,.128,.079,.019,0,-.343);
  b.box(0x2d5357,xc+.052,1.223,z-.513,.104,.056,.009,0,-.343);
  b.box(0x749b86,xc+.059,1.241,z-.512,.071,.006,.008,0,-.343);
  for(let k=0;k<8;k++)
    b.box(0x373536,xc-.213+.021*k,1.171,z-.671,.013,.052,.009);
  for(let k=0;k<5;k++)
    b.box(0x312d2c,xc+.363,.532+.018*k,z-1.031,.007,.008,.304);
  b.box(0xa9754f,xc-.217,.272,z-.672,.073,.027,.023);
  b.box(0xa39a88,xc-.187,.696,z-.674,.119,.067,.026);
  for(let j=0;j<3;j++) {
    b.box(0x625752,xc,.244+.214*j,z-.646,.216,.024,.017);
    b.box(0xc4b595,xc+.217,.246+.214*j,z-.676,.049,.031,.014);
  }
  // A narrow open cabinet for stationery. Binders are intentionally
  // shelved in mixed order with one or two gaps.
  const shelf=x+1.259;
  b.box(0x45392e,shelf,1.83,z-1.594,1.23,.682,.144);
  for(const side of [-1,1]) {
    b.box(0x675347,shelf+side*.616,1.83,z-1.444,.031,.689,.341);
    b.box(0x7f6d59,shelf,1.83+side*.327,z-1.444,1.227,.034,.341);
  }
  b.box(0x937759,shelf,1.832,z-1.442,1.227,.029,.341);
  for(let index=0;index<18;index++) {
    const d=rand(),k=index%10;
    if(k===7)continue;
    const xx=shelf-.541+k*.117;
    const upper=index>=10;
    const yy=upper?1.855:1.526, ht=.206+d*.056;
    b.box(cuffs[(index+Math.floor(d*6))%5],xx,yy+ht*.5,z-1.412,.096,ht,.236);
    b.box(paper[k%5],xx,yy+ht*.66,z-1.291,.077,.072,.008);
    b.box(0x2c2a29,xx+.003,yy+.034,z-1.291,.024,.02,.009);
  }
}


// Shelves to the left of the service entrance. Only their right end is
// easily seen from the path. The far partition closes the oblique view.
export function dispatchRoom(b,x,glow) {
  b.box(0x524d43,x,1.332,z-1.765,3.952,2.664,.106);
  b.box(0x313238,x,.048,z-.911,3.95,.093,1.706);
  b.box(0x383838,x,2.436,z-.945,3.949,.277,1.816);
  for(const sign of [-1,1])b.box(0x353536,x+1.928*sign,1.338,z-.911,.099,2.664,1.721);
  b.box(0x4b4e49,x+.172,2.18,z-1.326,2.212,.091,.138);
  b.box(new T.Color(1.02,1.387,1.262),x+.169,2.128,z-1.308,2.109,.024,.103);
  glow.halo(x+.164,2.135,z-1.231,2.891,1.13,0xbfffee,.137);
  const parcels=[0x997555,0xb49169,0x937853,0x79634d,0xb5a182];
  for(let i=0;i<4;i++) {
    const sx=x-1.72+i*1.141;
    b.box(0x363833,sx,1.11,z-1.221,.054,2.081,.061);
    b.box(0x4f5551,sx,1.11,z-1.667,.054,2.081,.061);
    for(let k=0;k<6;k++)b.box(0x242522,sx,.353+k*.287,z-1.187,.017,.054,.01);
  }
  for(let j=0;j<5;j++) {
    const y=.178+j*.381;
    b.box(0x666b64,x-.006,y,z-1.454,3.427,.04,.471);
    b.box(0x42433b,x-.006,y-.012,z-1.212,3.427,.052,.021);
    for(let i=0;i<9;i++) {
      if((j*5+i)%7===0)continue;
      const insert=(j*211+i*923)%5;
      const h=.166+.035*insert,dx=.344-.016*insert;
      const xx=x-1.34+i*.342+Math.floor(i/3)*.106-.105;
      b.box(parcels[insert],xx,y+.021+.5*h,z-1.432,dx,h,.362);
      b.box(0x75644b,xx+.024,y+.021+.5*h,z-1.248,.045,h,.007);
      b.box(0xc6bba4,xx-.06,y+.038+.56*h,z-1.246,.119,.083,.012);
      b.box(0x655645,xx-.071,y+.049+.56*h,z-1.239,.073,.022,.006);
    }
  }
  // Counter and scratch plate, a low weighing platform, angled display.
  const cx=x+.792;
  b.box(0x675346,cx,.573,z-.617,1.979,.957,.763);
  b.box(0x493b32,cx,.584,z-.216,1.939,.871,.052);
  b.box(0x897760,cx,1.063,z-.611,2.083,.076,.869);
  b.box(0x343533,cx+.433,1.153,z-.456,.461,.102,.357);
  b.box(0x808685,cx+.433,1.216,z-.456,.432,.027,.328);
  b.box(0x293138,cx+.433,1.152,z-.274,.199,.059,.026,0,-.31);
  b.box(0x4c6b69,cx+.433,1.157,z-.261,.15,.037,.009,0,-.31);
  b.box(0xbdaa89,cx-.228,1.24,z-.521,.418,.28,.369,.029);
  b.box(0x916a46,cx-.231,1.241,z-.338,.049,.281,.015,.029);
  b.box(0x916a46,cx-.231,1.381,z-.521,.049,.008,.376,.029);
  b.box(0xdad1b6,cx-.307,1.284,z-.329,.121,.096,.012);
  b.box(0x665848,cx-.311,1.304,z-.321,.095,.022,.008);
  for(let j=0;j<5;j++)b.box(j%2?0x988058:0x897051,cx-.693,1.123+j*.042,z-.478,.343,.039,.271,.063*(j%3));
}

export function archiveRoom(b,x) {
  b.box(0x625542,x,1.342,z-1.297,3.949,2.687,.176);
  b.box(0x332f2a,x,.063,z-.63,3.945,.126,1.135);
  for(const sign of [-1,1])b.box(0x393530,x+1.94*sign,1.325,z-.632,.093,2.643,1.171);
  b.box(0x2a2c2e,x,.694,z-.751,3.779,1.202,.899);
  b.box(0x71634b,x,1.321,z-.749,3.81,.071,.914);
  for(let j=0;j<5;j++) {
    const cx=x+(j-2)*.726;
    b.box(0x62523f,cx,.697,z-.273,.703,1.132,.071);
    b.box(0x332e27,cx,1.061,z-.218,.232,.034,.041);
    b.box(0x80694d,cx-.321,1.974,z-.873,.036,1.249,.382);
    for(let h=0;h<4;h++) {
      const yy=1.413+h*.302;
      b.box(0x6c5743,cx+.023,yy,z-.891,.704,.044,.381);
      if(h===3)continue;
      for(let k=0;k<5;k++) {
        if((k+j+h)%7===0)continue;
        b.box((k+h)%2?0x63584e:0x504b4b,cx-.227+.121*k,yy+.148,z-.873,.108,.251,.226);
        b.box(0x958369,cx-.227+.121*k,yy+.19,z-.754,.087,.067,.011);
      }
    }
  }
  b.box(0x71634b,x,2.411,z-.773,3.774,.104,.697);
  b.box(0x46403b,x,2.506,z-.393,3.794,.18,.16);
  for(let j=0;j<62;j++){
    if(j>18&&j<26)continue;
    const len=1.084+.003*Math.sin(j*.912);
    const xx=x+(j-30.5)*.059;
    const yaw=-.457+.075*Math.sin(j*.911)+(j>16&&j<27?.091:0);
    b.box(0x88746a,xx,2.362-.5*len,z-.396,.062,len,.013,yaw);
    b.box(0x9b8066,xx,2.369-len,z-.394,.064,.014,.019,yaw);
  }
}