import test from 'node:test'
import assert from 'node:assert/strict'
import {act,advance,createGame,exportSave,hz,restoreGame} from '../src/core/engine.mjs'
import {walletCash,newFinance,transact,accrueInterest,creditReward,stakes} from '../src/core/finance.mjs'
import {ranks,createCards,classifyCards,canBeat,bid,playCards,hintCards,aiTurn as cardAI,settleCards} from '../src/core/cards.mjs'
import {tiles,createMahjong,scoreHand,mahjongActions,mahjongAction,aiTurn as tileAI,settleMahjong} from '../src/core/mahjong.mjs'

// 以借款创建有现钱的首日店铺。amount 为借入文数。
function funded(amount=120) {
  const g=createGame()
  transact(g,'borrow',amount)
  return g
}

// 验证首日借款、存取、部分还款与收支明细。无参数。
function banking() {
  const g=createGame()
  assert.deepEqual(g.finance,newFinance())
  assert.equal(walletCash(g),0)
  transact(g,'borrow',120)
  transact(g,'deposit',90)
  transact(g,'withdraw',10)
  transact(g,'repay',35)
  assert.equal(g.finance.debt,85)
  assert.equal(g.finance.deposit,80)
  assert.equal(walletCash(g),5)
  assert.deepEqual(g.finance.ledger.at(-1),{day:1,kind:'repay',amount:-35,note:'还款',cashAfter:5})
  const before=structuredClone(g)
  for (const [kind,n] of [['borrow',36],['withdraw',81],['repay',6],['deposit',6],['other',1]])
    assert.throws(transact.bind(null,g,kind,n))
  for (const n of [0,-1,1.1,'1',NaN,Infinity,2**53])
    assert.throws(transact.bind(null,g,'borrow',n),/金额/)
  assert.deepEqual(g,before)
  transact(g,'withdraw',80)
  transact(g,'repay',85)
  assert.equal(walletCash(g),0)
  assert.equal(g.finance.debt,0)
  creditReward(g,'pitch_pot',5)
  assert.throws(transact.bind(null,g,'repay',1),/欠款/)
  for (let i=0;i<15;i++) {
    transact(g,'deposit',1)
    transact(g,'withdraw',1)
  }
  assert.equal(g.finance.ledger.length,24)
  assert.equal(g.finance.ledger[0].kind,'deposit')
  assert.equal(g.finance.ledger[0].cashAfter,4)
  assert.deepEqual(g.pages,[])
}
test('钱庄存取借还拒绝非法金额，保留最近24笔且不改经营账',banking)

// 以空店经营至次晨。g 为首日店铺。
function secondDay(g) {
  act(g,'begin')
  act(g,'open')
  advance(g,hz*150)
  act(g,'next')
  act(g,'buy','none')
}

// 走两条跨日路径，比较无业务对照组，检查复利、重玩和读档。无参数。
function interest() {
  const g=funded(), control=createGame()
  transact(g,'deposit',81)
  secondDay(g)
  secondDay(control)
  assert.deepEqual(g.pages,control.pages)
  assert.equal(g.finance.deposit,85)
  assert.equal(g.finance.debt,132)
  assert.equal(walletCash(g),g.pages[0].balance+39)
  assert.deepEqual(g.finance.ledger.slice(-2),[
    {day:2,kind:'depositInterest',amount:4,note:'存息',cashAfter:walletCash(g)},
    {day:2,kind:'debtInterest',amount:-12,note:'借息',cashAfter:walletCash(g)}])
  assert.throws(transact.bind(null,g,'borrow',1),/上限/)
  act(g,'open')
  advance(g,150*hz)
  act(g,'next')
  act(g,'next')
  act(g,'confirm')
  assert.equal(g.finance.deposit,89)
  assert.equal(g.finance.debt,145)
  const saved=exportSave(g)
  assert.equal(exportSave(restoreGame(saved)),saved)
  act(g,'open')
  transact(g,'withdraw',10)
  advance(g,150*hz)
  act(g,'replayDay')
  assert.equal(exportSave(g),saved)
  const tiny=funded(1)
  transact(tiny,'deposit',1)
  tiny.day++
  accrueInterest(tiny)
  assert.deepEqual([tiny.finance.deposit,tiny.finance.debt,walletCash(tiny)],[2,2,0])
}
test('两条跨日路径按本金复利且至少一文，读档和重玩不重收',interest)

