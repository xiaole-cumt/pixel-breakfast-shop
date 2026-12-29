import {openTable,shuffle,settleRound} from './finance.mjs'

export const tiles=[]
for (const suit of ['W','T','S']) for (let n=1;n<=9;n++) tiles.push(suit+n)
export const seats=['南','东','北','西']

// 比较花色与点数。a、b 为两张牌。
function byTile(a,b) { return tiles.indexOf(a)-tiles.indexOf(b) }

// 统计各牌张数。hand 为暗手或含副露的完整牌列。
function counts(hand) {
  if (!Array.isArray(hand)) throw Error('麻将手牌格式错误')
  const bins=Array(27).fill(0)
  for (const tile of hand) {
    const i=tiles.indexOf(tile)
    if (i<0 || ++bins[i]>4) throw Error('麻将牌面或张数非法 '+tile)
  }
  return bins
}

// 递归拆尽余牌，逐次试刻子和同门顺子。bins 为已除去将牌的计数，i 为起始下标。
function complete(bins,i) {
  while (i<27 && !bins[i]) i++
  if (i===27) return true
  if (bins[i]>=3) {
    bins[i]-=3
    const ok=complete(bins,i)
    bins[i]+=3
    if (ok) return true
  }
  if (i%9>6 || !bins[i+1] || !bins[i+2]) return false
  for (let j=i;j<i+3;j++) bins[j]--
  const ok=complete(bins,i)
  for (let j=i;j<i+3;j++) bins[j]++
  return ok
}

// 判断标准胡和七小对，未胡返回空值。hand 为含胡牌的暗手，melds 为碰杠副露，
// selfDraw 表示自摸，kongDraw 表示杠后补摸。四张相同的暗牌可计两对。
export function scoreHand(hand,melds=[],selfDraw=false,kongDraw=false) {
  if (kongDraw && !selfDraw) throw Error('杠开必须自摸')
  if (!Array.isArray(melds) || melds.length>4) throw Error('麻将副露数量非法')
  const bins=counts(hand), all=[...hand]
  for (const {type,tile} of melds) {
    if (!['pong','openKong','concealedKong','addedKong'].includes(type)) throw Error('麻将副露类型非法')
    all.push(...Array(type==='pong'?3:4).fill(tile))
  }
  counts(all)
  if (hand.length!==14-3*melds.length) return null
  let seven=!melds.length, triplets=true, standard=false
  for (const n of bins) {
    if (n%2) seven=false
    if (n%3===1) triplets=false
  }
  for (let i=0;i<27;i++) {
    if (bins[i]<2) continue
    bins[i]-=2
    standard=complete(bins,0)
    bins[i]+=2
    if (standard) break
  }
  if (!standard && !seven) return null
  // 碰碰胡必须恰有一对将，不能把多个对子当成刻子。
  let pairs=0
  for (const n of bins) if (n===2) pairs++
  const patterns={}
  if (seven) patterns.七小对=2
  else if (triplets && pairs===1) patterns.碰碰胡=2
  const suits=new Set()
  for (const tile of all) suits.add(tile[0])
  if (suits.size===1) patterns.清一色=3
  if (!Object.keys(patterns).length) patterns.平胡=1
  if (selfDraw) patterns.自摸=1
  if (kongDraw) patterns.杠开=1
  let fan=0
  for (const n of Object.values(patterns)) fan+=n
  return {patterns,fan}
}

// 创建麻将牌桌。g 为店铺，level 为档位，seed 为洗牌种子，dealer 为庄家座号，默认东家。
export function createMahjong(g,level='practice',seed=g.seed,dealer=1) {
  if (!Number.isInteger(dealer) || dealer<0 || dealer>3) throw Error('麻将庄家座号错误')
  const table=openTable(g,level,seed,3)
  const wall=shuffle([...tiles,...tiles,...tiles,...tiles],seed)
  const hands=[],melds=[],discards=[]
  for (let i=0;i<4;i++) {
    hands.push(wall.splice(-13).sort(byTile))
    melds.push([])
    discards.push([])
  }
  const state={...table,kind:'mahjong',dealer,wall,hands,melds,discards,turn:dealer,
    last:null,claims:[],winner:null,loser:null,score:null,bubble:null}
  draw(state,dealer,false)
  return state
}

// 进张并检查荒庄。s 为牌局，seat 为摸牌座号，kong 表示杠后补牌。
function draw(s,seat,kong) {
  s.turn=seat
  s.last=null
  s.drawn=null
  s.kongDraw=kong
  if (!s.wall.length) { s.phase='done'; return }
  s.drawn=s.wall.pop()
  s.hands[seat].push(s.drawn)
  s.hands[seat].sort(byTile)
  s.phase='discard'
}

// 生成当前可用操作。s 为牌局，返回动作与对应牌，出牌动作覆盖整个暗手。
export function mahjongActions(s) {
  if (s.phase==='done') return []
  if (s.phase==='respond') return [...s.claims[0].actions,{type:'pass'}]
  if (s.phase!=='discard') throw Error('麻将阶段错误')
  const hand=s.hands[s.turn], melds=s.melds[s.turn], actions=[]
  if (s.drawn) {
    const score=scoreHand(hand,melds,true,s.kongDraw)
    if (score) actions.push({type:'win',tile:s.drawn,score})
    if (s.wall.length) {
      const bins=counts(hand)
      for (const [i,n] of bins.entries()) if (n===4) actions.push({type:'concealedKong',tile:tiles[i]})
      for (const meld of melds)
        if (meld.type==='pong' && hand.includes(meld.tile)) actions.push({type:'addedKong',tile:meld.tile})
    }
  }
  for (const tile of new Set(hand)) actions.push({type:'discard',tile})
  return actions
}

