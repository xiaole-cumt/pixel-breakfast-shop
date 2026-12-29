import test from 'node:test'
import assert from 'node:assert/strict'
import {act,advance,canClose,createGame,exportSave,hz,missing,restoreGame} from '../src/core/engine.mjs'
import {goods,preview,price,regularTicket,saleTag} from '../src/core/market.mjs'
import {tableBlocked,tooLateToPack} from '../src/core/orders.mjs'
import {recipes} from '../src/core/config.mjs'
import {SoundEngine} from '../src/audio/soundEngine.mjs'

// 推进到营业时刻。g 为店铺，second 为秒数。
function at(g,second) { advance(g,second*hz-g.tick) }

// 合并试摆并确认。g 为晚间店铺，plan 为变更项。
function confirm(g,plan) {
  Object.assign(g.draft,plan)
  act(g,'confirm')
  assert.equal(g.screen,'prep')
}

// 收摊并进入下一页。g 为营业中的店铺。
function finish(g) {
  at(g,150)
  act(g,'next')
  return g.pages.at(-1)
}

// 手动做完指定批次。g 为店铺，ids 为按顺序制作的菜号串。
function cook(g,ids) {
  for (const id of ids) {
    const key=recipes[id].station
    act(g,'start',id)
    advance(g,g.stations[key].span)
    if (g.stations[key].phase==='flip') act(g,'flip',key)
    if (g.stations[key].phase==='heat') advance(g,g.stations[key].span)
    act(g,'collect',key)
  }
}

// 逐票做完基础营业日。g 为晨前店铺。
function ordinary(g) {
  act(g,'open')
  for (const row of g.schedule) {
    for (const id of missing(g,row)) cook(g,id)
    if (g.tick<row.at*hz) at(g,row.at)
    assert.ok(act(g,'deliver',row.id))
  }
  return finish(g)
}

// 实跑前两日，加入首晚厚底。无参数。
function evening() {
  const g=createGame()
  act(g,'begin')
  ordinary(g)
  act(g,'pin',true)
  act(g,'buy','iron')
  ordinary(g)
  act(g,'next')
  return g
}

// 从第三日沿墙堂食开局。plan 为追加采购和营业选项。
function dining(plan={}) {
  const g=evening()
  confirm(g,{expand:true,table:true,...plan})
  return g
}

// 各灶并行按秒操作，不改库存。g 为店铺，queues 为按工位排列的开锅次序，ride 表示接第一趟。
function route(g,queues,ride) {
  act(g,'open')
  for (let t=0;t<=120;t++) {
    at(g,t)
    for (const [key,s] of Object.entries(g.stations)) {
      if (s.phase==='flip') act(g,'flip',key)
      if (s.phase==='ready') act(g,'collect',key)
      if (g.stations[key].phase==='idle' && queues[key].length) {
        act(g,'start',queues[key][0])
        queues[key]=queues[key].slice(1)
      }
    }
    if (ride && t===40) act(g,'accept')
    if (ride && t===53) assert.ok(act(g,'pack'))
    if (ride && t===56) assert.ok(act(g,'handoff'))
    if (g.group && t===70) assert.ok(act(g,'serveGroup'))
    for (const o of g.orders) if (o.status==='waiting' && !missing(g,o).length) assert.ok(act(g,'deliver',o.id))
  }
  assert.ok(canClose(g))
  return finish(g)
}

// 从第三日甲桌满单跑到双开间晨前，校准两晚采购。无参数。
function doubleShop() {
  const g=dining()
  ordinary(g)
  confirm(g,{smith:'fryer',fryer:true,buyBags:1,deliveryOpen:true})
  const p4=route(g,{basket:'B',pot:'MMMMM',pan:'EEEEECC',fryer:'Y'},true)
  assert.deepEqual([p4.opening,p4.served,p4.income,p4.cost,p4.upkeep,p4.net,p4.balance],[20,13,96,36,2,58,78])
  confirm(g,{group:'sanitation'})
  const p5=route(g,{basket:'BBB',pot:'MMMMMM',pan:'EEEECC',fryer:'Y'},false)
  assert.deepEqual([p5.served,p5.income,p5.cost,p5.upkeep,p5.net,p5.balance,p5.earned],[13,112,39,2,71,149,1])
  assert.equal(p5.group.servedAt,70)
  assert.throws(preview.bind(null,g,{...g.draft,smith:'skillet',skillet:true}),/锅位/)
  confirm(g,{expand:true,smith:'skillet',skillet:true,tableB:true,regular:'岚'})
  assert.deepEqual([p5.spent,p5.balance],[148,1])
  return g
}

