import {hz} from './orders.mjs'

// 到店秒数分别对应首日和以后各日，沿用街坊小票的原始时刻。
export const visitors={
  shin:{name:'小新',first:46,at:46,lines:['老板！鸡蛋饼不要放青椒哦～','漂亮大姐姐，你喜欢吃纳豆吗？']},
  dora:{name:'蓝胖子',first:54,at:32,lines:['本来想找铜锣烧，现煎鸡蛋饼和热豆浆太香啦！','糟糕，大雄又睡过头快迟到了！']},
  ultra:{name:'大古',first:62,at:54,lines:['刚在老街巡逻完，来杯热豆浆暖暖身子！','今天老街上空的能量波动，怎么有点不对劲…']}
}

export const trophies={
  sticker:{name:'动感超人贴纸',place:'柜台'},
  doorCharm:{name:'迷你任意门',place:'窗台'},
  spark:{name:'发光神光棒',place:'窗台'}
}

export const stories={
  shin_action:{visitor:'shin',level:2,title:'动感早点大作战',seconds:18,trophy:'sticker',
    intro:['小新：小白把风吹跑的鸡蛋饼和青椒全追进巷口啦！','老板快端木盘接住鸡蛋饼和菜包，千万别碰到青椒哦！'],
    ending:'小新开心地跳着屁屁舞，把限量「动感超人贴纸」贴上了你的柜台！'},
  dora_delivery:{visitor:'dora',level:2,title:'帮大雄：竹蜻蜓急送早饭',seconds:18,trophy:'doorCharm',
    intro:['蓝胖子：大事不好！大雄睡过头没吃早饭，校门还有十八秒就关了！','老板借你一份热早饭，戴上竹蜻蜓躲开乌云冲向任意门吧！'],
    ending:'大雄在学校门口感动接过热豆浆！蓝胖子送你一扇「迷你任意门」摆在窗台。'},
  dora_cloud:{visitor:'dora',level:4,title:'剧场版：云之王国早点补给',seconds:15,trophy:null,badge:'四次元徽章',
    intro:['蓝胖子：穿过任意门来到云之王国，小伙伴们修飞船忙了一整夜还没吃早饭！','看准亮灯的舱口，把六份热腾腾的早点送上去吧！'],
    ending:'云之王国飞船重新起航，蓝胖子把星空下的纪念合影做成了「四次元徽章」！'},
  ultra_kaiju:{visitor:'ultra',level:2,title:'大古吃坏肚子！借神光棒打怪兽',seconds:25,trophy:'spark',
    intro:['大古：惨了！昨晚吃坏肚子实在顶不住，偏偏巴尔坦怪兽来抢老街早饭了！','神光棒先借你！老板快变身替我顶二十五秒，我上完厕所马上来换班！'],
    ending:'大古扶着肚子一路小跑回来连声道谢，把珍藏的「发光神光棒」摆在了窗台上！'}
}

// 查找本张街坊票的彩蛋编号。day 为营业日，row 为实际到店排单。
export function cameoAt(day,row) {
  if (row.table) return null
  for (const [id,visitor] of Object.entries(visitors))
    if (row.at===(day===1?visitor.first:visitor.at)) return id
  return null
}

// 为新店或旧版存档建立独立的奇遇图鉴。无参数。
export function newCameos() {
  return {introSeen:false,affection:{shin:0,dora:0,ultra:0},unlocked:[],completed:[],trophies:[],pendingQueue:[]}
}

