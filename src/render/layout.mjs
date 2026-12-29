import {canClose,missing,hz} from '../core/engine.mjs'
import {guests,recipes} from '../core/config.mjs'
import {visitors} from '../core/cameos.mjs'
import {tableBlocked,tooLateToPack} from '../core/orders.mjs'
import {nightGuests,nightRecipes} from '../core/nightMarket.mjs'
import {rushRecipes} from '../core/rush.mjs'

export const width=480, height=270
export const tableSign=[12,32,108,32], tableSignB=[128,28,108,32]
export const blueSign=[244,28,108,32], riderSign=[360,28,108,32]
export const riderMain=[360,28,72,32], riderSide=[432,28,36,32]

// 让绘图和点击共用已挂牌的工位布局。g 为当前店铺。
export function stoves(g) {
  const keys=Object.keys(g.stations), areas={}
  if (keys.length<3 || keys.length>5) throw Error('灶台数异常 '+keys.length)
  const w=width/keys.length
  for (const [i,key] of keys.entries()) areas[key]=[i*w,104,w,110]
  return areas
}
export const shutter=[164,154,152,36]
export const titleSound=[[124,224,65,36],[194,224,65,36]]
export const festivalSwitch=[18,224,101,36], festivalGate=[371,224,91,36]
export const nightGate=[264,224,102,36]
export const nightTickets=[[6,47,152,63],[164,47,152,63],[322,47,152,63]]
export const nightStoves={grill:[5,135,150,91],soup:[159,135,150,91],tofu:[313,135,162,91]}
export const nightClose=[413,5,62,38]
export const rushSeats=[[8,61,150,81],[165,61,150,81],[322,61,150,81]]
export const rushStoves=[[8,153,112,109],[125,153,112,109],[242,153,112,109],[359,153,112,109]]
export const rushFinish=[411,10,61,38]
export const rushKeys=Object.values(rushRecipes).map(stationKey)

// 提取数字键按菜单顺序对应的灶台编号。recipe 为快手菜配方。
function stationKey(recipe) { return recipe.station }

// 让评委席和读屏按钮使用同一人名。id 为街坊或奇遇熟客编号。
export function rushJudgeName(id) {
  return Object.hasOwn(visitors,id)?visitors[id].name:guests[id].name
}

// 返回当前工序的提示语。s 为厨王赛单个灶台状态。
export function rushPrompt(s) {
  switch (s.phase) {
    case 'idle': return '开做'
    case 'heat': return '加热中'
    case 'flip': return s.dish==='Y'?'抖筷':'翻面'
    case 'ready': return '收餐'
    default: throw Error('厨王赛灶台阶段异常 '+s.phase)
  }
}

// 以席位交付、以灶台操作，整局保留四个灶台按钮的键盘焦点。m 为当前厨王赛。
export function rushControls(m) {
  if (m.phase==='done') return []
  const list=[]
  for (const order of m.slots) if (order) {
    let label=rushJudgeName(order.guest)
    for (const dish of order.dishes) label+=' '+rushRecipes[dish].name
    label+=missing(m,order).length?' 缺货':' 可交付'
    list.push({rect:rushSeats[order.slot],action:'deliver',arg:order.slot,label})
  }
  for (const [i,key] of rushKeys.entries()) {
    const s=m.stations[key]
    const label=(i+1)+' '+rushRecipes[s.dish].name+' 库存 '+m.stock[s.dish]+' '+rushPrompt(s)
    list.push({rect:rushStoves[i],action:'cook',arg:key,label})
  }
  list.push({rect:rushFinish,action:'finish',label:'提前收锣（Esc）'})
  return list
}

// 将空闲木桶的两把勺子分到左右半区。dish 为甜或咸豆腐脑的菜号。
export function ladleArea(dish) {
  const [x,y,w,h]=nightStoves.tofu
  if (dish!=='TS' && dish!=='TX') throw Error('未知豆腐脑口味 '+dish)
  return [dish==='TS'?x:x+w/2,y,w/2,h]
}

