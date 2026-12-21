// Stay Late: the same building, walked through after everyone has left.
// The goal is to go home, but the lift keeps bringing you back to ten.
//
// This file is the script only. It steers the ordinary lift and says what the
// room should look and sound like. It touches no mesh and no browser API, so a
// whole night can be played through in a test. Nothing here jumps out, and no
// light changes faster than three times a second.
import { D, floorY } from './dimensions.js';
import { NIGHT } from './night/plan.js';
import { timing } from './lift.js';
import { Explorer } from './walk.js';

const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const fade=(a,b,v)=>{const u=clamp((v-a)/(b-a));return u*u*(3-2*u)};
const wrap=a=>a-360*Math.round(a/360);
export const nights=3;
const LAG=6;

// Dips in the power, soft on both sides. Anything that appears, moves or
// leaves while you are in the car does so at the bottom of one of these.
const DIP=.18;
function dips(t,list) {
  let light=1;
  for(const {at,length,depth} of list)
    light*=1-depth*fade(at,at+DIP,t)*fade(at+length+.3,at+length,t);
  return light;
}
// Seconds into the run, length and depth for each trip down.
const faults=[
  [[2.1,.12,.4]],
  [[2.3,.16,.65],[3.4,.1,.35],[7.2,.2,.55]],
  [[2,.8,.97],[5.9,.1,.5]],
  [[1.3,.2,.6],[2.5,1.5,.98]]
];

export class Haunting extends Explorer {
  constructor(options={}) {
    super({floor:10,...options});
    this.loop=0;            // times the lift has brought you back
    this.riding1=null;      // a run down to 1 with someone aboard
    this.due4=false;
    this.stop4=null;
    this.message=null;
    this.messageAt=0;
    this.cues=[];
    this.trail=[];
    this.replaced=false;    // the reflection is no longer yours
    this.dips=[];
    this.plans=[];
    this.stranger=null;
    this.gone=new Set();
    this.dark=.16;
    this.power=1;
    this.dread=.12;
    this.shown=null;
    this.ended=null;
    this.arrivedAt=-9;
    this.lastPhase=this.lift.phase;
    this.say('start');
  }

  say(key){this.message=key;this.messageAt=this.time}
  // Dim the car, and do something at the darkest point.
  blink(at,length,depth,act) {
    this.dips.push({at,length,depth});
    if(act)this.plans.push({at:at+DIP+length*.5,act});
  }
  cue(name,level=1,side=0){this.cues.push({name,level,side})}
  takeCues(){return this.cues.splice(0)}

  step(dt,input={}) {
    if(!(dt>=0&&Number.isFinite(dt)))throw new RangeError('Invalid walking time');
    const n=Math.max(1,Math.ceil(dt*30));
    for(let i=0;i<n;i++) {
      super.step(dt/n,this.ended===null?input:{});
      this.direct(dt/n);
    }
  }

  direct(dt) {
    const {lift,time,loop}=this, phase=lift.phase, was=this.lastPhase, run=this.riding1;

    if(phase==='moving'&&was!=='moving'&&this.riding&&lift.lit.has(1)&&lift.floor>1&&!run)this.depart();
    if(this.riding1)this.ride(this.riding1);
    for(const plan of this.plans.filter(v=>v.at<=time)) {
      this.plans.splice(this.plans.indexOf(plan),1);
      plan.act();
    }
    this.dips=this.dips.filter(v=>v.at+v.length+1>time);
    if(phase==='leveling'&&was==='moving')this.arrive();
    if(phase==='closing'&&was!=='closing')this.doorsClosing();
    this.lastPhase=lift.phase;

    if(this.saying&&time>this.saying.at){this.say(this.saying.key);this.saying=null}
    // Out on the landing, somebody else's two steps, and never a third.
    if(!this.riding&&this.floor===10&&loop>0&&time-(this.heard??this.arrivedAt)>12.5) {
      this.heard=time;
      const side=Math.sin(time*7.3)>0?.7:-.7;
      this.cue('step',.6,side);
      this.plans.push({at:time+.68,act:()=>this.cue('step',.45,side*.8)});
    }
    const watcher=this.stranger;
    if(watcher?.follow) {
      const want=watcher.self?this.yaw:this.facing(watcher.x,watcher.z);
      watcher.yaw+=wrap(want-watcher.yaw)*(1-Math.exp(-dt*watcher.follow));
    }
    this.haunt4();
    this.landing();
    this.street();
    this.remember();
    this.mood(dt);
  }

  // --- a run down, with somebody in the car ------------------------------
  depart() {
    const {lift,loop}=this;
    this.riding1={from:lift.floor,start:this.time,rung:false,left:false,moves:0};
    this.stranger=null;
    const acts=[null,null,()=>this.join(),()=>this.replace()];
    const main=[0,0,0,1][loop];
    faults[Math.min(nights,loop)].forEach(([at,length,depth],i)=>
      this.blink(this.time+at,length,depth,i===main?acts[loop]:null));
    // Four lights up by itself. Nobody in this country presses four.
    if(loop===0&&lift.floor>5&&!this.due4&&!this.stop4) {
      this.due4=true;
      lift.lit.add(4);
      lift._request(4);
      this.cue('relay',.5);
      this.say('four');
    }
  }

