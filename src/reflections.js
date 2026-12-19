import * as THREE from 'three';
import { D, floorY } from './dimensions.js';
import { NIGHT } from './night/plan.js';
import { targetFormat } from './targets.js';
import { doorway } from './doorway.js';
import { makeClipper } from './reflected-window.js';
import { distantMirrors } from './mirror-depth.js';

const Y = new THREE.Vector3(0,1,0);
const bias = new THREE.Matrix4().set(
  .5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1
);

function surface() {
  return {map:{value:null},matrix:{value:new THREE.Matrix4()},gain:{value:0}};
}
export function optics() {
  return {floor:surface(),glass:surface(),office:surface(),entrance:surface()};
}

function target(renderer,w,h,mip=false) {
  return new THREE.WebGLRenderTarget(w,h,{
    type:targetFormat(renderer).type,
    generateMipmaps:mip,
    minFilter:mip?THREE.LinearMipmapLinearFilter:THREE.LinearFilter
  });
}

// A finite mirror is also a very convenient near plane. Aim the virtual
// camera normal to the pane and shear its frustum to the four edges. Every
// texel then lies on the glass, even at an almost grazing viewing angle.
function newPane(renderer,mesh) {
  const {width, height}=mesh.geometry.parameters;
  const normal=new THREE.Vector3(), centre=new THREE.Vector3(), right=new THREE.Vector3();
  const uniforms={aperture:{value:0},layer:{value:0},reflection:{value:null},crop:{value:new THREE.Vector4(0,0,1,1)},strength:{value:0},size:{value:new THREE.Vector2(width,height)},centre:{value:centre}};
  mesh.material=new THREE.ShaderMaterial({
    uniforms,
    vertexShader:`
      varying vec2 pane;
      varying vec3 point, normalWorld;
      void main(){
        pane = uv;
        point=(modelMatrix*vec4(position,1.)).xyz;
        normalWorld=mat3(modelMatrix)*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      ${distantMirrors}
      varying vec2 pane;
      uniform vec2 size;
      uniform vec4 crop;
      uniform sampler2D reflection;
      uniform float strength,layer;
      void main(){
        vec2 st=vec2(1.-pane.x,pane.y);
        vec2 border=min(st,1.-st)*size;
        float edge=min(border.x,border.y);
        vec3 v=normalize(cameraPosition-point);
        float cosine=clamp(dot(normalWorld,v),.0,1.);
        vec2 plane=(st-.5)*size;
        vec2 xy=vec2(dot(v,cross(normalWorld,vec3(0.,1.,0.))),v.y);
        vec2 bend=vec2(.00046*sin(plane.y*9.74+plane.x*5.58),.00039*cos(plane.x*11.17+plane.y*16.3));
        vec2 uv=st+bend*smoothstep(.0,.05,edge)/size;
        vec3 reflected=texture2D(reflection,(uv-crop.xy)/(crop.zw-crop.xy)).rgb;
        if(strength<.5)reflected=lastBounce();
        if(layer==1.){
          // Second image from the front face of a 5 mm pane. The backing
          // sees the same ray after two refracted traversals of the glass.
          vec2 slide=.010*xy*inversesqrt(1.31+cosine*cosine);
          vec2 uv2=uv+slide/size;
          vec3 ghost=texture2D(reflection,(uv2-crop.xy)/(crop.zw-crop.xy)).rgb;
          float f=.042+.386*pow(1.-cosine,5.);
          reflected=mix(reflected,ghost,f);
        }
        vec3 body=vec3(.825,.876,.862);
        vec3 clear=vec3(.889,.918,.916);
        float first=layer==1.?1.:0.;
        float white=smoothstep(.62,1.387,max(reflected.r,reflected.g));
        vec3 transmittance=mix(mix(body,clear,first),vec3(.936,.956,.947),white);
        vec3 finish=reflected*transmittance+vec3(.0018,.0024,.0022);
        // The open doorway fills a large angle at the rear mirror. A
        // weak diffuse return from the front surface softens the dark
        // office seen beyond the rider. Keep the direct highlights.
        float rear=abs(normalWorld.z);
        float doorLight=smoothstep(.025,.396,aperture)*smoothstep(1.,8.,centre.y);
        float sky=1.-smoothstep(.0,.64,abs(plane.y-.16));
        float scatter=(.36+.64*sky)*(.165+.835*rear);
        vec3 veil=vec3(.0061,.0086,.0063)+first*doorLight*scatter*vec3(.034,.032,.023);
        finish+=veil*(1.-smoothstep(.21,.84,reflected.g));
        finish*=vec3(1.)+doorLight*first*vec3(.121,.062,-.021);
        // Bevel and dark silvering at the joint between pieces of glass.
        finish*=.43+.57*smoothstep(.0008,.0032,edge);
        finish+=vec3(.19)*exp(-abs(edge-.0023)*1760.);
        gl_FragColor=vec4(finish,1.);
        #include <colorspace_fragment>
      }`
  });
  const bounds=new THREE.Box3();
  const views=[];
  function refresh(aperture) {
    uniforms.aperture.value=aperture;
    centre.setFromMatrixPosition(mesh.matrixWorld);
    normal.set(0,0,1).transformDirection(mesh.matrixWorld);
    right.crossVectors(normal,Y);
    bounds.setFromObject(mesh);
  }
  function at(level,res) {
    const w=Math.round(res*width),h=Math.round(res*height);
    if(!views[level]){
      const cam=new THREE.PerspectiveCamera();
      cam.userData.mirrorDepth=level+1;
      views[level]={rt:target(renderer,w,h),cam,crop:new THREE.Vector4()};
    }
    const {rt}=views[level];
    const samples=res>600?targetFormat(renderer).samples:0;
    if(rt.samples!==samples){rt.dispose();rt.samples=samples}
    rt.setSize(w,h);
    return views[level];
  }
  function show(view) {
    uniforms.reflection.value=view?.rt.texture??null;
    uniforms.strength.value=view?1:0;
    uniforms.layer.value=view?view.cam.userData.mirrorDepth:0;
    if(view)uniforms.crop.value.copy(view.crop);
  }
  return {mesh,centre,normal,right,width,height,bounds,refresh,show,at};
}