// 判断票夹能否交付及是否只能给反口味。m 为本局夜市，dish 为点单菜号。
export function nightAvailability(m,dish) {
  if (m.stock[dish]) return '交付'
  if (dish==='TS' && m.stock.TX) return '给咸'
  if (dish==='TX' && m.stock.TS) return '给甜'
  return '待做'
}

// 只为本帧允许的操作挂按钮，交付始终绑定票号。m 为本局夜市。
export function nightControls(m) {
  const list=[]
  if (m.phase==='done') return list
  for (const o of m.slots) if (o) {
    const label=nightGuests[o.guest].name+' · '+nightRecipes[o.dish].name+' · '+nightAvailability(m,o.dish)
    list.push({rect:nightTickets[o.slot],action:'deliver',arg:o.id,label})
  }
  for (const [key,s] of Object.entries(m.stations)) {
    const rect=nightStoves[key]
    switch (s.phase) {
      case 'idle':
        for (const [arg,recipe] of Object.entries(nightRecipes)) if (recipe.station===key)
          list.push({rect:key==='tofu'?ladleArea(arg):rect,action:'start',arg,label:'制作'+recipe.name})
        break
      case 'heat': break
      case 'flip': list.push({rect,action:'flip',arg:key,label:'撒孜然'}); break
      case 'ready': list.push({rect,action:'collect',arg:key,label:'收餐 '+nightRecipes[s.dish].name}); break
      default: throw Error('夜市工位阶段异常 '+s.phase)
    }
  }
  list.push({rect:nightClose,action:'close',label:'提前收摊'})
  return list
}
export const bookSound=[[374,222,32,40],[408,222,32,40]]
export const pause=[442,222,34,40], close=riderSign
export const skipGuide=[396,23,78,32]

// 让猫与触摸区共用位置，开桌或挂旧票后挪到上窗框。g 为当前店铺。
export function catArea(g) {
  if (g.screen==='title') return [377,151,63,60]
  return g.shop.table || (g.day===2 && g.pinned)?[89,0,32,32]:[10,28,36,32]
}

// 返回固定票位的矩形。slot 为从零开始的票夹序号。
export function ticket(slot) {
  if (!Number.isInteger(slot) || slot<0 || slot>3) throw Error('票位越界 '+slot)
  return [12+116*slot,65,108,38]
}
// 统一小票和读屏使用的来客全名。order 为非堂食订单。
export function customerName(order) {
  return order.cameo?visitors[order.cameo].name:guests[order.guest].name
}

