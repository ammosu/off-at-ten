// All printed material in the cab is original. The notices are internal
// building memos, with no people's names, contact details or permit IDs.
import * as THREE from 'three';
import { D, COP } from '../dimensions.js';
import { access, dots, lockY, wallet } from './layout.js';
import { paint } from './assembly.js';
import { microstructure, finishCommon, surfaceVertex } from './finishes.js';

const paper = '#dedddc', ink = '#49444a', red = '#9e4b48', blue = '#5a5e94';
const song = '"PMingLiU","MingLiU","Microsoft JhengHei",serif';
const hei = '"Microsoft JhengHei","Microsoft YaHei",sans-serif';
const all = Math.PI*2;
function fill(c,color,x,y,w,h,r=0) {
  c.fillStyle=color;
  if (r) {
    c.beginPath();
    c.roundRect(x,y,w,h,r);
    c.fill();
  } else c.fillRect(x,y,w,h);
}
function rule(c,color,x,y,x2,y2,weight=1) {
  c.beginPath();
  c.moveTo(x,y);
  c.lineTo(x2,y2);
  c.strokeStyle=color;
  c.lineWidth=weight;
  c.stroke();
}
function type(c,text,x,y,size,max,color=ink,face=song,bold=false) {
  c.fillStyle=color;
  c.font=(bold?'bold ':'')+size+'px '+face;
  c.fillText(text,x,y,max);
}
function edge(c,w,h,pad,color=ink,line=1) {
  c.lineWidth=line;
  c.strokeStyle=color;
  c.strokeRect(pad,pad,w-2*pad,h-2*pad);
}
function seal(c,x,y,r,color) {
  c.save();
  c.translate(x,y);
  c.rotate(-.23);
  c.scale(r/50,r/50);
  c.strokeStyle=color;
  c.lineWidth=2;
  c.globalAlpha=.64;
  for(const radius of [28,46,50]) {
    c.beginPath(); c.arc(0,0,radius,0,all); c.stroke();
  }
  const ring='大樓管理委員會　內部存查專用　';
  c.textAlign='center';
  for(const character of ring) {
    type(c,character,0,-31,13,14,color,hei);
    c.rotate(all/ring.length);
  }
  type(c,'核　閱',0,6,14,48,color,hei,true);
  c.restore();
}

function serviceLog(c,w,h) {
  fill(c,'#dcd9e0',0,0,w,h);
  edge(c,w,h,6,'#aaa9ad',2);
  c.textAlign='center';
  type(c,'升 降 設 備 保 養 紀 錄',w/2,55,41,w-50,ink,song,true);
  type(c,'總務組留存聯　　　東側客梯　　　例行巡查',w/2,88,18,w-40);
  rule(c,ink,22,98,w-22,98,2);
  c.textAlign='left';
  const summary=[
    '一、本表供管理室值班人員交接時查閱，保養後由現場人員核對。',
    '二、檢查時間依保養行事曆排定。如遇特殊狀況，將另行公告。',
    '三、當日如需使用貨梯或搬運物品，請預先向管理室辦理登記。',
    '四、完成保養後，請檢視站層顯示及各樓層呼叫按鈕是否正常。',
    '五、保養作業前請於各樓層公告，並在管理室登記進場時間。',
    '六、停用期間請提醒來賓使用西側客梯，謝謝配合。'
  ];
  summary.forEach((line,i)=>type(c,line,26,124+21*i,16,w-52));
  fill(c,'#c6c4ce',24,247,w-48,39);
  const rows=[
    ['檢　查　項　目','檢　查　內　容','狀　態'],
    ['機房及工作環境','通風、照明及清潔','良好'],
    ['車廂及樓層門扇','運轉、開關及門檻','完成'],
    ['夜間聯絡裝置','通話鍵與值班台連線','良好'],
    ['車廂內部設備','照明、扶手及操作板','良好'],
    ['各樓層顯示器','方向燈、信號及按鈕','完成'],
    ['防夾感應裝置','感應範圍、關門時間','良好'],
    ['車廂上下運轉','平層位置及異常音響','正常'],
    ['保養工作事項','照明更換、軌道清理','完成'],
    ['下次檢查日期','依本年度計畫表辦理','備查'],
  ];
  rows.forEach((row,i)=>{
    const y=246+39*i;
    rule(c,ink,23,y,w-23,y,i?1:2);
    type(c,row[0],34,y+26,18,167);
    type(c,row[1],225,y+26,17,244);
    type(c,row[2],508,y+26,18,76,i?blue:ink);
    if(i>0 && i!==6) rule(c,blue,572,y+16,577,y+22,1.7);
    if(i>0 && i!==6) rule(c,blue,577,y+22,589,y+10,1.7);
  });
  for(const x of [23,214,483,w-23]) rule(c,ink,x,246,x,636);
  rule(c,ink,23,636,w-23,636,2);
  type(c,'備　註',28,664,20,w-50,ink,song,true);
  type(c,'本次已完成例行保養及車廂內部清潔。',30,690,17,w-55);
  type(c,'請值班人員於交班時核對記錄，如有異常請立即回報管理室。',30,716,16,w-55);
  type(c,'本表請留置車廂公告架，更新後由值班台統一收回存查。',30,742,16,w-64);
  type(c,'現場人員　　　　　　　　複核人員',30,793,18,w-156);
  rule(c,ink,29,816,w-155,816);
  seal(c,w-88,h-83,49,blue);
}