// 验证旧版本迁移、金融存档完整性及坏档拒绝。无参数。
function saves() {
  const g=createGame()
  secondDay(g)
  const old=JSON.parse(exportSave(g))
  assert.equal(old.version,5)
  for (const version of [2,3,4,5]) {
    const loaded=restoreGame(JSON.stringify({...old,version}))
    assert.deepEqual(loaded.finance,newFinance())
  }
  transact(g,'borrow',50)
  const saved=JSON.parse(exportSave(g)), row=saved.finance.ledger[0]
  assert.equal(saved.version,6)
  for (const patch of [{debt:-1},{deposit:1.5},{cashAdjust:'50'},{ledger:Array(25).fill(row)},
    {ledger:[{...row,day:3}]},{ledger:[{...row,amount:-1}]},{ledger:[{...row,note:''}]},
    {ledger:[{...row,cashAfter:null}]},{ledger:[{...row,kind:'bad'}]}]) {
    const bad={...saved,finance:{...saved.finance,...patch}}
    assert.throws(restoreGame.bind(null,JSON.stringify(bad)),/金融/)
  }
  delete saved.finance
  assert.throws(restoreGame.bind(null,JSON.stringify(saved)),/金融/)
  g.finance.deposit=-1
  assert.throws(exportSave.bind(null,g),/金融/)
}
test('旧档补空账户，拒绝损坏的金融账户和流水',saves)

// 验证门槛、确定性、入座名单与整副牌守恒。无参数。
function deal() {
  const g=createGame(), names=new Set()
  for (const [level,stake,entry,cap] of [['practice',0,0,0],['small',2,6,24],['medium',5,15,60],['high',10,30,120]]) {
    assert.equal(stakes[level].entry,entry)
    for (const create of [createCards,createMahjong]) {
      if (entry) assert.throws(create.bind(null,funded(entry-1),level),/入场/)
      const shop=entry?funded(entry):g
      const s=create(shop,level,42)
      assert.deepEqual([s.stake,s.cap],[stake,cap])
      assert.deepEqual(s,create(shop,level,42))
      assert.notDeepEqual(s.hands,create(shop,level,43).hands)
      assert.throws(create.bind(null,shop,'fake'),/档位/)
      assert.throws(create.bind(null,shop,level,-1),/种子/)
      for (const p of s.players.slice(1)) assert.ok(['周伯','许姨','阿岚','小唐'].includes(p.name))
    }
  }
  g.cameos.affection={shin:1,dora:1,ultra:1}
  for (let i=0;i<40;i++) {
    const s=createMahjong(g,'practice',i*10009)
    for (const p of s.players.slice(1)) { names.add(p.name); assert.ok(p.line) }
  }
  assert.equal(names.size,7)
  const c=createCards(g), m=createMahjong(g)
  assert.deepEqual(c.hands.map(handSize),[17,17,17])
  assert.deepEqual(m.hands.map(handSize),[13,14,13,13])
  assert.equal(m.wall.length,55)
  const plain=ranks.slice(0,13)
  assert.deepEqual([...c.hands.flat(),...c.bottom].sort(),[...plain,...plain,...plain,...plain,'SJ','BJ'].sort())
  assert.deepEqual([...m.hands.flat(),...m.wall].sort(),[...tiles,...tiles,...tiles,...tiles].sort())
}
// 取手牌张数。hand 为单个座位手牌。
function handSize(hand) { return hand.length }
test('四档验资、熟客轮换、独立种子与54张和108张发牌',deal)

// 将紧凑牌例展开为点数。str 为每点一字符的扑克串，X 表示十。
function cards(str) { return [...str].map(point) }
// 转换测试用点数。ch 为单个字符。
function point(ch) { return ch==='X'?'10':ch }

