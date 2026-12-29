import test from 'node:test'
import assert from 'node:assert/strict'
import {act,advance,createGame,exportSave,hz,restoreGame} from '../src/core/engine.mjs'
import {guests,recipes} from '../src/core/config.mjs'
import {advanceMiniGame,cameoAt,createMiniGame,miniInput,newCameos,stories,visitors} from '../src/core/cameos.mjs'
import {SoundEngine} from '../src/audio/soundEngine.mjs'

// 开店并实做两张饼和两杯浆，按指定秒数交付。g 为晨前店铺，times 为交付时刻列表。
function trade(g,times) {
  act(g,'open')
  act(g,'start','M')
  for (let i=0;i<2;i++) {
    act(g,'start','E')
    advance(g,4*hz)
    act(g,'flip','pan')
    advance(g,3*hz)
    act(g,'collect','pan')
    if (!i) act(g,'collect','pot')
  }
  for (const at of times) {
    advance(g,at*hz-g.tick)
    const o=g.orders.at(-1), row=g.schedule[g.orders.length-1]
    assert.equal(o.at,at)
    assert.equal(o.expires,at+guests[row.guest].patience)
    assert.deepEqual(o.dishes,row.dishes)
    assert.ok(!Object.hasOwn(row,'cameo'))
    assert.ok(act(g,'deliver',o.id))
    let price=0
    for (const dish of row.dishes) price+=recipes[dish].price
    assert.equal(o.paid,price)
    assert.equal(o.cameoLine,visitors[o.cameo].lines[(g.day-1)%2])
    assert.equal(act(g,'deliver',o.id),false)
  }
  advance(g,150*hz-g.tick)
}

// 从新店经营到第二日晚间账页。无参数。
function secondNight() {
  const g=createGame()
  assert.deepEqual(g.cameos,newCameos())
  act(g,'begin')
  trade(g,[46,54,62])
  assert.deepEqual(g.cameos.affection,{shin:1,dora:1,ultra:1})
  assert.deepEqual(g.cameos.pendingQueue,[])
  assert.deepEqual([g.orders[3].cameo,g.orders[4].cameo,g.orders[5].cameo],['shin','dora','ultra'])
  act(g,'next')
  act(g,'buy','none')
  trade(g,[32,46,54])
  return g
}

// 验证排期、原单、首次门槛、跨晚保留和第四日进阶。无参数。
function schedule() {
  const g=secondNight(), queue=['dora_delivery','shin_action','ultra_kaiju']
  assert.deepEqual(g.cameos.affection,{shin:2,dora:2,ultra:2})
  assert.deepEqual(g.cameos.unlocked,queue)
  assert.deepEqual(g.cameos.pendingQueue,queue)
  assert.equal(g.shop.hearts,0)
  assert.deepEqual([g.pages[0].income,g.pages[1].income],[19,23])
  const unlocks=[]
  for (const e of g.events) if (e.kind==='cameoUnlock') unlocks.push(e.story)
  assert.deepEqual(unlocks,queue)
  assert.equal(cameoAt(3,{at:32,table:true}),null)
  assert.equal(cameoAt(3,{at:62}),null)
  assert.equal(act(g,'next'),'dora_delivery')
  act(g,'next')
  for (const day of [3,4]) {
    act(g,'confirm')
    assert.equal(g.day,day)
    trade(g,[32,46,54])
    if (day===3) {
      assert.deepEqual(g.cameos.pendingQueue,queue)
      act(g,'next')
    }
  }
  assert.deepEqual(g.cameos.pendingQueue,[...queue,'dora_cloud'])
  assert.equal(g.cameos.affection.dora,4)
}

// 验证缺货、超时和非指定街坊不赠好感。无参数。
function missed() {
  const g=createGame()
  act(g,'begin')
  act(g,'open')
  assert.ok(!Object.hasOwn(g.orders[0],'cameo'))
  advance(g,54*hz)
  assert.equal(act(g,'deliver','1-5'),false)
  assert.throws(act.bind(null,g,'startCameo'),/队首/)
  advance(g,96*hz)
  assert.deepEqual(g.cameos,{...newCameos(),introSeen:true})
}

// 通过引擎发出一次玩法操作。g 为店铺，action 为操作名，arg 为操作参数。
function input(g,action,arg) { return act(g,'cameoInput',{action,arg}) }

// 保持在航线中段，检查气泡加速和终点。g 为正在送餐的店铺。
function flight(g) {
  for (let i=0;i<18 && g.miniGame.status==='playing';i++) {
    input(g,'hold',true)
    advance(g,20)
    input(g,'hold',false)
    advance(g,40)
  }
  assert.equal(g.miniGame.status,'won')
  assert.ok(g.miniGame.tick<18*hz)
  assert.equal(g.miniGame.shield,3)
}

