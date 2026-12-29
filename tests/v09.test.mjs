import test from 'node:test'
import assert from 'node:assert/strict'
import {act,advance,createGame,exportSave,hz,restoreGame} from '../src/core/engine.mjs'
import {walletCash} from '../src/core/finance.mjs'
import {createNightMarket,advanceNight,nightAction,settleNightMarket,nightGuests} from '../src/core/nightMarket.mjs'
import {SoundEngine} from '../src/audio/soundEngine.mjs'

// 检查首单、三票位轮换、耐心边界与大步推进的一致性。无参数。
function schedule() {
  const m=createNightMarket(), batch=createNightMarket()
  assert.equal(m.limit,3600)
  assert.equal(m.slots.length,3)
  assert.equal(m.slots[0].guest,'dagu')
  const guests=new Set(), dishes=new Set()
  for (const [i,at] of [0,7,14,21,28,36,44,51].entries()) {
    if (i) {
      advanceNight(m,at*hz-m.tick-1)
      assert.equal(m.orders.length,i)
      advanceNight(m,1)
    }
    const order=m.orders[i]
    assert.equal(order.at,at)
    assert.equal(order.expires,at+20)
    assert.equal(m.slots[order.slot],order)
    assert.ok(nightGuests[order.guest].line)
    guests.add(order.guest)
    dishes.add(order.dish)
    if (at===14) {
      advanceNight(m,6*hz-1)
      assert.equal(m.slots.filter(Boolean).length,3)
      advanceNight(m,1)
      assert.equal(m.orders[0].status,'left')
      assert.equal(m.slots[0],null)
    }
  }
  assert.deepEqual(guests,new Set(['dagu','dora','hiroshi','tang','south','north']))
  assert.deepEqual(dishes,new Set(['K','W','TS','TX']))
  advanceNight(m,9*hz-1)
  assert.equal(m.phase,'play')
  advanceNight(m,1)
  assert.deepEqual([m.tick,m.phase,m.orders.length],[3600,'done',8])
  assert.deepEqual(m.slots,[null,null,null])
  advanceNight(batch,5000)
  assert.deepEqual(batch,m)
}
test('夜市六客八单按秒挂票，三个位轮用，满二十秒离开，第 3600 帧收摊',schedule)

// 验证手动撒孜然的两个计时起点与重复操作限制。无参数。
function grill() {
  const m=createNightMarket()
  nightAction(m,'start','K')
  assert.equal(m.events.at(-1).kind,'sizzleGrill')
  advanceNight(m,179)
  assert.throws(nightAction.bind(null,m,'flip','grill'),/孜然/)
  advanceNight(m,1)
  assert.equal(m.stations.grill.phase,'flip')
  advanceNight(m,137)
  assert.throws(nightAction.bind(null,m,'collect','grill'),/尚未出餐/)
  nightAction(m,'flip','grill')
  assert.equal(m.events.at(-1).kind,'sizzleGrill')
  assert.throws(nightAction.bind(null,m,'flip','grill'),/孜然/)
  advanceNight(m,119)
  assert.equal(m.stations.grill.phase,'heat')
  advanceNight(m,1)
  assert.equal(m.stations.grill.phase,'ready')
  nightAction(m,'collect','grill')
  assert.throws(nightAction.bind(null,m,'collect','grill'),/尚未出餐/)
  assert.equal(nightAction(m,'deliver',1),true)
  assert.equal(nightAction(m,'deliver',1),false)
  assert.deepEqual([m.cost,m.income,m.stock.K],[3,8,0])
}
test('烤串满三秒等待撒孜然，撒后再烤两秒，成本三文只卖一次八文',grill)

