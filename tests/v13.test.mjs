import test from 'node:test'
import assert from 'node:assert/strict'
import {act,advance,createGame,exportSave,hz,restoreGame} from '../src/core/engine.mjs'
import {spendLab,validateFinance,walletCash} from '../src/core/finance.mjs'
import {secretRecipes,newLab,validateLab,researchRecipe,toggleRecipe,dailySongRequest,
  fulfillSongRequest,collectDishSecrets,collectNightSecret} from '../src/core/recipesLab.mjs'
import {createNightMarket,nightAction,advanceNight,settleNightMarket} from '../src/core/nightMarket.mjs'
import {SoundEngine} from '../src/audio/soundEngine.mjs'

// 首日空店收摊，跳过升级，进入可存档的次晨。g 为标题页店铺。
function secondDay(g) {
  act(g,'begin')
  act(g,'open')
  advance(g,150*hz)
  act(g,'next')
  act(g,'buy','none')
}

// 第二日收摊后扩建，挂出堂食、外卖和团单。无参数。
function thirdDay() {
  const g=createGame()
  secondDay(g)
  act(g,'open')
  advance(g,150*hz)
  act(g,'next')
  act(g,'next')
  g.finance.cashAdjust=180
  Object.assign(g.draft,{expand:true,table:true,deliveryOpen:true,group:'sanitation'})
  act(g,'confirm')
  return g
}

// 核对六道秘方的价格、试吃人、开关初值、独立扣款和存读档。无参数。
function research() {
  const catalog={truffleBao:['B',16,2,'小新'],osmanthusMilk:['M',14,2,'阿岚'],
    cheeseCrepe:['E',20,3,'蓝胖子'],saltedYoutiao:['Y',18,3,'周伯'],
    sparkLatte:['M',24,3,'大古'],midnightSkewer:['night',22,5,'广志']}
  assert.deepEqual(Object.keys(secretRecipes),Object.keys(catalog))
  for (const [id,expected] of Object.entries(catalog)) {
    const {dish,price,tip,taster,quote,name,desc}=secretRecipes[id]
    assert.deepEqual([dish,price,tip,taster],expected)
    for (const text of [quote,name,desc]) assert.match(text,/\S/)
    const g=createGame()
    secondDay(g)
    const pages=structuredClone(g.pages)
    Object.assign(g.finance,{cashAdjust:price-walletCash(g),deposit:12,debt:3})
    g.events=[]
    act(g,'researchRecipe',id)
    assert.deepEqual(g.lab,{...newLab(),owned:[id],active:[id]})
    assert.deepEqual(g.events,[{kind:'recipeUnlock',tick:0}])
    assert.deepEqual([walletCash(g),g.finance.deposit,g.finance.debt],[0,12,3])
    assert.deepEqual(g.finance.ledger,[{day:2,kind:'lab',amount:-price,note:'秘方研发费',cashAfter:0}])
    assert.deepEqual(g.pages,pages)
    const saved=exportSave(g)
    assert.equal(exportSave(restoreGame(saved)),saved)
  }
}
test('六道秘方按标价只扣现钱，研发后自动启用并提示，存折、欠款与早点账页不变',research)

// 确认研发失败不会动用存折、写入流水或产生音效。无参数。
function rejected() {
  const g=createGame()
  Object.assign(g.finance,{cashAdjust:29,deposit:100})
  researchRecipe(g,'osmanthusMilk')
  const before=structuredClone(g)
  for (const amount of [0,-1,1.5,'2',Infinity]) assert.throws(spendLab.bind(null,g,amount),/金额/)
  for (const id of ['constructor','unknown',['truffleBao']]) assert.throws(researchRecipe.bind(null,g,id),/编号/)
  assert.throws(researchRecipe.bind(null,g,'truffleBao'),/现钱不足/)
  assert.throws(researchRecipe.bind(null,g,'osmanthusMilk'),/重复/)
  assert.throws(toggleRecipe.bind(null,g,'truffleBao'),/未研发/)
  assert.deepEqual(g,before)
  for (const [kind,amount] of [['lab',1],['secretTip',-2],['songTip',0]]) {
    const ledger=[{...g.finance.ledger[0],kind,amount}]
    assert.throws(validateFinance.bind(null,{...g.finance,ledger},1),/流水金额/)
  }
}
test('拒绝非法金额、错误流水、未知编号、重复研发、现钱不足与未研发开关',rejected)

