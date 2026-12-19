import * as T from 'three';
import { alloy, lens, smoked, paint, amber, shell } from './bodywork.js';

const trim=0x211f26,jet=0x13121a,quarter=Math.PI/2;
const marker=new T.Color(1.67,.39,.013);

function lamp(b,tint,x,y,z,w,h,depth,ry=0,rx=.24) {
  // A rectangular lens with bevelled corners and a thin rubber surround.
  const end=depth*.5;
  const pt=(u,v,d)=>{
    const X=u*w*.5,Y=v*h*.5,Z=d*end;
    const c=Math.cos(rx),s=Math.sin(rx);
    const v1=Y*c-Z*s,v2=Y*s+Z*c;
    return [x+X*Math.cos(ry)+v2*Math.sin(ry),y+v1,z+v2*Math.cos(ry)-X*Math.sin(ry)];
  };
  const ring=[[1,.49],[.74,1],[-.74,1],[-1,.49],[-1,-.49],[-.74,-1],[.74,-1],[1,-.49]];
  for(let i=0;i<8;i++) {
    const [u,v]=ring[i],[a,c]=ring[(i+1)%8];
    b.quad(trim,pt(a,c,1),pt(u,v,1),pt(u,v,-.39),pt(a,c,-.39));
    b.quad(alloy,pt(a,c,-.39),pt(u,v,-.39),pt(.89*u,.87*v,-.83),pt(.89*a,.87*c,-.83));
    b.triangle(tint,pt(.89*a,.87*c,-.83),pt(.89*u,.87*v,-.83),pt(0,0,-1));
  }
}

// Curved sheet-metal leg shields found on the upright step-throughs.
// The smaller white one has two individual projectors instead of a bar.
export function roundShield(b,style,detail) {
  const twin=style==='twin', square=style==='box'||style==='courier';
  const narrow=square?.193:twin?.213:.218;
  const tall=twin?.873:square?.792:.873;
  const shield=shell(b,paint,'y',[
    [.177,-.184,.157,.062,.481],[.228,-.316,.172,.093,.512],
    [.349,-.452,.168,.054,.626],[twin?.445:.502,-.528,narrow*.926,.127,.566],
    [.624,-.562,narrow,.126,.589],[.706,twin?-.549:-.531,narrow*.989,.134,.658],
    [tall-.068,twin?-.512:-.449,narrow*.956,.139,.761],[tall-.022,twin?-.457:-.402,narrow*.838,.111,.812],
    [tall,-.401,narrow*.624,.074,.797]
  ],14);
  if(twin) {
    for(const s of [-1,1]) {
      const x=s*.082;
      b.oval(paint,x,.768,-.646,.142,.149,.063,0,.236,0,12,5);
      b.cylinder(0x9b8a67,x,.773,-.663,.049,.024,14,quarter+.205);
      b.cylinder(0x2a2828,x,.776,-.674,.045,.024,14,quarter+.205);
      b.oval(smoked,x,.781,-.684,.079,.081,.017,0,.201,0,10,6);
      if(detail)b.oval(0x968271,x-.014,.802,-.691,.013,.006,.007,0,0,0,5,3);
      const seam=i=>shield(i,s*2.77,.004);
      for(let i=3;i<7;i++)b.rod(0xa68c6a,seam(i),seam(i+1),.0027,4);
      for(let j=0;j<3;j++)b.rod(0x87684e,shield(3.3+j*.115,s*1.773,.005),shield(3.56+j*.115,s*2.468,.004),.004,4);
    }
    for(let j=0;j<4;j++) {
      const i=3.23+j*.153;
      b.rod(0xc3a684,shield(i,-.816,.009),shield(i,.816,.009),.0037,4);
    }
  } else {
    const y=square?.616:.569;
    b.oval(trim,0,y-.003,-.659,square?.239:.218,.128,.083,0,.121,0,10,4);
    lamp(b,lens,0,y,square?-.681:-.674,square?.189:.158,square?.092:.078,.071,0,.228);
    if(detail)b.box(0x615c53,0,y-.001,-.719,.007,.069,.009,0,.24);
    b.oval(0x6c5349,0,.713,-.659,.031,.063,.015,0,.376,0,7,4);
    if(detail)b.oval(0xd0ac64,0,.728,-.658,.014,.019,.011,0,.342,0,6,4);
  }
  if(detail)for(const s of [-1,1]) {
    // A thin folded seam running up to a cylindrical turn signal.
    for(let i=1;i<7;i++) {
      const edge=j=>shield(j,s*3.427,.004);
      b.rod(0x272329,edge(i),edge(i+1),.0035,5);
    }
    const p=shield(4.57,s*2.878,.002);
    b.oval(amber,...p,.026,.037,.064,s*.228,.411,0,7,4);
    const peg=shield(2.94,s*3.647,.002);
    b.cylinder(0xb7a593,...peg,.009,.009,6,0,quarter);
    b.rod(alloy,[s*.181,.238,.118],[s*.179,.224,-.33],.008,5);
  }
  const start=b.p.length/3;
  // A dark steering head, with a painted case around the analogue dial.
  b.oval(trim,0,.908,-.407,.29,.123,.167,0,.168,0,10,5);
  b.oval(square?paint:jet,0,.951,-.4,.258,.122,.149,0,.447,0,10,5);
  b.oval(smoked,0,.988,-.381,.189,.049,.103,0,.447,0,8,4);
  if(detail) {
    b.cylinder(0x575353,0,.986,-.373,.051,.024,12,.842);
    b.cylinder(0x353437,0,.996,-.363,.047,.012,12,.842);
    b.rod(0xb54323,[0,1.003,-.36],[-.028,1.018,-.372],.003,4);
  }
  for(const s of [-1,1]) {
    b.box(trim,s*.17,.948,-.375,.064,.074,.071,s*.232);
    if(detail)b.oval(0x77382a,s*.18,.956,-.338,.027,.017,.013,0,0,0,6,3);
  }
  b.steer.push([start,b.p.length/3]);
}


