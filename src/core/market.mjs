import {recipes,upgrades} from './config.mjs'
import {groupOffer,groups} from './orders.mjs'
import {validateEvent} from './events.mjs'

export const goods={
  tier1:{name:'沿墙堂食',cost:48},
  tier2:{name:'双开间',cost:108},
  fryer:{name:'油条炸锅',cost:36},
  fastLid:{name:'快汽盖',cost:20,station:'basket',effect:'6 秒出 2 只',times:[6]},
  doubleBasket:{name:'双层笼',cost:28,station:'basket',effect:'11 秒出 4 只 · 4 文',times:[11],yield:4,batchCost:4},
  iron:{...upgrades.iron,station:'pan',effect:'第一面快 1 秒'},
  flipper:{name:'翻板',cost:32,station:'pan',effect:'自动翻 · 第二面慢 1 秒'},
  tap:{...upgrades.tap,station:'pot',effect:'6 秒自动收 2 杯'},
  bigPot:{name:'大肚锅',cost:26,station:'pot',effect:'9 秒手收 4 杯 · 4 文',times:[9],yield:4,batchCost:4},
  wideRack:{name:'宽油篦',cost:22,station:'fryer',effect:'4 + 4 秒出 3 根 · 4 文',times:[4,4],yield:3,batchCost:4},
  autoLift:{name:'定时提篮',cost:26,station:'fryer',effect:'3 秒抖筷 · 3 秒自动收'},
  skillet:{name:'生煎锅',cost:40},
  spout:{name:'细嘴壶',cost:20,station:'skillet',effect:'5 秒手动淋水，3 秒揭盖',times:[5,3]},
  sealLid:{name:'水封盖',cost:28,station:'skillet',effect:'6 秒自动淋水，5 秒揭盖',times:[6,5]},
  bag:{name:'牛皮纸袋',cost:2,quantity:2,cap:4},
  liner:{name:'油纸内衬',cost:2,quantity:1,cap:2},
  tray:{name:'加备竹匾',cost:3}
}
export const regulars={周:{at:96,dishes:['B','M']},岚:{at:32,dishes:['E','M']}}
export const stations={basket:'蒸笼',pan:'饼铛',pot:'豆浆锅',fryer:'炸锅',skillet:'生煎锅'}
const pans=['fryer','skillet'], supplies=['bag','liner'], tiers=['tier1','tier2']

// 取出实装菜单上的旧票。shop 为试摆店面，guest 为熟客号。
export function regularTicket(shop,guest) {
  if (!Object.hasOwn(regulars,guest)) throw Error('熟客表 未知画像 '+guest)
  const ticket=regulars[guest]
  return guest==='岚' && shop.skillet?{at:ticket.at,dishes:['J','M']}:ticket
}

// 建立店面、库存及下一早的安排。无参数。
export function newShop() {
  return {owned:[],parts:{basket:null,pan:null,pot:null,fryer:null,skillet:null},table:false,fryer:false,
    tableB:false,skillet:false,deliveryOpen:false,bag:0,liner:0,stars:0,vouchers:[],
    group:null,skipDays:{sanitation:null,flowers:null},
    hearts:0,tray:false,extra:null,free:false,regular:null,milkSale:false}
}

// 从原装配方计算实装后的工序、批价与产量。shop 是店面，id 为菜号。
export function recipe(shop,id) {
  if (!Object.hasOwn(recipes,id)) throw Error('菜谱表 未知菜号 '+id)
  const base=recipes[id], part=shop.parts[base.station]
  if (part===null) return base
  const item=goods[part]
  if (item?.station!==base.station) throw Error('改件表 错装 '+part)
  const r={...base}
  if (item.times) r.times=item.times
  if (item.yield) { r.yield=item.yield; r.cost=item.batchCost }
  if (part==='iron') r.times=[base.times[0]-1,base.times[1]]
  if (part==='flipper') r.times=[base.times[0],base.times[1]+1]
  return r
}

