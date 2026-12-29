import {decorCatalog,slogans} from '../core/decor.mjs'
import {act} from '../core/engine.mjs'
import {walletCash} from '../core/finance.mjs'
import {drawDecorPreview} from './decorSprites.mjs'

const titles={wall:'墙纸主题',hanging:'屋檐挂饰',counter:'柜台摆件'}

// 生成标题、暂停和收摊账本共用的入口。无参数。
export function decorButton() {
  return '<button name="decor" aria-haspopup="dialog">🎨 装潢铺</button>'
}

// 按使用权和现钱标记商品。decor 为装潢记录，cash 为现钱，id 为编号，item 为对应商品。
function decorCard(decor,cash,id,item) {
  const {slot,name,desc,price}=item
  const active=decor[slot]===id, owned=price===0 || decor.owned.includes(id)
  const short=!owned && cash<price
  const state=active?'使用中':short?'现钱不足':!owned?'购买':id==='none'?'清空':'换装'
  const action=owned?'equipDecor':'buyDecor'
  return `<button class="decor-card" name="${action}" value="${slot}:${id}"
    aria-pressed="${active}" ${short?'disabled':''}>
    <canvas width="30" height="22" data-slot="${slot}" data-id="${id}" aria-hidden="true"></canvas>
    <b>${name}</b><span>${price?price+' 文':'免费'}</span>
    <strong>${state}</strong><small>${desc}</small>
  </button>`
}

// 生成三栏商品和单选标语。g 为当前店铺。
export function decorPage(g) {
  const cash=walletCash(g)
  let columns='',choices=''
  for (const [slot,items] of Object.entries(decorCatalog)) {
    let cards=''
    for (const [id,item] of Object.entries(items)) cards+=decorCard(g.decor,cash,id,item)
    columns+=`<section><h2>${titles[slot]}</h2>${cards}</section>`
  }
  for (const [id,text] of Object.entries(slogans))
    choices+=`<button name="setSlogan" value="${id}" aria-pressed="${id===g.decor.slogan}">${text}</button>`
  return `<header><h1 id="heading">🎨 老街装潢铺</h1>
    <b role="status">现钱 ${cash} 文</b><button name="leaveDecor">返回原页</button></header>
    <div class="decor-body">
      <div class="decor-columns">${columns}</div>
      <section class="decor-board"><h2>今日特供 · 小黑板 <span>免费换标语</span></h2>
        <div>${choices}</div></section>
    </div>`
}

// 为当前弹窗填入店面同款像素预览。article 为装潢铺弹窗。
export function paintDecor(article) {
  for (const canvas of article.querySelectorAll('.decor-card canvas')) drawDecorPreview(canvas)
}

// 处理购买、换装及标语切换。g 为店铺，action 为按钮指令，value 为槽位与编号或标语编号。
export function decorAction(g,action,value) {
  if (action==='setSlogan') return act(g,action,value)
  if (action!=='buyDecor' && action!=='equipDecor') throw Error('未知装潢操作 '+action)
  const [slot,id]=value.split(':')
  if (value!==slot+':'+id || !Object.hasOwn(decorCatalog,slot) || !Object.hasOwn(decorCatalog[slot],id))
    throw Error('装潢槽位或编号无效')
  act(g,action,action==='buyDecor'?id:{slot,id})
}
