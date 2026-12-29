import test from 'node:test'
import assert from 'node:assert/strict'
import {act,advance,createGame,exportSave,hz,restoreGame} from '../src/core/engine.mjs'
import {walletCash} from '../src/core/finance.mjs'
import {honors} from '../src/core/honors.mjs'
import {almanac,bossTitle,buildShareText,drawFortune,fortunes,newSocial,validateSocial} from '../src/core/social.mjs'
import {SoundEngine} from '../src/audio/soundEngine.mjs'

// 首日空店收摊，不买升级，进入可存档的第二天。g 为标题页店铺。
function secondDay(g) {
  act(g,'begin')
  act(g,'open')
  advance(g,150*hz)
  act(g,'next')
  act(g,'buy','none')
}

// 遍历相邻种子，核对八支签、直调与指令的一致性及随机序列隔离。无参数。
function fortunePool() {
  const amounts={top:6,wealth:5,youtiao:4,light:4,mahjong:3,tofu:3,warm:2,relax:1}
  const seen=new Set()
  let changedByDay=false
  assert.deepEqual(Object.keys(fortunes),Object.keys(amounts))
  for (let seed=0;seed<32;seed++) {
    const g=createGame(seed), other=createGame(seed)
    const result=act(g,'drawFortune')
    assert.deepEqual(result,drawFortune(createGame(seed)))
    assert.deepEqual(result,{id:result.id,...fortunes[result.id]})
    assert.equal(result.amount,amounts[result.id])
    assert.match(result.name,/ · /)
    assert.match(result.poem,/。$/)
    assert.equal(walletCash(g),result.amount)
    assert.equal(g.seed,seed)
    seen.add(result.id)
    other.day=2
    if (drawFortune(other).id!==result.id) changedByDay=true
  }
  assert.deepEqual(seen,new Set(Object.keys(amounts)))
  assert.ok(changedByDay)
}
test('八支签均可摇出，签面和赏金可复现，日序参与抽取且不推进巷口种子',fortunePool)

// 核对跨日领赏、同日读档防重复以及白天账页隔离。无参数。
function dailyReward() {
  const g=createGame()
  assert.deepEqual(g.social,{fortuneDay:null,fortuneId:null,totalFortunes:0})
  drawFortune(g)
  secondDay(g)
  const pages=structuredClone(g.pages), cash=walletCash(g)
  const {id,amount}=act(g,'drawFortune')
  assert.deepEqual(g.social,{fortuneDay:2,fortuneId:id,totalFortunes:2})
  assert.deepEqual(g.pages,pages)
  assert.equal(walletCash(g),cash+amount)
  assert.deepEqual(g.finance.ledger.at(-1),{day:2,kind:'fortune',note:'红竹求签赏金',amount,cashAfter:cash+amount})
  const saved=exportSave(g), loaded=restoreGame(saved)
  assert.equal(exportSave(loaded),saved)
  assert.deepEqual(loaded.events,[])
  for (const game of [g,loaded]) {
    const before=structuredClone(game)
    assert.throws(act.bind(null,game,'drawFortune'),/今日已求签/)
    assert.throws(drawFortune.bind(null,game),/今日已求签/)
    assert.deepEqual(game,before)
  }
}
test('每日只入一笔钱庄流水，隔日可再摇，读档不重播也不能重领',dailyReward)

// 验证财富过线触发荣誉，金额溢出或种子非法时不消耗求签机会。无参数。
function rewardBoundary() {
  const g=createGame()
  g.finance.cashAdjust=149
  const {amount}=drawFortune(g)
  assert.equal(g.honors.stats.maxWealth,149+amount)
  assert.deepEqual(g.events,[{kind:'bambooShake',tick:0},{kind:'honorWin',tick:0,newly:['rich_boss']}])
  const bad=createGame()
  bad.finance.cashAdjust=Number.MAX_SAFE_INTEGER
  const before=structuredClone(bad)
  assert.throws(drawFortune.bind(null,bad),/金融/)
  assert.deepEqual(bad,before)
  for (const seed of [-1,0.5,2**32])
    assert.throws(drawFortune.bind(null,{...createGame(),seed}),/求签种子非法/)
}
test('赏金可触发财富荣誉，入账失败不记签、不响铃',rewardBoundary)

