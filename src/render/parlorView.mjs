import {walletCash,transact,stakes} from '../core/finance.mjs'
import {createCards,bid,playCards,hintCards,canBeat,classifyCards,aiTurn as cardAI,settleCards} from '../core/cards.mjs'
import {createMahjong,seats,mahjongActions,mahjongAction,aiTurn as tileAI,settleMahjong} from '../core/mahjong.mjs'
import {signed} from '../core/format.mjs'
import {guests} from '../core/config.mjs'
import {visitors} from '../core/cameos.mjs'
import {guest} from '../art/sprites.mjs'
import {use} from '../art/pixels.mjs'
import {illustration} from './renderer.mjs'

const games={cards:'斗地主',mahjong:'推倒胡麻将'}
const deals={deposit:'存入',withdraw:'取出',borrow:'借款',repay:'还款'}
const shapes={single:'单张',pair:'对子',triple:'三张',tripleSingle:'三带一',triplePair:'三带二',
  straight:'顺子',pairs:'连对',plane:'飞机',planeSingles:'飞机带单',planePairs:'飞机带对',
  fourSingles:'四带两单',fourPairs:'四带两对',bomb:'炸弹',rocket:'王炸'}
const moves={pass:'过',pong:'碰',openKong:'明杠',concealedKong:'暗杠',addedKong:'补杠',win:'胡'}
const suits={W:'万',T:'筒',S:'条'}

// 共用页眉。g 为店铺，title 为页名，link 为相邻页面入口。
function header(g,title,link) {
  return `<header><h1 id="heading" tabindex="-1">${title}</h1>
    <b>现钱 ${walletCash(g)} 文</b>${link}<button name="leave">返回原页</button></header>`
}

// 绘制钱庄账户与操作栏。g 为店铺，message 为上一笔回执。
function bank(g,message) {
  const {deposit,debt,ledger}=g.finance
  let buttons=''
  for (const [kind,label] of Object.entries(deals))
    buttons+=`<button name="deal" value="${kind}">${label}</button>`
  let rows=''
  for (let i=ledger.length-1;i>=0;i--) {
    const {day,amount,cashAfter}=ledger[i]
    rows+=`<tr><td>第${day}天</td><td class="reason"></td><td class="${amount>0?'gain':''}">${signed(amount)}</td><td>${cashAfter}</td></tr>`
  }
  return header(g,'老街钱庄','<button name="lobby">老街茶室</button>')+`
    <div class="accounts">
      <section>存折 <b>${deposit} 文</b><small>日息 5% · 牌局不动存折</small></section>
      <section>借条 <b>${debt} 文</b><small>日息 10% · 上限 120 文 · 可借 ${Math.max(0,120-debt)} 文</small></section>
    </div>
    <small>次晨利息滚入本金，向下取整，有余额时至少计 1 文。</small>
    <div class="teller"><label>金额 <input type="number" min="1" step="1" required inputmode="numeric" value="10"> 文</label>${buttons}</div>
    <div role="status">${message}</div>
    <div class="journal" tabindex="0" aria-label="最近 24 笔流水">
      <table><thead><tr><th>营业日</th><th>流水 · 最近 24 笔</th><th>收支（文）</th><th>现钱结余（文）</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="4">还没有流水</td></tr>'}</tbody></table>
    </div>`
}

// 检查柜台可办理额度。g 为店铺，kind 为交易类型，n 为输入文数。
function dealError(g,kind,n) {
  const {deposit,debt}=g.finance
  if (!Number.isSafeInteger(n) || n<=0) return '请输入正整数文数'
  if ((kind==='deposit' || kind==='repay') && n>walletCash(g)) return '现钱不足'
  if (kind==='withdraw' && n>deposit) return '存折余额不足'
  if (kind==='borrow' && n+debt>120) return '借款不能超过 120 文上限'
  if (kind==='repay' && n>debt) return '还款不能超过借条欠款'
  return ''
}

