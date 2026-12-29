import {almanac,bossTitle,buildShareText,fortunes} from '../core/social.mjs'
import {walletCash} from '../core/finance.mjs'
import {honors} from '../core/honors.mjs'
import {guests} from '../core/config.mjs'
import {trophies,visitors} from '../core/cameos.mjs'
import {gold,ink,wood,paper,red} from '../art/palette.mjs'
import {use,box,cut,glint} from '../art/pixels.mjs'
import {calico,food,guest,steam} from '../art/sprites.mjs'
import {cameo,trophy} from '../art/cameoSprites.mjs'

// 筒口前后两层金箍夹住竹签，筒身用阶梯色块画出漆面的明暗。
const bamboo=`<svg class="bamboo" viewBox="0 0 48 56" shape-rendering="crispEdges" aria-hidden="true">
  <path fill="#d49c63" d="M6 50h36v4H6z"/>
  <path fill="${ink}" d="M8 20h32v5H8zM5 8h6v7h3v8H8v-7H5zM14 4h6v18h-6zM21 1h6v22h-6zM29 6h6v16h-6zM37 10h6v7h-3v6h-6v-8h3z"/>
  <path fill="${gold}" d="M6 9h4v7h3v6H9v-7H6zM15 5h4v17h-4zM22 2h4v20h-4zM30 7h4v15h-4zM38 11h4v5h-3v6h-4v-6h3z"/>
  <path fill="${red}" d="M6 9h4v3H6zM15 5h4v3h-4zM22 2h4v3h-4zM30 7h4v3h-4zM38 11h4v3h-4z"/>
  <path fill="${ink}" d="M7 22h34v6h-2v22h-3v2H12v-2H9V28H7z"/>
  <path fill="#962d28" d="M11 27h26v22H11z"/>
  <path fill="#dc4834" d="M13 27h19v21H13z"/>
  <path fill="#ff9861" d="M14 28h2v16h-2z"/>
  <path fill="${gold}" d="M9 24h30v2H9zM11 46h26v2H11zM21 29h6v3h3v3h2v4h-2v3h-3v2h-6v-2h-3v-3h-2v-4h2v-3h3z"/>
  <text x="24" y="40" text-anchor="middle" font-size="9" font-weight="bold" fill="#9d2c22">吉</text>
</svg>`

// 当天未摇签时不沿用昨日签面。g 为店铺。
function todayFortune(g) {
  return g.social.fortuneDay===g.day?fortunes[g.social.fortuneId]:null
}

// 生成红竹签筒、签诗和本日入账结果。g 为店铺。
export function fortunePage(g) {
  const sign=todayFortune(g)
  const slip=sign?`<h2>${sign.name}</h2><p>${sign.poem.replace('，','，<br>')}</p>
    <strong>赏金 +${sign.amount} 文已到账</strong>`:
    `<h2>红竹求签</h2><p>八支签，支支有赏。<br>摇一摇，看看今天的好彩头。</p>
    <strong>每个营业日可求一签</strong>`
  return `<div class="fortune-page">
    <div>${bamboo}<small>第 ${g.day} 天 · 累计 ${g.social.totalFortunes} 签</small></div>
    <section class="fortune-slip" tabindex="-1" aria-label="今日签运">
      ${slip}<button name="drawFortune" class="primary"${sign?' disabled':''}>${sign?'今日已求签':'摇一签'}</button>
    </section></div>`
}

// 签运与赏金在图片和读屏说明中使用相同的文案。g 为店铺。
function fortuneLine(g) {
  const sign=todayFortune(g)
  return sign?`今日签运　${sign.name}　+${sign.amount} 文`:'今日尚未求签'
}

// 生成名片预览、导出按钮和操作回执。g 为店铺。
export function cardPage(g) {
  return `<div class="share-page">
    <canvas class="share-card" width="480" height="270" role="img" aria-label="${buildShareText(g)} ${fortuneLine(g)}"></canvas>
    <div class="share-tools"><strong>掌柜战绩名片</strong>
      <button name="downloadCard" class="primary">下载 PNG</button>
      <button name="copyShare">复制微信口令</button>
      <small class="share-status" role="status">复制后可粘贴到微信聊天。</small>
    </div></div>`
}

