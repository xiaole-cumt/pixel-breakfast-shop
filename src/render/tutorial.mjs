import {hz} from '../core/orders.mjs'
import {cameoAt,visitors} from '../core/cameos.mjs'
import {honors} from '../core/honors.mjs'
import {gold,ink,paper} from '../art/palette.mjs'
import {width,height,stoves,ticket,tableSign,tableSignB} from './layout.mjs'

// 创建本局引导记录。guided 表示此前已完成或跳过，存档读写由入口负责。
export function createTutorial(guided=false) {
  return {step:guided?'done':'brew',completedAt:null}
}

// 结束引导且不触发欢呼。tut 为本局引导记录。
export function skipTutorial(tut) {
  tut.step='done'
  tut.completedAt=null
}

// 描述当前提示和可点击热区。step 为步骤，hint 为文案，rect 为矩形，action、arg 为指令及参数，freeze 表示暂停营业时钟。
function prompt(step,hint,rect=null,action=null,arg=null,freeze=false) {
  return {step,hint,rect,action,arg,freeze}
}

// 根据小唐的票和饼铛工序选择第五步目标。g 为首日营业中的店铺。
function eggStep(g) {
  const tang=g.orders[1], pan=g.stations.pan
  if (!tang) return prompt('eggPan','第 5 步：第一袋送到啦！小唐马上来吃鸡蛋饼')
  if (tang.status!=='waiting') return prompt('eggPan','第 5 步：再交一单就学会开店啦！')
  if (g.stock.E>0) return prompt('eggPan','第 5 步：点小唐的小票，送上热鸡蛋饼！',ticket(tang.slot),'deliver',tang.id)
  const [x,y,w,h]=stoves(g).pan
  if (pan.phase==='idle') return prompt('eggPan','第 5 步：小唐来啦！点这里摊鸡蛋饼',[x,y,w/2,h],'start','E')
  if (pan.dish!=='E') return prompt('eggPan','第 5 步：忙完手上这张饼，给小唐摊个鸡蛋饼')
  switch (pan.phase) {
    case 'heat': return prompt('eggPan',pan.side===0?'第 5 步：等 4 秒，饼边金黄就翻面':'第 5 步：再等 3 秒就能出锅啦！')
    case 'flip': return prompt('eggPan','第 5 步：点这里翻面！',[x,y,w,h],'flip','pan',true)
    case 'ready': return prompt('eggPan','第 5 步：鸡蛋饼熟啦，点这里收餐！',[x,y,w,h],'collect','pan')
    default: throw Error('未知饼铛工序 '+pan.phase)
  }
}

// 只读推导当前步骤，便于在推进时钟前查询。g 为店铺，tut 为本局引导记录。
export function tutorialStep(g,tut) {
  if (tut.step==='done' || g.day!==1 || g.screen!=='open' || g.honors.stats.servedTotal>=2)
    return prompt('done','')
  if (g.servedZhou) return eggStep(g)
  const zhou=g.orders[0]
  if (zhou.status!=='waiting') return prompt('done','')
  if (g.stock.B>=1 && g.stock.M>=1)
    return prompt('serveZhou','第 4 步：齐单亮金边啦！点周伯小票交出你的第一袋热早饭！',ticket(zhou.slot),'deliver',zhou.id,true)
  switch (g.stations.pot.phase) {
    case 'idle': return prompt('brew','第 1 步：菜包刚备好啦！先点这里煮一锅热豆浆',stoves(g).pot,'start','M',true)
    case 'heat': return prompt('waitPot',g.honors.catPetDay===g.day?
      '第 2 步：等 6 秒煮熟！三花猫已送来今天的好运啦':
      '第 2 步：等 6 秒煮熟！趁空点窗台三花猫撸一把，还能领 +2 文好运小费')
    case 'ready': return prompt('collectPot','第 3 步：叮！豆浆熟啦，点这里端上备餐台！',stoves(g).pot,'collect','pot',true)
    default: throw Error('未知豆浆锅工序 '+g.stations.pot.phase)
  }
}

// 判断是否暂停营业时钟。g 为店铺，tut 为本局引导记录。
export function shouldFreezeForTutorial(g,tut) {
  return tutorialStep(g,tut).freeze
}

