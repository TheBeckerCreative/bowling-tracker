const fs=require('fs'),vm=require('vm'),assert=require('assert');
const source=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8').split('<script>')[1].split('</script>')[0];
function boot(seed,seedLeague,extraStore={}){let els={},store={'bowling-tracker-v2':JSON.stringify(seed||{date:'2026-10-28',startLane:5,shots:[]})};Object.assign(store,extraStore);if(seedLeague)store['bowling-tracker-league-v1']=JSON.stringify(seedLeague);let el=id=>els[id]??=( {value:'',showModal(){this.open=true},close(){this.open=false},dataset:{},classList:{contains:()=>false,toggle(){},add(){},remove(){}},querySelector:()=>({getBoundingClientRect:()=>({left:0,width:360})}),querySelectorAll:()=>[],click(){this.onclick?.()}});let ctx=vm.createContext({BowlingCoach:require('../coach.js'),document:{getElementById:el,querySelectorAll:()=>[],createElement:()=>el('download')},localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v,removeItem:k=>delete store[k]},Date,Set,Blob,URL,setTimeout,alert:()=>{},confirm:()=>true,prompt:()=>null,window:{scrollTo(){}}});vm.runInContext(source,ctx);return {run:x=>vm.runInContext(x,ctx),store,el}}
let t=boot();const run=t.run;
run("$('lane').value='5';save('clear')");assert.equal(run('next(1).f'),2);assert.equal(run('next(1).lane'),6);
run("left=new Set([7,10]);save()");assert.equal(run('next(1).ball'),2);assert.deepEqual([...run('left')],[7,10]);run("save('missed')");assert.equal(run('state.shots.at(-1).knocked'),0);
run("$('undo').click()");assert.equal(run('next(1).ball'),2);assert.deepEqual([...run('left')],[7,10]);run("$('redo').click()");assert.equal(run('next(1).f'),3);
assert.equal(run('next(2).lane'),6);assert.equal(run('next(3).lane'),5);
for(const [rolls,expected,max] of [[Array(12).fill(10),300,300],[Array(20).fill(0),0,0],[Array(21).fill(5),150,150],[[9,0],9,279],[[9],0,290],[[10],0,300],[[10,7,3,10,9,0,10,10,8,2,9,1,10,10,10,10],215,215]]){let b=boot();b.run(`state.shots=${JSON.stringify(rolls.map(knocked=>({game:1,knocked,left:[]})))}`);assert.equal(b.run('score(1)'),expected,JSON.stringify(rolls));assert.equal(b.run('maxScore(1)'),max);}
let g=boot();for(let i=0;i<12;i++)g.run("save('clear')");assert.equal(g.run('score(1)'),300);assert.equal(g.run('activeGame'),2);assert.equal(g.run('view'),'bowl');
let h=boot();h.run("left=new Set([7]);save();save('spare')");assert.equal(h.run('state.shots[1].knocked'),1);assert.equal(h.run('next(1).f'),2);
let old={date:'2026-10-28',startLane:5,shots:[{game:1,frame:1,ball:1,lane:5,left:[7],knocked:9,feet:20,target:10}]};let migrated=boot(old);assert.deepEqual(JSON.parse(migrated.store['bowling-tracker-v3-backup']),old);migrated.run("$('newSession').click();$('archiveSet').click()");assert.equal(migrated.run('state.archives[0].shots.length'),1);assert.equal(migrated.run('state.shots.length'),0);
console.log('PASS: scoring, max score, standing-pin spares, missed all, undo/restore, game progression, lane rotation, legacy snapshot and archive preservation');