// 复算满单账页，核对乙桌、熟客、耗材和五灶存档。无参数。
function ledger() {
  const g=doubleShop(), loaded=restoreGame(exportSave(g))
  assert.deepEqual(loaded,{...g,events:[]})
  assert.deepEqual(regularTicket(g.shop,'岚').dishes,['J','M'])
  const p=route(loaded,{basket:'BB',pot:'MMMMMM',pan:'EEEECC',fryer:'Y',skillet:'J'},true)
  assert.deepEqual([p.opening,p.served,p.left,p.income,p.cost,p.upkeep,p.net,p.balance],[1,15,0,114,43,5,66,67])
  assert.deepEqual(p.salesByChannel,{street:68,table:34,delivery:12,group:0})
  assert.deepEqual([p.earned,loaded.shop.bag,loaded.shop.stars],[1,0,2])
  const visits=[]
  for (const o of loaded.orders) {
    if (o.tableId==='乙') visits.push([o.at,o.expires,o.dishes.join('')])
    if ([32,70].includes(o.at)) assert.deepEqual(o.dishes,['J','M'])
  }
  assert.deepEqual(visits,[[8,44,'BM'],[100,136,'EM']])
  confirm(loaded,{smith:'wideRack',buyBags:1,buyTray:true,skillet:false,tableB:false})
  assert.deepEqual([p.spent,p.balance,loaded.shop.bag],[27,40,2])
  assert.equal(loaded.schedule.length,12)
  for (const row of loaded.schedule) if ([32,70].includes(row.at)) assert.deepEqual(row.dishes,['E','M'])
  assert.deepEqual(p.batches,{B:3,M:6,E:4,C:2,Y:1,J:1})
  act(loaded,'open')
  assert.throws(act.bind(null,loaded,'start','J'),/未挂牌/)
  assert.equal(finish(loaded).upkeep,0)
}

// 验证两次询价、缺货、散袋确认和错窗不重扣。无参数。
function expiry() {
  const g=dining({deliveryOpen:true,buyLiners:1})
  act(g,'open')
  // 第 40 秒先响车铃，再处理小唐离店，只检查这一帧的事件。
  at(g,40)
  const frame=[]
  for (const event of g.events) if (event.tick===g.tick) frame.push(event.kind)
  assert.deepEqual(frame,['ring','leave'])
  const idle=structuredClone(g)
  at(idle,46)
  assert.equal(idle.delivery.status,'declined')
  assert.throws(act.bind(null,idle,'accept',true),/无询价/)
  at(idle,82)
  act(idle,'decline')
  assert.equal(finish(idle).left,12)
  assert.throws(act.bind(null,g,'accept'),/散袋/)
  act(g,'accept',true)
  assert.equal(act(g,'pack'),false)
  assert.deepEqual(g.events.at(-1).lack,['E','M'])
  cook(g,'EM')
  const untouched=structuredClone(g)
  at(untouched,64)
  assert.deepEqual([untouched.stock.E,untouched.stock.M,untouched.bagFees,untouched.shop.liner],[1,2,0,1])
  assert.deepEqual(finish(untouched).waste,[])
  g.shop.stars=1
  at(g,60)
  advance(g,hz-1)
  assert.equal(tooLateToPack(g),false)
  const early=structuredClone(g)
  act(early,'pack')
  advance(early,3*hz)
  assert.ok(act(early,'handoff'))
  at(g,61)
  assert.equal(tooLateToPack(g),true)
  assert.ok(act(g,'pack',true))
  assert.equal(g.events.at(-1).kind,'pack')
  assert.throws(act.bind(null,g,'pack'),/不可封袋/)
  assert.deepEqual([g.stock.E,g.stock.M,g.shop.liner,g.bagFees],[0,1,0,2])
  at(g,64)
  assert.equal(act(g,'handoff'),false)
  assert.deepEqual([g.delivery.status,g.income,g.stock.M,g.shop.stars],['missed',0,1,0])
  const p=finish(g)
  assert.deepEqual([p.waste,p.cost,p.bagFees,p.upkeep,p.net],[['3-车1'],7,2,0,-9])
}

// 送出两单并验证好评边界。g 为晨前店铺，first 和 second 为两次起封秒数。
function twoTrips(g,first,second) {
  act(g,'open')
  cook(g,'EMC')
  at(g,40)
  act(g,'accept')
  at(g,first)
  assert.ok(act(g,'pack'))
  at(g,first+3)
  assert.equal(g.delivery.status,'packed')
  assert.equal(act(g,'handoff'),false)
  at(g,56)
  assert.ok(act(g,'handoff'))
  assert.equal(act(g,'handoff'),false)
  at(g,82)
  act(g,'accept')
  at(g,second)
  assert.ok(act(g,'pack',true))
  at(g,98)
  assert.ok(act(g,'handoff'))
  return finish(g)
}