  ride(run) {
    const {lift,loop}=this;
    if(lift.phase!=='moving')return;
    const y=lift.y;
    if(loop===1&&!run.rung&&y<floorY(8)) {
      run.rung=true;
      this.cue('phone',.8,.4);
      this.say('phone');
    }
    const s=this.stranger;
    // Turn round to look, and the light blinks, and it is behind you again.
    if(loop===2&&s?.mirror&&!run.left&&y>floorY(4)&&run.moves<3&&this.time-s.since>1.3&&this.ahead(s)>.35) {
      run.moves++;
      s.since=this.time;
      this.blink(this.time,.14,.96,()=>this.join());
    }
    if(this.replaced&&!run.told&&this.time-s.since>1.4) {
      if(this.faces)  {run.told=true;this.say('mirror')}
      else if(!run.hinted) {run.hinted=true;this.say('glass')}
    }
    if(loop===2&&!run.left&&s?.mirror&&y<floorY(3)) {
      run.left=true;
      this.blink(this.time,.3,.96,()=>{this.stranger=null});
    }
  }

  // Whether the visitor is looking at glass rather than at the doors, and how
  // squarely a spot in the car lies in front of them.
  get faces(){return Math.cos(this.yaw*Math.PI/180)>-.15}
  ahead({x,z}) {
    const a=this.yaw*Math.PI/180, dx=x-this.x,dz=z-this.z;
    return -(dx*Math.sin(a)+dz*Math.cos(a))/Math.max(.01,Math.hypot(dx,dz));
  }

  // Someone is standing behind you, but only in the glass.
  join() {
    if(!this.riding||this.lift.phase!=='moving')return;
    let best=null;
    for(const x of [-.44,.44])for(const z of [-1.5,-.74]) {
      if(Math.hypot(x-this.x,z-this.z)<.42)continue;
      // Behind the shoulders, as seen from where you are looking now.
      const score=-this.ahead({x,z});
      if(!best||score>best.score)best={x,z,score};
    }
    const {x,z}=best;
    this.stranger={x,z,yaw:this.facing(x,z),pitch:-2,mirror:true,car:true,since:this.time,gloom:.5,follow:.9};
    if(!this.riding1.moves) {
      this.cue('step',.6,Math.sign(x)*.4);
      this.saying={key:'behind',at:this.time+1.1};
    }
  }

  // The light comes back and the glass has someone else's idea of you: no
  // phone, arms down, looking straight out. It turns to you a little late.
  replace() {
    if(!this.riding||this.lift.phase!=='moving')return;
    this.replaced=true;
    this.stranger={x:this.x,z:this.z,yaw:this.yaw,pitch:3,mirror:true,car:true,self:true,since:this.time,gloom:.12,follow:.55};
  }

  arrive() {
    const {lift,loop}=this;
    if(!this.riding||!this.riding1||lift.floor!==1)return;
    this.riding1=null;
    this.arrivedAt=this.time;
    this.replaced=false;
    this.plans.length=0;
    if(loop>=nights) {
      this.stranger=null;
      this.say('home');
      return;
    }
    // The display counted all the way down. The doors open on ten, and
    // every trip after that is a little slower than the last.
    this.loop++;
    lift.drive={...timing,maxSpeed:[4,3.3,2.3,2.1][this.loop]};
    this.stranger=null;
    lift.floor=10;
    lift.calls=lift.calls.filter(c=>c.floor!==10);
    lift.lit.delete(1);
    this.floor=10;
    this.trail.length=0;
    this.shown=1;
    this.saying={key:'ten'+this.loop,at:this.time+3.1};
    if(this.loop===2) {
      // Back turned, at the far glass, as if waiting to be let in.
      this.stranger={x:.02,z:2.02,yaw:180,pitch:-4,floor:10,since:this.time,shy:true,gloom:.9};
    }
  }

  // The first stop nobody asked for: a dark floor, and steps that come up
  // to the door and do not come in.
  haunt4() {
    const {lift,time}=this;
    if(this.due4&&lift.floor===4&&['opening','open'].includes(lift.phase)) {
      this.due4=false;
      this.stop4={at:time,steps:0};
      this.say(null);
    }
    const s=this.stop4;
    if(!s||s.steps<0)return;
    const u=time-s.at;
    if(s.steps<8&&u>1.9+s.steps*.62&&lift.floor===4) {
      this.cue('step',.12+.11*s.steps,-.55+.07*s.steps);
      s.steps++;
    }
    if(lift.floor!==4||(lift.phase==='idle'&&u>9))s.steps=-1;
  }

  doorsClosing() {
    // On the third return ten looks empty until the doors start to close.
    if(this.loop===3&&this.lift.floor===10&&this.riding&&!this.gone.has('gap')) {
      this.gone.add('gap');
      this.stranger={x:.03,z:1.5,yaw:0,pitch:3,floor:10,since:this.time,gloom:-.35};
    }
  }