// 根据现钱标明可开档位。g 为店铺，kind 为已选玩法。
function lobby(g,kind) {
  let levels=''
  for (const [key,{name,stake,entry,cap}] of Object.entries(stakes)) {
    const short=entry>0 && walletCash(g)<entry
    levels+=`<button name="startRound" value="${key}" ${short?'disabled':''}>
      ${name}<b>${stake} 文</b><small>门槛 ${entry} 文</small><small>封顶 ${cap} 文</small>
      <span>${short?'还差 '+(entry-walletCash(g))+' 文':'入座 ▸'}</span></button>`
  }
  return header(g,'老街茶室','<button name="bank">老街钱庄</button>')+`
    <div class="game-choice">
      <button name="game" value="cards" aria-pressed="${kind==='cards'}">
        <i aria-hidden="true">♠ ♥</i>三人斗地主<small>叫地主 · 炸弹翻倍</small></button>
      <button name="game" value="mahjong" aria-pressed="${kind==='mahjong'}">
        <i aria-hidden="true">三万</i>四人推倒胡麻将<small>碰杠胡 · 自摸三家付</small></button>
    </div>
    <b>选底注，和街坊打圈${games[kind]}</b>
    <div class="levels">${levels}</div>
    <small>练习局不计输赢。其余牌局按实际现钱结算，最多输掉手里的现钱。</small>`
}

// 复用街坊与奇遇熟客的像素头像。canvas 为头像画布，name 为牌友全名。
function portrait(canvas,name) {
  for (const [id,person] of Object.entries(visitors))
    if (person.name===name) return illustration(canvas,id)
  for (const [id,person] of Object.entries(guests)) if (person.name===name) {
    canvas.width=canvas.height=32
    use(canvas.getContext('2d'))
    guest(id,0,1,0)
    return
  }
  throw Error('缺少茶室牌友头像 '+name)
}

// 显示牌友、身份和最近一句话。s 为牌局，seat 为街坊座号，role 为方位或阵营。
function neighbor(s,seat,role) {
  const {name,line}=s.players[seat]
  const bubble=s.bubble?.seat===seat?s.bubble:null
  let words=line
  if (bubble) {
    if (s.kind==='mahjong') words=bubble.action+(bubble.tile?tileName(bubble.tile):'')
    else words=s.last?.seat===seat && bubble.action!=='过'?shapes[s.last.type]+'！':bubble.action
  }
  return `<div class="neighbor ${s.turn===seat?'thinking':''}">
    <canvas data-seat="${seat}" aria-hidden="true"></canvas>
    <div>${role} · ${name} · ${s.hands[seat].length} 张<span>${words}</span></div></div>`
}

// 为王与普通扑克牌生成牌面。rank 为核心点数。
function face(rank) {
  if (rank==='SJ' || rank==='BJ') return rank==='BJ'?'大王':'小王'
  return rank
}

// 排列公开扑克。cards 为底牌或本轮最大出牌，hidden 表示底牌尚未揭晓。
function exposed(cards,hidden=false) {
  let html=''
  for (const rank of cards) html+=hidden?'<i class="back-card">◆</i>':`<i>${face(rank)}</i>`
  return `<div class="exposed">${html}</div>`
}

// 返回已选点数，重复牌按手牌位置独立处理。s 为牌局，selected 为选中下标集合。
function selectedCards(s,selected) {
  const cards=[]
  for (const i of selected) cards.push(s.hands[0][i])
  return cards
}

