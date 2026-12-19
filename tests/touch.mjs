import assert from 'node:assert/strict';
import { Mesh, PerspectiveCamera, PlaneGeometry } from 'three';
import { access } from '../src/car/layout.js';
import { COP, D, floorY } from '../src/dimensions.js';
import { Explorer } from '../src/walk.js';
import { controls, selection } from '../src/interaction.js';

// The fixed return occludes the nearest row of the side panel
// while the viewer is still crossing the two sills. Entering the
// cabin must unlock the keys in the same frame as the HUD change.
{
  const p=new Explorer({floor:10,x:.214,z:.585,yaw:0,door:1});
  p.step(.668,{forward:1});
  p.step(.4);
  assert.ok(p.z>D.carDoorZ && p.z<(D.landingZ+D.carDoorZ)/2);
  assert.ok(p.blocked && !p.riding);
  const mesh=new Mesh(new PlaneGeometry(COP.keyW*1.15,COP.keyH*1.16));
  const key=access.keys.find(k=>k.action===4);
  mesh.rotation.y=-Math.PI/2;
  mesh.position.set(access.x,access.y+key.v+floorY(10),access.z+key.u);
  mesh.updateMatrixWorld();
  const camera=new PerspectiveCamera(76,9/16,.006,120);
  const probe=selection(camera,{buttons:[{action:4,mesh}]},{buttons:[]});
  function aimed(){
    camera.position.copy(p.pose());
    camera.lookAt(mesh.position);
    camera.updateMatrixWorld();
    return probe.pick(p,540,960);
  }
  assert.equal(aimed(),null);
  p.step(.26,{forward:1});
  assert.ok(p.riding);
  assert.equal(aimed().action,4);
}

// Two adjacent keys, with the same hit planes as the main station. Keep
// the camera projection and pointer handlers real without needing WebGL.
const width=390, height=844, rad=Math.PI/180;
const hit=new PlaneGeometry(COP.keyW*1.15,COP.keyH*1.16);
const buttons=[1,7].map(action=>{
  const mesh=new Mesh(hit);
  mesh.position.set(COP.x+(action===1?COP.dx:-COP.dx),floorY(10)+COP.firstY,COP.capZ);
  mesh.rotation.y=Math.PI;
  mesh.visible=false;
  mesh.updateMatrixWorld();
  return {action,mesh};
});
function station(){
  const view=new EventTarget();
  const doc=Object.assign(new EventTarget(),{defaultView:view});
  const canvas=Object.assign(new EventTarget(),{
    ownerDocument:doc,style:{},clientWidth:width,clientHeight:height,
    focus(){},getBoundingClientRect:()=>({x:0,y:0})
  });
  const player=new Explorer({inside:true,x:-.15,z:-1.1,yaw:145,pitch:-18});
  const camera=new PerspectiveCamera(88,width/height,.006,120);
  const target=selection(camera,{buttons},{buttons:[]});
  function pick(x,y,touch){
    const hit=target.pick(player,width,height,x,y,touch);
    return hit?.reachable?hit.btn:null;
  }
  const input=controls(canvas,{
    active:()=>true,sensitivity:()=>1,sound(){},turn:(a,b)=>player.turn(a,b),
    pick,press:button=>player.press(button)
  });
  function frame(dt){
    player.step(dt,input.input());
    const pose=player.pose();
    camera.position.copy(pose);
    camera.rotation.set(pose.pitch*rad,pose.yaw*rad,pose.roll*rad,'YXZ');
    camera.updateMatrixWorld();
  }
  function point(type,x,y,touch=true,id=2){
    canvas.dispatchEvent(Object.assign(new Event('pointer'+type),{
      button:0,pointerType:touch?'touch':'mouse',pointerId:id,clientX:x,clientY:y
    }));
  }
  const key=code=>view.dispatchEvent(Object.assign(new Event('keydown'),{code}));
  function strafe(touch){
    if(touch){
      point('down',70,650,true,1);
      point('move',128,650,true,1);
    } else key('KeyD');
    frame(.18);
    return target.list(player,width,height).find(k=>k.action===1);
  }
  return {player,camera,input,point,key,frame,strafe,pick,doc,canvas,
    preview:(x,y)=>input.preview(target.pick(player,width,height,x,y,true))};
}

// Start the tap on 1 and take one walking step before the first preview.
// At 30 Hz the same pixel now hits 7. Even at 60 Hz a slightly off-centre
// tap can switch columns. A hidden HUD must give the same result.
for(const [fps,offset,after] of [[120,0,1],[60,0,1],[60,6,7],[40,0,7],[30,0,7],[20,0,7]]){
  for(const mode of ['touch','no HUD','mouse']){
    const s=station(), touch=mode!=='mouse';
    const {x:centre,y}=s.strafe(touch), x=centre+offset;
    assert.equal(s.pick(x,y,touch)?.action,1);
    s.point('down',x,y,touch);
    s.frame(1/fps);
    // The longest step moves both keys outside the narrower mouse margin.
    assert.equal(s.pick(x,y,touch)?.action,!touch&&fps===20?undefined:after);
    if(mode==='touch')assert.equal(s.preview(x,y),after===1);
    s.point('up',x,y,touch);
    assert.deepEqual([...s.player.lift.lit],after===1?[1]:[],mode+' at '+fps+' Hz');
    if(touch)assert.equal(s.input.input().right,1,'the other thumb must keep walking');
  }
}

// Once the preview is cancelled, looking back at the original key before
// lifting the finger cannot reinstate a press that has disappeared.
{
  const s=station(),{x,y}=s.strafe(true);
  const saved=s.camera.clone();
  s.point('down',x,y);
  assert.ok(s.preview(x,y));
  s.frame(1/30);
  assert.equal(s.preview(x,y),false);
  s.camera.copy(saved);
  assert.equal(s.pick(x,y,true)?.action,1);
  s.point('up',x,y);
  assert.equal(s.player.lift.push,0);
}

// A key moving under a previously empty touch must not activate either.
{
  const s=station(),{x,y}=s.strafe(true);
  assert.equal(s.pick(x-24,y,true),null);
  s.point('down',x-24,y);
  s.frame(1/30);
  assert.equal(s.pick(x-24,y,true)?.action,1);
  s.point('up',x-24,y);
  assert.equal(s.player.lift.push,0);
}
// Without a moving view, rolling a thumb within the tap tolerance should
// activate the previewed key even if the release pixel is nearer its peer.
{
  const s=station(),{x,y}=s.strafe(true);
  s.point('down',x+12,y);
  assert.equal(s.preview(x+12,y),true);
  assert.equal(s.pick(x+17,y,true)?.action,7);
  s.point('up',x+17,y);
  assert.deepEqual([...s.player.lift.lit],[1]);
}
// Locked clicks and the keyboard use the central ray immediately.
for(const mode of ['KeyE','Space','locked']){
  const s=station();
  s.frame(0);
  s.camera.lookAt(buttons[0].mesh.position);
  s.camera.updateMatrixWorld();
  if(mode==='locked'){
    s.doc.pointerLockElement=s.canvas;
    s.point('down',5,5,false);
  } else s.key(mode);
  assert.deepEqual([...s.player.lift.lit],[1],mode);
}
console.log('Touch and mouse targeting passed at 20–120 Hz, including hidden HUD, thumb roll, keyboard and locked clicks.');
