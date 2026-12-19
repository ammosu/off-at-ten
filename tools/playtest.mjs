// node tools/playtest.mjs [--dev] [--full] [--skip-video]
// --full waits out the lift journey in real time. By default skip the
// middle of the climb and descent, keeping all movement and button steps.
// --reach runs just the bilingual panel and touch precision checks.
// --controls walks from the title to the street by keyboard and touch.
// --pixels only compares frozen PNGs in forward and reverse seek order.
// --tour takes one continuous Explore trip through all fourteen stops.
import {host} from './host.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const url=process.argv.includes('--dev')?'/index.html':'/dist/index.html';
const full=process.argv.includes('--full');
const pixelsOnly=process.argv.includes('--pixels');
const skipVideo=process.argv.includes('--skip-video');
const dir='.work/playtest';
fs.mkdirSync(dir,{recursive:true});
const shot=name=>({shot:dir+'/'+name+'.png'});
const click=id=>'document.getElementById('+JSON.stringify(id)+').click()';
const press=key=>({press:key});
const check=(condition,label)=>'(()=>{if(!('+condition+')) throw Error('+JSON.stringify(label)+');return '+JSON.stringify(label)+'})()';
async function trial(name,size,path,steps){
  const log=await host({url:url+path,size,timeoutMs:95000,
    steps:[{waitFor:'window.game&&game.ready'},'window.d=game.debug;window.state=d.state;true',...steps]},dir+'/'+name+'.json');
  console.log(name,'passed in',log.ms,'ms.', log.shots.length, 'photographs.');
  return log;
}

// Both positions are standing, inside the walkable capsule limits. Every
// key on the facing station is less than .72 m from the viewer. Send
// pointer events to the real DOM surface, never invoke debug.press().
function reach(panel,language,touch) {
  const game=window.game.debug, el=id=>document.getElementById(id);
  game.title();
  if(!document.documentElement.lang.startsWith(language))el('lang').click();
  game.explore(panel==='main'?
    {inside:true,x:-.472,z:-1.008,yaw:164,pitch:-9}:
    {inside:true,x:.436,z:-.758,yaw:-104.52,pitch:-61.9});
  const keys=game.targets(),canvas=document.querySelector('canvas'),failures=[];
  const zh=language==='zh';
  const functions=zh?{open:'開門',close:'關門',phone:'對講機'}:
    {open:'Open doors',close:'Close doors',phone:'Intercom'};
  let farthest=0,spacing=Infinity;
  for(const key of keys){
    const {x,y,action}=key;
    const name=action<0?'B'+(-action):String(action);
    const label=functions[action]||(zh?'前往 '+name+' 樓':'Go to '+name);
    const flag=message=>failures.push([action,message]);
    farthest=Math.max(farthest,key.distance);
    for(const other of keys)if(other!==key)spacing=Math.min(spacing,Math.hypot(other.x-x,other.y-y));
    if(!key.reachable||document.elementFromPoint(x,y)!==canvas)flag('inaccessible');
    const pointer=type=>canvas.dispatchEvent(new PointerEvent(type,{
      clientX:x,clientY:y,pointerId:4,button:0,pointerType:touch?'touch':'mouse'
    }));
    const before=game.state().lift.push;
    pointer('pointerdown');
    if(touch){
      game.advance(0);
      if(game.state().lift.push!==before||el('tip').textContent!==label)flag('preview');
      const r=el('tip').getBoundingClientRect();
      if(el('tip').hidden||r.left<0||r.right>innerWidth-55||r.bottom>innerHeight)flag('caption bounds');
      if(keys.some(k=>k.x>=r.left&&k.x<=r.right&&k.y>=r.top&&k.y<=r.bottom))flag('caption obscures key');
    }
    pointer('pointerup');
    game.advance(.005);
    if(game.state().lift.push!==before+1||game.state().lift.pressed!==action)flag('wrong action');
  }
  game.pause();
  return {panel,language,touch,failures,count:new Set(keys.map(k=>k.action)).size,farthest,spacing};
}