// 创建斗地主桌面。s 为牌局，selected 为选中下标集合，message 为提示结果。
function poker(s,selected,message) {
  const {phase,turn,last,landlord}=s, bidding=phase==='bid', active=turn===0 && !bidding
  // 标明玩家阵营。seat 为座号。
  function role(seat) { return bidding?'待定':seat===landlord?'地主':'农民' }
  let hand='', controls='', status=''
  const copies=new Map()
  for (const [i,rank] of s.hands[0].entries()) {
    const n=copies.has(rank)?copies.get(rank):0
    copies.set(rank,n+1)
    const suit=rank==='BJ' || rank==='SJ'?'★':'♠♥♣♦'[n]
    hand+=`<button name="pick" value="${i}" aria-pressed="${selected.has(i)}"
      class="${n%2 || rank==='BJ'?'red':''}" ${active?'':'disabled'}>${face(rank)}<span>${suit}</span></button>`
  }
  if (turn!==0) status='等'+s.players[turn].name+(bidding?'叫分…':'出牌…')
  else if (bidding) {
    status='叫地主 · 三分直接坐庄'
    controls='<button name="bid" value="0">不叫</button>'
    for (let i=1;i<=3;i++) controls+=`<button name="bid" value="${i}">叫 ${i} 分</button>`
  } else {
    const cards=selectedCards(s,selected), shape=classifyCards(cards)
    const valid=canBeat(cards,last?last.cards:[])
    status=message || (!cards.length?'点选手牌':!shape?'牌型不成立':valid?shapes[shape.type]:'压不住上家')
    controls=`<button name="hint">提示</button><button name="passCards" ${last?'':'disabled'}>不出</button>
      <button class="primary" name="playCards" ${valid?'':'disabled'}>出牌</button>`
  }
  const lead=last?`${s.players[last.seat].name} · ${shapes[last.type]}${exposed(last.cards)}`:
    bidding?'地主独战两家，农民携手获胜':'本轮由'+s.players[turn].name+'领出'
  return `<div class="poker">
    <div class="opponents">${neighbor(s,1,role(1))}
      <div>底牌 · 倍数 ×${s.mult}${exposed(s.bottom,bidding)}</div>${neighbor(s,2,role(2))}</div>
    <div class="lead">${lead}</div>
    <div class="move-bar" role="status"><b>${role(0)} · ${s.hands[0].length} 张</b>${status}${controls}</div>
    <div class="poker-hand">${hand}</div></div>`
}

// 将核心牌码转换为中文牌名。tile 为花色与数字。
function tileName(tile) { return '一二三四五六七八九'[Number(tile[1])-1]+suits[tile[0]] }

// 渲染麻将牌面。tile 为牌码，mark 为本次打出或摸入的高亮标记。
function tileFace(tile,mark=false) {
  const name=tileName(tile)
  return `<i class="tile ${tile[0]}${mark?' marked':''}">${name[0]}<span>${name[1]}</span></i>`
}

// 生成各座副露及河牌。s 为牌局，seat 为座号。
function river(s,seat) {
  let melds='', tiles=''
  for (const {type,tile} of s.melds[seat])
    melds+=`<b>${moves[type]}${tileName(tile)}</b>`
  const pile=s.discards[seat]
  for (const [i,tile] of pile.entries())
    tiles+=tileFace(tile,i===pile.length-1 && (s.last?.seat===seat ||
      (s.bubble?.seat===seat && s.bubble.action==='打牌')))
  return `<div class="melds">${melds}</div><div class="river">${tiles}</div>`
}

// 展示四方牌河、摸牌和核心允许的响应操作。s 为麻将牌局。
function mahjong(s) {
  let field='', hand='', controls=''
  const playing=s.turn===0 && s.phase==='discard'
  for (const seat of [3,2,1]) field+=`<section class="seat seat-${seat}">
    ${neighbor(s,seat,seats[seat]+(seat===s.dealer?'庄':''))}${river(s,seat)}</section>`
  const drawn=playing && s.drawn?s.hands[0].lastIndexOf(s.drawn):-1
  for (const [i,tile] of s.hands[0].entries())
    hand+=`<button name="discard" value="${tile}" ${playing?'':'disabled'}
      aria-label="${i===drawn?'摸入，':''}打出${tileName(tile)}">${tileFace(tile,i===drawn)}</button>`
  let status=s.players[s.turn].name+' 思考中…'
  if (s.turn===0) {
    status=playing?'点手牌打出':s.players[s.last.seat].name+' 打出 '+tileName(s.last.tile)
    for (const {type,tile,score} of mahjongActions(s)) {
      if (type==='discard') continue
      const label=type==='win'?(playing?'自摸胡':'胡')+' '+score.fan+' 番':moves[type]
      controls+=`<button name="move" value="${type}${tile?'-'+tile:''}" class="${type==='win'?'primary':''}">
        ${label}${tile && type!=='win'?tileName(tile):''}</button>`
    }
  }
  return `<div class="mahjong">
    <div class="square">${field}
      <div class="compass">北<br>西　<b>余 ${s.wall.length} 张</b>　东<br>南</div>
      <section class="seat seat-0"><b>南 · 掌柜</b>${river(s,0)}</section>
    </div>
    <div class="move-bar" role="status">${status}${controls}</div>
    <div class="tile-hand">${hand}</div></div>`
}

