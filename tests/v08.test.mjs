import test from 'node:test'
import assert from 'node:assert/strict'
import {act,advance,createGame,exportSave,hz,restoreGame} from '../src/core/engine.mjs'
import {honors,newHonors,validateHonors,syncHonors,claimHonor,petCalico,setJukebox,recordHeroSpotlight} from '../src/core/honors.mjs'
import {creditReward,transact,walletCash} from '../src/core/finance.mjs'
import {createCards,settleCards} from '../src/core/cards.mjs'
import {createMahjong,settleMahjong} from '../src/core/mahjong.mjs'
import {serveCameo} from '../src/core/cameos.mjs'
import {createFestivalGame} from '../src/core/festival.mjs'
import {SoundEngine} from '../src/audio/soundEngine.mjs'
import {createTutorial,tutorialStep,shouldFreezeForTutorial,advanceTutorial,skipTutorial,
  nextGoalHint,createJuice,onDeliverJuice,onPetJuice,drawTutorialOverlay,drawJuice} from '../src/render/tutorial.mjs'

// 开门交付首单，钉好周伯的小票并进入次晨。g 为首日标题页店铺。
function secondDay(g) {
  act(g,'begin')
  act(g,'open')
  assert.equal(act(g,'deliver','1-1'),false)
  assert.equal(g.honors.stats.servedTotal,0)
  act(g,'start','M')
  advance(g,6*hz)
  act(g,'collect','pot')
  assert.equal(act(g,'deliver','1-1'),true)
  assert.equal(act(g,'deliver','1-1'),false)
  assert.equal(g.honors.stats.servedTotal,1)
  advance(g,144*hz)
  act(g,'next')
  act(g,'pin',true)
  act(g,'buy','none')
}

// 核对初始值、非法字段、重复和越权领取。无参数。
function invalidHonors() {
  const h=newHonors()
  assert.deepEqual(h,{unlocked:[],claimed:[],stats:{servedTotal:0,doudizhuWins:0,mahjongWins:0,
    pets:0,festivalWins:0,maxWealth:0},catPetDay:null,track:'auto'})
  validateHonors(h)
  for (const bad of [null,{stats:null},{stats:{}},{unlocked:'saver'},{unlocked:['bad']},
    {unlocked:['toString']},{unlocked:['saver','saver']},{claimed:['saver']},
    {unlocked:['saver'],claimed:['saver','saver']},{track:'bad'},{track:null},
    {catPetDay:0},{catPetDay:1.5},{catPetDay:3}])
    assert.throws(validateHonors.bind(null,bad===null?null:{...h,...bad},2))
  for (const key of Object.keys(h.stats)) for (const value of [-1,0.5,2**53,'1',NaN])
    assert.throws(validateHonors.bind(null,{...h,stats:{...h.stats,[key]:value}}),/计数/)
  const g=createGame()
  assert.throws(claimHonor.bind(null,g,'saver'),/未解锁/)
  assert.throws(act.bind(null,g,'claimHonor','constructor'),/未知/)
  assert.deepEqual(g,createGame())
}
test('荣誉初始化与严格校验，未解锁不能领赏',invalidHonors)

