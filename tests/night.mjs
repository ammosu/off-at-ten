import assert from 'node:assert/strict';
import { Group, Line3, Matrix4, PerspectiveCamera, Triangle, Vector3 } from 'three';
import { createNight } from '../src/night/index.js';
import { NIGHT as plan, streetTrees, nightPosts, nightBoxes, matBounds, traffic } from '../src/night/plan.js';
import { oncoming } from '../src/night/headlights.js';

function layout() {
  assert.ok(plan.matEnd < plan.glass && plan.matLength < plan.matEnd);
  assert.ok(plan.matW < plan.gap && plan.matX - plan.matW / 2 > plan.entry - plan.gap / 2);
  const lip=matBounds(plan.matEnd);
  const join=matBounds(plan.matEnd-plan.sheetLength);
  for(const [l,r] of [lip,join,matBounds(plan.matEnd-plan.matLength)]) {
    assert.ok(l>plan.minX && r<plan.maxX);
    assert.ok(Math.abs(r-l-plan.matW)<1e-6);
  }
  assert.ok(Math.abs(lip[1]+.77)<.05);
  assert.ok(Math.abs(join[1]+1.01)<.04);
  assert.ok(plan.entry - plan.gap / 2 > plan.minX && plan.entry + plan.gap / 2 < plan.maxX);
  assert.ok(plan.glass < plan.columnZ && plan.columnZ + plan.radius < plan.canopy);
  assert.ok(plan.canopy < plan.walkEnd && plan.walkEnd < plan.bay && plan.bay < plan.kerb);
  assert.ok(plan.roadY<-.06 && plan.roadY>-.2);
  assert.ok(plan.drainOffset-plan.drainW*.5>.714,'storm drain clears tree bed');
  assert.ok(plan.standardZ+plan.standardR < plan.kerb && plan.standardZ-plan.standardR > plan.walkEnd);
  for (const [x0,x1,z0,z1] of nightBoxes) {
    assert.ok(x0 < x1 && z0 < z1);
    assert.ok(plan.entry-.37 > x1 || plan.entry+.37 < x0,'central route must remain clear');
  }
  for (const [x,z,r] of nightPosts) {
    assert.ok(Math.abs(x-plan.entry) > r+.37 && z-r > plan.glass);
  }
  for (let i=1; i<streetTrees.length; i++) assert.ok(streetTrees[i]-streetTrees[i-1] > 7.8);
}

function trafficSafety() {
  const start=traffic(0);
  for (let k=0; k<=1100; k++) {
    const t=k*.125;
    const fleet=traffic(t);
    assert.equal(fleet.length,start.length);
    for (const [i,a] of fleet.entries()) {
      const body=a.scooter ? .33 : .972;
      assert.ok(Number.isFinite(a.x) && Math.abs(a.x)<=60);
      assert.ok(a.z-body>plan.kerb && a.z+body<plan.far);
      assert.ok(Math.abs(a.z-plan.median)>body+.61,'vehicle must clear median');
      assert.equal(a.scooter,a.type==='scooter');
      assert.equal(a.z,start[i].z);
      assert.equal(Math.sign(a.z-plan.median),Math.sign(a.velocity));
      for(let j=0; j<i; j++) {
        const b=fleet[j];
        const w=body+(b.scooter ? .33 : .972);
        const d=(a.scooter ? .88 : 2.19)+(b.scooter ? .88 : 2.19);
        const dx=Math.abs(a.x-b.x);
        assert.ok(Math.abs(a.z-b.z)>w || Math.min(dx,120-dx)>d,'vehicle collision at '+t);
      }
    }
  }
  assert.deepEqual(traffic(48.5),traffic(48.5));
  assert.ok(traffic(48).some(v=>v.type==='wagon'&&v.x<0&&v.x>-4&&v.z<plan.median));
  assert.ok(traffic(49).some(v=>v.scooter&&Math.abs(v.x)<2));

  // The lamps tracked by the asphalt shader must wrap and move with
  // the same vehicles as the shadows, rolling wheels and audio sources.
  const lighting=oncoming();
  for(const t of [0,46.375,48.5,49.875,50.01,121.116]) {
    const fleet=traffic(t);
    for(const quality of [2,0,1]) {
      lighting.read(fleet,quality);
      assert.equal(lighting.road.value.length,fleet.length);
      for(const [i,car] of fleet.entries()) {
        const centre=lighting.road.value[i];
        assert.equal(centre.x,car.x);
        assert.equal(centre.y,car.z);
        assert.equal(Math.sign(centre.z),Math.sign(car.velocity));
        assert.equal(Math.abs(centre.z)<1,car.scooter);
        assert.equal(centre.w>0,quality>0);
      }
      const near=fleet.filter(car=>!car.scooter&&car.z<plan.median);
      assert.equal(near.length,lighting.uniform.value.length);
      for(const [i,car] of near.entries()) {
        const beam=lighting.uniform.value[i];
        assert.ok(beam.x<car.x-1.8&&beam.x>car.x-2.3);
        assert.equal(beam.y,car.z);
        assert.equal(beam.w>0,quality>0);
      }
    }
  }
}