// 以首日菜包豆浆订单检查缺货、停用、叠加与重交。无参数。
function street() {
  const g=createGame()
  g.finance.cashAdjust=100
  for (const id of ['truffleBao','osmanthusMilk','sparkLatte']) act(g,'researchRecipe',id)
  act(g,'toggleRecipe','truffleBao')
  act(g,'begin')
  act(g,'open')
  const cash=walletCash(g)
  assert.equal(act(g,'deliver','1-1'),false)
  assert.equal(g.lab.tippedDay,null)
  act(g,'start','M')
  advance(g,6*hz)
  act(g,'collect','pot')
  assert.equal(act(g,'deliver','1-1'),true)
  assert.deepEqual(g.lab.tipped,['osmanthusMilk','sparkLatte'])
  assert.equal(walletCash(g),cash+5)
  assert.equal(g.income,6)
  assert.equal(act(g,'deliver','1-1'),false)
  act(g,'toggleRecipe','truffleBao')
  advance(g,56*hz)
  assert.equal(act(g,'deliver','1-6'),true)
  assert.equal(walletCash(g),cash+7)
  assert.equal(g.honors.stats.servedTotal,2)
  assert.equal(g.income,12)
  assert.deepEqual(g.pages,[])
}
test('街坊缺货、停用、重交均不发赏，双豆浆同单叠加，重新启用后菜包可领首赏',street)

// 从同一晨前存档分别走堂食、外卖、团单，核对各渠道的发赏时机。无参数。
function channels() {
  const g=thirdDay()
  for (const id of ['truffleBao','osmanthusMilk','cheeseCrepe']) researchRecipe(g,id)
  const saved=exportSave(g)
  for (const channel of ['table','delivery','group']) {
    const shop=restoreGame(saved), cash=walletCash(shop)
    act(shop,'open')
    Object.assign(shop.stock,{B:4,M:4,E:1})
    if (channel==='table') {
      advance(shop,24*hz)
      assert.ok(act(shop,'deliver',shop.tableOrder.id))
    } else if (channel==='delivery') {
      advance(shop,40*hz)
      act(shop,'accept',true)
      assert.ok(act(shop,'pack'))
      advance(shop,3*hz)
      assert.equal(act(shop,'handoff'),false)
      assert.equal(walletCash(shop),cash)
      advance(shop,13*hz)
      assert.ok(act(shop,'handoff'))
    } else {
      advance(shop,70*hz)
      assert.ok(act(shop,'serveGroup'))
    }
    assert.equal(walletCash(shop),cash+(channel==='group'?4:5))
    assert.equal(shop.honors.stats.servedTotal,1)
    assert.equal(shop.lab.tipped.length,2)
  }
}
test('堂食、外卖和团单均按整单交付发赏，封袋和提前递窗不算交付',channels)

// 做一碗馄饨并结清盈利。无参数，返回待入账的终局。
function profitableNight() {
  const m=createNightMarket()
  nightAction(m,'start','W')
  advanceNight(m,7*hz)
  nightAction(m,'collect','soup')
  nightAction(m,'deliver',2)
  nightAction(m,'close')
  return m
}

// 逐日检查白天与夜市共用的首赏记录，以及保本、亏损、停用和同日再次盈利。无参数。
function dailyTips() {
  const g=createGame()
  g.finance.cashAdjust=140
  for (const id of Object.keys(secretRecipes)) researchRecipe(g,id)
  for (const loss of [false,true]) {
    const m=createNightMarket()
    if (loss) nightAction(m,'start','K')
    nightAction(m,'close')
    assert.equal(settleNightMarket(g,m),0)
  }
  toggleRecipe(g,'midnightSkewer')
  settleNightMarket(g,profitableNight())
  assert.deepEqual(g.lab.tipped,[])
  toggleRecipe(g,'midnightSkewer')
  for (const day of [1,2]) {
    if (day===2) secondDay(g)
    const cash=walletCash(g), pages=structuredClone(g.pages)
    assert.equal(settleNightMarket(g,profitableNight()),5)
    assert.equal(g.finance.ledger.at(-2).kind,'nightMarket')
    assert.equal(g.finance.ledger.at(-1).kind,'secretTip')
    assert.equal(walletCash(g),cash+10)
    assert.equal(collectDishSecrets(g,[...'BBMMEY']),13)
    assert.equal(collectDishSecrets(g,[...'BMEY']),0)
    assert.equal(collectNightSecret(g),0)
    assert.equal(settleNightMarket(g,profitableNight()),5)
    assert.equal(walletCash(g),cash+28)
    assert.equal(g.lab.tippedDay,day)
    assert.deepEqual(new Set(g.lab.tipped),new Set(Object.keys(secretRecipes)))
    assert.deepEqual(g.pages,pages)
  }
}
test('六道秘方每日各赏一次，十三香只在启用后首局盈利时另发五文，跨日可再领',dailyTips)

