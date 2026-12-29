import test from 'node:test'
import assert from 'node:assert/strict'
import {act,advance,createGame,exportSave,hz,restoreGame} from '../src/core/engine.mjs'
import {spendDecor,validateFinance,walletCash} from '../src/core/finance.mjs'
import {collectDecorBonus,decorCatalog,newDecor,slogans,validateDecor} from '../src/core/decor.mjs'
import {SoundEngine} from '../src/audio/soundEngine.mjs'

// 空店完成首日营业，返回可存档的次晨店铺。无参数。
function secondDay() {
  const g=createGame()
  act(g,'begin')
  act(g,'open')
  advance(g,150*hz)
  act(g,'next')
  act(g,'buy','none')
  return g
}

// 逐款按标价购买并核对钱庄流水、装配槽和独立账页。无参数。
function purchases() {
  const prices={wall:{classic:0,morning:18,nostalgia:26,neon:38},
    hanging:{none:0,chime:12,luckyCat:22,neonSign:32},counter:{none:0,bonsai:10,radio:16,fishbowl:24}}
  assert.deepEqual(Object.keys(decorCatalog),Object.keys(prices))
  for (const [slot,group] of Object.entries(prices)) {
    assert.deepEqual(Object.keys(decorCatalog[slot]),Object.keys(group))
    for (const [id,price] of Object.entries(group)) {
      const item=decorCatalog[slot][id]
      assert.equal(item.slot,slot)
      assert.equal(item.price,price)
      assert.match(item.name,/\S/)
      assert.match(item.desc,/\S/)
      if (!price) continue
      const g=secondDay(), pages=structuredClone(g.pages)
      Object.assign(g.finance,{cashAdjust:price-walletCash(g),deposit:12,debt:3})
      g.events=[]
      act(g,'buyDecor',id)
      assert.deepEqual(g.decor,{...newDecor(),owned:['classic',id],[slot]:id})
      assert.deepEqual(g.events,[{kind:'decorPlace',tick:0}])
      assert.deepEqual(g.pages,pages)
      assert.equal(walletCash(g),0)
      assert.equal(g.finance.deposit,12)
      assert.equal(g.finance.debt,3)
      assert.deepEqual(g.finance.ledger,[{day:2,kind:'decor',amount:-price,note:'老街装潢铺',cashAfter:0}])
      const saved=exportSave(g)
      assert.equal(exportSave(restoreGame(saved)),saved)
    }
  }
}
test('三类各四款，现钱刚好可买并自动装配，存折、欠款和早点账页不变',purchases)

// 检查非法金额、现钱不足、重购及无权装配均不产生副作用。无参数。
function rejectedActions() {
  const g=createGame()
  Object.assign(g.finance,{cashAdjust:27,deposit:100})
  act(g,'buyDecor','morning')
  assert.ok(g.honors.unlocked.includes('saver'))
  const before=structuredClone(g)
  for (const amount of [0,-1,0.5,'2',Number.MAX_SAFE_INTEGER+1])
    assert.throws(spendDecor.bind(null,g,amount),/金额/)
  assert.throws(spendDecor.bind(null,g,10),/现钱不足/)
  assert.throws(act.bind(null,g,'buyDecor','bonsai'),/现钱不足/)
  for (const id of ['morning','classic','none','unknown','toString',['radio'],null])
    assert.throws(act.bind(null,g,'buyDecor',id),/装潢/)
  for (const id of ['chime','__proto__',['classic'],null,{slot:'wall',id:'none'},{slot:'counter',id:'morning'}])
    assert.throws(act.bind(null,g,'equipDecor',id),/装潢/)
  for (const id of ['constructor','missing',['crisp'],null])
    assert.throws(act.bind(null,g,'setSlogan',id),/标语/)
  assert.deepEqual(g,before)
}
test('存折不能补现钱，错误金额、重复购买、非法编号和未拥有的装潢立即报错',rejectedActions)