// 验证撞云失败、重试、重玩不重发奖励和营业冻结。无参数。
function delivery() {
  const g=secondNight(), pages=structuredClone(g.pages)
  assert.throws(act.bind(null,g,'startCameo','shin_action'),/队首/)
  act(g,'startCameo')
  assert.throws(act.bind(null,g,'completeCameo'),/尚未通关/)
  assert.throws(act.bind(null,g,'next'),/禁止/)
  advance(g,18*hz)
  assert.equal(g.miniGame.status,'lost')
  assert.equal(g.miniGame.shield,0)
  act(g,'retryCameo')
  flight(g)
  assert.throws(act.bind(null,g,'completeCameo','shin_action'),/编号不符/)
  assert.equal(act(g,'completeCameo'),'doorCharm')
  assert.deepEqual(g.cameos.completed,['dora_delivery'])
  assert.deepEqual(g.cameos.pendingQueue,['shin_action','ultra_kaiju'])
  assert.deepEqual(g.pages,pages)
  act(g,'next')
  act(g,'next')
  act(g,'confirm')
  const saved=exportSave(g), restored=restoreGame(saved)
  assert.deepEqual(restored.cameos,g.cameos)
  assert.equal(exportSave(restored),saved)
  act(restored,'open')
  act(restored,'pause')
  assert.throws(act.bind(null,restored,'replayCameo','shin_action'),/已通关/)
  act(restored,'replayCameo','dora_delivery')
  flight(restored)
  assert.equal(act(restored,'completeCameo'),null)
  assert.deepEqual([restored.tick,restored.paused],[0,true])
  assert.deepEqual(restored.cameos,g.cameos)
}

// 验证接物、青椒清能量、光波清屏和八分结算。无参数。
function action() {
  const m=createMiniGame('shin_action')
  assert.throws(miniInput.bind(null,m,'lane',3),/参数/)
  assert.equal(miniInput(m,'wave'),false)
  advanceMiniGame(m,75)
  assert.equal(m.energy,1)
  advanceMiniGame(m,60)
  assert.equal(m.energy,0)
  advanceMiniGame(m,18*hz)
  assert.deepEqual([m.tick,m.status],[18*hz,'lost'])
  const g=secondNight()
  act(g,'startCameo')
  flight(g)
  act(g,'completeCameo')
  const play=act(g,'startCameo')
  for (const lane of [1,0,2,1,2,0]) {
    input(g,'lane',lane)
    advance(g,play.tick===0?75:60)
    if (play.score===3) {
      assert.equal(play.drops.length,2)
      assert.ok(input(g,'wave'))
      assert.deepEqual([play.score,play.energy,play.drops.length],[5,0,1])
      assert.equal(g.events.at(-1).kind,'actionWave')
    }
  }
  assert.equal(play.score,8)
  assert.equal(act(g,'completeCameo'),'sticker')
  assert.deepEqual(g.cameos.trophies,['doorCharm','sticker'])
}

// 验证云端接餐的错餐、最后一帧成功、超时及徽章归属。无参数。
function cloud() {
  const m=createMiniGame('dora_cloud')
  assert.equal(miniInput(m,'serve','M'),false)
  assert.equal(m.served,0)
  advanceMiniGame(m,15*hz-1)
  const late=structuredClone(m)
  advanceMiniGame(late,1)
  assert.equal(late.status,'lost')
  assert.throws(miniInput.bind(null,late,'serve','B'),/已结束/)
  for (const dish of 'BMEMBE') assert.ok(miniInput(m,'serve',dish))
  assert.deepEqual([m.status,m.served,m.demand],['won',6,null])
  assert.equal(stories[m.id].badge,'四次元徽章')
  assert.equal(stories[m.id].trophy,null)
  assert.throws(advanceMiniGame.bind(null,m,-1),/帧数/)
  assert.throws(createMiniGame.bind(null,'unknown'),/未知/)
}

// 只接蓝胖子的订单，实跑两次解锁并核对徽章存档。无参数。
function badge() {
  const g=createGame()
  act(g,'begin')
  for (let day=1;day<=4;day++) {
    trade(g,[day===1?54:32])
    act(g,'next')
    if (day===1) {
      act(g,'buy','none')
      continue
    }
    if (day===2) {
      act(g,'startCameo')
      flight(g)
      act(g,'completeCameo')
      act(g,'next')
    }
    if (day===4) {
      assert.equal(act(g,'startCameo').id,'dora_cloud')
      for (const dish of 'BMEMBE') assert.ok(input(g,'serve',dish))
      assert.equal(act(g,'completeCameo'),null)
    }
    if (g.tomorrow.eventId!=='plain') act(g,'chooseEvent','steady')
    act(g,'confirm')
  }
  const c=restoreGame(exportSave(g)).cameos
  assert.deepEqual(c.completed,['dora_delivery','dora_cloud'])
  assert.deepEqual(c.pendingQueue,[])
  assert.deepEqual(c.trophies,['doorCharm'])
}

