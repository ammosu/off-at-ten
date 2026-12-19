// node tools/car-test.mjs [--dist]
// The geometric checks use the source meshes. The pointer trials can use
// either the development page or a freshly built standalone page.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {host} from './host.mjs';

const dir='.work/car-test';
fs.mkdirSync(dir,{recursive:true});

function fixture(T,D,COP,Lift,floorY,createCar,createLandings,buttonTravel) {
  const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});
  renderer.setSize(innerWidth,innerHeight);
  document.body.appendChild(renderer.domElement);
  const scene=new T.Scene();
  scene.background=new T.Color(0xff00ff);
  const camera=new T.PerspectiveCamera(92,1,.006,120);
  const cab=new T.Group(),landing=new T.Group();
  scene.add(cab,landing);
  const car=createCar(cab);
  const levels=createLandings(landing);
  // Close the intended opening just in front of the landing facade.
  // Rays reaching the magenta clear colour escaped through a joint.
  const cover=new T.Mesh(new T.BoxGeometry(2.2,2.18,.024),new T.MeshBasicMaterial({color:0x184129}));
  landing.add(cover);
  const points=[
    [0,1.42,-1.21],[-.55,1.42,-.683],[.51,1.42,-.683],[-.55,1.053,-1.597],
    [.55,1.053,-1.597],[0,1.061,-.621],[-.16,1.42,-.627],[.16,1.053,-.677],
    [0,1.421,-1.594],[.532,1.399,-1.13],[-.541,1.421,-1.126]
  ];
  const crossing=[
    [-.11,1.42,-.329],[.11,1.053,-.329],[0,1.42,-.529],
    [0,1.053,-.177],[.183,1.42,-.375],[-.186,1.053,-.251]
  ];
  const axes=[[0,0],[90,0],[180,0],[-90,0],[0,90],[0,-90]];
  const target=new T.WebGLRenderTarget(innerWidth,innerHeight);
  const bytes=new Uint8Array(innerWidth*innerHeight*4);
  let failures=0,views=0,first=null;
  function survey(floor,door,paired,deck=floorY(floor)) {
    const lift=new Lift(floor).snapshot();
    lift.door=door;
    cab.position.y=deck;
    car.update(lift,31,2);
    landing.visible=paired;
    if(paired) {
      levels.update(floor,lift,31);
      cover.position.set(0,deck+1.075,.010);
    }
    for(const [x,y,z] of door===1?[...points,...crossing]:points) {
      camera.position.set(x,deck+y,z);
      for(const [yaw,pitch] of axes) {
        camera.rotation.set(pitch*Math.PI/180,yaw*Math.PI/180,0,'YXZ');
        renderer.setRenderTarget(target);
        renderer.render(scene,camera);
        renderer.readRenderTargetPixels(target,0,0,innerWidth,innerHeight,bytes);
        views++;
        for(let j=0;j<bytes.length;j+=4) {
          if(bytes[j]!==255||bytes[j+1]!==0||bytes[j+2]!==255)continue;
          failures++;
          if(first)continue;
          first={deck,door,paired,cam:[x,y,z,yaw,pitch],pixel:[j/4%innerWidth,innerHeight-1-Math.floor(j/4/innerWidth)]};
          renderer.setRenderTarget(null);
          renderer.render(scene,camera);
        }
      }
    }
  }
  // A triangle intersecting a key footprint must stay above the face,
  // including when the neighbouring switch pulls down on the film.
  // Use whole vertices even where the real overlap is only partial.
  // Travel is linear in pressure so the extrema occur at 0 or 1.
  function filmClearance(geometry) {
    const keys=car.buttons.map(b=>b.mesh.position).filter(p=>p.z===COP.capZ);
    let pairs=0, minimum=Infinity;
    for(let i=0;i<geometry.index.count;i+=3) {
      const points=[i,i+1,i+2].map(k=>new T.Vector3().fromBufferAttribute(
        geometry.attributes.position,geometry.index.getX(k)));
      const bounds=new T.Box3().setFromPoints(points);
      for(const key of keys) {
        if(bounds.min.x>key.x+COP.keyW/2 || bounds.max.x<key.x-COP.keyW/2
          || bounds.min.y>key.y+COP.keyH/2 || bounds.max.y<key.y-COP.keyH/2)continue;
        pairs++;
        for(const p of points)for(const press of keys) {
          const d=Math.hypot(p.x-press.x,1.16*(p.y-press.y));
          const depth=1-T.MathUtils.smoothstep(d,.011,.025);
          const gap=COP.capZ-p.z+buttonTravel*((press===key?1:0)-depth);
          minimum=Math.min(minimum,gap);
        }
      }
    }
    return {keys:keys.length,pairs,minimum};
  }
  function actuators() {
    let press,clearance;
    cab.traverse(mesh=>{
      const m=mesh.material;
      if(m?.transparent && m.uniforms?.press) {
        press=m.uniforms.press;
        clearance=filmClearance(mesh.geometry);
      }
    });
    const failed=[];
    let count=0;
    for(const key of car.buttons) {
      for(const [remaining,depth] of [[.17,0],[.158,.5],[.12,1],[.0185,.5],[0,0]]) {
        const {action}=key;
        const lift=new Lift(10);
        lift.press(action);
        lift.step(.17-remaining);
        const state=lift.snapshot();
        car.update(state,31,2,key);
        const caps=car.buttons.filter(k=>k.pressure>0);
        const lamps=car.buttons.filter(k=>k.lit);
        const on=typeof action==='number' && (state.lit.includes(action)||state.pressed===action);
        const covered=key.mesh.position.z===D.copZ;
        if(Math.abs(key.pressure-depth)>1e-5 || caps.length!==(depth>0?1:0)
           || lamps.length!==(on?2:0) || lamps.some(k=>k.action!==action)
           || !press || Math.abs(press.value.z-(covered?depth:0))>1e-5) {
          failed.push({action,remaining,covered,depth,measured:key.pressure});
        }
        count++;
      }
    }
    return {count,failed,clearance};
  }
  window.run=()=>{
    survey(10,0,false);
    survey(-2,0,false);
    survey(3,0,false,8.2135);
    survey(10,0,true);
    survey(10,.3,true);
    for(const f of [-2,1,10,12])survey(f,1,true);
    return {failures,first,views,actuators:actuators()};
  };
}

