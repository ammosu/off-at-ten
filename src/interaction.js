import * as THREE from 'three';

// Raycast against the actual cap in the hall and each independent contact
// area in the car. The front wall and its return face the interior, so
// none of these contacts can be reached through the backs of the doors.
export function selection(camera, car, hall) {
  const ray=new THREE.Raycaster();
  const ndc=new THREE.Vector2();
  const here=new THREE.Vector3(), facing=new THREE.Vector3();
  const direction=new THREE.Vector3();
  function list(player,width,height) {
    const targets=[];
    camera.getWorldDirection(direction);
    const inside=player.riding;
    for(const btn of inside?car.buttons:hall.buttons) {
      const {mesh,action}=btn;
      if(!inside&&!mesh.visible)continue;
      here.setFromMatrixPosition(mesh.matrixWorld);
      const distance=here.distanceTo(camera.position);
      facing.set(0,0,1).transformDirection(mesh.matrixWorld);
      const view=here.sub(camera.position);
      if(direction.dot(view)<=0 || facing.dot(view)>-.06*distance)continue;
      here.add(camera.position).project(camera);
      if(Math.abs(here.x)>1.2||Math.abs(here.y)>1.2||here.z>1)continue;
      const px=(here.x+1)*width*.5, py=(1-here.y)*height*.5;
      targets.push({btn,action,x:px,y:py,distance,reachable:distance<=(inside?1.48:1.58)});
    }
    return targets;
  }
  function pick(player,width,height,x=width/2,y=height/2,touch=false) {
    ndc.set(2*x/width-1,1-2*y/height);
    ray.setFromCamera(ndc,camera);
    // Resolve overlaps by the nearest centre to the pointing ray. Allow
    // a small finger-sized margin when the physical cap is only a few pixels.
    let nearest=null,best=Infinity;
    for(const target of list(player,width,height)){
      const metric=Math.hypot(target.x-x,target.y-y);
      if(metric>=best)continue;
      if(metric<(touch?20:9)||ray.intersectObject(target.btn.mesh,false).length){
        best=metric;
        nearest=target;
      }
    }
    return nearest;
  }
  return {list,pick};
}

const moves=new Set([
  'KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown',
  'ShiftLeft','ShiftRight','KeyC','KeyE','Space','KeyL'
]);

