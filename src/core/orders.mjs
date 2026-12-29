import {recipes} from './config.mjs'

// 统一按整数帧判定交付和封袋边界。
export const hz=60
const packTicks=3*hz
export const groups={
  sanitation:{name:'周伯环卫早班',remindAt:50,opensAt:70,dueAt:82,dishes:[...'BBBBMMMM'],prep:['B','M']},
  flowers:{name:'阿岚花市摊主',remindAt:14,opensAt:34,dueAt:46,dishes:[...'EECCMM'],prep:['M']}
}

// 报告带日期和营业秒的错误。g 为店铺，detail 为错误原因。
export function fail(g,detail) { throw Error('第'+g.day+'天 '+g.tick/hz+'秒 '+detail) }

// 写入一次性提示。g 为店铺，kind 为事件名，data 为关联数据。
export function emit(g,kind,data={}) { g.events.push({kind,tick:g.tick,...data}) }

// 查出逐份缺口，重复菜号代表多份。g 为店铺，order 为目标票。
export function missing(g,order) {
  const available={...g.stock}, lack=[]
  for (const id of order.dishes) {
    if (!Object.hasOwn(available,id)) fail(g,'订单表 '+order.id+' 未挂牌菜号 '+id)
    if (available[id]===0) lack.push(id)
    else available[id]--
  }
  return lack
}

// 在首次失约的帧冻结缺口与同菜去向。g 为营业店铺，order 为过期票，channel 为渠道。
export function recordMiss(g,order,channel) {
  if (g.firstMiss!==null) return
  // 已开始封袋的票已经整单扣货，未及时递窗不能再按台面库存算一次缺口。
  const lack=channel==='delivery' && order.wasted?[]:missing(g,order)
  const items=[]
  for (const id of new Set(lack)) {
    const station=g.stations[recipes[id].station], bagIds=[]
    for (const trip of g.deliveries)
      if (trip.packedAt!==undefined && trip.dishes.includes(id)) bagIds.push(trip.id)
    const remaining=station.phase==='heat' && station.dish===id?(station.end-g.tick)/hz:null
    let count=0
    for (const dish of lack) if (dish===id) count++
    items.push({id,count,remaining,bagIds})
  }
  g.firstMiss={id:order.id,at:g.tick/hz,channel,items}
}

// 仅在整单齐备后扣货。g 为店铺，order 为待交付或封袋的票。
export function take(g,order) {
  const lack=missing(g,order)
  if (lack.length) {
    emit(g,'lack',{lack})
    return false
  }
  for (const id of order.dishes) {
    g.stock[id]--
    if (g.group && order!==g.group && ['booked','waiting'].includes(g.group.status) &&
        g.group.dishes.includes(id)) g.group.diverted.push(id)
  }
  return true
}

// 按票结算菜款及加价。g 为店铺，order 为已扣货的票，channel 为渠道，bonus 为额外收入。
export function receive(g,order,channel,bonus=0) {
  let paid=bonus
  for (const id of order.dishes) paid+=recipes[id].price
  if (order.freeItems) for (const id of order.freeItems) paid-=recipes[id].price
  order.servedAt=g.tick/hz
  order.paid=paid
  g.income+=paid
  g.salesByChannel[channel]+=paid
  emit(g,'serve',{order})
}

// 查询目标日可夹的蓝票。shop 为试摆店面，day 为目标营业日。
export function groupOffer(shop,day) {
  const source=day%2?'sanitation':'flowers'
  return shop.owned.includes('tier1') && shop.skipDays[source]!==day?source:null
}

// 建立独立的蓝票和两趟配送记录。shop 为确认店面，day 为目标营业日，eventId 为当日牌号。
export function channels(shop,day,eventId) {
  const group=shop.group===null?null:{...groups[shop.group],sourceId:shop.group,
    id:day+'-团',status:'booked',prepared:[],diverted:[]}
  const deliveries=shop.deliveryOpen?[
    {id:day+'-车1',name:'纺织巷',offerAt:40,acceptBy:46,opensAt:56,dueAt:64,dishes:['E','M'],status:'scheduled'},
    {id:day+'-车2',name:'河埠头',offerAt:82,acceptBy:88,opensAt:98,dueAt:106,dishes:[shop.fryer?'Y':'C','M'],status:'scheduled'}
  ]:[]
  if (eventId==='rain') for (const trip of deliveries) {
    trip.opensAt+=4
    trip.dueAt+=4
  }
  return {group,deliveries,delivery:null,bagFees:0,salesByChannel:{street:0,table:0,delivery:0,group:0}}
}