// 操作或时钟推进后同步步骤，首次完成时记下欢呼起点。g 为店铺，tut 为本局引导记录。
export function advanceTutorial(g,tut) {
  const current=tutorialStep(g,tut)
  if (g.screen==='open' && tut.step!=='done') {
    tut.step=current.step
    if (g.day===1 && current.step==='done' && g.honors.stats.servedTotal>=2) tut.completedAt=g.tick
  }
  return current
}

// 生成顶部目标，引导优先，每五秒轮换。g 为店铺，tut 为引导记录，combo 为连击数，now 为营业外的动画毫秒时间。
export function nextGoalHint(g,tut,combo,now=0) {
  const {hint}=tutorialStep(g,tut)
  if (hint) return hint
  const open=g.screen==='open'
  if (open && g.day===1 && tut.completedAt!==null && g.tick-tut.completedAt<5*hz)
    return '🎉 学会开店啦！小新、蓝胖子、大古马上光顾，今晚收摊还有大古的神秘大事件！'
  const goals=[], h=g.honors
  if (open && combo>0) goals.push('热乎连击 ×'+combo+'，再快送 '+(3-combo%3)+' 单领 +2 文小费！')
  for (const id of h.unlocked) if (!h.claimed.includes(id)) {
    goals.push('荣誉墙「'+honors[id].name+'」可领 +'+honors[id].reward+' 文！')
    break
  }
  if (open) for (const row of g.schedule) {
    const id=cameoAt(g.day,row)
    if (id && row.at*hz>g.tick) {
      goals.push(visitors[id].name+'还有 '+Math.ceil(row.at-g.tick/hz)+' 秒到店，备好热早饭！')
      break
    }
  }
  if (h.catPetDay!==g.day) goals.push('摸摸三花猫，领今天的 +2 文好运小费！')
  goals.push(g.festival.enabled?'去新春庙会打年兽，赢红包！':'去老街茶室，和周伯打把牌！')
  const seconds=open?g.tick/hz:now/1000
  return goals[Math.floor(seconds/5)%goals.length]
}

// 为每个营业日创建独立的连击与动画队列。无参数。
export function createJuice() {
  return {combo:0,particles:[]}
}

// 消费一次引擎出餐或离店事件。juice 为动效状态，event 为引擎事件，now 为动画毫秒时间。
// 返回本次应由入口用 creditReward(g,'comboTip',amount) 入账的文数，绘制不触发结算。
export function onDeliverJuice(juice,event,now) {
  const {kind,order,tick}=event
  if (kind!=='serve' && kind!=='leave') throw Error('未知出餐事件 '+kind)
  if (!order.table && !order.guest) return 0
  if (kind==='leave') {
    juice.combo=0
    return 0
  }
  if (2*tick>(order.at+order.expires)*hz) return 0
  const area=order.table?(order.tableId==='甲'?tableSign:tableSignB):ticket(order.slot)
  const [left,top,w,h]=area, x=left+w/2, y=top+h/2
  const combo=++juice.combo
  if (combo<2) return 0
  const amount=combo%3===0?2:0
  const praise=['太香啦！','手脚真快！','明天还来！'][(combo-2)%3]
  juice.particles.push({kind:'praise',x,y,now,life:1100,praise,combo,amount})
  for (let i=0;i<3+(combo-2)%3;i++)
    juice.particles.push({kind:'coin',x,y,now:now+65*i,life:680,i})
  return amount
}

// 从猫头顶发出三颗爱心。juice 为动效状态，x、y 为猫头逻辑坐标，tipped 表示当日首次，now 为动画毫秒时间。
export function onPetJuice(juice,x,y,tipped,now) {
  for (let i=-1;i<=1;i++)
    juice.particles.push({kind:'heart',x:x+12*i,y,now:now+90*(i+1),life:950,tipped:tipped && i===0})
}

// 使用与场景相同的逻辑坐标绘制高清叠层。ctx 为最终画布的二维画笔。
function beginOverlay(ctx) {
  ctx.save()
  ctx.setTransform(ctx.canvas.width/width,0,0,ctx.canvas.height/height,0,0)
  ctx.textAlign='center'
  ctx.textBaseline='middle'
}

// 绘制深色投影和亮色文字。ctx 为画笔，str 为内容，x、y 为中心，size 为字号，color 为字色。
function lettering(ctx,str,x,y,size,color) {
  ctx.font='bold '+size+'px "Microsoft YaHei", "PingFang SC", sans-serif'
  ctx.fillStyle=ink
  ctx.fillText(str,x,y+1,width-8)
  ctx.fillStyle=color
  ctx.fillText(str,x,y,width-8)
}

