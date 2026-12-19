// node tools/audio-test.mjs [--write] [--verbose]
// The host runs the same Web Audio graph as the page, at an explicit clock.
// Only measurements return from Chromium. No PCM or impulse responses on disk.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { host } from './host.mjs';

async function inspect() {
  const { Soundscape } = await import('/src/audio.js');
  const { D, floorY } = await import('/src/dimensions.js');
  const { cameraAt } = await import('/src/path.js');
  const { Lift, replayLift, replayPresses } = await import('/src/lift.js');
  const { Explorer } = await import('/src/walk.js');
  const { gait, stance, foot } = await import('/src/visitor/stride.js');
  const { NIGHT, matBounds, traffic } = await import('/src/night/plan.js');
  const { access } = await import('/src/car/layout.js');

  const checks=[], failed=[];
  function check(ok,name) {
    checks.push(name);
    if(!ok)failed.push(name);
  }
  const round=x=>Math.round(x*1000)/1000;
  const db=x=>Math.round(200*Math.log10(Math.max(1e-6,x)))/10;
  function levels(buffer,start=0,end=buffer.duration) {
    const L=buffer.getChannelData(0),R=buffer.getChannelData(1);
    const lo=Math.round(start*buffer.sampleRate), hi=Math.min(L.length,Math.round(end*buffer.sampleRate));
    let l=0,r=0,peak=0,delta=0;
    for(let i=lo;i<hi;i++){
      l+=L[i]**2;
      r+=R[i]**2;
      peak=Math.max(peak,Math.abs(L[i]),Math.abs(R[i]));
      if(i)delta=Math.max(delta,Math.abs(L[i]-L[i-1]),Math.abs(R[i]-R[i-1]));
    }
    return Object.freeze({from:round(start),to:round(end),peak:db(peak),
      rms:db(Math.sqrt((l+r)/(2*(hi-lo)))),
      balance:round(db(Math.sqrt(r))-db(Math.sqrt(l))),delta:db(delta)});
  }

  // Relative power in a low and a high band. Use second-order Butterworth
  // sections so short heel transients are measured without FFT windows.
  function spectrum(buffer,start=0,end=buffer.duration) {
    function filter(hz,sign) {
      const w=2*Math.PI*hz/buffer.sampleRate,alpha=Math.sin(w)/Math.SQRT2;
      const a=2*Math.cos(w)/(1+alpha),b=(alpha-1)/(1+alpha);
      const g=.5*(1-sign*Math.cos(w))/(1+alpha);
      let x1=0,x2=0,y1=0,y2=0;
      return x=>{
        const y=g*(x+sign*2*x1+x2)+a*y1+b*y2;
        x2=x1;x1=x;y2=y1;y1=y;
        return y;
      };
    }
    const low=filter(38,1),high=filter(1800,-1);
    const L=buffer.getChannelData(0),R=buffer.numberOfChannels===1?L:buffer.getChannelData(1);
    const lo=Math.round(start*buffer.sampleRate),hi=Math.min(L.length,Math.round(end*buffer.sampleRate));
    let mean=0,power=0,bass=0,air=0,side=0;
    for(let i=lo;i<hi;i++) {
      const x=.5*(L[i]+R[i]);
      mean+=x;power+=x*x;
      bass+=low(x)**2;air+=high(x)**2;
      side+=.25*(L[i]-R[i])**2;
    }
    return {dc:round(mean/Math.sqrt(power*(hi-lo))),bass:db(Math.sqrt(bass/power)),
      high:db(Math.sqrt(air/power)),width:db(Math.sqrt(side/power))};
  }

  // Narrow-band level for an audible cue under unrelated engine and shoe
  // sounds. Start the filter before the measurement window to settle.
  function band(buffer,start,end,hz,width) {
    const rate=buffer.sampleRate,w=2*Math.PI*hz/rate,alpha=Math.sin(w)*width/(2*hz);
    const a=2*Math.cos(w)/(1+alpha),b=(alpha-1)/(1+alpha),g=alpha/(1+alpha);
    const lo=Math.floor(start*rate),hi=Math.min(buffer.length,Math.floor(end*rate));
    let power=0;
    for(let channel=0;channel<buffer.numberOfChannels;channel++) {
      const wave=buffer.getChannelData(channel);
      let x1=0,x2=0,y1=0,y2=0;
      for(let i=Math.max(0,lo-Math.floor(.04*rate));i<hi;i++) {
        const x=wave[i],y=g*(x-x2)+a*y1+b*y2;
        x2=x1;x1=x;y2=y1;y1=y;
        if(i>=lo)power+=y*y;
      }
    }
    return db(Math.sqrt(power/((hi-lo)*buffer.numberOfChannels)));
  }

  // Search for audible repeats in low-mid engine frequencies. Compare a
  // one-second window with all shifts of 1.5 to 8 seconds. Exact copies
  // would score 1.0 irrespective of level. Use a 1.2 kHz box-filtered mix
  // to avoid false reassurance from unrelated high-frequency tyre noise.
  function recurrence(buffer,start,end){
    const L=buffer.getChannelData(0),R=buffer.getChannelData(1);
    const hz=1200,step=buffer.sampleRate/hz;
    const wave=new Float32Array(Math.floor((end-start)*hz));
    for(let i=0,j=Math.round(start*buffer.sampleRate);i<wave.length;i++)
      for(let k=0;k<step;k++,j++)wave[i]+=L[j]+R[j];
    let score=0,lag=0;
    for(let a=0;a+2.5*hz<wave.length;a+=hz*3) {
      for(let shift=hz*1.5;shift<=hz*8&&a+shift+hz<=wave.length;shift++) {
        let xx=0,yy=0,xy=0;
        for(let i=a;i<a+hz;i++) {
          const x=wave[i],y=wave[i+shift];
          xx+=x*x;yy+=y*y;xy+=x*y;
        }
        const match=xy/Math.sqrt(xx*yy);
        if(match>score){score=match;lag=shift/hz}
      }
    }
    return {score:round(score),lag:round(lag)};
  }
  function frame(t){
    const lift=replayLift(t);
    return {t,...cameraAt(t,lift),lift,mode:'replay'};
  }
  let library;
  async function render(label,duration,tick,setup=()=>{},rate=48000,hz=60){
    const ctx=new OfflineAudioContext(2,Math.round(duration*rate),rate);
    const mix=new Soundscape();
    // Only the immutable PCM is shared. Each trial gets a new graph,
    // independent room returns, envelopes, voice timing and transport.
    if(library) {
      for(const queue of [mix.pending,mix.extra]){
        for(const name of queue.keys())mix.bank[name]=library._buffer(name);
        queue.clear();
      }
    }
    mix.start(ctx);
    library??=mix;
    const events=[],names=new Map();
    const play=mix._play.bind(mix);
    mix._play=(buffer,volume,...rest)=>{
      // Off-path landing sources can be created on first use.
      if(!names.has(buffer))for(const [name,group] of Object.entries(mix.bank))
        for(const b of [group].flat())names.set(b,name);
      if(volume>.001)events.push({sound:names.get(buffer),t:round(mix.now),speed:rest[0]??1});
      play(buffer,volume,...rest);
    };
    setup(mix);
    for(let i=0;i<duration*hz;i++)tick(i/hz,mix,i);
    const buffer=await ctx.startRendering();
    const data=levels(buffer);
    check(data.from===0&&data.to===duration&&Number.isFinite(data.rms)&&data.peak<-.5,
      label+' full duration, finite, no clipping');
    return {data,mix,measure:(a,b)=>levels(buffer,a,b),spectrum:(a,b)=>spectrum(buffer,a,b),
      band:(a,b,f,w)=>band(buffer,a,b,f,w),
      match:(a,b)=>recurrence(buffer,a,b),
      contacts:surfaces=>events.filter(e=>surfaces.includes(e.sound)).map(e=>round(e.t+.035/e.speed)),
      times:name=>events.filter(e=>e.sound===name).map(e=>e.t)};
  }

  let startup;
  const replay=await render('replay',50,(t,s,i)=>{
    s.update(frame(t),t);
    if(!i)startup=Object.keys(s.bank);
  });
  check(startup.length<=3&&!startup.includes('drive')&&!startup.includes('car'),
    'cold start waits only for audible beds');
  const windows={
    wait:[13,16], call:[7.95,8.15], chime10:[22.1,22.99], opening:[23,24],
    cabin:[27,28], floor1:[28.36,28.56], close:[30,30.2], impact:[32.44,32.65],
    takeoff:[33,34], cruise:[36,40], chime1:[43.2,44], lobby:[45,47], outside:[48,50]
  };
  const parts={};
  for(const [label,[a,b]] of Object.entries(windows))parts[label]=replay.measure(a,b);
  const events={};
  for(const name of ['key','ding','knock','brake','marble','carpet','mat','granite','sill','signal'])
    events[name]=replay.times(name);
  for(const [button,t] of Object.entries(replayPresses)){
    check(events.key.some(k=>Math.abs(k-t)<.018),button+' click within one frame');
    check(replay.measure(t,t+.05).peak>-30,button+' click audible');
  }
  check(events.ding.length===2 && Math.abs(events.ding[0]-22.13)<.12 &&
    Math.abs(events.ding[1]-43.22)<.12,'two on-time arrivals');
  check(events.knock.some(t=>Math.abs(t-32.47)<.06),'door impact');
  check(events.brake.length===1&&Math.abs(events.brake[0]-32.7)<.025,
    'brake released after the doors seat');
  check(parts.impact.peak>replay.measure(32.7,32.88).peak+3,'brake softer than door impact');
  check(['marble','carpet','granite'].every(k=>events[k].length>0),'surface transitions');
  check(!events.marble.some(t=>t>12&&t<22)&&!events.carpet.some(t=>t>35&&t<42),
    'planted turns are quiet');
  const surfaces=['marble','carpet','sill','granite','mat'];
  const heels=replay.contacts(surfaces);
  for(const beat of [.45,1.04,1.65,2.21,5.57,8.73,24.82,25.43,31.1,44.12,44.80,45.25,48.4,49.8]){
    check(heels.some(t=>Math.abs(t-beat)<.02),'heel impact at '+beat);
  }
  check(!heels.some(t=>t>27&&t<30.4),'no phantom footstep when reaching for a button');
  check(events.sill.length===2,'both metal threshold contacts');
  const walk=gait(),sill=[];
  for(const t of [25.43,44.8]){
    const track=[];
    for(let i=0;i<24;i++) {
      const time=t+i/60,lift=replayLift(time);
      const frame={t:time,mode:'replay',lift,pose:cameraAt(time,lift)};
      const root=stance(frame),step=walk(frame,root),{ankle}=foot(-1,step,root);
      track.push({x:root.x+ankle.x*root.facing+ankle.z*root.lateral,
        z:root.z+ankle.z*root.facing-ankle.x*root.lateral,h:ankle.y});
    }
    const {x,z}=track[0];
    const drift=Math.max(...track.map(p=>Math.hypot(x-p.x,z-p.z,p.h-.082)));
    sill.push({t,x:round(x),z:round(z),drift:round(drift)});
    check(Math.abs(x)<D.doorW/2&&z>D.front+.013&&z<D.landingZ+.018,'shoe on guide at '+t);
    check(drift<.012&&events.sill.some(s=>Math.abs(s+.035-t)<.02),'planted and sounded at '+t);
  }
  check(events.signal.length>1 && events.signal.every(t=>t>43),'crossing heard at street level');
  check(parts.wait.rms>-57&&parts.wait.rms<-34,'quiet fluorescent bed');
  check(Math.abs(parts.wait.balance)<2&&Math.abs(parts.cabin.balance)<2,'balanced idle rooms');
  check(parts.chime10.rms>parts.wait.rms+6&&parts.chime1.rms>parts.cruise.rms+3,
    'arrivals clear of ambient noise');
  check(parts.opening.rms>parts.wait.rms+4&&parts.impact.peak>parts.cabin.peak+6,
    'rollers and latch audible');
  check(parts.cruise.rms>parts.cabin.rms+3,'motor builds inside car');
  check(parts.outside.rms>parts.wait.rms+5,'outdoor level rises');
  check(Math.max(parts.wait.delta,parts.cabin.delta,parts.cruise.delta)<-25,'no pops in beds');
  check(!replay.mix.partition && !replay.mix.garage,'passing other floors does not activate their ambient audio');
  const seams={};
  const sources={};
  for(const name of ['hall','lamps','fan','drive','cable','brake','rollers','road','scooter','car',
    'marble','carpet','mat','granite','sill']){
    const samples=[replay.mix._buffer(name)].flat().map(b=>spectrum(b));
    const average=key=>round(samples.reduce((s,v)=>s+v[key],0)/samples.length);
    sources[name]={dc:round(Math.max(...samples.map(v=>Math.abs(v.dc)))),bass:average('bass'),high:average('high')};
  }
  check(Object.values(sources).every(s=>s.dc<.002),'no audible DC bias in sources');
  check(sources.road.bass<-9&&sources.scooter.bass<-10,'road sub-bass under control');
  check(sources.mat.high<sources.granite.high-3.5,'mat absorbs high-frequency taps');
  check(sources.carpet.high<sources.marble.high-9,'soft carpet absorbs heel click');
  function seam(mix,key){
    const a=mix.bank[key].getChannelData(0);
    let differences=0;
    for(let i=1;i<a.length;i++)differences+=(a[i]-a[i-1])**2;
    const ratio=Math.abs(a[0]-a.at(-1))/Math.sqrt(differences/(a.length-1));
    seams[key]=round(ratio);
    check(ratio<6,key+' splice below six typical sample changes');
  }
  for(const key of ['hall','lamps','fan','rollers','drive','cable','road','scooter','car'])seam(replay.mix,key);

  const parked=new Lift(1).snapshot();
  const quiet=await render('stationary wait',19,(c,s)=>{
    s.update({t:c,x:-1,y:floorY(10)+D.eye,z:1.5,yaw:0,lift:parked},c);
  },undefined,24000,30);
  const staticWait={level:quiet.measure(.5,18.8),spectrum:quiet.spectrum(.5,18.8),
    mains:quiet.band(.5,18.8,120,6),
    repeat:quiet.match(.5,18.8)};
  check(staticWait.repeat.score<.82,'no periodic noise loop during a long 10F wait');
  check(quiet.mix.motors.every(m=>!m.level),'traffic voices stay dormant upstairs');
  check(staticWait.mains<staticWait.level.rms-3&&staticWait.mains>staticWait.level.rms-12,
    '120 Hz lighting buzz sits within broad air noise');

  // Real beam obstruction followed by manual reopening, a one-floor trip,
  // and intercom confirmations. No direct writes to the controller.
  const explorer=new Explorer({inside:true,floor:10,x:0,z:-1.24,yaw:180});
  const actions={15:'phone',84:'open',726:'close',786:'open',870:9,888:'close',1320:'phone'};
  let held=0,reversed=false,wasClosing=false;
  const explore=await render('explore',24,(t,s,i)=>{
    if(actions[i])check(explorer.press({action:actions[i]}),'press at '+t);
    if(i)explorer.step(1/60,{forward:(i>=231&&i<267)?1:(i>=672&&i<708)?-1:0});
    const lift=explorer.lift.snapshot();
    if(explorer.blocked&&lift.phase==='open')held++;
    if(wasClosing&&lift.phase==='opening')reversed=true;
    wasClosing=lift.phase==='closing';
    s.update({t,lift,...explorer.pose(lift)},t);
  });
  const beam=explore.measure(5.3,10.9);
  check(held>360&&beam.rms<-34&&beam.delta<-30,'held door rollers quiet for six seconds');
  check(reversed,'open reverses closing leaves');
  check(explore.times('phone').length===2&&explore.measure(.26,.68).peak>-31,'local intercom');
  check(explore.times('ding').length===1&&explorer.floor===9,'explorer arrived');

  // Exercise both pause and an unpaused timeline jump in the middle of
  // a chime. No stale ringing should leak into a different room.
  const controls=await render('controls',8,(c,s,i)=>{
    let t;
    if(c<.41)t=21.83+c;
    else if(c<1.5)t=3;
    else if(c<3)t=37.7+c-1.5;
    else if(c<5.66)t=47.2+c-3;
    else if(c<5.82)t=22.07+c-5.66;
    else if(c<6.5)t=3;
    else if(c<7.2)t=28.3+c-6.5;
    else t=5;
    if(i===138||i===390)s.mute(true,c);
    if(i===204||i===432)s.mute(false,c);
    s.update({...frame(t),paused:(c>=.41&&c<.64)||(c>=4.4&&c<4.85)},c);
  },undefined,44100);
  const gate={
    pause:controls.measure(.56,.63),seekPaused:controls.measure(.80,1.42),
    mute:controls.measure(2.49,3.31),unmute:controls.measure(3.67,4.18),
    streetPause:controls.measure(4.58,4.82),resume:controls.measure(4.99,5.35),
    seekLive:controls.measure(6.03,6.41),mutedClick:controls.measure(6.7,7.16)
  };
  for(const k of ['pause','mute','streetPause','mutedClick'])check(gate[k].peak<-88,k+' silence');
  for(const k of ['seekPaused','seekLive'])check(gate[k].rms<-37,k+' no old ringing');
  check(gate.resume.rms>-48&&gate.unmute.rms>-48,'return to street ambience');
  check(!controls.times('key').some(t=>t>=6.5),'muted key not replayed');
  for(const t of [.4167,.65,2.3,3.4,4.4,4.85,5.8333]){
    check(controls.measure(t-.01,t+.08).delta<-24,'clean transition at '+t);
  }
  // The dry chime is gated independently from the wall responses. Listen
  // to the wall returns alone just after a live jump in each direction.
  const bells=await render('jumping between rooms',3,(c,s)=>{
    const t=c<.45?21.91+c:c<1.5?2.5+c:c<2.3?42.89+c-1.5:6+c;
    s.update(frame(t),c);
  },s=>{
    const play=s._play.bind(s);
    s._play=(b,...args)=>{if(b===s.bank.ding)play(b,...args)};
    s._layer=()=>{};
  });
  const tailsAfterSeek={
    hall:bells.measure(.33,.445).rms,hall40:bells.measure(.49,.565).rms,hall150:bells.measure(.6,.69).rms,
    hall240:bells.measure(.69,.81).rms,car:bells.measure(2.2,2.29).rms,car40:bells.measure(2.34,2.415).rms,
    car150:bells.measure(2.45,2.54).rms,car240:bells.measure(2.54,2.66).rms
  };
  for(const room of ['hall','car']) {
    check(tailsAfterSeek[room]>-34,room+' chime active at seek');
    check(tailsAfterSeek[room+'40']<-78&&tailsAfterSeek[room+'150']<-75&&tailsAfterSeek[room+'240']<-60,
      room+' early and late reflections suppressed on jump');
  }

  const buttons=new Lift(-2);
  const clicks=await render('pan',2.4,(t,s,i)=>{
    if(i===18||i===90)buttons.call(10,-1);
    s.update({t,x:0,y:floorY(10)+D.eye,z:1,yaw:t<1?0:180,lift:buttons.snapshot()},t);
  });
  const clickPan=[clicks.measure(.30,.46).balance,clicks.measure(1.5,1.66).balance];
  check(clickPan[0]<-2&&clickPan[1]>2,'turning swaps stereo sides');

  const inside=new Lift(10);
  const panel=await render('keypads',5,(t,s,i)=>{
    if(i===12||i===84||i>=150&&i<270&&i%3===0)inside.press('phone');
    if(i===84)s.contact({x:access.x,z:access.z+access.keys.find(k=>k.action==='phone').u});
    s.update({t,x:0,y:floorY(10)+D.eye,z:-1.26,yaw:180,lift:inside.snapshot()},t);
  });
  const keyPan=[panel.measure(.20,.65).balance,panel.measure(1.40,1.85).balance];
  check(keyPan[0]>2&&keyPan[1]<-2,'two keyboards pan independently');
  check(panel.times('key').length===42&&panel.times('phone').length===5,
    'rapid taps click individually without stacking tones');
  const pivot=new Lift(10);
  const turning=await render('turning through a cue',3,(c,s,i)=>{
    if(c<1.5) {
      const t=22+c;
      s.update({t,x:-1.25,y:floorY(10)+D.eye,z:1.1,yaw:c<.38?0:180,lift:replayLift(t)},c);
    } else {
      if(i===108)pivot.press('phone');
      s.update({t:c,x:0,y:floorY(10)+D.eye,z:-1.16,yaw:c<1.98?180:0,lift:pivot.snapshot()},c);
    }
  },s=>{
    const play=s._play.bind(s);
    s._play=(b,...args)=>{if(b===s.bank.ding||b===s.bank.phone)play(b,...args)};
    s._layer=()=>{};
  });
  const headTurn={bell:[turning.measure(.16,.35).balance,turning.measure(.54,.77).balance],
    phone:[turning.measure(1.81,1.93).balance,turning.measure(2.08,2.23).balance]};
  for(const [cue,[before,after]] of Object.entries(headTurn)){
    check(before>2&&after<-2,cue+' maintains its source location through a head turn');
  }

  const streetLift=new Lift(1).snapshot();
  const paving=await render('mat',4,(t,s)=>{
    const z=.4+1.4*t,[left,right]=matBounds(z);
    s.update({t,x:(left+right)/2,y:D.eye,z,yaw:180,lift:streetLift},t);
  });
  check(paving.times('mat').length>=4&&paving.times('granite').length>=2,'walking over protective sheet');
  const threshold=await render('threshold',2.3,(t,s)=>{
    s.update({t,x:0,y:D.eye,z:-1.27+.995*t,yaw:180,lift:{...streetLift,door:1}},t);
  });
  check(threshold.times('carpet').length===1&&threshold.times('sill').length===1&&
    threshold.times('granite').length>=2,'explorer heel crosses carpet, guide and granite');

  // Sample each other floor just before and during a distant equipment
  // sound. The room tone and first return come through the real mixer.
  const visits=[[-2,8],[-1,4],[2,14],[3,10],[4,1],[5,11],[6,17],[7,29],[8,26],[9,4],[11,21],[12,43]];
  const decks=new Map([...visits,[10,0]].map(([f])=>[f,new Lift(f).snapshot()]));
  const landing=(f,t)=>({t,x:-2.82,z:D.officeDoorZ,y:floorY(f)+D.eye,yaw:0,lift:decks.get(f)});
  const units={},pitches=new Set();
  const rooms=await render('other floors',visits.length*5,(c,s,i)=>{
    const [f,start]=visits[Math.floor(c/5)];
    s.update(landing(f,start+c%5),c);
    if(i%150===30){
      const layer=s.layers[f<0?'exhaust':'rack'];
      pitches.add(round(s.targets.get(layer.rate)));
      check(s.targets.get(layer.pan)<0,'floor '+f+' equipment to left when facing shaft');
    }
  },undefined,24000,30);
  for(let i=0;i<visits.length;i++){
    const f=visits[i][0],quiet=rooms.measure(5*i+.46,5*i+1.46);
    units[f]=quiet.rms;
    check(quiet.rms>-51&&quiet.rms<-31&&Math.abs(quiet.balance)<4.5,'floor '+f+' subtle continuous bed');
  }
  check(pitches.size===visits.length,'independent equipment speeds');
  check(units[4]>units[12]+1.5,'server air louder than conference room');
  check(units[-1]>units[9]+1.5 && units[-2]>units[12]+1.5,'ventilation audible in both garages');
  check(!rooms.times('signal').length,'crossing signal stays at street level');
  for(const key of ['rack','exhaust'])seam(rooms.mix,key);
  // Interrupt an idle warm-up at several points, then finish it on a
  // gesture. The samples must match an uninterrupted generation exactly.
  const warm=new Soundscape();
  for(const key of ['hall','drive','exhaust','concrete']){
    for(let i=0;i<3;i++)warm._buffer(key,0);
    check(!warm.bank[key],'incremental '+key+' yields to idle budget');
    const reference=[rooms.mix._buffer(key)].flat();
    const complete=[warm._buffer(key)].flat();
    check(complete.every((buffer,i)=>{
      const a=buffer.getChannelData(0),b=reference[i].getChannelData(0);
      return a.length===b.length && a.every((v,k)=>v===b[k]);
    }),key+' samples survive preemption');
  }
  const activity={};
  for(const [name,n] of Object.entries({feed:3,relay:3,paper:3,parking:2})){
    activity[name]=rooms.times(name);
    check(activity[name].length===n,'distinct '+name+' events on other floors');
  }

  // Compare a single switch with the same source and location in each
  // landing. Mute the noise beds to measure just the reverberant tail.
  const returns=await render('room responses',6,(c,s,i)=>{
    s.update(landing(c<3?-1:10,c%3),c);
    if(i===60||i===240)s._play(s.bank.key,.21);
  },s=>{s._layer=()=>{}});
  const tails={basement:returns.measure(1.32,1.69).rms,ten:returns.measure(4.32,4.69).rms,
    basementLate:returns.measure(1.79,2.07).rms,tenLate:returns.measure(4.79,5.07).rms};
  check(tails.basement>tails.ten+8 && tails.basementLate>tails.tenLate+10,'long return in concrete stair lobby');
  const steps=await render('garage walk',2.4,(t,s)=>{
    s.update({...landing(-2,t),x:-1.31*t,yaw:90},t);
  });
  check(steps.times('concrete').length>=4&&!steps.times('marble').length,'rough concrete footfalls below ground');
  const car=new Lift(-1);
  let moving=0,basement=false,rack=false,leakLevel=0;
  const door=await render('garage to equipment room',19,(t,s,i)=>{
    if(i===0)car.press('open');
    if(i===153)car.press(4);
    if(i===172)car.press('close');
    if(i)car.step(1/60);
    const lift=car.snapshot();
    s.update({t,x:0,z:-1.18,y:lift.y+D.eye,lift},t);
    const level=s.partition?s.targets.get(s.partition.level):0;
    if(lift.phase==='moving'){
      moving++;
      leakLevel=Math.max(leakLevel,level,s.targets.get(s.garage.gate));
    }
    if(level>.35 && lift.door>.9){
      if(lift.display===-1)basement=true;
      if(lift.display===4)rack=true;
    }
  },s=>{
    const layer=s._layer.bind(s);
    s._layer=(v,...args)=>{
      if(v===s.layers.rack||v===s.layers.exhaust)layer(v,...args);
    };
    s._play=()=>{};
  },24000);
  check(moving>90&&leakLevel===0&&basement&&rack,'door seal isolates floors on actual B1 to 4 ride');
  const throughDoor={basement:door.measure(2.1,2.87).rms,sealed:door.measure(6.45,11.83).rms,
    arrival:door.measure(14.31,16.2).rms};
  check(throughDoor.basement>-55&&throughDoor.arrival>-55&&throughDoor.sealed<-88,
    'only the open car receives air noise through the gap');

  const crossing=48.23;
  const cars=traffic(crossing);
  // Select the nearest pass in time. The rider can straddle the
  // measurement window after the visual timetable has been adjusted.
  const index=cars.map((v,i)=>({i,v,dt:Math.abs(v.x/v.velocity)}))
    .filter(({v})=>v.scooter&&v.velocity<0)
    .sort((a,b)=>a.dt-b.dt)[0]?.i;
  check(index!==undefined,'outbound scooter available for isolated pass');
  const scooter=cars[index];
  const pass=crossing-scooter.x/scooter.velocity;
  const streetFrame=t=>({t,x:0,z:NIGHT.walkEnd-.20,y:D.eye,yaw:180,lift:streetLift});
  // Isolate one moving vehicle through the actual street filter and pan.
  const rates=[];
  const rider=await render('scooter',4,(t,s,i)=>{
    s.update(streetFrame(pass-2+t),t);
    if(i===60||i===180)rates.push(round(s.targets.get(s.motors[index].rate)));
  },s=>{
    const layer=s._layer.bind(s);
    s._layer=(v,...args)=>{if(v===s.motors[index])layer(v,...args)};
    s._play=()=>{};
  });
  const flyby=[rider.measure(.65,1.4),rider.measure(1.85,2.15),rider.measure(2.6,3.35)];
  check(flyby[0].balance<-5&&flyby[2].balance>5,'scooter moves left to right');
  check(rates[0]>rates[1]&&flyby[1].rms>flyby[0].rms,'Doppler and distance follow scooter');

  // Use the complete visual timetable. At the arcade edge, isolate and
  // listen to each crossing in turn. A centre and two off-centre windows
  // catch panning based on velocity rather than the actual vehicle centre.
  let active=0;
  const passes=cars.map(v=>crossing-v.x/v.velocity);
  const engines=passes.map(()=>[]);
  const trafficMix=await render('all vehicles',4*cars.length,(c,s,i)=>{
    active=Math.floor(c/4);
    s.update(streetFrame(passes[active]+c%4-2),c);
    if(i%120===30||i%120===90)engines[active].push(s.targets.get(s.motors[active].rate));
  },s=>{
    const layer=s._layer.bind(s);
    s._layer=(v,...args)=>{if(v===s.motors[active])layer(v,...args);else s._set(v.level,0)};
    s._play=()=>{};
  },24000,30);
  const fleet=cars.map((v,i)=>{
    const a=4*i,dir=Math.sign(-v.velocity);
    const lead=trafficMix.measure(a+.65,a+1.35);
    const centre=trafficMix.measure(a+1.89,a+2.11);
    const tail=trafficMix.measure(a+2.65,a+3.35);
    const ratio=round(engines[i][0]/engines[i][1]);
    check(dir*lead.balance<-3&&dir*tail.balance>3,'left and right motion of vehicle '+i);
    check(Math.abs(centre.balance)<2.8&&centre.rms>-48,'vehicle '+i+' opposite listener');
    return {time:round(passes[i]),type:v.type,z:v.z,before:lead.balance,at:centre.balance,
      after:tail.balance,rms:centre.rms,ratio};
  });
  const laneLevel=lane=>lane.reduce((sum,v)=>sum+v.rms,0)/lane.length;
  const lanes={near:round(laneLevel(fleet.filter(v=>v.z<15))),far:round(laneLevel(fleet.filter(v=>v.z>20)))};
  check(lanes.near>lanes.far+4,'near traffic louder than far lanes');
  check(fleet.reduce((a,v)=>a+v.ratio,0)/fleet.length>1.012,'approach generally higher than departure');

  // Keep a single near-lane motor opposite the lift. Compare the energy
  // and direction reaching a listener through the moving leaves, the
  // return wall and two different parts of the shopfront glazing.
  const points=[
    ['shut',0,-1.2,0],['crack',0,-1.2,.12],['open',0,-1.2,1],
    ['left',-.54,-.93,1],['right',.53,-.93,1],['floor',NIGHT.entry,2,1],
    ['windowL',-3.81,NIGHT.glass-.32,1],['entrance',NIGHT.entry,NIGHT.glass-.32,1],
    ['windowR',2.65,NIGHT.glass-.32,1],['arcade',NIGHT.entry,NIGHT.glass+1.6,1]
  ];
  const portals=await render('apertures',points.length*2,(c,s)=>{
    const [,x,z,door]=points[Math.floor(c/2)];
    s.update({...streetFrame(pass),x,z,lift:{...streetLift,door}},c);
  },s=>{
    const layer=s._layer.bind(s);
    s._layer=(v,...args)=>{if(v===s.motors[index])layer(v,...args)};
    s._play=()=>{};
  },24000,30);
  const openings={};
  for(let i=0;i<points.length;i++) {
    const a=2*i+.52,b=2*i+1.96;
    const {rms,balance}=portals.measure(a,b);
    const {high}=portals.spectrum(a,b);
    openings[points[i][0]]={rms,balance,high};
  }
  const {shut,crack,open,left,right,windowL,windowR,entrance,arcade}=openings;
  check(crack.rms>shut.rms+7&&open.rms>crack.rms+5,'power builds through opening leaves');
  check(open.high>shut.high+11&&crack.high<open.high-4,'door seal muffles high frequencies');
  check(left.balance<-3&&right.balance>3,'traffic directed through centre of car door');
  for(const side of [windowL,windowR]) {
    check(side.rms<entrance.rms-6&&side.high<entrance.high-6,'glazing quieter and duller than open entrance');
  }
  check(windowL.balance<-5&&windowR.balance>5,'street directed through aperture in glazing');
  check(arcade.rms>entrance.rms+1,'street gain continues into arcade');

  const wash=await render('distant vehicles',8,(c,s)=>{
    const outside=c>=4;
    s.update({...streetFrame(46+c),x:outside?NIGHT.entry:0,z:outside?NIGHT.walkEnd-.2:-1.18,
      lift:{...streetLift,door:1}},c);
  },s=>{
    const layer=s._layer.bind(s);
    s._layer=(v,...args)=>{if(v===s.layers.road||v===s.layers.wash)layer(v,...args)};
    s._play=()=>{};
  },24000,30);
  const diffuse={inside:wash.spectrum(.7,3.8).width,arcade:wash.spectrum(4.7,7.8).width,
    balance:wash.measure(4.7,7.8).balance};
  check(diffuse.arcade>diffuse.inside+6&&diffuse.arcade>-10,'diffuse road stereo widens outdoors');
  check(Math.abs(diffuse.balance)<2,'balanced distant traffic');

  // One identical switch contact heard at different points along the
  // route. Direct sound remains constant. Only the wall returns change.
  const spaces=[
    ['closed',0,-1.24,0],['open',0,-1.24,1],['lobby',0,.5,1],
    ['entry',NIGHT.entry,NIGHT.glass-.36,1],['street',NIGHT.entry,NIGHT.walkEnd-.2,1]
  ];
  const contrasts=await render('acoustic transitions',spaces.length*2,(c,s,i)=>{
    const [,x,z,door]=spaces[Math.floor(c/2)];
    s.update({...streetFrame(pass),x,z,lift:{...streetLift,door}},c);
    if(i%120===39)s._play(s.bank.key,.194);
  },s=>{s._layer=()=>{}});
  const reflections={};
  for(let i=0;i<spaces.length;i++) {
    const t=i*2+.65;
    reflections[spaces[i][0]]={direct:contrasts.measure(t,t+.04).peak,late:contrasts.measure(t+.25,t+.45).rms};
  }
  check(Object.values(reflections).every(v=>Math.abs(v.direct-reflections.closed.direct)<.3),
    'direct impulse unchanged by room');
  check(reflections.closed.late<reflections.open.late-16&&reflections.lobby.late>reflections.street.late+10,
    'short car and outdoor returns, longer polished lobby');

  // Compare the crossing signal with the same 1.4 kHz band in the full
  // recording. In the closed-in approach it should sit under the rollers.
  const cues=await render('crossing',6.5,(c,s)=>s.update(frame(43.5+c),c),s=>{
    const play=s._play.bind(s);
    s._play=(b,...args)=>{if(b===s.bank.signal)play(b,...args)};
    s._layer=()=>{};
  });
  const crossingTone=events.signal.map(t=>{
    const c=t-43.5;
    const cue=cues.band(c,c+.1,1420,265),mix=replay.band(t,t+.1,1420,265);
    return {t,cue,mix,relative:round(cue-mix),balance:cues.measure(c,c+.1).balance};
  });
  check(crossingTone[0].relative<-8&&crossingTone.at(-1).relative>-7,
    'crossing emerges from beneath rollers and traffic');
  check(crossingTone.at(-1).balance>3&&crossingTone.at(-1).balance<12,
    'distant crossing direction with reflected spread');
  const walkBy=await render('approaching crossing',4.5,(c,s)=>{
    const x=[-13,NIGHT.entry,12][Math.floor(c/1.5)];
    s.update({...streetFrame(47.86+c%1.5),x},c);
  },s=>{
    const play=s._play.bind(s);
    s._play=(b,...args)=>{if(b===s.bank.signal)play(b,...args)};
    s._layer=()=>{};
  });
  const crossingLevels=[0,1.5,3].map(t=>walkBy.measure(t+.58,t+.98).rms);
  check(crossingLevels[0]>crossingLevels[1]+4&&crossingLevels[1]>crossingLevels[2]+2,
    'signal strongest at the end of the block near the crossing');

  let spread=0,wraps=0,leak=0,previous;
  const street=await render('street',26,(c,s)=>{
    const t=46+c;
    s.update(streetFrame(t),c);
    const now=traffic(t),pitch=[];
    for(let i=0;i<now.length;i++){
      const v=now[i],m=s.motors[i],gain=s.targets.get(m.level)??0;
      if(previous&&Math.abs(v.x-previous[i].x)>80){
        wraps++;
        leak=Math.max(leak,gain);
      }
      if(v.velocity===scooter.velocity&&gain>.025){
        const range=Math.hypot(v.x,v.z-(NIGHT.walkEnd-.2),1);
        pitch.push(s.targets.get(m.rate)*(343+v.velocity*v.x/range)/343);
      }
    }
    if(pitch.length>1)spread=Math.max(spread,Math.max(...pitch)-Math.min(...pitch));
    previous=now;
  });
  check(wraps>0&&leak<.0002,'traffic wraps out of earshot');
  check(spread>.03,'same-speed scooters have individual pitches');
  const repeats={cruise:replay.match(35.85,40),traffic:street.match(0,26)};
  check(repeats.cruise.score<.85&&repeats.traffic.score<.85,'no obvious engine loop');

  // Slow devices should still hear a single chime and distinct key
  // contacts, with the same room transitions and similar overall level.
  const slow=await render('20 Hz replay',50,(t,s)=>s.update(frame(t),t),undefined,24000,20);
  for(const k of ['key','ding','knock','brake',...surfaces]){
    const times=slow.times(k);
    check(times.length===events[k].length&&events[k].every((t,i)=>Math.abs(t-times[i])<=.051),
      k+' consistent at 20 fps');
  }
  check(Math.abs(slow.data.rms-replay.data.rms)<1.5,'consistent level at 20 fps');
  const measurements={
    time:'seconds',position:'metres',levels:'dBFS, with silence floored at -120',
    balance:'right minus left in dB',delta:'largest change between adjacent samples in dBFS',
    spectrum:'dB relative to the mono sum below 38 Hz, above 1.8 kHz, or in the stereo difference',
    dc:'mean divided by RMS',seams:'loop boundary step divided by RMS sample change',
    ratio:'approaching divided by departing playback rate',repeat:'peak normalized correlation at lag in seconds'
  };
  return {checks:checks.length,failed,units:measurements,replay:replay.data,slow:slow.data,parts,events,seams,sources,openings,
    startup,tailsAfterSeek,staticWait,sill,lanes,diffuse,fleet,reflections,crossingTone,crossingLevels,headTurn,
    explore:explore.data,held:beam,gate,clickPan,keyPan,rapid:panel.data,flyby,rates,
    street:street.data,pitchSpread:round(spread),wraps,repeats,
    landings:{rms:units,activity,tails,garageWalk:steps.data,sealLeak:leakLevel,throughDoor}};
}

