import * as THREE from 'three';
import { D, floorY, nearestFloor } from './dimensions.js';
import { cameraAt } from './path.js';
import { replayLift, Lift } from './lift.js';
import { createUpper } from './upper.js';
import { createLandings } from './landing.js';
import { phoneScan } from './car/led.js';
import { createCar } from './car/index.js';
import { createNight } from './night/index.js';
import { group } from './parts.js';
import { optics, reflections } from './reflections.js';
import { Probe, inspectPasses } from './probe.js';
import { createVisitor, createStranger } from './visitor/index.js';
import { cameraFilm } from './camera-film.js';
import { Explorer, inCabin } from './walk.js';
import { Haunting } from './haunt.js';
import { controls, selection } from './interaction.js';
import { Soundscape } from './audio.js';
import { interfacePanel, settings, calm } from './interface.js';
import { launch, qualityIndex, clipTime, photograph } from './session.js';

const query=new URLSearchParams(location.search);
const prefs=settings(query);
const initial=launch(query,prefs.q);
const {origin,hud,warm}=initial;
const clamp=THREE.MathUtils.clamp;
const rad=Math.PI/180;
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.info.autoReset=false;
document.body.appendChild(renderer.domElement);
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x11111a);
scene.add(new THREE.HemisphereLight(0xffffff,0xbfc0c4,2.83));
const key=new THREE.DirectionalLight(0xfff9ee,1.04);
key.position.set(-2,5,2);
scene.add(key);
const camera=new THREE.PerspectiveCamera(68,9/16,.006,120);
const ctx=optics();
const building=group(scene);
const hall=createLandings(building,ctx);
const upper=createUpper(building,ctx);
const cabin=group(scene), car=createCar(cabin,ctx);
const ground=group(building), night=createNight(ground,ctx);
const visitor=createVisitor(group(scene),visitorReady);
hall.track(visitor);
const reflect=reflections(renderer,scene,ctx,car.mirrors,building);
const film=cameraFilm(renderer);
let opticsOn=initial.fx;
const probe=new Probe();
const sound=new Soundscape();
const target=selection(camera,car,hall);
const canvas=renderer.domElement;
canvas.setAttribute('aria-label','Off at Ten · 十樓下班');
sound.mute(prefs.muted);

let {mode,t,freeze:frozen,quality:q,fill}=initial;
let haunted=null, stranger=null, veil=null;
let free=null, viewFloor=10, carState=null, current=null;
let width,height,player=null,ui=null,activeButton=null;
let prev=performance.now(), lastTitle=0, contextLost=false;