const entry=`<!doctype html>
<meta charset="utf-8">
<style>html,body{margin:0}</style>
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<script type="module">
import * as T from 'three';
import {D,COP,floorY} from '/src/dimensions.js';
import {buttonTravel} from '/src/car/layout.js';
import {Lift} from '/src/lift.js';
import {createLandings} from '/src/landing.js';
import {createCar} from '/src/car/index.js';
(${fixture})(T,D,COP,Lift,floorY,createCar,createLandings,buttonTravel);
</script>`;
fs.writeFileSync(dir+'/fixture.html',entry);
const shapes=await host({
  url:'/'+dir+'/fixture.html',
  size:[528,528],
  steps:[{waitFor:'!!window.run'},'run()',{shot:dir+'/first-leak.png'}]
},dir+'/geometry.json');
const {failures,first,views,actuators}=shapes.steps[1].result;
assert.deepEqual(shapes.console,[]);
assert.equal(failures,0,'Escaped pixels. See '+dir+'/first-leak.png and '+JSON.stringify(first));
assert.equal(actuators.count,170);
assert.deepEqual(actuators.failed,[]);
const {keys,pairs,minimum}=actuators.clearance;
assert.equal(keys,16);
assert.ok(pairs>=keys && minimum>.0001,'Insufficient clearance over a keycap');
console.log(views,'sealed views and',actuators.count,'switch travel checks passed.');
console.log(pairs,'film overlaps have at least',(minimum*1000).toFixed(3),'mm clearance.');

function contact(config,touch) {
  const d=window.game.debug,c=document.querySelector('canvas');
  d.mute(true);
  d.explore({inside:true,...config});
  const targets=d.targets(),failed=[];
  for(const {x,y,action,reachable} of targets) {
    if(x<0||x>innerWidth||y<0||y>innerHeight||!reachable) {
      failed.push([action,'out of reach']);
      continue;
    }
    const event={clientX:x,clientY:y,button:0,pointerId:touch?4:1,pointerType:touch?'touch':'mouse'};
    for(const name of ['pointerdown','pointerup'])c.dispatchEvent(new PointerEvent(name,event));
    d.advance(.027);
    const press=d.state().lift.pressed;
    if(press!==action)failed.push([action,'pressed',press]);
  }
  d.pause();
  return {targets:targets.length,failed};
}
const url=process.argv.includes('--dist')?'/dist/index.html':'/index.html';
const positions=[{x:-.31,z:-1.11,yaw:154,pitch:-12},{x:.21,z:-1.13,yaw:-132,pitch:-39}];
const inputs=await host({
  url:url+'?explore=1&inside=1&freeze=1&hud=0&fill=1&q=1',
  size:[540,960],
  steps:[{waitFor:'!!window.game?.ready'},...positions.flatMap((pose,i)=>[
    `(${contact})(${JSON.stringify(pose)},false)`,
    `(${contact})(${JSON.stringify(pose)},true)`,
    {shot:dir+'/panel-'+i+'.png'}
  ])]
},dir+'/pointer.json');
assert.deepEqual(inputs.console,[]);
let tested=0;
for(const step of inputs.steps)if(step.result?.failed) {
  assert.deepEqual(step.result.failed,[]);
  tested+=step.result.targets;
}
assert.equal(tested,68);
console.log(tested,'pointer and touch target checks passed on',url);