// 汇总阵营、番型和实际入账金额。s 为已结算牌局，cash 为结算后现钱。
function result(s,cash) {
  let title,detail,hand=''
  if (s.kind==='cards') {
    const side=s.winner===s.landlord?'地主':'农民'
    title=side+'获胜 · '+(s.landlord===0?'你是地主':'你是农民')
    detail=`${s.players[s.winner].name} 出完手牌 · ${shapes[s.last.type]} · 倍数 ×${s.mult}`
    hand=exposed(s.last.cards)
  } else if (s.winner===null) {
    title='荒庄 · 流局'
    detail='牌墙摸完，无人胡牌'
  } else {
    title=s.players[s.winner].name+' 胡牌 · '+(s.loser===null?'自摸，三家付':s.players[s.loser].name+'点炮')
    const patterns=[]
    for (const [name,n] of Object.entries(s.score.patterns)) patterns.push(name+' '+n+' 番')
    detail=patterns.join(' ＋ ')+' ＝ '+s.score.fan+' 番'
    for (const {tile,type} of s.melds[s.winner]) hand+=`<b>${moves[type]}${tileName(tile)}　</b>`
    for (const tile of s.hands[s.winner]) hand+=tileFace(tile)
  }
  const {entry}=stakes[s.level], short=entry>0 && cash<entry
  return `<section class="round-result" role="status"><h2>${title}</h2>
    <div>${detail}</div><div class="winning-hand">${hand}</div>
    <strong>${s.stake?'现钱 '+signed(s.amount)+' 文':'亲友练习局 · 不计收支'}</strong>
    <div>底注 ${s.stake} 文 · 单局封顶 ${s.cap} 文 · 现钱结余 ${cash} 文</div>
    <div class="row"><button name="lobby">回大厅</button>
      <button class="primary" name="startRound" value="${s.level}" ${short?'disabled':''}>
      ${short?'再开需 '+entry+' 文':'再来一局'}</button></div></section>`
}