// 逐类验证压牌、最小提示与实际出牌共用的规则。无参数。
function shapes() {
  const examples=[
    ['single','3','4'],['pair','33','44'],['triple','333','444'],
    ['tripleSingle','3339','4443'],['triplePair','33399','44433'],
    ['straight','34567','45678'],['pairs','334455','445566'],
    ['plane','333444','444555'],['planeSingles','33344489','44455536'],
    ['planePairs','3334448899','4445553366'],['fourSingles','333378','444435'],
    ['fourPairs','33337788','44443355'],['bomb','3333','4444']]
  for (const [type,a,b] of examples) {
    const low=cards(a), high=cards(b)
    assert.equal(classifyCards(low).type,type)
    assert.ok(canBeat(high,low))
    assert.ok(!canBeat(low,high))
    const s=createCards(createGame())
    bid(s,3)
    s.hands=[low.concat('2'),high,['SJ']]
    playCards(s,low)
    const hint=hintCards(s)
    assert.deepEqual(hint.toSorted(),high.toSorted())
    playCards(s,hint)
    assert.equal(s.winner,1)
  }
  for (const bad of ['3456','3344','JQKA2','KKAA22','AAA222','33344455K','33334455K'])
    assert.equal(classifyCards(cards(bad)),null)
  assert.equal(classifyCards(cards('XJQKA')).type,'straight')
  assert.ok(!canBeat(cards('456789'),cards('34567')))
  assert.ok(!canBeat(cards('4445'),cards('3333')))
  assert.ok(canBeat(cards('3333'),['BJ']))
  assert.ok(canBeat(['SJ','BJ'],cards('2222')))
  assert.ok(!canBeat(cards('2222'),['SJ','BJ']))
  assert.throws(classifyCards.bind(null,['SJ','SJ']),/张数/)
  assert.throws(classifyCards.bind(null,['A','B']),/点数/)
}
test('斗地主全牌型识别、同长压牌、提示、非法组合及王炸优先级',shapes)

// 测试叫分、两家过牌、提示优先级与农民配合。无参数。
function turns() {
  const g=createGame(), s=createCards(g)
  assert.throws(playCards.bind(null,s,[]),/阶段/)
  bid(s,1)
  assert.throws(bid.bind(null,s,1),/分数/)
  bid(s,2)
  bid(s,0)
  assert.equal(s.landlord,1)
  assert.equal(s.hands[1].length,20)
  const t=createCards(g)
  for (let i=0;i<3;i++) bid(t,0)
  assert.equal(t.landlord,0)
  assert.throws(playCards.bind(null,t,[]),/领出/)
  t.hands=[cards('33455678'),cards('449'),cards('55556')]
  assert.deepEqual(hintCards(t),cards('34567'))
  assert.throws(playCards.bind(null,t,['2']),/手牌/)
  playCards(t,cards('33'))
  assert.throws(playCards.bind(null,t,['4']),/压不住/)
  assert.deepEqual(hintCards(t),cards('44'))
  playCards(t,cards('44'))
  assert.equal(cardAI(t).action,'过')
  assert.equal(t.mult,1)
  playCards(t,[])
  assert.equal(t.turn,1)
  assert.equal(t.last,null)
  assert.deepEqual(hintCards(t),['9'])
  t.hands[1]=cards('344')
  assert.deepEqual(hintCards(t),cards('44'))
}
test('叫地主、全过、领出、农民让牌、两过归权与非法操作',turns)

// 构造炸弹及王炸连翻，检查各阵营结算。无参数。
function payouts() {
  const g=funded(), s=createCards(g,'small')
  assert.throws(settleCards.bind(null,g,s),/未结束/)
  bid(s,3)
  s.hands=[cards('33339'),cards('44448'),['SJ','BJ']]
  playCards(s,cards('3333'))
  playCards(s,hintCards(s))
  playCards(s,hintCards(s))
  assert.equal(s.mult,8)
  assert.equal(settleCards(g,s),-24)
  assert.throws(settleCards.bind(null,g,s),/已结算/)
  assert.equal(g.finance.ledger.at(-1).kind,'cards')
  for (const [landlord,winner,amount] of [[0,0,4],[0,2,-4],[1,0,2],[1,1,-2],[1,2,2]]) {
    const t=createCards(g,'small')
    Object.assign(t,{phase:'done',winner,landlord})
    assert.equal(settleCards(g,t),amount)
  }
  const t=createCards(g,'high')
  transact(g,'deposit',walletCash(g)-1)
  const saved=g.finance.deposit
  Object.assign(t,{phase:'done',landlord:0,winner:1,mult:16})
  assert.equal(settleCards(g,t),-1)
  assert.equal(walletCash(g),0)
  assert.equal(g.finance.deposit,saved)
}
test('斗地主炸弹连翻、地主双份、同阵营胜负、单局封顶与存折保护',payouts)