function tunnel(renderer,scene,meshes,building) {
  const clip=makeClipper();
  const entry=doorway();
  const visible=new THREE.Vector4();
  const opening=new THREE.Box3();
  const panes=meshes.map(p=>newPane(renderer,p));
  const frusta=[], matrices=[];
  const point=new THREE.Vector3();
  function project(cam,level) {
    const vp=matrices[level]??=new THREE.Matrix4();
    vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    const frustum=frusta[level]??=new THREE.Frustum();
    return frustum.setFromProjectionMatrix(vp);
  }
  function visit(viewer,level,source,chain,extra=null) {
    const frustum=project(viewer,level);
    const seen=[null,null,null];
    for(let k=0;k<panes.length;k++) {
      const p=panes[k];
      if(level>=chain.length || p===source || !frustum.intersectsBox(p.bounds)) continue;
      point.subVectors(viewer.position,p.centre);
      const distance=point.dot(p.normal);
      if(distance<=.002) continue;
      if(!clip(frustum,p,visible,extra))continue;
      const view=p.at(level+(chain.length===1?6:0),chain[level]);
      const {cam,rt,crop}=view;
      crop.copy(visible);
      const x=-point.dot(p.right), y=-point.y;
      cam.position.copy(viewer.position).addScaledVector(p.normal,-2*distance);
      cam.lookAt(point.copy(cam.position).add(p.normal));
      cam.updateMatrixWorld(true);
      cam.near=distance;
      cam.far=distance+90;
      cam.projectionMatrix.makePerspective(
        x+p.width*(crop.x-.5),x+p.width*(crop.z-.5),
        y+p.height*(crop.w-.5),y+p.height*(crop.y-.5),cam.near,cam.far
      );
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      // Each level owns one target per surface. Below it targets can be
      // reused as soon as this pass has sampled all three children.
      visit(cam,level+1,p,chain);
      // Rays can leave the shell of the car only through its portal.
      // The landing is expensive at street level, even when occluded.
      const outside=building.visible;
      if(outside)building.visible=frusta[level+1].intersectsBox(opening);
      p.mesh.visible=false;
      renderer.setRenderTarget(rt);
      renderer.render(scene,cam);
      p.mesh.visible=true;
      building.visible=outside;
      seen[k]=view;
    }
    for(let k=0;k<panes.length;k++) panes[k].show(seen[k]);
  }
  const chains=[[272,100],[436,224,112],[700,390,210,122,76]];
  const distant=[[92],[126],[188]];
  return (viewer,q,seenCar,lift)=>{
    if(!seenCar) {
      for(const p of panes)p.show(null);
      return;
    }
    const gap=D.travel*lift.door+.013;
    opening.min.set(-gap,lift.y-.008,D.front-.003);
    opening.max.set(gap,lift.y+D.doorH+.035,D.carDoorZ+.012);
    for(const p of panes)p.refresh(lift.door*D.travel);
    // A car at the far wall of the lobby needs one live bounce to
    // reflect the street rather than an unlit end to the shaft.
    const edges=entry.set(viewer.position,lift,true);
    visit(viewer,0,null,viewer.position.z>3.8?distant[q]:chains[q],edges);
  };
}

