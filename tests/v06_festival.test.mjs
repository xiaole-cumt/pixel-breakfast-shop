import test from 'node:test'
import assert from 'node:assert/strict'
import {act,advance,createGame,exportSave,hz,restoreGame} from '../src/core/engine.mjs'
import {walletCash} from '../src/core/finance.mjs'
import {blessings,plaqueName,riddles,createFestivalGame,festivalInput,advanceFestival} from '../src/core/festival.mjs'
import {SoundEngine} from '../src/audio/soundEngine.mjs'

// 空店营业到次晨，保持账页和日序一致。g 为首日标题页的店铺。
function secondDay(g) {
  act(g,'begin')
  act(g,'open')
  advance(g,150*hz)
  act(g,'next')
  act(g,'buy','none')
}

// 验证标题开关、街坊祝福和关停后的结算限制。无参数。
function festivalMode() {
  const g=createGame(), m=createFestivalGame('firecrackers')
  assert.deepEqual(g.festival,{enabled:true,nianWinDay:0,plaque:false})
  assert.equal(Object.keys(blessings).length,7)
  for (const guest of Object.values(blessings)) assert.ok(guest.name && guest.line)
  assert.throws(act.bind(null,g,'settleFestival',m),/未结束/)
  advanceFestival(m,15*hz)
  assert.equal(act(g,'toggleFestival'),false)
  assert.throws(act.bind(null,g,'settleFestival',m),/关闭/)
  assert.equal(m.settled,false)
  assert.equal(walletCash(g),0)
  assert.equal(act(g,'toggleFestival'),true)
  assert.equal(act(g,'settleFestival',m),6)
  assert.throws(act.bind(null,g,'settleFestival',m),/已结算/)
  assert.equal(walletCash(g),6)
}
test('过大年默认开启，关闭不发红包，重开只结算一次',festivalMode)

// 按冷却投掷七枚炮仗，打断第一次蓄力后用礼花收尾。无参数。
function winBattle() {
  const m=createFestivalGame('nian_battle')
  assert.equal(festivalInput(m,'gong'),'gong')
  assert.deepEqual([m.hp,m.energy,m.stunUntil],[100,0,0])
  assert.throws(festivalInput.bind(null,m,'firework'),/能量不足/)
  for (let i=0;i<5;i++) {
    assert.equal(festivalInput(m,'firecracker'),'firecracker')
    assert.throws(festivalInput.bind(null,m,'firecracker'),/冷却/)
    advanceFestival(m,0.6*hz)
  }
  assert.deepEqual([m.charging,m.hp,m.energy],[true,60,60])
  assert.equal(festivalInput(m,'gong'),'gong')
  assert.deepEqual([m.charging,m.hp,m.energy,m.stunUntil],[false,46,85,5*hz])
  festivalInput(m,'firecracker')
  advanceFestival(m,0.6*hz)
  assert.equal(m.pounces,0)
  festivalInput(m,'firecracker')
  assert.deepEqual([m.hp,m.energy],[30,100])
  assert.equal(festivalInput(m,'firework'),'firework')
  assert.deepEqual([m.hp,m.energy,m.phase],[0,0,'done'])
  return m
}

// 检查超时、每日首胜、重玩与次日重新计奖。无参数。
function battleRewards() {
  const g=createGame(), lost=createFestivalGame('nian_battle')
  advanceFestival(lost,31*hz)
  assert.deepEqual([lost.tick,lost.pounces],[30*hz,8])
  assert.equal(act(g,'settleFestival',lost),0)
  assert.equal(g.finance.ledger.length,0)
  assert.equal(g.festival.plaque,false)
  assert.equal(act(g,'settleFestival',winBattle()),30)
  assert.equal(plaqueName,'年兽退散')
  assert.deepEqual(g.festival,{enabled:true,nianWinDay:1,plaque:true})
  assert.equal(act(g,'settleFestival',winBattle()),6)
  assert.equal(walletCash(g),36)
  assert.deepEqual(g.finance.ledger[1],{day:1,kind:'nian_battle',amount:6,note:'年兽赏金',cashAfter:36})
  secondDay(g)
  assert.equal(g.festival.plaque,true)
  const pages=structuredClone(g.pages)
  assert.equal(act(g,'settleFestival',winBattle()),30)
  const restored=restoreGame(exportSave(g))
  assert.deepEqual(restored.festival,{enabled:true,nianWinDay:2,plaque:true})
  assert.equal(act(restored,'settleFestival',winBattle()),6)
  assert.deepEqual(restored.pages,pages)
  assert.equal(restored.finance.cashAdjust,72)
}
test('年兽战验证炮仗、震晕、满能礼花、解锁匾和跨日首胜，读档不重复领赏',battleRewards)