// 模拟各版旧档，确认迁移只补求签记录，保留已有的金融资产。无参数。
function oldSaves() {
  const g=createGame()
  secondDay(g)
  const plain=JSON.parse(exportSave(g))
  act(g,'petCat')
  const active=JSON.parse(exportSave(g))
  for (const version of [2,3,4,5,6,7,8,9]) {
    const data={...(version<6?plain:active),version}
    delete data.social
    const loaded=restoreGame(JSON.stringify(data))
    assert.deepEqual(loaded.social,newSocial())
    if (version>=6) assert.deepEqual(loaded.finance,g.finance)
    act(loaded,'drawFortune')
    assert.equal(restoreGame(exportSave(loaded)).social.totalFortunes,1)
  }
}
test('第 2 至 9 版旧档缺少求签记录时可正常迁移、摇签和再次存读',oldSaves)

// 同时检查读档、写档和直接校验的坏档边界。无参数。
function invalidSocial() {
  const g=createGame()
  secondDay(g)
  const save=JSON.parse(exportSave(g)), valid={fortuneDay:2,fortuneId:'top',totalFortunes:1}
  validateSocial(valid,2)
  for (const social of [null,[],{},42,{...newSocial(),fortuneId:'warm'},{...newSocial(),fortuneDay:1},
    {...valid,fortuneDay:null},{...valid,fortuneDay:0},{...valid,fortuneDay:1.5},{...valid,fortuneDay:3},
    {...valid,fortuneId:null},{...valid,fortuneId:'constructor'},{...valid,fortuneId:'unknown'},
    {...valid,totalFortunes:-1},{...valid,totalFortunes:0.5},{...valid,totalFortunes:3},{...valid,totalFortunes:'1'}]) {
    assert.throws(validateSocial.bind(null,social,2),/求签/)
    assert.throws(restoreGame.bind(null,JSON.stringify({...save,social})),/求签/)
    assert.throws(exportSave.bind(null,{...g,social}),/求签/)
  }
}
test('拒绝残缺求签记录、非法签号、未来日序及不可能的累计次数',invalidSocial)

// 先在营业中求签再回退，随后改在晨前求签，确认重玩保留开门前的奖励。无参数。
function replayFortune() {
  const g=createGame()
  secondDay(g)
  drawFortune(g)
  act(g,'open')
  advance(g,150*hz)
  act(g,'next')
  act(g,'next')
  act(g,'confirm')
  const saved=exportSave(g)
  act(g,'open')
  const result=act(g,'drawFortune')
  advance(g,150*hz)
  act(g,'replayDay')
  assert.equal(exportSave(g),saved)
  assert.deepEqual(act(g,'drawFortune'),result)
  const drawn=exportSave(g)
  act(g,'open')
  advance(g,150*hz)
  act(g,'replayDay')
  assert.equal(exportSave(g),drawn)
  assert.throws(act.bind(null,g,'drawFortune'),/今日已求签/)
}
test('重玩同步回退开门后的签面、荣誉和赏金，保留晨前已求的签',replayFortune)

// 逐层叠加成就并让财富回落，检验八级称号门槛与优先级。无参数。
function titlePriority() {
  const g=createGame(), {stats}=g.honors
  Object.assign(stats,{servedTotal:9,pets:2,mahjongWins:1,doudizhuWins:1})
  assert.equal(bossTitle(g),'返乡创业新掌柜')
  stats.servedTotal++
  assert.equal(bossTitle(g),'热乎手艺人')
  stats.pets++
  assert.equal(bossTitle(g),'猫主子御用厨师')
  g.shop.owned.push('tier1','tier2')
  assert.equal(bossTitle(g),'双开间金牌老板')
  stats.doudizhuWins++
  assert.equal(bossTitle(g),'茶室双栖雀神')
  stats.festivalWins++
  assert.equal(bossTitle(g),'茶室双栖雀神')
  g.cameos.completed.push('shin_action')
  assert.equal(bossTitle(g),'光与烟火守护神')
  Object.assign(g.finance,{cashAdjust:120,deposit:30})
  assert.equal(bossTitle(g),'老街小财神')
  stats.maxWealth=150
  g.finance.cashAdjust--
  assert.equal(bossTitle(g),'光与烟火守护神')
  g.finance.cashAdjust++
  g.honors.unlocked=Object.keys(honors)
  assert.equal(bossTitle(g),'传奇老街大掌柜')
}
test('八种掌柜称号按优先级动态切换，财富以当前现钱加存款为准',titlePriority)