export function parkedHelmet(b,detail) {
  // A helmet hung from the end of the right grip. The loose strap and
  // buckle double back over its shell, with a lifted clear visor.
  const x=.208;
  for(const d of [-1,1]) {
    b.rod(trim,[x+d*.019,.936,-.319],[x+d*.071,.862,-.176],.009,5);
    b.rod(trim,[x+d*.071,.862,-.176],[x+d*.102,.798,-.168],.008,5);
  }
  shell(b,jet,'y',[
    [.661,-.171,.102,.11,.744,x],[.72,-.17,.138,.147,.72,x],
    [.823,-.164,.134,.143,.91,x],[.891,-.168,.097,.112,1,x],
    [.914,-.177,.043,.061,1,x]
  ],12);
  b.oval(smoked,x,.809,-.209,.286,.144,.228,0,-.198,0,10,5);
  if(!detail)return;
  b.box(0x442421,x+.037,.881,-.269,.031,.042,.019);
  b.box(0x621d21,x+.042,.89,-.278,.023,.023,.016);
  for(const s of [-1,1]) {
    b.cylinder(0x363236,x+s*.143,.81,-.198,.024,.01,8,0,quarter);
    b.cylinder(alloy,x+s*.149,.81,-.198,.008,.011,7,0,quarter);
    const ring=i=>[x+.129*Math.sin(i*.524),.692,-.172-.136*Math.cos(i*.524)];
    for(let i=0;i<6;i++)b.rod(trim,ring(i*s),ring((i+1)*s),.005,4);
  }
}