// 按当晚已拥有的店面抽签，试摆不改变签池。g 是刚结账的店铺。
export function saleTag(g) {
  const {owned,tray,fryer,skillet}=g.shop, pool=[]
  const dining=owned.includes('tier1'), full=!dining || (!owned.includes('tier2') && (fryer || skillet))
  for (const [id,item] of Object.entries(goods)) {
    if (tiers.includes(id) || owned.includes(id) || (id==='tray' && tray)) continue
    if (pans.includes(id) && full) continue
    if (pans.includes(item.station) && !owned.includes(item.station)) continue
    if (supplies.includes(id) && (!dining || g.shop[id]+item.quantity>item.cap)) continue
    pool.push(id)
  }
  // 兼容旧版集齐铁器、已备竹匾且尚未经营外卖的单锅店，保留首锅豆浆签。
  if (tray && !owned.includes('tier2') && !owned.includes('skillet') && !g.shop.deliveryOpen &&
      !g.shop.bag && !g.shop.liner && pool.join(',')==='skillet,bag,liner') return 'milk'
  // 日步长与当前所有可能的签池大小互质，避免取模后只轮到部分商品。
  const seed=(Math.imul(g.day,1664513)+1013904223)>>>0
  return pool.length?pool[seed%pool.length]:'milk'
}

// 计算单件当晚售价。id 为商品号，sale 为红签号。
export function price(id,sale) {
  if (!Object.hasOwn(goods,id)) throw Error('商品表 未知商品 '+id)
  return goods[id].cost-(sale===id && !tiers.includes(id)?(id==='tray' || supplies.includes(id)?1:6):0)
}

// 生成未采购的晚间草稿。shop 为当前店面。
export function draft(shop) {
  return {expand:false,smith:null,buyTray:false,parts:{...shop.parts},table:shop.table,
    fryer:shop.fryer,regular:null,extra:null,free:false,tableB:shop.tableB,skillet:shop.skillet,
    deliveryOpen:shop.deliveryOpen,buyBags:0,buyLiners:0,group:null,choice:null}
}

// 校验永久资产和次日安排。shop 是待启用店面，day 为目标营业日。
export function validateShop(shop,day) {
  const {owned,parts,regular,extra,hearts}=shop
  if (!Array.isArray(owned) || new Set(owned).size!==owned.length) throw Error('资产表 重复或无效')
  for (const id of owned) {
    if (!Object.hasOwn(goods,id) || id==='tray' || supplies.includes(id)) throw Error('资产表 未知铁器或店面 '+id)
    const key=goods[id].station
    if (pans.includes(key) && !owned.includes(key)) throw Error('资产表 缺少'+stations[key])
  }
  const double=owned.includes('tier2')
  if (!owned.includes('tier1') && (shop.table || double || owned.includes('fryer') || owned.includes('skillet') ||
      shop.deliveryOpen || shop.bag || shop.liner || shop.stars || shop.vouchers.length)) throw Error('店面表 未扩建')
  if (shop.tableB && !double) throw Error('店面表 乙桌需双开间')
  for (const key of pans) if (shop[key] && !owned.includes(key)) throw Error('店面表 未购'+stations[key])
  if (shop.fryer && shop.skillet && !double) throw Error('店面表 新锅位不足')
  if (Object.keys(parts).length!==Object.keys(stations).length) throw Error('改件表 工位数错误')
  for (const key of Object.keys(stations)) {
    const id=parts[key]
    if (id!==null && (!owned.includes(id) || goods[id].station!==key)) throw Error('改件表 未购或错装 '+id)
  }
  if (!Number.isSafeInteger(hearts) || hearts<0 || (regular!==null && !Object.hasOwn(regulars,regular)))
    throw Error('熟客表 人情或旧票错误')
  if (![null,'B','M'].includes(extra)) throw Error('竹匾表 菜号无效')
  if (shop.free && !extra || extra && !shop.free && !shop.tray) throw Error('竹匾表 预制与来源不符')
  for (const key of ['tray','free','fryer','table','tableB','skillet','deliveryOpen','milkSale']) if (typeof shop[key]!=='boolean')
    throw Error('店面表 标记无效 '+key)
  for (const key of supplies) if (!Number.isInteger(shop[key]) || shop[key]<0 || shop[key]>goods[key].cap)
    throw Error('耗材表 库存越界 '+key)
  if (![0,1,2].includes(shop.stars) || !Array.isArray(shop.vouchers)) throw Error('外卖表 好评或签无效')
  let previous=4
  for (const {availableDay} of shop.vouchers) {
    if (!Number.isSafeInteger(availableDay) || availableDay<previous || availableDay>day) throw Error('外卖表 回头客签日期无效')
    previous=availableDay
  }
  for (const source of Object.keys(groups)) {
    const skip=shop.skipDays[source]
    if (skip!==null && (!Number.isSafeInteger(skip) || skip<5 || skip>day+1 ||
        skip%2!==Number(source==='sanitation'))) throw Error('团单表 跳日无效 '+source)
  }
  if (shop.group!==null && shop.group!==groupOffer(shop,day)) throw Error('团单表 无此询单 '+shop.group)
}