// 同时达成全部条件，核对顺序、金额、去重和流水隔离。无参数。
function allHonors() {
  const g=createGame(), h=g.honors
  const rewards={first_bag:5,paper_boat:8,dining_open:10,double_shop:15,saver:8,rich_boss:15,
    landlord_win:8,mahjong_win:10,cameo_hero:10,cameo_all:20,nian_slayer:12,cat_friend:6}
  assert.deepEqual(Object.keys(honors),Object.keys(rewards))
  assert.deepEqual(syncHonors(g),[])
  g.boat=true
  g.shop.owned.push('tier2')
  g.cameos.completed.push('shin_action','dora_delivery','ultra_kaiju')
  g.cameos.trophies.push('sticker','doorCharm','spark')
  Object.assign(h.stats,{servedTotal:1,doudizhuWins:1,mahjongWins:1,pets:3,festivalWins:1})
  Object.assign(g.finance,{cashAdjust:120,deposit:30})
  assert.deepEqual(syncHonors(g),Object.keys(rewards))
  assert.deepEqual(g.events,[{kind:'honorWin',newly:Object.keys(rewards),tick:0}])
  assert.deepEqual(syncHonors(g),[])
  assert.equal(g.events.length,1)
  for (const [id,amount] of Object.entries(rewards)) {
    assert.equal(act(g,'claimHonor',id),amount)
    assert.throws(claimHonor.bind(null,g,id),/已领取/)
    const row=g.finance.ledger.at(-1)
    assert.deepEqual([row.kind,row.amount,row.cashAfter],['honor',amount,walletCash(g)])
  }
  assert.deepEqual(h.claimed,Object.keys(rewards))
  assert.equal(walletCash(g),247)
  assert.equal(h.stats.maxWealth,277)
  assert.deepEqual(g.pages,[])
  validateHonors(h)
}
test('十二项按墙面顺序解锁，每项只发一次独立赏金',allHonors)

// 核实每日一笔小费、跨日累计、暂停时领奖和点播存档。无参数。
function calico() {
  const g=createGame()
  assert.deepEqual(petCalico(g),{tipped:true,amount:2,newly:[]})
  assert.deepEqual(act(g,'petCat'),{tipped:false,amount:0,newly:[]})
  assert.deepEqual(g.finance.ledger,[{day:1,kind:'catTip',note:'招财猫小费',amount:2,cashAfter:2}])
  secondDay(g)
  const pages=structuredClone(g.pages)
  assert.deepEqual(act(g,'petCat'),{tipped:true,amount:2,newly:['cat_friend']})
  assert.deepEqual(g.events.slice(-2),[{kind:'meow',tick:0},{kind:'honorWin',tick:0,newly:['cat_friend']}])
  act(g,'setTrack','night')
  act(g,'claimHonor','cat_friend')
  const saved=exportSave(g), loaded=restoreGame(saved)
  assert.equal(exportSave(loaded),saved)
  assert.deepEqual(loaded.events,[])
  assert.equal(loaded.honors.track,'night')
  assert.deepEqual(act(loaded,'petCat'),{tipped:false,amount:0,newly:[]})
  assert.throws(act.bind(null,loaded,'claimHonor','cat_friend'),/已领取/)
  act(loaded,'open')
  act(loaded,'pause')
  act(loaded,'claimHonor','first_bag')
  act(loaded,'setTrack','teahouse')
  assert.equal(loaded.honors.track,'teahouse')
  assert.equal(loaded.finance.cashAdjust,15)
  assert.deepEqual(loaded.pages,pages)
}
test('撸猫每日首回加两文，三次解锁，读档保留小费日、赏金与曲目',calico)

// 检查存折临界值、存息跨线和奖励联动。无参数。
function wealth() {
  const g=createGame()
  transact(g,'borrow',120)
  transact(g,'deposit',29)
  assert.deepEqual(g.honors.unlocked,[])
  transact(g,'deposit',1)
  transact(g,'withdraw',30)
  assert.deepEqual(g.honors.unlocked,['saver'])
  assert.equal(g.honors.stats.maxWealth,120)
  creditReward(g,'pitch_pot',22)
  act(g,'claimHonor','saver')
  assert.deepEqual(g.honors.unlocked,['saver','rich_boss'])
  transact(g,'repay',120)
  assert.equal(g.honors.stats.maxWealth,150)
  const tiny=createGame()
  transact(tiny,'borrow',29)
  transact(tiny,'deposit',29)
  secondDay(tiny)
  assert.deepEqual(tiny.honors.unlocked,['first_bag','saver'])
  const full=createGame()
  creditReward(full,'pitch_pot',148)
  assert.deepEqual(act(full,'petCat').newly,['rich_boss'])
}
test('存款、次晨利息、撸猫和赏金均能越过门槛，取款还债保留纪录',wealth)