// 检查并行加热、共用木桶、缺货及旧票号重用风险。无参数。
function stations() {
  const m=createNightMarket()
  nightAction(m,'start','W')
  nightAction(m,'start','TS')
  nightAction(m,'start','K')
  assert.throws(nightAction.bind(null,m,'start','TX'),/占用/)
  assert.equal(m.cost,7)
  advanceNight(m,239)
  assert.throws(nightAction.bind(null,m,'collect','soup'),/尚未出餐/)
  advanceNight(m,1)
  nightAction(m,'collect','soup')
  assert.equal(m.events.at(-1).kind,'brothLadle')
  assert.equal(m.stock.W,1)
  assert.equal(nightAction(m,'deliver',1),false)
  assert.equal(m.slots[0].status,'waiting')
  advanceNight(m,3*hz)
  assert.equal(nightAction(m,'deliver',2),true)
  assert.deepEqual([m.income,m.stock.W],[7,0])
  nightAction(m,'flip','grill')
  advanceNight(m,14*hz)
  nightAction(m,'collect','grill')
  assert.equal(m.slots[0].id,4)
  assert.equal(nightAction(m,'deliver',1),false)
  assert.equal(m.stock.K,1)
  assert.equal(m.slots[0].status,'waiting')
}
test('三工位同时开工，甜咸互斥，馄饨四秒一碗，过期票不能扣货',stations)

// 做好一碗豆腐脑并检查入库边界。m 为夜摊，dish 为甜或咸菜号。
function scoop(m,dish) {
  nightAction(m,'start',dish)
  advanceNight(m,119)
  assert.equal(m.stations.tofu.phase,'heat')
  advanceNight(m,1)
  nightAction(m,'collect','tofu')
  assert.equal(m.events.at(-1).kind,'brothLadle')
}

// 两种口味同时有货时，各取客人所点并核对欢呼和打赏。无参数。
function matched() {
  const m=createNightMarket()
  scoop(m,'TX')
  scoop(m,'TS')
  advanceNight(m,10*hz)
  assert.equal(nightAction(m,'deliver',3),true)
  assert.deepEqual([m.stock.TS,m.stock.TX,m.income],[0,1,9])
  assert.match(m.events.at(-1).order.line,/甜豆腐脑.*加赏 3 文/)
  scoop(m,'TS')
  advanceNight(m,5*hz)
  assert.equal(nightAction(m,'deliver',4),true)
  assert.match(m.events.at(-1).order.line,/咸卤香菜.*懂行/)
  assert.deepEqual([m.stock.TS,m.stock.TX,m.income],[1,0,18])
  assert.deepEqual([m.matchedTofu,m.wrongTofu,m.cost],[2,0,6])
  for (const order of m.orders.slice(2)) {
    assert.equal(order.actual,order.dish)
    assert.equal(order.tip,3)
  }
}
test('两味齐备优先对味，甜咸各收六文并各获三文知音打赏',matched)

// 检查缺货保票、双向给反、实际扣货与实收净额。无参数。
function wrong() {
  const m=createNightMarket()
  advanceNight(m,14*hz)
  assert.equal(nightAction(m,'deliver',3),false)
  assert.equal(m.events.at(-1).kind,'lack')
  scoop(m,'TX')
  assert.equal(nightAction(m,'deliver',3),true)
  assert.match(m.events.at(-1).order.line,/异端.*咸的/)
  assert.deepEqual([m.stock.TX,m.income],[0,6])
  scoop(m,'TS')
  advanceNight(m,3*hz)
  assert.equal(nightAction(m,'deliver',4),true)
  assert.match(m.events.at(-1).order.line,/救命.*放糖/)
  assert.deepEqual([m.stock.TS,m.income],[0,12])
  assert.deepEqual([m.matchedTofu,m.wrongTofu],[0,2])
  nightAction(m,'close')
  assert.equal(settleNightMarket(createGame(),m),8)
}
test('甜咸给反分别吐槽，仍收原价，不罚钱也不打赏',wrong)