// 验证变身起计、格挡窗口、两次推进、充能和必杀时限。无参数。
function battle() {
  const g=createGame()
  act(g,'begin')
  for (let i=0;i<2;i++) {
    trade(g,[62-i*8])
    if (!i) { act(g,'next'); act(g,'buy','none') }
  }
  const m=act(g,'startCameo')
  advance(g,10*hz)
  assert.equal(m.tick,0)
  input(g,'transform')
  assert.equal(g.events.at(-1).kind,'henshin')
  const missed=structuredClone(m)
  advanceMiniGame(missed,8*hz)
  assert.equal(missed.status,'lost')
  for (let i=0;i<2;i++) {
    advance(g,123)
    assert.equal(input(g,'block'),false)
    advance(g,1)
    assert.equal(input(g,'block'),true)
    assert.equal(input(g,'block'),false)
    advance(g,36)
  }
  advance(g,160)
  assert.deepEqual([m.phase,m.shield,m.blocks],['charge',2,2])
  assert.equal(g.events.at(-1).kind,'timerBeep')
  const slow=structuredClone(m)
  advanceMiniGame(slow,7*hz)
  assert.equal(slow.status,'lost')
  assert.throws(input.bind(null,g,'beam'),/阶段/)
  for (let i=0;i<20;i++) input(g,'charge')
  assert.deepEqual([m.phase,m.energy],['beam',100])
  const late=structuredClone(m)
  advanceMiniGame(late,17*hz)
  assert.equal(late.status,'lost')
  input(g,'beam')
  assert.equal(g.events.at(-1).kind,'beam')
  assert.equal(act(g,'completeCameo'),'spark')
  assert.deepEqual(g.cameos.trophies,['spark'])
}

// 验证退出保留队首、重玩整日撤回好感与摆件及新旧档校验。无参数。
function saves() {
  const g=secondNight()
  act(g,'startCameo')
  act(g,'exitCameo')
  assert.equal(act(g,'next'),'dora_delivery')
  act(g,'next')
  act(g,'confirm')
  const saved=exportSave(g)
  trade(g,[32,46,54])
  act(g,'startCameo')
  flight(g)
  act(g,'completeCameo')
  act(g,'replayDay')
  assert.equal(exportSave(g),saved)
  const old=JSON.parse(saved)
  assert.equal(old.version,5)
  delete old.cameos
  assert.throws(restoreGame.bind(null,JSON.stringify(old)),/奇遇/)
  old.version=4
  assert.deepEqual(restoreGame(JSON.stringify(old)),{...g,cameos:newCameos()})
  for (const patch of [{introSeen:1},{affection:{shin:2,dora:-1,ultra:2}},
    {pendingQueue:[]},{completed:['shin_action']},{trophies:['spark']},
    {unlocked:['missing']},{pendingQueue:['dora_delivery','dora_delivery']}]) {
    const bad=JSON.parse(saved)
    Object.assign(bad.cameos,patch)
    assert.throws(restoreGame.bind(null,JSON.stringify(bad)),/奇遇/)
  }
}

// 验证十个提示音的声源数量、时序、总线和晚安音高。无参数。
function sounds() {
  const s=new SoundEngine(), tones=[], noises=[]
  s.ctx={currentTime:2}
  s.fx={}
  // 记录乐音。out 为总线，freq 为音高或滑音列，t 为起点，len 为时长，v 为峰值。
  s.tone=function(out,freq,t,len,v) {
    assert.equal(out,s.fx)
    assert.ok(t>=2 && len>0 && v>0)
    tones.push({freq,t})
  }
  // 记录噪声。out 为总线，t 为起点，freq 为中心频率，len 为时长，v 为峰值。
  s.noise=function(out,t,freq,len,v) {
    assert.equal(out,s.fx)
    assert.ok(t>=2 && freq>0 && len>0 && v>0)
    noises.push(t)
  }
  for (const [kind,count,hiss] of [['shutterPull',1,1],['shutterDown',12,11],['lullaby',4,0],
    ['henshin',5,0],['timerBeep',2,0],['beam',1,7],['block',3,1],['copter',6,6],
    ['actionWave',4,0],['cameoUnlock',4,0]]) {
    tones.length=noises.length=0
    s.cue(kind)
    assert.deepEqual([tones.length,noises.length],[count,hiss],kind)
    if (kind==='lullaby') for (const [i,n] of [76,72,74,67].entries())
      assert.deepEqual(tones[i],{freq:440*2**((n-69)/12),t:2+i*0.38})
  }
  assert.throws(s.cue.bind(s,'unknown'),/未知声音/)
}

test('四日彩蛋排期、原票结算与两级好感队列',schedule)
test('缺货、漏单和普通客不加好感',missed)
test('飞行重试、队首结算与图鉴重玩',delivery)
test('接物、青椒与光波',action)
test('云端传餐和徽章',cloud)
test('蓝胖子两级剧情通关存档，徽章不占摆件位',badge)
test('三波格挡、蓄力和光线',battle)
test('退出、重玩整日、旧档迁移与坏档拒绝',saves)
test('卷帘门、晚安、战斗和奇遇十种音效',sounds)
