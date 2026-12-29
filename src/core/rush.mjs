import {emit,hz,take} from './orders.mjs'
import {creditReward} from './finance.mjs'
import {syncHonors} from './honors.mjs'

export const rushRecipes={
  B:{name:'菜包',station:'steamer',steps:[150],yield:2},
  M:{name:'豆浆',station:'milk',steps:[120],yield:2},
  E:{name:'鸡蛋饼',station:'pan',steps:[90,90],yield:1,flip:true},
  Y:{name:'油条',station:'fryer',steps:[90,90],yield:2,flip:true}
}
const menu=Object.keys(rushRecipes)
const judges=['周','许','岚','唐','shin','dora','ultra']
const startSounds={steamer:'basketStart',milk:'potStart',pan:'panStart',fryer:'fryerStart'}
const boardSize=5

// 用本局种子抽取从零开始的序号。m 为赛局，count 为候选数。
function draw(m,count) {
  m.seed=(Math.imul(m.seed,1664525)+1013904223)>>>0
  return Math.floor(m.seed/2**32*count)
}

// 让下一位评委点一至两样不同的菜。m 为赛局，slot 为空席下标，耐心与到期时间均以帧计。
function seat(m,slot) {
  const guest=judges[m.orders.length%judges.length], first=draw(m,menu.length)
  const dishes=[menu[first]]
  if (draw(m,2)) dishes.push(menu[(first+1+draw(m,menu.length-1))%menu.length])
  const patience=Math.max(12*hz,18*hz-12*m.served)
  const order={id:m.orders.length+1,guest,slot,dishes,at:m.tick,patience,expires:m.tick+patience,status:'waiting'}
  m.orders.push(order)
  m.slots[slot]=order
}

// 创建独立的六十秒赛局并敲响开赛锣。seed 为本局专用的无符号 32 位整数种子。
export function createRush(seed) {
  if (!Number.isInteger(seed) || seed<0 || seed>0xffffffff) throw Error('厨王赛种子非法')
  const m={kind:'rush',phase:'play',tick:0,limit:60*hz,seed,settled:false,
    stations:{},stock:{B:1,M:1,E:1,Y:1},orders:[],slots:[null,null,null],refill:0,
    score:0,served:0,left:0,combo:0,maxCombo:0,fever:0,events:[]}
  for (const dish of menu) m.stations[rushRecipes[dish].station]={dish,phase:'idle',step:0,remaining:0}
  seat(m,0)
  seat(m,1)
  emit(m,'rushGong')
  return m
}

// 按当前灶态开工、翻面或收餐，加热中重复按键不重置进度。m 为赛局，station 为灶台编号。
function cook(m,station) {
  if (typeof station!=='string' || !Object.hasOwn(m.stations,station)) throw Error('未知厨王赛灶台')
  const s=m.stations[station], recipe=rushRecipes[s.dish]
  if (s.phase==='heat') return false
  if (s.phase==='ready') {
    m.stock[s.dish]+=recipe.yield
    s.phase='idle'
    s.step=0
    emit(m,'collect',{dish:s.dish})
    return true
  }
  if (s.phase==='flip') {
    s.step++
    emit(m,station==='fryer'?'chopsticks':'flip')
  } else if (s.phase==='idle') emit(m,startSounds[station])
  else throw Error('厨王赛灶台状态错误')
  s.phase='heat'
  s.remaining=recipe.steps[s.step]
  return true
}

// 先按交付时的火力计分，再触发或续满八秒沸腾。m 为赛局，slot 为评委席下标。
function deliver(m,slot) {
  if (!Number.isInteger(slot) || slot<0 || slot>=m.slots.length) throw Error('厨王赛席位错误')
  const order=m.slots[slot]
  if (!order || !take(m,order)) return false
  m.slots[slot]=null
  m.served++
  m.combo++
  m.maxCombo=Math.max(m.maxCombo,m.combo)
  const bonus=order.expires-m.tick>=order.patience/2?50:0
  const multiplier=1+Math.min(2,Math.floor((m.combo-1)/3)*0.25)
  const points=Math.round((100*order.dishes.length+bonus)*multiplier*(m.fever>0?2:1))
  m.score+=points
  Object.assign(order,{status:'served',servedAt:m.tick,points})
  emit(m,'serve',{order})
  if (m.combo%5===0) {
    m.fever=8*hz
    emit(m,'feverStart')
  }
  return true
}

// 收锣后冻结成绩，尚在等待的评委不计为超时。m 为赛局。
function finish(m) {
  m.phase='done'
  emit(m,'rushGong')
}

// 操作赛局。m 为赛局，action 为动作名，arg 为灶台编号或评委席下标，提前收锣无需参数。
export function rushAction(m,action,arg) {
  if (m.phase!=='play') throw Error('厨王赛已结束')
  switch (action) {
    case 'cook': return cook(m,arg)
    case 'deliver': return deliver(m,arg)
    case 'finish': return finish(m)
    default: throw Error('未知厨王赛动作 '+action)
  }
}

