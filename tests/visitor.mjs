import assert from 'node:assert/strict';
import { Group, Vector3, Matrix4, MathUtils } from 'three';
import { cameraAt } from '../src/path.js';
import { Lift, replayLift, replayPresses } from '../src/lift.js';
import { D, COP, floorY } from '../src/dimensions.js';
import { buttonTravel, buttonDepth } from '../src/car/layout.js';
import { createVisitor } from '../src/visitor/index.js';
import { foot, gait, stance } from '../src/visitor/stride.js';
import { J, digit, optic } from '../src/visitor/pattern.js';
import { cameraLens, wristSocket, phoneCase } from '../src/visitor/portrait.js';

function assertGrip(mesh) {
  const {position,bones,field}=mesh.geometry.attributes;
  const {width,height,radius,back,screen,lensRadius}=phoneCase;
  const contacts=new Set();
  const lenses=new Set();
  for(let i=0;i<position.count;i++) {
    if(bones.getX(i)!==J.phone)continue;
    const x=position.getX(i), y=position.getY(i), z=position.getZ(i);
    if(field.getW(i)===optic){
      const index=field.getZ(i);
      const r=Math.hypot(x-cameraLens[0],y-cameraLens[1]-(index>0?.023:0));
      assert.ok(r<=lensRadius+1e-7 && z< -back,'glass outside optical mount');
      if(Math.hypot(r,z-cameraLens[2])<1e-7)lenses.add(index);
    }
    if(field.getW(i)!==digit)continue;
    const edge=Math.hypot(Math.max(0,Math.abs(x)-width*.5+radius),
      Math.max(0,Math.abs(y)-height*.5+radius))-radius;
    const gap=Math.max(edge,Math.abs(z)-(z<0?back:screen));
    assert.ok(gap>-.00001,'finger inside handset');
    if(z<0)assert.ok(Math.hypot(x-cameraLens[0],y-cameraLens[1])>lensRadius+.001,'lens obstructed');
    if(field.getX(i)>19.5 || gap>.00015)continue;
    contacts.add(z>0?'thumb':y<-.0405?'little':y>.002?'index':y>-.021?'middle':'ring');
  }
  assert.equal(contacts.size,5,'all five fingers should be in contact');
  assert.deepEqual(lenses,new Set([-1,1]),'the lens crowns must coincide with both entrance pupils');
}

// Evaluate the flexion and compression used in the hand vertex shader.
function sampleReach(mesh, inspect) {
  const {position,field}=mesh.geometry.attributes;
  const finger=new Vector3(), axis=new Vector3(1,0,0);
  const contact=mesh.material.uniforms.contact.value;
  const flex=mesh.material.uniforms.flex.value;
  const bends=[[.046,-.47],[.020,-.24]];
  for(let i=0;i<position.count;i++){
    finger.fromBufferAttribute(position,i);
    for(const [height,bend] of bends){
      const u=Math.max(0,Math.min(1,(-position.getY(i)-height+.001)/.002));
      finger.y+=height;
      finger.applyAxisAngle(axis,bend*u*u*(3-2*u)*flex);
      finger.y-=height;
    }
    finger.applyMatrix4(mesh.matrixWorld);
    const depth=(finger.z-contact.x)*contact.y;
    const strain=contact.z*(1-MathUtils.smoothstep(depth,.00024,.0029));
    finger.z+=(contact.x-finger.z)*strain*.79;
    inspect(finger,field.getW(i));
  }
}

// Check the actual pad surface against the cap or the film on the key.
function assertContact(mesh, action, lift) {
  const hall=action==='down', close=action==='close';
  assert.equal(lift.pressed,action==='one'?1:action);
  const x=hall ? D.callX : COP.x+(close?-COP.dx:COP.dx);
  const y=hall ? floorY(lift.origin)+D.callY-.5*D.callStep : lift.y+(close?COP.openY:COP.firstY);
  const travel=hall?1:buttonDepth(lift.pressTime);
  const z=hall ? .02244+.0045/2 : COP.capZ-.0006+buttonTravel*travel;
  const contact=mesh.material.uniforms.contact.value;
  assert.ok(Math.abs(z-contact.x)<1e-8 && Math.abs(travel-contact.z)<1e-8);
  let distance=Infinity, nearest;
  sampleReach(mesh,(finger,index)=>{
    const radius=Math.hypot(finger.x-x,1.16*(finger.y-y));
    const rim=hall?0:buttonTravel*travel*MathUtils.smoothstep(radius,.011,.025);
    const gap=(finger.z-z+rim)*(hall?1:-1);
    if(gap<distance){
      distance=gap;
      nearest={x:finger.x,y:finger.y,index};
    }
  });
  assert.ok(Math.abs(distance)<.0004,action+' contact distance '+distance);
  assert.equal(nearest.index,1,'index finger must make contact');
  assert.ok(Math.abs(nearest.x-x)<.018 && Math.abs(nearest.y-y)<.017,action+' misses cap');
}

