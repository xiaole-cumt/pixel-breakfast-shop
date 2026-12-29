import {act} from '../core/engine.mjs'
import {walletCash} from '../core/finance.mjs'
import {honors,honorProgress} from '../core/honors.mjs'
import {gold,ink,wood} from '../art/palette.mjs'
import {glint} from '../art/pixels.mjs'
import {width} from './layout.mjs'

const tracks={auto:'自动',morning:'晨光微风',festival:'喜庆贺岁',teahouse:'茶室悠闲',night:'老街夜话'}
// 徽章中心的七格点阵依次画出纸袋、纸船、长凳、铺面、钱币等达成条件。
const badges={
  first_bag:['送出早饭','M1 2h1V0h3v2h1v5H1zM3 1v1h1V1z'],
  paper_boat:['收到周伯的纸船','M0 4h7v1H6v1H5v1H2V6H1V5H0zM1 3l3-3v3z'],
  dining_open:['扩建堂食','M0 3h7v1H6v3H5V4H2v3H1V4H0zM1 0h5v2H1z'],
  double_shop:['扩建双开间','M1 0h5v1h1v2H0V1h1zM0 4h1v2h2V4h1v2h2V4h1v3H0z'],
  saver:['存折余额（文）','M1 0h5v1h1v5H6v1H1V6H0V1h1zM2 2v3h3V2z'],
  rich_boss:['总财富（文）','M0 1l2 2 1-3h1l1 3 2-2v4H0zM0 6h7v1H0z'],
  landlord_win:['赢下斗地主','M3 0h1l3 3v2H4v1h1v1H2V6h1V5H0V3z'],
  mahjong_win:['麻将胡牌','M1 0h5v7H1zM2 1v2h1V1zM4 4v2h1V4z'],
  cameo_hero:['通关奇遇或护街','M3 0h3L4 3h2L1 7l2-3H1z'],
  cameo_all:['收集奇遇摆件','M0 2h7v1H0zM1 4h2v3H1zM4 4h2v3H4zM1 0h2v2H1zM4 0h2v2H4z'],
  nian_slayer:['击败年兽','M0 0l2 2h3l2-2v5H6v1H5v1H2V6H1V5H0zM1 3v1h2V3zM4 3v1h2V3z'],
  cat_friend:['抚摸三花猫','M0 1l2 2h3l2-2v5H6v1H1V6H0zM1 4v1h1V4zM5 4v1h1V4z']
}

// 生成入口及待领数量角标。g 为店铺。
export function honorsButton(g) {
  const count=g.honors.unlocked.length-g.honors.claimed.length
  const badge=count?`<b class="honor-count" aria-label="${count} 项待领">${count}</b>`:''
  return `<button name="honors">🏆 荣誉墙${badge}</button>`
}

// 画带双色绶带的像素徽章。path 为中心图案路径，lit 表示荣誉已点亮。
function medal(path,lit) {
  return `<svg width="32" height="36" viewBox="0 0 16 18" aria-hidden="true" shape-rendering="crispEdges">
    <path fill="${lit?'#b83f30':'#94867a'}" d="M3 10h10v8l-5-3-5 3z"/>
    <path fill="${lit?wood:'#81776b'}" d="M4 0h8v2h2v2h2v7h-2v2h-2v2H4v-2H2v-2H0V4h2V2h2z"/>
    <path fill="${lit?gold:'#ded4c1'}" d="M4 1h8v2h2v9h-2v2H4v-2H2V3h2z"/>
    <path fill="${lit?ink:'#81776b'}" fill-rule="evenodd" transform="translate(5 4)" d="${path}"/>
  </svg>`
}

// 生成两栏荣誉和点播控件，沿用主页面的按钮事件委托。g 为店铺。
export function honorsPage(g) {
  const {unlocked,claimed,track}=g.honors, progress=honorProgress(g)
  let music='',wall=''
  for (const [mode,title] of Object.entries(tracks))
    music+=`<button name="setTrack" value="${mode}" aria-pressed="${mode===track}">${title}</button>`
  for (const [id,{name,reward}] of Object.entries(honors)) {
    const [condition,path]=badges[id], [value,goal]=progress[id]
    const lit=unlocked.includes(id), paid=claimed.includes(id)
    // 存款取出后已获得的荣誉仍然保留。
    const state=paid?'claimed':lit?'ready':'locked'
    const action=paid?'已领取':lit?'领 +'+reward+' 文':'赏 '+reward+' 文'
    wall+=`<section data-state="${state}">${medal(path,lit)}
      <div><b>${name}</b><small>${condition} · ${lit?goal:value}/${goal}</small></div>
      <button name="claimHonor" value="${id}" aria-label="${name}，${action}"${state==='ready'?'':' disabled'}>${action}</button>
    </section>`
  }
  return `<header><h1 id="heading">🏆 荣誉墙</h1><span>已点亮 ${unlocked.length}/${Object.keys(honors).length}</span>
    <b role="status">现钱 ${walletCash(g)} 文</b><button name="leaveHonors">返回原页</button></header>
    <div class="jukebox"><b>🎵 随身音乐盒</b><nav aria-label="随身音乐盒">${music}</nav></div>
    <div class="honor-grid">${wall}</div>`
}

// 处理墙内按钮并刷新余额和焦点。article 为弹窗，g 为店铺，sound 为音频控制器，action、arg 为按钮名和值。
export function honorsAction(article,g,sound,action,arg) {
  if (action!=='setTrack' && action!=='claimHonor') throw Error('未知荣誉墙操作 '+action)
  act(g,action,arg)
  if (action==='setTrack') sound.setTrack(arg)
  else sound.cue('honorWin')
  article.innerHTML=honorsPage(g)
  const target=action==='setTrack'?'[name="setTrack"][aria-pressed="true"]':
    g.honors.unlocked.length>g.honors.claimed.length?'[name="claimHonor"]:enabled':'[name="leaveHonors"]'
  article.querySelector(target).focus()
}

// 绘制单项解锁横幅。art 为渲染器画具，id 为荣誉编号，ms 为该条展示毫秒数。
export function drawHonorBanner(art,id,ms) {
  if (ms<0 || ms>=2800) return
  const {name,reward}=honors[id], x=width/2
  const y=2-Math.round(24*(1-Math.min(1,ms/220,(2800-ms)/220)))
  art.tile(x-128,y,256,21,gold,wood)
  for (const offset of [-116,116]) glint(x+offset,y+9,'#fff9df')
  art.label('🏆 解锁荣誉「'+name+'」· 可领 +'+reward+' 文',x,y+9,10,ink)
}