// 按每位客人的菜号现场制作，核对整局流水与存读档。无参数。
function fullNight() {
  const g=createGame(), m=createNightMarket()
  act(g,'begin')
  act(g,'open')
  advance(g,150*hz)
  const before=structuredClone(g), cashAfter=walletCash(g)+48
  for (const at of [0,7,14,21,28,36,44,51]) {
    advanceNight(m,at*hz-m.tick)
    const {dish,id}=m.orders.at(-1)
    if (dish==='K') {
      nightAction(m,'start','K')
      advanceNight(m,3*hz)
      nightAction(m,'flip','grill')
      advanceNight(m,2*hz)
      nightAction(m,'collect','grill')
    } else if (dish==='W') {
      nightAction(m,'start','W')
      advanceNight(m,4*hz)
      nightAction(m,'collect','soup')
    } else scoop(m,dish)
    assert.equal(nightAction(m,'deliver',id),true)
  }
  advanceNight(m,60*hz-m.tick)
  assert.deepEqual([m.income,m.cost,m.net,m.matchedTofu],[66,18,48,4])
  assert.equal(settleNightMarket(g,m),48)
  assert.throws(settleNightMarket.bind(null,g,m),/已结算/)
  assert.equal(walletCash(g),cashAfter)
  assert.deepEqual(g.finance.ledger,[{day:1,kind:'nightMarket',note:'深夜宵夜盈利',amount:48,cashAfter}])
  assert.deepEqual({...g,finance:before.finance},before)
  act(g,'next')
  act(g,'buy','none')
  const restored=restoreGame(exportSave(g))
  assert.equal(walletCash(restored),cashAfter)
  assert.deepEqual(restored.finance,g.finance)
}
test('八单全对净赚四十八文，只入账一次，白天进度不变且流水可读档',fullNight)

// 检查提前收摊、完局锁定、亏损与零利润。无参数。
function closing() {
  const g=createGame(), m=createNightMarket()
  assert.throws(settleNightMarket.bind(null,g,m),/未收摊/)
  nightAction(m,'start','W')
  advanceNight(m,7*hz)
  nightAction(m,'collect','soup')
  nightAction(m,'deliver',2)
  nightAction(m,'close')
  advanceNight(m,3600)
  assert.equal(m.tick,420)
  assert.throws(nightAction.bind(null,m,'start','W'),/已收摊/)
  assert.equal(settleNightMarket(g,m),5)
  for (const cost of [0,3]) {
    const next=createNightMarket()
    if (cost) nightAction(next,'start','K')
    nightAction(next,'close')
    assert.equal(next.net,0-cost)
    assert.equal(settleNightMarket(g,next),0)
    assert.throws(settleNightMarket.bind(null,g,next),/已结算/)
  }
  assert.equal(walletCash(g),5)
  assert.equal(g.finance.ledger.length,1)
}
test('提前收摊冻结时钟，亏损和保本均不动现钱、不记流水、不能重结',closing)

// 检查非法帧数、菜号、票号与动作不改变状态。无参数。
function invalidInputs() {
  const m=createNightMarket()
  for (const frames of [-1,1.5,NaN,Infinity]) assert.throws(advanceNight.bind(null,m,frames),/帧数/)
  assert.throws(nightAction.bind(null,m,'start','constructor'),/菜号/)
  assert.throws(nightAction.bind(null,m,'deliver',2),/票号/)
  assert.throws(nightAction.bind(null,m,'collect','pan'),/工位/)
  assert.throws(nightAction.bind(null,m,'skip'),/动作/)
  assert.deepEqual(m,createNightMarket())
}
test('非法输入立即报错并保持原状态',invalidInputs)

// 记录音效总线上的脉冲和滑音参数。无参数。
function sounds() {
  const sound=new SoundEngine(), noises=[], tones=[]
  sound.ctx={currentTime:2}
  sound.fx='音效'
  // 记录噪声。args 依次为总线、起点、频率、时长、音量及品质因数。
  sound.noise=function(...args) { noises.push(args) }
  // 记录滑音。args 依次为总线、频率列、起点、时长、音量、波形及包络参数。
  sound.tone=function(...args) { tones.push(args) }
  sound.cue('sizzleGrill')
  assert.ok(noises.length>=3)
  assert.equal(tones.length,0)
  let previous=1
  for (const [out,t,f,len,v] of noises) {
    assert.equal(out,sound.fx)
    assert.ok(t>previous && t>=2 && t<2.3 && f>=4000 && len>0 && len<0.1 && v>0)
    previous=t
  }
  sound.cue('brothLadle')
  assert.ok(tones.length>0)
  for (const [out,freq,t,len,v,type] of tones) {
    assert.equal(out,sound.fx)
    assert.deepEqual(freq,[260,420])
    assert.equal(type,'sine')
    assert.ok(t>=2 && len>0 && v>0)
  }
}
test('炭火为错开起音的高频短噪声，舀汤为 260 到 420 赫兹正弦滑音',sounds)