async function live() {
  const d=window.game.debug;
  d.play();
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  const started=d.audio();
  d.pause();
  const paused=d.audio();
  d.seek(28.3);
  const seek=d.audio();
  d.play();
  d.mute(true);
  const muted=d.audio();
  d.mute(false);
  d.explore({inside:true,floor:10});
  const intercom=d.press('phone');
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  const explore=d.audio();
  d.title();
  return {started,paused,seek,muted,explore,intercom,title:d.audio()};
}

const log=await host({
  url:'/index.html?replay=1&freeze=1&hud=0&mute=0&warm=0&q=0',size:[216,384],
  steps:[{waitFor:'window.game?.ready'},'('+inspect.toString()+')()','('+live.toString()+')()']
});
const report=log.steps[1].result;
const state=report.live=log.steps[2].result;
console.log('Times in seconds. Peak, RMS and largest sample change in dBFS. Balance is right minus left in dB.');
console.table(report.parts);
console.log('Overall',report.replay,'Highest engine correlations',report.repeats);
if(process.argv.includes('--verbose'))console.log(report);
assert.deepEqual(report.failed,[]);
assert.ok(!log.console?.some(line=>line.startsWith('[error]')),'live page console error');
assert.ok(state.started.state==='running'&&!state.started.paused&&!state.started.muted);
assert.ok(state.paused.paused&&state.seek.paused&&state.muted.muted);
assert.ok(state.intercom&&state.explore.state==='running'&&!state.explore.muted&&!state.explore.paused);
assert.ok(state.title.paused);
console.log(report.checks+' offline checks and live transport smoke test passed.');
if(process.argv.includes('--write')){
  fs.mkdirSync('out',{recursive:true});
  fs.writeFileSync('out/audio.json',JSON.stringify(report,null,2)+'\n');
}
