import {emit,hz} from './orders.mjs'
import {creditReward} from './finance.mjs'
import {collectNightSecret} from './recipesLab.mjs'

export const nightRecipes={
  K:{name:'炭火烤肉串',station:'grill',times:[3,2],cost:3,price:8},
  W:{name:'紫菜小馄饨',station:'soup',times:[4],cost:2,price:7},
  TS:{name:'甜豆腐脑',station:'tofu',times:[2],cost:2,price:6},
  TX:{name:'咸豆腐脑',station:'tofu',times:[2],cost:2,price:6}
}
export const nightGuests={
  dagu:{name:'大古',line:'巡逻完偷吃两串烤肉，应该不会吃坏肚子吧…'},
  dora:{name:'蓝胖子',line:'半夜偷偷溜出来喝碗小馄饨！'},
  hiroshi:{name:'广志',line:'加班应酬完，烤串配咸豆腐脑最解乏！'},
  tang:{name:'加班小唐',line:'刚下地铁，来碗热馄饨续命！'},
  south:{name:'南方街坊阿甜',line:'豆腐脑必须是甜的！'},
  north:{name:'北方老陈',line:'豆腐脑当然要浇咸卤！'}
}
// 每行依次为到摊秒数、客人编号、所点菜号。
const schedule=[
  [0,'dagu','K'],[7,'dora','W'],[14,'south','TS'],[21,'north','TX'],
  [28,'tang','W'],[36,'hiroshi','K'],[44,'south','TS'],[51,'hiroshi','TX']
]
const flavors={
  TS:{other:'TX',match:'甜豆腐脑才是灵魂！加赏 3 文！',wrong:'异端！这碗豆腐脑怎么是咸的？！'},
  TX:{other:'TS',match:'咸卤香菜绝配！老板懂行！',wrong:'老板救命，你往豆腐脑里放糖了？！'}
}

// 创建独立夜摊并挂出零秒首单。无参数。
export function createNightMarket() {
  const m={kind:'nightMarket',phase:'play',tick:0,limit:60*hz,settled:false,
    stations:{grill:{phase:'idle'},soup:{phase:'idle'},tofu:{phase:'idle'}},
    stock:{K:0,W:0,TS:0,TX:0},orders:[],slots:[null,null,null],events:[],
    income:0,cost:0,matchedTofu:0,wrongTofu:0}
  updateTickets(m)
  return m
}

// 每整秒先撤超时票，再让新客占空位。m 为夜摊，票面时间以秒计。
function updateTickets(m) {
  const now=m.tick/hz
  for (const order of m.slots) {
    if (order && order.expires===now) {
      order.status='left'
      m.slots[order.slot]=null
      emit(m,'leave',{order})
    }
  }
  const row=schedule[m.orders.length]
  if (!row || row[0]!==now) return
  const [at,guest,dish]=row, slot=m.slots.indexOf(null)
  if (slot<0) throw Error('夜市票位溢出')
  const order={id:m.orders.length+1,at,guest,dish,slot,expires:at+20,status:'waiting'}
  m.orders.push(order)
  m.slots[slot]=order
}

// 统一处理到点和提前收摊，保留未售餐品的成本。m 为夜摊。
function closeNight(m) {
  for (const order of m.slots) if (order) order.status='left'
  m.slots.fill(null)
  m.phase='done'
  m.net=m.income-m.cost
}

// 推进独立时钟，经过的每个整秒都要处理排单。m 为夜摊，frames 为非负整数帧数。
export function advanceNight(m,frames) {
  if (!Number.isSafeInteger(frames) || frames<0) throw Error('夜市帧数错误')
  if (m.phase==='done') return
  const end=Math.min(m.tick+frames,m.limit)
  while (m.tick<end) {
    m.tick=Math.min(end,m.tick+hz-m.tick%hz)
    if (m.tick%hz===0) updateTickets(m)
  }
  // 每段加热结束后都须手动操作，一次推进最多完成每个工位的一段。
  for (const s of Object.values(m.stations)) {
    if (s.phase==='heat' && s.end<=m.tick) {
      s.phase=s.side+1<nightRecipes[s.dish].times.length?'flip':'ready'
      s.end=null
    }
  }
  if (m.tick===m.limit) closeNight(m)
}

