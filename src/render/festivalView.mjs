import {blessings,plaqueName} from '../core/festival.mjs'
import {walletCash} from '../core/finance.mjs'
import {guests} from '../core/config.mjs'
import {hz} from '../core/orders.mjs'
import {use} from '../art/pixels.mjs'
import {guest} from '../art/sprites.mjs'
import {cameo} from '../art/cameoSprites.mjs'
import {nian,crackerString,lantern,bronzePot,scarf} from '../art/festivalSprites.mjs'
import {width,height} from './layout.mjs'

export const festivalTitles={
  nian_battle:'年兽大作战',firecrackers:'放炮仗',lantern_riddles:'猜灯谜',pitch_pot:'投壶'
}

// 绘制围巾街坊与四块摊位招牌。canvas 为插图画布，id 为角色或活动编号。
function fairIcon(canvas,id) {
  const ctx=canvas.getContext('2d')
  if (!ctx) throw Error('无法创建庙会插图 '+id)
  use(ctx)
  if (Object.hasOwn(blessings,id)) {
    if (Object.hasOwn(guests,id)) {
      guest(id,17,7,0,'serve')
      scarf(32,29,1)
    } else {
      cameo(id,30,10,0,2,true)
      scarf(30,38,2)
    }
    return
  }
  switch (id) {
    case 'nian_battle': ctx.scale(.36,.36); nian(89,91,0,false,false); break
    case 'firecrackers': ctx.scale(1.5,1.5); crackerString(21,2,3); break
    case 'lantern_riddles': lantern(32,0,25,0,17); break
    case 'pitch_pot': ctx.scale(.65,.65); bronzePot(49,13); break
    default: throw Error('未知庙会招牌 '+id)
  }
}

// 给当前拜年的街坊描金并显示祝词。article 为大厅容器，id 为街坊编号。
export function greet(article,id) {
  const {name,line}=blessings[id]
  for (const button of article.querySelectorAll('[name="greet"]'))
    button.setAttribute('aria-pressed',String(button.value===id))
  article.querySelector('.blessing').textContent=name+'　“'+line+'”'
}

// 展示庙会摊位、当日赏金和永久匾额。article 为大厅容器，g 为店铺，last 为刚离开的摊位编号。
export function showFestival(article,g,last) {
  const {plaque,nianWinDay}=g.festival
  const tips={
    nian_battle:'红光敲锣，攒满放礼花 · '+(nianWinDay===g.day?'再胜 6 文':'首胜 30 文'),
    firecrackers:'15 秒连点引信 · 最多 15 文',
    lantern_riddles:'五盏花灯，每盏 3 文 · 全中 20 文',
    pitch_pot:'六箭瞄准红心 · 满 5 分得 12 文'
  }
  let people='',stalls=''
  for (const [id,{name}] of Object.entries(blessings))
    people+=`<button name="greet" value="${id}"><canvas width="64" height="56" aria-hidden="true"></canvas>${name}</button>`
  for (const [kind,title] of Object.entries(festivalTitles))
    stalls+=`<button name="startFestival" value="${kind}"><canvas width="64" height="64" aria-hidden="true"></canvas>
      <b>${title}</b><small>${tips[kind]}</small></button>`
  article.innerHTML=`<header><h1 id="heading">新春庙会</h1>
    <span class="fair-plaque">${plaque?'已挂匾':'击败年兽获匾'}「${plaqueName}」</span>
    <b>现钱 ${walletCash(g)} 文</b><button name="leaveFestival">返回原页</button></header>
    <div class="wellwishers">${people}</div><div class="blessing" role="status"></div>
    <div class="fair-stalls">${stalls}</div>`
  for (const canvas of article.querySelectorAll('canvas')) fairIcon(canvas,canvas.parentElement.value)
  greet(article,'周')
  article.querySelector(last?`[name="startFestival"][value="${last}"]`:'[name="startFestival"]').focus({preventScroll:true})
}

// 生成画布操作区，谜签热区按原画布坐标定位。m 为新开的活动局。
export function festivalControls(m) {
  let body=''
  switch (m.kind) {
    case 'nian_battle':
      body=`<div class="weapons">
        <button name="firecracker" data-key="1">1　扔炮仗</button>
        <button name="gong" data-key="2">2　敲铜锣</button>
        <button name="firework" data-key="3" disabled>3　放礼花</button></div>`
      break
    case 'lantern_riddles':
      for (let i=0;i<4;i++)
        body+=`<button class="surface" name="answer" value="${i}" data-key="${i+1}"
          style="left:${(34+106*i)/width*100}%;top:${205/height*100}%;width:${94/width*100}%;height:${36/height*100}%"></button>`
      break
    case 'firecrackers':
      body='<button class="surface" name="light" data-key="Space"><span>点击或按空格 · 点引信</span></button>'
      break
    case 'pitch_pot':
      body='<button class="surface" name="throw" data-key="Space"><span>点击或按空格 · 投箭</span></button>'
      break
    default: throw Error('未知庙会活动 '+m.kind)
  }
  return body+'<button class="fair-back" name="festival">回庙会</button>'
}

// 根据冷却、落箭与题序更新按钮，终局保留画布底部红包。article 为控件容器，m 为活动局。
export function updateFestival(article,m) {
  if (m.settled) {
    article.innerHTML=`<h1 id="heading">${festivalTitles[m.kind]} · 红包 ${m.amount} 文</h1>
      <div class="fair-result" data-activity="${m.kind}"><button name="startFestival" value="${m.kind}">再玩一次</button>
      <button name="festival">回庙会</button></div>`
    article.querySelector('[name="festival"]').focus({preventScroll:true})
    return
  }
  switch (m.kind) {
    case 'nian_battle':
      article.querySelector('[name="firecracker"]').disabled=m.tick<m.readyAt
      article.querySelector('[name="gong"]').classList.toggle('charging',m.charging)
      article.querySelector('[name="firework"]').disabled=m.energy<100
      break
    case 'firecrackers':
      article.querySelector('[name="light"]').disabled=m.lastLit!==null && m.tick-m.lastLit<.2*hz
      break
    case 'pitch_pot':
      article.querySelector('[name="throw"]').disabled=m.arrow!==null
      break
    case 'lantern_riddles': {
      const q=m.questions[m.answers.length]
      article.querySelector('h1').textContent='猜灯谜 · '+q.clue
      for (const button of article.querySelectorAll('[name="answer"]'))
        button.setAttribute('aria-label',button.dataset.key+' '+q.options[button.value])
      break
    }
    default: throw Error('未知庙会活动 '+m.kind)
  }
}

// 把活动快捷键交给对应原生按钮，冷却中的按钮不会触发点击。article 为控件容器，event 为按键事件。
export function festivalKey(article,event) {
  const key=event.code==='Space'?'Space':event.key
  if (!['Space','1','2','3','4'].includes(key)) return
  const button=article.querySelector(`[data-key="${key}"]`)
  if (!button) return
  event.preventDefault()
  if (!event.repeat) button.click()
}