function notice(c,w,h) {
  fill(c,'#e3e3e6',0,0,w,h);
  c.textAlign='center';
  type(c,'公　　告',w/2,70,32,w-70,ink,song,true);
  type(c,'總　務　組',w/2,117,24,330);
  c.textAlign='left';
  const copy=[
    '主旨　夜間地坪清潔作業',
    '',
    '各位住戶您好',
    '本週五閉館後將進行一樓大廳地坪保養。',
    '清潔期間，門廳會鋪設臨時防護墊，',
    '請由標示通道進出，留意濕滑地面。',
    '雨具請先於門外收妥，勿放置在梯廳。',
    '',
    '如有大型物件需搬運，請洽管理室登記。',
    '謝謝您的體諒與配合。',
    '',
    '大樓管理委員會　敬啟'
  ];
  copy.forEach((line,i)=>type(c,line,36,177+51*i,24,w-72,ink,song,i===0));
  seal(c,w-88,h-116,51,blue);
}

function card(c,w,h) {
  fill(c,'#e7d8ce',0,0,w,h);
  edge(c,w,h,5,'#b96763',3);
  edge(c,w,h,12,red,1);
  c.textAlign='center';
  type(c,'升 降 設 備 定 期 檢 查 卡',w/2,51,24,w-54,red,hei,true);
  type(c,'保 管 單 位　總 務 組　　　　用 途　客 用 升 降 機',w/2,86,14,w-65);
  type(c,'檢 查 範 圍　地 下 二 樓 至 十 二 樓　　限 乘 十 二 人',w/2,109,14,w-65);
  rule(c,red,22,126,w-22,126,2);
  type(c,'東 側 乙 梯',w/2,221,82,w-39,'#807678',hei,true);
  type(c,'巡查完成　　　定期保養',w/2,271,23,w-65,red);
  rule(c,red,24,299,w-24,299,1.5);
  type(c,'總務組保管',w/2,348,21,w-156,red);
  type(c,'與保養紀錄併存',w/2,375,18,w-156);
  seal(c,w-65,355,46,red);
  for(let i=0;i<16;i++) for(let j=0;j<16;j++) {
    if (((i*23+j*17+i*j)%13)<5) fill(c,ink,30+i*5,317+j*5,5,5);
  }
}

function service(c,w,h) {
  fill(c,'#d6cdc4',0,0,w,h);
  edge(c,w,h,7,'#827972',2);
  type(c,'設 備 異 常',34,92,56,231,'#98413c',song,true);
  type(c,'求 助',527,92,57,121,red,song,true);
  c.save();
  c.translate(284,42);
  c.rotate(-.016);
  fill(c,'#342e29',0,0,224,59,4);
  type(c,'請按 通話鍵',11,45,42,196,'#ece4d2',hei,true);
  c.restore();
  type(c,'夜 間 服 務　聯 絡 值 班 室',35,193,54,w-65,'#3b3638',song,true);
  type(c,'設 備 編 別　東　側　乙 梯',35,289,54,w-65,'#403c3a',song,true);
}