// 逐帧推进灶火、空席补位和耐心，沸腾最后一帧仍按双速加热。m 为赛局，frames 为非负整数帧数。
export function advanceRush(m,frames) {
  if (!Number.isSafeInteger(frames) || frames<0) throw Error('厨王赛帧数错误')
  if (m.phase==='done') return
  const end=Math.min(m.limit,m.tick+frames), stations=Object.values(m.stations)
  while (m.tick<end) {
    m.tick++
    const hot=m.fever>0
    if (hot) m.fever--
    for (const s of stations) {
      if (s.phase!=='heat') continue
      s.remaining=Math.max(0,s.remaining-(hot?2:1))
      if (!s.remaining) s.phase=s.step+1<rushRecipes[s.dish].steps.length?'flip':'ready'
    }
    // 只累计已有空席的等待时间，满席期间不预支下一次补位。
    const slot=m.slots.indexOf(null)
    if (slot>=0 && ++m.refill>=(hot?30:45) && m.tick<m.limit) {
      seat(m,slot)
      m.refill=0
    }
    for (const order of m.slots) {
      if (!order || order.expires>m.tick) continue
      order.status='left'
      m.slots[order.slot]=null
      m.left++
      m.combo=0
      m.fever=0
      emit(m,'leave',{order})
    }
  }
  if (m.tick===m.limit) finish(m)
}

// 计算段位及标准奖金。score 为非负整数分数，零交付在结算时免发奖金。
export function rushRank(score) {
  if (!Number.isSafeInteger(score) || score<0) throw Error('厨王赛分数错误')
  if (score>=3500) return {id:'legend',name:'传说光之厨神',prize:25}
  if (score>=2400) return {id:'master',name:'金牌厨圣',prize:16}
  if (score>=1500) return {id:'chef',name:'老街名厨',prize:10}
  if (score>=800) return {id:'skilled',name:'街巷熟手',prize:6}
  return {id:'novice',name:'见习学徒',prize:3}
}

// 建立店铺的空战绩。无参数。
export function newRush() {
  return {bestScore:0,bestCombo:0,plays:0,board:[]}
}

// 按分数、最高连击依次降序排列。a、b 为两条榜单记录。
function compareResults(a,b) {
  return b.score-a.score || b.maxCombo-a.maxCombo
}

// 核对成绩中的计数。score 为得分，served 为交付数，maxCombo 为最高连击。
function checkResult(score,served,maxCombo) {
  if (!Number.isSafeInteger(score) || score<0 || !Number.isSafeInteger(served) || served<0 ||
      !Number.isSafeInteger(maxCombo) || maxCombo<0 || maxCombo>served ||
      (served===0)!==(score===0) || (served===0)!==(maxCombo===0)) throw Error('厨王赛成绩错误')
}

// 校验榜单、场次和个人纪录。rush 为店铺战绩，day 为当前营业日。
export function validateRush(rush,day) {
  if (!rush || typeof rush!=='object' || Array.isArray(rush) || Object.keys(rush).length!==4 ||
      !Number.isSafeInteger(day) || day<1) throw Error('厨王赛存档格式错误')
  const {bestScore,bestCombo,plays,board}=rush
  if (!Number.isSafeInteger(plays) || plays<0 || !Number.isSafeInteger(bestCombo) || bestCombo<0 ||
      !Array.isArray(board) || board.length!==Math.min(plays,boardSize)) throw Error('厨王赛场次或榜单错误')
  let highest=0, longest=0
  for (const [i,row] of board.entries()) {
    if (!row || typeof row!=='object' || Array.isArray(row) || Object.keys(row).length!==5 ||
        !Number.isSafeInteger(row.day) || row.day<1 || row.day>day) throw Error('厨王赛榜单记录错误')
    checkResult(row.score,row.served,row.maxCombo)
    if (row.rank!==rushRank(row.score).id || (i>0 && compareResults(board[i-1],row)>0))
      throw Error('厨王赛段位或榜单顺序错误')
    highest=Math.max(highest,row.score)
    longest=Math.max(longest,row.maxCombo)
  }
  // 场次超过五场后，最高连击可能来自已经落榜的场次。
  if (bestScore!==highest || bestCombo<longest || (plays<=boardSize && bestCombo!==longest) ||
      (!highest && bestCombo)) throw Error('厨王赛个人纪录错误')
}

// 仅在收锣后结算一次，先校验再通过钱庄入账。g 为店铺，m 为本局终局。
export function settleRush(g,m) {
  if (m.kind!=='rush' || m.phase!=='done' || m.settled!==false) throw Error('厨王赛未结束或已结算')
  const {score,served,maxCombo}=m, {rush,day}=g
  validateRush(rush,day)
  checkResult(score,served,maxCombo)
  const rank=rushRank(score), prize=served?rank.prize:0, isNewBest=score>rush.bestScore
  const row={score,served,maxCombo,rank:rank.id,day}
  const next={bestScore:Math.max(score,rush.bestScore),bestCombo:Math.max(maxCombo,rush.bestCombo),
    plays:rush.plays+1,board:[...rush.board,row].sort(compareResults).slice(0,boardSize)}
  validateRush(next,day)
  if (prize>0) creditReward(g,'rushPrize',prize)
  g.rush=next
  m.settled=true
  syncHonors(g)
  return {score,served,maxCombo,rank,prize,isNewBest}
}

// 生成可直接粘贴到微信的挑战口令。result 为本局结算结果。
export function buildRushShareText(result) {
  const {rank,score,served,maxCombo}=result
  return `《晨光早点铺》老街厨王争霸赛，我在60秒内送出${served}单，拿下${score}分，最高${maxCombo}连击，赢得「${rank.name}」！`+
    '轮到你掌勺了，来挑战我的分数吧！ https://xiaole-cumt.github.io/pixel-breakfast-shop/'
}