// 校验好感、已解锁剧情、待办和奖励是否相符。c 为待读写的图鉴。
export function validateCameos(c) {
  if (typeof c?.introSeen!=='boolean' || !c.affection || Array.isArray(c.affection) ||
      Object.keys(c.affection).length!==Object.keys(visitors).length) throw Error('奇遇图鉴格式错误')
  for (const id of Object.keys(visitors))
    if (!Number.isSafeInteger(c.affection[id]) || c.affection[id]<0) throw Error('奇遇好感错误 '+id)
  for (const key of ['unlocked','completed','pendingQueue','trophies']) {
    const list=c[key], catalog=key==='trophies'?trophies:stories
    if (!Array.isArray(list) || new Set(list).size!==list.length) throw Error('奇遇列表错误 '+key)
    for (const id of list)
      if (typeof id!=='string' || !Object.hasOwn(catalog,id)) throw Error('奇遇未知编号 '+key)
  }
  const earned=[]
  for (const [id,story] of Object.entries(stories)) {
    const unlocked=c.affection[story.visitor]>=story.level, done=c.completed.includes(id)
    if (c.unlocked.includes(id)!==unlocked || (done && !unlocked) ||
        c.pendingQueue.includes(id)!==(unlocked && !done)) throw Error('奇遇进度不一致 '+id)
    if (done && story.trophy) earned.push(story.trophy)
  }
  for (const [i,id] of [...c.completed,...c.pendingQueue].entries())
    if (id!==c.unlocked[i]) throw Error('奇遇队列顺序错误')
  if (earned.length!==c.trophies.length) throw Error('奇遇摆件数量错误')
  for (const id of earned) if (!c.trophies.includes(id)) throw Error('奇遇摆件缺失 '+id)
}

// 成交后轮换台词并按实际交付顺序入队。c 为图鉴，id 为来客编号。
export function serveCameo(c,id) {
  if (!Object.hasOwn(visitors,id)) throw Error('未知奇遇熟客 '+id)
  const lines=visitors[id].lines, level=++c.affection[id]
  let unlocked=null
  for (const [key,story] of Object.entries(stories)) {
    if (story.visitor!==id || story.level!==level) continue
    c.unlocked.push(key)
    c.pendingQueue.push(key)
    unlocked=key
  }
  return {line:lines[(level-1)%lines.length],unlocked}
}

// 只结算已获胜的队首剧情，图鉴重玩不发第二份奖品。c 为图鉴，m 为本局状态。
export function completeCameo(c,m) {
  if (m.status!=='won') throw Error('奇遇尚未通关')
  if (c.completed.includes(m.id)) return null
  if (c.pendingQueue[0]!==m.id) throw Error('奇遇结算顺序错误')
  c.pendingQueue.shift()
  c.completed.push(m.id)
  const reward=stories[m.id].trophy
  if (reward) c.trophies.push(reward)
  return reward
}

// 迷你玩法独立计帧，坐标以 480×270 画布为准。飞行横向距离用常速飞行帧数表示。
const meals=['B','M','E','M','B','E']
const waveTicks=8*hz/3
const lanes=[1,0,2,1,2,0,1,2,0,2,1,0,1,2,1,0,2]

// 创建一局确定性的迷你玩法。id 为剧情编号，变身前不计战斗时间。
export function createMiniGame(id) {
  if (typeof id!=='string' || !Object.hasOwn(stories,id)) throw Error('未知奇遇剧情 '+id)
  const m={id,tick:0,limit:stories[id].seconds*hz,status:'playing'}
  switch (id) {
    case 'shin_action':
      return {...m,lane:1,score:0,energy:0,drops:[]}
    case 'dora_delivery': {
      const route=[]
      for (const [i,y] of [48,224,226,220,48].entries()) {
        const at=(3+3*i)*hz
        route.push({at:at-hz,y:[125,78,150,95,158][i],kind:'bubble'},{at,y,kind:'cloud'})
      }
      return {...m,y:135,rising:false,distance:0,shield:3,boost:0,route}
    }
    case 'dora_cloud':
      return {...m,served:0,demand:meals[0]}
    case 'ultra_kaiju':
      return {...m,phase:'ready',blocks:0,shield:3,blocked:false,energy:0}
  }
}

// 处理变身、格挡、蓄力或释放。m 为战斗状态，action 为按钮名。
function battleInput(m,action) {
  if (action==='transform' && m.phase==='ready') {
    m.phase='block'
  } else if (action==='block' && m.phase==='block') {
    if (m.blocked || m.tick%waveTicks<waveTicks-36) return false
    m.blocked=true
    m.blocks++
  } else if (action==='charge' && m.phase==='charge') {
    m.energy+=5
    if (m.energy===100) m.phase='beam'
  } else if (action==='beam' && m.phase==='beam') {
    m.status='won'
  } else throw Error('战斗阶段 '+m.phase+' 不接受 '+action)
  return true
}

