import {recipes} from '../core/config.mjs'
import {walletCash} from '../core/finance.mjs'
import {dailySongRequest,secretRecipes} from '../core/recipesLab.mjs'

// 点歌单与随身音乐盒共用曲名。
export const tracks={auto:'自动',morning:'晨光微风',festival:'喜庆贺岁',teahouse:'茶室悠闲',night:'老街夜话'}

// 展示今日点歌和小费领取状态。g 为当前店铺。
function songCard(g) {
  const {guest,track,line}=dailySongRequest(g)
  const paid=g.lab.songDay===g.day
  return `<section class="song-card">
    <div><b>🎵 今日街坊点歌</b>　${guest}想听《${tracks[track]}》
      <p>「${line}」</p></div>
    <button name="fulfillSong"${paid?' disabled':''}>${paid?'已满足 · 已领 2 文':'满足点歌 +2 文'}</button>
  </section>`
}

// 生成秘方卡，研发后原位换成开关。g 为店铺，id 为秘方编号，cash 为可用现钱。
function recipeCard(g,id,cash) {
  const {name,dish,price,taster,quote,desc}=secretRecipes[id]
  const {owned,active,tippedDay,tipped}=g.lab
  const food=dish==='night'?'宵夜摊':recipes[dish].short
  const paid=tippedDay===g.day && tipped.includes(id)
  let button
  if (owned.includes(id)) {
    const on=active.includes(id)
    button=`<button name="toggleRecipe" value="${id}" role="switch" aria-checked="${on}"
      aria-label="${name}">${on?'已启用 · 停用':'已停用 · 启用'}</button>`
  } else {
    const short=cash<price
    button=`<button name="researchRecipe" value="${id}"${short?' disabled title="现钱不足"':''}
      aria-label="研发${name}，花费 ${price} 文${short?'，现钱不足':''}">研发 −${price} 文</button>`
  }
  return `<section class="recipe-card">
    <b><em>${food}</em> ${name}${paid?' <span>今日已赏</span>':''}</b>
    ${button}
    <small>${desc}</small>
    <p>${taster}「${quote}」</p>
  </section>`
}

// 生成手账的点歌单与六道秘方。g 为当前店铺。
export function labPage(g) {
  const cash=walletCash(g)
  let cards=''
  for (const id of Object.keys(secretRecipes)) cards+=recipeCard(g,id,cash)
  return `${songCard(g)}<div class="recipe-grid" role="group" aria-label="老街秘制配方">${cards}</div>`
}
