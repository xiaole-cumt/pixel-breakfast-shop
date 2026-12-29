import {guests} from './config.mjs'
import {visitors} from './cameos.mjs'
import {hz} from './orders.mjs'
import {creditReward,shuffle} from './finance.mjs'

export const blessings={
  周:{name:guests.周.name,line:'扫净一街旧雪，给大伙儿拜年啦！'},
  许:{name:guests.许.name,line:'头笼包子开了花，祝你笑口常开！'},
  岚:{name:guests.岚.name,line:'送你一枝迎春花，愿你开门见喜！'},
  唐:{name:guests.唐.name,line:'年糕再摞一层，祝掌柜步步高！'},
  shin:{name:visitors.shin.name,line:'动感超人祝掌柜新年发大财，今年也不要放青椒哦！'},
  dora:{name:visitors.dora.name,line:'从四次元口袋掏个大红包给你，祝掌柜新年万事如意！'},
  ultra:{name:visitors.ultra.name,line:'愿迪迦的光一直照亮老街，祝掌柜新年平安！'}
}
export const plaqueName='年兽退散'

// 答案为从零开始的选项序号。
export const riddles=[
  {clue:'两行红字分左右，门楣还有一句收。',options:['春联','窗花','年画','家书'],answer:0},
  {clue:'白胖肚里藏枚钱，大年初一筷子寻。',options:['汤圆','饺子','年糕','馄饨'],answer:1},
  {clue:'红衣兄弟排成串，一根小辫叫醒全院。',options:['糖葫芦','红辣椒','鞭炮','枣串'],answer:2},
  {clue:'不怕客人笑我倒，偏要倒着报喜到。',options:['门环','门神','横批','福字'],answer:3},
  {clue:'一张红纸折几折，剪出梅花不带枝，贴上玻璃迎新岁。',options:['窗花','春联','灯谜','红封'],answer:0},
  {clue:'圆月落进甜汤里，咬破流出黑芝麻。',options:['豆花','汤圆','月饼','粽子'],answer:1},
  {clue:'身子细长红帽亮，窜上夜空开满花。',options:['花灯','火柴','蜡烛','礼花'],answer:3},
  {clue:'黄豆磨出白云汤，清早排队捧一缸。',options:['米糊','牛奶','豆浆','藕粉'],answer:2},
  {clue:'哥俩并肩油里游，出锅金黄两头翘。',options:['油条','麻球','烧饼','春卷'],answer:0},
  {clue:'白帽顶上捏道褶，青菜香菇躲里头。',options:['馒头','菜包','花卷','发糕'],answer:1},
  {clue:'绿碎玉，面里藏，盘成蜗牛烙得香。',options:['蛋挞','豆沙包','葱油饼','糍粑'],answer:2},
  {clue:'竹楼层层摞，楼底白雾多，掀盖住客香喷喷。',options:['食盒','鸟笼','竹篮','蒸笼'],answer:3},
  {clue:'圆脸铜皮一根槌，响一声来年兽退。',options:['大鼓','铜锣','唢呐','快板'],answer:1},
  {clue:'耳朵一对不听话，张口只等竹箭下。',options:['礼壶','茶杯','灯笼','竹筒'],answer:0},
  {clue:'纸肚装着一团光，穗子垂在谜条旁。',options:['油伞','风筝','花灯','折扇'],answer:2}
]

// 初始化跨日保存的新春进度。无参数。
export function newFestival() {
  return {enabled:true,nianWinDay:0,plaque:false}
}

// 核对开关、最近胜日与永久匾额。f 为新春存档，day 为当前营业日。
export function validateFestival(f,day) {
  if (!f || typeof f.enabled!=='boolean' || typeof f.plaque!=='boolean' ||
      !Number.isSafeInteger(f.nianWinDay) || f.nianWinDay<0 || f.nianWinDay>day ||
      (f.nianWinDay>0 && !f.plaque)) throw Error('新春存档错误')
}

const wave=3.5*hz, warning=0.8*hz, flight=0.55*hz

// 开一局庙会活动。kind 为活动编号，seed 为灯谜独立抽题种子。
export function createFestivalGame(kind,seed) {
  const m={kind,phase:'play',tick:0,settled:false}
  switch (kind) {
    case 'nian_battle':
      return {...m,limit:30*hz,hp:100,energy:0,readyAt:0,charging:false,stunUntil:0,pounces:0}
    case 'firecrackers':
      return {...m,limit:15*hz,lit:0,lastLit:null,combo:0,best:0}
    case 'lantern_riddles': {
      if (!Number.isInteger(seed) || seed<0 || seed>0xffffffff) throw Error('灯谜种子非法')
      // 先用奇数乘法分散相邻种子，避免首次交换总把同一道题移到末尾。
      const mixed=Math.imul(seed,0x9e3779b1)>>>0
      return {...m,questions:shuffle([...riddles],mixed).slice(0,5),answers:[],correct:0}
    }
    case 'pitch_pot':
      return {...m,aim:-1,arrow:null,shots:[],score:0,hits:0}
    default: throw Error('未知庙会活动 '+kind)
  }
}