function sticker(c,w,h) {
  fill(c,'#e5e2d7',0,0,w,h);
  edge(c,w,h,6,'#8a8aa0',3);
  c.textAlign='center';
  type(c,'小 心 地 滑',w/2,54,38,w-39,blue,hei,true);
  // A little umbrella and rain drops, printed in a single blue ink.
  c.fillStyle='#7889b0';
  c.beginPath();
  c.arc(w/2,180,100,Math.PI,all);
  c.fill();
  c.lineWidth=9;
  c.strokeStyle=blue;
  c.beginPath();
  c.moveTo(w/2,74);
  c.lineTo(w/2,239);
  c.bezierCurveTo(w/2,271,w/2+45,271,w/2+45,229);
  c.stroke();
  for(let j=0;j<4;j++) for(const side of [-1,1]) {
    const x=w*.5+side*(106+11*(j%2));
    rule(c,blue,x,92+j*36,x-7,107+j*36,4);
  }
  type(c,'進入梯廳請收妥雨具',w/2,h-29,25,w-40,blue);
}

function speaker(c,w,h) {
  fill(c,'#26242a',0,0,w,h);
  edge(c,w,h,4,'#5c5654',6);
  c.strokeStyle='#a5967d';
  c.lineWidth=2;
  c.beginPath();
  c.arc(63,75,37,0,all);
  c.stroke();
  type(c,'↑↓',38,88,41,48,'#a5967d',hei,true);
  type(c,'乘 客 用 電 梯',117,53,24,w-140,'#ac9b80',hei,true);
  type(c,'限乘 12 人　　　額定載重 800 kg',117,86,18,w-140,'#ad9c7f',hei);
  type(c,'東側乙梯　│　管理室連線',117,115,16,w-140,'#91877a',hei);
  // The grille is recessed into this black enamel panel in the shader.
  type(c,'緊 急 通 話',210,523,29,w-233,'#c5bda8',hei);
  type(c,'INTERCOM',209,565,24,w-235,'#b3aea6','Arial');
}
function instructions(c,w,h) {
  fill(c,'#211e21',0,0,w,h);
  edge(c,w,h,5,'#6c665b');
  const text=[
    '進出前請確認車廂位置',
    '請勿以手阻擋門扇',
    '孩童搭乘請由成人陪同',
    '車廂內請勿奔跑跳躍',
    '異常時請按通話鍵求助',
    '離開時請留意隨身物品'
  ];
  text.forEach((line,i)=>{
    const y=18+52*i;
    fill(c,'#d7bb78',20,y,36,36);
    type(c,String(i+1),30,y+27,25,20,ink,'Arial',true);
    type(c,line,70,y+27,23,w-84,'#c6b699',hei);
    rule(c,'#706656',72,y+40,w-20,y+40);
  });
}
function key(c,w,h,words) {
  const grad=c.createLinearGradient(0,0,w,h);
  grad.addColorStop(0,'#8e8577');
  grad.addColorStop(.4,'#eae3d6');
  grad.addColorStop(.57,'#c1b8a6');
  grad.addColorStop(.87,'#978f81');
  grad.addColorStop(1,'#d7c6b5');
  fill(c,grad,0,0,w,h);
  c.textAlign='center';
  c.translate(w/2,h/2);
  for(let i=0;i<2;i++) {
    c.save();
    c.rotate((i-.5)*.66);
    type(c,words[i],0,-78,37,45,'#514a41',song,true);
    c.restore();
    c.save();
    c.rotate((.5-i)*.56);
    type(c,words[i+2],0,111,43,49,'#514a41',song,true);
    c.restore();
  }
}