// A group of small-bodied machines. Each has a separate headlamp and
// steering binnacle, so the indicators turn with the bars where fitted.
export function compactShield(b,style,detail,moulding) {
  const red=style==='ruby'||style==='cherry';
  const blue=style==='cobalt',square=style==='ruby';
  const body=shell(b,paint,'y',red?[
    [.176,-.179,.155,.043,.51],[.272,-.349,.169,.042,.57],
    [.448,-.489,.165,.051,.604],[.49,-.562,.171,.086,.459],
    [.533,-.609,.181,.102,.416],[.628,-.602,.186,.121,.62],
    [.721,-.564,.202,.133,.635],[.807,-.481,.193,.123,.63],
    [.872,-.431,.152,.091,.562],[.889,-.414,.092,.066,.639]
  ]:[
    [.174,-.191,.154,.062,.52],[.226,-.324,.171,.053,.537],
    [.411,-.448,.168,.067,.544],[.501,-.55,.154,.121,.72],
    [.559,-.588,.171,.128,.683],[.636,-.604,.197,.134,.71],
    [.717,-.575,.189,.136,.687],[.793,-.531,.182,.126,.748],
    [.861,-.462,.154,.099,.841],[.892,-.426,.116,.087,.852]
  ],16);
  for(const s of [-1,1]) {
    const strip=moulding(b,body,s);
    const p=(i,u)=>body(i,s*u,.005);
    if(blue) {
      strip(trim,.004,[3.774,.886],[5.899,.986],[7.63,2.321],[5.056,2.749]);
      strip(alloy,.007,[3.92,1.021],[5.799,1.142],[7.411,2.221],[5.126,2.536]);
      strip(amber,.009,[4.049,1.212],[5.612,1.261],[6.788,2.273],[5.211,2.372]);
      strip(marker,.011,[4.593,1.533],[5.49,1.58],[6.163,2.014],[5.238,2.071]);
      strip(lens,.012,[5.683,1.353],[6.534,1.718],[7.327,2.241],[6.408,2.224]);
      strip(0x272129,.004,[7.726,.131],[7.853,.13],[8.086,1.283],[8.036,1.337]);
      strip(0x170d67,.004,[1.092,2.113],[1.384,2.184],[5.763,3.883],[4.662,3.834]);
      strip(0x161127,.004,[3.432,.006],[3.688,.048],[4.429,1.031],[4.135,1.044]);
      strip(0x323536,.005,[6.229,.793],[7.386,1.537],[8.381,2.548],[7.223,1.87]);
      if(detail)for(let j=0;j<4;j++) {
        const a=4.684+j*.362, end=a+.424;
        b.rod(0x763020,body(a,s*1.362,.017),body(end,s*2.011,.017),.005,5);
      }
    } else if(red) {
      const lower=square?5.718:4.983;
      strip(0x342933,.003,[2.054,2.536],[2.46,2.621],[4.744,3.522],[3.83,3.342]);
      strip(0x450f13,.004,[4.215,1.472],[5.271,1.697],[6.62,2.914],[5.423,2.588]);
      strip(trim,.004,[lower,2.112],[lower+.461,1.949],[7.351,3.277],[6.724,3.191]);
      strip(lens,.006,[lower+.143,2.297],[lower+.416,2.136],[7.122,3.079],[6.357,2.848]);
      if(!square)strip(alloy,.006,[5.8,.001],[6.031,.001],[7.311,2.791],[6.933,2.456]);
    } else {
      strip(smoked,.005,[3.814,.995],[6.766,1.105],[6.537,2.646],[4.849,2.721]);
      strip(lens,.007,[3.957,1.31],[6.506,1.237],[6.345,2.473],[4.94,2.491]);
      strip(alloy,.005,[3.922,.001],[4.186,.001],[6.337,1.927],[5.87,1.596]);
      strip(amber,.008,[4.197,1.439],[4.704,1.376],[5.818,2.391],[4.917,2.413]);
      strip(0x62584f,.004,[1.727,3.545],[2.016,3.451],[7.159,3.754],[6.143,3.821]);
    }
    if(detail) {
      b.rod(trim,p(3,3.664),p(4,3.736),.003,4);
      b.rod(trim,p(4,3.736),p(5,3.981),.003,4);
      b.rod(trim,p(5,3.981),p(6,4.117),.003,4);
      b.rod(0x51474a,p(6,4.117),p(7,4.202),.003,4);
      b.rod(0x6a605d,p(7,4.202),p(8,4.411),.003,4);
    }
  }
  if(square) {
    // Ribbed brushed-aluminium insert with a retaining screw each side.
    b.box(trim,0,.623,-.716,.169,.173,.019,0,.059);
    b.box(0xede4db,0,.627,-.73,.143,.151,.017,0,.059);
    for(const s of [-1,1])b.cylinder(0x372f2f,.064*s,.671,-.739,.008,.009,6,quarter);
    for(let j=0;j<4;j++)b.box(0x6a6062,0,.592+j*.022,-.742,.087,.009,.009);
    for(let i=-2;i<=2;i++)b.box(0xe4daca,i*.027,.642,-.743,.011,.026,.004);
    b.rod(alloy,[-.144,.782,-.651],[0,.784,-.684],.012,6);
    b.rod(alloy,[.144,.782,-.651],[0,.784,-.684],.012,6);
  } else {
    const y=red?.704:.769,z=red?-.71:-.676;
    b.oval(0xa88f5d,0,y,z,.032,.039,.017,0,.329,0,7,4);
  }
  const start=b.p.length/3;
  const shade=blue||style==='beige'?jet:paint;
  b.oval(shade,0,.922,-.417,.322,.173,.203,0,.31,0,10,5);
  b.oval(smoked,0,.965,-.36,.209,.117,.142,0,.542,0,8,4);
  if(red&&!square) {
    b.cylinder(alloy,0,.917,-.502,.089,.104,14,quarter+.159);
    b.oval(trim,0,.928,-.554,.171,.146,.066,0,.178,0,10,5);
    b.oval(lens,0,.928,-.562,.153,.133,.075,0,.178,0,10,5);
  } else if(blue) {
    lamp(b,0xe7c785,0,.948,-.514,.215,.087,.073,0,.382);
    for(const s of [-1,1])b.rod(0x90846e,[s*.091,.937,-.541],[s*.133,.925,-.477],.005,4);
  } else {
    for(const s of [-1,1])lamp(b,square?0x60272a:lens,s*.079,.938,-.502,.133,.082,.059,-s*.348,.388);
  }
  if(detail) {
    b.cylinder(0x585456,0,.991,-.342,.054,.026,11,.576);
    b.cylinder(0x353733,0,1.006,-.332,.046,.017,11,.576);
    b.rod(0xce502e,[0,1.015,-.326],[-.021,1.024,-.351],.003,4);
    for(const side of [-1,1]) {
      b.box(trim,.171*side,.944,-.387,.061,.058,.087,.177*side);
      b.box(0x681d19,.174*side,.952,-.343,.026,.019,.011,.177*side);
      b.cylinder(0x847869,.187*side,.972,-.41,.007,.019,6);
    }
  }
  b.steer.push([start,b.p.length/3]);
}


