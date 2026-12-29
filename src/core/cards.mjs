import {openTable,shuffle,settleRound} from './finance.mjs'

export const ranks=['3','4','5','6','7','8','9','10','J','Q','K','A','2','SJ','BJ']
// 牌型定义依次为主体每点张数、最短连续长度、每组带牌数、带牌每点张数。
const shapes={
  single:[1,1,0,0],pair:[2,1,0,0],triple:[3,1,0,0],
  tripleSingle:[3,1,1,1],triplePair:[3,1,1,2],
  straight:[1,5,0,0],pairs:[2,3,0,0],plane:[3,2,0,0],
  planeSingles:[3,2,1,1],planePairs:[3,2,1,2],
  fourSingles:[4,1,2,1],fourPairs:[4,1,2,2],bomb:[4,1,0,0]
}

// 统计同点张数，花色不影响出牌。cards 为点数字符串数组。
function counts(cards) {
  if (!Array.isArray(cards)) throw Error('扑克手牌格式错误')
  const bins=Array(ranks.length).fill(0)
  for (const card of cards) {
    const i=ranks.indexOf(card)
    if (i<0 || ++bins[i]>(i<13?4:1)) throw Error('扑克点数或张数非法 '+card)
  }
  return bins
}

// 按点数升序展开。bins 为各点剩余张数。
function expand(bins) {
  const hand=[]
  for (const [i,n] of bins.entries()) for (let k=0;k<n;k++) hand.push(ranks[i])
  return hand
}

// 枚举可用主体和最小带牌。bins 为牌量，type 为牌型，span 为连续点数，low 为最小起点。
function* combinations(bins,type,span,low=0) {
  const [width,min,groups,size]=shapes[type]
  if (span<min || (min===1 && span!==1)) return
  const limit=span===1?ranks.length:12
  for (let start=low;start+span<=limit;start++) {
    const end=start+span, cards=[]
    for (let i=start;i<end && bins[i]>=width;i++)
      for (let j=0;j<width;j++) cards.push(ranks[i])
    if (cards.length!==span*width) continue
    let needed=groups*span
    for (let i=0;i<bins.length && needed;i++) {
      if (i>=start && i<end) continue
      // 单翼可拆对子，双翼须由不同的对子组成。
      const take=size===1?Math.min(bins[i],needed):Number(bins[i]>=2)
      for (let j=0;j<take*size;j++) cards.push(ranks[i])
      needed-=take
    }
    if (!needed) yield {type,rank:end-1,span,cards}
  }
}

// 识别选牌，返回主体最高点下标和长度，散牌返回空值。cards 为本次选牌。
export function classifyCards(cards) {
  const bins=counts(cards)
  if (cards.length===2 && bins[13] && bins[14]) return {type:'rocket',rank:14,span:1,cards:['SJ','BJ']}
  for (const [type,[width,,groups,size]] of Object.entries(shapes)) {
    const span=cards.length/(width+groups*size)
    if (!Number.isInteger(span)) continue
    for (const play of combinations(bins,type,span)) return play
  }
  return null
}

// 比较已经识别的出牌。play 为候选组合，last 为当前最大组合，空值表示领出。
function beats(play,last) {
  if (!last) return true
  if (last.type==='rocket') return false
  if (play.type==='rocket' || (play.type==='bomb' && last.type!=='bomb')) return true
  return play.type===last.type && play.span===last.span && play.rank>last.rank
}

// 校验两组牌能否相压。cards 为本次点数，previous 为上家点数，空数组表示首出。
export function canBeat(cards,previous=[]) {
  const play=classifyCards(cards), last=classifyCards(previous)
  if (previous.length && !last) throw Error('上家牌型非法')
  return Boolean(play && beats(play,last))
}

// 创建三人牌局，玩家固定为零号座。g 为店铺，level 为档位，seed 为独立牌序种子。
export function createCards(g,level='practice',seed=g.seed) {
  const table=openTable(g,level,seed,2)
  const deck=shuffle(expand([...Array(13).fill(4),1,1]),seed), hands=[]
  for (let i=0;i<3;i++) hands.push(expand(counts(deck.slice(i*17,i*17+17))))
  return {...table,kind:'cards',phase:'bid',turn:0,hands,bottom:deck.slice(51),landlord:null,
    bids:[],last:null,passes:0,mult:1,winner:null,bubble:null}
}