// 分别清空两个同名空位，检查免费换装、标语和奇遇摆件互不干扰。无参数。
function switching() {
  const g=createGame()
  g.finance.cashAdjust=60
  g.cameos.trophies.push('spark')
  for (const id of ['neon','chime','bonsai']) act(g,'buyDecor',id)
  const finance=structuredClone(g.finance)
  g.events=[]
  assert.throws(act.bind(null,g,'equipDecor','none'),/槽位/)
  act(g,'equipDecor',{slot:'counter',id:'none'})
  assert.equal(g.decor.hanging,'chime')
  assert.equal(g.decor.counter,'none')
  act(g,'equipDecor','bonsai')
  act(g,'equipDecor',{slot:'hanging',id:'none'})
  assert.equal(g.decor.hanging,'none')
  assert.equal(g.decor.counter,'bonsai')
  act(g,'equipDecor','none')
  act(g,'equipDecor','classic')
  assert.deepEqual(g.decor,{...newDecor(),owned:['classic','neon','chime','bonsai']})
  act(g,'equipDecor','neon')
  assert.equal(g.decor.wall,'neon')
  assert.deepEqual(g.events,Array(6).fill({kind:'decorPlace',tick:0}))
  assert.deepEqual(slogans,{kpi:'现磨热浆，不卷 KPI',tofu:'甜咸豆腐脑，概不引战',light:'大古同款，喝了有光',
    cat:'猫主子监工，童叟无欺',crisp:'油条现炸，脆到隔壁',lucky:'早起吃热乎，诸事皆顺'})
  for (const id of Object.keys(slogans)) {
    act(g,'setSlogan',id)
    assert.equal(g.decor.slogan,id)
  }
  assert.deepEqual(g.finance,finance)
  assert.deepEqual(g.cameos.trophies,['spark'])
}
test('免费换装、按槽位留白、六条标语切换均不扣钱或覆盖奇遇摆件',switching)

// 连续两日开摊，对照无装潢店铺的账页，核对荣誉与读档防重领。无参数。
function dailyBonus() {
  const g=createGame(), plain=secondDay()
  g.finance.cashAdjust=171
  act(g,'buyDecor','luckyCat')
  act(g,'begin')
  assert.equal(g.decor.bonusDay,null)
  assert.equal(walletCash(g),149)
  act(g,'open')
  assert.equal(g.decor.bonusDay,1)
  assert.equal(walletCash(g),151)
  assert.ok(g.honors.unlocked.includes('rich_boss'))
  assert.equal(collectDecorBonus(g),0)
  advance(g,150*hz)
  act(g,'next')
  act(g,'buy','none')
  assert.deepEqual(g.pages,plain.pages)
  const loaded=restoreGame(exportSave(g)), cash=walletCash(loaded)
  assert.deepEqual(loaded.events,[])
  act(loaded,'open')
  assert.equal(walletCash(loaded),cash+2)
  assert.equal(loaded.decor.bonusDay,2)
  assert.equal(collectDecorBonus(loaded),0)
  assert.deepEqual(loaded.finance.ledger.slice(1),[
    {day:1,kind:'decorBonus',amount:2,note:'招财猫开摊赏金',cashAfter:151},
    {day:2,kind:'decorBonus',amount:2,note:'招财猫开摊赏金',cashAfter:cash+2}
  ])
  act(plain,'open')
  advance(plain,150*hz)
  advance(loaded,150*hz)
  assert.deepEqual(loaded.pages,plain.pages)
}
test('招财猫仅每日开门首领两文，跨日读档继续生效，可触发财富荣誉且不影响经营账',dailyBonus)

// 核对卸下、当天已领和入账溢出三种开门边界。无参数。
function bonusLimits() {
  const g=secondDay()
  g.finance.cashAdjust=50
  act(g,'buyDecor','luckyCat')
  const saved=exportSave(g)
  act(g,'equipDecor','none')
  act(g,'open')
  act(g,'equipDecor','luckyCat')
  assert.equal(g.decor.bonusDay,null)
  assert.equal(g.finance.ledger.length,1)
  const paid=restoreGame(saved)
  assert.equal(collectDecorBonus(paid),2)
  const loaded=restoreGame(exportSave(paid))
  act(loaded,'open')
  assert.deepEqual(loaded.finance,paid.finance)
  const bad=restoreGame(saved)
  bad.finance.cashAdjust=Number.MAX_SAFE_INTEGER
  const before=structuredClone(bad)
  assert.throws(act.bind(null,bad,'open'),/金融/)
  assert.deepEqual(bad,before)
}
test('卸下后开门不发奖，营业中挂牌不补发，已领读档不重复，溢出不消耗机会',bonusLimits)