// Tenth-frame rack resets: X, 7, / and 9, /, X.
for(let sequence of [['strike','seven','spare'],['nine','spare','strike']]){let b=boot();for(let f=1;f<=9;f++){b.run("save('missed');save('missed')")};for(let step of sequence){b.run(step==='strike'?"save('clear')":step==='spare'?"save('spare')":step==='seven'?"left=new Set([7,8,9]);save()":"left=new Set([10]);save()")};assert.equal(b.run('score(1)'),20);assert.equal(b.run('activeGame'),2)}
let series=boot();for(let i=0;i<36;i++)series.run("save('clear')");assert.equal(series.run('view'),'summary');assert.equal(series.run('score(3)'),300);
let override=boot();override.run("$('lane').value='6';$('lane').onchange();reaction='High';render()");assert.equal(+override.el('lane').value,6);
for(let [pins,split] of [[[7,10],true],[[3,10],true],[[2,7],true],[[2,4,5],false],[[7],false],[[1,7,10],false]]){assert.equal(override.run(`isSplit({left:${JSON.stringify(pins)}})`),split)}
console.log('PASS: tenth-frame rack resets, end-of-series summary, lane override retention and split detection');

// Save, discard, and cancel must leave existing history and equipment intact.
for(const choice of ['archiveSet','discardSet','cancelNewSet']){let b=boot({...old,archives:[{date:'2026-10-21',shots:[],official:{1:180}}],arsenal:['Crux Prime','Hustle'],official:{1:171},activeGame:2});b.run("$('newSession').click()");assert.equal(b.el('newSetDialog').open,true);assert.equal(b.run('state.shots.length'),1);b.run(`$('${choice}').click()`);assert.equal(b.el('newSetDialog').open,false);assert.equal(b.run('state.archives.length'),choice==='archiveSet'?2:1);assert.equal(b.run('state.shots.length'),choice==='cancelNewSet'?1:0);assert.equal(b.run('activeGame'),choice==='cancelNewSet'?2:1);assert.equal(b.run('state.archives[0].official[1]'),180);assert.equal(b.run('state.arsenal[1]'),'Hustle');if(choice==='archiveSet')assert.equal(b.run('state.archives[1].official[1]'),171);if(choice!=='cancelNewSet'){let stored=JSON.parse(b.store['bowling-tracker-v2']);assert.equal(stored.shots.length,0);assert.equal(stored.archives.length,choice==='archiveSet'?2:1)}}
console.log('PASS: new-set save/discard/cancel, retained history and equipment, persisted choices');
// Independent direction/speed, per-marker controls and configurable lane pairs.
let v=boot(old);assert.equal(v.run('state.shots[0].lane'),5);
v.run("execution='On target';speedTag='Slow';$('speed').value='14.2';save('spare')");
assert.equal(v.run('state.shots.at(-1).execution'),'On target');assert.equal(v.run('state.shots.at(-1).speedTag'),'Slow');assert.equal(v.run('state.shots.at(-1).speed'),14.2);assert.equal(v.run('speedTag'),'');
v.run("vizMode='target';board={feet:20,target:13,actual:14};$('boardPlus').click()");assert.equal(v.run('board.target'),14);assert.equal(v.run('board.feet'),20);assert.equal(v.run('board.actual'),14);
v.run("vizMode='actual';board.actual=1;$('boardMinus').click()");assert.equal(v.run('board.actual'),1);v.run("board.actual=39;$('boardPlus').click()");assert.equal(v.run('board.actual'),39);
v.run("$('pairFirst').value='3';$('pairSecond').value='4';$('applyPair').click()");assert.equal(v.run('next(1).lane'),4);assert.equal(v.run('next(2).lane'),4);assert.equal(v.run('next(3).lane'),3);assert.equal(v.run('state.shots[0].lane'),5);assert.ok(v.el('analytics').innerHTML.includes('Lane 5'));
v.run("$('newSession').click();$('archiveSet').click()");assert.equal(v.run('state.archives.at(-1).lanePair[0]'),3);assert.equal(v.run('next(1).lane'),3);assert.equal(v.run('next(2).lane'),4);
v.run("$('pairFirst').value='4';$('pairSecond').value='4';$('applyPair').click()");assert.equal(v.run('state.lanePair[0]'),3);assert.ok(v.el('pairMessage').textContent.includes('different'));
let remap=boot({...old,gameStarts:{1:6}});remap.run("$('pairFirst').value='11';$('pairSecond').value='12';$('applyPair').click()");assert.equal(remap.run('state.gameStarts[1]'),12);assert.equal(remap.run('next(1).lane'),12);
for(const [rolls,expected] of [[[9,1,10,9,1,9,1,9,0,9,1,9,1,10,10,6,2],178],[[10,10,9,1,9,1,6,2,10,9,1,10,9,0,10,7,3],180],[[9,1,10,10,10,7,0,10,10,10,9,1,6,0],202]]){let b=boot();b.run(`state.shots=${JSON.stringify(rolls.map(knocked=>({game:1,knocked,left:[]})))}`);assert.equal(b.run('score(1)'),expected)}
console.log('PASS: independent direction/speed, marker boundaries, lane-pair rotation and archives, legacy lane retention, and all three verified league scores');
// Coach feedback never alters score/line; new shots invalidate advice.
let coached=boot({date:'2026-11-04',startLane:3,lanePair:[3,4],shots:[],arsenal:['Crux Prime']});coached.run("$('ball').value='Crux Prime';$('askCoach').click()");assert.ok(coached.el('coachResult').innerHTML.includes('Build a lane read'));let originalLine=coached.run('JSON.stringify(board)');coached.run("$('tryCoach').click()");assert.equal(coached.run('state.coachLog[0].choice'),'try');assert.equal(coached.run('JSON.stringify(board)'),originalLine);coached.run("save('clear')");assert.equal(coached.run('coachReport'),null);assert.equal(coached.run('score(1)'),0);assert.ok(coached.el('coachFollowup').textContent.includes('G1 F1'));coached.run("$('newSession').click();$('archiveSet').click()");assert.equal(coached.run('state.archives[0].coachLog.length'),1);assert.equal(coached.run('state.coachLog'),undefined);
console.log('PASS: coach feedback persistence, stale-advice invalidation, follow-up, session archive and no automatic line/score changes');