function assertLinks(joints) {
  for(const i of [J.leftArm,J.rightArm,J.leftLeg,J.rightLeg]){
    const arm=i===J.leftArm || i===J.rightArm;
    const length=matrix=>{
      const m=matrix.elements;
      return Math.hypot(m[4],m[5],m[6]);
    };
    assert.ok(Math.abs(length(joints[i])*(arm ? .287 : .386)-(arm ? .301 : .414))<1e-6,'upper limb stretch');
    assert.ok(Math.abs(length(joints[i+1])*(arm ? .247 : .382)-(arm ? .261 : .408))<1e-6,'lower limb stretch');
  }
}

// Match the lower coat and sling deformation in the figure vertex shader.
// Each thigh pushes the same original point, so retain the unmodified XZ.
function drape(p,joints,y,z,crouch){
  const rise=crouch*(1-MathUtils.smoothstep(z,-.127,.019))*(1-MathUtils.smoothstep(y,.768,1));
  p.y+=.103*rise;
  p.z-=.057*rise;
  const x0=p.x,z0=p.z;
  for(const id of [J.rightLeg,J.leftLeg]){
    const m=joints[id].elements;
    const down=m[13]-p.y;
    const t=MathUtils.clamp(down/m[5],0,.22);
    const dx=x0-m[12]+t*m[4],dz=z0-m[14]+t*m[6];
    const r=Math.hypot(dx/.104,dz/.124);
    const over=1-r;
    const push=.44*(over+Math.sqrt(over*over+.021))/Math.max(.1,r)*MathUtils.smoothstep(down,-.068,.009);
    p.x+=dx*push;
    p.z+=dz*push;
  }
}

// Sample the transformed surfaces at the worst corners for phones, elbows,
// coat, sling, soles and cuffs.
function assertRoom(body,joints,lift,stride=17) {
  for(const {object} of body.levels)assertSurfaceInRoom(object,joints,lift,stride);
}
function assertSurfaceInRoom(mesh,joints,lift,stride){
  const {position,bones}=mesh.geometry.attributes;
  const crouch=mesh.material.uniforms.crouch.value;
  const p=new Vector3(),q=new Vector3();
  for(let i=0;i<position.count;i+=stride){
    const bone=bones.getX(i);
    p.fromBufferAttribute(position,i);
    q.copy(p).applyMatrix4(joints[bones.getY(i)]);
    p.applyMatrix4(joints[bone]).lerp(q,bones.getZ(i));
    if((bone===J.coat || bone===J.sling) && p.y<1)drape(p,joints,position.getY(i),position.getZ(i),crouch);
    p.applyMatrix4(mesh.matrixWorld);
    const ax=Math.abs(p.x), y=p.y-lift.y;
    assert.ok(y>-.001,'below floor');
    if(p.z<D.front){
      assert.ok(ax<D.carW/2+.001 && p.z>D.rear-.001,'outside car');
      if(Math.abs(y-D.rail)<.018 && ax<.69)assert.ok(p.z>D.rear+.084,'crosses rail');
      if(y>.733&&y<1 && p.z>-.88 && p.z<-.49)assert.ok(p.x<D.carW/2-.027,'crosses accessible panel');
    } else if(p.z<-.001){
      assert.ok(ax<D.doorW/2+.001 && ax<D.travel*lift.door+.001,'crosses door or jamb');
    }
  }
}

// The full Web Audio test listens for these two hits. A change to the
// phone pose must not drag the heel off the threshold as weight transfers.
function thresholdSteps() {
  const walk=gait();
  for(const time of [25.43,44.8]) {
    const step=walk({mode:'replay',t:time});
    const print=step.prints.find(p=>p.time===time);
    assert.ok(print.z>D.front+.013 && print.z<D.landingZ+.018);
    assert.ok(Math.abs(print.x)<D.doorW/2);
    for(let i=0;i<48;i++) {
      const t=time+i/120, lift=replayLift(t);
      const frame={mode:'replay',t,lift,pose:cameraAt(t,lift)};
      const r=stance(frame);
      const {ankle}=foot(-1,walk(frame,r),r);
      const x=r.x+ankle.x*r.facing+ankle.z*r.lateral;
      const z=r.z+ankle.z*r.facing-ankle.x*r.lateral;
      assert.ok(Math.hypot(x-print.x,z-print.z,ankle.y-.082)<.002,'heel left sill at '+t);
    }
  }
}