// 展开麻将牌例。str 为用空格分开的花色和数字串。
function hand(str) {
  const result=[]
  for (const group of str.split(' ')) for (const num of group.slice(1)) result.push(group[0]+num)
  return result
}

// 验证拆牌分支、将牌、七小对与复合番型。无参数。
function patterns() {
  const plain=hand('W123456 T789 S22255')
  assert.deepEqual(scoreHand(plain),{fan:1,patterns:{平胡:1}})
  assert.equal(scoreHand(plain.slice(1)),null)
  assert.equal(scoreHand(hand('W123456 T789 S22256')),null)
  assert.equal(scoreHand(hand('W891234 T789 S22255')),null)
  assert.equal(scoreHand(hand('W111222 T888 S66699')).fan,2)
  assert.equal(scoreHand(hand('W11122233344499')).fan,5)
  assert.equal(scoreHand(hand('W12345678977799')).fan,3)
  assert.deepEqual(scoreHand(hand('W112233 T4455 S6699')),{fan:2,patterns:{七小对:2}})
  assert.deepEqual(scoreHand(hand('T11223344556677'),[],true,true),
    {fan:7,patterns:{七小对:2,清一色:3,自摸:1,杠开:1}})
  assert.equal(scoreHand(hand('W1111 T223344 S5566')).fan,2)
  assert.equal(scoreHand(hand('W12345678999'),[{type:'openKong',tile:'T1'}]).fan,1)
  assert.equal(scoreHand(hand('W12345678999'),[{type:'pong',tile:'W1'}]).fan,3)
  assert.throws(scoreHand.bind(null,hand('W11111')),/张数/)
  assert.throws(scoreHand.bind(null,['T0']),/牌面/)
  assert.throws(scoreHand.bind(null,plain,[],false,true),/杠开/)
}
test('推倒胡拆顺刻、七小对、碰碰胡、清一色、副露与自摸杠开番数',patterns)

// 建立互不干扰的牌例。g 为店铺，seat 为当前出牌座位。
function scenario(g,seat) {
  const s=createMahjong(g,'small',32,seat)
  s.hands=[hand('W147 T147 S147 W2589'),hand('W258 T258 S258 T1369'),
    hand('W369 T369 S369 S1478'),hand('W147 T258 S369 W2589')]
  s.hands[seat].push('S5')
  s.drawn='S5'
  s.wall=['T4','T5']
  return s
}

// 提取可选动作名。action 为一条麻将操作。
function actionName(action) { return action.type }

// 检验碰后禁摸、明杠、暗杠、补杠和过牌轮转。无参数。
function calls() {
  const g=funded()
  for (const type of ['pong','openKong','pass']) {
    const s=scenario(g,3)
    s.hands[0]=hand('W147 T147 S555 W2589')
    mahjongAction(s,'discard','S5')
    assert.equal(s.turn,0)
    assert.deepEqual(mahjongActions(s).map(actionName),['openKong','pong','pass'])
    assert.throws(mahjongAction.bind(null,s,'win'),/非法/)
    mahjongAction(s,type)
    assert.equal(s.phase,'discard')
    if (type==='pass') {
      assert.equal(s.drawn,'T5')
      assert.deepEqual(s.discards[3],['S5'])
      assert.equal(s.melds[0].length,0)
    } else {
      assert.equal(s.melds[0][0].type,type)
      assert.equal(s.hands[0].length,11)
      assert.equal(s.discards[3].length,0)
      assert.equal(s.drawn,type==='pong'?null:'T5')
      assert.equal(s.kongDraw,type==='openKong')
      if (type==='pong') assert.throws(mahjongAction.bind(null,s,'addedKong','S5'),/非法/)
    }
  }
  const s=scenario(g,0)
  s.hands[0]=hand('T5555 W123456 S7899')
  s.drawn='T5'
  s.wall=['S9']
  mahjongAction(s,'concealedKong','T5')
  assert.equal(s.drawn,'S9')
  assert.equal(s.melds[0][0].type,'concealedKong')
  assert.equal(s.hands[0].length,11)
  const t=scenario(g,0)
  t.melds[0]=[{type:'pong',tile:'S5',from:2}]
  t.hands[0]=hand('W123456 T7891 S5')
  t.wall=['T1']
  mahjongAction(t,'addedKong','S5')
  assert.deepEqual(t.melds[0],[{type:'addedKong',tile:'S5',from:2}])
  mahjongAction(t,'win')
  assert.deepEqual(t.score.patterns,{平胡:1,自摸:1,杠开:1})
  assert.equal(settleMahjong(g,t),18)
  assert.throws(settleMahjong.bind(null,g,t),/已结算/)
}
test('碰、过、明暗补杠、杠开自摸三家支付和禁止重复结算',calls)