// Match the fork pivot in the vehicle shader. The swept corners of the
// handlebars and the sloping parking stand set the collision envelope.
function parkedScooters(group) {
  const m=new Matrix4(),p=new Vector3();
  const light=new Vector3(plan.standardX,0,plan.standardZ);
  const triangle=new Triangle(),nearest=new Vector3();
  const [lo,hi,z0,z1]=nightBoxes.at(-1);
  let solo=0,parked=0,clearance=Infinity;
  group.traverse(mesh=>{
    if(!mesh.isInstancedMesh||!mesh.name.startsWith('Night / Parked scooters '))return;
    const {position}=mesh.geometry.attributes;
    for(let j=0;j<mesh.count;j++) {
      mesh.getMatrixAt(j,m);
      const x=m.elements[12],z=m.elements[14];
      if(x<plan.streetMin-1||x>plan.streetMax+1)continue;
      const single=z<plan.walkEnd;
      if(single)solo++;else parked++;
      const byLight=Math.abs(light.x-x)<1 ? [] : null;
      let grounded=false;
      for(let i=0;i<position.count;i++) {
        p.fromBufferAttribute(position,i);
        p.applyMatrix4(m);
        if(byLight)byLight.push(new Vector3(p.x,0,p.z));
        if(single) {
          assert.ok(p.x>=lo&&p.x<=hi&&p.z>=z0&&p.z<=z1,'parked bike within collision box');
        } else {
          assert.ok(p.z>plan.walkEnd&&p.z<plan.kerb,'row of scooters clears footway and road');
          if(p.y<.067)for(const tree of streetTrees)
            assert.ok(Math.abs(p.x-tree)>.714,'tyre clear of tree pit');
          if(p.y<.028 && p.z>plan.kerb-plan.drainInset)for(const tree of streetTrees)
            assert.ok(Math.abs(p.x-tree+plan.drainOffset)>plan.drainW*.5,'tyre clear of drain');
        }
        if(p.y<.009)grounded=true;
      }
      if(byLight) {
        // The base plate of the street light stands between two bikes.
        // Project full triangles so a mudguard edge cannot cross its shaft
        // even if all three vertices are clear.
        const faces=mesh.geometry.index.array;
        for(let k=0;k<faces.length;k+=3) {
          triangle.set(byLight[faces[k]],byLight[faces[k+1]],byLight[faces[k+2]]);
          // Projecting a vertical face can leave a line or a point. The
          // triangle's barycentric coordinates are undefined in that case.
          const {a,b,c}=triangle;
          if(triangle.getArea()<1e-12) {
            for(const [p,q] of [[a,b],[b,c],[c,a]]){
              if(p.equals(q))nearest.copy(p);
              else new Line3(p,q).closestPointToPoint(light,true,nearest);
              clearance=Math.min(clearance,nearest.distanceTo(light)-plan.standardR);
            }
          } else {
            triangle.closestPointToPoint(light,nearest);
            clearance=Math.min(clearance,nearest.distanceTo(light)-plan.standardR);
          }
        }
      }
      assert.ok(grounded,'parked bike touches the pavement');
    }
  });
  assert.equal(solo,1);
  assert.ok(parked>=20);
  assert.ok(Number.isFinite(clearance)&&clearance>.016,'street light clears scooter body and mudguard');
}