let stripCheck=boot();
assert.match(stripCheck.el('seriesStrip').innerHTML,/Series<\/span><strong>0/);
assert.match(stripCheck.el('seriesStrip').innerHTML,/Game 2<\/span><strong>—/);
for(let i=0;i<12;i++)stripCheck.run("save('clear')");
assert.equal(stripCheck.run('activeGame'),2);
assert.match(stripCheck.el('seriesStrip').innerHTML,/Game 1<\/span><strong>300<\/strong><small>Final/);
assert.match(stripCheck.el('seriesStrip').innerHTML,/Series<\/span><strong>300/);
stripCheck.run("left=new Set([7]);save();save('missed')");
assert.match(stripCheck.el('seriesStrip').innerHTML,/Game 2<\/span><strong>9<\/strong><small>In progress/);
assert.match(stripCheck.el('seriesStrip').innerHTML,/Series<\/span><strong>309/);
stripCheck.run("$('undo').click()");
assert.match(stripCheck.el('seriesStrip').innerHTML,/Series<\/span><strong>300/);
stripCheck.run("state.official[1]=290;state.official[3]=0;render()");
assert.match(stripCheck.el('seriesStrip').innerHTML,/Game 1<\/span><strong>290<\/strong><small>Official/);
assert.match(stripCheck.el('seriesStrip').innerHTML,/Game 3<\/span><strong>0<\/strong><small>Official/);
assert.match(stripCheck.el('seriesStrip').innerHTML,/Series<\/span><strong>290/);
stripCheck.run("state.shots=[];state.official={};activeGame=1;render()");
assert.match(stripCheck.el('seriesStrip').innerHTML,/Series<\/span><strong>0/);
console.log('PASS: current-set score strip, automatic next game, partial stripCheck, undo, official scores including zero, and reset');