// 验证纸船、两次扩建、堂食、外卖、团单与开门快照。无参数。
function shopProgress() {
  const g=createGame()
  secondDay(g)
  act(g,'open')
  g.stock.M=1
  advance(g,96*hz)
  assert.ok(act(g,'deliver','2-9'))
  assert.deepEqual(g.honors.unlocked,['first_bag','paper_boat'])
  advance(g,54*hz)
  act(g,'next')
  act(g,'next')
  creditReward(g,'pitch_pot',200)
  Object.assign(g.draft,{expand:true,table:true,deliveryOpen:true,group:'sanitation'})
  act(g,'confirm')
  assert.ok(g.honors.unlocked.includes('dining_open'))
  assert.ok(!g.honors.unlocked.includes('double_shop'))
  const saved=exportSave(g)
  act(g,'open')
  Object.assign(g.stock,{E:2,M:6,B:4})
  assert.equal(act(g,'serveGroup'),false)
  advance(g,24*hz)
  assert.ok(act(g,'deliver',g.tableOrder.id))
  advance(g,16*hz)
  act(g,'accept',true)
  assert.ok(act(g,'pack'))
  assert.equal(act(g,'handoff'),false)
  advance(g,16*hz)
  assert.ok(act(g,'handoff'))
  assert.equal(act(g,'handoff'),false)
  advance(g,14*hz)
  assert.ok(act(g,'serveGroup'))
  assert.equal(act(g,'serveGroup'),false)
  assert.equal(g.honors.stats.servedTotal,5)
  advance(g,80*hz)
  assert.equal(g.honors.stats.servedTotal,5)
  const replay=structuredClone(g)
  act(replay,'petCat')
  act(replay,'claimHonor','dining_open')
  act(replay,'setTrack','night')
  act(replay,'replayDay')
  assert.equal(exportSave(replay),saved)
  act(g,'next')
  g.draft.expand=true
  act(g,'confirm')
  assert.ok(g.honors.unlocked.includes('double_shop'))
}
test('四种交付仅成功时累计，结账不重复，扩店解锁且重玩还原',shopProgress)

// 通过两种牌桌的结算入口核对胜负、流局与幂等性。无参数。
function parlor() {
  const g=createGame()
  for (const winner of [1,2]) {
    const cards=createCards(g,'practice')
    Object.assign(cards,{phase:'done',landlord:1,winner})
    assert.equal(settleCards(g,cards),0)
    assert.throws(settleCards.bind(null,g,cards),/已结算/)
    assert.equal(g.honors.stats.doudizhuWins,winner===2?1:0)
  }
  for (const winner of [null,1,0]) {
    const tiles=createMahjong(g,'practice')
    Object.assign(tiles,{phase:'done',winner,score:{fan:1}})
    assert.equal(settleMahjong(g,tiles),0)
    assert.throws(settleMahjong.bind(null,g,tiles),/已结算/)
    assert.equal(g.honors.stats.mahjongWins,winner===0?1:0)
  }
  assert.equal(g.finance.ledger.length,0)
  assert.deepEqual(g.honors.unlocked,['landlord_win','mahjong_win'])
  creditReward(g,'pitch_pot',146)
  const cards=createCards(g,'small')
  Object.assign(cards,{phase:'done',landlord:0,winner:0})
  assert.equal(settleCards(g,cards),4)
  assert.equal(g.honors.stats.doudizhuWins,2)
  assert.deepEqual(g.honors.unlocked,['landlord_win','mahjong_win','rich_boss'])
}
test('阵营获胜与胡牌才计胜，练习局零收支也能解锁',parlor)