function accessible(c,w,h) {
  c.scale(w/access.width,h/access.height);
  c.translate(access.width/2,access.height/2);
  fill(c,'#aaa8a5',-access.width/2,-access.height/2,access.width,access.height);
  c.textAlign='center';
  type(c,'無 障 礙 操 作 盤',0,-.097,.015,.164,'#363739',hei,true);
  for (const s of [-1,1]) rule(c,'#676560',.079*s,-.102,.153*s,-.102,.00055);
  function hole(x,y,r,lit=false) {
    const grad=c.createLinearGradient(x,y-r,x,y+r);
    grad.addColorStop(0,lit?'#f1eeea':'#554945');
    grad.addColorStop(.64,lit?'#aba7a1':'#ccbfb5');
    grad.addColorStop(1,lit?'#4b413e':'#7c7973');
    c.fillStyle=grad;
    c.beginPath();c.arc(x,y,r,0,all);c.fill();
  }
  for(const s of [-1,1]) for (const t of [-1,1]) {
    hole(.171*s,.108*t,.0031);
    rule(c,'#292621',.171*s-.0015,.108*t-.0014,.171*s+.0015,.108*t+.0014,.0008);
  }
  for (const [u,v] of dots) hole(u,-v+.00025,.00138,true);
  const captions={open:'開 門', close:'關 門', phone:'通 話'};
  for (const {action,u,v} of access.keys) {
    if (action==='symbol') continue;
    fill(c,'#565354',u-.0233,-v-.0203,.0466,.043,.0049);
    if (typeof action!=='number') type(c,captions[action],u,-v+.036,.011,.041,ink,hei);
  }
  const {u,v}=access.keys.at(-1);
  c.translate(u,-v);
  fill(c,'#314970',-.023,-.023,.046,.046,.0031);
  c.scale(.001,.001);
  c.fillStyle=paper;
  c.beginPath(); c.arc(-3,-14,3.6,0,all); c.fill();
  c.beginPath(); c.arc(-4,6,10.9,.35,4.5); c.strokeStyle=paper; c.lineWidth=2.4; c.stroke();
  c.lineCap='round';
  rule(c,paper,-3,-8,-2,3,3.3);
  rule(c,paper,-3,-5,7,-5,2.3);
  rule(c,paper,-2,3,8,3,3.3);
  rule(c,paper,8,3,13,13,2.9);
  rule(c,paper,13,13,16,12,2.7);
}

// All decals share a material and an atlas. Gutters keep adjacent cards
// isolated when the mirror tunnel samples the smaller mip levels.
const plates = {
  record:[12,12,620,870,serviceLog],
  notice:[650,12,620,870,notice],
  inspection:[1292,12,434,414,card],
  tag:[1292,452,440,63,(c,w,h)=>{
    fill(c,'#586d93',0,0,w,h);
    type(c,'定期保養　・　設備巡查紀錄',17,45,33,w-34,'#eeeae5',hei);
  }],
  service:[1292,546,690,336,service],
  lockA:[1756,12,256,256,(c,w,h)=>key(c,w,h,'開關運轉')],
  lockB:[1756,279,256,256,(c,w,h)=>key(c,w,h,'開關檢修')],
  speaker:[12,904,420,630,speaker],
  instruction:[457,904,396,339,instructions],
  sticker:[877,904,355,337,sticker],
  access:[12,1554,730,480,accessible],
  line:[463,1266,384,70,(c,w,h)=>{
    fill(c,'#171623',0,0,w,h);
    const gradient=c.createLinearGradient(0,0,w,h);
    gradient.addColorStop(0,'#8fbaff');
    gradient.addColorStop(.48,'#e7e5fe');
    gradient.addColorStop(1,'#ff83c3');
    c.textAlign='center';
    type(c,'請靠近通話',w/2,54,54,w-36,gradient,hei,true);
  }]
};

