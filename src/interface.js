import { copy,icon } from './copy.js';
import { comparison } from './comparison.js';
import { floorLabel } from './dimensions.js';

const settingsKey='off-at-ten-options';
const touch=matchMedia('(pointer:coarse)').matches;
export const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
export function settings(query) {
  let prefs={};
  try{prefs=JSON.parse(localStorage.getItem(settingsKey))||{}}catch{}
  const lang=query.get('lang')||prefs.lang||navigator.language;
  return {
    lang:/^zh/i.test(lang)?'zh':'en',
    q:[0,1,2].includes(prefs.q)?prefs.q:touch?0:2,
    muted:query.has('mute')?query.get('mute')!=='0':prefs.muted===true,
    sensitivity:Number.isFinite(prefs.sensitivity)?Math.max(.35,Math.min(2.5,prefs.sensitivity)):1
  };
}
const markup=(id,symbol)=>'<button class="icon-button" id="'+id+'">'+icon(symbol)+'</button>';
const tr=id=>'<span data-t="'+id+'"></span>';

export function interfacePanel(prefs,api) {
  const deck=document.createElement('div');
  deck.id='deck';
  deck.innerHTML=`
    <main id="intro" hidden>
      <h1 lang="zh-Hant">十樓下班</h1><span class="english" lang="en">Off at Ten</span>
      <div id="journeys">
        <button class="keycap primary" id="replay">${icon('play')}${tr('replay')}<small>0:50</small></button>
        <button class="keycap" id="explore">${icon('explore')}${tr('explore')}</button>
        <button class="keycap" id="late">${icon('late')}${tr('late')}</button>
      </div>
      <button id="match">${icon('tile')}${tr('compare')}</button>
    </main>
    <div id="clip-tools" hidden>
      <div role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50" id="divider"><span>${icon('arrows')}</span></div>
    </div>
    ${markup('home','home')}
    <div id="tools">
      <button class="text-button" id="lang"></button>
      ${markup('sound','speaker')}${markup('settings','settings')}
    </div>
    <section id="transport" hidden>
      ${markup('play','pause')}${markup('restart','restart')}
      <output id="time" for="seek" aria-live="off">0:00</output>
      <input id="seek" type="range" min="0" max="50" step="0.01" value="0" autocomplete="off">
      <output class="duration">0:50</output>
      ${markup('aspect','fill')}
    </section>
    <div id="walk" hidden>
      <div id="floor"><b></b><span></span></div>
      <i id="cross"></i><div id="tip" role="status" hidden></div>
      <p id="whisper" aria-live="polite"></p>
      <div id="ending" hidden><p></p><p></p></div>
      <div class="guide" id="key-guide" hidden>
        <span><kbd>WASD</kbd>${tr('move')}</span>${tr('look')}
        <span><kbd>E</kbd>${tr('use')}</span></div>
      <div class="guide" id="touch-guide" hidden>${tr('guideTouch')}</div>
      <div id="stick" hidden><i></i></div>
    </div>
    <dialog id="options" aria-labelledby="settings-label">
      <h2 id="settings-label" data-t="settings"></h2>
      ${markup('dismiss','close')}
      <label class="field">${tr('language')}
        <select id="language"><option value="en">English</option><option value="zh">繁體中文</option></select>
      </label>
      <label class="field">${tr('quality')}
        <select id="quality"><option value="2" data-t="high"></option><option value="1" data-t="medium"></option><option value="0" data-t="low"></option></select>
      </label>
      <label class="field">${tr('sound')}<input type="checkbox" id="enabled"></label>
      <label class="field">${tr('sensitivity')}<input type="range" id="speed" min="0.35" max="2.5" step="0.05"></label>
      <p id="help"></p>
    </dialog>
    <dialog id="comparison" aria-labelledby="compare-label">
      <h2 id="compare-label" data-t="dialog"></h2>
      ${markup('cancel','close')}
      <p data-t="about"></p>
      <p class="warning" data-t="bad" aria-live="polite" hidden></p>
      <button id="choose">${tr('choose')}</button>
      <input id="file" type="file" accept="video/*" hidden>
    </dialog>`;
  document.body.appendChild(deck);
  const $=id=>deck.querySelector('#'+id);
  const intro=$('intro'), walk=$('walk'), options=$('options'), modal=$('comparison');
  const slider=$('seek'), label=$('time'), tip=$('tip'), point=$('cross'), stick=$('stick');
  const place=$('floor').lastElementChild, floor=$('floor').firstElementChild;
  const thumb=stick.firstElementChild, keyGuide=$('key-guide'), touchGuide=$('touch-guide');
  const finger=()=>api.input.usingTouch??touch;
  const canvas=api.canvas;
  const video=comparison(deck,{
    state:api.state,
    start(){modal.close();api.replay(true)},
    toggle(){if(!options.open)toggle()},
    error(){
      if(options.open)options.close();
      api.title();
      modal.querySelector('.warning').hidden=false;
      modal.showModal();
    }
  });
  let lang, previous, lastPlay, lastTouch=0, resume=null, holding=false, scrubId=null;
  let feedback=null, pressedAt=0, settingsTouch;
  const store=()=>{try{localStorage.setItem(settingsKey,JSON.stringify(prefs))}catch{}};
  function tag(id,key,symbol) {
    const el=$(id);
    el.title=lang[key];
    el.setAttribute('aria-label',lang[key]);
    if(symbol)el.innerHTML=icon(symbol);
  }
  function translate() {
    lang=copy[prefs.lang];
    const cn=prefs.lang==='zh';
    document.documentElement.lang=cn?'zh-Hant':'en';
    deck.querySelectorAll('[data-t]').forEach(el=>{el.textContent=lang[el.dataset.t]});
    $('lang').textContent=cn?'English':'繁體中文';
    $('lang').lang=cn?'en':'zh-Hant';
    $('language').value=prefs.lang;
    $('speed').value=prefs.sensitivity;
    $('quality').value=prefs.q;
    for(const id of ['home','settings','restart','seek','divider'])tag(id,id);
    for(const id of ['dismiss','cancel']){$(id).className='icon-button dismiss';tag(id,'closeMenu')}
    lastPlay=null;
    soundTag();
    if(api.state())layout();
  }
  function soundTag(){
    tag('sound',prefs.muted?'unmute':'mute',prefs.muted?'muted':'speaker');
    $('enabled').checked=!prefs.muted;
  }
  function volume(muted) {
    prefs.muted=!!muted;
    api.mute(prefs.muted);
    soundTag();
    store();
  }
  function wake(){
    lastTouch=performance.now();
    deck.classList.remove('quiet');
    if(previous==='replay')canvas.style.cursor='';
  }
  function showHelp(){
    const {mode}=api.state();
    const mobile=options.open?settingsTouch:finger();
    let text;
    if(mode==='explore')text=mobile?lang.helpTouch:lang.helpExplore;
    else if(video.active){
      text=mobile?lang.helpCompareTouch:lang.helpCompare;
      if(video.wide)text+=' '+(mobile?lang.compareTouch:lang.compareKey);
    } else if(mode==='replay')text=mobile?lang.helpReplayTouch:lang.helpReplay;
    else text=mobile?lang.helpTitleTouch:lang.helpExplore+' '+lang.helpReplay;
    $('help').textContent=text;
  }
  function layout(){
    const {mode,q}=api.state();
    const title=mode==='title', replay=mode==='replay', explore=mode==='explore';
    deck.hidden=mode==='view';
    deck.dataset.mode=mode;
    intro.hidden=!title;
    $('lang').hidden=!title;
    $('home').hidden=title;
    $('transport').hidden=!replay;
    walk.hidden=!explore;
    $('quality').value=q;
    if(video.active&&!replay)video.release();
    else video.arrange();
    showHelp();
    $('aspect').hidden=video.active&&!video.wide;
    if(video.active)tag('aspect',video.paired?'wipe':'pair',video.paired?'tile':'pair');
    else tag('aspect',api.filled()?'portrait':'fill',api.filled()?'portrait':'fill');
    if(previous!==mode){
      canvas.style.cursor='';
      document.activeElement?.blur();
      feedback=null;
      resume=null;
      previous=mode;
      wake();
    }
  }
  function changeLanguage(value){
    prefs.lang=value;
    translate();
    update(api.state());
    store();
  }
  // Keep native Tab and Space activation for keyboard focus. A pointer
  // click on the toolbar should not redirect the next Space shortcut,
  // including when a modal would restore focus to its launcher.
  deck.addEventListener('click',e=>{
    const button=e.target.closest?.('button');
    if(e.detail>0 && button && !button.closest('dialog'))button.blur();
  },true);
  function openSettings(e){
    // A dialog's close event is queued. If the launcher is activated
    // again first, retain the original play state through both visits.
    const {mode,frozen}=api.state();
    if(!frozen)resume=mode;
    api.pause();
    // On a hybrid device the launcher may have been tapped even when
    // the last walk used the keyboard. Keep that choice for this visit,
    // including language and quality changes while the dialog is open.
    settingsTouch=e.pointerType?e.pointerType!=='mouse':finger();
    options.showModal();
    showHelp();
  }
  function restore(){
    if(options.open)return;
    // Switching tabs between close() and its event must not restart a
    // hidden replay. Explore resumes on return, like a normal tab switch.
    if(document.hidden&&resume==='explore')return;
    if(resume===api.state().mode&&!(document.hidden&&resume==='replay'))api.play();
    resume=null;
    wake();
  }
  options.addEventListener('close',restore);
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden&&resume==='explore')restore();
  });
  $('dismiss').onclick=()=>options.close();
  $('cancel').onclick=()=>modal.close();
  $('settings').onclick=openSettings;
  $('lang').onclick=()=>changeLanguage(prefs.lang==='zh'?'en':'zh');
  $('language').onchange=e=>changeLanguage(e.target.value);
  $('speed').oninput=e=>{prefs.sensitivity=Number(e.target.value);store()};
  $('quality').onchange=e=>{prefs.q=Number(e.target.value);api.quality(prefs.q);store()};
  $('sound').onclick=()=>volume(!prefs.muted);
  $('enabled').onchange=e=>volume(!e.target.checked);
  $('match').onclick=()=>{modal.querySelector('.warning').hidden=true;modal.showModal()};
  $('choose').onclick=()=>$('file').click();
  $('explore').onclick=()=>api.explore();
  $('late').onclick=()=>api.stayLate();
  $('replay').onclick=()=>api.replay();
  function home() { video.release();api.title() }
  $('home').onclick=home;
  function toggle(){if(api.state().frozen)api.play();else api.pause();wake()}
  $('play').onclick=toggle;
  $('restart').onclick=()=>{api.seek(0);api.play()};
  function aspect(){
    if(video.active)video.toggle();
    else api.fill(!api.filled());
    layout();
  }
  $('aspect').onclick=aspect;
  slider.addEventListener('pointerdown',e=>{
    if(e.button!==0 || scrubId!==null)return;
    scrubId=e.pointerId;
    holding=!api.state().frozen;
    api.pause();
  });
  slider.oninput=e=>api.seek(Number(e.target.value));
  function letGo(e) {
    if(scrubId===null || (e.type!=='blur' && scrubId!==e.pointerId))return;
    const {mode,t}=api.state();
    const play=holding && e.type==='pointerup' && mode==='replay' && t<50 && !options.open && !document.hidden;
    scrubId=null;
    holding=false;
    slider.blur();
    if(play)api.play();
  }
  for(const name of ['pointerup','pointercancel','blur'])window.addEventListener(name,letGo);
  for(const name of ['pointerdown','pointermove','focusin'])window.addEventListener(name,wake,{passive:true});
  canvas.addEventListener('click',()=>{if(previous==='replay'&&!options.open)toggle()});
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey)return;
    wake();
    if(options.open||modal.open)return;
    if(e.code==='KeyM'&&!e.repeat)volume(!prefs.muted);
    if(e.code==='Escape'&&previous!=='title'){
      if(e.repeat||api.input.justUnlocked)return;
      if(api.input.locked)api.input.lock();
      else home();
      return;
    }
    if(previous!=='replay')return;
    const {t}=api.state();
    if(e.code==='KeyF'&&!e.repeat)aspect();
    else if(e.code==='Space'&&!e.repeat&&!e.target.closest?.('button')){e.preventDefault();toggle()}
    else if(['ArrowLeft','ArrowRight'].includes(e.code)&&e.target!==slider){
      e.preventDefault();
      api.seek(t+(e.code==='ArrowLeft'?-1:1)*(e.shiftKey?.5:3));
    }
  });
  function walkHUD(state,hover){
    const {lift,pose,riding,blocked,action,t,reachable}=state;
    const key=blocked&&lift.door>0?'beam':riding?'car':pose.z>4.8?'street':'hall';
    const number=floorLabel(riding?lift.display:state.floor);
    const direction=riding&&lift.dir?(lift.dir>0?' ▲':' ▼'):'';
    const level=number+(number.startsWith('B')?'':'F')+direction;
    if(floor.textContent!==level)floor.textContent=level;
    if(place.textContent!==lang[key])place.textContent=lang[key];
    const j=api.input.stick;
    stick.hidden=!j;
    if(j){
      stick.style.left=j.x+'px';
      stick.style.top=j.y+'px';
      thumb.style.transform='translate('+j.dx*27+'px,'+j.dy*27+'px)';
    }
    // During a touch, preview exactly the key that a release would press.
    // Revert to the centre reticle after a release or a camera drag.
    if(!api.input.preview(hover))hover=null;
    const touching=api.input.pointer?.touch;
    const focus=hover?.action??(touching?null:action), can=hover?hover.reachable:reachable;
    point.classList.toggle('hit',touching?!!hover?.reachable:reachable);
    point.style.left=touching&&hover?hover.x+'px':'';
    point.style.top=touching&&hover?hover.y+'px':'';
    canvas.style.cursor=hover?.reachable?'pointer':'';
    let html='';
    if(api.input.lockFailed)html=lang.dragInstead;
    else if(feedback!==null && t>=pressedAt && t-pressedAt<1.1 && !touching){
      html=typeof feedback==='number'?lang.selected+' · '+floorLabel(feedback):
        feedback==='phone'?lang.connected:feedback==='up'||feedback==='down'?lang.accepted:lang[feedback];
    }
    else if(focus!==null) {
      if(!can)html=lang.closer;
      else if(!touching && (focus==='up'||focus==='down') &&
        lift.calls.some(c=>c.floor===state.floor&&c.dir===(focus==='up'?1:-1)))html=lang.accepted;
      else if(!touching && lift.lit.includes(focus))html=lang.selected+' · '+floorLabel(focus);
      else {
        const command=!finger()&&focus===action?'<kbd>E</kbd> ':'';
        html=command+(typeof focus==='number'?lang.goto(floorLabel(focus)):lang[focus]);
      }
    }
    tip.classList.toggle('aboard',riding);
    keyGuide.hidden=t>9 || riding || finger();
    touchGuide.hidden=t>9 || riding || !finger();
    tip.hidden=!html;
    if(tip.innerHTML!==html)tip.innerHTML=html;
  }
  // Stay Late: a line of thought now and then, and the closing titles.
  const whisper=$('whisper'), ending=$('ending');
  function lateHUD(haunt){
    deck.classList.toggle('late',!!haunt);
    const line=haunt?.subtitle;
    whisper.style.opacity=line?line.alpha:0;
    const words=line?lang.late_[line.key]:whisper.textContent;
    if(whisper.textContent!==words)whisper.textContent=words;
    const end=haunt?.closing;
    ending.hidden=!end;
    if(!end)return;
    ending.style.background='rgba(3,4,6,'+end.black+')';
    [end.first,end.second].forEach((v,i)=>{
      const p=ending.children[i];
      p.style.opacity=v;
      if(p.textContent!==lang.ending[i])p.textContent=lang.ending[i];
    });
  }
  function acknowledge(action,t){
    pressedAt=t;
    feedback=action;
  }
  function update(state,hover){
    const {mode,t,frozen}=state;
    if(mode!==previous)layout();
    if(mode==='explore'){walkHUD(state,hover);lateHUD(state.haunt)}
    if(mode!=='replay')return;
    if(lastPlay!==frozen){
      tag('play',frozen?'play':'pause',frozen?'play':'pause');
      lastPlay=frozen;
    }
    if(document.activeElement!==slider||!holding)slider.value=t;
    slider.style.setProperty('--progress',2*t+'%');
    const clock='0:'+String(Math.floor(t)).padStart(2,'0');
    if(label.textContent!==clock)label.textContent=clock;
    const precise=frozen&&t%1?'0:'+t.toFixed(2).padStart(5,'0'):clock;
    const spoken=precise+' / 0:50';
    if(slider.getAttribute('aria-valuetext')!==spoken)slider.setAttribute('aria-valuetext',spoken);
    const focus=document.activeElement;
    const keyboard=deck.contains(focus)&&focus.matches(':focus-visible');
    const hide=!frozen&&!options.open&&!keyboard&&scrubId===null&&performance.now()-lastTouch>2560;
    deck.classList.toggle('quiet',hide);
    canvas.style.cursor=hide?'none':'';
    video.sync(state);
  }
  translate();
  return {update,acknowledge,layout,volume};
}