export function controls(canvas, api) {
  const doc=canvas.ownerDocument, view=doc.defaultView;
  const down=new Map();
  const touches=new Map();
  let pointer=null,stick=null,usingTouch;
  let lockFailedUntil=0,wasLocked=false,releasedAt=-Infinity;
  const locked=()=>doc.pointerLockElement===canvas;
  const key=code=>Number(down.has(code));
  function pressCentre(){
    const button=api.pick();
    if(button)api.press(button);
  }
  function reset() {
    touches.clear();
    down.clear();
    stick=pointer=null;
    lockFailedUntil=0;
  }
  // A short arrow tap needs to fit within a single row even from the
  // back rail. Ramp to a normal walking turn when the key stays held.
  function aim(code) {
    const held=down.get(code);
    if(!held)return 0;
    held.sampled=true;
    const t=Math.max(0,Math.min(1,(performance.now()-held.start-71)/163));
    return .194+.806*t*t*(3-2*t);
  }
  function input() {
    return {
      forward:key('KeyW')-key('KeyS')-(stick?.dy||0),
      right:key('KeyD')-key('KeyA')+(stick?.dx||0),
      yaw:99*(aim('ArrowLeft')-aim('ArrowRight'))*api.sensitivity(),
      pitch:74*(aim('ArrowUp')-aim('ArrowDown'))*api.sensitivity(),
      fast:down.has('ShiftLeft')||down.has('ShiftRight'),crouch:down.has('KeyC')
    };
  }
  function point(e) {
    const rect=canvas.getBoundingClientRect();
    return {x:e.clientX-rect.x,y:e.clientY-rect.y};
  }
  function look(dx,dy,touch=false){
    const rate=api.sensitivity()*(touch?104/Math.min(canvas.clientWidth,canvas.clientHeight):.162);
    api.turn(-dx*rate,-dy*rate);
  }
  canvas.style.touchAction='none';
  canvas.tabIndex=-1;
  canvas.addEventListener('contextmenu',e=>{if(usingTouch&&api.active())e.preventDefault()});
  canvas.addEventListener('pointerdown',e=>{
    if(!api.active()||e.button!==0)return;
    e.preventDefault();
    // preventDefault also keeps a previously clicked toolbar button
    // focused. Return keyboard control to the view on a direct gesture.
    canvas.focus({preventScroll:true});
    api.sound();
    lockFailedUntil=0;
    if(locked()){pressCentre();return}
    const {x,y}=point(e);
    const touch=e.pointerType!=='mouse';
    usingTouch=touch;
    // The newest finger owns tap preview. An earlier thumb can still
    // steer, but a second finger turning the camera must never redirect
    // the first finger's tap to a different floor.
    if(touch)for(const old of touches.values())if(old.touch)old.skipPress=true;
    const move=touch && x<canvas.clientWidth*.42 && y>canvas.clientHeight*.50 && !stick;
    if(move)stick={x,y,dx:0,dy:0,active:false};
    pointer=touch ? {x,y,touch,id:e.pointerId} : null;
    // Record the physical switch in the picture the viewer touched. A
    // walking step can cross a whole key before the first HUD preview.
    const button=api.pick(x,y,touch);
    touches.set(e.pointerId,{x,y,ox:x,oy:y,move,touch,button,drag:false,slop:touch?7:4,start:performance.now()});
    if(canvas.setPointerCapture && e.isTrusted)canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(!api.active())return;
    if(locked()){look(e.movementX,e.movementY);return}
    const {x,y}=point(e);
    const tracking=touches.get(e.pointerId);
    if(!tracking){
      pointer=e.pointerType==='mouse'?{x,y}:null;
      return;
    }
    const dx=x-tracking.ox,dy=y-tracking.oy;
    // Keep the original point while deciding between a tap and a drag.
    // Deliver the first few pixels too, regardless of event coalescing.
    if(!tracking.drag){
      if(Math.hypot(dx,dy)<=tracking.slop)return;
      tracking.drag=true;
      if(pointer?.id===e.pointerId)pointer=null;
      // Sliding off a deliberately held key cancels the preview, even
      // where the lower station overlaps the walking area.
      tracking.cancel=tracking.touch && tracking.button && performance.now()-tracking.start>150;
    }
    if(tracking.cancel)return;
    if(tracking.move && stick) {
      const length=Math.max(48,Math.hypot(dx,dy));
      stick.active=true;
      stick.dx=dx/length;stick.dy=dy/length;
    } else look(x-tracking.x,y-tracking.y,tracking.touch);
    tracking.x=x;tracking.y=y;
  });
  function release(e) {
    const tracking=touches.get(e.pointerId);
    touches.delete(e.pointerId);
    if(pointer?.id===e.pointerId)pointer=null;
    if(!tracking)return;
    if(tracking.move)stick=null;
    if(e.type==='pointerup'&&api.active()&&tracking.button&&!tracking.drag&&!tracking.skipPress){
      const {x,y}=point(e);
      // A fast swipe may end before the browser delivers any move event.
      if(Math.hypot(x-tracking.ox,y-tracking.oy)>tracking.slop)return;
      // Adjacent accessible switches can be just 11 CSS pixels apart.
      // Rolling a fingertip on release must not change the previewed key.
      const button=tracking.touch?api.pick(tracking.ox,tracking.oy,true):api.pick(x,y,false);
      if(button===tracking.button)api.press(button);
    }
  }
  // The current pointing ray is already available to the HUD each
  // frame. Cancel a held preview if walking changed the key underneath.
  function preview(target){
    if(!pointer?.touch)return true;
    const tracking=touches.get(pointer.id);
    if(!tracking)return true;
    const button=target?.reachable?target.btn:null;
    if(tracking.button!==button){
      tracking.skipPress=true;
      pointer=null;
      return false;
    }
    return true;
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,release);
  canvas.addEventListener('pointerleave',e=>{if(!pointer?.touch||pointer.id===e.pointerId)pointer=null});
  view.addEventListener('keydown',e=>{
    if(!api.active()||e.altKey||e.metaKey||e.ctrlKey||!moves.has(e.code))return;
    if(e.target.closest?.('input,select,textarea,[contenteditable=true]'))return;
    if(e.code==='Space' && e.target.closest?.('button'))return;
    e.preventDefault();
    if(e.repeat)return;
    // Tab and Space still operate the focused toolbar. Once the player
    // deliberately starts walking or looking, subsequent presses belong
    // to the cabin again. Leave Shift alone for backward tab navigation.
    if(!e.code.startsWith('Shift')&&e.target.closest?.('button'))canvas.focus({preventScroll:true});
    usingTouch=false;
    if(!pointer?.touch)pointer=null;
    api.sound();
    down.set(e.code,{start:performance.now(),sampled:false});
    if(e.code==='KeyE'||e.code==='Space')pressCentre();
    if(e.code==='KeyL')lock();
  });
  view.addEventListener('keyup',e=>{
    const held=down.get(e.code);
    down.delete(e.code);
    // A quick keypress can begin and end between two animation frames.
    if(held&&!held.sampled&&e.code.startsWith('Arrow')&&api.active()){
      const nudge=.82*api.sensitivity();
      api.turn(e.code==='ArrowLeft'?nudge:e.code==='ArrowRight'?-nudge:0,
        e.code==='ArrowUp'?nudge:e.code==='ArrowDown'?-nudge:0);
    }
  });
  view.addEventListener('blur',reset);
  doc.addEventListener('pointerlockchange',()=>{
    const active=locked();
    if(wasLocked&&!active)releasedAt=performance.now();
    wasLocked=active;
    reset();
    if(active){
      if(api.active())canvas.focus({preventScroll:true});
      else doc.exitPointerLock();
    }
  });
  function lockFailed(){
    if(api.active()&&!locked())lockFailedUntil=performance.now()+2600;
  }
  doc.addEventListener('pointerlockerror',lockFailed);
  async function lock() {
    if(locked())doc.exitPointerLock();
    else if(!canvas.requestPointerLock)lockFailed();
    else try { await canvas.requestPointerLock(); }
    catch { lockFailed() }
  }
  return {
    input,lock,preview,
    get locked(){return locked()},
    get justUnlocked(){return performance.now()-releasedAt<80},
    get lockFailed(){return performance.now()<lockFailedUntil},
    get usingTouch(){return usingTouch},
    get pointer(){return pointer},
    get stick(){return stick?.active?stick:null},
    reset(){reset();if(locked())doc.exitPointerLock()}
  };
}