// 统一验证试摆并生成独立的明早店面和账单。g 为店铺，plan 为待确认草稿。
export function preview(g,plan=g.draft) {
  if (!['evening','album'].includes(g.screen) || g.pages.length!==g.day) throw Error('当前不能试摆')
  const event={...g.tomorrow,choice:plan.choice}
  validateEvent(g.day+1,event,false)
  const {expand,smith,buyTray,free,extra,regular,parts,table,fryer}=plan
  for (const flag of [expand,buyTray,free]) if (typeof flag!=='boolean') throw Error('采购表 标记无效')
  const {tableB,skillet,deliveryOpen,group,buyBags,buyLiners}=plan
  const shop={...structuredClone(g.shop),parts:{...parts},table,fryer,regular,extra,free,milkSale:g.sale==='milk',
    tableB,skillet,deliveryOpen,group}
  if (event.eventId==='rain' && event.choice==='steady') shop.deliveryOpen=false
  const cart=[]
  if (expand) {
    if (shop.owned.includes('tier2')) throw Error('店面表 已是双开间')
    cart.push(shop.owned.includes('tier1')?'tier2':'tier1')
  }
  if (smith!==null) {
    if (!Object.hasOwn(goods,smith) || (!pans.includes(smith) && !goods[smith].station)) throw Error('铁匠表 商品无效 '+smith)
    if (pans.includes(smith) && !expand && !shop.owned.includes('tier2') &&
        (smith==='fryer'?skillet:fryer)) throw Error('店面表 新锅位不足')
    cart.push(smith)
  }
  for (const [id,n] of [['bag',buyBags],['liner',buyLiners]]) {
    if (!Number.isSafeInteger(n) || n<0 || n>goods[id].cap) throw Error('耗材表 采购数量无效 '+id)
    shop[id]+=n*goods[id].quantity
    for (let i=0;i<n;i++) cart.push(id)
  }
  if (buyTray) {
    if (shop.tray || free) throw Error('竹匾表 不可重复购买或叠加兑换')
    cart.push('tray')
    shop.tray=true
  }
  if (free) {
    if (shop.hearts<2 || !extra) throw Error('竹匾表 人情不足或未指定菜品')
    shop.hearts-=2
  } else if (extra && !shop.tray) throw Error('竹匾表 尚无竹匾')
  if (regular!==null && !g.eligible.includes(regular)) throw Error('熟客表 无资格夹票 '+regular)
  let spent=0
  const purchases=[]
  for (const id of cart) {
    if (id!=='tray' && !supplies.includes(id)) shop.owned.push(id)
    const paid=price(id,purchases.length && purchases.at(-1).id===id?null:g.sale)
    purchases.push({id,paid})
    spent+=paid
  }
  // 订筐是独立采购，不参加商品红签，次晨仅按实开笼数让利。
  if (event.eventId==='market' && event.choice==='bold') {
    purchases.push({id:'crate',paid:2})
    spent+=2
  }
  validateShop(shop,g.day+1)
  const balance=g.pages.at(-1).balance-spent
  return {shop,event,cart,purchases,spent,balance,affordable:spent===0 || balance>=0,offer:groupOffer(shop,g.day+1)}
}