// 生成热区。g 为店铺，sound 为音频控制器，lined 表示是否加衬，guide 为当前教学提示。
export function controls(g,sound,lined=false,guide=null) {
  const list=[]
  // 添加可操作的矩形。rect 为坐标与宽高，label 为读屏文案，action 和 arg 为指令及参数。
  function add(rect,label,action,arg) {
    if (guide?.rect && !['pause','skipTutorial','toggle','petCat'].includes(action) &&
        (action!==guide.action || arg!==guide.arg)) return
    const [x,y,w,h]=rect
    if (w<32 || h<32 || x<0 || y<0 || x+w>width || y+h>height)
      throw Error('第'+g.day+'天 '+g.tick/hz+'秒 热区越界 '+label)
    list.push({rect,label,action,arg})
  }
  if (g.paused || !['title','open'].includes(g.screen)) return list
  const tiles=g.screen==='title'?titleSound:bookSound
  if (g.screen==='title') {
    add(shutter,'拉开卷帘门','begin')
    // 六块街坊招牌与下方音量、节庆按钮错开，右侧留给三花猫。
    add([4,190,59,32],'老街茶室','parlor','lobby')
    add([66,190,57,32],'奇遇图鉴','gallery')
    add([126,190,53,32],'装潢铺','decor')
    add([182,190,59,32],'老街钱庄','parlor','bank')
    const count=g.honors.unlocked.length-g.honors.claimed.length
    add([244,190,65,32],'荣誉墙'+(count?'，'+count+' 项待领':''),'honors')
    add([313,190,60,32],'🔥 厨王赛','rush')
    add(festivalSwitch,'过大年：'+(g.festival.enabled?'开':'关'),'toggleFestival')
    add(nightGate,'🌙 深夜宵夜','night')
    if (g.festival.enabled) add(festivalGate,'新春庙会','festival')
  }
  add(catArea(g),'摸摸三花猫','petCat')
  add(tiles[0],'音乐'+(sound.music?'开':'关'),'toggle','music')
  add(tiles[1],'音效'+(sound.effects?'开':'关'),'toggle','effects')
  if (g.screen==='title') return list
  if (guide && guide.step!=='done') add(skipGuide,'跳过引导','skipTutorial')
  add(pause,'暂停 / 配方','pause')
  if (canClose(g)) add(close,'提前收摊','close')
  for (const o of [...g.slots,g.tableOrder,g.tableOrderB]) if (o) {
    if (o.table && tableBlocked(g)) continue
    let label=o.table?o.tableId+'桌':customerName(o)
    for (const id of o.dishes) label+=' '+recipes[id].short
    const area=o.table?(o.tableId==='甲'?tableSign:tableSignB):ticket(o.slot)
    add(area,label+(missing(g,o).length?' 缺货':' 可交付'),'deliver',o.id)
  }
  if (g.group?.status==='waiting')
    add(blueSign,g.group.name+' 整单交付'+(missing(g,g.group).length?' 缺货':''),'serveGroup')
  const d=g.delivery
  if (d?.status==='offered') {
    add(riderMain,'接下'+d.name+(g.shop.bag?'':' 现买散袋 2 文'),'accept',!g.shop.bag)
    add(riderSide,'谢绝'+d.name,'decline')
  } else if (d?.status==='accepted') {
    add(g.shop.liner?riderMain:riderSign,d.name+' 封袋'+(lined?' 加内衬':'')+
      (tooLateToPack(g)?' 赶不上车':''),'pack',lined)
    if (g.shop.liner) add(riderSide,'使用油纸内衬','liner')
  } else if (d?.status==='packed' && g.tick>=d.opensAt*hz && g.tick<d.dueAt*hz) {
    add(riderSign,'递窗 '+d.name,'handoff')
  }
  const areas=stoves(g)
  for (const [key,s] of Object.entries(g.stations)) {
    const area=areas[key]
    switch (s.phase) {
      case 'idle':
        if (key==='pan') {
          const [x,y,w,h]=area
          add([x,y,w/2,h],'摊鸡蛋饼','start','E')
          add([x+w/2,y,w/2,h],'煎葱油饼','start','C')
        } else if (key==='basket') add(area,'蒸菜包','start','B')
        else if (key==='pot') add(area,'煮豆浆','start','M')
        else if (key==='fryer') add(area,'油条下坯','start','Y')
        else if (key==='skillet') add(area,'生煎排包','start','J')
        else throw Error('未知灶台 '+key)
        break
      case 'heat': break
      case 'flip': add(area,key==='skillet'?'淋水':key==='fryer'?'抖筷':'翻面','flip',key); break
      case 'ready': add(area,key==='skillet'?'揭盖收生煎':key==='fryer'?'捞起油条':'收餐 '+recipes[s.dish].short,'collect',key); break
      default: throw Error('第'+g.day+'天 '+g.tick/hz+'秒 工位 '+key+' 阶段异常 '+s.phase)
    }
  }
  return list
}
// 命中可交互区域。list 为当前热区，x、y 为指针在逻辑画布中的坐标。
export function hit(list,x,y) {
  for (const item of list) {
    const [u,v,w,h]=item.rect
    if (x>=u && x<u+w && y>=v && y<v+h) return item
  }
  return null
}