// 迁移各版旧档并验证新装潢记录不互相引用。无参数。
function legacySaves() {
  const g=secondDay(), plain=JSON.parse(exportSave(g))
  act(g,'petCat')
  const active=JSON.parse(exportSave(g))
  for (let version=2;version<=10;version++) {
    const save={...(version<6?plain:active),version}
    delete save.decor
    const loaded=restoreGame(JSON.stringify(save))
    assert.deepEqual(loaded.decor,{owned:['classic'],wall:'classic',hanging:'none',counter:'none',slogan:'kpi',bonusDay:null})
    if (version>=6) assert.deepEqual(loaded.finance,g.finance)
    act(loaded,'setSlogan','light')
    assert.equal(restoreGame(exportSave(loaded)).decor.slogan,'light')
  }
}
test('第 2 至 10 版旧档缺失装潢时补默认，原账户保留，标语可再次存读',legacySaves)

// 对直调、存档、读档同时验证字段边界，并拦截符号错误的流水。无参数。
function invalidSaves() {
  const g=secondDay(), save=JSON.parse(exportSave(g)), d=newDecor()
  for (const decor of [null,{},[],{...d,extra:1},{...d,owned:null},{...d,owned:['classic','classic']},
    {...d,owned:['constructor']},{...d,owned:['none']},{...d,wall:'none'},{...d,hanging:'morning'},
    {...d,counter:'radio'},{...d,wall:['classic']},{...d,slogan:'toString'},{...d,bonusDay:undefined},
    {...d,bonusDay:0},{...d,bonusDay:1.5},{...d,bonusDay:'2'},{...d,bonusDay:3}]) {
    assert.throws(validateDecor.bind(null,decor,2),/装潢/)
    assert.throws(exportSave.bind(null,{...g,decor}),/装潢/)
    assert.throws(restoreGame.bind(null,JSON.stringify({...save,decor})),/装潢/)
  }
  for (const [kind,amount] of [['decor',1],['decor',0],['decorBonus',-2],['decorBonus',0]]) {
    const row={day:2,kind,amount,note:'装潢',cashAfter:0}
    assert.throws(validateFinance.bind(null,{...g.finance,ledger:[row]},2),/流水金额/)
  }
}
test('坏档拒绝多余或缺失字段、错误槽位、未购装备、重复编号、越界日期和反向流水',invalidSaves)

// 第三天开门后购买和换装，重玩确认恢复完整晨前快照并只留一笔新奖励。无参数。
function replay() {
  const g=secondDay()
  g.finance.cashAdjust=100
  act(g,'buyDecor','luckyCat')
  act(g,'open')
  advance(g,150*hz)
  act(g,'next')
  act(g,'next')
  act(g,'confirm')
  act(g,'setSlogan','cat')
  const saved=exportSave(g)
  act(g,'open')
  const finance=structuredClone(g.finance)
  act(g,'buyDecor','radio')
  act(g,'equipDecor',{slot:'hanging',id:'none'})
  act(g,'setSlogan','lucky')
  advance(g,150*hz)
  act(g,'replayDay')
  assert.equal(exportSave(g),saved)
  assert.deepEqual(g.events,[])
  assert.equal(g.decor.bonusDay,2)
  act(g,'open')
  assert.equal(g.decor.bonusDay,3)
  assert.deepEqual(g.finance,finance)
}
test('重玩撤回当日装潢、标语和招财流水，保留晨前配置，重新开门不叠加',replay)

// 在模拟时钟上核对木槌触木声与风铃音高、起点和余音。无参数。
function placementSound() {
  const sound=new SoundEngine(), noises=[], tones=[]
  sound.ctx={currentTime:3}
  sound.fx='音效'
  // 记录木槌触木声。args 依次为总线、起点、频率、时长、音量和品质因数。
  sound.noise=function(...args) { noises.push(args) }
  // 记录木槌和风铃音。args 依次为总线、频率、起点、时长、音量、波形和起音时长。
  sound.tone=function(...args) { tones.push(args) }
  sound.cue('decorPlace')
  assert.equal(noises.length,1)
  assert.deepEqual(noises[0].slice(0,2),[sound.fx,3])
  assert.equal(tones.length,4)
  const [out,slide,start,len,volume,type]=tones[0]
  assert.equal(out,sound.fx)
  assert.equal(type,'triangle')
  assert.ok(start===3 && slide[0]>slide[1] && len>0 && volume>0)
  for (const [i,midi] of [88,91,95].entries()) {
    const [bus,freq,t,duration,v]=tones[i+1]
    assert.equal(bus,sound.fx)
    assert.equal(freq,440*2**((midi-69)/12))
    assert.ok(t>tones[i][2] && duration>len && v>0)
  }
}
test('装潢落位先敲木槌，再依次响起 E6、G6、B6 三声风铃',placementSound)