let av=boot();
assert.equal(av.run('leagueStats().total.pins'),5414);
assert.equal(av.run('leagueStats().total.games'),30);
assert.equal(av.run('Math.floor(leagueStats().average)'),180);
av.run("state.official={1:164};render()");
assert.equal(av.run('leagueStats().night'),164);
assert.equal(av.run('leagueStats().total.games'),31);
av.run("state.official={1:164,2:223,3:159};render()");
assert.equal(av.run('leagueStats().night'),182);
assert.equal(av.run('leagueStats().total.pins'),5960);
assert.equal(av.run('leagueStats().total.games'),33);
av.run('render();render();persist()');
let savedState=JSON.parse(av.store['bowling-tracker-v2']),savedLeague=JSON.parse(av.store['bowling-tracker-league-v1']);
let reloadAvg=boot(savedState,savedLeague);
assert.equal(reloadAvg.run('leagueStats().total.games'),33);
assert.equal(reloadAvg.run('leagueStats().total.pins'),5960);
av.run("state.official[3]=160;render()");
assert.equal(av.run('leagueStats().total.pins'),5961);
av.run("delete state.official[3];render()");
assert.equal(av.run('leagueStats().total.games'),32);
av.run("state.leagueEligible=false;render()");
assert.equal(av.run('leagueStats().total.games'),30);
av.run("state.leagueEligible=true;state.official[3]=159;render();startNewSet(false)");
assert.equal(av.run('leagueStats().total.games'),33);
assert.equal(av.run('leagueStats().night'),null);
av.run("state.official={1:200,2:200,3:200};render()");
assert.equal(av.run('leagueStats().total.games'),36);
assert.equal(av.run('leagueStats().total.pins'),6560);
let avZero=boot();avZero.run("state.official={1:0};render()");
assert.equal(avZero.run('leagueStats().night'),0);
assert.equal(avZero.run('leagueStats().total.games'),31);
let avUndo=boot();for(let i=0;i<12;i++)avUndo.run("save('clear')");
assert.equal(avUndo.run('leagueStats().total.games'),31);
avUndo.run("$('undo').click()");
assert.equal(avUndo.run('leagueStats().total.games'),30);
avUndo.run("$('redo').click()");
assert.equal(avUndo.run('leagueStats().total.games'),31);
assert.match(avUndo.el('seriesStrip').innerHTML,/Tonight/);
console.log('PASS: league baseline, completed-game averages, reload deduplication, corrections, exclusion, next set and undo/redo');

(async()=>{let ai=boot();ai.run("state.official={1:180,2:180,3:180};state.shots=[{game:1,frame:1,ball:1,lane:5,ballName:'Crux Prime',feet:20,target:10,actual:10,knocked:10,left:[],reaction:'Flush',execution:'On target',speedTag:'Normal',speed:null}];coachEndpoint='https://example.com/coach';coachToken='test';globalThis.AbortSignal={timeout:()=>null};globalThis.fetch=async(url,options)=>{globalThis.sent=JSON.parse(options.body);return {ok:true,json:async()=>({report:{title:'Set recap',observation:'A small sample',action:'Keep logging',question:'',confidence:'Low'}})}}");
await ai.run('requestSetRecap()');
assert.equal(ai.run('state.setRecap.report.title'),'Set recap');
assert.ok(ai.run('sent.question.length<=500'));
assert.match(ai.run('sent.question'),/180/);
assert.equal(ai.run('sent.context.recentLaneShots.length'),1);
let oldStamp=ai.run('state.setRecap.stamp');ai.run('state.official[1]=190;render()');
assert.notEqual(ai.run('recapStamp()'),oldStamp);
assert.match(ai.el('setRecapResult').textContent,/series and averages are ready/);
ai.run("globalThis.fetch=async()=>({ok:false,status:429})");
await ai.run('requestSetRecap()');
assert.match(ai.el('setRecapStatus').textContent,/minute/);
assert.equal(ai.run('leagueStats().total.games'),33);
console.log('PASS: AI recap payload, persistence, score-change invalidation and provider failure');
})().catch(e=>{console.error(e);process.exitCode=1});