// 叫分或放弃，三分直接定庄，全过由玩家坐庄。state 为牌局，score 为零至三分。
export function bid(state,score) {
  if (state.phase!=='bid' || !Number.isInteger(score) || score<0 || score>3 ||
      (score && score<=Math.max(0,...state.bids))) throw Error('叫地主分数或阶段非法')
  state.bids.push(score)
  if (score<3 && state.bids.length<3) { state.turn++; return }
  const seat=state.bids.indexOf(Math.max(...state.bids))
  state.turn=state.landlord=seat
  state.hands[seat]=expand(counts([...state.hands[seat],...state.bottom]))
  state.phase='play'
}

// 出牌并轮转，空数组表示过牌。state 为当前牌局，cards 为轮到的座位所选点数。
export function playCards(state,cards) {
  if (state.phase!=='play' || !Array.isArray(cards)) throw Error('出牌阶段或选牌非法')
  const seat=state.turn
  if (!cards.length) {
    if (!state.last) throw Error('领出不能过牌')
    if (++state.passes===2) { state.last=null; state.passes=0 }
  } else {
    const play=classifyCards(cards)
    if (!play || !beats(play,state.last)) throw Error('牌型非法或压不住上家')
    const bins=counts(state.hands[seat])
    for (const card of cards) if (--bins[ranks.indexOf(card)]<0) throw Error('手牌不足 '+card)
    state.hands[seat]=expand(bins)
    state.last={...play,seat}
    state.passes=0
    if (play.type==='bomb' || play.type==='rocket') state.mult*=2
    if (!state.hands[seat].length) {
      state.winner=seat
      state.phase='done'
      return
    }
  }
  state.turn=(seat+1)%3
}

// 给当前座位找最小可压牌，空数组表示无牌可压。state 为出牌阶段牌局。
export function hintCards(state) {
  if (state.phase!=='play') throw Error('当前不能提示出牌')
  const {last}=state, bins=counts(state.hands[state.turn])
  if (!last) {
    for (const [type,span] of [['straight',5],['pair',1],['single',1]])
      for (const play of combinations(bins,type,span)) return play.cards
    throw Error('领出手牌为空')
  }
  if (last.type==='rocket') return []
  for (const play of combinations(bins,last.type,last.span,last.rank-last.span+2)) {
    // 带牌也可能组成更长的纯飞机，必须以实际识别结果为准。
    if (beats(classifyCards(play.cards),last)) return play.cards
  }
  if (last.type!=='bomb')
    for (const play of combinations(bins,'bomb',1)) return play.cards
  return bins[13] && bins[14]?['SJ','BJ']:[]
}

// 按王、二和炸弹评估叫分。hand 为该座手牌。
function strength(hand) {
  const bins=counts(hand)
  let score=bins[14]*3+bins[13]*2+bins[12]
  for (const n of bins) if (n===4) score+=3
  return Math.min(3,Math.floor(score/2))
}

// 执行当前座位的一次叫分或出牌，农民让队友保留牌权。state 为未结束牌局。
export function aiTurn(state) {
  const {turn,landlord,last}=state, hand=state.hands[turn]
  let action
  if (state.phase==='bid') {
    const score=strength(hand), call=score>Math.max(0,...state.bids)?score:0
    bid(state,call)
    action=call?call+'分！':'不叫'
  } else if (state.phase==='play') {
    const finish=classifyCards(hand)
    const partner=last && turn!==landlord && last.seat!==landlord
    const cards=finish && beats(finish,last)?hand:partner?[]:hintCards(state)
    playCards(state,cards)
    action=cards.length?cards.join(' '):'过'
  } else throw Error('斗地主已经结束')
  return state.bubble={seat:turn,action,line:state.players[turn].line}
}

// 以玩家阵营计算输赢并写回钱庄。g 为店铺，state 为已打完的牌局。
export function settleCards(g,state) {
  const won=(state.winner===state.landlord)===(state.landlord===0)
  return settleRound(g,state,'cards',(won?1:-1)*(state.landlord===0?2:1)*state.mult)
}