// 检查胡优先于碰，过胡后下一家可响应，验证点炮付款人。无参数。
function claims() {
  const g=funded()
  for (const pass of [true,false]) {
    const s=scenario(g,0)
    s.hands[1]=hand('W147 T147 S55 W2589 T9')
    s.hands[2]=hand('W123456 T789 S2225')
    mahjongAction(s,'discard','S5')
    assert.equal(s.turn,2)
    assert.equal(s.phase,'respond')
    if (pass) {
      mahjongAction(s,'pass')
      assert.equal(s.turn,1)
      mahjongAction(s,'pong')
      assert.equal(s.melds[1][0].from,0)
    } else {
      tileAI(s)
      assert.deepEqual([s.winner,s.loser],[2,0])
      assert.equal(s.hands[2].length,14)
      assert.equal(settleMahjong(g,s),-2)
    }
  }
  const t=scenario(g,3)
  t.hands[0]=hand('W123456 T789 S2225')
  t.hands[1]=hand('W789 T123456 S8885')
  mahjongAction(t,'discard','S5')
  assert.equal(t.turn,0)
  mahjongAction(t,'win')
  assert.equal(settleMahjong(g,t),2)
  const u=scenario(g,1)
  u.hands[2]=hand('W123456 T789 S2225')
  mahjongAction(u,'discard','S5')
  tileAI(u)
  assert.equal(settleMahjong(g,u),0)
}
test('麻将胡优先于碰，同级就近，点炮只有放铳者付款',claims)

// 检查自摸封顶、旁家自摸、荒庄与无牌不可杠。无参数。
function draws() {
  const g=funded()
  for (const seat of [0,1]) {
    const s=scenario(g,seat)
    s.hands[seat]=hand('S11223344556677')
    mahjongAction(s,'win')
    assert.equal(s.score.fan,6)
    assert.equal(settleMahjong(g,s),seat===0?24:-12)
  }
  const s=scenario(g,0), cash=walletCash(g)
  s.wall=[]
  s.hands[0]=hand('W1111 T147 S147 W2589')
  assert.throws(mahjongAction.bind(null,s,'concealedKong','W1'),/非法/)
  mahjongAction(s,'discard','W1')
  assert.equal(s.phase,'done')
  assert.equal(s.winner,null)
  assert.equal(settleMahjong(g,s),0)
  assert.equal(walletCash(g),cash)
  assert.throws(mahjongAction.bind(null,s,'discard','W8'),/非法/)
}
test('清一色七小对自摸封顶，墙空不杠，荒庄不扣钱',draws)

// 核对牌墙、手牌、副露和弃牌中的全部实牌。s 为麻将牌局。
function inventory(s) {
  const all=[...s.wall,...s.hands.flat(),...s.discards.flat()]
  for (const {type,tile} of s.melds.flat()) all.push(...Array(type==='pong'?3:4).fill(tile))
  assert.deepEqual(all.sort(),[...tiles,...tiles,...tiles,...tiles].sort())
}

// 多种子实跑两类练习局，确认完整轮转、牌量与零收支。无参数。
function simulations() {
  const g=createGame()
  for (let seed=0;seed<24;seed++) {
    const c=createCards(g,'practice',seed), m=createMahjong(g,'practice',seed)
    for (let i=0;c.phase!=='done' && i<200;i++) assert.ok(cardAI(c).line)
    assert.equal(c.phase,'done')
    assert.equal(c.hands[c.winner].length,0)
    assert.equal(settleCards(g,c),0)
    for (let i=0;m.phase!=='done' && i<200;i++) {
      assert.ok(tileAI(m).line)
      inventory(m)
    }
    assert.equal(m.phase,'done')
    assert.equal(settleMahjong(g,m),0)
  }
  assert.deepEqual(g.finance,newFinance())
}
test('多种子练习局完整轮转，麻将逐步守恒，两种游戏均不收支',simulations)
