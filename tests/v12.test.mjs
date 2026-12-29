import test from 'node:test'
import assert from 'node:assert/strict'
import {act,advance,createGame,exportSave,hz,restoreGame} from '../src/core/engine.mjs'
import {newFinance,validateFinance,walletCash} from '../src/core/finance.mjs'
import {advanceRush,buildRushShareText,createRush,newRush,rushAction,rushRank,rushRecipes,
  settleRush,validateRush} from '../src/core/rush.mjs'
import {SoundEngine} from '../src/audio/soundEngine.mjs'

// 逐灶核对开工、翻面、收餐、再次开工和等待期间的库存。无参数。
function stations() {
  const m=createRush(17)
  assert.deepEqual(m.stock,{B:1,M:1,E:1,Y:1})
  for (const [dish,name,station,steps,count] of [
    ['B','菜包','steamer',[150],2],['M','豆浆','milk',[120],2],
    ['E','鸡蛋饼','pan',[90,90],1],['Y','油条','fryer',[90,90],2]]) {
    const recipe={name,station,steps,yield:count}
    if (steps.length===2) recipe.flip=true
    assert.deepEqual(rushRecipes[dish],recipe)
    for (const [i,frames] of steps.entries()) {
      assert.equal(rushAction(m,'cook',station),true)
      advanceRush(m,frames-1)
      assert.equal(m.stations[station].phase,'heat')
      assert.equal(rushAction(m,'cook',station),false)
      advanceRush(m,11)
      assert.equal(m.stations[station].phase,i===steps.length-1?'ready':'flip')
      assert.equal(m.stock[dish],1)
    }
    rushAction(m,'cook',station)
    assert.equal(m.stock[dish],1+count)
    assert.equal(m.stations[station].phase,'idle')
    rushAction(m,'cook',station)
    assert.equal(m.stations[station].remaining,steps[0])
  }
}
test('四座灶台一键开工、翻饼或抖筷、收餐，重复按键不重置加热',stations)

// 检查独立种子、评委轮换、满席等待、超时和一次跨过整局的帧边界。无参数。
function schedule() {
  const m=createRush(0), batch=createRush(0)
  assert.deepEqual(m,batch)
  assert.equal(m.limit,3600)
  assert.deepEqual(m.events,[{kind:'rushGong',tick:0}])
  assert.equal(m.slots.length,3)
  advanceRush(m,44)
  assert.equal(m.slots[2],null)
  advanceRush(m,1)
  assert.equal(m.slots[2].at,45)
  advanceRush(m,1034)
  assert.equal(m.left,0)
  advanceRush(m,1)
  assert.equal(m.left,2)
  assert.deepEqual(m.slots.slice(0,2),[null,null])
  advanceRush(m,45)
  assert.equal(m.slots[0].guest,'唐')
  assert.equal(m.left,3)
  advanceRush(m,3599-m.tick)
  assert.equal(m.phase,'play')
  advanceRush(m,1)
  advanceRush(m,10)
  advanceRush(batch,5000)
  assert.deepEqual(m,batch)
  assert.deepEqual([m.tick,m.phase],[3600,'done'])
  assert.deepEqual(m.events.at(-1),{kind:'rushGong',tick:3600})
  const judges=['周','许','岚','唐','shin','dora','ultra']
  assert.ok(m.orders.length>judges.length)
  for (const [i,order] of m.orders.entries()) {
    assert.equal(order.guest,judges[i%7])
    assert.equal(order.expires-order.at,1080)
    assert.ok([1,2].includes(order.dishes.length))
    assert.equal(new Set(order.dishes).size,order.dishes.length)
    for (const dish of order.dishes) assert.ok(Object.hasOwn(rushRecipes,dish))
  }
  assert.throws(rushAction.bind(null,m,'finish'),/已结束/)
}
test('开局两席，45 帧补位，七位评委循环出单，逐段推进与整局推进均在第 3600 帧收锣',schedule)