// 令下一个有权响应的座位决策，无人响应才摸牌。s 为仍保留上张弃牌的牌局。
function nextClaim(s) {
  if (!s.claims.length) return draw(s,(s.last.seat+1)%4,false)
  s.phase='respond'
  s.turn=s.claims[0].seat
}

// 出牌后按胡优先、同级就近的顺序收集响应。s 为牌局，tile 为打出的牌。
function discard(s,tile) {
  s.last={seat:s.turn,tile}
  s.discards[s.turn].push(tile)
  s.drawn=null
  s.kongDraw=false
  const wins=[], calls=[]
  for (let step=1;step<4;step++) {
    const seat=(s.turn+step)%4, hand=s.hands[seat]
    const score=scoreHand([...hand,tile],s.melds[seat])
    const actions=[]
    if (score) wins.push({seat,actions:[{type:'win',tile,score}]})
    const n=counts(hand)[tiles.indexOf(tile)]
    if (n===3 && s.wall.length) actions.push({type:'openKong',tile})
    if (n>=2) actions.push({type:'pong',tile})
    if (actions.length) calls.push({seat,actions})
  }
  // 无其他人能胡时，可一次选择胡、碰、杠或过。
  if (wins.length===1 && calls.length && calls[0].seat===wins[0].seat)
    wins[0].actions.push(...calls.shift().actions)
  s.claims=[...wins,...calls]
  nextClaim(s)
}

// 删除已经确认可用的手牌。hand 为暗手，tile 为牌面，n 为扣除张数。
function removeTiles(hand,tile,n) {
  for (let i=0;i<n;i++) {
    const index=hand.indexOf(tile)
    if (index<0) throw Error('麻将手牌不足 '+tile)
    hand.splice(index,1)
  }
}

// 执行当前座位动作。s 为牌局，type 为操作编号，tile 为出牌或暗杠、补杠牌面，响应可省略牌面。
export function mahjongAction(s,type,tile) {
  const seat=s.turn, hand=s.hands[seat], melds=s.melds[seat]
  let choice
  for (const action of mahjongActions(s)) {
    const optional=s.phase==='respond' || type==='win'
    if (action.type===type && (action.tile===tile || (optional && tile===undefined))) choice=action
  }
  if (!choice) throw Error('麻将操作非法 '+type+' '+tile)
  tile=choice.tile
  if (type==='discard') {
    removeTiles(hand,tile,1)
    return discard(s,tile)
  }
  if (type==='pass') {
    s.claims.shift()
    // 同一座位放弃胡牌后也放弃这张牌的碰杠。
    for (let i=s.claims.length-1;i>=0;i--) if (s.claims[i].seat===seat) s.claims.splice(i,1)
    return nextClaim(s)
  }
  const from=s.last?.seat
  if (s.phase==='respond') {
    s.discards[from].pop()
    s.claims=[]
    s.last=null
  }
  if (type==='win') {
    if (from!==undefined) { hand.push(tile); hand.sort(byTile); s.loser=from }
    s.phase='done'
    s.winner=seat
    s.score=choice.score
    return
  }
  if (type==='addedKong') {
    removeTiles(hand,tile,1)
    for (const meld of melds) if (meld.type==='pong' && meld.tile===tile) meld.type=type
  } else {
    removeTiles(hand,tile,type==='pong'?2:type==='openKong'?3:4)
    melds.push({type,tile,from:type==='concealedKong'?seat:from})
  }
  if (type==='pong') s.phase='discard'
  else draw(s,seat,true)
}

// 估算同门搭子价值。bins 为暗手计数，i 为牌面下标。
function neighbors(bins,i) {
  let score=0
  for (const d of [-2,-1,1,2])
    if (Math.floor((i+d)/9)===Math.floor(i/9) && bins[i+d]) score+=Math.abs(d)===1?3:1
  return score
}

// 保留刻子、对子和相邻搭子，优先打孤张。hand 为暗手。
function weakest(hand) {
  const bins=counts(hand)
  let best=Infinity, tile
  for (const [i,n] of bins.entries()) {
    if (!n) continue
    const value=(n-1)*6+neighbors(bins,i)
    if (value<best) { best=value; tile=tiles[i] }
  }
  return tile
}

// 自动胡牌，避免为碰杠拆散顺子。s 为轮到街坊决策的牌局。
export function aiTurn(s) {
  const seat=s.turn, hand=s.hands[seat], actions=mahjongActions(s)
  if (!actions.length) throw Error('麻将已经结束')
  const bins=counts(hand)
  let choice
  for (const action of actions) {
    const {type,tile}=action
    if (type==='discard') { choice={type,tile:weakest(hand)}; break }
    if (type==='win' || type==='pass' || type==='concealedKong' ||
        (type!=='pong' || bins[tiles.indexOf(tile)]===2) && neighbors(bins,tiles.indexOf(tile))<4) {
      choice=action
      break
    }
  }
  mahjongAction(s,choice.type,choice.tile)
  const labels={win:'胡啦！',pass:'过',pong:'碰！',openKong:'明杠！',concealedKong:'暗杠！',addedKong:'补杠！',discard:'打牌'}
  return s.bubble={seat,action:labels[choice.type],tile:choice.tile,line:s.players[seat].line}
}

// 结算玩家净输赢，自摸三家各付一份，点炮仅放铳者付。g 为店铺，s 为麻将终局。
export function settleMahjong(g,s) {
  let units=0
  if (s.winner!==null) {
    const shares=s.winner===0?(s.loser===null?3:1):s.loser===null || s.loser===0?-1:0
    units=shares*s.score.fan
  }
  return settleRound(g,s,'mahjong',units)
}