// 管理一次弹层会话。g 为店铺，root 为弹层，entry 为入口，sound 为音效引擎，
// save 在账户变化时存档，leave 恢复原页。牌局独立于店铺营业时钟。
export function createParlor(g,root,entry,sound,save,leave) {
  let page=entry, kind='cards', table=null, timer=null, message=''
  const selected=new Set()

  // 刷新当前页面，保留同一按钮的键盘焦点。无参数。
  function render() {
    const focus=document.activeElement
    let body
    if (page==='bank') body=bank(g,message)
    else if (page==='lobby') body=lobby(g,kind)
    else if (page==='table') {
      const tag=`<span>${stakes[table.level].name} · 底注 ${table.stake} 文</span>`
      body=header(g,games[kind],tag)
      if (table.phase==='done') body+=result(table,walletCash(g))
      else body+=kind==='cards'?poker(table,selected,message):mahjong(table)
    } else throw Error('未知茶室页面 '+page)
    root.innerHTML=`<div class="parlor ${page}">${body}</div>`
    if (page==='bank') {
      const ledger=g.finance.ledger
      for (const [i,cell] of root.querySelectorAll('.reason').entries())
        cell.textContent=ledger[ledger.length-1-i].note
    }
    for (const canvas of root.querySelectorAll('[data-seat]'))
      portrait(canvas,table.players[Number(canvas.dataset.seat)].name)
    for (const pile of root.querySelectorAll('.river')) pile.scrollTop=pile.scrollHeight
    const target=focus.tagName==='BUTTON'?root.querySelector(`button[name="${focus.name}"][value="${focus.value}"]:enabled`):null
    if (target) target.focus({preventScroll:true})
    else root.querySelector('#heading').focus({preventScroll:true})
  }

  // 每步仅安排一个街坊回合，终局先结算再展示。无参数。
  function advanceTable() {
    if (table.phase==='done') {
      if (kind==='cards') settleCards(g,table)
      else settleMahjong(g,table)
      if (table.stake) save()
    } else if (table.turn!==0) timer=setTimeout(neighborTurn,kind==='cards'?820:540)
    render()
  }

  // 根据出牌前后的倍数选择摔牌或炸弹音。before 为出牌前倍数。
  function cardSound(before) {
    if (table.mult!==before) sound.cue('bomb')
    else sound.cue('cardPlay')
  }

  // 推进一位街坊的叫分、出牌或碰杠响应。无参数。
  function neighborTurn() {
    timer=null
    if (kind==='cards') {
      const {mult,phase,turn}=table
      cardAI(table)
      if (phase==='play' && table.last?.seat===turn) cardSound(mult)
    } else if (tileAI(table).action!=='过') sound.cue('mahjongTile')
    advanceTable()
  }

  // 将提示组合逐张匹配到尚未选中的位置。无参数。
  function hint() {
    selected.clear()
    for (const rank of hintCards(table)) {
      for (const [i,card] of table.hands[0].entries()) if (rank===card && !selected.has(i)) {
        selected.add(i)
        break
      }
    }
    if (!selected.size) message='没有能压的牌，请点不出'
  }

  // 处理柜台、开桌和玩家回合。action 为按钮名，value 为按钮所带的业务或牌面参数。
  function click(action,value) {
    message=''
    switch (action) {
      case 'leave':
        if (table && table.phase!=='done' && !window.confirm('本局还未结束，离桌将放弃本局，不计输赢。确定离开吗？')) return
        clearTimeout(timer)
        return leave()
      case 'bank': case 'lobby':
        table=null
        page=action
        return render()
      case 'deal': {
        const input=root.querySelector('input'), n=input.valueAsNumber
        const error=dealError(g,value,n)
        if (error) {
          root.querySelector('[role="status"]').textContent=error
          input.select()
          return
        }
        transact(g,value,n)
        save()
        message=deals[value]+' '+n+' 文，已记入流水'
        render()
        root.querySelector('input').value=n
        return
      }
      case 'game':
        if (!Object.hasOwn(games,value)) throw Error('未知茶室玩法 '+value)
        kind=value
        return render()
      case 'startRound': {
        const [seed]=crypto.getRandomValues(new Uint32Array(1))
        table=kind==='cards'?createCards(g,value,seed):createMahjong(g,value,seed)
        page='table'
        selected.clear()
        return advanceTable()
      }
    }
    if (table.turn!==0 || table.phase==='done') throw Error('当前不是掌柜回合')
    table.bubble=null
    switch (action) {
      case 'bid': bid(table,Number(value)); break
      case 'pick': {
        const i=Number(value)
        if (selected.has(i)) selected.delete(i)
        else selected.add(i)
        return render()
      }
      case 'hint':
        hint()
        return render()
      case 'playCards': case 'passCards': {
        const before=table.mult, cards=action==='passCards'?[]:selectedCards(table,selected)
        playCards(table,cards)
        if (cards.length) cardSound(before)
        selected.clear()
        break
      }
      case 'discard': case 'move': {
        const [type,tile]=action==='discard'?['discard',value]:value.split('-')
        mahjongAction(table,type,tile)
        if (type!=='pass') sound.cue('mahjongTile')
        break
      }
      default: throw Error('未知茶室操作 '+action)
    }
    advanceTable()
  }
  render()
  return {entry,click}
}