// 从队首依次结算四个剧情，三件摆件集齐前单独检查徽章。无参数。
function cameos() {
  const g=createGame()
  act(g,'begin')
  act(g,'open')
  advance(g,150*hz)
  for (const visitor of ['shin','dora','dora','ultra']) {
    serveCameo(g.cameos,visitor)
    serveCameo(g.cameos,visitor)
    const story=act(g,'startCameo')
    assert.throws(act.bind(null,g,'completeCameo'),/尚未通关/)
    story.status='won'
    act(g,'completeCameo')
    assert.deepEqual(g.honors.unlocked,visitor==='ultra'?['cameo_hero','cameo_all']:['cameo_hero'])
  }
}
test('首个奇遇通关与集齐三件摆件分别解锁，徽章不充当摆件',cameos)

// 核对庙会普通红包、战败和重复挑战对年兽战绩的影响。无参数。
function festival() {
  const g=createGame()
  transact(g,'borrow',120)
  const crackers=createFestivalGame('firecrackers')
  crackers.phase='done'
  act(g,'settleFestival',crackers)
  for (const [hp,amount] of [[10,0],[0,30],[0,6]]) {
    const battle=createFestivalGame('nian_battle')
    Object.assign(battle,{phase:'done',hp})
    assert.equal(act(g,'settleFestival',battle),amount)
    assert.throws(act.bind(null,g,'settleFestival',battle),/已结算/)
    if (hp) assert.deepEqual(g.honors.unlocked,[])
  }
  assert.equal(g.honors.stats.festivalWins,2)
  assert.deepEqual(g.honors.unlocked,['rich_boss','nian_slayer'])
}
test('年兽胜利才计战绩，同时扫描红包带来的财富变化',festival)

// 校验各版缺字段的存档和显式损坏的荣誉记录。无参数。
function saves() {
  const g=createGame()
  secondDay(g)
  const old=JSON.parse(exportSave(g))
  delete old.honors
  for (const version of [2,3,4,5]) {
    const restored=restoreGame(JSON.stringify({...old,version}))
    assert.deepEqual(restored.honors,g.honors)
    assert.deepEqual(restored.events,[])
  }
  transact(g,'borrow',40)
  transact(g,'deposit',30)
  const cards=createCards(g,'small')
  Object.assign(cards,{phase:'done',landlord:0,winner:0})
  settleCards(g,cards)
  const data=JSON.parse(exportSave(g))
  delete data.honors
  const loaded=restoreGame(JSON.stringify(data))
  assert.deepEqual(loaded.honors.unlocked,['first_bag','saver','landlord_win'])
  assert.equal(loaded.honors.stats.doudizhuWins,1)
  assert.deepEqual(loaded.finance,g.finance)
  for (const honors of [null,{...g.honors,track:'oops'},{...g.honors,catPetDay:3},
    {...g.honors,claimed:['cat_friend']}]) {
    assert.throws(restoreGame.bind(null,JSON.stringify({...data,honors})))
    assert.throws(exportSave.bind(null,{...g,honors}))
  }
}
test('二至六版旧档静默恢复有据可查的进度，坏档拒绝读写',saves)

// 用可控音频时钟收集各声部。无参数。
function audioClock() {
  const s=new SoundEngine(), tones=[], noises=[]
  s.ctx={currentTime:1,state:'running'}
  s.peak=false
  s.frying=false
  s.bgm='音乐'
  s.piano='电钢'
  s.fx='音效'
  s.next=1
  s.beat=0
  // 捕获乐音。args 依次为总线、频率、起点、时长、音量、波形和包络参数。
  s.tone=function(...args) { tones.push(args) }
  // 捕获刷鼓。args 依次为总线、起点、频率、时长、音量和带宽参数。
  s.noise=function(...args) { noises.push(args) }
  return {s,tones,noises}
}