// Large slabs have no useful finite bounds. Reflect the phone frustum and
// constrain its near plane to the surface in eye space (Lengyel, 2004).
function projector(renderer,scene,uniforms,label) {
  const cam=new THREE.PerspectiveCamera();
  cam.userData.reflect=label;
  const clip=new THREE.Plane(), v=new THREE.Vector4(), q=new THREE.Vector4();
  const direction=new THREE.Vector3();
  const rt=target(renderer,1,1,true);
  return function render(viewer,normal,offset,w,h) {
    const d=viewer.position.dot(normal)-offset;
    if(d<.01) return;
    cam.position.copy(viewer.position).addScaledVector(normal,-2*d);
    cam.up.set(0,1,0).applyQuaternion(viewer.quaternion).reflect(normal);
    viewer.getWorldDirection(direction).reflect(normal);
    cam.lookAt(direction.add(cam.position));
    cam.updateMatrixWorld(true);
    const pr=cam.projectionMatrix.copy(viewer.projectionMatrix);
    clip.set(normal,-offset-.0001).applyMatrix4(cam.matrixWorldInverse);
    v.set(clip.normal.x,clip.normal.y,clip.normal.z,clip.constant);
    q.set(Math.sign(v.x),Math.sign(v.y),1,1).applyMatrix4(viewer.projectionMatrixInverse);
    if(v.dot(q)<=0) return;
    v.multiplyScalar(2/v.dot(q));
    const a=pr.elements;
    a[2]=v.x; a[6]=v.y; a[10]=v.z+1; a[14]=v.w;
    cam.projectionMatrixInverse.copy(pr).invert();
    uniforms.matrix.value.copy(bias).multiply(pr).multiply(cam.matrixWorldInverse);
    rt.setSize(w,h);
    uniforms.map.value=null;
    renderer.setRenderTarget(rt);
    renderer.render(scene,cam);
    uniforms.map.value=rt.texture;
    uniforms.gain.value=1;
  };
}

export function reflections(renderer,scene,ctx,mirrors,building) {
  const mirrorPass=tunnel(renderer,scene,mirrors,building);
  const floorPass=projector(renderer,scene,ctx.floor,'floor');
  const glassPass=projector(renderer,scene,ctx.glass,'glass');
  const officePass=projector(renderer,scene,ctx.office,'office');
  const entrancePass=projector(renderer,scene,ctx.entrance,'entrance');
  const entranceNormal=new THREE.Vector3(1,0,0);
  const glassNormal=new THREE.Vector3(0,0,-1);
  const officeNormal=new THREE.Vector3(0,0,-1);
  const size=new THREE.Vector2();
  const vp=new THREE.Matrix4(),frustum=new THREE.Frustum(),bounds=new THREE.Box3();
  const exit=doorway();
  let narrowed=false;
  const touches=object=>frustum.intersectsBox(bounds.setFromObject(object))&&(!narrowed||exit.touches(bounds));
  const sets={floor:[],glass:[],office:[],entrance:[]};
  scene.traverse(o=>{
    for(const key in sets) if(o.userData[key]) sets[key].push(o);
  });
  function toggle(key,visible) {
    for(const o of sets[key]) o.visible=visible;
  }
  return function reflect(camera,f,lift,q) {
    const {z,x,y}=camera.position;
    const inside=z<D.carDoorZ && Math.abs(x)<D.carW/2;
    const sealed=inside && lift.door<=0;
    const seeCar=inside || (lift.door>0 && Math.abs(y-lift.y)<3);
    const prev=renderer.getRenderTarget();
    const floor=floorY(f);
    ctx.floor.gain.value=ctx.glass.gain.value=ctx.office.gain.value=ctx.entrance.gain.value=0;
    renderer.getDrawingBufferSize(size);
    scene.updateMatrixWorld();
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    mirrorPass(camera,q,seeCar,lift);
    const paneScale=q===2?.874:.58;
    narrowed=inside;
    if(inside)exit.set(camera.position,lift,false);
    if(!sealed&&(!inside||frustum.intersectsBox(exit.bounds))) {
      if(f===1 && q===2 && sets.glass.some(touches)) {
        toggle('glass',false);
        glassNormal.z=z>NIGHT.glass?1:-1;
        glassPass(camera,glassNormal,NIGHT.glass*glassNormal.z,Math.ceil(size.x*.37),Math.ceil(size.y*.37));
        toggle('glass',true);
      }
      if(f!==1 && q>0 && sets.office.some(touches)) {
        toggle('office',false);
        officePass(camera,officeNormal,-D.hallBack,Math.ceil(size.x*paneScale),Math.ceil(size.y*paneScale));
        toggle('office',true);
      }
      if(f>1 && q>0 && sets.entrance.some(touches)) {
        toggle('entrance',false);
        entrancePass(camera,entranceNormal,D.officeX,Math.ceil(size.x*paneScale),Math.ceil(size.y*paneScale));
        toggle('entrance',true);
      }
      if(sets.floor.length && (q>0 || f===1)) {
        toggle('floor',false);
        const s=[.28,.44,.62][q];
        floorPass(camera,Y,floor,Math.ceil(size.x*s),Math.ceil(size.y*s));
        toggle('floor',true);
      }
    }
    renderer.setRenderTarget(prev);
  };
}