function startSound(){
  if(!sound.muted&&!probe.active&&mode!=='title')sound.start();
}
function activate(button){
  if(!player.press(button))return false;
  activeButton=button;
  if(player.riding)sound.contact(button.mesh.position);
  ui?.acknowledge(button.action,t);
  return true;
}
const input=controls(canvas,{
  active:()=>mode==='explore'&&!frozen,
  sensitivity:()=>prefs.sensitivity,
  turn:(yaw,pitch)=>player.turn(yaw,pitch),
  sound:startSound,
  pick:(x,y,touch)=>{
    const aim=target.pick(player,width,height,x,y,touch);
    return aim?.reachable?aim.btn:null;
  },
  press:activate
});
function resize() {
  const portrait=!fill&&mode!=='explore'&&mode!=='title';
  width=Math.max(2,portrait?Math.min(innerWidth,Math.round(innerHeight*9/16)):innerWidth);
  height=Math.max(2,portrait?Math.min(innerHeight,Math.round(innerWidth*16/9)):innerHeight);
  // At typical phone sizes one pixel per CSS pixel still costs less
  // than a 720p render at 70%. Retain the resolution of small numerals.
  const low=clamp(Math.sqrt(340000/(width*height)),.700000001,1);
  renderer.setPixelRatio(Math.min(q<1?low:1,devicePixelRatio));
  renderer.setSize(width,height);
  camera.aspect=width/height;
  if(mode==='title'){
    const [x,y,z,yaw,pitch,roll,fov]=camera.aspect>1
      ?[-.338,1.173,-.68,156,-16,-2,62]
      :[-.481,1.182,-1.224,174,-20,-4,63];
    free={x,y,z,yaw,pitch,roll,fov};
  }
}
function change(next,hold) {
  input.reset();
  if(next!=='explore')haunted=null;
  mode=next;
  frozen=hold;
  resize();
  prev=performance.now();
}
function title() {
  t=46.8;
  carState={...new Lift(1).snapshot(),phase:'open',door:1,lit:[1]};
  change('title',calm);
  render();
}
function view(options) {
  const frame=photograph(options);
  t=frame.time;
  if(mode!=='view'||!width)change('view',true);
  frozen=true;
  viewFloor=frame.floor;
  free=frame.pose;
  carState=frame.lift;
  render();
}
function seek(time) {
  t=clipTime(time);
  if(mode!=='replay'||!width)change('replay',true);
  frozen=true;
  render();
}
function replay(compare=false) {
  if(compare)fill=false;
  t=0;
  change('replay',false);
  startSound();
  render();
  prev=performance.now();
}
// Darkness in the doorway for the mirrors. The direct view is dimmed by the
// camera film, which cannot see what a mirror is looking at.
function prepareHaunting() {
  if(stranger)return;
  stranger=createStranger(group(scene));
  veil=new THREE.Mesh(new THREE.PlaneGeometry(D.doorW+.3,D.doorH+.3),
    new THREE.MeshBasicMaterial({color:0x020304,transparent:true,depthWrite:false,side:THREE.DoubleSide}));
  veil.visible=false;
  scene.add(veil);
}
function stayLate(options={}) {
  prepareHaunting();
  explore({...options,haunt:true});
}
function explore(options={}) {
  activeButton=null;
  const {haunt,...start}=options;
  player=haunt?new Haunting(start):new Explorer(start);
  haunted=haunt?player:null;
  t=0;
  change('explore',!!options.freeze);
  if(!frozen)startSound();
  render();
  prev=performance.now();
}
function play(){
  if(t>=50&&mode==='replay')t=0;
  frozen=false;
  startSound();
  prev=performance.now();
  render();
}
function pause(){frozen=true;input.reset();render()}
function advance(seconds,keys={}) {
  if(mode!=='explore')return;
  player.step(seconds,keys);
  t=player.time;
  render();
}
// Allocate the recursive targets and exercise the different material
// combinations while the loading screen is still up. These frames are
// never presented to the UI, audio graph or frame-time recorder.
let primed=false;
function prepare(){
  if(primed)return;
  primed=true;
  prepareReplay([0,8.2,23.5,25.5,26.5,28.5,35,44,48]);
}
function prepareReplay(times){
  const oldTime=t,oldMode=mode;
  mode='replay';
  for(t of times)render(true);
  t=oldTime;
  mode=oldMode;
}
function visitorReady(){
  // The optional mesh arrives after prepare(). Prime its first glass
  // reflection and measured stride table before the Replay click.
  if(mode==='title'&&warm)prepareReplay([0]);
  // A frozen photograph has no next frame to reveal the loaded GLB.
  if(frozen||mode==='title')render();
}
function render(warming=false){
  if(contextLost)return;
  phoneScan.value=mode==='replay'&&opticsOn&&!calm?1:0;
  const walking=mode==='explore';
  let lift=walking?player.lift.snapshot():mode==='replay'?replayLift(t,origin):carState;
  if(haunted)lift={...lift,display:haunted.display(lift.display)};
  const pose=walking?player.pose(lift,calm):mode==='replay'?cameraAt(t,lift):free;
  const f=walking?player.floor:mode==='view'?viewFloor:nearestFloor(pose.y-1.3);
  camera.position.set(pose.x,pose.y,pose.z);
  camera.rotation.set(pose.pitch*rad,pose.yaw*rad,pose.roll*rad,'YXZ');
  // The hand is low in the 9:16 frame. Keep its vertical field through
  // the hall press even when the rest of the view is opened up sideways.
  const macro=mode==='replay'?
    THREE.MathUtils.smoothstep(t,6.05,7.58)*(1-THREE.MathUtils.smoothstep(t,8.52,10.22)):0;
  camera.fov=pose.fov-(camera.aspect>1?9*(1-macro):0);
  // Keep both call indicators visible below the toolbar on tall phones.
  if(walking)camera.fov=Math.max(camera.fov,Math.min(88,2*Math.atan(Math.tan(23*rad)/camera.aspect)/rad));
  // Keep enough depth precision to separate trim on the far side of
  // the road while retaining a close focus for fingertips and key film.
  camera.near=f===1?.006+.05*THREE.MathUtils.smoothstep(pose.z,-1.3,.22):.006;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  cabin.position.y=lift.y;
  const riding=inCabin(pose);
  cabin.visible=riding || (lift.door>0 && Math.abs(pose.y-lift.y)<3);
  building.visible=!riding || lift.door>0;
  if(building.visible){
    hall.update(f,lift,t);
    // Keep the surveyed umbrella stand and paper on the office door for
    // either interpretation of the hall indicator. Floor labels stay live.
    upper.update(f,cabin.visible?lift.door:0,f===lift.origin?10:f);
    ground.visible=f===1;
    if(ground.visible) night.update(t,q,pose);
  }
  renderer.info.reset();
  visitor.update({t,pose:haunted?.reflection(pose,lift)??pose,lift,mode,q});
  const other=haunted?.stranger;
  if(stranger) {
    const base=other&&(other.car?lift.y:floorY(other.floor));
    // Its breathing clock is far slower than yours.
    stranger.update(other?{t:t*.45,lift,mode:'explore',q,mirrorOnly:other.mirror,gloom:other.gloom,
      pose:{x:other.x,y:base+D.eye,z:other.z,yaw:other.yaw,pitch:other.pitch,roll:0}}:null);
    stranger.setReflection(true);
    veil.position.set(0,lift.y+D.doorH/2,D.landingZ-.03);
    veil.material.opacity=haunted?.96*haunted.dark:0;
    veil.visible=!!haunted&&riding;
  }
  if(cabin.visible) car.update(lift,t,q,walking?activeButton:null,pose,mode==='title'?null:visitor.occluder);
  visitor.setReflection(mode!=='title'&&!haunted?.replaced);
  reflect(camera,f,lift,q);
  visitor.setReflection(false);
  if(stranger){stranger.setReflection(false);veil.visible=false}
  if(opticsOn) film(scene,camera,{q,t,mode,f,lift,haunted});
  else renderer.render(scene,camera);
  if(warming)return;
  renderer.getContext().flush();
  const {calls,triangles}=renderer.info.render;
  const aim=walking?target.pick(player,width,height):null;
  current={t,mode,floor:f,frozen,q,pose,lift,calls,triangles,width,height,riding,haunt:haunted&&{loop:haunted.loop,subtitle:haunted.subtitle,closing:haunted.closing},
    action:aim?.action??null, reachable:!!aim?.reachable, blocked:walking&&player.blocked};
  if(ui){
    const p=input.pointer;
    const hover=walking&&p?target.pick(player,width,height,p.x,p.y,p.touch):null;
    ui.update(current,hover);
  }
  sound.update({t,...pose,lift,mode,paused:mode==='title'||frozen||probe.active||document.hidden});
  sound.haunt(haunted,haunted?.takeCues());
  if(haunted?.closing?.done&&!frozen)title();
}
function loop(now) {
  const dt=clamp((now-prev)/1000,0,.1);
  prev=now;
  if(!frozen&&!contextLost){
    const begin=performance.now();
    if(mode==='explore') {
      player.step(dt,input.input());
      t=player.time;
    } else if(mode==='title'){
      t+=dt;
      if(now-lastTitle<1000/24){requestAnimationFrame(loop);return}
      lastTitle=now;
    } else if(mode==='view'){
      t+=dt;
    } else {
      t+=dt*(probe.active?probe.speed:1);
      if(t>=50) {
        frozen=true;
        t=50;
      }
    }
    render();
    probe.tick(current,begin,performance.now(),renderer);
  }
  requestAnimationFrame(loop);
}
function redraw(){resize();render();ui?.layout()}
function mute(v){sound.mute(v);if(!v)startSound()}
function quality(n){q=qualityIndex(n,q);redraw()}
function setFill(v){fill=!!v;redraw()}
if(!frozen&&mode!=='view'&&warm){resize();prepare()}
if(hud)ui=interfacePanel(prefs,{
  canvas,input,title,explore,stayLate,replay,play,pause,seek,quality,mute,
  state:()=>current,filled:()=>fill,fill:setFill
});
window.addEventListener('resize',redraw);
// A suspended tab can lose the GPU context while a still is on screen.
// Keep time fixed and redraw it once Three has restored the renderer.
canvas.addEventListener('webglcontextlost',()=>{
  contextLost=true;
  input.reset();
  sound.update({t,...current.pose,lift:current.lift,mode,paused:true});
});
canvas.addEventListener('webglcontextrestored',()=>{
  contextLost=false;
  renderer.info.autoReset=false;
  primed=false;
  redraw();
  prev=performance.now();
});
let resumeExplore=false;
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    resumeExplore=mode==='explore'&&!frozen;
    if(!frozen&&mode!=='title')pause();
  } else if(resumeExplore){
    resumeExplore=false;
    if(mode==='explore')play();
  }
});
if(mode==='explore')(initial.haunt?stayLate:explore)(initial.haunt?{freeze:initial.explore.freeze}:initial.explore);
else if(mode==='view')view(initial.view);
else if(mode==='title')title();
else {resize();render();if(!frozen&&hud)startSound()}
document.getElementById('boot')?.remove();
window.game={ready:true,debug:{
  state:()=>current,seek,view,explore,stayLate,title,haunting:()=>haunted,replay,advance,
  turn:(yaw,pitch)=>{player?.turn(yaw,pitch); render()},
  targets:()=>mode!=='explore'?[]:target.list(player,width,height).map(({btn,...summary})=>summary),
  press:action=>{
    if(mode!=='explore')return false;
    return activate((player.riding?car.buttons:hall.buttons).find(btn=>btn.action===action));
  },
  audio:()=>({state:sound.ctx?.state,muted:sound.muted,paused:sound.paused}),
  mute:v=>ui?ui.volume(v):mute(v),
  measure:(speed=1)=>{
    if(warm)prepare();
    seek(0);
    probe.start(Number.isFinite(speed)&&speed>0?speed:1);
    requestAnimationFrame(()=>{frozen=false;prev=performance.now()});
  },
  report:()=>probe.data,passes:()=>inspectPasses(renderer,render),
  play,pause,quality,
  effects:v=>{opticsOn=!!v;render()},fill:setFill
}};
prev=performance.now();
requestAnimationFrame(loop);