// 核对点歌搭配、种子隔离、换曲、跨日领赏和读档后重领限制。无参数。
function songs() {
  const guests={teahouse:'周伯',morning:'大古',festival:'小新',night:'蓝胖子'}, seen=new Set()
  for (let seed=0;seed<32;seed++) {
    const g=createGame(seed), req=dailySongRequest(g)
    assert.equal(req.guest,guests[req.track])
    assert.match(req.line,/\S/)
    assert.deepEqual(dailySongRequest(createGame(seed)),req)
    assert.equal(g.seed,seed)
    seen.add(req.track)
  }
  assert.deepEqual(seen,new Set(Object.keys(guests)))
  const g=createGame()
  g.finance.cashAdjust=148
  assert.deepEqual(fulfillSongRequest(g),{...dailySongRequest(g),tip:2})
  assert.ok(g.honors.unlocked.includes('rich_boss'))
  secondDay(g)
  act(g,'setTrack','auto')
  const pages=structuredClone(g.pages), cash=walletCash(g), req=dailySongRequest(g)
  assert.deepEqual(act(g,'fulfillSong'),{...req,tip:2})
  assert.deepEqual([g.honors.track,g.lab.songDay,walletCash(g)],[req.track,2,cash+2])
  assert.deepEqual(g.finance.ledger.at(-1),{day:2,kind:'songTip',note:'街坊点歌小费',amount:2,cashAfter:cash+2})
  assert.deepEqual(g.pages,pages)
  const saved=exportSave(g), loaded=restoreGame(saved)
  assert.equal(exportSave(loaded),saved)
  act(loaded,'setTrack','auto')
  const before=structuredClone(loaded)
  assert.throws(act.bind(null,loaded,'fulfillSong'),/重复/)
  assert.deepEqual(loaded,before)
}
test('四组点歌可复现且不改种子，每日换曲加两文，读档和手动换曲后均不能重领',songs)

// 模拟第二笔口碑赏或点歌小费溢出，检查失败后没有部分入账。无参数。
function overflow() {
  const g=createGame()
  g.finance.cashAdjust=100
  for (const id of ['osmanthusMilk','sparkLatte','midnightSkewer']) researchRecipe(g,id)
  g.finance.cashAdjust=Number.MAX_SAFE_INTEGER-3
  const before=structuredClone(g)
  assert.throws(collectDishSecrets.bind(null,g,['M']),/金融/)
  assert.deepEqual(g,before)
  const m=profitableNight()
  g.finance.cashAdjust=Number.MAX_SAFE_INTEGER-5
  const night=structuredClone(g)
  assert.throws(settleNightMarket.bind(null,g,m),/金融/)
  assert.equal(m.settled,false)
  assert.deepEqual(g,night)
  g.finance.cashAdjust=Number.MAX_SAFE_INTEGER
  const song=structuredClone(g)
  assert.throws(fulfillSongRequest.bind(null,g),/金融/)
  assert.deepEqual(g,song)
}
test('叠加口碑赏、夜市盈利与点歌入账溢出时不留半笔流水或消耗领赏机会',overflow)