if(process.argv.includes('--reach')){
  let total=0,reachMax=0,tightest=Infinity;
  for(const size of [[390,844],[320,568],[844,390],[580,320],[1280,720]]){
    const width=size[0],name='reach-'+width;
    const inputs=width===390?[true,false]:[width<1280],steps=[];
    for(const language of ['en','zh'])for(const panel of ['main','low'])for(const touch of inputs){
      steps.push(`(${reach})('${panel}','${language}',${touch})`);
      if(language==='en'&&touch===inputs[0])steps.push(shot(name+'-'+panel));
    }
    const run=await trial(name,size,'?lang=en&q=0&warm=0&mute=1',steps);
    for(const {result} of run.steps)if(result?.panel){
      assert.equal(result.count,17);
      assert.deepEqual(result.failures,[],name+' '+result.panel+' '+result.language);
      total+=result.count;
      reachMax=Math.max(reachMax,result.farthest);
      tightest=Math.min(tightest,result.spacing);
    }
  }
  assert.equal(total,408);
  assert.ok(reachMax<.72&&tightest>10);
  console.log(total+' panel contacts passed, maximum reach '+reachMax.toFixed(3)+' m, minimum spacing '+tightest.toFixed(1)+' px.');
  process.exit(0);
}

// Start on the title, then use real-time controls for every displacement,
// head turn and press. Skip only the stationary waits for the lift. Each
// test walks through the beam and holds it longer than a normal dwell.
async function walk(usingTouch) {
  const d=window.game.debug,get=d.state,el=id=>document.getElementById(id);
  const canvas=document.querySelector('canvas');
  const width=innerWidth,height=innerHeight;
  const frame=()=>new Promise(requestAnimationFrame);
  const key=(code,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',
    {code,bubbles:true,cancelable:true}));
  const tap=async code=>{key(code,true);key(code,false);await frame()};
  function finger(type,x,y,id=4){
    canvas.dispatchEvent(new PointerEvent('pointer'+type,{
      pointerId:id,pointerType:'touch',button:0,clientX:x,clientY:y,bubbles:true,cancelable:true
    }));
  }
  const marks=[];
  function report(what,ok){
    const {t,lift,pose}=get();
    if(!ok)throw Error(what+' failed at '+JSON.stringify([t,pose,lift.phase,lift.door]));
    marks.push([what,...[t,pose.x,pose.z,pose.yaw,pose.pitch].map(v=>+v.toFixed(2))]);
  }
  async function until(goal,limit=5){
    const start=performance.now();
    while(!goal(get())) {
      if(performance.now()-start>limit*1000)report('input timeout',false);
      await frame();
    }
  }
  async function move(right,goal,fast=false){
    const x=.2*width,y=.78*height,dx=right?58:0,dy=right?0:-58;
    const code=right?'KeyD':'KeyW';
    if(usingTouch){finger('down',x,y);finger('move',x+dx,y+dy)}
    else {if(fast)key('ShiftLeft',true);key(code,true)}
    await until(goal,7);
    if(usingTouch)finger('up',x+dx,y+dy);
    else {key(code,false);if(fast)key('ShiftLeft',false)}
    const stop=get().t;
    await until(s=>s.t-stop>.22);
  }
  async function turn(target) {
    if(usingTouch) {
      const pitch=Math.min(width,height)/104;
      for(let i=0;i<5&&Math.abs(target-get().pose.yaw)>.2;i++) {
        const dx=Math.max(-.71*width,Math.min(.71*width,(get().pose.yaw-target)*pitch));
        const x=dx<0?width*.858:width*.142,y=.37*height;
        finger('down',x,y,9);finger('move',x+dx,y,9);finger('up',x+dx,y,9);
        await frame();
      }
    } else {
      key('ArrowLeft',true);await until(s=>s.pose.yaw>=target-2);key('ArrowLeft',false);
      for(let i=0;i<10&&Math.abs(target-get().pose.yaw)>.5;i++)
        await tap(get().pose.yaw<target?'ArrowLeft':'ArrowRight');
    }
    report('turn '+Math.round(target),Math.abs(get().pose.yaw-target)<1.8);
  }
  async function use(action){
    const aim=()=>d.targets().find(v=>v.action===action);
    report('in reach '+action,aim()?.reachable);
    if(usingTouch){
      const {x,y}=aim(),before=get().lift.push;
      finger('down',x,y);
      await frame();
      report('preview '+action,get().lift.push===before&&!el('tip').hidden);
      finger('up',x,y);
      await frame();
    } else {
      for(let i=0;i<40&&get().action!==action;i++) {
        const x=aim().x-width/2,y=aim().y-height/2;
        await tap(Math.abs(x)>Math.abs(y)?(x>0?'ArrowRight':'ArrowLeft'):(y>0?'ArrowDown':'ArrowUp'));
      }
      report('aim '+action,get().action===action);
      await tap('KeyE');
    }
    report('pressed '+action,get().lift.button===action);
  }
  el('explore').click();
  await frame();
  await use('down');
  d.advance(13.4);
  report('car arrives',get().lift.door>.99);
  await move(true,s=>s.pose.x>-.34);
  await move(false,s=>s.pose.z<-.18);
  report('in doorway',get().blocked);
  d.advance(7);
  report('beam holds doors',get().blocked&&get().lift.door===1);
  await move(false,s=>s.pose.z<-1.06);
  report('aboard',get().riding&&!get().blocked);
  if(!usingTouch) {
    const eye=get().pose.y;
    key('KeyC',true);await until(s=>s.pose.y<eye-.31);key('KeyC',false);
    await until(s=>s.pose.y>eye-.02);
    report('crouch and stand',true);
  }
  await turn(134);
  await use(1);
  if(usingTouch)await use('close');
  const {x,z}=get().pose;
  await turn(180-Math.atan2(.8+x,4.8-z)*180/Math.PI);
  d.advance(10);
  for(let i=0;i<48&&get().lift.door<.99;i++)d.advance(.25);
  report('ground floor',get().floor===1&&get().lift.door>.98);
  await move(false,s=>s.pose.z>5.22,true);
  report('street',!get().riding&&get().floor===1&&el('floor').textContent.includes(usingTouch?'街道':'Street'));
  d.pause();
  return marks;
}