let remembered=boot();
remembered.run("$('coachEndpoint').value='https://example.com/coach';$('coachPasscode').value='fake-test-password';$('saveCoachConnection').click()");
assert.equal(remembered.run('coachRemembered'),true);
assert.equal(remembered.el('coachPasscode').value,'');
let restarted=boot(undefined,undefined,remembered.store);
assert.equal(restarted.run('coachToken'),'fake-test-password');
assert.equal(restarted.run('coachRemembered'),true);
restarted.run("$('saveCoachConnection').click()");
assert.equal(restarted.run('coachToken'),'fake-test-password');
restarted.run("$('rememberCoach').checked=false;$('rememberCoach').onchange()");
assert.equal(restarted.store['bowling-coach-connection-v1'],undefined);
assert.equal(restarted.run('coachToken'),'fake-test-password');
let forgetRestart=boot(undefined,undefined,restarted.store);
assert.equal(forgetRestart.run('coachToken'),'');
restarted.run("$('rememberCoach').checked=true;$('saveCoachConnection').click();$('clearCoachConnection').click()");
assert.equal(restarted.run('coachToken'),'');
assert.equal(restarted.store['bowling-coach-connection-v1'],undefined);
assert.equal(restarted.store['bowling-coach-endpoint'],undefined);
remembered.run("$('coachEndpoint').value='https://different.example/coach';$('saveCoachConnection').click()");
assert.equal(remembered.run('coachToken'),'');
assert.equal(remembered.store['bowling-coach-connection-v1'],undefined);
let wrongHost=boot(undefined,undefined,{'bowling-coach-endpoint':'https://different.example/coach','bowling-coach-connection-v1':JSON.stringify({endpoint:'https://example.com/coach',token:'fake-test-password'})});
assert.equal(wrongHost.run('coachToken'),'');
let brokenStorage=boot();brokenStorage.run("localStorage.setItem=()=>{throw Error('blocked')};$('coachEndpoint').value='https://example.com/coach';$('coachPasscode').value='fake-test-password';$('saveCoachConnection').click()");
assert.equal(brokenStorage.run('coachRemembered'),false);
assert.match(brokenStorage.el('coachConnectionStatus').textContent,/could not save/);
console.log('PASS: remembered coach reload, opt-out, disconnect, endpoint isolation and storage failure');

let targets=boot();
assert.equal(targets.run('seriesThresholds().raise'),559);
assert.equal(targets.run('seriesThresholds().drop'),525);
targets.run('state.official={1:200,2:180};render()');
assert.equal(targets.run('seriesThresholds().raise'),559);
assert.equal(targets.run('seriesThresholds().drop'),525);
for(const [total,expected] of [[525,179],[526,180],[558,180],[559,181]])assert.equal(Math.floor((5414+total)/33),expected);
targets.run('state.official[3]=166;render();startNewSet(true)');
assert.equal(targets.run('seriesThresholds().raise'),556);
assert.equal(targets.run('seriesThresholds().drop'),519);
targets.run('state.leagueEligible=false;render()');
assert.match(targets.el('seriesStrip').innerHTML,/excluded/);
let taps=boot();taps.run('save()');
assert.equal(taps.run('state.shots.length'),0);
assert.equal(taps.el('shotSavedToast').textContent,undefined);
taps.run("save('clear')");
assert.match(taps.el('shotSavedToast').textContent,/Strike saved · Game 1 · Frame 1 · Ball 1/);
taps.run('left=new Set([7]);save()');
assert.match(taps.el('shotSavedToast').textContent,/Shot saved · Game 1 · Frame 2 · Ball 1/);
assert.equal(taps.run('state.shots.length'),2);
console.log('PASS: raise/drop boundaries, stable current-set thresholds, next-set recalculation and successful-save feedback');