// 核对非法输入、缺货时整单不扣、极速奖励的含等号边界和提前收锣。无参数。
function delivery() {
  const m=createRush(42)
  for (const seed of [-1,1.5,2**32,'1']) assert.throws(createRush.bind(null,seed),/种子/)
  for (const frames of [-1,0.1,Infinity]) assert.throws(advanceRush.bind(null,m,frames),/帧数/)
  for (const station of ['pot','toString',['pan']]) assert.throws(rushAction.bind(null,m,'cook',station),/灶台/)
  for (const slot of [-1,3,'1',0.5]) assert.throws(rushAction.bind(null,m,'deliver',slot),/席位/)
  assert.throws(rushAction.bind(null,m,'flip','pan'),/动作/)
  assert.equal(rushAction(m,'deliver',2),false)
  m.slots[0].dishes=['B','E']
  m.slots[1].dishes=['M']
  m.stock.E=0
  assert.equal(rushAction(m,'deliver',0),false)
  assert.equal(m.stock.B,1)
  assert.equal(m.served,0)
  m.stock.E=1
  advanceRush(m,540)
  assert.equal(rushAction(m,'deliver',0),true)
  assert.equal(rushAction(m,'deliver',0),false)
  assert.equal(m.score,250)
  advanceRush(m,1)
  assert.equal(rushAction(m,'deliver',1),true)
  assert.deepEqual([m.score,m.served,m.maxCombo],[350,2,2])
  assert.deepEqual(m.stock,{B:0,M:0,E:0,Y:1})
  rushAction(m,'finish')
  advanceRush(m,3600)
  assert.deepEqual(m.events.at(-1),{kind:'rushGong',tick:541})
  assert.throws(rushAction.bind(null,m,'cook','milk'),/结束/)
}
test('坏输入报错，缺货不扣菜，剩一半耐心仍奖 50 分，提前收锣冻结终局',delivery)

// 保留第二位评委，逐单交付第一席的单份菜包以便精确对分。m 为赛局，count 为交付次数。
function serveBuns(m,count) {
  m.stock.B=count
  for (let i=0;i<count;i++) {
    if (!m.slots[0]) advanceRush(m,m.fever?30:45)
    m.slots[0].dishes=['B']
    assert.equal(rushAction(m,'deliver',0),true)
  }
}

// 验证连击进档、沸腾续杯、分数上限和补位耐心下限。无参数。
function combo() {
  const m=createRush(8)
  serveBuns(m,5)
  assert.deepEqual([m.tick,m.combo,m.score,m.fever],[180,5,826,480])
  assert.deepEqual(m.events.at(-1),{kind:'feverStart',tick:180})
  advanceRush(m,29)
  assert.equal(m.slots[0],null)
  advanceRush(m,1)
  assert.ok(m.slots[0].patience<1080)
  serveBuns(m,1)
  assert.equal(m.score-826,375)
  serveBuns(m,4)
  assert.deepEqual([m.tick,m.combo,m.fever],[330,10,480])
  assert.deepEqual(m.events.at(-1),{kind:'feverStart',tick:330})
  serveBuns(m,14)
  assert.equal(m.orders.at(-1).points,825)
  serveBuns(m,1)
  assert.equal(m.orders.at(-1).points,900)
  serveBuns(m,7)
  assert.equal(m.orders.at(-1).points,900)
  assert.equal(m.orders.at(-1).patience,720)
  assert.equal(m.maxCombo,32)
}
test('第四单 1.25 倍四舍五入，第五单起火，30 帧补位，每满五连击续杯，倍率封顶三倍再翻倍',combo)

// 对照沸腾中的两段翻面、双速结束前后的同一锅和超时离席。无参数。
function heatAndTimeout() {
  const m=createRush(9)
  serveBuns(m,5)
  rushAction(m,'cook','milk')
  rushAction(m,'cook','pan')
  advanceRush(m,45)
  assert.equal(m.stations.pan.phase,'flip')
  rushAction(m,'cook','pan')
  advanceRush(m,14)
  assert.equal(m.stations.milk.phase,'heat')
  advanceRush(m,1)
  assert.equal(m.stations.milk.phase,'ready')
  advanceRush(m,30)
  assert.equal(m.stations.pan.phase,'ready')
  advanceRush(m,380)
  rushAction(m,'cook','steamer')
  advanceRush(m,10)
  assert.deepEqual([m.fever,m.combo,m.stations.steamer.remaining],[0,5,130])
  advanceRush(m,129)
  assert.equal(m.stations.steamer.phase,'heat')
  advanceRush(m,1)
  assert.equal(m.stations.steamer.phase,'ready')
  serveBuns(m,5)
  assert.equal(m.fever,480)
  advanceRush(m,1079-m.tick)
  assert.ok(m.fever>0)
  advanceRush(m,1)
  assert.deepEqual([m.left,m.combo,m.fever,m.maxCombo],[1,0,0,10])
  assert.equal(m.events.at(-1).kind,'leave')
}
test('沸腾使煮浆和翻饼耗时减半，跨期按实际帧加热，超时立即断连熄火',heatAndTimeout)

