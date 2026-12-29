import test from 'node:test'
import assert from 'node:assert/strict'
import {act,advance,createGame,durations,exportSave,hz,missing,restoreGame} from '../src/core/engine.mjs'
import {forecast} from '../src/core/events.mjs'
import {preview} from '../src/core/market.mjs'
import {recipes} from '../src/core/config.mjs'
import {SoundEngine} from '../src/audio/soundEngine.mjs'

// 推进到开门后指定时刻。g 为店铺，second 为营业秒数。
function at(g,second) { advance(g,second*hz-g.tick) }

// 试摆并结清当晚采购。g 为晚间店铺，plan 为变更项。
function confirm(g,plan={}) {
  Object.assign(g.draft,plan)
  act(g,'confirm')
  assert.equal(g.screen,'prep')
}

// 顺序手做并收取各批。g 为营业店铺，ids 为开工菜号串。
function cook(g,ids) {
  for (const id of ids) {
    const key=recipes[id].station
    act(g,'start',id)
    advance(g,g.stations[key].span)
    if (g.stations[key].phase==='flip') {
      act(g,'flip',key)
      advance(g,g.stations[key].span)
    }
    act(g,'collect',key)
  }
}

// 备齐并交付前三天的所有票。g 为晨前店铺。
function ordinary(g) {
  assert.equal(g.eventId,'plain')
  act(g,'open')
  for (const row of g.schedule) {
    cook(g,missing(g,row))
    if (g.tick<row.at*hz) at(g,row.at)
    assert.ok(act(g,'deliver',row.id))
  }
  at(g,150)
  act(g,'next')
}

// 从首日实跑到第三晚。seed 为首日种子，table 表示第三天开甲桌。
function thirdNight(seed,table=false) {
  const g=createGame(seed)
  act(g,'begin')
  ordinary(g)
  act(g,'pin',true)
  act(g,'buy','iron')
  ordinary(g)
  act(g,'next')
  confirm(g,{expand:true,table})
  ordinary(g)
  assert.equal(g.events.at(-1).kind,'eventCard')
  return g
}

// 通过第三晚的真实预告进第四天。seed 为初始种子，choice 为选项，plan 为其他安排。
function fourth(seed,choice,plan={}) {
  const g=thirdNight(seed)
  act(g,'chooseEvent',choice)
  confirm(g,plan)
  return g
}

// 第四至六天并行开灶，依次交付到店票。g 为晨前店铺，queues 为各灶批次，ride 表示接第一趟车。
function trade(g,queues,ride) {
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
  act(g,'close')
  act(g,'next')
}

// 沿校准账购齐两桌两锅，保留两颗星与四十文。无参数。
function seventh() {
  const g=thirdNight(40,true)
  confirm(g,{smith:'fryer',fryer:true,buyBags:1,deliveryOpen:true})
  trade(g,{basket:'B',pot:'MMMMM',pan:'EEEEECC',fryer:'Y'},true)
  confirm(g,{group:'sanitation'})
  trade(g,{basket:'BBB',pot:'MMMMMM',pan:'EEEECC',fryer:'Y'},false)
  confirm(g,{expand:true,smith:'skillet',skillet:true,tableB:true,regular:'岚'})
  trade(g,{basket:'BB',pot:'MMMMMM',pan:'EEEECC',fryer:'Y',skillet:'J'},true)
  assert.equal(g.tomorrow.eventId,'rain')
  act(g,'chooseEvent','bold')
  g.draft.parts.fryer='wideRack'
  confirm(g,{smith:'wideRack',buyBags:1,buyTray:true,extra:'M',group:'sanitation',regular:'周'})
  const balances=[]
  for (const page of g.pages) balances.push(page.balance)
  assert.deepEqual(balances,[15,8,20,78,1,40])
  assert.deepEqual([g.shop.stars,g.shop.bag,g.shop.tray,g.pages[5].spent],[2,2,true,27])
  return g
}