// 对照各版旧档的账户，检查仅在缺少整个研发室字段时迁移。无参数。
function legacy() {
  const g=createGame()
  secondDay(g)
  const plain=JSON.parse(exportSave(g))
  act(g,'petCat')
  const active=JSON.parse(exportSave(g))
  for (let version=2;version<=12;version++) {
    const save={...(version<6?plain:active),version}
    delete save.lab
    const loaded=restoreGame(JSON.stringify(save))
    assert.deepEqual(loaded.lab,{owned:[],active:[],tippedDay:null,tipped:[],songDay:null})
    if (version>=6) assert.deepEqual(loaded.finance,g.finance)
    act(loaded,'fulfillSong')
    const updated=exportSave(loaded)
    assert.equal(exportSave(restoreGame(updated)),updated)
  }
}
test('v2 至 v12 旧档缺少研发室时建立空记录，保留钱庄资产并可再次存读',legacy)

// 对直调、导出与恢复逐一检查五个字段、清单约束及领赏日边界。无参数。
function invalidSaves() {
  const g=createGame()
  secondDay(g)
  const save=JSON.parse(exportSave(g)), empty=newLab(), id='truffleBao'
  validateLab({...empty,tippedDay:1},2)
  validateLab({...empty,tippedDay:2,tipped:[id],songDay:1},2)
  const invalid=[null,[],{},{...empty,extra:true},{...empty,active:[id]},{...empty,tipped:[id]}]
  for (const key of Object.keys(empty)) {
    const missing={...empty}
    delete missing[key]
    invalid.push(missing)
  }
  for (const key of ['owned','active','tipped'])
    for (const list of [null,'B',[id,id],['constructor'],['unknown'],[[id]]])
      invalid.push({...empty,owned:[id],tippedDay:1,[key]:list})
  for (const key of ['songDay','tippedDay'])
    for (const date of [0,1.5,3,'2']) invalid.push({...empty,[key]:date})
  for (const lab of invalid) {
    assert.throws(validateLab.bind(null,lab,2),/秘方/)
    assert.throws(exportSave.bind(null,{...g,lab}),/秘方/)
    assert.throws(restoreGame.bind(null,JSON.stringify({...save,lab})),/秘方/)
  }
}
test('拒绝残缺或多余字段、重复或未知秘方、越权启用、无日期打赏与越界日期',invalidSaves)

// 对比开门前后的完整存档，核对当天交付、点歌、开关、追加研发及夜市回退。无参数。
function replay() {
  const g=thirdDay()
  researchRecipe(g,'truffleBao')
  researchRecipe(g,'midnightSkewer')
  const saved=exportSave(g)
  act(g,'open')
  assert.ok(act(g,'deliver','3-1'))
  act(g,'toggleRecipe','truffleBao')
  advance(g,150*hz)
  act(g,'fulfillSong')
  act(g,'researchRecipe','osmanthusMilk')
  settleNightMarket(g,profitableNight())
  assert.deepEqual(g.lab.tipped,['truffleBao','midnightSkewer'])
  act(g,'replayDay')
  assert.equal(exportSave(g),saved)
  assert.deepEqual(g.events,[])
}
test('重玩保留晨前研发，撤回开门后的口碑赏、点歌、曲目、研发、开关与钱庄流水',replay)

// 在模拟音频时钟上核对蒸气和四个上行音的频率及起音顺序。无参数。
function sounds() {
  const sound=new SoundEngine(), tones=[], noises=[]
  sound.ctx={currentTime:2}
  sound.fx='音效'
  // 记录乐音。args 依次为输出、频率、起点、时长和音量。
  sound.tone=function(...args) { tones.push(args) }
  // 记录蒸气声。args 依次为输出、起点、中心频率、时长、音量和品质因数。
  sound.noise=function(...args) { noises.push(args) }
  sound.cue('recipeUnlock')
  assert.equal(noises.length,1)
  assert.deepEqual(noises[0].slice(0,2),[sound.fx,2])
  assert.ok(noises[0][3]>0 && noises[0][3]<0.3 && noises[0][4]>0)
  assert.equal(tones.length,4)
  let previous=2
  for (const [i,midi] of [84,88,91,96].entries()) {
    const [out,freq,start,len,volume]=tones[i]
    assert.equal(out,sound.fx)
    assert.equal(freq,440*2**((midi-69)/12))
    assert.ok(start>previous && len>0 && volume>0)
    previous=start
  }
}
test('研发成功音效先有短促蒸气，再依次奏响 C6、E6、G6、C7',sounds)