// 验证引信间隔、连击中断、压轴礼花与超时奖励。无参数。
function crackers() {
  const g=createGame(), m=createFestivalGame('firecrackers')
  for (let i=0;i<15;i++) {
    assert.equal(festivalInput(m,'light'),i<12?'firecracker':'firework')
    if (i===0) assert.throws(festivalInput.bind(null,m,'light'),/引信/)
    advanceFestival(m,0.2*hz)
  }
  assert.equal(m.best,15)
  assert.equal(act(g,'settleFestival',m),15)
  assert.throws(festivalInput.bind(null,m,'light'),/已结束/)
  const short=createFestivalGame('firecrackers')
  for (let i=0;i<5;i++) {
    festivalInput(short,'light')
    advanceFestival(short,0.2*hz)
  }
  advanceFestival(short,1.2*hz)
  festivalInput(short,'light')
  assert.deepEqual([short.combo,short.best],[1,5])
  advanceFestival(short,15*hz)
  assert.equal(short.tick,15*hz)
  assert.equal(act(g,'settleFestival',short),9)
}
test('放炮仗连点十二节加三枚礼花，断连超时按最佳连击计奖',crackers)

// 检查灯谜题库、无重复抽题、答错与全对加奖。无参数。
function lanterns() {
  const g=createGame(), clues=new Set()
  for (const q of riddles) {
    clues.add(q.clue)
    assert.equal(new Set(q.options).size,4)
    assert.ok(q.options[q.answer])
  }
  assert.equal(riddles.length,15)
  assert.equal(clues.size,15)
  const seen=new Set()
  for (let seed=0;seed<32;seed++) {
    const {questions}=createFestivalGame('lantern_riddles',seed)
    assert.equal(questions.length,5)
    assert.equal(new Set(questions).size,5)
    for (const q of questions) seen.add(q.clue)
  }
  assert.deepEqual(seen,clues)
  for (const [correct,amount] of [[0,0],[3,9],[5,20]]) {
    const m=createFestivalGame('lantern_riddles',correct)
    assert.throws(festivalInput.bind(null,m,'answer',4),/参数/)
    for (const [i,q] of m.questions.entries()) {
      const hit=i<correct
      assert.equal(festivalInput(m,'answer',hit?q.answer:(q.answer+1)%4),hit?'riddleWin':null)
    }
    assert.equal(m.correct,correct)
    assert.equal(act(g,'settleFestival',m),amount)
  }
  assert.equal(walletCash(g),29)
}
test('十五道灯谜每轮抽五道不重复，每题三文，全对另奖五文',lanterns)

// 按摆锤周期选择落点，检查飞行、音效和两档奖励。无参数。
function pitch() {
  const g=createGame()
  for (const [points,amount] of [[[2,1,0,2,0,0],12],[[0,1,2,0,0,0],4]]) {
    const m=createFestivalGame('pitch_pot')
    for (const [i,p] of points.entries()) {
      const frame=i*2*hz+[0,24,30][p]
      advanceFestival(m,frame-m.tick)
      festivalInput(m,'throw')
      assert.throws(festivalInput.bind(null,m,'throw'),/尚未落地/)
      advanceFestival(m,16)
      assert.ok(m.arrow.height>0.99)
      assert.equal(advanceFestival(m,17),p?'pitchHit':null)
      assert.equal(m.arrow,null)
    }
    assert.deepEqual(m.shots,points)
    assert.equal(act(g,'settleFestival',m),amount)
  }
  assert.equal(walletCash(g),16)
}
test('投壶六箭按出手位置得零至两分，满五分得十二文，否则按命中数计奖',pitch)

// 检查开关存取、旧档迁移、坏档拒绝和重玩时的同步回退。无参数。
function saves() {
  const g=createGame()
  act(g,'toggleFestival')
  secondDay(g)
  const saved=exportSave(g), old=JSON.parse(saved)
  assert.equal(restoreGame(saved).festival.enabled,false)
  delete old.festival
  for (const version of [2,3,4,5,6]) {
    const data={...old,version}
    if (version===6) data.finance=g.finance
    assert.deepEqual(restoreGame(JSON.stringify(data)).festival,createGame().festival)
  }
  for (const festival of [null,{...g.festival,enabled:0},{...g.festival,nianWinDay:1},
    {...g.festival,nianWinDay:3,plaque:true}]) {
    assert.throws(restoreGame.bind(null,JSON.stringify({...old,festival})),/新春存档/)
    assert.throws(exportSave.bind(null,{...g,festival}),/新春存档/)
  }
  const shop=restoreGame(JSON.stringify(old))
  act(shop,'open')
  advance(shop,150*hz)
  act(shop,'next')
  act(shop,'next')
  act(shop,'confirm')
  const morning=exportSave(shop)
  act(shop,'open')
  advance(shop,150*hz)
  act(shop,'settleFestival',winBattle())
  act(shop,'replayDay')
  assert.equal(exportSave(shop),morning)
}
test('兼容缺少新春字段的二至六版存档，拒绝损坏数据，重玩同步回退首胜与红包',saves)