const shader = finishCommon+`
uniform sampler2D printed;
void main(){
  vec3 color=texture2D(printed,st).rgb;
  vec3 v=normalize(eye);
  if (N.x<-.9) {
    vec2 q=p.zy-vec2(${access.z},${access.y});
    vec2 edge=.5*vec2(${access.width},${access.height})-abs(q);
    float strip=v.y+.003*noiseAt(p.zy*.09)+.021*v.z;
    color*=.755+.146*band((strip-.27)/.15);
    color+=.039*noiseAt(p.zy*vec2(.03,3.9));
    color+=.033*noiseAt(p.zy*vec2(.015,.88));
    color+=vec3(.128,.076,.056)*band((v.z+.5)/.22);
    color+=.071*band((strip-.23)*36.);
    color+=vec3(.121,.116,.089)*band((strip-.65)/.064);
    color*=1.-.261*exp(-max(0.,min(edge.x,edge.y))/.0034);
    color+=.046*band((edge.x-.002)/.00058);
  } else if (p.x>.38) {
    float x=p.x-${wallet.x};
    float s=v.y+.002*sin(31.*x)+.0014*noiseAt(p.xy*.04);
    float glare=vignette(vec2(v.x+.502,s+.343),vec2(.043,.019));
    float white=vignette(vec2(v.x+.511,s+.242),vec2(.019,.009));
    white+=.75*vignette(vec2(v.x+.503,s+.229),vec2(.024,.006));
    color *= mix(vec3(.733,.758,.808),vec3(.936,.934,.944),smoothstep(1.306,2.02,p.y));
    float lamp=1.;
    if (p.y<1.85) {
      // Look through the acrylic at the memo. The opening slides
      // against the printed sheet by about 1.5 mm at oblique angles.
      float y=p.y-(p.y>1.49?${wallet.record}:${wallet.notice});
      vec2 q=vec2(x,y)+.0021*v.xy*inversesqrt(2.19-dot(v.xy,v.xy));
      vec2 rough=field(q*vec2(.38,.13));
      float fiber=noiseAt((q+.0007*rough)*2.31);
      vec2 d=vec2(q.x,max(0.,abs(q.y)-.044));
      float slot=min(length(d)-.0126,length(q-vec2(0.,.162))-.0144);
      float aa=max(.00047,fwidth(slot)*.52);
      float blend=1.-smoothstep(-aa,aa,slot);
      color*=1.-.222*band((slot-.00074)/(aa+.00061));
      color+=.081*band((slot+.00029)/(aa+.00037))*smoothstep(-.012,.01,d.x+d.y);
      color+=.042*blend+.021*fiber+.013*rough.y;
      vec2 edge=vec2(${wallet.paperWidth/2},${wallet.paperHeight/2})-abs(vec2(x,y-.004));
      float rim=max(0.,min(edge.x,edge.y));
      color*=1.-.171*exp(-rim/.0022);
      color+=.046*band((rim-.0011)/.00042);
      color+=.01*band((x-.026)/.0048)*band((y+.04)/.089);
      color+=vec3(.03,.042,.055)*band((s-.23)/.12);
      // Fine creasing near the corner and the triangular dark residue
      // caught at the bottom of the lower pocket.
      float fold=q.x+.026-.59*q.y+.00084*rough.x;
      color+=.033*band((fold+.003)/.004)*band((y+.135)/.048);
      color-=.052*band(fold/.0014)*band((y+.139)/.031);
      if (p.y<1.49) {
        float a=y+.154;
        float dirt=max(0.,a+.95*abs(x-.007)-.014+rough.x*.004);
        color-=vec3(.21,.209,.199)*band(dirt/.0036)*(.82+.71*fiber+.74*rough.y);
        color-=.065*vignette(vec2(x-.002,a),vec2(.021,.0061));
        color-=.14*vignette(vec2(x-.031,a-.0031),vec2(.0016,.0016));
      }
      float scratch=band((q.y-.014-.372*q.x-.39*q.x*q.x)/(aa+.00012));
      color+=.067*scratch*band((q.x+.048)/.046)*(1.-blend);
      color+=.096*band((q.y+.088+.71*q.x)/(.00024+aa))*band((q.x-.059)/.008);
      lamp=1.-.97*blend;
      color=mix(color,vec3(.491,.572,.605),lamp*.061);
    }
    float low=vignette(vec2(v.x+.464,s+.215),vec2(.0089,.0058));
    low+=vignette(vec2(v.x+.45,s+.214),vec2(.0082,.0056));
    low+=vignette(vec2(v.x+.426,s+.211),vec2(.0107,.0048));
    color+=vec3(.301,.353,.399)*glare+vec3(.235,.284,.349)*white;
    color*=1.-.031*band((p.y-1.949)/.112);
    color+=lamp*vec3(.431,.275,.079)*low;
    color+=lamp*.034*band((s+.216)/.013)*band((v.x+.447)/.121);
  } else {
    color*=.70+.27*smoothstep(.91,1.76,p.y);
    color+=.041*band((v.y+.24)*6.);
    color+=.067*band((v.y+.43)*18.);
    if (p.y>1.84) color+=vec3(.074,.091,.109)*band((v.y+.359)/.017);
    if (p.y>2.01) {
      color*=.661+.238*smoothstep(.47,.79,-v.y);
      color-=.077*band((p.x-(${COP.x})+.059)/.0063);
      color+=.049*band((p.y-2.098+.047*p.x)/.0036);
    } else if(p.y>1.825) {
      float x=p.x-(${COP.x});
      color*=.939;
      color+=vec3(.117,.148,.169)*vignette(vec2(v.x-.391,v.y+.286),vec2(.057,.016));
      color-=.048*band((p.y-1.859)/.0014);
      color+=.016*field(p.xy*.29).x;
    } else if(p.y>1.59) {
      // Fifteen shallow horizontal openings with a turned-under lip.
      // At a distance one pixel can cover a whole slot, so switch to
      // its integrated colour before the grille recedes into a mirror.
      vec2 q=vec2(p.x-(${COP.x}),p.y-1.68);
      vec2 edge=vec2(.057,.085)-abs(q+vec2(0.,.003));
      color*=.749;
      color+=vec3(.027,.019,.012)*band((v.y+.103)/.178)*band((q.x-.029)/.043);
      color+=vec3(.017,.026,.044)*band((v.y+.139)/.133);
      color+=.055*band((min(edge.x,edge.y)-.0007)/.00043);
      float pitch=.00447;
      float offset=q.y-pitch*clamp(floor(q.y/pitch+.5),-7.,7.);
      float px=max(.000067,length(vec2(dFdx(q.y),dFdy(q.y))));
      float x=max(0.,abs(q.x)-.051);
      float enter=1.-smoothstep(.00132-px*.47,.00132+px*.47,length(vec2(x,offset)));
      float bead=band((offset+.00121-.00046*v.y)/(.00034+.27*px));
      float bevel=band((offset-.00164)/(.00028+.24*px));
      vec3 enamel=vec3(.154,.132,.139)+.038*band((v.y+.37)/.16);
      enamel+=.029*noiseAt(q*1.69);
      vec3 hole=mix(enamel,vec3(.049,.044,.063),enter);
      hole+=vec3(.297,.282,.259)*bead*(1.+v.y*.383);
      hole-=.082*bevel;
      hole=mix(hole,vec3(.129,.115,.122),smoothstep(.00084,.00375,px));
      float d=length(vec2(x,max(0.,abs(q.y)-pitch*7.)));
      color=mix(color,hole,1.-smoothstep(.00147-px*.5,.00176+px*.5,d));
    }
    if (abs(p.y-${lockY})<.018) {
      // Fine turned lines and a moving vertical gleam on the engraved
      // surround are visible when the phone passes the key switches.
      vec2 local=vec2(abs(p.x-(${COP.x}))-.031,p.y-${lockY});
      float d=length(local);
      float a=atan(local.x,local.y);
      float aa=smoothstep(.000085,.00029,fwidth(d));
      color*=.843-.108*band((d-.009)/.0011);
      color+=.026*sin(d*13261.)*(1.-aa);
      color+=vec3(.111,.169,.211)*band((v.y+.278)/.2)*band((a-.41)/.76);
      color+=.047*band((d-.0158)/.00041);
      color*=.81+.19*(1.-smoothstep(.32,1.12,length(eye)));
      color+=vec3(.081,.112,.163)*band((v.y+.36)/.085);
    }
  }
  color+=.037*noiseAt(p.xy*3.5);
  outputSRGB(color);
}`;

let atlas;
export function printer(A) {
  const size=2048;
  if (!atlas) {
    atlas=paint(size,size,c=>{
      for (const [x,y,w,h,draw] of Object.values(plates)) {
        c.save();
        c.translate(x,y);
        c.beginPath();
        c.rect(0,0,w,h);
        c.clip();
        draw(c,w,h);
        c.restore();
      }
    });
    atlas.colorSpace=THREE.NoColorSpace;
  }
  const material=new THREE.ShaderMaterial({
    uniforms:{grain:{value:microstructure()},printed:{value:atlas}},
    vertexShader:surfaceVertex,fragmentShader:shader
  });
  return (name,width,height,x,y,z,tilt=0,angle=Math.PI)=>{
    const geo = height ? new THREE.PlaneGeometry(width,height) : new THREE.CircleGeometry(width/2,40);
    const [left,top,w,h]=plates[name], uv=geo.attributes.uv;
    for (let i=0;i<uv.count;i++) {
      uv.setXY(i,(left+1+uv.getX(i)*(w-2))/size,1-(top+1+(1-uv.getY(i))*(h-2))/size);
    }
    A.part(geo,material,x,y,z,0,angle,tilt);
  };
}