// 标记能否在过窗前封好。g 为营业中的店铺。
export function tooLateToPack(g) {
  return g.delivery?.status==='accepted' && g.tick+packTicks>=g.delivery.dueAt*hz
}

// 判断封袋是否占用堂食柜台。g 为店铺。
export function tableBlocked(g) {
  return g.delivery?.status==='packing' && !g.shop.owned.includes('tier2')
}

// 逐帧处理封好与过窗，整秒处理询价和团单。g 为营业中的店铺。
export function updateChannels(g) {
  const d=g.delivery
  if (d?.status==='packing' && g.tick===d.packEndTick) {
    d.packedAt=g.tick/hz
    d.status='packed'
  }
  if (g.tick%hz) return
  const now=g.tick/hz
  if (d && now===d.acceptBy && d.status==='offered') d.status='declined'
  if (d && now===d.dueAt && ['accepted','packing','packed'].includes(d.status)) {
    d.wasted=d.status!=='accepted'
    recordMiss(g,d,'delivery')
    d.status='missed'
    g.shop.stars=Math.max(0,g.shop.stars-1)
    emit(g,'leave',{order:d})
  }
  for (const trip of g.deliveries) if (now===trip.offerAt) {
    g.delivery=trip
    trip.status='offered'
    emit(g,'ring',{order:trip})
  }
  const b=g.group
  if (!b) return
  if (now===b.remindAt) emit(g,'clapper',{order:b})
  if (now===b.opensAt) b.status='waiting'
  if (now===b.dueAt && b.status==='waiting') {
    b.status='missed'
    b.lack=missing(g,b)
    recordMiss(g,b,'group')
    g.shop.skipDays[b.sourceId]=g.day+2
    emit(g,'leave',{order:b})
  }
}

// 交付整张蓝票。g 为店铺。
export function serveGroup(g) {
  const b=g.group
  if (!b) fail(g,'团单表 今日未夹蓝票')
  if (b.status!=='waiting' || !take(g,b)) return false
  b.status='delivered'
  b.lack=[]
  g.shop.hearts++
  g.earned++
  receive(g,b,'group',4)
  return true
}

// 接受或谢绝当前询价。g 为店铺，accept 表示接单，loose 表示同意现买散袋。
export function answer(g,accept,loose=false) {
  const d=g.delivery
  if (d?.status!=='offered') fail(g,'外卖表 当前无询价')
  if (!accept) { d.status='declined'; return }
  if (loose!==(g.shop.bag===0)) fail(g,'外卖表 '+d.id+' 散袋选择与库存不符')
  d.bagSource=loose?'loose':'stock'
  d.status='accepted'
}

// 整单开始封袋并当场结清耗材。g 为店铺，lined 表示是否加内衬。
export function pack(g,lined=false) {
  const d=g.delivery
  if (d?.status!=='accepted') fail(g,'外卖表 当前不可封袋')
  if (typeof lined!=='boolean' || (lined && !g.shop.liner)) fail(g,'外卖表 '+d.id+' 内衬选择无效')
  if (d.bagSource==='stock' && !g.shop.bag) fail(g,'外卖表 '+d.id+' 纸袋不足')
  if (!take(g,d)) return false
  if (d.bagSource==='loose') g.bagFees+=2
  else g.shop.bag--
  if (lined) g.shop.liner--
  d.lined=lined
  d.status='packing'
  d.packStart=g.tick/hz
  d.packEndTick=g.tick+packTicks
  emit(g,'pack',{order:d})
  return true
}

// 在骑手窗内递出，先用旧签，再结算本次评价。g 为店铺。
export function handoff(g) {
  const d=g.delivery, shop=g.shop
  if (!d) fail(g,'外卖表 当前无骑手单')
  if (d.status!=='packed' || g.tick<d.opensAt*hz || g.tick>=d.dueAt*hz) return false
  d.status='delivered'
  d.voucher=g.salesByChannel.delivery===0 && shop.vouchers.length>0 && shop.vouchers[0].availableDay<=g.day
  if (d.voucher) shop.vouchers.shift()
  receive(g,d,'delivery',2+(d.voucher?3:0))
  d.rating=g.tick-d.packEndTick<=(d.lined?10:6)*hz?'good':'normal'
  if (d.rating==='good') {
    shop.stars++
    if (shop.stars===3) {
      shop.stars=0
      shop.vouchers.push({availableDay:g.day+1})
    }
    emit(g,'starUp',{order:d})
  }
  return true
}