function hallKeys() {
  const d=window.game.debug,canvas=document.querySelector('canvas'),failures=[];
  const floors=[-2,-1,...Array.from({length:12},(_,i)=>i+1)];
  let count=0,spacing=Infinity,reach=0;
  function tap({x,y}) {
    for(const type of ['pointerdown','pointerup']){
      canvas.dispatchEvent(new PointerEvent(type,{clientX:x,clientY:y,pointerType:'touch',pointerId:3,button:0}));
    }
    d.advance(.015);
  }
  for(const floor of floors){
    d.explore({floor,carFloor:floor===1?10:1,x:-1,z:.763,yaw:0,pitch:-17.6});
    const keys=d.targets();
    for(const action of ['up','down']){
      const key=keys.find(v=>v.action===action);
      if((floor===-2&&action==='down')||(floor===12&&action==='up')){
        if(key)failures.push([floor,action,'unavailable direction still present']);
        continue;
      }
      if(!key?.reachable||document.elementFromPoint(key.x,key.y)!==canvas){
        failures.push([floor,action,'inaccessible']);
        continue;
      }
      for(const other of keys)if(other!==key)spacing=Math.min(spacing,Math.hypot(other.x-key.x,other.y-key.y));
      reach=Math.max(reach,key.distance);
      const push=d.state().lift.push;
      tap(key);
      const {lift}=d.state();
      if(lift.push!==push+1||lift.button!==action)failures.push([floor,action,'missed call']);
      count++;
    }
  }
  d.explore({x:-1,z:2.38,yaw:0,pitch:-6.5});
  const far=d.targets().find(v=>v.action==='down');
  tap(far);
  if(far.reachable||d.state().lift.push)failures.push(['distant call through room']);
  return {count,spacing,reach,failures};
}

// Sweep each panel by discrete arrow nudges. Projection tells the walker
// which direction to turn. Only the reticle and E can actuate the cap.
function keyboardPanel(low){
  const d=window.game.debug,state=d.state,canvas=document.querySelector('canvas');
  const pose=low?{x:.122,z:-.776,yaw:-98.8,pitch:-17.45}:{x:-.13,z:-1.24,yaw:147,pitch:-16};
  const order=low?[-2,-1,1,2,3,4,10,9,8,7,6,5,11,12,'open','close','phone']:
    [-2,-1,1,2,3,4,5,'open','phone','close',12,11,10,9,8,7,6];
  d.explore({inside:true,...pose});
  d.advance(.5,{crouch:low});
  function tap(code){
    for(const name of ['keydown','keyup']){
      canvas.dispatchEvent(new KeyboardEvent(name,{code,bubbles:true,cancelable:true}));
    }
    d.advance(.008,{crouch:low});
  }
  const turns=[];
  for(const action of order){
    let n=0;
    while(state().action!==action){
      const aim=d.targets().find(k=>k.action===action);
      if(!aim?.reachable||++n>32)throw Error('Cannot aim at '+action);
      const x=aim.x-innerWidth/2,y=aim.y-innerHeight/2;
      tap(Math.abs(x)>Math.abs(y)?(x>0?'ArrowRight':'ArrowLeft'):(y>0?'ArrowDown':'ArrowUp'));
    }
    tap('KeyE');
    if(state().lift.pressed!==action)throw Error('Wrong key under reticle, expected '+action);
    turns.push(n);
  }
  return {low,turns,pressed:state().lift.push};
}

