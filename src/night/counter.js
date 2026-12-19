import * as T from 'three';

// A shallow flight of steps carries the shop floor above the wet paving.
// The raised landing continues along the side of the delivery lane.
export const floor=.574;
export const rise=floor-.21;
const glowWhite=new T.Color(1.682,2.057,2.318);
const glowYellow=new T.Color(2.413,1.817,.537);
const cabinetX=-8.918;

export function entrance(b,glow,signs) {
  b.box(0x866a59,-8.482,.307,27.216,3.92,.534,1.023);
  b.box(0x634139,-9.411,.288,26.777,2.018,.552,.432);
  b.box(0x906854,-9.422,.558,26.784,2.048,.036,.473);
  for(let j=0;j<3;j++) {
    const level=.266+.154*j, z=26.118+.306*j;
    b.box(0x66433b,-7.424,(level+.063)*.5,z,1.873,level-.063,.321);
    b.box(0xa37e69,-7.419,level-.012,z,1.889,.027,.334);
    b.box(0xc8a382,-7.425,level-.012,z-.164,1.887,.016,.035);
    b.box(0x422e2d,-7.423,level+.002,z-.12,1.804,.008,.038);
  }
  // Side return. Two rows of aluminium ribs inside the diffusing glass
  // pick up the blue of the alley lights at oblique angles.
  for(let j=0;j<4;j++) {
    const z=27.462+.833*j;
    b.box(0x9ac4ce,-6.72,1.879,z,.031,2.527,.693);
    b.box(0xb7d8e7,-6.701,1.662,z,.034,2.021,.586);
    b.box(0x708291,-6.648,2.665,z,.039,.087,.886);
    for(let k=0;k<4;k++)b.box(0x819ca8,-6.67,1.677,z-.203+k*.134,.038,2.016,.012);
    glow.halo(-6.441,1.984,z,1.248,3.091,0x9bdfff,.266);
  }
  // The left sliding leaf carries a pale diffusing film.
  b.box(0xb4dfed,-7.029,1.69,27.139,.827,1.907,.021);
  b.box(0x88c3ca,-7.029,1.701,27.117,.838,1.686,.019);
  for(let j=0;j<8;j++){
    b.box(0x9ecbd8,-7.394+j*.105,1.667,27.104,.019,1.811,.016);
  }
  glow.halo(-7.029,1.577,26.914,1.733,3.462,0xb0fbff,.231);
  for(const x of [-6.811,-7.292,-7.781,-8.264]) {
    b.box(0xb2c5c6,x,2.953,27.142,.39,.396,.048);
    b.box(0x91afb8,x,2.957,27.111,.386,.068,.026);
    b.box(0xccefff,x,3.082,27.109,.29,.048,.036);
  }
  b.box(0x844e35,-8.511,2.658,26.986,3.906,.112,.112);
  b.box(0xb08061,-8.519,2.614,26.911,3.919,.019,.039);
  b.box(0x737170,-8.539,.614,27.066,3.908,.081,.164);
  for(const x of [-7.454,-7.641]) {
    b.cylinder(0x989280,x,1.539,26.923,.016,.714,7);
    for(const y of [1.221,1.855])b.rod(0x766c68,[x,y,27.08],[x,y,26.904],.014,6);
  }
  signs.label('營業中',153,64,'#efefe6','#ba5948',.56)(-7.103,1.831,26.956,.421,.168,Math.PI);

  // A back-lit strip spans the transom above the door and vending panel.
  b.box(0x7b5e44,-8.819,2.956,26.879,2.097,.393,.179);
  b.box(glowYellow,-8.819,2.959,26.78,2.022,.353,.055);
  const strip=signs.print(320,94,(c,w,h)=>{
    c.fillStyle='#fcdf4f';c.fillRect(0,0,w,h);
    c.fillStyle='#fff09b';c.fillRect(6,4,w-12,h-8);
    c.fillStyle='#f7b924';c.fillRect(6,h-13,w-12,8);
    c.fillStyle='#953922';c.font='600 45px "Microsoft JhengHei", sans-serif';
    c.textAlign='center';c.fillText('日 常  補 給',w*.5,61,w-21);
  });
  strip(-8.818,2.969,26.748,1.965,.307,Math.PI);
  for(const dx of [-.873,-.218,.494,.876]) {
    glow.halo(-8.82+dx,2.911,26.613,1.473,1.668,0xffdf8c,.416);
    glow.halo(-8.82+dx,2.919,26.621,.731,.603,0xfff7bc,.432);
  }
  b.box(0x899796,-10.46,1.893,26.921,.266,2.522,.177);
  b.box(glowWhite,-10.487,1.889,26.777,.147,2.351,.112);
  for(let j=0;j<3;j++)glow.halo(-10.461,1.121+.761*j,26.647,1.831,2.989,0xffefd1,.613);
}

