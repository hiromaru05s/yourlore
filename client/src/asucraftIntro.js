// Inlined into the game document by Vite. No animation download on the first paint.
// ASUCRAFT 05 → 05A → 05. Preserve the approved drawing through 2.47s.
(() => {
  const root=document.getElementById('startup');
  if(!root || location.hostname.startsWith('admin.') || location.pathname==='/admin')return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  if(reduced.matches || !window.Path2D || !window.CanvasRenderingContext2D?.prototype.roundRect)return;
  const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d');
  if(!ctx)return;
  const dark=false;
  const pi = Math.PI;
  const clamp = x => Math.min(1, Math.max(0,x));
  const phase = (t,a,b) => clamp((t-a)/(b-a));
  const smooth = v => v*v*(3-2*v);
  const ease = (t,a,b) => smooth(phase(t,a,b));
  const arc = u => 4*u*(1-u);
  const pop = v => 1+(v-1)**2*(2.5*v-1);
  const blue='#17b8fc', deep='#073bef', visor='#050a13';
  const A='M218 776L262 691C277 662 316 662 332 691L374 776Q384 806 354 807H343Q331 807 325 795L322 789Q320 785 316 785H278Q273 785 271 790L268 797Q263 807 249 807H239Q211 807 218 776Z M280 744Q277 754 287 754H308Q318 754 314 744L303 723Q297 714 291 723Z';
  const letters=[
    [296,A],
    [445,'M489 678C510 691 494 720 470 712C455 706 435 702 433 711C431 725 504 711 504 764C504 815 422 815 394 797C374 781 394 752 418 764C436 772 456 773 458 765C463 750 386 764 388 712C389 666 452 659 489 678Z'],
    [582,'M515 692C515 662 560 662 560 692V745C560 774 603 774 603 745V692C603 662 648 662 648 692V748C648 828 515 828 515 748Z'],
    [723,'M774 678C795 690 782 724 754 712C687 685 687 792 754 764C782 752 796 786 774 798C725 824 659 796 659 738C659 680 725 652 774 678Z'],
    [860,'M798 785V692Q798 670 822 670H872C933 670 943 741 898 758L911 773C929 798 894 821 875 797L847 765Q843 761 843 766V785C843 814 798 814 798 785Z M843 707V731H866C885 731 885 707 866 707Z'],
    [1008,A,711],
    [1140,'M1094 785V692Q1094 670 1117 670H1174C1200 670 1200 709 1174 709H1138V723H1170C1195 723 1195 759 1170 759H1138V785C1138 814 1094 814 1094 785Z'],
    [1258,'M1236 785V709H1219C1193 709 1193 670 1219 670H1299C1325 670 1325 709 1299 709H1281V785C1281 814 1236 814 1236 785Z']
  ].map(([x,d,shift=0])=>[x,new Path2D(d),shift]);
  const studio=new Path2D('M524 848C506 837 492 857 514 863C536 868 524 890 501 879 M600 846H627M614 846V882 M701 846V867C701 888 730 888 730 867V846 M810 846V882H823C847 882 847 846 823 846Z M920 846V882 M1035 864A18.5 18.5 0 1 1 998 864A18.5 18.5 0 1 1 1035 864Z');
  const star=new Path2D('M-9 -45H9V-23H22V-10H44V10H22V23H9V45H-9V23H-22V10H-44V-10H-22V-23H-9Z');
  function draw(c,t,dark) {
    const w=c.canvas.width,h=c.canvas.height;
    const bg=dark?'#060910':'#fff',ink=dark?'#fff':'#000',accent=dark?'#fff':'#103bfc';
    const scale=Math.min(w/1380,h/1450);
    const fill=(p,color)=>{c.fillStyle=color;c.fill(typeof p==='string'?new Path2D(p):p,'evenodd')};
    function ellipse(x,y,rx,ry,color){c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*pi);c.fillStyle=color;c.fill()}
    function box(x,y,a,b,r,color){c.beginPath();c.roundRect(x,y,a,b,r);c.fillStyle=color;c.fill()}
    function glint(x,y,s,a,color){
      if(s<.001)return;
      c.save();c.translate(x,y);c.rotate(a);c.scale(s,s);fill(star,color);c.restore();
    }
    c.save();c.fillStyle=bg;c.fillRect(0,0,w,h);
    c.translate(w/2,h/2);c.scale(scale,scale);c.translate(-768,-512);
    c.lineCap=c.lineJoin='round';
    const u=phase(t,.34,.84),jump=phase(t,1.29,1.95);
    const kick=ease(t,1.31,1.52)-ease(t,1.73,1.92);
    const wink=ease(t,1.41,1.49)-ease(t,1.78,1.88);
    const press=(a,b,d)=>ease(t,a,b)-ease(t,b,d);
    const squat=.205*press(.84,.911,1.016)-.05*press(.93,1.02,1.12)
      +.125*press(1.13,1.245,1.31)+.15*press(1.95,2.013,2.11)-.034*press(2.03,2.115,2.23);
    const lift=arc(u)*277+arc(jump)*153;
    const growth=1-(1-phase(t,.34,.72))**2;
    const stretch=1-squat+.13*press(.34,.47,.59)+.07*press(1.25,1.33,1.46);
    const shadow=(ease(t,.14,.34)*.21+growth*.13)*(1-lift/360)*(1-ease(t,1.97,2.27));
    if(shadow>0){
      c.save();c.globalAlpha=shadow;ellipse(768,628,45+growth*(195+140*squat)-lift*.21,9+growth*6,dark?'#428aff':'#7eb6ed');c.restore();
    }
    // The first impact splits the trailing streak. The returning feet stamp the wordmark.
    for(const [start,size] of [[.34,.5],[.84,1],[1.95,.7]]){
      const v=phase(t,start,start+.24);
      if(v<=0||v>=1) continue;
      for(const side of [-1,1]){
        c.save();c.translate(768+side*(start<.5?32:211),622);c.scale(side*size,size);
        const lead=253*(1-(1-v)**3), tail=253*v*v;
        fill('M'+tail+' 0 Q'+(tail+48)+' '+(-55*arc(v))+' '+lead+' -5 Q'+(tail+44)+' 8 '+tail+' 0',blue);
        c.translate(lead,-17-43*v);c.rotate(-.42);c.scale(arc(v),arc(v));box(-24,-8,48,16,8,accent);c.restore();
      }
    }
    for(const [x,path,dx] of letters) {
      const delay=Math.abs(x-768)*.00032;
      const v=phase(t,.84+delay,1.085+delay);
      if(!v)continue;
      const bounce=press(1.95+delay,2.013+delay,2.155+delay);
      c.save();c.translate(x,807+14*bounce);c.scale(.79+.21*pop(v),pop(v)*(1-.07*bounce));
      c.translate(dx-x,-807);c.globalAlpha=clamp(v*5);fill(path,ink);c.restore();
    }
    const line=ease(t,1.065,1.33);
    if(line){c.save();c.translate(768,864+24*(1-line));c.scale(.79+.21*line,1);c.translate(-768,-864);c.strokeStyle=ink;c.lineWidth=10.8;c.globalAlpha=line;c.stroke(studio);c.restore()}
    // Draw a jointed mascot. The near foot swings out from behind the leg at the apex.
    if(growth>0){
      c.save();c.translate(768,627-lift);c.scale(growth*(1-.66*(stretch-1)),growth*stretch);
      c.translate(0,-245);c.rotate(.216*kick-.087*arc(u)-.05*press(1.1,1.22,1.38));c.translate(-768,-382);
      if(kick>0){
        c.save();c.translate(588-21*kick,565+85*kick);c.rotate(.57*kick);
        ellipse(0,0,51,76,blue);c.clip();ellipse(0,-80,85,64,deep);c.restore();
      }
      const top=137;
      const left=627-15*kick,right=627-40*kick;
      fill('M768 137Q858 137 898 225L1037 '+(524-40*kick)+' C1061 '+(579-55*kick)+' 1021 '+right+' 979 '+right+'H910L795 325Z',deep);
      c.beginPath();c.moveTo(768,top);c.bezierCurveTo(711,top,665,161,635,225);
      c.lineTo(498,left-99);c.bezierCurveTo(478,left-47,506,left,557,left);c.lineTo(622,left);
      c.quadraticCurveTo(664,left,680,left-40);c.lineTo(695,542-9*kick);
      c.quadraticCurveTo(698,533-9*kick,709,533-9*kick);c.lineTo(815,533-9*kick);
      c.quadraticCurveTo(827,533-9*kick,830,543-9*kick);c.lineTo(845,right-40);
      c.quadraticCurveTo(859,right,902,right);c.lineTo(942,right);c.bezierCurveTo(986,right,1011,right-50,990,right-100);
      c.lineTo(853,195);c.quadraticCurveTo(827,137,768,top);c.closePath();c.fillStyle=blue;c.fill();
      // A narrow travelling reflection stays clipped to the curved front surface.
      const light=phase(t,.37,.83);
      if(light<1){c.save();c.clip();c.translate(212+1010*light,0);c.transform(1,0,-.32,1,0,0);c.globalAlpha=.25*arc(light);c.fillStyle='#c5ffff';c.fillRect(0,0,105,700);c.fillRect(129,0,16,700);c.restore()}
      if(kick>0){
        c.save();c.translate(918+15*kick,551-32*kick);c.rotate(-.8*kick);c.scale(kick,kick);
        ellipse(17,-10,105,67,deep);ellipse(7,3,110,69,blue);c.restore();
      }
      const look=press(.87,1.1,1.34);
      c.translate(765+11*look+8*kick,375-14*look-10*kick+22*squat);
      c.scale(1-.056*kick,.06+.94*ease(t,.397,.53));box(-136,-62.5,272,125,63,visor);
      c.save();c.clip();c.translate(16*look+4*kick,-7*look);
      const open=1-.91*(press(.8,.89,.98)+press(1.927,1.99,2.084));
      box(-66,-36.5*open,34,73*open,17,'white');
      c.lineWidth=(34-16*wink)*Math.sqrt(open);c.strokeStyle='#fff';c.beginPath();
      c.moveTo(54+24*wink,-19.5*open-5*wink);c.lineTo(54-24*wink,0);c.lineTo(54+24*wink,19.5*open+5*wink);c.stroke();
      c.restore();c.restore();
      if(kick){
        c.save();c.translate(1020,530-lift);c.scale(kick,kick);
        fill('M14 11L43 -32Q49 -40 56 -32L67 -15Q71 -8 62 -4L21 17Q10 21 14 11 M19 30L57 25Q69 23 66 36L63 50Q62 59 52 55L17 42Q9 35 19 30',accent);c.restore();
      }
    }
    // Follow the same pixel from the approach to the sparkle beside the visor.
    const enter=phase(t,.01,.34), drift=phase(t,.34,.91);
    if(t>.01&&t<.34){
      const px=370+398*enter,py=41+542*enter*enter;
      c.save();c.translate(px,py);c.rotate(Math.atan2(1084*enter,398));
      const len=225*arc(enter);c.globalAlpha=arc(enter);
      fill('M0 -17Q-82 -13 '+(-len)+' 44 Q-63 -4 0 19Z',blue);c.restore();
      glint(px,py,1.08*ease(t,.01,.128),pi*(enter-1),accent);
    }else if(t>=.34){
      const dx=768+208*(1-(1-drift)**3)+31*kick+182*arc(drift);
      const dy=583-401*drift-318*arc(drift)+84*kick;
      const s=1-.19*kick+.35*press(.88,.95,1.06)+.52*press(1.42,1.53,1.71)+.2*press(1.95,2.02,2.13);
      glint(dx+13*wink,dy-138*arc(jump),s,pi*(drift-1)-pi*.5*ease(t,1.32,1.56),accent);
    }
    c.restore();
  }

  // C: morning light. Reveal the actual loading screen under the canvas.
  const dial=root.querySelector('.loading-dial'), info=root.querySelector('.loading-info');
  const lines=root.querySelector('.loading-lines'), reload=root.querySelector('#startup-reload');
  const ring=dial?.querySelector('svg'), art=dial?.querySelector('img');
  if(!art || !ring || !lines || !info || !reload)return;
  const mix=(a,b,v)=>a+(b-a)*v;
  function chart(elapsed,v,a,rotation,scale,progress){
    lines.style.opacity=String(ease(elapsed,.025,.68));
    ring.style.opacity=v;
    ring.style.transform='rotate('+((1-v)*rotation)+'deg) scale('+mix(scale,1,v)+')';
    art.style.opacity=a;art.style.transform='scale('+mix(.83,1,a)+')';
    info.style.opacity=progress;info.style.transform='translate(-50%,-50%) translateY('+((1-progress)*10)+'px)';
    reload.style.opacity=progress;
  }
  function morning(c,t,w,h) {
    const unit=Math.min(w/1380,h/1450), x=w/2,y=h*.43;
    function wash(alpha,style,op){
      c.save();c.globalAlpha=clamp(alpha);c.fillStyle=style;c.globalCompositeOperation=op;c.fillRect(0,0,w,h);c.restore();
    }
    c.save();
    // Bring in the outer star map first. A broad band of light lifts the ink.
    chart(t,ease(t,.29,.917),ease(t,.42,.78),-6,.933,ease(t,.53,.90));
    const r=Math.hypot(w,h)*.6;
    const outer=c.createRadialGradient(x,y,unit*360,x,y,Math.max(unit*365,r));
    outer.addColorStop(0,'#0000');outer.addColorStop(.44,'#000b');outer.addColorStop(1,'#000');
    wash(ease(t,0,.45),outer,'destination-out');
    const k=ease(t,.02,.655);
    const top=h*.5+unit*(815-1680*k);
    const veil=c.createLinearGradient(x,top,x-157*unit,top+488*unit);
    veil.addColorStop(0,'#ffffff00');veil.addColorStop(.5,'#ffffff93');veil.addColorStop(1,'#fff');
    c.save();c.globalCompositeOperation='source-atop';c.fillStyle=veil;c.fillRect(0,0,w,h);c.restore();
    const p=ease(t,.18,.82);
    const center=c.createRadialGradient(x,y,0,x,y,Math.hypot(w,h)*.64);
    center.addColorStop(0,'rgba(0,0,0,'+ease(t,.375,.76)+')');
    center.addColorStop(.54,'rgba(0,0,0,'+ease(t,.20,.71)+')');
    center.addColorStop(1,'rgba(0,0,0,'+p+')');
    wash(1,center,'destination-out');
    c.restore();
  }

  // Audio is optional. Never wait for autoplay or replay a blocked cue after a tap.
  function chime(){
    let volume=.7;
    try {
      const saved=parseFloat(localStorage.getItem('lore_sfx'));
      if(Number.isFinite(saved))volume=clamp(saved);
    }catch{}
    if(!volume || document.hidden)return;
    const controller=new AbortController();
    const context=new AudioContext({latencyHint:'interactive'});
    // The first audio callback can precede device startup. Wait for the
    // render clock to advance before reading the device's output latency.
    const warming=()=>context.state==='running'&&context.currentTime<.012;
    function stop(){
      if(controller.signal.aborted)return;
      controller.abort();
      void context.close().catch(()=>{});
    }
    let buffer;
    async function load(){
      const response=await fetch('/sfx/asucraft-sunny-step.mp3',{signal:controller.signal});
      if(!response.ok)return stop();
      buffer=await context.decodeAudioData(await response.arrayBuffer());
    }
    void load().catch(stop);
    return {
      stop,
      warming,
      play(elapsed){
        if(!buffer||controller.signal.aborted)return;
        if(document.hidden||context.state!=='running')return stop();
        if(warming())return;
        // Sunny Step includes its own lead-in. Seek only by the elapsed
        // visual time and the remaining delay to the output device.
        const offset=elapsed+(context.outputLatency||0)+(context.baseLatency||0);
        if(offset>=buffer.duration)return stop();
        const source=context.createBufferSource(),gain=context.createGain();
        source.buffer=buffer;
        buffer=null;
        gain.gain.value=volume*volume;
        source.connect(gain).connect(context.destination);
        source.start(0,offset);
      }
    };
  }

  const mounted=performance.now();
  canvas.dataset.asucraft='morning';
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label','ASUCRAFT STUDIO');
  canvas.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:2147483647;touch-action:manipulation';
  window.asucraftIntro=new Promise(resolve=>{
    let next,audio,start;
    const timeout=setTimeout(finish,4000);
    function finish(){
      clearTimeout(timeout);cancelAnimationFrame(next);
      canvas.remove();audio?.stop();
      for(const node of [lines,ring,art,info,reload])node.style.removeProperty('opacity');
      for(const node of [ring,art,info])node.style.removeProperty('transform');
      removeEventListener('keydown',key);
      removeEventListener('pagehide',finish);
      reduced.removeEventListener('change',finish);
      resolve();
    }
    function key(e){if(['Escape',' ','Enter','Tab'].includes(e.key))finish()}
    function tick(now){
      try {
        // Bound hardware warmup to the quiet opening. Never wait for a
        // download, a user gesture or the end of the recording.
        if(start===undefined&&(!audio?.warming()||now-mounted>=380))start=now;
        const t=start===undefined?0:Math.max(0,(now-start)/1000);
        if(t>=3.42||!root.isConnected||root.hasAttribute('data-startup-error'))return finish();
        if(start!==undefined){
          try{audio?.play(t)}catch{audio?.stop();audio=undefined}
        }
        const d=Math.min(2,devicePixelRatio,2400/Math.max(1,innerWidth,innerHeight));
        const w=Math.round(innerWidth*d),h=Math.round(innerHeight*d);
        if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
        draw(ctx,Math.min(t,2.47),dark);
        if(t>2.47)morning(ctx,t-2.47,w,h);
        next=requestAnimationFrame(tick);
      }catch{finish()}
    }
    canvas.addEventListener('click',finish);
    addEventListener('keydown',key);addEventListener('pagehide',finish);
    reduced.addEventListener('change',finish);
    document.body.append(canvas);
    try{audio=chime()}catch{}
    tick(mounted);
  });
})();