// 处理年兽战的一次攻击。m 为战局，action 为武器名，返回音效名。
function attack(m,action) {
  let damage
  switch (action) {
    case 'firecracker':
      if (m.tick<m.readyAt) throw Error('炮仗冷却中')
      m.readyAt=m.tick+0.6*hz
      m.energy=Math.min(100,m.energy+12)
      damage=8
      break
    case 'gong':
      // 错过红光只响锣，不打断扑击。
      if (!m.charging) return 'gong'
      m.charging=false
      m.stunUntil=m.tick+2*hz
      m.energy=Math.min(100,m.energy+25)
      damage=14
      break
    case 'firework':
      if (m.energy!==100) throw Error('礼花能量不足')
      m.energy=0
      damage=35
      break
    default: throw Error('未知年兽战武器 '+action)
  }
  m.hp=Math.max(0,m.hp-damage)
  if (!m.hp) m.phase='done'
  return action
}

// 处理活动输入并返回音效名或空值。m 为本局，action 为动作，arg 为灯谜选项序号。
export function festivalInput(m,action,arg) {
  if (m.phase!=='play') throw Error('庙会活动已结束')
  switch (m.kind) {
    case 'nian_battle': return attack(m,action)
    case 'firecrackers':
      if (action!=='light') break
      if (m.lastLit!==null && m.tick-m.lastLit<0.2*hz) throw Error('引信尚未燃尽')
      m.lastLit=m.tick
      m.best=Math.max(m.best,++m.combo)
      if (++m.lit===15) m.phase='done'
      return m.lit<=12?'firecracker':'firework'
    case 'lantern_riddles': {
      if (action!=='answer' || ![0,1,2,3].includes(arg)) break
      const hit=m.questions[m.answers.length].answer===arg
      m.answers.push(arg)
      if (hit) m.correct++
      if (m.answers.length===5) m.phase='done'
      return hit?'riddleWin':null
    }
    case 'pitch_pot':
      if (action!=='throw') break
      if (m.arrow) throw Error('竹箭尚未落地')
      m.arrow={start:m.tick,aim:m.aim,progress:0,height:0}
      return null
  }
  throw Error('庙会动作或参数错误 '+action)
}

// 更新摆锤与抛物线，落地时按出手偏差计分。m 为投壶局，返回命中音效或空值。
function advancePitch(m) {
  m.aim=1-2*Math.abs(m.tick%(2*hz)-hz)/hz
  const a=m.arrow
  if (!a) return null
  a.progress=Math.min(1,(m.tick-a.start)/flight)
  a.height=4*a.progress*(1-a.progress)
  if (a.progress<1) return null
  const distance=Math.abs(a.aim)
  const points=distance<=0.1?2:distance<=0.3?1:0
  m.shots.push(points)
  m.score+=points
  if (points) m.hits++
  m.arrow=null
  if (m.shots.length===6) m.phase='done'
  return points?'pitchHit':null
}

// 推进独立时钟。m 为本局，frames 为经过的整数帧，返回落箭音效或空值。
export function advanceFestival(m,frames) {
  if (!Number.isSafeInteger(frames) || frames<0) throw Error('庙会帧数错误')
  if (m.phase==='done' || m.kind==='lantern_riddles') return null
  if (m.kind==='pitch_pot') {
    const end=m.shots.length===5 && m.arrow?m.arrow.start+flight:Infinity
    m.tick=Math.min(m.tick+frames,end)
    return advancePitch(m)
  }
  const end=Math.min(m.limit,m.tick+frames)
  if (m.kind==='nian_battle') {
    for (let at=(Math.floor(m.tick/wave)+1)*wave;at<=end;at+=wave)
      if (at>=m.stunUntil) m.pounces++
    m.charging=end>=m.stunUntil && end%wave>=wave-warning
  } else if (m.kind==='firecrackers') {
    if (m.lastLit!==null && end-m.lastLit>1.2*hz) m.combo=0
  } else throw Error('未知庙会活动 '+m.kind)
  m.tick=end
  if (end===m.limit) m.phase='done'
  return null
}

// 按本局成绩发放一次红包。g 为店铺，m 为已结束的活动，返回实收文数。
export function settleFestival(g,m) {
  const f=g.festival
  if (!f.enabled || m.phase!=='done' || m.settled) throw Error('庙会关闭、未结束或已结算')
  let amount
  switch (m.kind) {
    case 'nian_battle': amount=m.hp>0?0:f.nianWinDay===g.day?6:30; break
    case 'firecrackers': amount=6+Math.floor(9*m.best/15); break
    case 'lantern_riddles': amount=m.correct*3+(m.correct===5?5:0); break
    case 'pitch_pot': amount=m.score>=5?12:2*m.hits; break
    default: throw Error('未知庙会活动 '+m.kind)
  }
  if (amount>0) creditReward(g,m.kind,amount)
  if (m.kind==='nian_battle' && amount>0) {
    f.nianWinDay=g.day
    f.plaque=true
  }
  m.settled=true
  m.amount=amount
  return amount
}