// 绘制聚光灯、跳动箭头和目标条。ctx 为最终画笔，g 为店铺，tut 为引导记录，combo 为连击数，now 为动画毫秒时间。
export function drawTutorialOverlay(ctx,g,tut,combo,now) {
  const {rect,hint}=tutorialStep(g,tut)
  beginOverlay(ctx)
  if (rect) {
    const [x,y,w,h]=rect
    ctx.fillStyle='rgba(33,18,30,0.56)'
    ctx.fillRect(0,0,width,y)
    ctx.fillRect(0,y,x,h)
    ctx.fillRect(x+w,y,width-x-w,h)
    ctx.fillRect(0,y+h,width,height-y-h)
    ctx.fillStyle='#ffed55'
    ctx.fillRect(x,y,w,2)
    ctx.fillRect(x,y+h-2,w,2)
    ctx.fillRect(x,y,2,h)
    ctx.fillRect(x+w-2,y,2,h)
    const cx=x+w/2, tip=y-6+Math.round(3*Math.sin(now/130))
    ctx.fillRect(cx-4,tip-20,8,11)
    for (let i=0;i<5;i++) ctx.fillRect(cx-10+2*i,tip-10+2*i,20-4*i,2)
  }
  ctx.fillStyle='rgba(75,37,23,0.9)'
  ctx.fillRect(0,0,width,18)
  lettering(ctx,hint || nextGoalHint(g,tut,combo,now),width/2,9,11,paper)
  ctx.restore()
}

// 沿抛物线飞向蓝皮账本的营业额。ctx 为画笔，p 为铜钱粒子，t 为归一化进度。
function drawCoin(ctx,p,t) {
  const x=Math.round(p.x+(353-p.x)*t), y=Math.round(p.y+(245-p.y)*t-(220+16*p.i)*t*(1-t))
  ctx.fillStyle='#a95218'
  ctx.fillRect(x-4,y-3,8,7)
  ctx.fillStyle=gold
  ctx.fillRect(x-3,y-4,6,8)
  ctx.fillRect(x-4,y-2,8,4)
  ctx.fillStyle=ink
  ctx.fillRect(x-1,y-1,2,2)
  ctx.fillStyle=paper
  ctx.fillRect(x-2,y-3,3,1)
}

// 绘制弹跳上浮的像素心与首次小费。ctx 为画笔，p 为爱心粒子，t 为归一化进度。
function drawHeart(ctx,p,t) {
  const x=p.x, y=Math.round(p.y-22*t-6*Math.abs(Math.sin(t*2*Math.PI)))
  ctx.fillStyle='#ff4962'
  ctx.fillRect(x-5,y-4,4,2)
  ctx.fillRect(x+1,y-4,4,2)
  for (let i=0;i<3;i++) ctx.fillRect(x-5+2*i,y-2+2*i,10-4*i,2)
  if (p.tipped) lettering(ctx,'+2 文招财小费！',Math.max(46,Math.min(width-46,x)),Math.max(26,y-14),11,gold)
}

// 绘制并清理已结束的动效。ctx 为最终画笔，juice 为动效状态，now 为当前动画毫秒时间。
export function drawJuice(ctx,juice,now) {
  beginOverlay(ctx)
  let count=0
  for (const p of juice.particles) {
    const t=(now-p.now)/p.life
    if (t>=1) continue
    juice.particles[count++]=p
    if (t<0) continue
    ctx.globalAlpha=Math.min(1,(1-t)*4)
    switch (p.kind) {
      case 'coin': drawCoin(ctx,p,t); break
      case 'heart': drawHeart(ctx,p,t); break
      case 'praise':
        lettering(ctx,p.praise,p.x,p.y-16*t,11,paper)
        if (p.combo===juice.combo) lettering(ctx,'🔥 热乎连击 ×'+p.combo+'！',width/2,39-9*t,16,gold)
        if (p.amount) lettering(ctx,'+2 文连击小费！',width/2,55-9*t,11,paper)
        break
      default: throw Error('未知动效 '+p.kind)
    }
  }
  juice.particles.length=count
  ctx.restore()
}
