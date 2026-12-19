// A video stays local in a temporary blob URL, released on return to title.
// The game's clock is authoritative, including on a backward seek.
export function comparison(deck, api) {
  const clip=document.createElement('video');
  clip.id='clip';
  clip.playsInline=true;
  clip.muted=true;
  clip.hidden=true;
  document.body.insertBefore(clip, deck);
  const root=document.documentElement;
  const picker=deck.querySelector('#file');
  const tools=deck.querySelector('#clip-tools');
  const divider=deck.querySelector('#divider');
  let url=null, requestedPair=true, visible=false, paired=false, wide=false;
  let percent=50,dragging=null;
  function split(value) {
    percent=Math.max(0,Math.min(100,value));
    root.style.setProperty('--wipe',percent+'%');
    divider.setAttribute('aria-valuenow',String(Math.round(percent)));
    divider.setAttribute('aria-valuetext',Math.round(percent)+'%');
  }
  function arrange() {
    const {width,height,mode}=api.state();
    visible=!!url&&mode==='replay';
    wide=width*2<=innerWidth;
    paired=visible&&requestedPair&&wide;
    document.body.classList.toggle('pair',paired);
    root.style.setProperty('--portrait',width+'px');
    root.style.setProperty('--height',height+'px');
    clip.hidden=!visible;
    tools.hidden=!visible||paired;
    if(tools.hidden)dragging=null;
  }
  function drag(e) {
    if(e.pointerId!==dragging)return;
    const box=tools.getBoundingClientRect();
    split(100*(e.clientX-box.left)/box.width);
  }
  clip.addEventListener('click',()=>{if(paired)api.toggle()});
  divider.addEventListener('pointerdown',e=>{
    if(e.button!==0||dragging!==null)return;
    dragging=e.pointerId;
    if(e.isTrusted)divider.setPointerCapture?.(e.pointerId);
    drag(e);
  });
  divider.addEventListener('pointermove',drag);
  for(const name of ['pointerup','pointercancel','lostpointercapture']){
    window.addEventListener(name,e=>{if(e.pointerId===dragging)dragging=null});
  }
  window.addEventListener('blur',()=>{dragging=null});
  divider.addEventListener('keydown',e=>{
    const less=e.key==='ArrowLeft'||e.key==='ArrowDown';
    if(less||e.key==='ArrowRight'||e.key==='ArrowUp')split(percent+(less?-1:1)*(e.shiftKey?10:2));
    else if(e.key==='Home'||e.key==='End')split(e.key==='Home'?0:100);
    else return;
    e.preventDefault();
  });
  function release() {
    clip.pause();
    if(url){
      clip.removeAttribute('src');
      clip.load();
      URL.revokeObjectURL(url);
      url=null;
      picker.value='';
    }
    arrange();
  }
  picker.addEventListener('change',()=>{
    const file=picker.files[0];
    if(!file)return;
    release();
    url=URL.createObjectURL(file);
    clip.src=url;
    requestedPair=true;
    split(50);
    api.start();
    clip.play().catch(()=>{});
  });
  function reject(){
    if(url) {
      release();
      api.error();
    }
  }
  clip.addEventListener('error',reject);
  let pending=false;
  function sync({t,frozen}) {
    if(!visible||clip.readyState<1)return;
    const end=Number.isFinite(clip.duration)?clip.duration:Infinity;
    const target=Math.min(t,end);
    const hold=frozen||target>=end;
    if(hold&&!clip.paused)clip.pause();
    const drift=target-clip.currentTime;
    if((hold&&Math.abs(drift)>.004)||(!clip.seeking&&Math.abs(drift)>.125)){
      clip.currentTime=target;
    } else if(!hold)clip.playbackRate=Math.max(.92,Math.min(1.08,1+drift*.75));
    if(!hold&&clip.paused&&!pending){
      pending=true;
      clip.play().catch(()=>{}).finally(()=>pending=false);
    }
  }
  clip.addEventListener('loadeddata',()=>{
    // A decodable audio-only container can pass the file picker's video
    // filter and load successfully. It has no picture to compare.
    if(!clip.videoWidth||!clip.videoHeight)reject();
    else sync(api.state());
  });
  return {
    get active(){return !!url},get paired(){return paired},get wide(){return wide},
    sync,arrange,release,
    toggle(){requestedPair=!paired;arrange()}
  };
}
