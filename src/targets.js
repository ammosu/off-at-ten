import * as THREE from 'three';

// Some mobile GPUs support floating-point colour and multisampling, but
// not that combination. Check the renderbuffer formats once for a count
// supported by both attachments. Keep full light range when MSAA is absent.
const chosen=new WeakMap();
export function targetFormat(renderer) {
  if(!chosen.has(renderer)) {
    const gl=renderer.getContext();
    const hdr=renderer.extensions.has('EXT_color_buffer_float')||
      renderer.extensions.has('EXT_color_buffer_half_float');
    const counts=id=>Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER,id,gl.SAMPLES)??[]);
    const colour=counts(hdr?gl.RGBA16F:gl.RGBA8);
    const depth=counts(gl.DEPTH_COMPONENT24);
    const samples=Math.max(0,...colour.filter(n=>n>1&&n<=4&&depth.includes(n)));
    chosen.set(renderer,{type:hdr?THREE.HalfFloatType:THREE.UnsignedByteType,samples});
  }
  return chosen.get(renderer);
}
