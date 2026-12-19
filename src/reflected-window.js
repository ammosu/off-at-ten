// Clip a mirror rectangle against the observer's frustum in the two
// coordinates of its glass. Adjacent panes can touch at a single edge
// even when no reflected rays pass through both. A world-space box test
// alone therefore branches into many irrelevant views down the tunnel.
export function makeClipper() {
  const a=new Float64Array(40), b=new Float64Array(40);
  function clip(input,count,out,nx,ny,offset) {
    let n=0;
    let prevX=input[count-2],prevY=input[count-1];
    let prev=prevX*nx+prevY*ny+offset;
    for(let i=0;i<count;i+=2) {
      const x=input[i],y=input[i+1];
      const d=x*nx+y*ny+offset;
      if((d>=0)!==(prev>=0)){
        const ratio=prev/(prev-d);
        out[n++]=prevX+(x-prevX)*ratio;
        out[n++]=prevY+(y-prevY)*ratio;
      }
      if(d>=0){out[n++]=x;out[n++]=y}
      prevX=x;prevY=y;prev=d;
    }
    return n;
  }
  const square=[0,0,1,0,1,1,0,1];
  return function window(frustum,pane,box,extra=null) {
    a.set(square);
    let vertices=a,scratch=b,count=square.length;
    // Each plane adds at most one vertex to the convex polygon, so
    // 4 original vertices + 6 frustum + 8 doorway fit in twenty pairs.
    const screen=frustum.planes,n=screen.length;
    for(let j=0;j<n+(extra?.length||0);j++) {
      const plane=j<n ? screen[j] : extra[j-n];
      const x=pane.width*plane.normal.dot(pane.right);
      const y=pane.height*plane.normal.y;
      const d=plane.distanceToPoint(pane.centre)-.5*(x+y);
      if(d+Math.min(0,x)+Math.min(0,y)>=0)continue;
      count=clip(vertices,count,scratch,x,y,d);
      if(count<6)return false;
      const temp=vertices;vertices=scratch;scratch=temp;
    }
    let x0=1,x1=0,y0=1,y1=0;
    for(let i=0;i<count;i+=2) {
      x0=Math.min(x0,vertices[i]); x1=Math.max(x1,vertices[i]);
      y0=Math.min(y0,vertices[i+1]); y1=Math.max(y1,vertices[i+1]);
    }
    if((x1-x0)*(y1-y0)<.000001)return false;
    // Subpixel safety margin also keeps texture filtering inside the edges.
    box.set(Math.max(0,x0-.001),Math.max(0,y0-.001),Math.min(1,x1+.001),Math.min(1,y1+.001));
    return true;
  };
}
