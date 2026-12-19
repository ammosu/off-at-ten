// Measure the interval between actual animation callbacks. Each interval
// belongs to the preceding frame, including all reflected and post passes.
function stats(rows) {
  function percentiles(key) {
    const a=rows.map(v=>v[key]).sort((a,b)=>a-b);
    const nth=x=>+a[Math.max(0,Math.ceil(x*a.length)-1)].toFixed(2);
    return {p50:nth(.5),p90:nth(.9),p95:nth(.95),p99:nth(.99),max:nth(1)};
  }
  if(!rows.length) return null;
  return {
    frames:rows.length, fps:+(1000*rows.length/rows.reduce((s,v)=>s+v.ms,0)).toFixed(2),
    over20:rows.filter(v=>v.ms>20).length,
    ms:percentiles('ms'),submit:percentiles('submit'),
    calls:percentiles('calls'),triangles:percentiles('triangles')
  };
}

export class Probe {
  constructor() {
    this.active=false;
    this.data=null;
  }
  start(speed=1) {
    this.speed=speed;
    this.rows=[];
    this.active=true;
    this.data=this.last=null;
  }
  tick(snapshot,begin,end,renderer) {
    if(!this.active) return;
    if(this.last) {
      this.last.ms=begin-this.last.at;
      this.rows.push(this.last);
    }
    const {t,q,width,height,calls,triangles}=snapshot;
    this.last={at:begin,submit:end-begin,t,calls,triangles};
    if(t<50) return;
    const split=(from,to)=>stats(this.rows.filter(v=>v.t>=from && v.t<to));
    const gl=renderer.getContext();
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    this.active=false;
    this.data={
      width,height,q,speed:this.speed,
      gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'WebGL2',
      resources:{...renderer.info.memory},overall:stats(this.rows),
      hall:split(0,22),boarding:split(22,28),car:split(28,43.4),street:split(43.4,50),
      slowest:[...this.rows].sort((a,b)=>b.ms-a.ms).slice(0,8)
    };
  }
}

// A diagnostic capture of one frame. No timing wrapper remains in place
// during normal play, or while the full replay probe is taking samples.
export function inspectPasses(renderer,draw) {
  const dispatch=renderer.render;
  const rows=[];
  renderer.render=function(scene,cam,...args) {
    const {calls,triangles}=renderer.info.render;
    const dest=renderer.getRenderTarget();
    const depth=cam.userData.mirrorDepth;
    const label=depth?'mirror '+depth:cam.userData.reflect??(cam.isOrthographicCamera?(dest?'glow':'film'):'scene');
    const row={label,px:dest?[dest.width,dest.height]:null};
    const start=performance.now();
    dispatch.call(renderer,scene,cam,...args);
    row.ms=+(performance.now()-start).toFixed(3);
    row.calls=renderer.info.render.calls-calls;
    row.triangles=renderer.info.render.triangles-triangles;
    rows.push(row);
  };
  try { draw() }
  finally { renderer.render=dispatch }
  return rows;
}