// 逐秒执行第八节的雨早走查。g 为双开间第七天晨前存档。
function rainyRoute(g) {
  act(g,'open')
  assert.equal(g.events.at(-1).kind,'rain')
  const arrivals=[0,8,16,24,32,46,54,62,70,79,88,96,100,114]
  for (let t=0;t<=120;t++) {
    at(g,t)
    if (t===84) assert.equal(g.events.at(-1).kind,'sweep')
    for (const [key,s] of Object.entries(g.stations)) {
      if (s.phase==='flip') act(g,'flip',key)
      if (s.phase==='ready') act(g,'collect',key)
    }
    if (t===1) act(g,'start','Y')
    if (t===10) act(g,'start','J')
    if ([2,12,22,32].includes(t)) act(g,'start','B')
    if ([3,12,22,32,42,52,62].includes(t)) act(g,'start','M')
    if ([17,40,46,52,90].includes(t)) act(g,'start','E')
    if (t===71 || t===80) act(g,'start','C')
    if (t===40) assert.deepEqual(g.stock,{B:8,M:6,E:0,C:0,Y:2,J:1})
    if (t===40 || t===82) act(g,'accept')
    if (t===58 || t===98) assert.ok(act(g,'pack'))
    if (t===101) assert.equal(act(g,'handoff'),false)
    if (t===61 || t===102) assert.ok(act(g,'handoff'))
    if (t===70) assert.ok(act(g,'serveGroup'))
    if (arrivals.includes(t)) assert.ok(act(g,'deliver',g.orders.at(-1).id))
    if (t===54) assert.equal(g.orders.at(-1).paid,16)
    if (t===70) assert.deepEqual(g.stock,{B:3,M:4,E:0,C:0,Y:1,J:0})
  }
  act(g,'close')
  const p=g.pages[6]
  assert.deepEqual([p.served,p.left,p.income,p.cost,p.upkeep,p.net,p.balance,p.firstMiss],[17,0,162,55,5,102,142,null])
  assert.deepEqual(p.batches,{B:5,M:8,E:5,C:2,Y:1,J:1})
  assert.deepEqual(p.stock,{B:1,M:0,E:0,C:0,Y:0,J:0})
  assert.deepEqual([p.earned,g.shop.stars,g.shop.vouchers],[2,1,[{availableDay:8}]])
  const windows=[]
  for (const d of p.deliveries) windows.push([d.offerAt,d.opensAt,d.dueAt,d.packedAt,d.servedAt,d.rating])
  assert.deepEqual(windows,[[40,60,68,61,61,'good'],[82,102,110,101,102,'good']])
}

// 核对完整雨早、两处重玩、合照三个出口及次日预告。无参数。
function week() {
  const source=seventh(), json=exportSave(source), g=restoreGame(json)
  assert.deepEqual(g,{...source,events:[]})
  assert.deepEqual([g.eventId,g.choice,g.sale],['rain','bold',source.sale])
  rainyRoute(g)
  const original=structuredClone(g.pages[6])
  act(g,'replayDay')
  assert.equal(exportSave(g),json)
  rainyRoute(g)
  assert.deepEqual(g.pages[6],original)
  act(g,'next')
  assert.equal(g.screen,'album')
  assert.equal(g.events.at(-1).kind,'photo')
  assert.deepEqual(g.album,{served:90,balance:142,boat:true,hearts:4})
  const replay=structuredClone(g), reset=structuredClone(g)
  act(replay,'replayDay')
  assert.equal(exportSave(replay),json)
  assert.deepEqual(replay.events,[])
  act(reset,'reset')
  assert.deepEqual(reset,createGame())
  act(g,'next')
  assert.equal(g.screen,'evening')
  assert.equal(g.tomorrow.eventId,'snow')
  assert.throws(act.bind(null,g,'replayDay'),/不可重玩/)
  act(g,'chooseEvent','steady')
  confirm(g)
  assert.deepEqual([g.day,g.pages.length,g.eventId,g.shop.bag],[8,7,'snow',0])
  act(g,'open')
  at(g,150)
  act(g,'next')
  assert.equal(g.screen,'evening')
}