// 校验 6 秒和 10 秒含端点、换签时机、存档与次日首单。无参数。
function ratings() {
  const g=dining({deliveryOpen:true,buyBags:2,buyLiners:2})
  const stale=structuredClone(g)
  twoTrips(stale,46,84)
  assert.deepEqual([stale.income,stale.shop.stars],[22,0])
  const p=twoTrips(g,47,85)
  assert.deepEqual([p.income,p.served,p.upkeep,g.shop.stars,g.shop.bag,g.shop.liner],[22,2,2,2,2,1])
  assert.equal(p.deliveries[1].rating,'good')
  confirm(g,{})
  assert.equal(twoTrips(g,47,85).income,22)
  assert.deepEqual([g.shop.stars,g.shop.vouchers],[1,[{availableDay:5}]])
  confirm(g,{buyBags:1,buyLiners:1})
  const saved=restoreGame(exportSave(g))
  const next=twoTrips(saved,47,85)
  assert.deepEqual([next.income,next.deliveries[0].paid,next.deliveries[1].paid],[25,15,10])
  assert.deepEqual(saved.shop.vouchers,[{availableDay:6}])
  act(g,'open')
  at(g,40)
  act(g,'accept')
  at(g,82)
  assert.equal(g.shop.vouchers.length,1)
  act(g,'accept')
  cook(g,'CM')
  assert.ok(act(g,'pack'))
  // 第 96 秒起封，骑手到窗时尚未封好，第 99 秒才能递出。
  at(g,98)
  assert.equal(act(g,'handoff'),false)
  at(g,99)
  assert.ok(act(g,'handoff'))
  assert.equal(g.income,13)
}

// 同时保留两桌，比较两档店面的封袋占用和乙桌提前收摊限制。无参数。
function tables() {
  for (const double of [false,true]) {
    const g=double?doubleShop():dining({deliveryOpen:true,buyBags:1})
    act(g,'open')
    cook(g,'EEMM')
    at(g,40)
    act(g,'accept')
    act(g,'pack')
    assert.equal(tableBlocked(g),!double)
    assert.equal(act(g,'deliver',g.tableOrder.id),double)
    if (double) {
      assert.ok(act(g,'deliver',g.tableOrderB.id))
      assert.deepEqual(g.deliveries[1].dishes,['Y','M'])
    }
    at(g,43)
    if (!double) assert.ok(act(g,'deliver',g.tableOrder.id))
    at(g,56)
    assert.ok(act(g,'handoff'))
    if (double) {
      cook(g,'CYM')
      at(g,82)
      act(g,'accept',true)
      act(g,'pack')
      at(g,98)
      assert.ok(act(g,'handoff'))
      assert.ok(act(g,'deliver',g.tableOrder.id))
      at(g,120)
      assert.ok(g.tableOrderB)
      assert.equal(canClose(g),false)
      at(g,136)
      assert.equal(g.tableOrderB,null)
    }
  }
}

// 检查蓝票按份扣货、预制共享、失约跳日以及花市完整交付。无参数。
function bookings() {
  const g=dining({group:'sanitation'})
  act(g,'open')
  assert.ok(act(g,'deliver','3-1'))
  cook(g,'BMM')
  at(g,50)
  assert.equal(g.events.at(-1).kind,'clapper')
  at(g,70)
  assert.deepEqual(missing(g,g.group),['B'])
  assert.equal(act(g,'serveGroup'),false)
  assert.deepEqual([g.stock.B,g.stock.M],[3,4])
  at(g,82)
  assert.equal(act(g,'serveGroup'),false)
  assert.equal(g.group.status,'missed')
  assert.equal(finish(g).group.lack.length,1)
  assert.equal(preview(g).offer,'flowers')
  confirm(g,{group:'flowers'})
  const restored=restoreGame(exportSave(g))
  assert.equal(restored.prep,'M')
  assert.throws(act.bind(null,restored,'choose','B'),/预制/)
  act(restored,'open')
  cook(restored,'EE')
  at(restored,14)
  assert.equal(restored.events.at(-1).kind,'clapper')
  cook(restored,'CC')
  assert.equal(act(restored,'serveGroup'),false)
  at(restored,34)
  assert.ok(act(restored,'serveGroup'))
  assert.equal(act(restored,'serveGroup'),false)
  assert.deepEqual([restored.income,restored.shop.hearts,restored.stock.M],[34,1,0])
  assert.equal(finish(restored).upkeep,2)
  assert.equal(preview(restored).offer,null)
  assert.throws(preview.bind(null,restored,{...restored.draft,group:'sanitation'}),/无此询单/)
  confirm(restored,{})
  ordinary(restored)
  assert.equal(preview(restored).offer,'flowers')
  confirm(restored,{})
  ordinary(restored)
  assert.equal(preview(restored).offer,'sanitation')
}

