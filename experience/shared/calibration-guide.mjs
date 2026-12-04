import {CalibrationSession,GUIDE_PHASES} from './calibration-session.mjs';
import {RoomProfiles,ROOM_KEY} from './room-profiles.mjs';
import {snapshotCamera} from '../v2/camera-profiles.mjs';
const METHOD_KEY='end-experience-calibration-method';
import {supportedCameraControls} from '../v1/camera-settings.mjs';
const copy=value=>structuredClone(value);
const now=()=>performance.now();
const n=value=>Number.isFinite(value)?value.toFixed(2):'—';
const PARAMS=['activationThreshold','releaseThreshold','smoothingMs','activationMs','releaseMs','calibrationMs'];

// Gedeelde tweede afstelmethode voor V1, V2 en V3. De huidige methode blijft ongewijzigd beschikbaar.
export function setupCalibrationGuide({plasma,getConfig,save,refresh,download,message,validationSummary,loadProfile,source}){
  const panel=document.querySelector('#camera-panel'),session=new CalibrationSession();
  const element=(tag,text,className)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(className)e.className=className;return e;};
  const makeButton=(text,action,cls='')=>{const b=element('button',text,cls);b.type='button';b.onclick=()=>Promise.resolve().then(action).catch(e=>{feedback.textContent=e.message;});return b;};
  const methods=element('div',null,'suite-bar camera-methods');
  methods.append(element('span','Afstellen:'));
  const current=makeButton('Huidige methode',()=>setMethod(false));
  const guided=makeButton('Begeleide afstelling',()=>setMethod(true));methods.append(current,guided);
  panel.querySelector('#camera-toggle').parentElement.after(methods);
  // Ruimteprofielen: dezelfde afstelling snel terugladen per locatie/licht, gedeeld tussen V1, V2 en V3.
  const rooms=new RoomProfiles(),roomBar=element('div',null,'suite-bar camera-rooms'),roomSelect=element('select'),roomName=element('input'),roomInfo=element('p',null,'suite-hint');
  roomSelect.setAttribute('aria-label','Ruimteprofiel');roomName.type='text';roomName.placeholder='Naam · bv. Buda donker';roomName.setAttribute('aria-label','Naam voor nieuw ruimteprofiel');
  let undoRoom=null,confirmDelete=null;
  const snapshot=()=>snapshotCamera(getConfig(),plasma.camera.stream?.getVideoTracks()[0]);
  const loadRoom=makeButton('Laden',async()=>{const p=rooms.find(roomSelect.value);if(!p)throw Error('Kies eerst een ruimte.');requirePreparation();const before=snapshot();await loadProfile(RoomProfiles.copyProfile(p));undoRoom=before;syncRooms();roomInfo.textContent=`Ruimte "${p.name}" geladen. Controleer enkele aanrakingen; kalibreer opnieuw als het licht veranderd is.`;paint(true);});
  const saveRoom=makeButton('Bewaar als ruimte',()=>{requirePreparation();const {entry,replaced}=rooms.save(roomName.value,getConfig(),plasma.camera.stream?.getVideoTracks()[0],{source,method:active?'begeleide afstelling':'huidige methode'});roomName.value='';syncRooms(entry.id);roomInfo.textContent=replaced?`Ruimte "${entry.name}" bijgewerkt met de huidige afstelling.`:`Ruimte "${entry.name}" bewaard. Beschikbaar in V1, V2 en V3 in deze browser.`;},'subtle');
  const removeRoom=makeButton('Verwijderen',()=>{const p=rooms.find(roomSelect.value);if(!p)throw Error('Kies eerst een ruimte.');if(confirmDelete!==p.id){confirmDelete=p.id;removeRoom.textContent='Zeker verwijderen?';roomInfo.textContent=`Klik nogmaals om "${p.name}" uit de lijst te verwijderen. De huidige afstelling blijft actief.`;return;}rooms.remove(p.id);syncRooms('');roomInfo.textContent=`Ruimte "${p.name}" verwijderd.`;},'subtle');
  const undoRoomButton=makeButton('Vorige afstelling terugzetten',async()=>{if(!undoRoom)return;requirePreparation();await loadProfile(undoRoom);undoRoom=null;syncRooms();roomInfo.textContent='Afstelling van vóór het laden teruggezet.';paint(true);},'subtle');
  roomBar.append(element('span','Ruimte:'),roomSelect,loadRoom,roomName,saveRoom,removeRoom,undoRoomButton);methods.after(roomBar);roomBar.after(roomInfo);
  function syncRooms(selected=roomSelect.value){rooms.refresh();roomSelect.replaceChildren(new Option(rooms.list.length?'Kies een ruimte':'Nog geen ruimtes bewaard',''));for(const p of rooms.list)roomSelect.add(new Option(p.name,p.id));roomSelect.value=rooms.find(selected)?selected:'';removeRoom.textContent='Verwijderen';confirmDelete=null;loadRoom.disabled=removeRoom.disabled=!rooms.find(roomSelect.value);undoRoomButton.hidden=!undoRoom;}
  roomSelect.onchange=()=>{syncRooms();const p=rooms.find(roomSelect.value);roomInfo.textContent=p?RoomProfiles.describe(p):'';};
  window.addEventListener('storage',e=>{if(e.key===ROOM_KEY)syncRooms();});
  syncRooms();
  const root=element('section',null,'calibration-guide');root.hidden=true;root.setAttribute('aria-label','Alternatieve begeleide camera-afstelling');
  document.querySelector('#detection-status').parentElement.prepend(root);
  document.querySelector('#camera-settings-controls').closest('details').classList.add('legacy-camera-details');
  const step=element('strong'),instruction=element('p',null,'suite-hint'),feedback=element('p');feedback.setAttribute('role','status');
  root.append(step,instruction);
  const exposure=element('div',null,'guide-preparation'),exposureStatus=element('p',null,'suite-hint');
  const exposureActions=element('div',null,'suite-bar');
  const freeze=makeButton('Huidige belichting vastzetten',async()=>{
    requirePreparation();const state=plasma.cameraSettings.read(),patch={exposureMode:'manual'};
    const time=state.controls.find(c=>['exposureTime','exposure'].includes(c.key)&&Number.isFinite(c.value));
    if(!state.modes.includes('manual')||!time)throw Error('Deze camera geeft geen vast te zetten exposurewaarde door. Gebruik de huidige belichting of de bestaande cameramethode.');
    patch[time.key]=time.value;for(const c of state.controls)if(['gain','exposureCompensation'].includes(c.key)&&Number.isFinite(c.value))patch[c.key]=c.value;
    await plasma.cameraSettings.apply(patch);refreshExposure();feedback.textContent='Belichting vastgezet volgens de cameraterugmelding. Kalibreer opnieuw met deze belichting.';
  });
  const automatic=makeButton('Automatische belichting',async()=>{
    requirePreparation();const state=plasma.cameraSettings.read(),mode=state.modes.find(m=>['continuous','auto'].includes(m));
    if(!mode)throw Error('Automatische exposure is niet als instelbare optie beschikbaar.');
    await plasma.cameraSettings.apply({exposureMode:mode});refreshExposure();feedback.textContent='Automatische belichting gekozen. Laat de camera stabiliseren vóór je meet.';
  },'subtle');exposureActions.append(freeze,automatic);exposure.append(exposureStatus,exposureActions);
  const pixels=element('label','Pixels die meetellen · helderheid '),pixelSlider=element('input'),pixelValue=element('output');pixelSlider.type='range';pixelSlider.min=0;pixelSlider.max=255;pixelSlider.step=1;pixelSlider.setAttribute('aria-label','Pixels die meetellen · helderheidsdrempel');pixels.append(pixelSlider,pixelValue);exposure.append(pixels);
  pixelSlider.oninput=()=>{
    if(GUIDE_PHASES.includes(session.phase))return;
    getConfig().detection.threshold=Number(pixelSlider.value);pixelValue.textContent=pixelSlider.value+' / 255';plasma.settingsChanged();feedback.textContent='Pixelselectie aangepast. De vorige baseline blijft bewaard, maar past mogelijk niet meer. Meet opnieuw zonder aanraking.';
  };
  exposure.append(element('p','Plaats de bol zoals gewoonlijk. Laat ruimtelicht en projectie in de gewenste toestand aan. Controleer het filterbeeld: dit is een pixeldrempel, geen aanrakingsgrens.','suite-hint'));
  root.append(exposure);
  const meter=element('div',null,'guide-signal');meter.setAttribute('role','img');
  const fill=element('div',null,'guide-signal-fill'),offMarker=element('span',null,'guide-marker guide-off'),onMarker=element('span',null,'guide-marker guide-on');meter.append(fill,offMarker,onMarker);
  const signalText=element('output',null,'guide-signal-text'),reason=element('p',null,'suite-hint');root.append(meter,signalText,reason);
  const actions=element('div',null,'suite-bar');
  const start=makeButton('1 · Meet zonder aanraking',()=>{
    if(!plasma.camera.stream||plasma.cameraSettingsBusy||plasma.cameraSettings.busy)throw Error('Start eerst de camera en wacht tot de camera-instellingen klaar zijn.');
    if(document.hidden||plasma.lastAnalysis===null||now()-plasma.lastAnalysis>500)throw Error('Wacht op een vers camerabeeld.');
    if(plasma.guided||plasma.detector.phase==='calibrating')throw Error('Stop eerst de meting of kalibratie van de huidige methode.');
    contacts.clear();lastSample=null;session.start(getConfig().detection,context(),now());feedback.textContent='Nieuwe afstelling wordt apart berekend. De huidige detector wordt niet vervangen.';paint(true);
  },'primary');
  const hold=makeButton('Houd vast tijdens echte aanraking',()=>{});hold.classList.add('guide-truth');
  const recommend=makeButton('2 · Bereken voorstel',()=>{session.recommend();sensitivity.value=response.value='0';for(const out of tuning.querySelectorAll('output'))out.textContent='0';feedback.textContent=(session.overlap?`Signalen overlappen gedeeltelijk. Dit is het beste compromis: verwacht ±${pct(session.trainingRange.expectedMiss)} gemiste aanraakmomenten en ±${pct(session.trainingRange.expectedFalse)} valse. `:'')+'Voorstel berekend uit deze trainingsmetingen. Voer nu een nieuwe controle uit; het voorstel is nog niet actief.';paint(true);});
  const validate=makeButton('3 · Start aparte controle',()=>{contacts.clear();session.startValidation(now());feedback.textContent='Nieuwe controle: markeer minstens drie echte aanrakingen. De oude afstelling blijft de experience aansturen.';paint(true);});
  const finish=makeButton('Controle afronden',()=>{session.finishValidation();contacts.clear();feedback.textContent='Controle afgerond. Bekijk de metingen; jij beoordeelt of dit bruikbaar is. Er wordt geen teststatus aangepast.';paint(true);});
  const apply=makeButton('Gebruik deze afstelling',applyCandidate,'primary');
  const cancel=makeButton('Stop begeleiding',()=>{contacts.clear();session.cancel();feedback.textContent=session.reason;paint(true);},'subtle');
  actions.append(start,hold,recommend,validate,finish,apply,cancel);root.append(actions);
  const tuning=element('div',null,'v1-grid guide-tuning');
  const sensitivity=tuneControl('Gevoeligheid'),response=tuneControl('Reactie · rustiger ↔ sneller');
  function tuneControl(text){const label=element('label',text),slider=element('input'),out=element('output');slider.type='range';slider.min=-50;slider.max=50;slider.step=5;slider.value=0;slider.setAttribute('aria-label',text);out.textContent='0';slider.oninput=()=>{try{session.tune(Number(sensitivity.value),Number(response.value));out.textContent=slider.value;feedback.textContent='Voorstel bijgesteld. Een nieuwe onafhankelijke controle is nodig vóór gebruik.';paint(true);}catch(e){feedback.textContent=e.message;}};label.append(slider,out);tuning.append(label);return slider;}
  root.append(tuning);
  const comparison=element('p',null,'suite-hint'),undo=makeButton('Vorige afstelling herstellen',restorePrevious,'subtle');const spread=element('canvas',null,'guide-distribution');spread.width=600;spread.height=90;spread.setAttribute('aria-hidden','true');const spreadText=element('p',null,'suite-hint');spread.hidden=spreadText.hidden=true;
  root.append(spread,spreadText,comparison,undo,feedback);
  const pct=v=>Math.round(v*100)+'%';
  function drawSpread(){
    const role=['validating','review'].includes(session.phase)?'validation':'training',d=GUIDE_PHASES.includes(session.phase)||session.phase==='cancelled'?session.distribution?.(role)??null:null;
    spread.hidden=spreadText.hidden=!d;if(!d)return;
    const ctx=spread.getContext('2d'),w=spread.width,h=spread.height,th=session.detector.thresholds(),max=Math.max(d.idleMax,d.touch[d.touch.length-1],th.on)*1.1||1,bins=40,count=a=>{const b=Array(bins).fill(0);for(const v of a)b[Math.min(bins-1,Math.floor(v/max*bins))]++;return b;};
    const ci=count(d.idle),ct=count(d.touch),top=Math.max(...ci.map(v=>v/d.idle.length),...ct.map(v=>v/d.touch.length));
    ctx.fillStyle='#eee';ctx.fillRect(0,0,w,h);const bw=w/bins;
    for(let i=0;i<bins;i++){const a=ci[i]/d.idle.length/top*(h-4),b=ct[i]/d.touch.length/top*(h-4);ctx.fillStyle='rgba(23,23,23,.55)';ctx.fillRect(i*bw,h-a,bw-1,a);ctx.fillStyle='rgba(255,74,28,.7)';ctx.fillRect(i*bw,h-b,bw-1,b);}
    for(const [v,c] of [[th.on,'#FF4A1C'],[th.off,'#171717']]){ctx.fillStyle=c;ctx.fillRect(v/max*w-1,0,3,h);}
    const pix=d.pixels==null?'':d.pixels<3?` · Slechts ${d.pixels.toFixed(1)}% van de selectie telt mee: verlaag de pixeldrempel tot de stralen duidelijk wit zijn.`:` · ${d.pixels.toFixed(1)}% van de selectie telt mee.`;
    spreadText.textContent=`Grijs: zonder aanraking (meestal ${n(d.idle50)}, 95% onder ${n(d.idle95)}, piek ${n(d.idleMax)}). Oranje: met aanraking (meestal ${n(d.touch50)}, 80% boven ${n(d.touch20)}). Beste grens volgens deze meting: ${n(d.best.on)} → ±${pct(d.best.miss)} aanraakmomenten gemist, ±${pct(d.best.false)} rustmomenten erboven. Alleen de score; de concentratievoorwaarde komt daar nog bij.${pix}`;
  }
  const details=element('details',null,'test-disclosure');details.append(element('summary','Technische details · begeleiding'));
  const technical=element('pre');technical.style.whiteSpace='pre-wrap';details.append(technical,makeButton('Kopieer meetgegevens',async()=>{const text=JSON.stringify(report());try{await navigator.clipboard.writeText(text);}catch{const area=element('textarea');area.value=text;document.body.append(area);area.select();document.execCommand('copy');area.remove();}feedback.textContent='Meetgegevens gekopieerd naar het klembord.';},'subtle'),makeButton('Begeleide meetgegevens JSON ↓',()=>download(report(),'v3-begeleide-camera-afstelling.json'),'subtle'));root.append(details);
  let active=false,lastSample=null,lastPaint=0,backup=null,appliedContext=null;
  const contacts=new Set();
  function context(){return JSON.stringify({pipeline:plasma.pipelineSignature(),detection:getConfig().detection});}
  function requirePreparation(){if(GUIDE_PHASES.includes(session.phase))throw Error('Stop de begeleiding voordat je belichting of pixelselectie wijzigt.');}
  function truth(source,pressed){
    if(!active||!['training','validating'].includes(session.phase))return;
    if(pressed)contacts.add(source);else contacts.delete(source);
    session.mark(contacts.size>0,now());paint(true);
  }
  hold.onpointerdown=e=>{if(e.button!==0)return;hold.setPointerCapture(e.pointerId);truth('pointer',true);};
  for(const name of ['pointerup','pointercancel','lostpointercapture'])hold.addEventListener(name,()=>truth('pointer',false));
  const keydown=e=>{
    if(!active||!['training','validating'].includes(session.phase)||e.repeat||!['Space','Enter'].includes(e.code))return;
    if(e.code==='Enter'&&e.target!==hold||e.target.closest?.('input,textarea,select,[contenteditable=true]'))return;
    e.preventDefault();e.stopImmediatePropagation();truth(e.code,true);
  };
  const keyup=e=>{if(!contacts.has(e.code))return;e.preventDefault();e.stopImmediatePropagation();truth(e.code,false);};
  document.addEventListener('keydown',keydown,true);document.addEventListener('keyup',keyup,true);
  function interrupt(text){if(!GUIDE_PHASES.includes(session.phase))return;contacts.clear();session.cancel(text);feedback.textContent=text;paint(true);}
  const blur=()=>interrupt('Begeleiding onderbroken door focusverlies. Meet opnieuw; de bestaande afstelling is behouden.');window.addEventListener('blur',blur);
  function setMethod(value){
    try{localStorage.setItem(METHOD_KEY,value?'guided':'current');}catch{}
    if(!value)interrupt('Terug naar de huidige methode. Het voorstel is niet toegepast.');
    active=value;panel.classList.toggle('camera-guided-active',value);root.hidden=!value;
    current.setAttribute('aria-pressed',String(!value));guided.setAttribute('aria-pressed',String(value));
    current.classList.toggle('primary',!value);guided.classList.toggle('primary',value);paint(true);
  }
  function refreshExposure(){
    const track=plasma.camera.stream?.getVideoTracks()[0];let capabilities={};try{capabilities=track?.getCapabilities?.()||{};}catch{}
    const settings=track?.getSettings?.()||{},state={settings,controls:supportedCameraControls(capabilities,settings),modes:capabilities.exposureMode||[],busy:plasma.cameraSettings.busy};
    const reported=state.settings.exposureMode||'niet gerapporteerd';
    exposureStatus.textContent=track?`Belichting: ${reported} · camera ${state.settings.frameRate??'—'} FPS. Vastzetten werkt alleen als de camera een handmatige exposurewaarde ondersteunt.`:'Start de camera om de belichtingsmogelijkheden te zien.';
    const busy=GUIDE_PHASES.includes(session.phase)||!track||state.busy||plasma.cameraSettingsBusy;
    freeze.disabled=busy||!state.modes.includes('manual')||!state.controls.some(c=>['exposureTime','exposure'].includes(c.key)&&Number.isFinite(c.value));
    automatic.disabled=busy||!state.modes.some(m=>['continuous','auto'].includes(m));
    pixels.hidden=getConfig().detection.mode==='color';pixelSlider.disabled=GUIDE_PHASES.includes(session.phase);
    if(document.activeElement!==pixelSlider)pixelSlider.value=getConfig().detection.threshold;pixelValue.textContent=pixelSlider.value+' / 255';
  }
  function paint(force=false){
    if(!active)return;const t=now();if(!force&&t-lastPaint<100)return;lastPaint=t;
    if(GUIDE_PHASES.includes(session.phase)&&(document.hidden||panel.hidden||!plasma.camera.stream||context()!==session.context||t-(lastSample??session.started)>500)){
      contacts.clear();session.cancel('Camera, beeldinstellingen of zichtbaarheid gewijzigd. Meet opnieuw; het voorstel is niet toegepast.');feedback.textContent=session.reason;
    }
    const phase=session.phase,measuring=['training','validating'].includes(phase),state=session.state;
    step.textContent=({idle:'Begeleide afstelling voor deze ruimte',calibrating:'Stap 1 · niet aanraken',training:'Stap 2 · markeer echte aanrakingen',proposal:'Voorstel · nog niet actief',validating:'Stap 3 · onafhankelijke controle',review:'Controle afgerond · kies zelf',applied:'Begeleide afstelling actief',cancelled:'Begeleiding gestopt'})[phase]||'Begeleide afstelling';
    instruction.textContent=phase==='calibrating'?`Laat los en raak de bol niet aan. Nog ${Math.ceil(state?.remaining??session.parameters.calibrationMs/1000)} s. De ruimte en projectie horen in hun gebruikstoestand te staan.`:measuring?'Raak de bol minstens drie keer aan en laat telkens los. Houd de knop of spatie alleen tijdens werkelijk contact ingedrukt. Houd aanraking en rust telkens ongeveer twee seconden aan.':phase==='review'?'De cijfers vergelijken met jouw markeringen. Ze bewijzen geen fysieke nauwkeurigheid; gebruik het voorstel alleen als je tevreden bent.':'De bestaande methode blijft beschikbaar. Begin met een meting zonder aanraking; het nieuwe voorstel wordt pas actief na jouw keuze.';
    const candidate=GUIDE_PHASES.includes(phase)?session.detector:null,trace=candidate?.trace,thresholds=(candidate||plasma.detector).thresholds(),score=trace?.score??(!candidate?plasma.detector.trace?.score:null);
    const maximum=Math.max(3,thresholds.on*1.5,score||0),pct=v=>Math.max(0,Math.min(100,v/maximum*100));
    fill.style.width=pct(score||0)+'%';onMarker.style.left=pct(thresholds.on)+'%';offMarker.style.left=pct(thresholds.off)+'%';
    signalText.textContent=`${candidate?'Voorstel · niet actief':'Actieve detector'}: score ${n(score)} · aanraken ${n(thresholds.on)} · loslaten ${n(thresholds.off)}`;
    meter.setAttribute('aria-label',signalText.textContent);onMarker.title='Aanrakingsgrens '+n(thresholds.on);offMarker.title='Loslaatgrens '+n(thresholds.off);
    const conditions=trace?candidate.thresholds():null;
    reason.textContent=phase==='calibrating'?'De uitgangstoestand wordt gemeten.':trace?candidate.touched?'Aanraking gedetecteerd door het voorstel.':trace.c<conditions.concentrationOn?'Concentratievoorwaarde nog niet gehaald.':score<thresholds.on?'Score onder de aanrakingsgrens.':`Boven de grenzen · activatietijd ${Math.round(trace.activationElapsed||0)} / ${candidate.activationMs} ms.`:'Wacht op een bruikbaar signaal. Oranje marker: aanraken. Donkere marker: loslaten.';
    start.disabled=!plasma.camera.stream||GUIDE_PHASES.includes(phase)||plasma.detector.phase==='calibrating'||plasma.guided;
    start.hidden=GUIDE_PHASES.includes(phase);exposure.hidden=GUIDE_PHASES.includes(phase);
    hold.hidden=!measuring;hold.classList.toggle('primary',session.truth);hold.textContent=session.truth?'Echte aanraking gemarkeerd · laat los':'Houd vast tijdens echte aanraking';
    recommend.hidden=phase!=='training';recommend.disabled=!session.enough('training');
    validate.hidden=!['proposal','review'].includes(phase);finish.hidden=phase!=='validating';finish.disabled=!session.enough('validation');
    apply.hidden=phase!=='review';apply.disabled=!session.canApply;
    cancel.hidden=!GUIDE_PHASES.includes(phase);tuning.hidden=!['proposal','review'].includes(phase);undo.hidden=!backup;undo.disabled=GUIDE_PHASES.includes(phase);
    refreshExposure();
    const counts=session.counts(),training=session.trainingRange;
    comparison.textContent=measuring?`${session.touches} aanrakingen / ${session.releases} losgelaten · bruikbare punten zonder ${counts.idle}, met ${counts.touch} (minimaal 20 per toestand).`:session.parameters?`Huidig: aan ${n(plasma.detector.thresholds().on)} / uit ${n(plasma.detector.thresholds().off)} · voorstel: aan ${n(session.detector.thresholds().on)} / uit ${n(session.detector.thresholds().off)}.`:'';
    drawSpread();
    if(details.open)technical.textContent=JSON.stringify({phase,trainingRange:training,parameters:session.parameters,validation:session.validationFresh?validationSummary(session.counts('validation').rows):{available:false,reason:'Nieuwe onafhankelijke controle nodig.'},note:'Scorevoorstel op p95 zonder / p20 met aanraking. Concentratievoorwaarden blijven gelden. Geen fysieke latentiemeting.'},null,2);
  }
  function observe(state){
    if(!active)return;
    if(GUIDE_PHASES.includes(session.phase)){
      if(context()!==session.context||document.hidden||panel.hidden||!plasma.camera.stream){interrupt('Beeldinstellingen, camera of zichtbaarheid gewijzigd. Meet opnieuw.');return;}
      if(state.analysisAt!==null&&state.analysisAt!==lastSample&&Number.isFinite(state.brightness)&&Number.isFinite(state.concentration)){
        if(lastSample!==null&&state.analysisAt-lastSample>500){interrupt('Camerabeeld onderbroken. Meet opnieuw; bestaande afstelling behouden.');return;}
        lastSample=state.analysisAt;session.feed({brightness:state.brightness,concentration:state.concentration},state.analysisAt,Date.now());
        if(session.phase==='cancelled')feedback.textContent=session.reason;
      }
    }paint();
  }
  const previousUpdate=plasma.onUpdate;plasma.onUpdate=state=>{previousUpdate(state);observe(state);};
  function applyCandidate(){
    if(!session.canApply)throw Error('Rond eerst de aparte controle af.');
    if(document.hidden||panel.hidden||!plasma.camera.stream||plasma.lastAnalysis===null||now()-plasma.lastAnalysis>500)throw Error('Geen vers camerabeeld. Meet opnieuw voordat je het voorstel gebruikt.');
    if(context()!==session.context)throw Error('De huidige instellingen zijn veranderd. Meet opnieuw voordat je het voorstel gebruikt.');
    const config=getConfig();backup={detection:copy(config.detection),manualBaseline:copy(config.manualBaseline),baseline:copy(plasma.detector.baseline),activeBaselineSignature:plasma.activeBaselineSignature,observedSignature:plasma.observedSignature,review:plasma.review,approvedSignature:plasma.approvedSignature,restored:plasma.restored,calibratedAt:plasma.calibratedAt};
    session.phase='applied';
    for(const key of PARAMS)config.detection[key]=session.parameters[key];
    plasma.detector.setParameters(config.detection,'manual');plasma.detector.baseline=copy(session.detector.baseline);plasma.detector.phase='ready';plasma.activeBaselineSignature=plasma.pipelineSignature();plasma.observedSignature=plasma.activeBaselineSignature;plasma.review=false;plasma.approvedSignature=null;plasma.restored=false;plasma.calibratedAt=session.calibratedAt;plasma.previousBaseline=null;
    plasma.resetSignal('Begeleide afstelling gekozen. Controleer opnieuw bij gewijzigd licht.');plasma.saveBaseline();session.phase='applied';appliedContext=context();const persisted=save();refresh();feedback.textContent=persisted===false?'Nieuwe afstelling actief, maar lokale opslag mislukt. Exporteer je instellingen.':'Nieuwe afstelling actief en bewaard. Geef ze bovenaan een naam via "Bewaar als ruimte" om ze later snel terug te laden.';paint(true);
  }
  function restorePrevious(){
    if(!backup)return;
    requirePreparation();
    if(context()!==appliedContext)throw Error('Instellingen zijn intussen veranderd. Herstel een passend cameraprofiel via de huidige methode.');
    const config=getConfig();config.detection=copy(backup.detection);config.manualBaseline=copy(backup.manualBaseline);plasma.detector.setParameters(config.detection,'manual');plasma.detector.baseline=copy(backup.baseline);plasma.detector.phase=backup.baseline?'ready':'uncalibrated';
    for(const key of ['activeBaselineSignature','observedSignature','review','approvedSignature','restored','calibratedAt'])plasma[key]=backup[key];
    plasma.resetSignal('Vorige afstelling hersteld.');backup=null;session.cancel('Vorige afstelling hersteld.');save();refresh();feedback.textContent=session.reason;paint(true);
  }
  function report(){return {kind:'energy-v3-guided-calibration',schemaVersion:1,exportedAt:new Date().toISOString(),phase:session.phase,parameters:session.parameters,baseline:session.detector?.baseline,trainingRange:session.trainingRange,rows:session.rows,previousAttempts:session.attempts,validation:session.validationFresh?validationSummary(session.counts('validation').rows):null,note:'Werkelijke numerieke metingen en handmatige contactmarkeringen; geen automatische beoordeling of fysieke latentiemeting. Dit rapport blijft in het geheugen tot je het exporteert of de pagina sluit.'};}
  let remembered=null;try{remembered=localStorage.getItem(METHOD_KEY);}catch{}
  setMethod(remembered==='guided');
  return {draw:paint,refresh:()=>paint(true),suspend:()=>interrupt('Begeleiding onderbroken door tabwissel. Meet opnieuw; bestaande afstelling behouden.')};
}