// 从操作当帧开始计时。m 为夜摊，dish 为菜号，side 为从零开始的工序序号。
function heat(m,dish,side) {
  const {station,times}=nightRecipes[dish], span=times[side]*hz
  m.stations[station]={phase:'heat',dish,side,span,end:m.tick+span}
}

// 按唯一票号交付，优先取对味库存，缺货时保留原票。m 为夜摊，id 为从 1 开始的票号。
function deliver(m,id) {
  if (!Number.isInteger(id) || id<1 || id>m.orders.length) throw Error('夜市票号错误')
  const order=m.orders[id-1]
  if (order.status!=='waiting') return false
  const {dish,slot}=order, flavor=flavors[dish]
  const actual=flavor && !m.stock[dish]?flavor.other:dish
  if (!m.stock[actual]) {
    emit(m,'lack',{order})
    return false
  }
  m.stock[actual]--
  let tip=0
  if (flavor) {
    if (actual===dish) {
      tip=3
      m.matchedTofu++
      order.line=flavor.match
    } else {
      m.wrongTofu++
      order.line=flavor.wrong
    }
  }
  const paid=nightRecipes[dish].price+tip
  Object.assign(order,{status:'served',actual,tip,paid,servedAt:m.tick/hz})
  m.income+=paid
  m.slots[slot]=null
  emit(m,'serve',{order})
  return true
}

// 操作夜摊。m 为本局，action 为动作，arg 为开工菜号、撒孜然或收菜的工位号、交付票号，收摊无需参数。
export function nightAction(m,action,arg) {
  if (m.phase!=='play') throw Error('夜市已收摊')
  switch (action) {
    case 'start': {
      if (typeof arg!=='string' || !Object.hasOwn(nightRecipes,arg)) throw Error('未知夜市菜号')
      const {station,cost}=nightRecipes[arg]
      if (m.stations[station].phase!=='idle') throw Error('夜市工位占用 '+station)
      m.cost+=cost
      heat(m,arg,0)
      emit(m,station==='grill'?'sizzleGrill':'potStart',{dish:arg})
      return
    }
    case 'flip':
      if (arg!=='grill' || m.stations.grill.phase!=='flip') throw Error('当前不能撒孜然')
      heat(m,'K',1)
      emit(m,'sizzleGrill',{dish:'K'})
      return
    case 'collect': {
      if (typeof arg!=='string' || !Object.hasOwn(m.stations,arg)) throw Error('未知夜市工位')
      const {phase,dish}=m.stations[arg]
      if (phase!=='ready') throw Error('夜市工位尚未出餐 '+arg)
      m.stock[dish]++
      m.stations[arg]={phase:'idle'}
      emit(m,arg==='grill'?'collect':'brothLadle',{dish})
      return
    }
    case 'deliver': return deliver(m,arg)
    case 'close': return closeNight(m)
    default: throw Error('未知夜市动作 '+action)
  }
}

// 只将正利润记入钱庄一次。g 为店铺，m 为已收摊的夜市，返回实收文数。
export function settleNightMarket(g,m) {
  if (m.kind!=='nightMarket' || m.phase!=='done' || m.settled) throw Error('夜市未收摊或已结算')
  const amount=Math.max(0,m.net)
  if (amount>0) {
    // 盈利与口碑赏分两笔入账，两笔都通过校验后再提交，避免失败重试时重复记入盈利。
    const pending={...g,finance:{...g.finance}}
    creditReward(pending,'nightMarket',amount)
    collectNightSecret(pending)
    Object.assign(g.finance,pending.finance)
  }
  m.settled=true
  m.amount=amount
  return amount
}