export function runVisitorTests() {
  thresholdSteps();
  const scene=new Group(), actor=createVisitor(scene);
  let body,hand,shadow;
  scene.traverse(obj=>{
    if(obj.isLOD)body=obj;
    if(obj.material?.uniforms?.flex)hand=obj;
    if(obj.material?.uniforms?.sole)shadow=obj;
    if(!obj.geometry)return;
    const {attributes,index}=obj.geometry;
    for(const attribute of Object.values(attributes)) {
      assert.ok(attribute.array.every(Number.isFinite));
      assert.equal(attribute.count,attributes.position.count);
    }
    const normal=new Vector3();
    for(let i=0;i<attributes.normal.count;i++){
      normal.fromBufferAttribute(attributes.normal,i);
      assert.ok(normal.lengthSq()>.99,'collapsed visitor section');
    }
    assert.ok(index.array.every(i=>i<attributes.position.count));
  });
  const cloth=body.children[0].material.uniforms;
  for(const {object} of body.levels)assertGrip(object);
  const joints=cloth.pose.value;
  const soles=shadow.material.uniforms.sole.value;
  const support=shadow.material.uniforms.support.value;
  assert.equal(shadow.parent,body);
  assert.ok(shadow.material.transparent && !shadow.material.depthWrite);
  assert.equal(soles[0],joints[J.leftLeg+2]);
  assert.equal(soles[1],joints[J.rightLeg+2]);
  function frame(t,mode='replay',origin=10){
    const lift=replayLift(t,origin);
    actor.update({t,pose:cameraAt(t,lift),lift,mode,q:2});
    scene.updateMatrixWorld(true);
    if(mode==='replay' && t<10 && hand.parent.visible) {
      const projected=y=>new Vector3(0,y,0).applyMatrix4(hand.matrixWorld);
      assert.ok(actor.fingertip.distanceTo(projected(-.008))<1e-7,'stale steel reflection');
      assert.ok(actor.knuckle.distanceTo(projected(-.052))<1e-7);
    } else {
      assert.equal(actor.fingertip.lengthSq()+actor.knuckle.lengthSq(),0);
    }
    return lift;
  }
  let previous,rest;
  const clearance=[0,0];
  for(let i=0;i<=3000;i++){
    const lift=frame(i/60);
    assertLinks(joints);
    const cuff=new Vector3(0,-.534,0).applyMatrix4(joints[J.rightArm+1]);
    const wrist=new Vector3(...wristSocket).applyMatrix4(joints[J.phone]);
    assert.ok(cuff.distanceTo(wrist)<1e-6,'phone grip detached from cuff');
    if(i/60>=26.37 && i/60<=26.73) {
      const lens=new Vector3(...cameraLens).applyMatrix4(joints[J.phone]).applyMatrix4(body.matrixWorld);
      assert.ok(lens.distanceTo(cameraAt(i/60,lift))<1e-6,'rear lens misses camera');
      assertRoom(body,joints,lift,1);
    }
    assert.ok(Math.abs(cloth.lightAxis.value.lengthSq()-1)<1e-7);
    assert.ok(support.toArray().every(x=>x===0 || x===1));
    for(const matrix of joints)assert.ok(matrix.elements.every(Number.isFinite));
    assert.ok(body.matrixWorld.elements.every(Number.isFinite));
    if(hand.parent.visible)assert.ok(hand.matrixWorld.elements.every(Number.isFinite));
    if(previous)assert.ok(previous.distanceTo(body.position)<.12,'body jumped at '+i/60);
    previous=body.position.clone();
    const ankles=[joints[J.leftLeg+2].elements[13],joints[J.rightLeg+2].elements[13]];
    if(!rest)rest=ankles;
    const heights=ankles.map((y,side)=>y-rest[side]);
    assert.ok(Math.abs(Math.min(...heights))<.0001,'missing foot support at '+i/60);
    for(let side=0;side<2;side++)clearance[side]=Math.max(clearance[side],heights[side]);
  }
  assert.ok(clearance.every(d=>d>.04),'both feet must take steps');
  // During a press the free hand must pass around the bag on the
  // way up and back. Check the solid core in the strap's own frame.
  const inverse=new Matrix4(),wrist=new Vector3();
  for(const [start,end] of [[6.88,7.23],[8.64,9.02],[26.69,27.03],[30.89,31.25]]) {
    for(let i=Math.floor(start*120);i<=end*120;i++) {
      frame(i/120);
      inverse.copy(joints[J.sling]).invert();
      wrist.setFromMatrixPosition(joints[J.leftHand]).applyMatrix4(inverse);
      const dx=wrist.x+.096, dz=wrist.z+.136+.22*dx-1.123*dx*dx;
      assert.ok(Math.abs(dx)>.088 || Math.abs(dz)>.029 || Math.abs(wrist.y-.895)>.06,
        'wrist intersects the sling at '+i/120);
    }
  }
  // The camera crosses first. Sample finely on either side of the
  // threshold to catch discontinuities in elbow and toe clearance.
  const landmarks=[
    [J.leftArm,-.287,4],[J.rightArm,-.287,4],
    [J.leftLeg+2,0,5.5],[J.rightLeg+2,0,5.5]
  ];
  for(const [start,end] of [[25.15,26.03],[44.39,44.72]]) {
    const last=[];
    for(let i=Math.floor(start*240);i<=end*240;i++) {
      frame(i/240);
      for(const [id,y,maxSpeed] of landmarks) {
        const p=new Vector3(0,y,0).applyMatrix4(joints[id]).applyMatrix4(body.matrixWorld);
        if(last[id])assert.ok(p.distanceTo(last[id])*240<maxSpeed,'limb jumped at '+i/240);
        last[id]=p;
      }
    }
  }
  function signature(t){
    frame(t);
    const state=[body.matrixWorld,...joints,cloth.lightAxis.value,cloth.screen.value,support]
      .map(value=>value.toArray());
    state.push(cloth.inside.value,cloth.night.value,cloth.blink.value,cloth.crouch.value);
    if(hand.parent.visible){
      const u=hand.material.uniforms;
      state.push(hand.matrixWorld.toArray(),u.contact.value.toArray(),u.flex.value,u.motion.value,u.glow.value);
    }
    return state;
  }
  for(const t of [0,7.95,8.31,25,26.5,27,28.36,29.1,30.13,37,41.5,44.9,50]){
    const expected=signature(t);
    frame(t+.2,'explore');
    frame(26.4,'view');
    frame(29.41);
    assert.deepEqual(signature(t),expected);
  }
  for(const origin of [10,3])for(const [action,t] of Object.entries(replayPresses)){
    const lift=frame(t,'replay',origin);
    actor.setReflection(true);
    assert.ok(body.visible);
    assert.equal(scene.getObjectById(shadow.id),shadow);
    let visible=false;
    scene.traverseVisible(obj=>{if(obj===shadow)visible=true;});
    assert.ok(visible);
    actor.setReflection(false);
    assert.ok(!body.visible && hand.parent.visible);
    scene.traverseVisible(obj=>assert.notEqual(obj,shadow));
    assertContact(hand,action,lift);
    for(const delta of [.011,.022,.065,.115,.151,.167]){
      const pressed=frame(t+delta,'replay',origin);
      assertContact(hand,action,pressed);
    }
    frame(t,'explore');
    assert.ok(!hand.parent.visible);
  }
  for(let i=0;i<=20;i++){
    const lift=frame(29.5+i/30);
    assertRoom(body,joints,lift,1);
    sampleReach(hand,p=>assert.ok(Math.abs(p.x)<D.carW*.5,'wrist crosses the side mirror'));
  }
  let n=0;
  const parked=new Lift(10).snapshot();
  for(const [x,z,door] of [[-.57,-.65,0],[.536,-.65,0],[-.57,-1.60,0],[.536,-1.60,0],
    [-.233,-.285,1],[.233,-.44,1]]){
    const lift={...parked,door};
    for(const yaw of [-150,-90,-30,30,90,150]){
      const heights=[];
      for(const crouch of [0,.368])for(const pitch of [-85,0,85]){
        const pose={x,y:lift.y+D.eye-crouch,z,yaw,pitch,roll:0};
        actor.update({t:++n,mode:'explore',pose,lift,q:2});
        scene.updateMatrixWorld(true);
        assertLinks(joints);
        assertRoom(body,joints,lift);
        assert.ok(!hand.parent.visible && !body.visible);
        assert.deepEqual(support.toArray(),[1,1,door]);
        heights.push(cloth.screen.value.y);
      }
      assert.ok(heights[0]-heights[3]>.29,'handset follows crouch');
      assert.ok(heights[2]-heights[0]>.25,'handset follows upward gaze');
    }
  }
  for(const [yaw,pitch] of [[140,85],[150,30],[147,37]]){
    const pose={x:-.57,y:parked.y+D.eye,z:-1.6,yaw,pitch,roll:0};
    actor.update({t:++n,mode:'explore',pose,lift:parked,q:2});
    scene.updateMatrixWorld(true);
    assertRoom(body,joints,parked,1);
  }
  console.log('Visitor passed 3,001 replay poses, '+n+' Explore poses, grip and lens alignment, sole support, deterministic seeks and 21 key contacts per replay origin.');
}