// Move simulation time explicitly so the complete route can run in a
// few seconds. No teleportation after the initial start. At every stop
// press the real key, walk into the hall, inspect both directions and
// back into the lift before the six-second dwell runs out.
function tour(){
  const d=window.game.debug,state=d.state,canvas=document.querySelector('canvas');
  const sequence=[12,11,9,8,7,6,5,4,3,2,1,-1,-2,10],reports=[];
  const turn=(yaw,pitch)=>d.turn(yaw-state().pose.yaw,pitch-state().pose.pitch);
  function check(ok,msg){
    if(!ok)throw Error(msg+' '+JSON.stringify(state()));
  }
  function tap(action){
    const key=d.targets().find(k=>k.action===action);
    check(key?.reachable&&document.elementFromPoint(key.x,key.y)===canvas,'unreachable '+action);
    const prev=state().lift.push;
    for(const type of ['pointerdown','pointerup']){
      canvas.dispatchEvent(new PointerEvent(type,{clientX:key.x,clientY:key.y,pointerType:'touch',button:0,pointerId:3}));
    }
    d.advance(.025);
    check(state().lift.push===prev+1&&state().lift.pressed===action,'missed '+action);
  }
  d.explore({inside:true,x:0,z:-1.09,yaw:134,pitch:-13});
  tap('phone');
  tap('open');
  d.advance(2.4);tap('close');d.advance(.95);
  check(state().lift.phase==='closing','Close');
  tap('open');d.advance(1.24);
  check(state().lift.phase==='open','Reopen');
  for(const floor of sequence){
    turn(134,-13);
    tap(floor);
    check(state().lift.lit.includes(floor),'light '+floor);
    tap('close');
    d.advance(3);
    check(state().lift.door===0&&state().lift.target===floor&&state().lift.phase==='moving','depart '+floor);
    turn(180,-6);
    for(let i=0;i<30&&state().lift.phase!=='open';i++)d.advance(.72);
    const {lift}=state();
    check(lift.door===1&&lift.display===floor&&!lift.lit.length&&state().floor===floor,'arrival '+floor);
    d.advance(1.18,{forward:1});d.advance(.29);
    check(!state().riding&&!state().blocked&&state().pose.z>.5,'out '+floor);
    const level=document.querySelector('#floor b').textContent;
    check(level===(floor<0?'B'+-floor:floor+'F'),'level '+floor);
    turn(59,-13);
    const actions=d.targets().filter(k=>k.reachable).map(k=>k.action).sort();
    check(actions.join()===(floor===12?'down':floor===-2?'up':'down,up'),'station '+floor);
    turn(180,-6);
    d.advance(1.18,{forward:-1});d.advance(.29);
    check(state().riding&&!state().blocked&&state().pose.z<-1,'aboard '+floor);
    reports.push([level,actions.join(),+state().t.toFixed(3),+state().pose.z.toFixed(3)]);
  }
  d.pause();
  return reports;
}

if(process.argv.includes('--tour')){
  const run=await trial('tour',[390,844],'?lang=zh&mute=1&q=2&warm=0',['('+tour+')()']);
  const visited=run.steps[2].result;
  assert.equal(new Set(visited.map(row=>row[0])).size,14);
  console.log('Stepped out and back at '+visited.map(row=>row[0]).join(', ')+' in '+visited.at(-1)[2]+' simulated seconds.');
  process.exit(0);
}