// 处理一次操作，时机未中或选错餐返回 false。m 为本局，action 为动作，arg 为道号、按住状态或菜号。
export function miniInput(m,action,arg) {
  if (m.status!=='playing') throw Error('奇遇已结束')
  switch (m.id) {
    case 'shin_action':
      if (action==='lane' && [0,1,2].includes(arg)) { m.lane=arg; return true }
      if (action==='wave') {
        if (m.energy<3) return false
        m.energy=0
        m.score+=2
        for (let i=m.drops.length-1;i>=0;i--) if (m.drops[i].dish==='pepper') m.drops.splice(i,1)
        if (m.score>=8) m.status='won'
        return true
      }
      break
    case 'dora_delivery':
      if (action==='hold' && typeof arg==='boolean') { m.rising=arg; return true }
      break
    case 'dora_cloud':
      if (action==='serve' && meals.includes(arg)) {
        if (arg!==m.demand) return false
        m.served++
        if (m.served===meals.length) { m.status='won'; m.demand=null }
        else m.demand=meals[m.served]
        return true
      }
      break
    case 'ultra_kaiju': return battleInput(m,action)
  }
  throw Error('奇遇 '+m.id+' 操作或参数错误 '+action)
}

// 每秒投下一份早点，隔秒另投一只青椒，落盘时判道。m 为接物状态。
function dropFrame(m) {
  if (m.tick%hz===1) {
    const i=Math.floor(m.tick/hz), lane=lanes[i]
    if (i<lanes.length) {
      m.drops.push({lane,dish:i%2?'B':'E',y:0})
      if (i%2) m.drops.push({lane:(lane+1)%3,dish:'pepper',y:0})
    }
  }
  for (const item of m.drops) item.y+=3
  while (m.drops.length && m.drops[0].y>=225) {
    const item=m.drops.shift()
    if (item.lane!==m.lane) continue
    if (item.dish==='pepper') m.energy=0
    else {
      m.energy=Math.min(3,m.energy+1)
      if (++m.score>=8) m.status='won'
    }
  }
}

// 更新飞行高度和航程，跨越物体中心时只判定一次。m 为飞行状态。
function flightFrame(m) {
  m.y=Math.max(20,Math.min(250,m.y+(m.rising?-2:1)))
  const before=m.distance
  m.distance+=m.boost>0?2:1
  if (m.boost>0) m.boost--
  for (const {at,y,kind} of m.route) {
    if (before>=at || m.distance<at) continue
    if (kind==='bubble' && Math.abs(m.y-y)<=20) m.boost=hz/2
    if (kind==='cloud' && Math.abs(m.y-y)<=32) {
      m.shield--
      if (m.shield===0) m.status='lost'
    }
  }
  if (m.distance>=m.limit) m.status='won'
}

// 三波火球后检查格挡次数，随后限时七秒蓄力。m 为战斗状态。
function battleFrame(m) {
  if (m.phase==='block' && m.tick%waveTicks===0) {
    if (!m.blocked) m.shield--
    m.blocked=false
    if (m.tick===8*hz) {
      if (m.blocks<2) m.status='lost'
      else m.phase='charge'
    }
  }
  if (m.phase==='charge' && m.tick===15*hz) m.status='lost'
}

// 逐帧推进到胜负确定为止，截止帧先结算碰撞与抵达。m 为本局，frames 为经过的整数帧数。
export function advanceMiniGame(m,frames) {
  if (!Number.isSafeInteger(frames) || frames<0) throw Error('奇遇帧数非法 '+frames)
  if (m.phase==='ready') return
  for (let i=0;i<frames && m.status==='playing';i++) {
    m.tick++
    switch (m.id) {
      case 'shin_action': dropFrame(m); break
      case 'dora_delivery': flightFrame(m); break
      case 'dora_cloud': break
      case 'ultra_kaiju': battleFrame(m); break
      default: throw Error('未知奇遇剧情 '+m.id)
    }
    if (m.tick===m.limit && m.status==='playing') m.status='lost'
  }
}
