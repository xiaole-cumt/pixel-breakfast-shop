import test from 'node:test'
import assert from 'node:assert/strict'
import {config,validate,days,ids} from '../src/core/config.mjs'
import {createGame,act,advance,canClose,hz} from '../src/core/engine.mjs'
import {clock} from '../src/core/format.mjs'

// 从标题进入首日。prep 为预制菜号。
function begin(prep='B') {
  const g=createGame()
  act(g,'begin')
  act(g,'choose',prep)
  act(g,'open')
  return g
}
// 推进到绝对秒。g 是店铺，t 为营业秒。
function at(g,t) { advance(g,t*hz-g.tick) }
// 收完本批再开下一批。g 是店铺，t 为秒，key 为工位，dish 为下批菜号。
function refill(g,t,key,dish) {
  at(g,t)
  act(g,'collect',key)
  if (dish) act(g,'start',dish)
}
// 按给定时间依次执行指令。g 是店铺，rows 为秒数、动作和参数的数组。
function play(g,rows) {
  for (const [t,a,b] of rows) { at(g,t); act(g,a,b) }
}
// 跑完首日满单并进入次日。upgrade 为设备选项，pin 表示是否夹票。
function second(upgrade='none',pin=true) {
  const g=begin()
  act(g,'start','M')
  refill(g,6,'pot','M')
  act(g,'deliver','1-1')
  refill(g,12,'pot','M')
  act(g,'start','B')
  refill(g,18,'pot')
  refill(g,20,'basket','B')
  refill(g,28,'basket')
  play(g,[[28,'start','E'],[32,'flip','pan'],[35,'collect','pan'],[35,'deliver','1-2'],
    [35,'start','C'],[40,'flip','pan'],[44,'collect','pan'],[44,'deliver','1-3'],
    [46,'deliver','1-4'],[54,'start','E'],[58,'flip','pan'],[61,'collect','pan'],[61,'deliver','1-5'],
    [62,'deliver','1-6'],[70,'start','C'],[75,'flip','pan'],[78,'deliver','1-8'],
    [79,'collect','pan'],[79,'deliver','1-7'],[96,'start','E'],[100,'flip','pan'],
    [103,'collect','pan'],[103,'deliver','1-9'],[114,'deliver','1-10'],[120,'close'],
    [120,'next'],[120,'pin',pin],[120,'buy',upgrade]])
  act(g,'open')
  return g
}
// 验证配置与错误定位。无参数。
function tables() {
  validate(config)
  for (const [table,row,key,value] of [['recipes','B','station','x'],['guests','唐','patience',0],
    ['days',0,1,{...days[0][1],guest:'客'}],['days',1,2,{...days[1][2],dishes:['X']}],
    ['days',1,3,{...days[1][3],id:'2-3'}],['upgrades','tap','cost',-1]]) {
    const data=structuredClone(config)
    data[table][row][key]=value
    // 对错误表执行启动校验。无参数。
    function invalid() { validate(data) }
    assert.throws(invalid,/表 .+/)
  }
  for (const [i,rows] of days.entries()) {
    const totals={B:0,M:0,E:0,C:0}
    for (const row of rows) for (const id of row.dishes) totals[id]++
    assert.deepEqual(Object.values(totals),i?[4,6,3,3]:[5,6,3,2])
  }
  assert.equal(clock(150),'08:30')
}
// 验证首单、缺货、重复交付和冻结。无参数。
function walkthrough() {
  const g=begin()
  assert.equal(act(g,'deliver','1-1'),false)
  assert.equal(g.stock.B,2)
  act(g,'start','M')
  at(g,2)
  act(g,'pause')
  const snapshot=structuredClone(g)
  advance(g,10*hz)
  assert.deepEqual(g,snapshot)
  act(g,'resume')
  refill(g,6,'pot')
  assert.ok(act(g,'deliver','1-1'))
  assert.equal(act(g,'deliver','1-1'),false)
  assert.deepEqual([g.income,g.cost,g.stock.B,g.stock.M],[6,4,1,1])
  play(g,[[16,'start','E'],[20,'flip','pan'],[23,'collect','pan'],[23,'deliver','1-2']])
  assert.deepEqual([g.income,g.cost,g.income-g.cost,g.stations.pan.phase],[13,7,6,'idle'])
}
// 验证两天实际交付、回礼和重开。无参数。
function full() {
  const g=second('iron')
  assert.deepEqual(g.pages[0],{day:1,opening:0,income:64,cost:25,net:39,spent:24,balance:15,
    served:10,left:0,pending:0,stock:{B:1,M:0,E:0,C:0},batches:{B:3,M:3,E:3,C:2}})
  play(g,[[0,'deliver','2-1'],[0,'start','M'],[0,'start','B']])
  refill(g,6,'pot','M')
  refill(g,8,'basket')
  refill(g,12,'pot','M')
  at(g,16)
  act(g,'start','C')
  refill(g,18,'pot')
  play(g,[[20,'flip','pan'],[24,'collect','pan'],[24,'deliver','2-2'],
    [32,'start','E'],[35,'flip','pan'],[38,'collect','pan'],[38,'deliver','2-3'],
    [46,'start','E'],[49,'flip','pan'],[52,'collect','pan'],[52,'deliver','2-4'],
    [54,'deliver','2-5'],[62,'start','C'],[66,'flip','pan'],[70,'collect','pan'],
    [70,'deliver','2-6'],[70,'start','E'],[73,'flip','pan'],[76,'collect','pan'],
    [76,'deliver','2-7'],[78,'start','C'],[82,'flip','pan'],[86,'collect','pan'],
    [86,'deliver','2-8'],[96,'deliver','2-9'],[114,'deliver','2-10']])
  assert.equal(canClose(g),false)
  at(g,150)
  const p=g.pages[1]
  assert.deepEqual([p.served,p.income,p.cost,p.net,p.balance],[10,66,25,41,56])
  assert.deepEqual(Object.values(p.batches),[2,3,3,3])
  for (const id of ids) assert.equal(p.stock[id],0)
  assert.equal(g.boat,true)
  act(g,'next')
  assert.equal(g.screen,'review')
  act(g,'reset')
  assert.deepEqual(g,createGame())
}
// 验证到店同帧自动入台与手动收餐的顺序。无参数。
function timing() {
  for (const [upgrade,pin] of [['tap',true],['none',true],['tap',false]]) {
    const g=second(upgrade,pin)
    at(g,90)
    let sweeps=0
    for (const e of g.events) if (e.kind==='sweep') sweeps++
    assert.equal(sweeps,Number(pin))
    act(g,'start','M')
    at(g,96)
    assert.equal(g.prepared,upgrade==='tap')
    if (upgrade==='none') act(g,'collect','pot')
    assert.equal(g.stations.pot.phase,'idle')
    assert.ok(act(g,'deliver','2-9'))
    assert.equal(g.boat,pin && upgrade==='tap')
    at(g,150)
    act(g,'next')
    assert.equal(g.screen,'review')
  }
}
// 验证到期离店、无成交、负余额与未收批次。无参数。
function emptyDay() {
  const g=begin('M')
  play(g,[[0,'start','B'],[8,'collect','basket'],[32,'start','E']])
  assert.equal(g.slots[0].id,'1-3')
  assert.equal(act(g,'deliver','1-1'),false)
  at(g,120)
  assert.equal(canClose(g),false)
  at(g,146)
  assert.ok(canClose(g))
  act(g,'close')
  assert.deepEqual([g.pages[0].left,g.pages[0].pending,g.pages[0].balance],[10,1,-7])
  assert.throws(act.bind(null,g,'close'),/重复结账/)
  act(g,'next')
  assert.equal(g.screen,'shop')
  assert.throws(act.bind(null,g,'buy','tap'),/不足/)
  act(g,'buy','none')
  act(g,'open')
  at(g,150)
  assert.equal(g.pages[1].balance,-9)
  act(g,'next')
  assert.equal(g.screen,'review')
}
// 验证共享工位锁、等待翻面与异常信息。无参数。
function boundaries() {
  const g=begin()
  act(g,'start','C')
  assert.throws(act.bind(null,g,'start','E'),/工位占用/)
  at(g,10)
  act(g,'flip','pan')
  at(g,13)
  assert.equal(g.stations.pan.phase,'heat')
  assert.throws(act.bind(null,g,'collect','bad'),/未知工位/)
  assert.throws(act.bind(null,g,'start','X'),/未知菜号/)
  g.stock.B=-1
  assert.throws(advance.bind(null,g,1),/第1天 13秒 库存表 B/)
}
test('配置校验、需求与时钟',tables)
test('首单走查、缺货、重复点击与暂停',walkthrough)
test('两日满单、厚底饼铛、夹票回礼和重开',full)
test('第96秒自动入台、迟收与不夹票',timing)
test('零成交、负余额与重复结算',emptyDay)
test('共用饼铛、迟翻与非法状态',boundaries)