// 检查四曲完整循环、曲速、自动切换和手动点播的时钟连续性。无参数。
function jukebox() {
  const g=createGame(), locked=new SoundEngine()
  locked.setTrack('night')
  locked.setFestival(true)
  assert.equal(locked.ctx,null)
  assert.equal(locked.activeTrack,'night')
  const {s}=audioClock()
  assert.equal(s.activeTrack,'morning')
  s.setFestival(true)
  assert.equal(s.activeTrack,'festival')
  s.setTrack('teahouse')
  s.beat=13
  s.setFestival(false)
  s.setTrack('teahouse')
  assert.equal(s.beat,13)
  s.setTrack('auto')
  assert.deepEqual([s.activeTrack,s.beat,s.next],['morning',0,1.05])
  for (const [mode,bpm] of [['morning',92],['festival',108],['teahouse',96],['night',78]]) {
    setJukebox(g,mode)
    const {s,tones,noises}=audioClock()
    s.setTrack(g.honors.track)
    const start=s.next
    for (let i=0;i<64;i++) {
      s.ctx.currentTime=s.next
      s.update(0,false,false)
    }
    assert.equal(s.beat,64)
    assert.ok(Math.abs(s.next-start-64*30/bpm)<1e-10)
    assert.ok(tones.length>0)
    for (const [out,freq,time] of tones) {
      assert.ok(out==='音乐' || out==='电钢')
      assert.ok(Number.isFinite(time))
      for (const f of [freq].flat()) assert.ok(Number.isFinite(f) && f>0)
    }
    if (mode==='teahouse') {
      assert.equal(noises.length,24)
      assert.ok(tones.some(hasVibrato))
    }
    if (mode==='night') {
      assert.equal(noises.length,0)
      assert.ok(tones[0][1]<100 && tones[2][1]>1000)
    }
  }
  for (const bad of [null,'','toString','rain',['night']]) {
    assert.throws(s.setTrack.bind(s,bad),/曲目/)
    assert.throws(act.bind(null,g,'setTrack',bad),/曲目/)
  }
  assert.equal(s.track,'auto')
  assert.equal(g.honors.track,'night')
}
// 识别带有频率变化的电钢长音。tone 为一次乐音调用的参数列表。
function hasVibrato([out,freq]) { return out==='电钢' && Array.isArray(freq) && freq.length>10 }
test('四曲各跑八小节，自动模式跟随庙会，手动模式不中断',jukebox)

// 核对喵声双波形滑音和解锁编钟的五个基音。无参数。
function cues() {
  const {s,tones}=audioClock()
  s.cue('meow')
  for (const [i,wave] of ['sine','triangle'].entries()) {
    const [out,freq,start,,,type]=tones[i]
    assert.deepEqual([out,freq,start,type],['音效',[680,980,740],1,wave])
  }
  tones.length=0
  s.cue('honorWin')
  for (const [i,n] of [79,81,84,86,91].entries())
    assert.deepEqual(tones[i].slice(0,3),['音效',440*2**((n-69)/12),1+i*0.11])
}
test('喵声混合双段滑音，解锁编钟依序奏出 G5 A5 C6 D6 G6',cues)

// 核对首日护街与连击流水、领取限制、账页隔离及次日读档。无参数。
function spotlight() {
  const g=createGame()
  assert.throws(recordHeroSpotlight.bind(null,g),/不可领取/)
  act(g,'begin')
  act(g,'open')
  advance(g,150*hz)
  const pages=structuredClone(g.pages), cameos=structuredClone(g.cameos), cash=walletCash(g)
  g.miniGame={id:'ultra_kaiju',status:'playing'}
  assert.throws(recordHeroSpotlight.bind(null,g),/尚未通关/)
  g.miniGame.status='won'
  assert.deepEqual(recordHeroSpotlight(g),['cameo_hero'])
  g.miniGame=null
  assert.throws(recordHeroSpotlight.bind(null,g),/不可领取/)
  creditReward(g,'comboTip',2)
  assert.deepEqual(g.finance.ledger,[
    {day:1,kind:'heroBonus',note:'护街红包',amount:20,cashAfter:cash+20},
    {day:1,kind:'comboTip',note:'连击小费',amount:2,cashAfter:cash+22}
  ])
  assert.equal(walletCash(g),cash+22)
  assert.deepEqual(g.pages,pages)
  assert.deepEqual(g.cameos,cameos)
  act(g,'next')
  act(g,'buy','none')
  const restored=restoreGame(exportSave(g))
  assert.equal(restored.honors.heroSpotlight,true)
  assert.deepEqual(restored.finance,g.finance)
  assert.throws(recordHeroSpotlight.bind(null,restored),/不可领取/)
}
test('首日护街只发一次，护街红包与连击小费独立入账并随档保留',spotlight)