// The smoke test exercises the geometry and update callbacks without a
// renderer. Actual text drawing, materials and GL compilation are checked
// separately in the browser. Restore the global even if construction fails.
function generation() {
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'document');
  const skip=()=>{};
  const drawing=new Proxy({}, { get:(obj,key)=>obj[key]??skip });
  const group=new Group();
  let district;
  try {
    globalThis.document={
      createElement(tag) {
        assert.equal(tag,'canvas');
        return {getContext:id=>{assert.equal(id,'2d');return drawing;}};
      }
    };
    district=createNight(group);
  } finally {
    if(descriptor) Object.defineProperty(globalThis,'document',descriptor);
    else delete globalThis.document;
  }
  const inspected=new Set();
  function inspect(time,q) {
    district.update(time,q,{x:-.62,y:1.37,z:3.28});
    group.updateMatrixWorld(true);
    const transforms=[];
    const placements=traffic(time);
    let count=0;
    group.traverse(mesh=>{
      assert.ok(mesh.matrixWorld.elements.every(Number.isFinite),mesh.name);
      transforms.push(mesh.visible,...mesh.matrixWorld.elements);
      const g=mesh.geometry;
      if (mesh.isInstancedMesh) {
        assert.ok(mesh.instanceMatrix.array.every(Number.isFinite),mesh.name);
        if (/\/ (wagon|saloon|scooter)$/.test(mesh.name)) {
          const expected=placements[count++];
          assert.ok(Math.abs(mesh.matrixWorld.elements[12]-expected.x)<1e-6,'lateral traffic placement');
          assert.ok(Math.abs(mesh.matrixWorld.elements[13]-plan.roadY)<1e-6,'asphalt height');
          assert.ok(Math.abs(mesh.matrixWorld.elements[14]-expected.z)<1e-6,'traffic lane');
        }
      }
      if (g)transforms.push(g.attributes.position.count);
      if (mesh.name==='Night / Digital menu') {
        const blend=mesh.material.uniforms.amount.value;
        assert.ok(blend>=0 && blend<=1);
        transforms.push(blend);
      }
      const ranges=g?.userData.nightRange;
      if (ranges) {
        assert.ok(ranges[0]>0&&ranges[0]<=ranges[1]&&ranges[1]<=ranges[2],mesh.name);
        assert.ok(ranges.every(x=>x%3===0),mesh.name);
        const starts=g.userData.nightStart;
        if(starts)assert.deepEqual(starts,[0,ranges[0],ranges[0]+ranges[1]]);
        assert.equal((starts?.[2]??0)+ranges[2],g.index.count,mesh.name);
        assert.equal(g.drawRange.start,starts?.[q]??0,mesh.name);
        const count=Math.min(g.index.count,g.drawRange.count);
        assert.equal(count,ranges[q],mesh.name+' quality range');
        transforms.push(count);
      }
      if (/Traffic shadow|Headlights and tail lights/.test(mesh.name)) {
        const data=g.attributes.position.array;
        assert.ok(data.every(Number.isFinite),mesh.name);
        for(let i=1;i<data.length;i+=3) {
          assert.ok(data[i]>plan.roadY,'pools clear road surface');
          if(mesh.name.includes('shadow'))assert.ok(data[i]<plan.roadY+.01,'contact shadows on road');
        }
        transforms.push(...data);
      }
      if(!g || inspected.has(g))return;
      inspected.add(g);
      const size=g.attributes.position.count;
      assert.ok(size>0,mesh.name);
      for (const data of Object.values(g.attributes)) {
        assert.equal(data.count,size,mesh.name);
        assert.ok(data.array.every(Number.isFinite),mesh.name);
      }
      if (g.index) {
        assert.equal(g.index.count%3,0,mesh.name);
        assert.ok(g.index.array.every(i=>i<size),mesh.name);
      }
      if (/\/ (wagon|saloon)$/.test(mesh.name)) {
        g.computeBoundingBox();
        assert.ok(g.boundingBox.max.z<1.12 && g.boundingBox.min.z> -1.12,'body and mirrors fit the lane');
        assert.ok(g.boundingBox.max.x<2.4 && g.boundingBox.min.x> -2.4,'bumpers fit the vehicle length');
      }
      if (/\/ scooter$/.test(mesh.name)) {
        g.computeBoundingBox();
        assert.ok(g.boundingBox.max.x<.373 && g.boundingBox.min.x>-.373,'hands clear traffic');
        assert.ok(g.boundingBox.max.z<.977 && g.boundingBox.min.z>-.977,'bike envelope');
        // The shader rotates the complete wheel around its own axle,
        // including the brake disc. The rider and fork must stay put.
        const {position:p,axle:a,color:c}=g.attributes;
        const d=g.userData.profile;
        const tyres=new Set();
        for(let i=0;i<p.count;i++) {
          const z=p.getZ(i), r=a.getY(i), centre=a.getX(i);
          if(c.getX(i)===-2){
            assert.ok(r>0,'tyre rotates');
            tyres.add(z<0?'front':'rear');
          }
          if(r===0)continue;
          const station=z<0?d.front:d.rear;
          assert.ok(Math.abs(station-centre)<1e-6,'correct spindle');
          assert.ok(Math.abs((z<0?d.rf:d.rr)-r)<1e-6,'rolling radius');
          assert.ok(Math.hypot(z-centre,p.getY(i)-r)<r+.00001,'rotating parts stay inside tyre');
        }
        assert.equal(tyres.size,2,'both tyres roll');
      }
      if(mesh.name.startsWith('Night / Parked scooters ')&&Array.isArray(mesh.material)){
        const [body,screen]=g.groups;
        assert.equal(body.start,0);
        assert.equal(body.count,screen.start,'body and screen share one index buffer');
        assert.equal(body.count+screen.count,g.index.count,'all pieces accounted for');
        assert.ok(!mesh.material[body.materialIndex].transparent);
        assert.ok(mesh.material[screen.materialIndex].transparent);
      }
    });
    assert.equal(count,placements.length,'all simulated traffic is drawn');
    return transforms;
  }
  const expected=inspect(48.5,2);
  const road=group.getObjectByName('1F / Polished granite and wet street');
  assert.ok(road.userData.floor);
  const positions=road.geometry.attributes.position;
  const edge=(z,y)=>{
    let count=0;
    for(let i=0;i<positions.count;i++)
      if(Math.abs(positions.getZ(i)-z)<1e-5 && Math.abs(positions.getY(i)-y)<1e-5)count++;
    return count;
  };
  for(const z of [plan.kerb,plan.far]){
    assert.equal(edge(z,plan.roadY),2,'asphalt reaches the kerb');
    assert.equal(edge(z,0),2,'street-level paving reaches the kerb');
  }
  parkedScooters(group);
  // As the player moves, a row of simpler models takes over at long
  // range. Every scooter must retain its exact placement and paint, and
  // must be drawn once even after an arbitrary seek or quality change.
  function inParking(x,z,quality) {
    district.update(48,quality,{x,y:1.45,z});
    const instances=[];
    group.traverseVisible(m=>{
      if(!m.isInstancedMesh || !/Parked scooters|Distant parked row/.test(m.name))return;
      for(let j=0;j<m.count;j++)instances.push([
        ...m.instanceMatrix.array.slice(j*16,j*16+16),
        ...m.instanceColor.array.slice(j*3,j*3+3)
      ]);
    });
    return instances.sort((a,b)=>a[12]-b[12]);
  }
  const bay=inParking(0,3.5,2);
  assert.ok(bay.length>40);
  for(const q of [0,1,2,0,2])for(const [x,z] of [
    [-14,9.4],[12.4,7.6],[.8,8.9],[-.61,.17],[0,3.5]
  ])assert.deepEqual(inParking(x,z,q),bay);
  // A batch with moving vertices must never use its first frame's
  // bounding sphere to break a transparent sort tie with the street.
  for(const name of ['Night / Traffic shadow','Night / Headlights and tail lights']){
    const moving=group.getObjectByName(name);
    assert.ok(moving?.material.transparent);
    group.traverse(other=>{
      if(other!==moving && other.material?.transparent)
        assert.notEqual(other.renderOrder,moving.renderOrder,other.name+' tied with '+name);
    });
  }
  const menu=group.getObjectByName('Night / Digital menu');
  assert.ok(menu);
  // The vending display changes during the walk. Seeking backwards,
  // crossing the interval between quality levels and revisiting the same
  // phase one cycle later must yield the same blend.
  const sample=t=>{
    district.update(t,2);
    return menu.material.uniforms.amount.value;
  };
  assert.equal(sample(46.5),1);
  assert.equal(sample(45.5),0);
  const midpoint=sample(46.24);
  assert.ok(midpoint>.4 && midpoint<.6);
  district.update(35,0);
  assert.ok(Math.abs(sample(54.24)-midpoint)<1e-10);
  // A secondary pass may face away from a whole crossing. Verify both
  // sides of the box test and restore the shared index count on exit.
  const camera=new PerspectiveCamera(47,9/16,.05,120);
  camera.position.set(0,1.57,8.2);
  const crossing=group.getObjectByName('Night / Distant crossing');
  assert.ok(crossing);
  for (const quality of [0,1,2]) {
    district.update(48,quality);
    const g=crossing.geometry, count=g.drawRange.count, start=g.drawRange.start;
    const aim=(x,z)=>{
      camera.lookAt(x,1.57,z);
      camera.updateMatrixWorld(true);
      crossing.onBeforeRender(null,group,camera,g);
      const drawn=g.drawRange.count;
      assert.ok(g.drawRange.start>=start&&g.drawRange.start+drawn<=start+count);
      assert.equal(g.drawRange.start%3,0);
      assert.equal(drawn%3,0);
      // A narrow camera can discard large parts of the avenue, but no
      // clipped range may contain a vertex visible in this view. Project
      // every omitted index independently of the strip culling code.
      const p=new Vector3();
      const omitted=(a,b)=>{
        for(let i=a;i<b;++i){
          p.fromBufferAttribute(g.attributes.position,g.index.getX(i));
          p.applyMatrix4(crossing.matrixWorld).project(camera);
          if(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<.99999)
            assert.fail('visible crossing vertex discarded in quality '+quality);
        }
      };
      omitted(start,g.drawRange.start);
      omitted(g.drawRange.start+drawn,start+count);
      crossing.onAfterRender(null,group,camera,g);
      assert.equal(g.drawRange.count,count);
      assert.equal(g.drawRange.start,start);
      return drawn;
    };
    assert.equal(aim(0,0),0);
    const toward=aim(-32,15);
    assert.ok(toward>0&&toward<=count);
    aim(32,15);
  }
  inspect(94,0);
  parkedScooters(group);
  inspect(45,1);
  parkedScooters(group);
  inspect(49.5,2);
  assert.deepEqual(inspect(48.5,2),expected);
  assert.ok(inspected.size>12);
}

layout();
trafficSafety();
generation();
console.log('Ground route, traffic separation, mesh generation and deterministic updates passed.');