// A few hundred triangles per machine at phone resolution. Retain the
// fork angle, body colour, lamp and distinctive silhouette of each bike
// seen from the glass entrance. No individual bolts or dial markings.
export function outline(b,style) {
  const sport=style==='slim'||style==='helmet'||style==='bag'||style==='chrome'||style==='sport'||style==='lit';
  const slim=style==='slim'||style==='bag',white=style==='bag',blue=style==='cobalt';
  const low=style==='lemon'||style==='courier'||style==='twin';
  const light=style==='lit';
  b.steer=[];
  for(const z of [-.612,.61]){
    const start=b.p.length/3;
    b.cylinder(jet,0,.213,z,.213,.094,12,0,quarter);
    b.cylinder(trim,0,.213,z,.119,.106,8,0,quarter);
    if(z>0)continue;
    for(const s of [-1,1]){
      b.rod(trim,[s*.067,.19,z],[s*.067,.582,-.494],.022,5);
      if(style!=='chrome'&&!blue)continue;
      for(let i=0;i<5;i++) {
        const t=i*Math.PI*.4;
        const p=(r,a)=>[s*.054,.213+r*Math.cos(t+a),z+r*Math.sin(t+a)];
        b.triangle(0x8c8981,p(.019,0),p(.126,.057),p(.121,.346));
      }
    }
    b.oval(low?jet:paint,0,.405,z,.173,.092,.388,0,-.182,0,7,4);
    b.steer.push([start,b.p.length/3]);
  }
  b.box(trim,0,.203,-.139,.334,.096,.556);
  b.oval(trim,0,.428,.387,.378,.466,.751,0,-.33,0,7,4);
  b.oval(paint,0,.564,.474,.454,slim?.148:.227,.689,0,-.311,0,8,4);
  b.oval(0x332d32,0,.717,.422,.399,.148,.771,0,-.19,0,8,4);
  b.rod(trim,[.123,.251,.288],[.154,.349,.84],.071,6);
  b.box(0x881d14,0,.688,.824,.286,.081,.048);
  b.box(0x857d78,0,.541,.821,.174,.108,.024);
  shell(b,paint,'y',[
    [.216,-.276,.147,.041],[.476,-.522,.166,.091],
    [.54,sport?-.654:-.587,.178,.13],[.712,-.566,.185,.151],
    [.865,-.461,.166,.116],[.922,-.411,.082,.076]
  ],8);
  if(sport&&!white)b.oval(smoked,0,.791,-.592,.226,.482,.153,0,.573,0,7,4);
  b.oval(sport&&!white||low?trim:paint,0,.943,-.409,.312,.119,.177,0,.39,0,7,4);
  if(light)b.oval(new T.Color(-1,-1,0),0,.927,-.598,.183,.078,.068,0,.113,0,7,3);
  if(style==='lemon'||style==='courier'||style==='ruby')
    b.box(lens,0,style==='ruby'?.621:.578,-.723,.183,style==='ruby'?.154:.079,.039);
  if(style==='chrome'||style==='box')b.box(trim,0,.973,.726,.442,.292,.286);
  if(style==='helmet')b.oval(jet,.206,.803,-.166,.269,.253,.278,0,0,0,8,4);
  if(white)b.oval(0xbb2228,.182,.598,-.284,.147,.41,.284,0,.196,0,7,4);
  if(style==='cherry')b.oval(lens,0,.933,-.545,.169,.146,.076,0,0,0,7,4);
  for(const s of [-1,1]) {
    if(style==='twin')b.cylinder(trim,s*.079,.77,-.677,.044,.041,7,quarter);
    if(blue||sport||style==='beige') {
      const y=blue?.636:slim?.539:.604;
      const z=slim?-.769:blue?-.699:-.716;
      const col=blue?marker:style==='helmet'?0x353439:lens;
      b.box(col,s*.113,y,z,.049,slim?.041:.117,.023,-s*.364,.339,-s*.222);
    }
    const first=b.p.length/3;
    b.box(trim,s*.169,.936,-.355,.336,.04,.046,-s*.174);
    b.rod(trim,[s*.188,.957,-.358],[s*.253,1.107,-.469],.008,4);
    b.oval(trim,s*.255,1.105,-.461,.123,.074,.068,0,0,0,5,3);
    b.steer.push([first,b.p.length/3]);
  }
}