// 在同一晨前存档上分别实测原装、细嘴壶与水封盖的工序。无参数。
function skillet() {
  const base=doubleShop()
  ordinary(base)
  for (const [part,first,second] of [[null,5,5],['spout',5,3],['sealLid',6,5]]) {
    const g=structuredClone(base)
    g.draft.parts.skillet=part
    confirm(g,{smith:part})
    const loaded=restoreGame(exportSave(g))
    assert.deepEqual(loaded,{...g,events:[]})
    act(loaded,'open')
    act(loaded,'start','J')
    at(loaded,first)
    if (part!=='sealLid') {
      assert.equal(loaded.stations.skillet.phase,'flip')
      advance(loaded,hz)
      act(loaded,'flip','skillet')
    }
    assert.equal(loaded.events.at(-1).kind,'steamSplash')
    advance(loaded,second*hz-1)
    assert.equal(loaded.stations.skillet.phase,'heat')
    advance(loaded,1)
    assert.equal(loaded.stations.skillet.phase,'ready')
    act(loaded,'collect','skillet')
    assert.deepEqual([loaded.cost,loaded.stock.J],[8,2])
  }
}

// 检查红签池、首件让利、库存上限、非法试摆与读档。无参数。
function supplies() {
  const g=evening()
  for (const plan of [{buyBags:1},{tableB:true},{deliveryOpen:true},{smith:'spout'}])
    assert.throws(preview.bind(null,g,{...g.draft,...plan}),/未扩建|双开间|缺少生煎锅/)
  assert.equal(price('tier2','tier2'),108)
  confirm(g,{expand:true})
  ordinary(g)
  const pool=new Set()
  for (let day=3;day<150;day++) pool.add(saleTag({day,shop:g.shop}))
  for (const id of ['bag','liner']) {
    assert.ok(pool.has(id))
    g.sale=id
    const q=preview(g,{...g.draft,buyBags:2,buyLiners:2})
    assert.deepEqual([q.spent,q.shop.bag,q.shop.liner],[7,4,2])
    assert.equal(price(id,id),goods[id].cost-1)
  }
  assert.throws(preview.bind(null,g,{...g.draft,buyBags:3}),/库存越界/)
  confirm(g,{buyBags:2,buyLiners:2})
  const bad=JSON.parse(exportSave(g))
  bad.shop.liner=3
  assert.throws(restoreGame.bind(null,JSON.stringify(bad)),/库存越界/)
  ordinary(g)
  assert.throws(preview.bind(null,g,{...g.draft,buyLiners:1}),/库存越界/)
}

// 捕获五种 Web Audio 排程的音高、噪声与间隔。无参数。
function sounds() {
  const s=new SoundEngine(), tones=[], noise=[]
  s.ctx={currentTime:0}
  // 记录短音。out 为总线，f 为音高，t 为起点。
  s.tone=function(out,f,t) { tones.push([f,t]) }
  // 记录噪声。out 为总线，t 为起点，f 为频率，len 为时长。
  s.noise=function(out,t,f,len) { noise.push([f,len]) }
  for (const id of ['ring','pack','clapper','steamSplash','starUp']) s.cue(id)
  assert.deepEqual(tones.slice(0,4),[[2400,0],[3600,0],[2400,0.15],[3600,0.15]])
  assert.deepEqual(tones.slice(4,7),[[[450,960],0.19],[780,0],[780,0.14]])
  assert.deepEqual(noise.slice(0,2),[[1300,0.16],[2300,0.14]])
  assert.deepEqual(noise.at(-1),[3600,0.26])
  assert.equal(Math.round(tones.at(-2)[0]),784)
  assert.equal(Math.round(tones.at(-1)[0]),1175)
}

test('第 4–6 日实跑校准账、双开间两桌两锅与旧票',ledger)
test('询价拒单、散袋和第 61 秒起封错窗只损耗一次',expiry)
test('好评含端点、三朵换签、次日首次成功递窗加三文',ratings)
test('沿墙封袋占甲桌，双开间仍可交两桌及油条外卖',tables)
test('蓝票按份检查、82 秒失约跳日与花市强制预制',bookings)
test('生煎手动淋水、细嘴壶和水封盖存档重放',skillet)
test('耗材上限、首件红签和非法计划校验',supplies)
test('车铃、纸袋、木梆、淋水和好评音效',sounds)
