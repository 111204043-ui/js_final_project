(() => {
  const $ = id => document.getElementById(id);
  const people = $('characters'), chair = $('wheelchair'), door = $('door');
  const caption = $('caption'), progress = $('progress'), clock = $('clock');
  chair.appendChild($('shout-bubble'));
  chair.addEventListener('transitionrun',event=>{if(event.propertyName==='left')chair.classList.add('rolling');});
  chair.addEventListener('transitionend',event=>{if(event.propertyName==='left')chair.classList.remove('rolling');});
  const SCENES=[{id:'arrive',at:0},{id:'queue',at:2},{id:'cut-in',at:5},{id:'waiting',at:8},{id:'restroom',at:12},{id:'alarm',at:44.8},{id:'ending',at:46.8}];
  const phases = [
    {t:0, label:'抵達廁所', text:'捷運站裡只有一間無障礙廁所，你急著上廁所，門口卻亮著紅色燈。'},
    {t:2, label:'開始等候', text:'你排在隊伍裡，前後都有人等候。'},
    {t:5, label:'有人插隊', text:'有人插隊了！'},
    {t:8, label:'隊伍變長', text:'又有新的人加入，漸漸忍不住了。'},
    {t:10, label:'等候中', text:'你看了看時間，握緊扶手繼續等。'},
    {t:12, label:'第一位進去', text:'排在最前面的人進去上了廁所。'},
    {t:17, label:'第一位出來', text:'門打開，他慢吞吞的從裡面走出來。'},
    {t:22, label:'第二位進去', text:'第二位也走進廁所，你往前挪了挪。'},
    {t:27, label:'浮誇造型出場', text:'等了半天，他在裡面辦時裝秀？'},
    {t:32, label:'前方暫時空了', text:'你終於能往前一些，結果又有人插隊！'},
    {t:35, label:'路人也進去了', text:'插隊者走進廁所，紅燈再次亮起。'},
    {t:39, label:'毛巾人走出來', text:'頭上包著毛巾，難道是在裡面洗頭了嗎？'},
    {t:44, label:'仍在等待', text:'路人已經離開，但你已經忍到極限了。'}
  ];
  let elapsed=0, lastPhase=-1, ended=false, moved=0, newcomer=null, burden=0, alarmStarted=false, audioContext=null, sirenOsc=null, sirenGain=null, sirenTimer=null;
  const makePerson = (x, extra='') => {
    const p=document.createElement('div'); p.className=`person ${extra}`; p.style.left=x+'%';
    p.innerHTML='<div class="cape"></div><div class="head"><i class="nose"></i><i class="ear"></i></div><div class="hair"></div><div class="sunglasses"></div><div class="torso"></div><div class="arm"></div><div class="legs"></div><div class="shoe"></div><div class="phone"></div><div class="boa"></div>';  
    people.appendChild(p); return p;
  };
  const p1=makePerson(36,'queue-person'); p1.querySelector('.torso').style.setProperty('--shirt','#B7614F'); p1.querySelector('.phone').style.display='block';
  const p2=makePerson(38,'arrival-right'); p2.classList.add('queue-person'); p2.querySelector('.torso').style.setProperty('--shirt','#627a67'); p2.querySelector('.phone').style.display='block';
  const p3=makePerson(30,'arrival-left'); p3.classList.add('queue-person'); p3.querySelector('.torso').style.setProperty('--shirt','#675a88');
  p3.style.display='none';
  const p4=makePerson(15,'queue-person'); p4.querySelector('.torso').style.setProperty('--shirt','#526f91');
  p2.style.opacity='0';p2.style.display='none';chair.style.left='21%';
  
  setToiletState(true);
  function setToiletState(occupied){document.querySelector('.status-lights').classList.toggle('in-use',occupied);}
  function enterAndDisappear(person){
    if(!person)return;setToiletState(true);
    person.style.display='block';person.style.opacity='1';person.classList.remove('exit-right','emerging');
    person.classList.remove('waiting-hidden');person.classList.add('walking','entering');person.style.left='43%';
    setTimeout(()=>{openDoor();person.classList.add('crossing');person.style.left='48%';},1100);
    setTimeout(()=>{closeDoor();person.style.display='none';person.classList.remove('walking','entering','crossing');},2650);
  }
  function emergeAndLeave(person, fancy=false, costume=''){
    if(!person)return;
    setToiletState(false);openDoor();person.style.transition='none';person.style.left='53%';person.style.display='none';
    setTimeout(()=>{if(fancy){person.classList.add('fancy');if(!person.querySelector('.arm.right')){const rightArm=document.createElement('div');rightArm.className='arm right';person.appendChild(rightArm);}}if(costume)person.classList.add(costume);person.classList.add('costume-reveal');person.style.display='block';person.style.opacity='0';person.classList.add('walking','emerging');requestAnimationFrame(()=>{person.style.transition='';person.style.opacity='1';person.style.left='60%';});},650);
    const isTowel=costume==='towel';
    const leaveAfter=fancy?5000:isTowel?2600:2700;
    setTimeout(()=>{person.classList.remove('costume-reveal');closeDoor();person.classList.remove('emerging');person.classList.add('exit-right');person.style.left='112%';},leaveAfter);
    setTimeout(()=>{person.style.display='none';person.classList.remove('walking','exit-right');person.style.transition='';},fancy?6800:isTowel?6500:4300);
  }
  function openDoor(){door.classList.add('open');$('restroom').classList.add('visible');}
  function closeDoor(){door.classList.remove('open');$('restroom').classList.remove('visible');}
  function moveChairWithWheels(nextLeft){
    const current=parseFloat(chair.style.left)||21;
    if(Math.abs(nextLeft-current)<0.01)return;
    chair.classList.add('rolling');
    chair.style.left=nextLeft+'%';
    clearTimeout(chair._wheelRollTimer);
    chair._wheelRollTimer=setTimeout(()=>chair.classList.remove('rolling'),1000);
  }
  function moveChairTo(nextLeft){
    const current=parseFloat(chair.style.left)||21, step=nextLeft-current;
    moveChairWithWheels(nextLeft);
    if(step<=0)return;
    [...people.querySelectorAll('.person')].forEach(person=>{
      if(person.style.display==='none'||person.classList.contains('exit-right'))return;
      const x=parseFloat(person.style.left);
      if(Number.isFinite(x)&&x<current-1)person.style.left=(x+step)+'%';
    });
  }
  function pushQueueBack(distance=4){
    const chairX=parseFloat(chair.style.left)||21;
    const shift=Math.min(distance,Math.max(0,chairX-2));
    moveChairWithWheels(chairX-shift);
    [...people.querySelectorAll('.person.queue-person')].forEach(person=>{
      if(person.style.display==='none'||getComputedStyle(person).opacity==='0')return;
      const x=parseFloat(person.style.left)||0;
      if(x<chairX){
        person.style.left=Math.max(1,x-shift)+'%';
        person.classList.remove('queue-pushed');void person.offsetWidth;person.classList.add('queue-pushed');
        setTimeout(()=>person.classList.remove('queue-pushed'),650);
      }
    });
    chair.classList.remove('pushed-back');void chair.offsetWidth;chair.classList.add('pushed-back');
  }
  function setPhase(i){
    if(i===lastPhase)return;lastPhase=i;const s=phases[i];
    $('phase-label').textContent=s.label;caption.textContent=s.text;progress.style.width=(s.t/50*100)+'%';
    if(i===2){p2.style.display='block';p2.style.opacity='1';p2.style.left='110%';requestAnimationFrame(()=>p2.style.left='38%');p2.classList.add('cut-in','intruder');p1.style.left='32%';pushQueueBack(4);setTimeout(()=>p2.classList.remove('cut-in'),850);}
    if(i===3){chair.classList.add('tired','checking-time','gripping');document.body.classList.add('time-rush');p1.classList.add('fidget');newcomer=makePerson(5,'new-arrival');newcomer.querySelector('.torso').style.setProperty('--shirt','#587f84');}
    if(i===5){p1.classList.remove('fidget');enterAndDisappear(p2);}
    if(i===6){emergeAndLeave(p2);p1.style.left='36%';}
    if(i===7)enterAndDisappear(p1);
    if(i===8)emergeAndLeave(p1,true);
    if(i===9){
      const current=parseFloat(chair.style.left)||21;
      const ahead=[...people.querySelectorAll('.person')].some(p=>p.style.display!=='none'&&getComputedStyle(p).opacity!=='0'&&!p.classList.contains('exit-right')&&(parseFloat(p.style.left)||0)>current+10);
      if(!ahead)moveChairTo(Math.min(33,current+6));
      const randomWalker=makePerson(110,'random-intruder');
      randomWalker.querySelector('.torso').style.setProperty('--shirt',['#7b6994','#557d86','#6a7895'][Math.floor(Math.random()*3)]);
      randomWalker.querySelector('.phone').style.display='block';
      requestAnimationFrame(()=>randomWalker.style.left='38%');
      setTimeout(()=>pushQueueBack(4),850);
      setTimeout(()=>enterAndDisappear(randomWalker),1300);
      setTimeout(()=>emergeAndLeave(randomWalker,false,'towel'),6000);
    }
  }
  function tick(frameSeconds){
    if(ended)return; elapsed=frameSeconds; $('wait-time').textContent=`等待 00:${String(Math.floor(elapsed)).padStart(2,'0')}`;
    burden=Math.min(100,Math.max(burden,elapsed*2.12));updateBurden();if(burden>=95&&!alarmStarted)startAlarm();
    const total=15*60+11+Math.floor(elapsed*5);clock.textContent=`${String(Math.floor(total/60)).padStart(2,'0')}:${String(total%60).padStart(2,'0')}`;$('body-watch').textContent=clock.textContent;
    let i=0;for(let n=0;n<phases.length;n++)if(elapsed>=phases[n].t)i=n;setPhase(i);
    const scene=[...SCENES].filter(item=>elapsed>=item.at).pop();if(scene)$('stage').dataset.scene=scene.id;
  }
  const EVENT_DATA=phases.map((phase,index)=>({...phase,index}));
  const TIMELINE=[...EVENT_DATA].map(item=>({at:item.t,run:()=>setPhase(item.index)}));
  const fired=new Set();
  new p5(p=>{p.setup=()=>{p.createCanvas(1,1);p.frameRate(30);};p.draw=()=>{const now=p.frameCount/30;for(const event of TIMELINE.filter(e=>now>=e.at&&!fired.has(e.at))){fired.add(event.at);event.run();}tick(now);};});
  $('move').addEventListener('click',()=>{
    const current=chair.style.left?parseFloat(chair.style.left):21;
    const peopleInLine=[...people.querySelectorAll('.person')].filter(p=>p.style.display!=='none'&&getComputedStyle(p).opacity!=='0'&&!p.classList.contains('exit-right'));
    const nearestAhead=peopleInLine.map(p=>parseFloat(p.style.left)||0).filter(x=>x>current+2).sort((a,b)=>a-b)[0];
    const desired=Math.min(33,current+5);
    const safeNext=nearestAhead===undefined?desired:Math.min(desired,nearestAhead-10);
    if(safeNext<=current+0.5){chair.classList.remove('pushed-back');void chair.offsetWidth;chair.classList.add('pushed-back');return;}
    moveChairTo(safeNext);chair.classList.remove('pushed-back');
  });
  function finishStory(){
    if(ended)return;ended=true;progress.style.width='100%';$('curtain')?.classList.add('show');document.querySelector('.game-shell').classList.add('final');$('replay').classList.remove('hidden');$('exit').classList.remove('hidden');$('stat-card').classList.add('show');
  }
  function startAlarm(){
    alarmStarted=true;document.body.classList.add('alarm-on');
    $('alarm-overlay').classList.add('active');$('alarm-overlay').querySelector('strong').textContent='等一間廁所，等到不堪負荷';$('alarm-overlay').querySelector('span').textContent='等待負擔已達極限';
    try{
      audioContext=new (window.AudioContext||window.webkitAudioContext)();
      sirenOsc=audioContext.createOscillator();sirenGain=audioContext.createGain();
      sirenOsc.type='sawtooth';sirenGain.gain.value=0.23;
      sirenOsc.connect(sirenGain).connect(audioContext.destination);sirenOsc.start();
      let high=true;const sweep=()=>{if(!sirenOsc)return;sirenOsc.frequency.setTargetAtTime(high?980:620,audioContext.currentTime,.09);high=!high;};
      sweep();sirenTimer=setInterval(sweep,420);
    }catch(e){}
    setTimeout(()=>{stopSiren();finishStory();},2000);
  }
  function stopSiren(){
    document.body.classList.remove('alarm-on');$('alarm-overlay').classList.remove('active');
    if(sirenTimer)clearInterval(sirenTimer);sirenTimer=null;
    if(sirenGain&&audioContext){try{sirenGain.gain.setTargetAtTime(0,audioContext.currentTime,.08);}catch(e){}}
    if(sirenOsc){try{sirenOsc.stop(audioContext.currentTime+.35);}catch(e){}sirenOsc=null;}
    if(audioContext){setTimeout(()=>audioContext?.close(),500);audioContext=null;}
  }
  function updateBurden(){
    const fill=$('burden-fill'),label=$('burden-label'); if(!fill||!label)return;
    fill.style.width=burden+'%';fill.style.background=burden<35?'#67a98c':burden<70?'#e8b44e':'#d86d62';
    label.textContent=burden<35?'平穩':burden<70?'越等越不舒服':'很難再等';
    $('burden-meter')?.setAttribute('aria-valuenow',String(Math.round(burden)));
  }
  $('remind').addEventListener('click',()=>{
    const lines=['「不好意思，前面有人在排隊，請不要插隊。」','「這間是無障礙廁所，請留給有需要的人使用。」','「請依序排隊，我已經等很久了。」'];
    $('shout-bubble').textContent=lines[Math.floor(Math.random()*lines.length)];$('shout-bubble').classList.remove('show');void $('shout-bubble').offsetWidth;$('shout-bubble').classList.add('show');chair.classList.add('speaking');
    p2.classList.add('ignores-call');setTimeout(()=>{chair.classList.remove('speaking');$('shout-bubble').classList.remove('show');p2.classList.remove('ignores-call');},2600);
  });
  $('replay').addEventListener('click',()=>location.reload());
  $('exit').addEventListener('click',()=>{if(window.LevelBridge)LevelBridge.finish('toilet','complete');else location.href='/';});
})();
