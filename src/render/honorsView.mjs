import {act} from '../core/engine.mjs'
import {walletCash} from '../core/finance.mjs'
import {honors,honorProgress} from '../core/honors.mjs'
import {gold,ink,wood} from '../art/palette.mjs'
import {glint} from '../art/pixels.mjs'
import {width} from './layout.mjs'
import {labPage,tracks} from './labView.mjs'
import {fortunePage,cardPage,almanacPage,drawShareCard,drawPortraits,downloadCard,copyShare} from './socialView.mjs'

const tabs={
  honors:['🏆 荣誉与音乐盒',honorWall],
  fortune:['🎋 每日求签',fortunePage],
  card:['📤 晒战绩名片',cardPage],
  almanac:['📖 街坊人物志',almanacPage],
  lab:['🍳 秘方与点歌',labPage]
}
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

// 组合入口的读屏提示，任一待办变化时标题页同步刷新角标。g 为店铺。
export function honorsLabel(g) {
  const count=g.honors.unlocked.length-g.honors.claimed.length
  return '老街手账'+(count?'，'+count+' 项荣誉待领':'')+(g.social.fortuneDay!==g.day?'，今日可求签':'')+
    (g.lab.songDay!==g.day?'，今日有街坊点歌':'')
}

// 入口优先显示荣誉待领数，其次用红点提醒求签或点歌。g 为店铺。
export function honorsButton(g) {
  const count=g.honors.unlocked.length-g.honors.claimed.length
  const badge=count?`<b class="honor-count" aria-hidden="true">${count}</b>`:
    g.social.fortuneDay!==g.day || g.lab.songDay!==g.day?'<b class="book-dot" aria-hidden="true"></b>':''
  return `<button name="honors" aria-label="${honorsLabel(g)}">📒 老街手账${badge}</button>`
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
function honorWall(g) {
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
  return `<div class="jukebox"><b>🎵 随身音乐盒</b><nav aria-label="随身音乐盒">${music}</nav></div>
    <div class="honor-grid">${wall}</div>`
}

// 生成手账页眉、分页按钮和当前页。g 为店铺，tab 为当前页编号。
export function honorsPage(g,tab='honors') {
  if (!Object.hasOwn(tabs,tab)) throw Error('未知手账页 '+tab)
  const {unlocked,claimed}=g.honors
  let buttons=''
  for (const [id,[title]] of Object.entries(tabs)) {
    const pending=(id==='honors' && unlocked.length>claimed.length) ||
      (id==='fortune' && g.social.fortuneDay!==g.day) || (id==='lab' && g.lab.songDay!==g.day)
    const dot=pending?'<b class="book-dot" aria-label="有待办"></b>':''
    buttons+=`<button name="switchTab" value="${id}" aria-pressed="${tab===id}">${title}${dot}</button>`
  }
  const [title,page]=tabs[tab]
  return `<header><h1 id="heading">📒 老街手账</h1><span>荣誉 ${unlocked.length}/${Object.keys(honors).length}</span>
    <b role="status">现钱 ${walletCash(g)} 文</b><button name="leaveHonors">返回原页</button></header>
    <nav class="book-tabs" aria-label="手账分页">${buttons}</nav>
    <section class="book-page" aria-label="${title}">${page(g)}</section>`
}

// 切页后绘制新挂载的画布，焦点回到选中的页签。article 为手账弹窗，g 为店铺，tab 为目标页编号。
function switchTab(article,g,tab) {
  article.innerHTML=honorsPage(g,tab)
  if (tab==='card') drawShareCard(article.querySelector('.share-card'),g)
  if (tab==='almanac') drawPortraits(article)
  article.querySelector('[name="switchTab"][aria-pressed="true"]').focus({preventScroll:true})
}

// 处理手账操作，返回是否需要存档。article 为弹窗，g 为店铺，sound 为音频控制器，action、arg 为按钮名和值。
export function honorsAction(article,g,sound,action,arg) {
  if (action==='switchTab') {
    switchTab(article,g,arg)
    return false
  }
  if (action==='downloadCard') {
    downloadCard(article)
    return false
  }
  if (action==='copyShare') {
    void copyShare(article,g)
    return false
  }
  if (action==='drawFortune') {
    act(g,action)
    article.innerHTML=honorsPage(g,'fortune')
    article.querySelector('.bamboo').classList.add('shaking')
    article.querySelector('.fortune-slip').focus()
    return true
  }
  if (action==='fulfillSong' || action==='researchRecipe' || action==='toggleRecipe') {
    const scroll=article.querySelector('.book-page').scrollTop
    act(g,action,arg)
    if (action==='fulfillSong') sound.setTrack(g.honors.track)
    article.innerHTML=honorsPage(g,'lab')
    article.querySelector('.book-page').scrollTop=scroll
    const target=action==='fulfillSong'?'[name="switchTab"][value="lab"]':`[name="toggleRecipe"][value="${arg}"]`
    article.querySelector(target).focus({preventScroll:true})
    return true
  }
  if (action!=='setTrack' && action!=='claimHonor') throw Error('未知手账操作 '+action)
  act(g,action,arg)
  if (action==='setTrack') sound.setTrack(arg)
  else sound.cue('honorWin')
  article.innerHTML=honorsPage(g)
  const target=action==='setTrack'?'[name="setTrack"][aria-pressed="true"]':
    g.honors.unlocked.length>g.honors.claimed.length?'[name="claimHonor"]:enabled':'[name="leaveHonors"]'
  article.querySelector(target).focus()
  return true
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