// 构造指定成绩的已收锣赛局。score 为得分，served 为交付数，maxCombo 为最高连击。
function finished(score,served,maxCombo) {
  const m=createRush(1)
  Object.assign(m,{score,served,maxCombo})
  rushAction(m,'finish')
  return m
}

// 核对每档上下边界、钱庄入账、荣誉、口令及重复结算的副作用。无参数。
function rewards() {
  const g=createGame(), seed=g.seed
  assert.throws(settleRush.bind(null,g,createRush(1)),/未结束/)
  const zero=act(g,'settleRush',finished(0,0,0))
  assert.equal(zero.prize,0)
  assert.equal(zero.isNewBest,false)
  assert.deepEqual(g.finance,newFinance())
  assert.equal(g.rush.plays,1)
  const ranks=[[0,'novice','见习学徒',3],[800,'skilled','街巷熟手',6],[1500,'chef','老街名厨',10],
    [2400,'master','金牌厨圣',16],[3500,'legend','传说光之厨神',25]]
  for (const [i,[min,id,name,prize]] of ranks.entries()) {
    const rank={id,name,prize}
    assert.deepEqual(rushRank(min),rank)
    if (i) assert.equal(rushRank(min-1).id,ranks[i-1][1])
    const score=Math.max(150,min), served=Math.ceil(score/200), maxCombo=Math.min(served,7)
    const m=finished(score,served,maxCombo), cash=walletCash(g)
    const result=act(g,'settleRush',m)
    assert.deepEqual(result,{score,served,maxCombo,rank,prize,isNewBest:true})
    assert.deepEqual(g.finance.ledger.at(-1),{day:1,kind:'rushPrize',amount:prize,note:'老街厨王争霸赛奖金',cashAfter:cash+prize})
    const text=buildRushShareText(result)
    for (const part of [name,score+'分',maxCombo+'连击','https://xiaole-cumt.github.io/pixel-breakfast-shop/'])
      assert.ok(text.includes(part))
    const before=structuredClone(g)
    assert.throws(settleRush.bind(null,g,m),/已结算/)
    assert.deepEqual(g,before)
  }
  assert.deepEqual([g.day,g.seed,g.pages,g.honors.stats.servedTotal],[1,seed,[],0])
  assert.equal(g.honors.stats.maxWealth,walletCash(g))
  assert.equal(g.finance.ledger.length,5)
}
test('五档段位逐档发奖，零单无流水，重复结算报错，微信口令含战绩与在线链接',rewards)

// 验证同分以连击排位、落榜保留个人纪录，入账溢出不得提交成绩。无参数。
function ranking() {
  const g=createGame()
  for (const [score,combo] of [[1800,10],[2400,7],[3200,6],[2400,8],[3600,9],[2700,9],[2300,8]])
    settleRush(g,finished(score,10,combo))
  assert.deepEqual([g.rush.bestScore,g.rush.bestCombo,g.rush.plays],[3600,10,7])
  const expected=[[3600,9],[3200,6],[2700,9],[2400,8],[2400,7]]
  assert.equal(g.rush.board.length,5)
  for (const [i,[score,maxCombo]] of expected.entries())
    assert.deepEqual(g.rush.board[i],{score,served:10,maxCombo,rank:rushRank(score).id,day:1})
  g.finance.cashAdjust=Number.MAX_SAFE_INTEGER
  const before=structuredClone(g), m=finished(4000,10,10)
  assert.throws(settleRush.bind(null,g,m),/金融/)
  assert.equal(m.settled,false)
  assert.deepEqual(g,before)
}
test('前五按分数和连击降序，落榜仍保留最高连击，入账失败不改榜单或消耗结算机会',ranking)

// 空店完成第一天，取得可存档的次晨店铺。无参数。
function secondDay() {
  const g=createGame()
  act(g,'begin')
  act(g,'open')
  advance(g,150*hz)
  act(g,'next')
  act(g,'buy','none')
  return g
}