// 按名片的固定像素网格绘制招牌、账目、摆件架和签运。canvas 为名片画布，g 为店铺。
export function drawShareCard(canvas,g) {
  canvas.width=480
  canvas.height=270
  const ctx=canvas.getContext('2d')
  if (!ctx) throw Error('无法创建战绩名片画布')
  use(ctx)
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  // 将一行文字居中放入指定栏。text 为内容，x、y 为中心，size 为字号，color 为字色，limit 为最大宽度。
  function label(text,x,y,size,color,limit) {
    ctx.font=`bold ${size}px "Microsoft YaHei","PingFang SC",sans-serif`
    ctx.fillStyle=color
    ctx.fillText(text,x,y,limit)
  }
  const jade='#22544e', cinnabar='#a63327'
  box(0,0,480,270,ink)
  box(4,4,472,262,gold)
  box(7,7,466,256,paper)
  box(10,10,460,70,jade)
  for (let i=0;i<23;i++) cut(10+20*i,9,20,11,i%2?paper:red)
  steam(40,41,0,true)
  food('B',24,42,2)
  glint(70,36,gold)
  label('晨光早点铺 · 掌柜名片',184,35,13,gold,208)
  label(bossTitle(g),184,60,23,paper,216)
  cut(303,33,98,34,wood)
  cut(305,35,94,30,gold)
  label(`营业第${g.day}天`,352,51,15,ink,88)
  ctx.save()
  ctx.scale(2,2)
  calico(206,17)
  ctx.restore()
  glint(459,29,gold)

  const {unlocked,stats}=g.honors, items=g.cameos.trophies
  const columns=[
    ['总财富',`${walletCash(g)+g.finance.deposit} 文`,`斗地主  ${stats.doudizhuWins} 胜`],
    ['送出早饭',`${stats.servedTotal} 份`,`麻将  ${stats.mahjongWins} 胜`],
    ['点亮荣誉',`${unlocked.length} / ${Object.keys(honors).length}`,`摆件  ${items.length} / ${Object.keys(trophies).length}`]
  ]
  for (const [i,[title,value,detail]] of columns.entries()) {
    const x=90+150*i
    if (i) box(x-76,90,2,73,'#e6bc85')
    label(title,x,100,14,wood,138)
    label(value,x,125,22,cinnabar,138)
    label(detail,x,153,15,jade,138)
  }
  box(19,170,442,32,'#f5d9a4')
  if (!items.length) label('摆件架还空着，等街坊来送礼',240,186,13,wood,420)
  for (const [i,id] of items.entries()) {
    const x=240+(i-(items.length-1)/2)*146
    trophy(id,x-58,178)
    label(trophies[id].name,x+11,187,14,wood,110)
  }
  box(19,201,442,3,wood)
  label(fortuneLine(g),240,221,16,cinnabar,420)
  for (const x of [44,436]) glint(x,220,'#d58a2e',4)
  box(10,236,460,24,jade)
  label('https://xiaole-cumt.github.io/pixel-breakfast-shop/',240,249,13,paper,444)
}

// 下载预览中的原尺寸图片。article 为当前手账弹窗。
export function downloadCard(article) {
  const link=document.createElement('a')
  link.download='晨光早点铺-战绩名片.png'
  link.href=article.querySelector('.share-card').toDataURL('image/png')
  link.click()
  article.querySelector('.share-status').textContent='已发起 PNG 下载（480 × 270）。'
}

// 在本次点击内申请写入剪贴板，回执只更新发起操作的页面。article 为手账弹窗，g 为店铺。
export async function copyShare(article,g) {
  const status=article.querySelector('.share-status')
  if (!navigator.clipboard?.writeText) {
    status.textContent='无法访问剪贴板，请用 HTTPS 或本机地址打开游戏。'
    return
  }
  const text=buildShareText(g)
  status.textContent='正在复制微信口令…'
  try {
    await navigator.clipboard.writeText(text)
    status.textContent='微信口令已复制，去聊天框粘贴吧！'
  } catch (error) {
    status.textContent=error.name==='NotAllowedError'?'复制被拒绝，请允许浏览器写入剪贴板。':'复制失败：'+error.message
    if (error.name!=='NotAllowedError') throw error
  }
}

// 夜市客人使用各自的印章，其余街坊沿用白天和奇遇的点阵画像。
const seals={hiroshi:'串',south:'甜',north:'咸'}

// 生成十位街坊的小传，点头像或按回车展开语录。无参数。
export function almanacPage() {
  let cards=''
  for (const {id,name,tag,favorite,bio,quote} of almanac) {
    const portrait=Object.hasOwn(seals,id)?`<b class="street-seal" aria-hidden="true">${seals[id]}</b>`:
      `<canvas data-portrait="${id}" width="34" height="34" aria-hidden="true"></canvas>`
    cards+=`<section><details><summary>${portrait}
      <span><strong>${name}</strong><small>${tag}</small></span><em>听一句</em>
      </summary><blockquote>“${quote}”</blockquote></details>
      <small>最爱 · ${favorite}</small><p>${bio}</p></section>`
  }
  return `<div class="almanac">${cards}</div>`
}

// 将街坊头像绘制在各自的方形画框内。article 为已装入人物志的手账弹窗。
export function drawPortraits(article) {
  for (const canvas of article.querySelectorAll('canvas[data-portrait]')) {
    const id=canvas.dataset.portrait, ctx=canvas.getContext('2d')
    if (!ctx) throw Error('无法创建街坊头像画布 '+id)
    use(ctx)
    if (Object.hasOwn(guests,id)) guest(id,1,2,0,'serve')
    else if (Object.hasOwn(visitors,id)) cameo(id,id==='dora'?16:13,id==='dora'?8:6,0)
    else throw Error('街坊画像编号无效 '+id)
  }
}