// 按引导给出的指令完成真实首日两单，核对关键帧和高亮范围。无参数。
function guidedMorning() {
  const g=createGame(), tut=createTutorial()
  act(g,'begin')
  act(g,'open')
  // 核对只读查询与同步结果。step 为预期步骤，freeze 为冻结标志，rect 为高亮框，click 表示执行该步指令。
  function checkStep(step,freeze,rect,click=false) {
    const current=tutorialStep(g,tut)
    assert.equal(shouldFreezeForTutorial(g,tut),freeze)
    assert.deepEqual(advanceTutorial(g,tut),current)
    assert.deepEqual([tut.step,current.step,current.rect],[step,step,rect])
    if (step!=='done') assert.equal(nextGoalHint(g,tut,0),current.hint)
    if (click) act(g,current.action,current.arg)
  }
  const pot=[320,104,160,110], pan=[160,104,160,110], first=[12,65,108,38]
  checkStep('brew',true,pot,true)
  advance(g,6*hz-1)
  checkStep('waitPot',false,null)
  assert.match(nextGoalHint(g,tut,0),/三花猫.*\+2/)
  act(g,'petCat')
  assert.doesNotMatch(nextGoalHint(g,tut,0),/\+2/)
  advance(g,1)
  checkStep('collectPot',true,pot,true)
  checkStep('serveZhou',true,first,true)
  checkStep('eggPan',false,null)
  advance(g,10*hz)
  checkStep('eggPan',false,[160,104,80,110],true)
  advance(g,4*hz-1)
  checkStep('eggPan',false,null)
  advance(g,1)
  checkStep('eggPan',true,pan,true)
  checkStep('eggPan',false,null)
  advance(g,3*hz)
  checkStep('eggPan',false,pan,true)
  checkStep('eggPan',false,first,true)
  checkStep('done',false,null)
  assert.equal(g.honors.stats.servedTotal,2)
  assert.match(nextGoalHint(g,tut,2),/学会开店/)
  advance(g,5*hz)
  checkStep('done',false,null)
  assert.doesNotMatch(nextGoalHint(g,tut,2),/学会开店/)
}
test('五步聚光灯跟随实际工序，煮浆与摊饼不冻结，翻面等待点击，第二单完成',guidedMorning)

// 检查跳过、已引导和次日开店均不锁时钟，并核对动态提示。无参数。
function skipGuide() {
  const g=createGame(), tut=createTutorial()
  assert.match(nextGoalHint(g,tut,0),/三花猫/)
  assert.match(nextGoalHint(g,tut,0,5000),/庙会/)
  act(g,'toggleFestival')
  assert.match(nextGoalHint(g,tut,0,5000),/茶室/)
  act(g,'begin')
  act(g,'open')
  skipTutorial(tut)
  for (const t of [tut,createTutorial(true)]) {
    assert.equal(advanceTutorial(g,t).step,'done')
    assert.equal(shouldFreezeForTutorial(g,t),false)
    assert.match(nextGoalHint(g,t,0),/小新.*46 秒/)
    assert.match(nextGoalHint(g,t,2),/再快送 1 单/)
  }
  const next=createGame()
  secondDay(next)
  act(next,'open')
  assert.equal(shouldFreezeForTutorial(next,createTutorial()),false)
  assert.match(nextGoalHint(next,tut,0),/第一袋热早饭.*5 文/)
}
test('跳过和老档不再引导，目标条跟随连击、熟客和待领荣誉',skipGuide)

