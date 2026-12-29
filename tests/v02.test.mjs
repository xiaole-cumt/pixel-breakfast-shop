import test from 'node:test'
import assert from 'node:assert/strict'
import {recipes} from '../src/core/config.mjs'
import {goods,preview,price,saleTag} from '../src/core/market.mjs'
import {act,advance,createGame,exportSave,hz,regularHint,restoreGame} from '../src/core/engine.mjs'
import {SoundEngine} from '../src/audio/soundEngine.mjs'

// 推进至指定时刻。g 为店铺，second 为开门后秒数。
function at(g,second) {
  advance(g,second*hz-g.tick)
}
// 实际做完一批并收餐。g 为店铺，id 为菜号。
function cook(g,id) {
  const key=recipes[id].station
  act(g,'start',id)
  advance(g,g.stations[key].span)
  if (g.stations[key].phase==='flip') act(g,'flip',key)
  if (g.stations[key].phase==='heat') advance(g,g.stations[key].span)
  if (g.stations[key].phase==='ready') act(g,'collect',key)
  assert.equal(g.stations[key].phase,'idle')
}
// 按票序提前补齐缺货并逐张交付，收摊后翻页。g 为处于备料页的店铺。
function fullDay(g) {
  act(g,'open')
  for (const row of g.schedule) {
    for (const id of row.dishes) if (!g.stock[id]) cook(g,id)
    if (g.tick<row.at*hz) at(g,row.at)
    assert.equal(act(g,'deliver',row.id),true,row.id)
  }
  at(g,150)
  act(g,'next')
  return g.pages.at(-1)
}
// 完成两日满单并进入第二晚。upgrade 为首晚购买的改件。
function evening(upgrade='iron') {
  const g=createGame()
  act(g,'begin')
  fullDay(g)
  act(g,'pin',true)
  act(g,'buy',upgrade)
  fullDay(g)
  assert.equal(g.screen,'review')
  act(g,'next')
  assert.equal(g.screen,'evening')
  return g
}
// 更新当晚草稿并确认。g 为店铺，plan 为变更的试摆项。
function confirm(g,plan) {
  Object.assign(g.draft,plan)
  act(g,'confirm')
  assert.equal(g.screen,'prep')
}
// 核对首晚资产、普通日十票和无效采购的原子性。无参数。
function ordinary() {
  const g=evening()
  assert.deepEqual(g.shop.owned,['iron'])
  assert.equal(g.shop.parts.pan,'iron')
  assert.equal(g.events.at(-1).kind,'saleTag')
  assert.throws(preview.bind(null,g,{...g.draft,smith:'fryer'}),/未扩建/)
  assert.throws(preview.bind(null,g,{...g.draft,smith:'wideRack'}),/缺少炸锅/)
  const before=structuredClone(g)
  const expensive={...g.draft,expand:true,smith:'fryer',fryer:true}
  assert.equal(preview(g,expensive).affordable,false)
  g.draft=expensive
  assert.throws(act.bind(null,g,'confirm'),/余额不足/)
  g.draft=structuredClone(before.draft)
  assert.deepEqual(g,before)
  confirm(g,{})
  assert.equal(g.pages[1].balance,56)
  assert.throws(act.bind(null,g,'confirm'),/非法操作/)
  const tickets=[]
  for (const row of g.schedule) tickets.push(row.guest+row.dishes.join(''))
  assert.deepEqual(tickets,['许B','唐CM','岚EM','唐E','许BM','岚CM','唐EM','许C','周BM','岚B'])
  assert.equal(fullDay(g).net,41)
  assert.equal(g.screen,'evening')
  confirm(g,{expand:true,smith:'fryer',fryer:true})
  assert.equal(g.pages.at(-1).spent,84)
}
// 扩建并开桌，完成第三天。无参数。
function diningDay() {
  const g=evening()
  confirm(g,{expand:true,table:true})
  assert.equal(g.events.at(-1).kind,'hammer')
  assert.deepEqual([g.pages[1].spent,g.pages[1].balance],[48,8])
  const p=fullDay(g)
  assert.deepEqual([p.day,p.served,p.income,p.cost,p.upkeep,p.net,p.balance],[3,12,84,32,2,50,58])
  return g
}
// 校验挂牌时两张街坊票和独立甲桌。g 为店铺，dish 为期望的街坊主食。
function menu(g,dish) {
  const rows=[]
  for (const row of g.schedule) if (row.table || [16,62].includes(row.at))
    rows.push([row.at,Boolean(row.table),row.dishes.join('')])
  assert.deepEqual(rows,[[16,false,dish+'M'],[24,true,'EM'],[62,false,dish+'M'],[88,true,'CM']])
}
// 核对甲桌、原装炸锅收益、卸锅还原与挂牌限制。无参数。
function fryer() {
  const g=diningDay()
  menu(g,'C')
  confirm(g,{smith:'fryer',fryer:true})
  assert.equal(g.pages[2].spent,36)
  menu(g,'Y')
  const p=fullDay(g)
  assert.deepEqual([p.served,p.income,p.cost,p.upkeep,p.net,p.batches.Y],[12,84,31,2,51,1])
  for (const o of g.orders) if (o.table) {
    assert.equal(o.expires-o.at,36)
    assert.equal(o.slot,null)
  }
  confirm(g,{fryer:false})
  menu(g,'C')
  act(g,'open')
  assert.ok(g.shop.owned.includes('fryer'))
  assert.ok(!Object.hasOwn(g.stations,'fryer'))
  assert.throws(act.bind(null,g,'start','Y'),/未挂牌/)
}
// 购买并装上改件。g 为晚间店铺，id 为改件号，prep 为预制菜号。
function equip(g,id,prep='B') {
  g.draft.parts[goods[id].station]=id
  confirm(g,{smith:id})
  act(g,'choose',prep)
  act(g,'open')
}
// 校验蒸笼与豆浆锅的批价、产量、预制与手收时刻。无参数。
function batches() {
  for (const [part,key,id,time,count,cost] of [
    ['fastLid','basket','B',6,2,2],['doubleBasket','basket','B',11,4,4],['bigPot','pot','M',9,4,4]
  ]) {
    const g=evening()
    equip(g,part,id)
    assert.deepEqual([g.stock[id],g.cost],[count,cost])
    act(g,'start',id)
    advance(g,time*hz-1)
    assert.equal(g.stations[key].phase,'heat')
    advance(g,1)
    assert.equal(g.stations[key].phase,'ready')
    act(g,'collect',key)
    assert.deepEqual([g.stock[id],g.cost],[count*2,cost*2])
  }
  const g=evening('tap')
  assert.deepEqual(g.shop.owned,['tap'])
  confirm(g,{})
  act(g,'open')
  act(g,'start','M')
  at(g,6)
  assert.deepEqual([g.stock.M,g.stations.pot.phase],[2,'idle'])
}
// 核对翻板两种饼自动翻面、手收和免费换回厚底。无参数。
function pan() {
  const g=evening()
  equip(g,'flipper')
  for (const [id,first,second] of [['E',4,4],['C',5,5]]) {
    act(g,'start',id)
    advance(g,first*hz)
    assert.equal(g.stations.pan.side,1)
    advance(g,second*hz-1)
    assert.equal(g.stations.pan.phase,'heat')
    advance(g,1)
    assert.equal(g.stations.pan.phase,'ready')
    act(g,'collect','pan')
  }
  at(g,150)
  act(g,'next')
  g.draft.parts.pan='iron'
  confirm(g,{})
  assert.equal(g.pages.at(-1).spent,0)
  act(g,'open')
  act(g,'start','E')
  at(g,3)
  assert.equal(g.stations.pan.phase,'flip')
}
// 对比原装、宽油篦和定时提篮的两段工序与音效。无参数。
function fryerParts() {
  const g=diningDay()
  confirm(g,{smith:'fryer',fryer:true})
  fullDay(g)
  for (const [part,time,count,cost] of [[null,3,2,3],['wideRack',4,3,4],['autoLift',3,2,3]]) {
    const shop=structuredClone(g)
    if (part) equip(shop,part)
    else { confirm(shop,{}); act(shop,'open') }
    act(shop,'start','Y')
    assert.equal(shop.events.at(-1).kind,'fryerStart')
    at(shop,time)
    assert.equal(shop.stations.fryer.phase,'flip')
    assert.equal(shop.events.at(-1).kind,'chopsticks')
    act(shop,'flip','fryer')
    assert.equal(shop.events.at(-1).kind,'chopsticks')
    advance(shop,time*hz-1)
    assert.equal(shop.stations.fryer.phase,'heat')
    advance(shop,1)
    if (part!=='autoLift') {
      assert.equal(shop.events.at(-1).kind,'fryerReady')
      act(shop,'collect','fryer')
    }
    assert.deepEqual([shop.stations.fryer.phase,shop.stock.Y,shop.cost],['idle',count,2+cost])
  }
}