if(process.argv.includes('--controls')){
  const hall=await trial('hall-keys',[390,844],'?lang=zh&q=0&warm=0&mute=1',[
    '('+hallKeys+')()','('+keyboardPanel+')(true)','('+keyboardPanel+')(false)'
  ]);
  const result=hall.steps[2].result;
  assert.deepEqual(result.failures,[]);
  assert.equal(result.count,26);
  assert.ok(result.reach<.8&&result.spacing>30);
  assert.equal(hall.steps[3].result.pressed,17);
  assert.equal(hall.steps[4].result.pressed,17);
  await trial('pointer',[900,600],'?lang=en&q=0&mute=1&warm=0',[
    click('explore'),
    "window.surface=document.querySelector('canvas');window.tip=document.getElementById('tip');true",
    // A denied or unsupported lock must leave the same scene playable.
    "Object.defineProperty(surface,'requestPointerLock',{value:undefined,configurable:true});true",
    press('KeyL'),80,check("tip.textContent.includes('Drag to look')",'lock fallback explained'),
    'window.baseYaw=state().pose.yaw;true',
    {mouseMove:[450,300]},{mouseDown:true},{mouseMove:[636,339]},{mouseUp:true},80,
    check("state().pose.yaw<baseYaw-25&&state().lift.push===0",'drag looks without activating'),
    'delete surface.requestPointerLock;d.explore()',press('KeyL'),180,
    'window.granted=document.pointerLockElement===surface;window.beforeMove=state().pose.yaw;({granted})',
    check("granted||tip.textContent.includes('Drag to look')",'pointer lock or visible fallback'),
    {mouseDown:true},{mouseUp:true},110,
    check("!granted||state().lift.target===10&&state().lift.push===1",'locked click uses the reticle'),
    {mouseMove:[702,333]},80,
    check("!granted||Math.abs(state().pose.yaw-beforeMove)>4",'locked movement needs no held button'),
    press('Escape'),150,
    check("!document.pointerLockElement&&(!granted||state().mode==='explore')",'first Escape releases the mouse'),
    "d.title();document.getElementById('replay').click();document.getElementById('sound').focus()",2900,
    check("document.activeElement.id==='sound'&&!document.getElementById('deck').classList.contains('quiet')",
      'focused keyboard control stays visible'),
    "window.slider=document.getElementById('seek');slider.focus()",press('End'),90,
    check("state().frozen&&state().t===50&&slider.getAttribute('aria-valuetext')==='0:50 / 0:50'",
      'End exposes the final playback time'),
    press('Space'),220,check("!state().frozen&&Number(slider.value)>.1",'range follows resumed playback'),
    // The host cannot actually change browser tabs. Exercise the same
    // event order, including the frame before a queued dialog close.
    `window.hide=flag=>{
      Object.defineProperty(document,'hidden',{configurable:true,value:flag});
      document.dispatchEvent(new Event('visibilitychange'));
    };
    window.dismissAndHide=()=>{
      document.getElementById('settings').click();
      document.getElementById('dismiss').click();
      hide(true);
    };dismissAndHide()`,100,
    check('state().frozen','background replay stays paused after settings'),
    'hide(false)',100,check('state().frozen','replay waits for explicit play on return'),
    'd.explore();dismissAndHide()',100,check('state().frozen','background walk stays paused'),
    'hide(false)',120,check('!state().frozen&&state().t>0','walk resumes on return'),
    'delete document.hidden'
  ]);
  for(const touch of [false,true]){
    const name=touch?'walk-touch':'walk-keys';
    const run=await trial(name,touch?[390,844]:[960,540],
      '?q=0&warm=0&mute=1&lang='+(touch?'zh':'en'),['('+walk+')('+touch+')',shot(name)]);
    const marks=run.steps[2].result;
    assert.equal(marks.at(-1)[0],'street');
    console.log(name,marks.length,'checkpoints, exit',marks.at(-1).slice(1));
  }
  process.exit(0);
}

// End-to-end desktop. Host key timings naturally vary a little. Aim the
// virtual finger at the projected centre of each key instead of prescribing
// screen coordinates that assume a particular frame rate and head sway.
const tap=`window.tap=action=>{
  const aim=d.targets().find(v=>v.action===action&&v.reachable);
  if(!aim)throw Error('Not in range for '+action);
  for(const name of ['pointerdown','pointerup']){
    const canvas=document.querySelector('canvas');
    canvas.dispatchEvent(new PointerEvent(name,{
      clientX:aim.x,clientY:aim.y,button:0,pointerType:'mouse',pointerId:8
    }));
  }
  return true;
};true`;
if(!pixelsOnly)await trial('journey',[1280,720],'?lang=en',[
  check("state().mode==='title'",'title'),shot('title'),click('explore'),
  check("state().action==='down'&&state().reachable",'down button'), press('KeyE'),110,
  check("state().lift.target===10",'hall request'),
  ...(full?[]:['d.advance(10.8)']),
  {keyDown:'KeyD'},661,{keyUp:'KeyD'},180,{waitFor:'state().lift.door>.96'},shot('call'),
  {keyDown:'KeyW'},1840,{keyUp:'KeyW'},220,check("state().riding",'crossed sill'),
  'd.turn(154,1)',tap,'tap(1)',150,
  check('state().lift.lit.includes(1)','selected 1'),'tap("close")',200,shot('panel'),
  {waitFor:'state().lift.phase==="closing"'},
  ...(full?[{waitFor:'state().lift.display===7'}]:['d.advance(5.3)']),
  check("state().lift.target===1&&state().lift.door===0&&state().lift.dir===-1",'interlock'),
  ...(full?[]:['d.advance(7.92)']),
  {waitFor:'state().lift.display===1&&state().lift.door>.28'},shot('arrival'),
  'd.turn(33.24,-2)',{waitFor:'state().lift.door>.93'},
  {keyDown:'KeyW'},5630,{keyUp:'KeyW'},390,
  check('state().floor===1&&!state().riding&&state().pose.z>5.2','crossed entrance'),shot('outside'),
  check("d.audio().state==='running'&&!d.audio().muted",'sound active'),press('KeyM'),
  check('d.audio().muted','mute'),press('KeyM'),press('Escape'),check("state().mode==='title'",'return')
]);