// 精确检查半耐心边界、堂食、无关渠道、三连与六连、超时清零。无参数。
function hotCombo() {
  const juice=createJuice(), order={guest:'周',slot:0,at:0,expires:32}
  const table={table:true,tableId:'乙',at:8,expires:44}
  assert.equal(onDeliverJuice(juice,{kind:'serve',order,tick:16*hz+1},0),0)
  assert.equal(juice.combo,0)
  assert.equal(onDeliverJuice(juice,{kind:'serve',order,tick:16*hz},10),0)
  assert.equal(juice.combo,1)
  assert.deepEqual(juice.particles,[])
  for (const kind of ['serve','leave']) onDeliverJuice(juice,{kind,order:{dueAt:64},tick:20*hz},20)
  assert.equal(juice.combo,1)
  for (let n=2;n<=6;n++) {
    const before=juice.particles.length
    const tip=onDeliverJuice(juice,{kind:'serve',order:table,tick:26*hz},100*n)
    assert.equal(juice.combo,n)
    assert.equal(tip,n===3 || n===6?2:0)
    const [praise,...coins]=juice.particles.slice(before)
    assert.deepEqual([praise.kind,praise.amount,praise.x],['praise',tip,182])
    assert.ok(coins.length>=3 && coins.length<=5)
    for (const coin of coins) assert.equal(coin.kind,'coin')
  }
  assert.equal(onDeliverJuice(juice,{kind:'leave',order,tick:32*hz},800),0)
  assert.equal(juice.combo,0)
}
test('街坊和堂食半耐心计连击，每三单发两文，外卖不参与，超时清零',hotCombo)

// 用记录画笔核对提示、爱心、飞钱与过期清理。无参数。
function overlayEffects() {
  const g=createGame(), juice=createJuice(), text=[], boxes=[]
  // 记录画笔调用参数。args 为当前画笔操作的全部参数。
  function capture(...args) { boxes.push(args) }
  // 记录绘制文案。str 为画布上的字符串。
  function write(str) { text.push(str) }
  const ctx={canvas:{width:960,height:540},save:capture,restore:capture,setTransform:capture,fillRect:capture,fillText:write}
  act(g,'begin')
  act(g,'open')
  drawTutorialOverlay(ctx,g,createTutorial(),0,0)
  assert.deepEqual(boxes[1],[2,0,0,2,0,0])
  assert.deepEqual(boxes[3],[0,104,320,110])
  assert.ok(text.includes('第 1 步：菜包刚备好啦！先点这里煮一锅热豆浆'))
  onPetJuice(juice,40,48,true,0)
  assert.equal(juice.particles.length,3)
  for (const heart of juice.particles) assert.equal(heart.kind,'heart')
  const event={kind:'serve',tick:0,order:{guest:'周',slot:0,at:0,expires:32}}
  for (let i=0;i<3;i++) onDeliverJuice(juice,event,0)
  drawJuice(ctx,juice,200)
  assert.ok(text.includes('+2 文招财小费！'))
  assert.ok(text.includes('🔥 热乎连击 ×3！'))
  assert.ok(text.includes('+2 文连击小费！'))
  drawJuice(ctx,juice,2000)
  assert.deepEqual(juice,{combo:3,particles:[]})
  text.length=0
  onPetJuice(juice,40,48,false,2000)
  drawJuice(ctx,juice,2200)
  assert.deepEqual(text,[])
}
test('画布展示引导、连击与首次撸猫小费，粒子过期后保留连击',overlayEffects)