export function cooler(b,glow,signs) {
  const x=-9.799;
  b.box(0x4b565d,x,1.165,26.906,.754,1.192,.282);
  b.box(0xd3dfde,x,1.157,26.761,.671,1.023,.081);
  for(const s of [-1,1])b.box(0xf4ffff,x+s*.271,1.161,26.702,.031,.932,.042);
  b.box(0x233341,x,1.247,26.691,.416,.318,.047);
  b.box(0x0d222f,x,1.178,26.66,.333,.122,.023);
  b.box(0x8e918e,x,.942,26.683,.361,.044,.036);
  b.box(0x213141,x,.829,26.702,.411,.131,.046);
  glow.halo(x,1.321,26.622,.876,1.351,0x5acfff,.239);
  signs.label('取　貨',113,63,'#5b7e86','#fcf1c9',.697)(x,1.573,26.695,.51,.189,Math.PI);
}

// A digital menu above the slot changes colour as the shop comes into
// view. Two graphics are drawn once, then cross-faded on a wall clock.
function slides() {
  const canvas=document.createElement('canvas');
  canvas.width=192;canvas.height=640;
  const c=canvas.getContext('2d');
  for(let i=0;i<2;i++) {
    c.save();c.translate(0,i*320);
    c.fillStyle=i?'#d4ffff':'#fff4b9';c.fillRect(0,0,192,320);
    c.fillStyle=i?'#044974':'#732012';c.textAlign='center';
    c.font='700 42px "Microsoft JhengHei",sans-serif';
    c.fillText(i?'青柚茶':'小茶點',96,62,168);
    c.fillStyle=i?'#9ce7e1':'#f6bb23';c.fillRect(6,79,180,235);
    c.fillStyle=i?'#e6ffff':'#fff2cf';c.beginPath();c.arc(96,171,63,0,Math.PI*2);c.fill();
    if(i) {
      c.fillStyle='#428d68';c.beginPath();c.moveTo(63,124);c.lineTo(129,124);c.lineTo(118,222);c.lineTo(74,222);c.fill();
      c.fillStyle='#c3c54d';c.fillRect(56,121,80,13);
      c.fillStyle='#fbf9a3';c.beginPath();c.arc(95,166,19,0,Math.PI*2);c.fill();
      c.fillStyle='#fffdeb';c.fillRect(84,182,24,10);
    } else {
      c.fillStyle='#ce7538';c.beginPath();c.arc(96,170,48,0,Math.PI*2);c.fill();
      c.fillStyle='#eeb458';c.beginPath();c.arc(96,169,36,0,Math.PI*2);c.fill();
      c.strokeStyle='#ffeb91';c.lineWidth=7;
      for(let k=-1;k<=1;k++){
        c.beginPath();c.moveTo(83+k*12,162);c.lineTo(90+k*12,179);c.stroke();
      }
    }
    c.fillStyle=i?'#106389':'#682219';
    c.font='600 31px "Microsoft JhengHei",sans-serif';
    c.fillText(i?'沁涼回甘':'每日現烤',96,282,157);
    c.restore();
  }
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;
  return tex;
}

export function vending(parent,b,glow) {
  const x=cabinetX,y=2.043;
  b.box(0x414954,x,1.631,26.898,.734,2.117,.284);
  b.box(0xbecacb,x,1.814,26.754,.672,1.852,.064);
  b.box(0x3a4247,x,1.043,26.704,.502,.266,.039);
  b.box(0x151d26,x,.988,26.669,.391,.096,.038);
  b.box(0x859099,x-.079,1.122,26.659,.188,.062,.029);
  b.box(0x1e2932,x,1.377,26.693,.548,.116,.083);
  for(let j=0;j<4;j++) {
    b.cylinder([0xde4e29,0xd1c155,0x6fbc99,0x647f83][j],x+.019+j*.057,1.378,26.642,.017,.018,7,Math.PI/2);
  }
  for(const k of [-1,1]) {
    b.box(0x6c6561,x+k*.332,1.827,26.711,.024,1.864,.044);
    b.box(0xd7efda,x+k*.297,1.844,26.69,.019,1.864,.034);
  }
  glow.halo(x,y,26.579,2.031,3.057,0xefffff,.249);
  const material=new T.ShaderMaterial({
    uniforms:{tiles:{value:slides()},amount:{value:0}},
    vertexShader:`
      varying vec2 pos;
      void main(){
        pos=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D tiles;
      uniform float amount;
      varying vec2 pos;
      void main(){
        vec2 st=vec2(pos.x,.006+.488*pos.y);
        vec3 tea=texture2D(tiles,st).rgb*vec3(1.052,1.484,1.678);
        vec3 bun=texture2D(tiles,st+vec2(.0,.5)).rgb*vec3(1.526,1.344,.851);
        gl_FragColor=vec4(mix(bun,tea,amount),1.);
        #include <colorspace_fragment>
      }`
  });
  const m=new T.Mesh(new T.PlaneGeometry(.536,1.04),material);
  m.position.set(x,y,26.673);
  m.rotation.y=Math.PI;
  m.name='Night / Digital menu';
  parent.add(m);
  return t=>{
    const phase=(t+1.917)%8;
    material.uniforms.amount.value=Math.min(1,Math.max(0,Math.min(phase,4-phase)*3.197));
  };
}