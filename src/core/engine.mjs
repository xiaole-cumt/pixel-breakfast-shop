import {days, guests, recipes, upgrades} from './config.mjs'
import {newFinance,validateFinance,walletCash,accrueInterest} from './finance.mjs'
import {newHonors,validateHonors,syncHonors,claimHonor,petCalico,setJukebox} from './honors.mjs'
import {newSocial,validateSocial,drawFortune} from './social.mjs'
import {newDecor,validateDecor,buyDecor,equipDecor,setSlogan,collectDecorBonus} from './decor.mjs'
import {newFestival,validateFestival,settleFestival} from './festival.mjs'
import {newRush,validateRush,settleRush} from './rush.mjs'
import {newLab,validateLab,researchRecipe,toggleRecipe,fulfillSongRequest,collectDishSecrets} from './recipesLab.mjs'
import {goods,newShop,recipe,draft,preview,regulars,regularTicket,saleTag,validateShop} from './market.mjs'
import {ordinarySeed,eventTicket,forecast,validateEvent} from './events.mjs'
import {cameoAt,newCameos,validateCameos,serveCameo,completeCameo,createMiniGame,miniInput,advanceMiniGame} from './cameos.mjs'
import {hz,fail,emit,missing,recordMiss,take,receive,channels,updateChannels,tableBlocked,
  groups,serveGroup,answer,pack,handoff} from './orders.mjs'