// 统计各种前牌下的实际抽签频率，核对首三天、防重和非法计划。无参数。
function draws() {
  const weights={plain:40,rain:18,snow:12,cold:12,market:10,press:8}
  for (const previous of Object.keys(weights)) {
    const counts={plain:0,rain:0,snow:0,cold:0,market:0,press:0}
    const total=previous==='plain'?100:100-weights[previous]
    for (let i=0;i<20000;i++) {
      const seed=Math.floor(i*2**32/20000)
      const next=forecast(6,seed,previous)
      counts[next.eventId]++
    }
    for (const [id,weight] of Object.entries(weights)) {
      if (id===previous && id!=='plain') assert.equal(counts[id],0)
      else assert.ok(Math.abs(counts[id]/20000-weight/total)<0.002,previous+' → '+id)
    }
  }
  assert.throws(createGame.bind(null,-1),/种子/)
  const g=thirdNight(1), before=structuredClone(g)
  assert.deepEqual(g.tomorrow,thirdNight(1).tomorrow)
  assert.throws(act.bind(null,g,'confirm'),/未选择/)
  assert.throws(act.bind(null,g,'chooseEvent','invalid'),/选项/)
  assert.deepEqual(g,before)
  act(g,'chooseEvent','steady')
  confirm(g,{deliveryOpen:true})
  assert.deepEqual([g.shop.deliveryOpen,g.deliveries.length],[false,0])
  for (const invalid of [{seed:-1},{eventId:'unknown'},{choice:null},{sale:'invalid'},{choice:'bold',eventId:'plain'}]) {
    const bad=Object.assign(JSON.parse(exportSave(g)),invalid)
    assert.throws(restoreGame.bind(null,JSON.stringify(bad)),/种子|牌面|选项|红签/)
  }
  act(g,'open')
  at(g,46)
  assert.equal(g.orders.at(-1).expires,76)
}

// 寒潮仅延长营业工序，加价按两张整票入账。无参数。
function cold() {
  for (const choice of ['steady','bold','heart']) {
    const g=fourth(0,choice)
    assert.equal(g.eventId,'cold')
    act(g,'choose','M')
    act(g,'open')
    assert.deepEqual([g.stock.M,g.tick,g.events.at(-1).kind],[2,0,'cold'])
    const seconds=choice==='steady'?6:8
    assert.deepEqual(durations(g,'M'),[seconds])
    assert.equal(act(g,'deliver','4-1'),false)
    assert.equal(g.income,0)
    act(g,'start','M')
    advance(g,seconds*hz-1)
    assert.equal(g.stations.pot.phase,'heat')
    advance(g,1)
    act(g,'collect','pot')
    cook(g,'B')
    assert.ok(act(g,'deliver','4-1'))
    assert.equal(g.income,choice==='bold'?7:3)
    assert.equal(g.earned,choice==='heart'?1:0)
    at(g,54)
    assert.ok(act(g,'deliver','4-5'))
    assert.equal(g.income,choice==='bold'?17:9)
  }
}

// 验证雪天撤票、双饼与赠包均保持原始票号。无参数。
function snow() {
  const g=fourth(7,'steady')
  act(g,'open')
  at(g,150)
  assert.deepEqual([g.orders.length,g.orders[7].id,g.pages[3].left],[9,'4-9',9])
  const two=fourth(7,'bold')
  act(two,'open')
  cook(two,'C')
  at(two,78)
  assert.equal(two.orders.at(-1).expires,110)
  assert.equal(act(two,'deliver','4-8'),false)
  assert.deepEqual([two.stock.C,two.income],[1,0])
  cook(two,'C')
  assert.ok(act(two,'deliver','4-8'))
  assert.equal(two.income,13)
  const gift=fourth(7,'heart')
  act(gift,'open')
  at(gift,114)
  assert.deepEqual(gift.orders.at(-1).freeItems,['B'])
  assert.ok(act(gift,'deliver','4-10'))
  assert.deepEqual([gift.stock.B,gift.income,gift.earned],[0,3,1])
}