// Check seek independence by asking Chromium to capture the same pixels
// on either side of a mixed sequence of other cameras and times.
const poses=[0,8,23.5,25,25.5,26,26.5,28.5,35,44,48,49.5];
await trial('pixels',[405,720],'?replay=1&t=23.5&freeze=1',[
  ...poses.flatMap(t=>['d.seek('+t+')',shot('start-'+t)]),
  'd.view({floor:8,cam:[.31,1.4,-1.23,62,0,0],door:1})',
  ...poses.toReversed().flatMap(t=>['d.seek('+t+')',shot('again-'+t)])
]);
const different=poses.filter(t=>{
  const data=prefix=>fs.readFileSync(dir+'/'+prefix+'-'+t+'.png');
  return !data('start').equals(data('again'));
});
assert.equal(different.length,0,'Pixel mismatch at '+different.join(', '));
console.log('Exact PNG match on all mixed seeks.');
if(pixelsOnly)process.exit(0);

await trial('interface',[390,844],'?lang=zh-Hant&q=0',[
  check("document.documentElement.lang==='zh-Hant'",'browser language'),
  click('lang'),check("document.documentElement.lang==='en'",'language toggle'),shot('phone'),
  click('replay'),350,
  // A real pointer click sets focus on a native button. HTMLElement.click()
  // does not, and would miss the next Space re-activating the toolbar.
  'window.wasMuted=d.audio().muted;true',{click:[311,34]},press('Space'),
  check('state().frozen&&d.audio().muted!==wasMuted&&state().height<innerHeight','pause after toolbar and portrait'),
  press('Space'),{click:[291,806]},100,
  check('state().frozen&&state().t===50','scrub to end holds final frame'),
  press('Space'),{click:[216,806]},120,
  check('!state().frozen&&state().t>23&&state().t<27','mid-play scrub resumes'),
  press('ArrowLeft'),check('state().frozen&&state().t>20&&state().t<24','arrow seek after pointer scrub'),
  press('KeyF'),check('state().height===innerHeight','fill'),click('settings'),
  "const quality=document.getElementById('quality');quality.value=1;quality.dispatchEvent(new Event('change'))",
  check('state().q===1','quality'),click('dismiss'),120,check('state().frozen','preserve pause'),
  click('home'),click('explore'),tap,
  // A rapid keyboard reactivation can beat the dialog's queued close
  // event. The next close must still unfreeze the walk.
  "for(const id of ['settings','dismiss','settings'])document.getElementById(id).click()",100,
  check("document.getElementById('options').open&&state().frozen",'settings stays paused on rapid return'),
  click('dismiss'),120,check("!state().frozen&&state().t>0",'walk resumes after rapid settings changes'),
  {click:[356,34]},check("document.getElementById('options').open&&state().frozen",'pointer settings pause'),
  press('Escape'),{waitFor:"!document.getElementById('options').open&&!state().frozen"},press('Space'),100,
  check('state().lift.target===10','Space reaches call button after settings'),
  'd.advance(1.51)',check("document.getElementById('tip').textContent==='Call registered'",'call stays acknowledged while waiting'),
  {keyDown:'ArrowLeft'},214,{keyUp:'ArrowLeft'},
  check('state().pose.yaw>0','turn after dismissing settings'),
  // Tab focus still activates the native control with Space.
  "document.getElementById('home').focus();window.keyMute=d.audio().muted;true",
  press('Tab'),press('Space'),check("document.activeElement.id==='sound'&&d.audio().muted!==keyMute",'keyboard activation'),
  press('ArrowLeft'),check("document.activeElement.tagName==='CANVAS'",'turn returns to walking controls'),
  "document.getElementById('sound').focus()",
  `window.captured=false;document.querySelector('canvas').addEventListener('gotpointercapture',
    ()=>{window.captured=true},{once:true});true`,
  {mouseMove:[280,380]},{mouseDown:true},{mouseMove:[60,380]},{mouseUp:true},110,
  check("captured&&document.activeElement.tagName==='CANVAS'&&state().pose.yaw>24",'trusted drag owns keyboard focus'),
  click('home'),click('explore'),
  `window.touch=(id,name,x,y)=>document.querySelector('canvas').dispatchEvent(
    new PointerEvent('pointer'+name,{pointerType:'touch',button:0,pointerId:id,clientX:x,clientY:y}));
    window.startX=state().pose.x;touch(7,'down',95,610);touch(7,'move',101,610);true`,170,
  check("state().pose.x===startX&&document.getElementById('stick').hidden",'tap jitter does not walk'),
  `touch(7,'cancel',101,610);
    touch(1,'down',95,610);touch(1,'move',139,610);
    touch(2,'down',291,502);touch(2,'move',287,502);touch(2,'move',222,491);true`,
  330,shot('joystick'),"touch(1,'up',139,610);touch(2,'up',222,491)",
  check('state().pose.x>-.99&&state().pose.yaw>11','two-finger walk uses the full drag'),
  check("!document.getElementById('touch-guide').hidden",'touch takes over keyboard guidance'),
  "d.explore({inside:true,x:0,z:-.608,yaw:180})",
  check("state().lift.door===0&&document.querySelector('#floor span').textContent==='Lift'",'no false beam warning'),
  `d.explore({inside:true,x:0,z:-1.26,yaw:142,pitch:-7.5});
    window.keyPoint=d.targets().find(v=>v.action===3);
    window.atKey=(id,name,offset=0)=>touch(id,name,keyPoint.x+offset,keyPoint.y);
    window.hint=document.getElementById('tip');atKey(3,'down');true`,120,
  check("hint.textContent.includes('3')&&state().lift.push===0&&Math.abs(parseFloat(document.getElementById('cross').style.top)-keyPoint.y)<1",'touch previews without activation'),
  check("d.targets().every(v=>v.y<hint.getBoundingClientRect().top)",'hint clears the other buttons'),
  "atKey(3,'cancel');atKey(4,'down');atKey(4,'up',24)",110,
  check('state().lift.push===0','cancelled touch and swipe without move event do not press'),
  "atKey(5,'down');atKey(5,'up')",110,
  check('state().lift.lit.includes(3)&&state().lift.push===1','single touch on previously obscured key'),
  // Start just inside key 1 on the lower station, then roll the fingertip
  // across the halfway line to 7 on release, still within tap tolerance.
  `d.explore({inside:true,x:.436,z:-.758,yaw:-104.52,pitch:-61.9});
    window.rollKey=(type,offset)=>{
      const a=d.targets().find(v=>v.action===1), b=d.targets().find(v=>v.action===7);
      const t=.5+offset/Math.hypot(b.x-a.x,b.y-a.y);
      touch(6,type,a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t);
    };
    rollKey('down',-2);true`,100,
  check("hint.textContent==='Go to 1'",'lower station preview'),
  "rollKey('move',2);rollKey('up',3.5)",120,
  check("state().lift.button===1&&state().lift.push===1",'release jitter does not switch adjacent keys'),
  // Drag-away cancellation must be safe even for a button in the
  // walking region, and another finger cannot redirect a held press.
  `d.explore({inside:true,x:.436,z:-.758,yaw:-104.52,pitch:-61.9});
    window.holdKey=(id,name,action,dx=0,dy=0)=>{
      const p=d.targets().find(v=>v.action===action);
      touch(id,name,p.x+dx,p.y+dy);
    };
    holdKey(1,'down',5)`,210,
  "holdKey(1,'move',5,29,21)",250,"holdKey(1,'up',5,29,21)",
  check("state().pose.x===.436&&state().pose.z===-.758&&state().lift.push===0",
    'dragging away from held key does not walk'),
  "window.preview1=d.targets().find(v=>v.action===1);holdKey(1,'down',1)",180,
  "touch(2,'down',293,390);touch(2,'move',293,371);touch(2,'up',293,371)",90,
  "touch(1,'up',preview1.x,preview1.y)",80,
  check("state().pose.pitch>-60&&state().lift.push===0",'turning with second finger cancels the first tap'),
  "d.explore({inside:true,x:.436,z:-.758,yaw:-104.52,pitch:-61.9});holdKey(1,'down',1)",120,
  {keyDown:'KeyA'},235,{keyUp:'KeyA'},110,"touch(1,'up',preview1.x,preview1.y)",80,
  check("state().pose.z<-.9&&state().lift.push===0",'walking across held key does not press a neighbour')
]);