// 核对微信单段口令中各项实时数值、摆件名和在线链接。无参数。
function shareText() {
  const g=createGame()
  secondDay(g)
  assert.match(buildShareText(g),/已收摆件0\/3/)
  Object.assign(g.honors.stats,{servedTotal:27,doudizhuWins:4,mahjongWins:3})
  g.honors.unlocked.push('first_bag','landlord_win','mahjong_win','cameo_hero')
  g.cameos.trophies.push('doorCharm','spark')
  Object.assign(g.finance,{cashAdjust:45,deposit:13})
  const before=structuredClone(g), text=buildShareText(g)
  assert.doesNotMatch(text,/[\r\n]/)
  for (const part of ['晨光早点铺','茶室双栖雀神','营业第2天',`总财富${walletCash(g)+13}文`,'早饭27份',
    '荣誉4/12','斗地主4胜','麻将3胜','摆件2/3','迷你任意门','发光神光棒','https://xiaole-cumt.github.io/pixel-breakfast-shop/'])
    assert.ok(text.includes(part),part)
  assert.doesNotMatch(text,/动感超人贴纸/)
  assert.deepEqual(g,before)
}
test('微信战绩含当前称号、营业数据、两类胜场、实收摆件和在线网址',shareText)

// 检查十位街坊的身份唯一性及各页必填文字。无参数。
function neighbors() {
  const ids=new Set(), names=[]
  for (const person of almanac) {
    for (const key of ['id','name','tag','favorite','bio','quote']) assert.match(person[key],/\S/)
    ids.add(person.id)
    names.push(person.name)
  }
  assert.equal(ids.size,10)
  assert.deepEqual(names,['周伯','许姨','阿岚','小唐','小新','蓝胖子','大古','广志','南方阿甜','北方老陈'])
}
test('人物志十位街坊各有唯一编号、称呼、标签、口味、小传和语录',neighbors)

// 在模拟音频时钟上核对四轮摇筒与最后一声落签。无参数。
function bambooSound() {
  const sound=new SoundEngine(), noises=[], tones=[]
  sound.ctx={currentTime:5}
  sound.fx='音效'
  // 记录摩擦声。args 依次为总线、起点、频率、时长、音量和品质因数。
  sound.noise=function(...args) { noises.push(args) }
  // 记录竹木敲击和落签声。args 依次为总线、频率、起点、时长、音量、波形和起音时长。
  sound.tone=function(...args) { tones.push(args) }
  sound.cue('bambooShake')
  assert.equal(noises.length,4)
  assert.equal(tones.length,5)
  let end=sound.ctx.currentTime
  for (const [i,[out,at,f,len,v]] of noises.entries()) {
    assert.equal(out,sound.fx)
    assert.ok(at>=end && f>0 && len>0 && v>0)
    const [bus,freq,t,duration,volume,type]=tones[i]
    assert.equal(bus,sound.fx)
    assert.equal(type,'triangle')
    assert.ok(freq>0 && t>=at && t<at+len && duration>0 && volume>0)
    end=t+duration
  }
  const [out,f,t,len,v,type]=tones.at(-1)
  assert.equal(out,sound.fx)
  assert.equal(type,'sine')
  assert.ok(t>end && f>tones[3][1] && len>tones[3][3] && v>0)
}
test('红竹签筒连续四次摩擦与敲击，落签后单独一声高音叮响',bambooSound)