// 检验赠品占库存、熟客到店按整单检查与双份人情。无参数。
function gifts() {
  const g=fourth(1,'heart',{regular:'周'})
  act(g,'open')
  cook(g,'M')
  const late=structuredClone(g)
  cook(late,'C')
  at(late,16)
  assert.ok(act(late,'deliver','4-2'))
  at(late,96)
  assert.equal(late.orders.at(-1).prepared,false)
  assert.equal(act(late,'deliver','4-9'),false)
  assert.deepEqual([late.stock.M,late.stock.B,late.earned],[1,2,0])
  cook(late,'M')
  assert.ok(act(late,'deliver','4-9'))
  assert.equal(late.earned,1)
  at(g,96)
  assert.deepEqual(g.orders.at(-1).dishes,['B','M','M'])
  assert.ok(act(g,'deliver','4-9'))
  assert.deepEqual([g.stock.M,g.income,g.earned,g.shop.hearts],[0,6,2,2])
}

// 检验订筐与红签独立结算、两次预制计入限额、读档重玩不重扣。无参数。
function market() {
  const g=thirdNight(3)
  g.sale='tray'
  act(g,'chooseEvent','bold')
  Object.assign(g.draft,{buyTray:true,extra:'B'})
  const q=preview(g)
  assert.deepEqual(q.purchases,[{id:'tray',paid:2},{id:'crate',paid:2}])
  assert.equal(preview(g).spent,4)
  assert.equal(g.pages[2].spent,0)
  confirm(g)
  const json=exportSave(g), loaded=restoreGame(json)
  act(loaded,'open')
  cook(loaded,'BBB')
  const costs=[]
  for (const batch of loaded.batchLog) costs.push(batch.cost)
  assert.deepEqual(costs,[1,1,1,1,2])
  at(loaded,150)
  act(loaded,'replayDay')
  assert.equal(exportSave(loaded),json)
  const steady=thirdNight(3)
  steady.sale='milk'
  confirm(steady,{choice:'steady'})
  act(steady,'open')
  cook(steady,'BMM')
  assert.equal(steady.cost,6)
  const heart=fourth(3,'heart')
  act(heart,'open')
  cook(heart,'M')
  at(heart,54)
  assert.ok(act(heart,'deliver','4-5'))
  assert.deepEqual([heart.stock.B,heart.cost,heart.income,heart.earned],[0,4,6,1])
}

// 检验探店三选一、快门时刻和原杯免单。无参数。
function press() {
  for (const choice of ['steady','bold','heart']) {
    const g=fourth(6,choice,{regular:'岚',table:true,deliveryOpen:true,group:'flowers'})
    act(g,'open')
    cook(g,'EC')
    at(g,32)
    const o=g.orders.at(-1)
    assert.equal(g.events.at(-1).kind,'shutter')
    assert.deepEqual(g.tableOrder.dishes,['E','M'])
    assert.deepEqual(g.deliveries[0].dishes,['E','M'])
    assert.deepEqual(g.group.dishes,[...'EECCMM'])
    assert.deepEqual(o.freeItems,choice==='heart'?['M']:[])
    assert.equal(o.expires,choice==='steady'?66:60)
    assert.ok(act(g,'deliver',o.id))
    assert.deepEqual([g.stock.M,g.income,g.earned],[1,{steady:10,bold:20,heart:7}[choice],choice==='heart'?2:1])
  }
}