if(!skipVideo){
  // Synthetic, disposable frame counter. Nothing comes from a disk,
  // network, device camera or the reference directory.
  const movie=`(async()=>{
  const c=document.createElement('canvas');
  document.body.appendChild(c);c.width=270;c.height=480;
  const g=c.getContext('2d',{willReadFrequently:true}),s=c.captureStream(0),rec=new MediaRecorder(s,{mimeType:'video/webm;codecs=vp8'});
  const chunks=[]; const clip=new Promise(resolve=>{rec.ondataavailable=e=>chunks.push(e.data);rec.onstop=e=>resolve(new Blob(chunks))});
  rec.start();
  for(let i=0;i<24;i++){
    g.fillStyle='#80403f';g.fillRect(0,0,c.width,c.height);
    g.fillStyle='#ffc588';g.fillRect(0,200,i*6,10);
    g.font='44px Georgia';g.fillText(''+i,62,250);
    s.getVideoTracks()[0].requestFrame();await new Promise(r=>setTimeout(r,41));
  }
  rec.stop();c.remove();
  const file=new File([await clip],"test.webm",{type:"video/webm"});
  const make=new DataTransfer();
  make.items.add(file);
  document.getElementById('match').click();
  const picker=document.getElementById('file');
  picker.files=make.files;
  picker.dispatchEvent(new Event('change'));
  return file.size;
})()`;
  await trial('video',[1050,644],'?lang=en',[
    movie,250,press('Space'),check("state().mode==='replay'&&document.body.classList.contains('pair')",'paired video'),
    shot('pair'),{click:[342,300]},120,check('!state().frozen','tap video to play'),
    {click:[707,300]},90,check('state().frozen','tap reconstruction to pause'),
    press('KeyF'),'d.seek(.75)',280,
    check("!document.body.classList.contains('pair')&&Math.abs(document.getElementById('clip').currentTime-.75)<.03",'split and seek'),
    shot('split'),"window.split=document.getElementById('divider');split.focus()",
    press('ArrowLeft'),check("split.getAttribute('aria-valuenow')==='48'&&state().t===.75",'divider uses arrows without seeking'),
    press('Home'),check("split.getAttribute('aria-valuetext')==='0%'",'divider Home'),
    press('End'),check("split.getAttribute('aria-valuetext')==='100%'",'divider End'),
    {mouseMove:[705,310]},{mouseDown:true},{mouseMove:[484,310]},{mouseUp:true},80,
    check("Math.abs(+split.getAttribute('aria-valuenow')-39)<=1&&state().frozen",'split drag from edge'),
    press('Escape'),check("state().mode==='title'&&document.getElementById('clip').hidden&&!document.getElementById('clip').src",
      'dismiss video and release source'),
    `(()=>{
      document.getElementById('match').click();
      const bad=new DataTransfer(),input=document.getElementById('file');
      bad.items.add(new File(['no frames'],'invalid.webm',{type:'video/webm'}));
      input.files=bad.files;input.dispatchEvent(new Event('change'));
      document.getElementById('settings').click();
    })()`,
    {waitFor:"state().mode==='title'&&document.getElementById('comparison').open"},
    check("!document.querySelector('.warning').hidden&&!document.getElementById('clip').src&&!document.getElementById('options').open",
      'unsupported file warns and releases source without stacking dialogs'),
    // A second choice decodes, but contains only 100 ms of silent PCM.
    // Browsers can play this via a <video> without raising an error.
    `(()=>{
      const bytes=new Uint8Array(1644),view=new DataView(bytes.buffer);
      const text=(i,s)=>bytes.set(new TextEncoder().encode(s),i);
      text(0,'RIFF');text(8,'WAVEfmt ');text(36,'data');
      for(const [i,n] of [[4,1636],[16,16],[24,8000],[28,16000],[40,1600]])view.setUint32(i,n,true);
      for(const [i,n] of [[20,1],[22,1],[32,2],[34,16]])view.setUint16(i,n,true);
      const audio=new DataTransfer(),input=document.getElementById('file');
      audio.items.add(new File([bytes],'silent.webm',{type:'video/webm'}));
      input.files=audio.files;input.dispatchEvent(new Event('change'));
    })()`,
    {waitFor:"state().mode==='title'&&document.getElementById('comparison').open"},
    check("!document.querySelector('.warning').hidden&&!document.getElementById('clip').src",
      'audio-only file cannot leave a blank comparison pane')
  ]);
}