  // The figure on the landing never lets you reach it.
  landing() {
    const s=this.stranger, {lift,time}=this;
    if(!s||s.mirror||s.car)return;
    if(lift.phase==='moving'||(lift.floor!==s.floor&&this.riding)){this.stranger=null;return}
    const near=this.floor===s.floor&&Math.hypot(this.x-s.x,this.z-s.z)<1.75;
    if(!s.leaving&&(near||(s.shy&&time-s.since>11)||(!this.riding&&!s.shy))) {
      s.leaving=time;
      this.cue('relay',.7);
    }
    // It goes while the light is out, never in view.
    if(s.leaving&&time-s.leaving>.34) {
      this.stranger=null;
      this.leftAt=time;
    }
  }

  street() {
    if(this.loop<nights||this.floor!==1||this.riding)return;
    // Look back, and the lift still has a passenger.
    if(this.z>2.1&&!this.stranger&&!this.gone.has('car')) {
      this.gone.add('car');
      this.lift._open();
      // The intercom behind you, so that you turn round.
      this.plans.push({at:this.time+.7,act:()=>this.cue('phone',1,-.2)});
      this.stranger={x:0,z:-1.08,yaw:180,pitch:1,car:true,since:this.time,gloom:.95};
    }
    if(this.gone.has('car')&&this.ended===null&&this.lift.phase==='open')
      this.lift.wait=Math.max(this.lift.wait,1);
    if(this.z>NIGHT.glass+1.15&&this.ended===null) {
      this.ended=this.time;
      this.say(null);
    }
  }

  facing(x,z){return Math.atan2(-(this.x-x),-(this.z-z))*180/Math.PI}

  // Recent poses, relative to the deck, for the late reflection.
  remember() {
    const deck=this.riding?this.lift.y:floorY(this.floor);
    this.trail.push({t:this.time,x:this.x,z:this.z,yaw:this.yaw,pitch:this.pitch,y:D.eye-.368*this.duck,deck});
    while(this.trail.length>2&&this.trail[1].t<this.time-LAG)this.trail.shift();
  }
  memory(delay) {
    const {trail}=this, t=this.time-delay;
    let i=trail.length-1;
    while(i>0&&trail[i].t>t)i--;
    const a=trail[i], b=trail[Math.min(i+1,trail.length-1)];
    if(!a)return null;
    const u=b.t>a.t?clamp((t-a.t)/(b.t-a.t)):0, mix=k=>a[k]+(b[k]-a[k])*u;
    return {x:mix('x'),z:mix('z'),yaw:mix('yaw'),pitch:mix('pitch'),y:mix('y')};
  }

  // What the mirrors should show in place of the visitor. Null while the
  // reflection still behaves.
  reflection(pose,lift) {
    if(!this.riding||!pose)return null;
    let r=null;
    if(this.loop>0) {
      const delay=this.loop===1?.45:.9;
      const settled=fade(0,2,this.time-this.arrivedAt);
      r=this.memory(delay*settled);
    }
    return r&&{...pose,...r,y:r.y+lift.y,roll:0};
  }

  // Lamps, hall light and dread are each a function of where the story is.
  mood(dt) {
    const {lift,time,loop,riding}=this, moving=lift.phase==='moving';
    const on4=this.floor===4&&!!this.stop4;
    let dark=this.floor===1?.3:[.3,.62,.8,.93][loop];
    if(on4)dark=.97;
    if(this.stranger?.leaving||time-(this.leftAt??-9)<.9)dark=1;
    let dread=[.12,.3,.5,.72][loop]+(on4?.3:0);
    if(this.floor===1&&!riding)dread=.34;
    if(this.ended!==null)dread=0;

    // Set directly: the dips carry their own soft edges.
    let level=[.96,.82,.68,.55][Math.min(nights,loop)];
    if(this.floor===1&&!moving)level=.9;
    const ease=(from,to,rate)=>from+(to-from)*(1-Math.exp(-dt*rate));
    this.dark=ease(this.dark,dark,this.stranger?.leaving?14:3.2);
    this.dread=ease(this.dread,clamp(dread),.9);
    this.level=ease(this.level??level,level,2);
    this.power=this.level*dips(time,this.dips);
    if(this.shown!==null&&lift.door>.62&&time-this.arrivedAt>2.6)this.shown=null;
  }

  // The indicator tells the lie before the doors tell the truth.
  display(real) {
    if(this.shown!==null)return this.shown;
    const run=this.riding1;
    if(run&&this.loop===2&&this.lift.phase==='moving') {
      const beat=(this.time-run.start)%3.4;
      if(beat>2.9)return 4;
    }
    return real;
  }

  // How far the closing titles have come, 0 to 1 for the picture and text.
  get closing() {
    if(this.ended===null)return null;
    const u=this.time-this.ended;
    return {black:fade(.4,3.4,u),first:fade(3.6,4.8,u),second:fade(7,8.4,u),done:u>13};
  }
  get subtitle() {
    const u=this.time-this.messageAt;
    return this.message&&u<6?{key:this.message,alpha:fade(.4,1.2,u)*fade(6,5,u)}:null;
  }
}