// 实跑首张街坊漏票、团单错窗与两种骑手错窗。无参数。
function misses() {
  const g=thirdNight(2)
  confirm(g,{deliveryOpen:true,buyBags:1})
  act(g,'open')
  assert.ok(act(g,'deliver','4-1'))
  cook(g,'CM')
  at(g,16)
  assert.ok(act(g,'deliver','4-2'))
  cook(g,'E')
  at(g,40)
  act(g,'accept')
  const delivery=structuredClone(g)
  assert.ok(act(g,'pack'))
  at(g,56)
  assert.ok(act(g,'handoff'))
  at(g,58)
  act(g,'start','E')
  at(g,60)
  const first={id:'4-3',at:60,channel:'street',items:[
    {id:'E',count:1,remaining:1,bagIds:['4-车1']},
    {id:'M',count:1,remaining:null,bagIds:['4-车1']}
  ]}
  assert.deepEqual(g.firstMiss,first)
  at(g,150)
  assert.deepEqual(g.pages[3].firstMiss,first)
  assert.ok(act(delivery,'deliver','4-3'))
  const packed=structuredClone(delivery)
  cook(packed,'EM')
  assert.ok(act(packed,'pack'))
  at(packed,64)
  assert.deepEqual(packed.firstMiss,{id:'4-车1',at:64,channel:'delivery',items:[]})
  at(delivery,64)
  assert.deepEqual(delivery.firstMiss,{id:'4-车1',at:64,channel:'delivery',items:[
    {id:'E',count:1,remaining:null,bagIds:[]},{id:'M',count:1,remaining:null,bagIds:[]}
  ]})
  const group=thirdNight(2)
  confirm(group,{group:'flowers'})
  act(group,'open')
  cook(group,'BC')
  assert.ok(act(group,'deliver','4-1'))
  assert.ok(act(group,'deliver','4-2'))
  at(group,44)
  act(group,'start','C')
  at(group,46)
  assert.deepEqual(group.firstMiss,{id:'4-团',at:46,channel:'group',items:[
    {id:'E',count:2,remaining:null,bagIds:[]},{id:'C',count:2,remaining:2,bagIds:[]},
    {id:'M',count:1,remaining:null,bagIds:[]}
  ]})
}

// 捕获新提示和天气循环的排程，模拟高峰、暂停、静音与收摊。无参数。
function sounds() {
  const s=new SoundEngine(), tones=[], noises=[], loops=[], levels=[]
  // 收集增益变化。value 为增益目标。
  function level(value) { levels.push(value) }
  s.ctx={currentTime:0,state:'running'}
  s.fx={gain:{setTargetAtTime:level}}
  s.ambient={gain:{setTargetAtTime:level}}
  s.oil={gain:{setTargetAtTime:level}}
  s.next=1
  s.bell=10
  s.bird=10
  // 收集音符。out 为总线，freq 为频率，time 为起点。
  s.tone=function(out,freq,time) { tones.push([freq,time]) }
  // 收集噪声。out 为总线，time 为起点，freq 为中心频率。
  s.noise=function(out,time,freq) { noises.push([freq,time]) }
  // 核对天气接线。out 为总线，gain 为声源增益。
  s.bus=function(out,gain) { assert.equal(out,s.ambient); return {gain} }
  // 记录循环声源。out 为输出，freq 为频率，q 为品质因数，type 为滤波模式。
  s.noiseSource=function(out,freq,q,type) {
    return {
      // 记录循环开始。无参数。
      start() { loops.push([freq,type,this.loop]) },
      // 记录循环结束。无参数。
      stop() { loops.push('stop') }
    }
  }
  s.cue('eventCard')
  assert.equal(noises.length,2)
  s.cue('shutter')
  assert.equal(noises.length,4)
  assert.equal(tones.length,2)
  s.cue('photo')
  for (const [i,n] of [72,76,79,81,84,88].entries())
    assert.deepEqual(tones[i+2],[440*2**((n-69)/12),i*0.14])
  s.cue('rain')
  s.update(0,false,true)
  s.update(46,false,true)
  assert.equal(levels.at(-1),0.501)
  s.update(46,false,false)
  s.update(46,false,true)
  s.toggle('effects')
  s.update(47,false,true)
  s.toggle('effects')
  s.cue('cold')
  s.update(86,false,true)
  s.cue('close')
  s.update(120,false,false)
  const rain=[1850,'lowpass',true]
  assert.deepEqual(loops,[rain,'stop',rain,'stop',[280,'lowpass',true],'stop'])
}

test('七日实跑、春雨趁势十七单、重玩与合照三个出口',week)
test('权重、防重、同种子预告、确认门槛和雨天收牌',draws)
test('寒潮预制、保温套、暖饮整票加价和赠浆',cold)
test('小雪撤票、双饼加价与赠包',snow)
test('雨天赠品参与整票检查，留票与赠品人情独立',gifts)
test('菜场订筐、红签、预制限额与重玩采购',market)
test('探店延时、加点、原杯免单与独立渠道',press)
test('首次漏单记录在过期帧冻结，已封袋过窗不虚报缺菜',misses)
test('纸响、快门、合照琶音和天气总线启停',sounds)