export {hz,missing}
// 生成四菜计数器。无参数。
function counts() { return {B:0,M:0,E:0,C:0} }
// 生成空灶。无参数。
function idle() { return {phase:'idle', dish:null, end:null} }
// 生成当天街坊票和独立桌牌。day 是营业日，shop 是确认店面，event 是当日牌面与选择。
function schedule(day,shop,event) {
  if (day<=2) return days[day-1]
  const rows=[]
  for (const [i,row] of days[1].entries()) {
    let dishes=row.dishes
    if (shop.fryer && [16,62].includes(row.at)) dishes=['Y','M']
    if (shop.skillet && [32,70].includes(row.at)) dishes=regularTicket(shop,'岚').dishes
    const ticket=eventTicket({...row,id:day+'-'+(i+1),dishes:[...dishes],freeItems:[],bonus:0,extraTime:0},
      event.eventId,event.choice)
    if (ticket) rows.push(ticket)
  }
  for (const [tableId,enabled,visits] of [['甲',shop.table,[[24,'E'],[88,'C']]],['乙',shop.tableB,[[8,'B'],[100,'E']]]]) {
    if (enabled) for (const [at,dish] of visits)
      rows.push({id:day+'-'+tableId+at,at,table:true,tableId,dishes:[dish,'M']})
  }
  // 按到店时间排序。a、b 为两张排单记录。
  function byTime(a,b) { return a.at-b.at }
  return rows.sort(byTime)
}
// 初始化单日数据。day 是日序，shop 是确认店面，event 是当日计划，sale 是前晚已结红签。
function morning(day,shop,event,sale) {
  validateEvent(day,event,true)
  if (event.eventId==='rain' && event.choice==='steady' && shop.deliveryOpen)
    throw Error('春雨稳妥不可挂外卖牌')
  const stock=counts(), stations={basket:idle(),pan:idle(),pot:idle()}
  if (shop.fryer) { stock.Y=0; stations.fryer=idle() }
  if (shop.skillet) { stock.J=0; stations.skillet=idle() }
  const prep=shop.group===null?'B':groups[shop.group].prep[0]
  return {day,shop,tick:0,paused:false,stock,batches:{...stock},income:0,cost:0,
    ...channels(shop,day,event.eventId),batchLog:[],stations,orders:[],slots:[null,null,null,null],
    tableOrder:null,tableOrderB:null,schedule:schedule(day,shop,event),
    ...event,tomorrow:null,openingPlan:null,firstMiss:null,album:null,
    eligible:[],draft:null,sale,earned:0,
    servedZhou:false, prepared:false, flipped:false, prep}
}
// 创建全新店铺。seed 为首日无符号整数种子，无参使用平常日校准路线。
export function createGame(seed=ordinarySeed) {
  return {...morning(1,newShop(),{seed,eventId:'plain',choice:null},null), screen:'title', pages:[], upgrade:'none', pinned:false,
    boat:false, cameos:newCameos(), finance:newFinance(), festival:newFestival(), honors:newHonors(),
    social:newSocial(), decor:newDecor(), rush:newRush(), lab:newLab(), miniGame:null, events:[]}
}
// 导出已确认的晨前计划和历史账页。g 是尚未开门的店铺。
export function exportSave(g) {
  if (g.screen!=='prep' || g.day<2 || g.miniGame) fail(g,'存档仅限已确认的晨前计划')
  const {day,shop,pages,prep,upgrade,pinned,boat,seed,eventId,choice,sale,cameos}=g
  validateEvent(day,g,true)
  validateCameos(cameos)
  const {finance,festival,honors,social,decor,rush,lab}=g
  validateFestival(festival,day)
  validateFinance(finance,day)
  validateHonors(honors,day)
  validateSocial(social,day)
  validateDecor(decor,day)
  validateRush(rush,day)
  validateLab(lab,day)
  walletCash(g)
  // 未办理金融业务时保留第五版格式，使用钱庄后的第六版强制携带账户。
  const active=finance.ledger.length || finance.deposit || finance.debt || finance.cashAdjust
  return JSON.stringify({version:active?6:5,day,shop,pages,prep,upgrade,pinned,boat,seed,eventId,choice,sale,cameos,
    finance:active?finance:undefined,festival,honors,social,decor,rush,lab})
}
// 从旧账页、最近的金融流水和年兽匾额恢复可核实的进度。pages 为账页，finance 为账户，festival 为庙会记录。
function migrateHonors(pages,finance,festival) {
  const h=newHonors(), {stats}=h
  for (const page of pages) {
    stats.servedTotal+=page.served
    if (!finance.ledger.length) stats.maxWealth=Math.max(stats.maxWealth,page.balance+page.spent)
  }
  for (const row of finance.ledger) {
    if (row.amount<=0) continue
    if (row.kind==='cards') stats.doudizhuWins++
    if (row.kind==='mahjong') stats.mahjongWins++
    if (row.kind==='nian_battle') stats.festivalWins++
  }
  if (festival.plaque && !stats.festivalWins) stats.festivalWins=1
  return h
}
// 从存档重建晨前进度，不重放采购与音效。json 是导出的存档字符串。
export function restoreGame(json) {
  const save=JSON.parse(json)
  const {version,day,shop,pages,prep,upgrade,pinned,boat,seed,eventId,choice,sale}=save
  if (![2,3,4,5,6,7,8,9,10,11,12].includes(version) || !Number.isSafeInteger(day) || day<2 || !Array.isArray(pages) || pages.length!==day-1)
    throw Error('存档版本、日序或账页数量错误')
  if (!['B','M'].includes(prep) || !Object.hasOwn(upgrades,upgrade) ||
      typeof pinned!=='boolean' || typeof boat!=='boolean') throw Error('存档晨前计划错误')
  let balance=0
  for (const [index,page] of pages.entries()) {
    if (page.day!==index+1 || page.opening!==balance || !Number.isSafeInteger(page.net) ||
        !Number.isSafeInteger(page.spent) || page.spent<0 || page.balance!==balance+page.net-page.spent)
      throw Error('存档账页错误 第'+(index+1)+'天')
    balance=page.balance
  }
  if (version===2) {
    // 旧版四灶存档仅补入此版新字段，原有资产仍须逐项校验。
    const initial=newShop()
    for (const key of ['tableB','skillet','deliveryOpen','bag','liner','stars','vouchers','group','skipDays'])
      shop[key]=initial[key]
    shop.parts.skillet=null
  }
  validateShop(shop,day)
  if (shop.group!==null && !groups[shop.group].prep.includes(prep)) throw Error('存档团单预制错误')
  // 旧存档的已确认当天没有事件，不补抽，也不改变已结算的红签优惠。
  const event=version>=4?{seed,eventId,choice}:{seed:ordinarySeed,eventId:'plain',choice:null}
  const tag=version>=4?sale:shop.milkSale?'milk':null
  if ((tag!==null && tag!=='milk' && !Object.hasOwn(goods,tag)) || (tag==='milk')!==shop.milkSale)
    throw Error('存档红签错误 '+tag)
  if (event.eventId!=='plain' && event.eventId===pages.at(-1).eventId) throw Error('存档连续重复特殊牌')
  const cameos=version<5 && !Object.hasOwn(save,'cameos')?newCameos():save.cameos
  validateCameos(cameos)
  const finance=version<6 && !Object.hasOwn(save,'finance')?newFinance():save.finance
  validateFinance(finance,day)
  walletCash({pages,finance})
  // 钱庄上线时的第六版存档也可能尚无庙会进度。
  const festival=Object.hasOwn(save,'festival')?save.festival:newFestival()
  validateFestival(festival,day)
  const honors=Object.hasOwn(save,'honors')?save.honors:migrateHonors(pages,finance,festival)
  validateHonors(honors,day)
  // 只有缺少整个字段的旧档才初始化求签记录，已写入的空值或残缺记录必须报错。
  const social=Object.hasOwn(save,'social')?save.social:newSocial()
  validateSocial(social,day)
  const decor=Object.hasOwn(save,'decor')?save.decor:newDecor()
  validateDecor(decor,day)
  const rush=Object.hasOwn(save,'rush')?save.rush:newRush()
  validateRush(rush,day)
  const lab=Object.hasOwn(save,'lab')?save.lab:newLab()
  validateLab(lab,day)
  const g={...morning(day,shop,event,tag),screen:'prep',pages,prep,upgrade,pinned,boat,cameos,
    finance,festival,honors,social,decor,rush,lab,miniGame:null,events:[]}
  syncHonors(g,false)
  return g
}
// 按采购后账面余额预结次晨利息。g 为店铺，balance 为本晚最终余额。
function nextFinance(g,balance) {
  const finance={...g.finance}
  accrueInterest({day:g.day+1,pages:[{balance}],finance})
  return finance
}
// 校验已挂牌菜品库存。g 为店铺。
function check(g) {
  for (const id of Object.keys(g.batches)) if (!Number.isInteger(g.stock[id]) || g.stock[id]<0)
    fail(g,'库存表 '+id+' 非法数量 '+g.stock[id])
}
// 取得实际配方时长。g 为店铺，id 为菜号。
export function durations(g,id) {
  const times=[...recipe(g.shop,id).times]
  if (id==='M' && g.eventId==='cold' && g.choice!=='steady') times[0]+=2
  return times
}
// 记一批开工成本。g 为店铺，id 为菜号。
function charge(g,id) {
  const baskets=g.eventId!=='market'?0:g.choice==='bold'?4:g.choice==='steady'?1:0
  const discount=(id==='M' && g.shop.milkSale && g.batches.M===0) || (id==='B' && g.batches.B<baskets)
  g.batches[id]++
  const r=recipe(g.shop,id), cost=r.cost-Number(discount)
  g.cost+=cost
  g.batchLog.push({id,at:g.tick/hz,cost,yield:r.yield})
}
// 按现装配方预制并入台。g 为店铺，id 为包子或豆浆菜号。
function prepare(g,id) {
  charge(g,id)
  const count=recipe(g.shop,id).yield
  g.stock[id]+=count
  if (g.group && g.group.dishes.includes(id)) g.group.prepared.push(...Array(count).fill(id))
}
// 启动一段加热。g 为店铺，id 为菜号，side 从零开始计面。
function heat(g,id,side) {
  const span = durations(g,id)[side]*hz
  g.stations[recipes[id].station]={phase:'heat', dish:id, side, end:g.tick+span, span}
}
// 整批入台。g 为店铺，key 为工位号。
function collect(g,key) {
  const dish = g.stations[key].dish
  g.stock[dish]+=recipe(g.shop,dish).yield
  g.stations[key]=idle()
  emit(g,'collect',{dish})
}
// 完成到时工序。g 为店铺，key 是工位号，s 是当前工序。
function cooked(g,key,s) {
  s.end=null
  const part=g.shop.parts[key]
  if (durations(g,s.dish).length===2 && s.side===0) {
    if (part==='flipper' || part==='sealLid') {
      heat(g,s.dish,1)
      emit(g,key==='skillet'?'steamSplash':'flip')
      return
    }
    s.phase='flip'
    emit(g,key==='fryer'?'chopsticks':'spatula')
  } else {
    s.phase='ready'
    emit(g,key==='skillet'?'panReady':key+'Ready')
    if (part==='tap' || part==='autoLift') collect(g,key)
  }
}
// 释放街坊票夹或桌牌。g 为店铺，o 为已交付或已过期的小票。
function release(g,o) {
  if (o.tableId==='乙') g.tableOrderB=null
  else if (o.table) g.tableOrder=null
  else g.slots[o.slot]=null
}
// 返回到店前十二秒内应显示旧票的熟客。g 为当前店铺。
export function regularHint(g) {
  const guest=g.day===2 && g.pinned?'周':g.shop.regular
  if (g.screen!=='open' || guest===null) return null
  const remaining=regulars[guest].at*hz-g.tick
  return remaining>0 && remaining<=12*hz?guest:null
}
// 按既定优先顺序处理当前帧。g 是正在营业的店铺。
function resolve(g) {
  for (const [key,s] of Object.entries(g.stations))
    if (s.phase==='heat' && s.end===g.tick) cooked(g,key,s)
  updateChannels(g)
  if (g.tick%hz) return
  const now = g.tick/hz
  for (const o of [...g.slots,g.tableOrder,g.tableOrderB]) {
    if (o && o.expires===now) {
      recordMiss(g,o,o.table?'table':'street')
      o.status='left'
      release(g,o)
      emit(g,'leave',{order:o})
    }
  }
  if (now===84 && regularHint(g)==='周') emit(g,'sweep')
  const row = g.schedule[g.orders.length]
  if (row && row.at===now) {
    const slot=row.table?null:g.slots.indexOf(null)
    const tableKey=row.tableId==='乙'?'tableOrderB':'tableOrder'
    if (row.table?g[tableKey]!==null:slot<0) fail(g,'票位溢出 '+row.id)
    const patience=row.table?36:guests[row.guest].patience+(g.day>=3?row.extraTime:0)
    const o={...row,slot,status:'waiting',expires:now+patience}
    const cameo=cameoAt(g.day,row)
    if (cameo) o.cameo=cameo
    if (row.table) g[tableKey]=o
    else g.slots[slot]=o
    g.orders.push(o)
    if (g.eventId==='press' && now===32) emit(g,'shutter')
    if (g.day===2 && o.guest==='周') g.prepared=missing(g,o).length===0
    if (g.shop.regular===o.guest && regulars[o.guest].at===now) o.prepared=missing(g,o).length===0
  }
  if (now===150) settle(g)
}
// 推进整数帧。g 为店铺，frames 为帧数，暂停时不消耗营业时间。
export function advance(g,frames) {
  if (!Number.isSafeInteger(frames) || frames<0) fail(g,'时钟非法帧数 '+frames)
  check(g)
  if (g.miniGame) {
    const {phase}=g.miniGame
    advanceMiniGame(g.miniGame,frames)
    if (phase==='block' && g.miniGame.phase==='charge' && g.miniGame.status==='playing') emit(g,'timerBeep')
    return
  }
  if (g.paused) return
  for (let i=0;i<frames && g.screen==='open';i++) {
    g.tick++
    resolve(g)
  }
}
// 检查能否提前结算。g 为店铺。
export function canClose(g) {
  return g.screen==='open' && !g.paused && g.tick>=120*hz && !g.tableOrder && !g.tableOrderB && !g.slots.some(Boolean)
}
// 生成唯一账页并清空灶台。g 为店铺。
function settle(g) {
  if (g.pages.length!==g.day-1) fail(g,'账页重复结账')
  if (!canClose(g)) fail(g,'账页尚不可结算')
  let pending=0, served=0
  for (const s of Object.values(g.stations)) if (s.phase!=='idle') pending++
  for (const o of g.orders) if (o.status==='served') served++
  let left=g.orders.length-served
  const waste=[]
  for (const d of g.deliveries) {
    if (d.status==='delivered') served++
    if (d.status==='missed') left++
    if (d.wasted) waste.push(d.id)
  }
  if (g.group?.status==='delivered') served++
  if (g.group?.status==='missed') left++
  const opening = g.day===1?0:g.pages.at(-1).balance
  const upkeep=!served?0:g.shop.owned.includes('tier2')?5:g.shop.owned.includes('tier1')?2:0
  const net = g.income-g.cost-g.bagFees-upkeep
  g.pages.push({day:g.day,opening,income:g.income,cost:g.cost,net,spent:0,balance:opening+net,
    served,left,pending,stock:{...g.stock},batches:{...g.batches}})
  if (g.day>=3) Object.assign(g.pages.at(-1),{upkeep,earned:g.earned,bagFees:g.bagFees,waste,
    seed:g.seed,eventId:g.eventId,choice:g.choice,sale:g.sale,firstMiss:g.firstMiss,
    salesByChannel:{...g.salesByChannel},batchLog:g.batchLog,deliveries:g.deliveries,group:g.group})
  for (const id of Object.keys(g.stock)) g.stock[id]=0
  for (const key of Object.keys(g.stations)) g.stations[key]=idle()
  g.screen='ledger'
  syncHonors(g)
  emit(g,'close')
}
// 统计整单并在口碑赏结算时同步荣誉。g 为店铺，order 为已交付的街坊、堂食、外卖或团单。
function recordDelivery(g,order) {
  g.honors.stats.servedTotal++
  collectDishSecrets(g,order.dishes)
  return true
}
// 只按唯一票号交付。g 为店铺，id 为订单编号。
function deliver(g,id) {
  let order
  for (const o of g.orders) if (o.id===id) order=o
  if (!order) fail(g,'订单表未知编号 '+id)
  if (order.status!=='waiting' || (order.table && tableBlocked(g)) || !take(g,order)) return false
  order.status='served'
  release(g,order)
  if (g.day>=2 && regulars[order.guest]?.at===order.at) g.eligible.push(order.guest)
  if (order.prepared) { g.shop.hearts++; g.earned++ }
  if (order.freeItems?.length) { g.shop.hearts++; g.earned++ }
  if (order.guest==='周') {
    g.servedZhou=true
    if (g.day===2) g.boat=g.pinned && g.prepared
  }
  receive(g,order,order.table?'table':'street',order.bonus)
  if (order.cameo) {
    const {line,unlocked}=serveCameo(g.cameos,order.cameo)
    order.cameoLine=line
    if (unlocked) emit(g,'cameoUnlock',{story:unlocked})
  }
  return recordDelivery(g,order)
}
// 丢弃本日结果，从开门前的店面重建同一早晨。g 为账本或合照页的店铺。
export function replayDay(g) {
  if (g.miniGame || g.day<3 || !['ledger','album'].includes(g.screen) || g.pages.length!==g.day || !g.openingPlan)
    fail(g,'当前不可重玩今天')
  const {shop,sale,prep,seed,eventId,choice,cameos,finance,festival,honors,social,decor,rush,lab}=g.openingPlan
  const fresh=morning(g.day,shop,{seed,eventId,choice},sale)
  g.pages.pop()
  Object.assign(g,fresh,{screen:'prep',prep,cameos,finance,festival,honors,social,decor,rush,lab,events:[]})
}
// 处理奇遇弹窗操作。g 为店铺，action 为指令，arg 为剧情编号或含 action、arg 的玩法输入。
function cameoAction(g,action,arg) {
  const m=g.miniGame, c=g.cameos
  if (!m) {
    if (action==='startCameo') {
      if (!['ledger','review','album','evening'].includes(g.screen) || !c.pendingQueue.length ||
          (arg!==undefined && arg!==c.pendingQueue[0])) fail(g,'不可开始非队首奇遇')
      return g.miniGame=createMiniGame(c.pendingQueue[0])
    }
    if (action==='replayCameo') {
      if ((!g.paused && !['title','prep'].includes(g.screen)) || !c.completed.includes(arg))
        fail(g,'只可在图鉴重玩已通关奇遇')
      return g.miniGame=createMiniGame(arg)
    }
    fail(g,'尚未开始奇遇 '+action)
  }
  if (action==='cameoInput') {
    if (typeof arg?.action!=='string') fail(g,'奇遇输入缺少动作')
    const hit=miniInput(m,arg.action,arg.arg)
    if (hit) {
      if (arg.action==='transform') emit(g,'henshin')
      if (arg.action==='wave') emit(g,'actionWave')
      if (arg.action==='block' || arg.action==='beam') emit(g,arg.action)
      if (arg.action==='hold' && arg.arg) emit(g,'copter')
    }
    return hit
  }
  if (action==='retryCameo' && m.status==='lost') return g.miniGame=createMiniGame(m.id)
  if (action==='exitCameo') { g.miniGame=null; return }
  if (action==='completeCameo') {
    if (arg!==undefined && arg!==m.id) fail(g,'奇遇编号不符')
    const reward=completeCameo(c,m)
    g.miniGame=null
    syncHonors(g)
    return reward
  }
  fail(g,'奇遇中禁止 '+action)
}
// 处理玩家指令。g 是店铺，action 是动作，arg 是菜号、票号、工位、秘方编号、装潢或其他选项、荣誉编号、曲目、庙会或厨王赛终局。
export function act(g,action,arg) {
  check(g)
  if (g.miniGame || ['startCameo','replayCameo','cameoInput','retryCameo','exitCameo','completeCameo'].includes(action))
    return cameoAction(g,action,arg)
  if (action==='claimHonor') return claimHonor(g,arg)
  if (action==='drawFortune') return drawFortune(g)
  if (action==='researchRecipe') return researchRecipe(g,arg)
  if (action==='toggleRecipe') return toggleRecipe(g,arg)
  if (action==='fulfillSong') return fulfillSongRequest(g)
  if (action==='buyDecor') return buyDecor(g,arg)
  if (action==='equipDecor') return equipDecor(g,arg)
  if (action==='setSlogan') return setSlogan(g,arg)
  if (action==='petCat') return petCalico(g)
  if (action==='setTrack') return setJukebox(g,arg)
  if (action==='settleRush') return settleRush(g,arg)
  if (action==='settleFestival') {
    const amount=settleFestival(g,arg)
    if (arg.kind==='nian_battle' && amount>0) g.honors.stats.festivalWins++
    syncHonors(g)
    return amount
  }
  if (action==='replayDay') return replayDay(g)
  if (action==='close' && g.pages.length===g.day) fail(g,'账页重复结账')
  switch (g.screen) {
    case 'title':
      if (action==='toggleFestival') {
        g.festival.enabled=!g.festival.enabled
        return g.festival.enabled
      }
      if (action==='begin') { g.cameos.introSeen=true; g.screen='prep'; emit(g,'door'); return }
      break
    case 'prep':
      if (action==='choose' && ['B','M'].includes(arg)) {
        if (g.group && !g.group.prep.includes(arg)) fail(g,'团单表 预制菜无效 '+arg)
        g.prep=arg
        return
      }
      if (action==='open') {
        if (g.group && !g.group.prep.includes(g.prep)) fail(g,'团单表 预制菜无效 '+g.prep)
        // 快照取自招财入账前，入账成功后再提交，重玩时可原样恢复晨前余额与挂牌状态。
        let openingPlan=null
        if (g.day>=3) {
          validateEvent(g.day,g,true)
          const {shop,sale,prep,seed,eventId,choice,cameos,finance,festival,honors,social,decor,rush,lab}=g
          openingPlan=structuredClone({shop,sale,prep,seed,eventId,choice,cameos,finance,festival,honors,social,decor,rush,lab})
        }
        collectDecorBonus(g)
        g.openingPlan=openingPlan
        prepare(g,g.prep)
        if (g.shop.extra!==null) {
          prepare(g,g.shop.extra)
          if (!g.shop.free) g.shop.tray=false
          g.shop.extra=null
          g.shop.free=false
        }
        g.screen='open'
        if (g.eventId==='rain' || g.eventId==='cold') emit(g,g.eventId)
        resolve(g)
        return
      }
      break
    case 'open': {
      if (action==='resume' && g.paused) { g.paused=false; return }
      if (g.paused) fail(g,'暂停中禁止 '+action)
      if (action==='pause') { g.paused=true; return }
      if (action==='close') return settle(g)
      if (action==='deliver') return deliver(g,arg)
      if (action==='accept') return answer(g,true,arg)
      if (action==='decline') return answer(g,false)
      if (action==='pack') return pack(g,arg)
      if (action==='handoff') return handoff(g) && recordDelivery(g,g.delivery)
      if (action==='serveGroup') return serveGroup(g) && recordDelivery(g,g.group)
      if (action==='start') {
        if (!Object.hasOwn(g.stock,arg)) fail(g,'菜谱表未知菜号或未挂牌 '+arg)
        const key=recipes[arg].station
        if (g.stations[key].phase!=='idle') fail(g,'工位占用 '+key)
        charge(g,arg)
        heat(g,arg,0)
        emit(g,key==='skillet'?'panStart':key+'Start',{dish:arg})
        return
      }
      if (action==='flip' || action==='collect') {
        if (!Object.hasOwn(g.stations,arg)) fail(g,'未知工位 '+arg)
        const s=g.stations[arg]
        if (action==='flip' && s.phase==='flip') {
          heat(g,s.dish,1)
          g.flipped=true
          emit(g,arg==='skillet'?'steamSplash':arg==='fryer'?'chopsticks':'flip')
          return
        }
        if (action==='collect' && s.phase==='ready') return collect(g,arg)
        fail(g,'工位 '+arg+' 阶段 '+s.phase+' 不接受 '+action)
      }
      break
    }
    case 'ledger':
      if (action==='next') {
        if (g.day===1) g.screen=g.servedZhou?'story':'shop'
        else if (g.day===2) {
          g.screen='review'
          if (g.boat) emit(g,'gift')
        } else if (g.day===7) {
          planEvening(g)
          let served=0
          for (const page of g.pages) served+=page.served
          g.album={served,balance:g.pages.at(-1).balance,boat:g.boat,hearts:g.shop.hearts}
          g.screen='album'
          emit(g,'photo')
        } else enterEvening(g)
        // 返回待演剧情供界面弹窗，未开始的剧情保留到下一晚。
        return g.cameos.pendingQueue[0]
      }
      break
    case 'story':
      if (action==='pin' && typeof arg==='boolean') { g.pinned=arg; g.screen='shop'; return }
      break
    case 'shop':
      if (action==='buy' && Object.hasOwn(upgrades,arg)) {
        const page=g.pages[0], cost=upgrades[arg].cost
        if (cost>0 && walletCash(g)<cost) fail(g,'升级表余额不足 '+arg)
        const finance=nextFinance(g,page.balance-cost)
        page.spent=cost
        page.balance-=cost
        g.upgrade=arg
        if (arg!=='none') {
          g.shop.owned.push(arg)
          g.shop.parts[arg==='iron'?'pan':'pot']=arg
        }
        Object.assign(g,morning(2,g.shop,{...forecast(g.day,g.seed,g.eventId),choice:null},null),{screen:'prep',finance})
        syncHonors(g)
        return
      }
      break
    case 'review':
      if (action==='reset') { Object.assign(g,createGame()); return }
      if (action==='next') return enterEvening(g)
      break
    case 'album':
      if (action==='reset') { Object.assign(g,createGame()); return }
      if (action==='next') return enterEvening(g)
      // 合照与早市共用同一份草稿，允许旧版调用直接确认已填好的采购。
    case 'evening':
      if (action==='chooseEvent') {
        validateEvent(g.day+1,{...g.tomorrow,choice:arg},true)
        g.draft.choice=arg
        return
      }
      if (action==='confirm') {
        const {shop,event,spent,balance,purchases}=preview(g)
        validateEvent(g.day+1,event,true)
        if (spent>0 && spent>walletCash(g)) fail(g,'采购表余额不足')
        const next=morning(g.day+1,shop,event,g.sale)
        const finance=nextFinance(g,balance)
        Object.assign(g.pages.at(-1),{spent,balance,purchases})
        const expanded=g.draft.expand
        Object.assign(g,next,{screen:'prep',finance})
        syncHonors(g)
        if (expanded) emit(g,'hammer')
        return
      }
      break
  }
  fail(g,g.screen+' 非法操作 '+action+' '+arg)
}
// 结账后一次生成试摆草稿、明日预告和当晚红签。g 为店铺。
function planEvening(g) {
  g.draft=draft(g.shop)
  g.tomorrow=forecast(g.day,g.seed,g.eventId)
  g.sale=saleTag(g)
}
// 进入早市并翻牌。g 为账本、回顾或合照页的店铺。
function enterEvening(g) {
  if (g.screen!=='album') planEvening(g)
  g.screen='evening'
  emit(g,'saleTag')
  if (g.day>=3) emit(g,'eventCard')
}