// 逐版迁移缺少战绩的旧档，验证带奖战绩可以完整往返。无参数。
function legacy() {
  const g=secondDay(), plain=JSON.parse(exportSave(g))
  act(g,'petCat')
  const active=JSON.parse(exportSave(g))
  for (let version=2;version<=11;version++) {
    const save={...(version<6?plain:active),version}
    delete save.rush
    const loaded=restoreGame(JSON.stringify(save))
    assert.deepEqual(loaded.rush,newRush())
    if (version>=6) assert.deepEqual(loaded.finance,g.finance)
    const m=createRush(7)
    assert.ok(rushAction(m,'deliver',0))
    rushAction(m,'finish')
    act(loaded,'settleRush',m)
    const saved=exportSave(loaded)
    assert.equal(exportSave(restoreGame(saved)),saved)
    assert.deepEqual(restoreGame(saved).rush,loaded.rush)
  }
}
test('v2 至 v11 旧档缺失战绩自动补空，结算后榜单与钱庄可完整存读',legacy)

// 对直调、存档、读档逐项验证损坏的战绩与错误流水。无参数。
function invalidSaves() {
  const g=secondDay()
  settleRush(g,finished(800,5,4))
  const save=JSON.parse(exportSave(g)), r=g.rush, row=r.board[0]
  const invalid=[null,{},[],{...r,extra:1},{...r,plays:-1},{...r,plays:0},{...r,bestScore:801},
    {...r,bestCombo:3},{...r,board:null},{...r,plays:6,board:Array(6).fill(row)},
    {...r,plays:2,board:[{...row,maxCombo:3},row]}]
  for (const bad of [null,{}, {...row,extra:1},{...row,score:-1},{...row,served:3},{...row,served:4.2},
    {...row,maxCombo:'4'},{...row,rank:'novice'},{...row,day:0},{...row,day:3}])
    invalid.push({...r,board:[bad]})
  for (const rush of invalid) {
    assert.throws(validateRush.bind(null,rush,2),/厨王赛/)
    assert.throws(exportSave.bind(null,{...g,rush}),/厨王赛/)
    assert.throws(restoreGame.bind(null,JSON.stringify({...save,rush})),/厨王赛/)
  }
  const ledger=[{...g.finance.ledger[0],amount:-6}]
  assert.throws(validateFinance.bind(null,{...g.finance,ledger},2),/流水金额/)
}
test('拒绝战绩空值、非法计数、错误段位、日期越界、榜单过长或乱序和负奖金',invalidSaves)

// 在晨前和收摊后分别结算，重玩只撤回开门后的战绩、奖金和荣誉。无参数。
function replay() {
  const g=secondDay()
  act(g,'open')
  advance(g,150*hz)
  act(g,'next')
  act(g,'next')
  act(g,'confirm')
  act(g,'settleRush',finished(150,1,1))
  g.finance.cashAdjust+=130-walletCash(g)
  const saved=exportSave(g)
  act(g,'open')
  advance(g,150*hz)
  const pages=structuredClone(g.pages)
  act(g,'settleRush',finished(3500,12,12))
  assert.deepEqual(g.pages,pages)
  assert.equal(g.rush.plays,2)
  assert.ok(g.honors.unlocked.includes('rich_boss'))
  act(g,'replayDay')
  assert.equal(exportSave(g),saved)
  assert.deepEqual(g.events,[])
}
test('重玩当日同步撤销收摊后刷榜、奖金及财富荣誉，保留晨前战绩',replay)

// 采集模拟时钟上的五声琶音、锣槌噪声与金属余响。无参数。
function sounds() {
  const sound=new SoundEngine(), tones=[], noises=[]
  sound.ctx={currentTime:2}
  sound.fx='音效'
  // 记录音高与包络。args 依次为总线、频率、起点、时长、音量、波形和起音时长。
  sound.tone=function(...args) { tones.push(args) }
  // 记录短促槌击。args 依次为总线、起点、中心频率、时长和音量。
  sound.noise=function(...args) { noises.push(args) }
  sound.cue('feverStart')
  assert.equal(tones.length,5)
  for (const [i,midi] of [72,74,76,79,81].entries()) {
    const [out,freq,t,len,v]=tones[i]
    assert.equal(out,sound.fx)
    assert.equal(freq,440*2**((midi-69)/12))
    assert.ok(len>0 && v>0 && (i===0?t===2:t>tones[i-1][2]))
  }
  tones.length=0
  sound.cue('rushGong')
  assert.equal(noises.length,1)
  assert.deepEqual(noises[0].slice(0,2),[sound.fx,2])
  assert.ok(tones.length>=3)
  for (const [out,freq,t,len,v] of tones) {
    assert.equal(out,sound.fx)
    assert.ok(freq[0]>freq.at(-1) && t===2 && len>noises[0][3] && v>0)
  }
}
test('沸腾五声依次上行，开赛收锣由短促槌击和多层下滑泛音合成',sounds)