// 逐晚买齐常驻商品，核对红签池、折扣及首批豆浆优惠。无参数。
function sales() {
  const g=evening()
  assert.equal(g.sale,saleTag(g))
  assert.equal(price('tier1','tier1'),48)
  assert.equal(price('fryer','fryer'),30)
  assert.equal(g.sale,'tray')
  confirm(g,{buyTray:true,extra:'B'})
  assert.equal(g.pages[1].spent,2)
  act(g,'open')
  assert.deepEqual([g.stock.B,g.batches.B,g.cost,g.shop.tray],[4,2,4,false])
  at(g,150)
  act(g,'next')
  confirm(g,{expand:true})
  fullDay(g)
  for (const smith of ['fryer','fastLid','doubleBasket','flipper','tap','bigPot','wideRack','autoLift']) {
    assert.ok(!g.shop.owned.includes(g.sale))
    assert.notEqual(g.sale,'tier1')
    const spent=goods[smith].cost-(g.sale===smith?6:0)
    confirm(g,{smith})
    assert.equal(g.pages.at(-1).spent,spent)
    fullDay(g)
  }
  assert.equal(g.sale,'tray')
  confirm(g,{buyTray:true})
  fullDay(g)
  assert.equal(g.sale,'milk')
  assert.throws(preview.bind(null,g,{...g.draft,buyTray:true}),/不可重复/)
  confirm(g,{})
  for (const prep of ['M','B']) {
    const morning=structuredClone(g)
    act(morning,'choose',prep)
    act(morning,'open')
    if (prep==='B') cook(morning,'M')
    assert.equal(morning.cost,prep==='M'?1:3)
    cook(morning,'M')
    assert.equal(morning.cost,prep==='M'?3:5)
  }
}
// 验证两名熟客的提示窗口、到店备齐与人情兑换。无参数。
function hearts() {
  const g=evening()
  assert.deepEqual(g.eligible,['岚','周'])
  assert.equal(g.boat,true)
  assert.equal(g.shop.hearts,0)
  assert.throws(preview.bind(null,g,{...g.draft,regular:['岚','周']}),/无资格/)
  assert.throws(preview.bind(null,g,{...g.draft,free:true,extra:'M'}),/人情不足/)
  for (const [regular,time,total] of [['岚',32,1],['周',96,2]]) {
    confirm(g,{regular})
    const hint=structuredClone(g)
    act(hint,'open')
    at(hint,time-13)
    assert.equal(regularHint(hint),null)
    at(hint,time-12)
    assert.equal(regularHint(hint),regular)
    if (regular==='周') assert.equal(hint.events.at(-1).kind,'sweep')
    at(hint,time)
    assert.equal(regularHint(hint),null)
    const p=fullDay(g)
    assert.deepEqual([p.income,p.earned,g.shop.hearts],[66,1,total])
  }
  assert.throws(preview.bind(null,g,{...g.draft,buyTray:true,free:true,extra:'M'}),/叠加/)
  confirm(g,{free:true,extra:'M'})
  assert.deepEqual([g.shop.hearts,g.pages.at(-1).spent],[0,0])
  act(g,'open')
  assert.deepEqual([g.stock.B,g.stock.M,g.cost,g.shop.extra,g.shop.free],[2,2,4,null,false])
}
// 验证迟备交付或备齐后漏单均不得人情。无参数。
function missedRegular() {
  for (const late of [true,false]) {
    const g=evening()
    confirm(g,{regular:'岚'})
    act(g,'open')
    cook(g,'M')
    if (late) at(g,32)
    cook(g,'E')
    if (late) assert.ok(act(g,'deliver','3-3'))
    at(g,150)
    assert.equal(g.orders[2].prepared,!late)
    assert.equal(g.shop.hearts,0)
    assert.deepEqual(g.eligible,late?['岚']:[])
  }
}
// 测试零成交跨日、甲桌到期、倒扣椅子与负余额继续经营。无参数。
function empty() {
  const g=evening()
  confirm(g,{expand:true,table:true})
  act(g,'open')
  at(g,24)
  const table=g.tableOrder
  assert.ok(table.table)
  assert.ok(!g.slots.includes(table))
  at(g,60)
  assert.equal(table.status,'left')
  assert.equal(g.tableOrder,null)
  at(g,150)
  assert.deepEqual([g.pages[2].left,g.pages[2].upkeep,g.pages[2].balance],[12,0,6])
  act(g,'next')
  assert.throws(preview.bind(null,g,{...g.draft,regular:'周'}),/无资格/)
  confirm(g,{table:false})
  assert.equal(g.schedule.length,10)
  act(g,'open')
  assert.ok(act(g,'deliver','4-1'))
  at(g,150)
  assert.equal(g.pages.at(-1).upkeep,2)
  for (let day=5;day<=8;day++) {
    act(g,'next')
    confirm(g,{})
    act(g,'open')
    at(g,150)
    assert.equal(g.pages.at(-1).upkeep,0)
  }
  assert.equal(g.pages.at(-1).balance,-3)
}
// 核对存档只保留确认计划，恢复后不重复扣款或播放旧事件。无参数。
function saves() {
  const g=diningDay()
  assert.throws(exportSave.bind(null,g),/晨前/)
  confirm(g,{smith:'fryer',fryer:true,regular:'周',buyTray:true,extra:'B'})
  act(g,'choose','M')
  const json=exportSave(g)
  const restored=restoreGame(json)
  assert.deepEqual(restored,{...g,events:[]})
  assert.equal(exportSave(restored),json)
  act(restored,'open')
  assert.deepEqual([restored.stock.B,restored.stock.M,restored.cost,restored.shop.tray],[2,2,4,false])
  assert.throws(exportSave.bind(null,restored),/晨前/)
  assert.deepEqual(fullDay(restoreGame(json)),fullDay(g))
  const bad=JSON.parse(json)
  bad.shop.owned=[]
  assert.throws(restoreGame.bind(null,JSON.stringify(bad)),/未扩建/)
  const broken=JSON.parse(json)
  broken.pages[0].balance++
  assert.throws(restoreGame.bind(null,JSON.stringify(broken)),/账页错误/)
}
// 记录音效排程，核对五个新事件的声源和时长。无参数。
function sounds() {
  const engine=new SoundEngine(),calls=[]
  engine.ctx={currentTime:0}
  // 记录噪声。out 为总线，t 为起点，freq 为中心频率，len 为秒数。
  engine.noise=function(out,t,freq,len) { calls.push(['噪声',freq,len]) }
  // 记录短音。out 为总线，freq 为音高，t 为起点，len 为秒数。
  engine.tone=function(out,freq,t,len) { calls.push(['短音',freq,len]) }
  for (const kind of ['fryerStart','chopsticks','fryerReady','saleTag','hammer']) engine.cue(kind)
  assert.deepEqual(calls.slice(0,5),[
    ['噪声',2800,0.22],['短音',1680,0.055],['短音',1950,0.055],['噪声',5600,0.075],['短音',1320,0.18]
  ])
  assert.deepEqual(calls.slice(5).map(first),['噪声','噪声','噪声','短音','噪声','短音'])
  // 取出声源类型。call 为一条音效记录。
  function first(call) { return call[0] }
}

test('首晚厚底、第二晚结余 56、试摆与同晚采购',ordinary)
test('扩建 48、甲桌净得 50、挂油条净得 51 与卸锅还原',fryer)
test('快汽盖、双层笼、大肚锅与定量盛浆器',batches)
test('翻板自动翻面、手收与换回厚底',pan)
test('原装炸锅、宽油篦、定时提篮',fryerParts)
test('红签折扣、竹匾上限与首批豆浆优惠',sales)
test('熟客二选一、到店提示与两点人情换竹匾',hearts)
test('迟备或漏单不得人情',missedRegular)
test('甲桌到期、零成交免维护与负余额跨日',empty)
test('晨前存档导出、恢复与异常校验',saves)
test('五项新增音效排程',sounds)
