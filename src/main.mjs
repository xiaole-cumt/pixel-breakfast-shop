import {guests, recipes, upgrades} from './core/config.mjs'
import {act, advance, createGame, durations, exportSave, restoreGame, hz} from './core/engine.mjs'
import {cards, choices} from './core/events.mjs'
import {goods, preview, price, recipe, regulars, regularTicket, stations} from './core/market.mjs'
import {groups} from './core/orders.mjs'
import {clock, signed} from './core/format.mjs'
import {validateFinance, walletCash, creditReward} from './core/finance.mjs'
import {recordHeroSpotlight, syncHonors, validateHonors} from './core/honors.mjs'
import {validateSocial} from './core/social.mjs'
import {validateLab} from './core/recipesLab.mjs'
import {validateDecor} from './core/decor.mjs'
import {validateFestival, createFestivalGame, advanceFestival, festivalInput} from './core/festival.mjs'
import {createNightMarket, advanceNight, nightAction, settleNightMarket} from './core/nightMarket.mjs'
import {advanceRush, buildRushShareText, createRush, rushAction, rushRank, validateRush} from './core/rush.mjs'
import {festivalTitles, showFestival, greet, festivalControls, updateFestival, festivalKey} from './render/festivalView.mjs'
import {createParlor} from './render/parlorView.mjs'
import {stories, trophies, visitors, createMiniGame} from './core/cameos.mjs'
import {introActs, sleepDuration} from './render/cutscenes.mjs'
import {controls, nightControls, rushControls, rushKeys, height, width, catArea} from './render/layout.mjs'
import {createRenderer, illustration, renderHonor} from './render/renderer.mjs'
import {honorsLabel, honorsButton, honorsPage, honorsAction} from './render/honorsView.mjs'
import {decorButton, decorPage, decorAction, paintDecor} from './render/decorView.mjs'
import {createTutorial, advanceTutorial, skipTutorial, shouldFreezeForTutorial,
  createJuice, onDeliverJuice, onPetJuice} from './render/tutorial.mjs'
import {SoundEngine} from './audio/soundEngine.mjs'

// 查找页面必需节点。selector 为入口页面中的选择器。
function element(selector) {
  const node=document.querySelector(selector)
  if (!node) throw Error('晨光早点铺缺少页面节点 '+selector)
  return node
}

const shop=element('#shop'), scene=element('#scene'), actions=element('#actions')
const overlay=element('#overlay'), article=element('#overlay article')
const saveKey='pixel-breakfast-shop:v0.2'
// 首日尚无可导出的晨前计划，单独记录是否看过序章。
const introKey=saveKey+':introSeen'
const firstAccount=saveKey+':firstAccount'
const firstFestival=saveKey+':firstFestival'
const firstHonors=saveKey+':firstHonors'
const firstSocial=saveKey+':firstSocial'
const firstDecor=saveKey+':firstDecor'
const firstRush=saveKey+':firstRush'
const firstLab=saveKey+':firstLab'
const firstSeed=saveKey+':firstSeed'
const guidedKey='pixel-breakfast-shop:guided'
const saved=localStorage.getItem(saveKey)
const game=saved===null?firstDayGame():restoreGame(saved)
if (saved===null) {
  game.cameos.introSeen=localStorage.getItem(introKey)==='true'
  const account=localStorage.getItem(firstAccount)
  if (account!==null) {
    game.finance=JSON.parse(account)
    validateFinance(game.finance,1)
  }
  const festival=localStorage.getItem(firstFestival)
  if (festival!==null) {
    game.festival=JSON.parse(festival)
    validateFestival(game.festival,1)
  }
  const honors=localStorage.getItem(firstHonors)
  if (honors!==null) {
    game.honors=JSON.parse(honors)
    validateHonors(game.honors,1)
  }
  const social=localStorage.getItem(firstSocial)
  if (social!==null) {
    game.social=JSON.parse(social)
    validateSocial(game.social,1)
  }
  const decor=localStorage.getItem(firstDecor)
  if (decor!==null) {
    game.decor=JSON.parse(decor)
    validateDecor(game.decor,1)
  }
  const rush=localStorage.getItem(firstRush)
  if (rush!==null) {
    game.rush=JSON.parse(rush)
    validateRush(game.rush,1)
  }
  const lab=localStorage.getItem(firstLab)
  if (lab!==null) {
    game.lab=JSON.parse(lab)
    validateLab(game.lab,1)
  }
  syncHonors(game,false)
}
const feedback={tutorial:createTutorial(saved!==null || localStorage.getItem(guidedKey)==='true'),juice:createJuice()}
const sound=new SoundEngine(), draw=createRenderer(scene,feedback)
sound.setFestival(game.festival.enabled)
sound.setTrack(game.honors.track)
const banner=document.createElement('canvas')
banner.className='honor-banner'
banner.hidden=true
shop.append(banner)
const announcements=[]
let bannerStart=null
const buttons=new Map()
const lifetime={flip:0.18, steamSplash:0.5, lack:0.35, collect:0.5, serve:0.4, leave:0.4}
let lined=false
let parlor=null
let gallery=false, sequence=null
let wall=false, decorOpen=false, spotlight=null
let effects=[], currentView='', elapsed=0, lastTime=0, titleFrame=-1

// 首日还没有晨前存档，单独保留种子，刷新后仍由同一位街坊点歌。无参数。
function firstDayGame() {
  const savedSeed=localStorage.getItem(firstSeed)
  if (savedSeed!==null) return createGame(JSON.parse(savedSeed))
  const [seed]=crypto.getRandomValues(new Uint32Array(1))
  localStorage.setItem(firstSeed,JSON.stringify(seed))
  return createGame(seed)
}

// 生成街坊入口，营业暂停时不挂夜市与厨王赛招牌。无参数。
function streetLinks() {
  const fair=game.festival.enabled?'<button name="festival">新春庙会</button>':''
  const games=game.paused?'':'<button name="night">🌙 深夜宵夜</button><button name="rush">🔥 厨王赛</button>'
  return `<div class="street-links"><button name="parlor" value="lobby">老街茶室</button>
    <button name="parlor" value="bank">老街钱庄</button>${games}${fair}</div>`
}

// 同步账户、装潢、荣誉、求签、秘方、点歌、厨王榜和新春进度，保留晨前店面。无参数。
function saveAccount() {
  if (game.day===1) {
    validateFestival(game.festival,1)
    validateHonors(game.honors,1)
    validateSocial(game.social,1)
    validateDecor(game.decor,1)
    validateRush(game.rush,1)
    validateLab(game.lab,1)
    localStorage.setItem(firstAccount,JSON.stringify(game.finance))
    localStorage.setItem(firstFestival,JSON.stringify(game.festival))
    localStorage.setItem(firstHonors,JSON.stringify(game.honors))
    localStorage.setItem(firstSocial,JSON.stringify(game.social))
    localStorage.setItem(firstDecor,JSON.stringify(game.decor))
    localStorage.setItem(firstRush,JSON.stringify(game.rush))
    localStorage.setItem(firstLab,JSON.stringify(game.lab))
    return
  }
  const morning=restoreGame(localStorage.getItem(saveKey))
  if (morning.day!==game.day) throw Error('钱庄与晨前存档日期不一致')
  morning.finance=game.finance
  morning.festival=game.festival
  morning.honors=game.honors
  morning.social=game.social
  morning.decor=game.decor
  morning.rush=game.rush
  morning.lab=game.lab
  localStorage.setItem(saveKey,exportSave(morning))
}

// 重新开店或转入正式晨前存档后清理首日记录。无参数。
function clearFirstDay() {
  for (const key of [firstAccount,firstFestival,firstHonors,firstSocial,firstDecor,firstRush,firstLab,firstSeed])
    localStorage.removeItem(key)
}

// 关闭街坊弹层，恢复来时的页面、摊位和入口焦点。无参数。
function leaveParlor() {
  const entry=parlor.entry
  parlor=null
  saveAccount()
  present(performance.now())
  shop.querySelector(`[name="parlor"][value="${entry}"]`).focus({preventScroll:true})
}

const choiceNames={steady:'稳妥',bold:'趁势',heart:'还人情'}
const notices={
  rain:{
    note:'骑手晚到 4 秒，询价照常。取餐窗改为 07:00–07:08、07:42–07:50。',
    steady:'收起外卖牌，06:46 小唐多等 6 秒',
    bold:'06:54 许姨加点鸡蛋饼，照价另加 3 文',
    heart:'07:36 多送周伯一杯豆浆'
  },
  snow:{
    note:'街沿积了雪，许姨捎话问明早的葱油饼。',
    steady:'撤下 07:18 的葱油饼单，不计离开',
    bold:'07:18 改做两张葱油饼，32 秒内交齐收 13 文',
    heart:'07:54 多送阿岚一只菜包'
  },
  cold:{
    note:'营业时每锅豆浆多煮 2 秒，开门预制照常。',
    steady:'套上许姨的保温套，豆浆照常出锅',
    bold:'06:00、06:54 各加点一杯豆浆，每杯另加 1 文',
    heart:'06:00 多送许姨一杯豆浆'
  },
  market:{
    note:'菜包按笼让利，开门预制也算。订筐另付，不打红签折扣。',
    steady:'明早第一笼菜包省 1 文',
    bold:'今晚付 2 文订筐，明早前四笼菜包各省 1 文',
    heart:'06:54 多送许姨一只菜包'
  },
  press:{
    note:'巷报来拍早市，镜头对准了 06:32 阿岚的那张票。',
    steady:'06:32 阿岚多等 6 秒',
    bold:'06:32 阿岚加点葱油饼，照价另加 5 文',
    heart:'06:32 原单豆浆免单，照交一杯，少收 3 文'
  }
}

// 汇总已选牌面与整单回礼。eventId 为特殊牌号，choice 为玩家选择。
function eventDetail(eventId,choice) {
  const notice=notices[eventId]
  if (!notice || !choices.includes(choice)) throw Error('巷口消息选项无效 '+eventId+' '+choice)
  return notice[choice]+(choice==='heart'?'，交齐得 1 人情':'')
}

// 桌面按整数倍放大，窄屏和触屏用满可用宽高，画布始终按整数倍采样。无参数。
function resize() {
  const fit=Math.min(window.innerWidth/width,window.innerHeight/height)
  const touch=window.matchMedia('(max-width:760px), (pointer:coarse)').matches
  const scale=touch?fit:Math.min(fit,Math.max(1,Math.floor(fit)))
  shop.style.width=width*scale+'px'
  const pixels=Math.ceil(Math.max(1,scale)*window.devicePixelRatio)
  scene.width=width*pixels
  scene.height=height*pixels
  banner.width=width*pixels
  banner.height=24*pixels
  draw(game,sound,effects,performance.now(),lined,sequence)
}

// 生成手账中的像素插图占位。id 是菜号或纸船标识。
function icon(id) {
  if (id==='boat') return '<canvas class="gift" data-icon="boat" aria-label="旧报纸折的小船"></canvas>'
  return `<canvas data-icon="${id}" aria-hidden="true"></canvas>`
}

// 生成旧票上的客名和菜品。key 是熟客代号，shop 为实装或试摆的店面。
function oldSlip(key,shop) {
  let text=guests[key].name+'的旧票'
  for (const id of regularTicket(shop,key).dishes) text+=' '+icon(id)+recipes[id].short
  return text
}

// 汇总蓝票所需菜品与交付时段。group 是当日或次日团单。
function groupSummary(group) {
  const counts=new Map()
  for (const id of group.dishes) counts.set(id,counts.has(id)?counts.get(id)+1:1)
  let text=group.name+'　'+clock(group.opensAt)+'–'+clock(group.dueAt)
  for (const [id,n] of counts) text+=' '+recipes[id].short+'×'+n
  return text
}

// 展示当天预告、预制批次与次日设备。无参数。
function preparation() {
  const {day,shop,eventId,choice}=game
  const guided=day===1 && feedback.tutorial.step!=='done'
  const sale=eventId==='market' && choice!=='heart'
  let batches=''
  for (const id of game.group?game.group.prep:['B','M']) {
    const r=recipe(shop,id)
    const discounted=id==='M'?shop.milkSale:sale
    batches+=`<button name="choose" value="${id}" ${guided && id==='M'?'disabled':''}>${icon(id)}${r.name} × ${r.yield}
      <small>食材费 ${r.cost-Number(discounted)} 文</small></button>`
  }
  const regular=day===2 && game.pinned?'周':shop.regular
  const note=regular?`<p class="note gray">${oldSlip(regular,shop)}　${clock(regulars[regular].at)} 到</p>`:''
  const blue=game.group?`<p class="note blue">${groupSummary(game.group)}<br>按蓝票预制一批，成品仍可零售。</p>`:''
  const parts=[]
  for (const key of Object.keys(game.stations)) {
    const id=shop.parts[key]
    if (id) parts.push(goods[id].name)
  }
  const equipment=parts.length?`<small>已装好 · ${parts.join(' / ')}${day===2?'，'+upgrades[game.upgrade].effect:''}</small>`:''
  let forecast=day===1?'先来的是买包子和豆浆的周伯。':'高峰有三张饼单挨得近。'
  let streetCount=0
  for (const row of game.schedule) if (!row.table) streetCount++
  if (day>=3) forecast=['街坊 '+streetCount+' 单',shop.table && '甲桌 2 单',shop.tableB && '乙桌 2 单',
    shop.fryer && '油条',shop.skillet && '生煎',shop.deliveryOpen && '外卖 2 趟'].filter(Boolean).join(' · ')
  const news=eventId==='plain'?'':`<p class="today"><strong>${cards[eventId].name} · ${choiceNames[choice]}</strong>
    ${eventDetail(eventId,choice)}${eventId==='rain' && shop.deliveryOpen?' · 骑手晚 4 秒':''}${eventId==='cold' && choice!=='steady'?' · 煮浆多 2 秒':''}</p>`
  const extra=shop.extra?`竹匾另备${recipes[shop.extra].short} × ${recipe(shop,shop.extra).yield}，照计食材费。`:'选一批，开门时直接放上备餐台。'
  return `<h1 id="heading">第${game.day}天 · 开门备料</h1>
    <p>${forecast}</p>${news}
    ${note}${equipment}${blue}
    <div class="row prep">${batches}</div>
    <p>${guided?'先备好菜包，开门后跟着箭头煮豆浆。跳过引导可自由备料。':extra}</p>
    <small>${day===1?'点工位制作，熟了点收餐，再点金边小票交付。':'已存至今晨 · 现钱 '+walletCash(game)+' 文'+(shop.milkSale?' · 首批豆浆省 1 文':'')}</small>
    <div class="row"><button class="primary" name="open">开门营业</button><button name="gallery">奇遇图鉴</button>
      ${guided?'<button name="skipTutorial">跳过引导</button>':''}
      ${day>=2?'<button name="restart">重新开店</button>':''}</div>`
}

// 按实际设备列出配方、单价、图例和音频开关。无参数。
function pausePage() {
  let rows=''
  for (const id of Object.keys(game.stock)) {
    const r=recipe(game.shop,id), part=game.shop.parts[r.station]
    const turn=id==='J'?(part==='sealLid'?'自动淋水':'淋水'):id==='Y'?'抖筷':part==='flipper'?'自动翻面':'翻面'
    const finish=id==='J'?'揭盖':part==='tap'?'自动盛杯':part==='autoLift'?'自动捞起':id==='Y'?'捞起':'收餐'
    rows+=`<tr><td>${icon(id)}${r.name}</td><td>${id==='J'?'排包 → ':''}${durations(game,id).join(' 秒 → '+turn+' → ')} 秒 → ${finish}</td>
      <td>${r.yield}</td><td>${r.cost}</td><td>${r.price}</td></tr>`
  }
  return `<div class="street-heading"><h1 id="heading">暂停 · 早点配方</h1>${streetLinks()}</div>
    <small>第${game.day}天　${clock(game.tick/hz)}　客人和炉火都在等你</small>
    <table class="recipes"><thead><tr><th>早点</th><th>工序</th><th>每批</th><th>批成本</th><th>单价</th></tr></thead>
    <tbody>${rows}</tbody></table>
    <p>铁铲翻面，${game.shop.fryer?'长筷抖筷，':''}${game.shop.skillet?'水壶淋水，':''}托盘收餐。${game.shop.table || game.shop.tableB?'点桌牌上齐。':''}${game.group?'蓝票开窗后整交。':''}</p>
    ${game.shop.deliveryOpen?`<small>封袋需 3 秒${game.shop.owned.includes('tier2')?'，骑手窗独立':'，期间占甲桌'}。封好后 6 秒内递窗得好评，加衬延至 10 秒。<br>
      纸袋 ${game.shop.bag} · 内衬 ${game.shop.liner} · 好评 ${game.shop.stars}/3 · 回头客签 ${game.shop.vouchers.length} 张</small>`:''}
    <small>金边对勾可交付，红色卷角催单，缺货时餐盘会闪红。</small>
    <div class="row options"><button name="toggle" value="music"></button>
      <button name="toggle" value="effects"></button><button name="gallery">奇遇图鉴</button>${honorsButton(game)}${decorButton()}
      <button class="primary" name="resume">继续营业</button></div>`
}

// 只列过期帧记录的缺口、加热余时与同款封袋。miss 为首张漏单快照或空值。
function missNote(miss) {
  if (miss===null) return ''
  const channels={street:'街坊',table:'堂食',group:'团单',delivery:'外卖'}
  if (!Object.hasOwn(channels,miss.channel)) throw Error('未知漏单渠道 '+miss.channel)
  const facts=[]
  for (const {id,count,remaining,bagIds} of miss.items) {
    const heat=remaining===null?'':'，'+stations[recipes[id].station]+'还差 '+Math.ceil(remaining*10)/10+' 秒'
    const bags=bagIds.length?'，同款已装入 '+bagIds.join('、'):'，同款未封袋'
    facts.push(`<span>缺 ${recipes[id].short} × ${count}${heat}${bags}</span>`)
  }
  return `<aside class="miss"><strong>首张漏单 · ${clock(miss.at)} · ${channels[miss.channel]} ${miss.id}</strong>
    <div>${facts.length?facts.join(''):'餐已备齐，过时未交付'}</div></aside>`
}

// 读取唯一结算页，展示清台前的余货和未收批次。无参数。
function ledger() {
  const p=game.pages[game.day-1]
  let stock=''
  for (const id of Object.keys(p.stock)) stock+=`<span>${icon(id)}${recipes[id].short} × ${p.stock[id]}</span>`
  const next=game.cameos.pendingQueue.length?'赴约 · 老街奇遇':p.day===7?'看老街合照':p.day>=3?'去许姨的早市':p.day===2?'两日回顾':game.servedZhou?'翻看周伯的小票':'添置设备'
  let details=''
  if (p.day>=3 && game.shop.owned.includes('tier1')) {
    const sales=p.salesByChannel
    details=`<small>街坊 ${sales.street} · 堂食 ${sales.table} · 外卖 ${sales.delivery} · 团单 ${sales.group} · 散袋费 ${p.bagFees} 文</small>`
    if (p.deliveries.length) details+=`<small>封袋未取 ${p.waste.length} 单 · 好评 ${game.shop.stars}/3 · 回头客签 ${game.shop.vouchers.length} 张</small>`
    const b=p.group
    if (b) details+=`<p class="note blue">${b.name} · ${b.status==='delivered'?'已交付':'失约，下次停询'}　
      预制 ${b.prepared.length} 份 · 另售同款 ${b.diverted.length} 份 · 缺 ${b.lack.length} 份</p>`
  }
  return `<div class="street-heading"><h1 id="heading">第${p.day}天 · 收摊账本</h1>${streetLinks()}</div>
    <p>送达 ${p.served} 单　离开 ${p.left} 单${p.day>=3?'　维护 '+p.upkeep+' 文　人情 +'+p.earned:''}</p>
    <div class="totals"><span>营业额<b>${p.income}</b></span><span>食材费<b>${p.cost}</b></span>
      <span>净收入<b>${signed(p.net)}</b></span><span>账面余额<b>${p.balance}</b></span><span>现钱<b>${walletCash(game)}</b></span></div>
    ${details}${missNote(game.firstMiss)}
    <small>昨日结余 ${p.opening} 文　·　灶上未收 ${p.pending} 批已计费　·　以下余货收摊清空</small>
    <div class="stock">${stock}</div>
    <div class="row"><button class="primary" name="next">${offerSpotlight()?'下一步 · 巷口有动静':next}</button>${honorsButton(game)}${decorButton()}
      ${p.day>=3?'<button name="replayDay">重玩今天</button>':''}</div>`
}

// 首日护街独立于图鉴，已领过红包或已通关正式剧情时不再邀约。无参数。
function offerSpotlight() {
  return game.day===1 && !game.honors.heroSpotlight && !game.cameos.completed.includes('ultra_kaiju')
}

// 将首日委托和战斗操作放在同一张卡上。无参数。
function rescue() {
  return `<div class="ribbon">突发大事件 · 老街告急</div>
    <h1 id="heading">大古捂着肚子冲进早点铺！</h1>
    <div class="appeal">${icon('ultra')}<p>“老板救命！昨晚吃坏了肚子，怪兽偏偏这会儿来了。神光棒借你，替我顶 25 秒，我马上回来换班！”</p></div>
    <p class="bounty">${icon('spark')}首日护街奖 +20 文　·　点亮「光与奇遇」</p>
    <small>${tips.ultra_kaiju}</small>
    <div class="row"><button name="defend" class="primary">⚡ 接过神光棒！变身打怪兽</button>
      <button name="continueEvening">先去选设备，改天再打</button></div>`
}

// 展示独立护街收入和可去的街坊场所，关闭过大年时保留常驻入口。无参数。
function destinations() {
  return `<div class="ribbon">首日护街成功</div>
    <h1 id="heading">老街生活正式开启！</h1>
    <p class="bounty">护街红包 +20 文已到账　·　现钱 ${walletCash(game)} 文</p>
    <p>大古：“多亏你守住了老街，明早我还来喝豆浆！”</p>
    <div class="destinations"><button class="primary" name="continueEvening">继续添置厨具设备</button>
      <button name="parlor" value="lobby">去老街茶室赢周伯铜钱</button>
      ${game.festival.enabled?'<button name="festival">去新春庙会打年兽</button>':''}</div>`
}

// 展示第七夜的街坊合照与七日结算，保留继续、重玩及重开三个入口。无参数。
function album() {
  const {served,balance,boat,hearts}=game.album
  return `<h1 id="heading">第七夜 · 老街合照</h1>
    <canvas data-icon="album" role="img" aria-label="晨光早点铺匾下，周伯、小唐、阿岚、许姨与窗台的三花猫、旧报纸船合影"></canvas>
    <div class="totals"><span>七日送达<b>${served} 单</b></span><span>七日结余<b>${balance} 文</b></span>
      <span>旧报纸船<b>${boat?'已收到':'未收到'}</b></span><span>人情<b>${hearts} 点</b></span></div>
    <div class="row"><button class="primary" name="next">明天继续营业</button>
      <button name="replayDay">重玩第 7 天</button><button name="reset">重新开店</button></div>`
}

// 展示周伯的首日小票，是否夹票由玩家决定。无参数。
function story() {
  return `<h1 id="heading">给你夹张票</h1>
    <p class="note">周伯　${icon('B')}菜包一只　${icon('M')}豆浆一杯</p>
    <p class="quote">“明早先扫后街，七点半过了才来。<br>还吃这个。”</p>
    <small>夹在窗边，明早就能照着旧票提前备餐。</small>
    <div class="row"><button name="pin" value="yes">夹在窗边</button>
      <button name="pin" value="no">收进账本</button></div>`
}

// 列出首日升级选项，负余额时仍可不买设备。无参数。
function equipmentShop() {
  const balance=walletCash(game)
  let options=''
  for (const [id,u] of Object.entries(upgrades)) {
    const short=u.cost>0 && balance<u.cost
    options+=`<button name="buy" value="${id}" ${short?'disabled':''}>
      <b>${u.name}</b><span>${u.effect}</span><span>${u.cost} 文${short?' · 不足':''}</span></button>`
  }
  return `<h1 id="heading">添置设备</h1><p>现钱还有 <strong>${balance}</strong> 文，明早用哪件？</p>
    <div class="upgrades">${options}</div><p><small>任选一项进入第二天，余额随账本结转。</small></p>`
}

// 汇总两天的实收与升级支出，按周伯的交付结果展示回礼。无参数。
function review() {
  const [first,second]=game.pages
  let memory=''
  if (game.boat) memory=`${icon('boat')}<p>周伯：“我这扫帚还没搁稳，你就装好啦。喏，给你折的。”</p>`
  else if (game.servedZhou) memory='<p>周伯：“谢谢你，明早见！”</p>'
  let rows=''
  for (const p of game.pages) rows+=`<tr><td>第${p.day}天</td><td>${p.served}</td><td>${p.income}</td>
    <td>${p.cost}</td><td>${signed(p.net)}</td><td>${p.spent}</td><td>${p.balance}</td></tr>`
  return `<h1 id="heading">两日回顾</h1>${memory}
    <table><thead><tr><th>早市</th><th>送达</th><th>营业额</th><th>食材费</th><th>净收入</th><th>设备</th><th>余额</th></tr></thead>
      <tbody>${rows}</tbody></table>
    <p>两个清晨，送出 <strong>${first.served+second.served}</strong> 袋早饭，结余 <strong>${second.balance}</strong> 文。</p>
    <div class="row"><button class="primary" name="next">明早照常开门</button>
      <button name="reset">重新开店</button></div>`
}

const stalls={news:'巷口消息',front:'店面与锅位',parts:'三灶改件',pans:'新锅改件',routes:'外卖与蓝票',friends:'熟客与竹匾'}
const pans=['fryer','skillet']
let stall='front'

// 生成试摆选项。value 为操作码，title 和 detail 为标题和说明，on 表示选中，locked 表示尚未解锁。
function option(value,title,detail,on,locked=false) {
  return `<button name="plan" value="${value}" aria-pressed="${on}" ${locked?'disabled':''}>
    ${title}<small>${detail}</small></button>`
}

// 标出当晚实际售价和红签商品。id 为商品号。
function offer(id) {
  const amount=price(id,game.sale)+' 文'
  return game.sale===id?`<em>红签 ${amount}</em>`:amount
}

// 展示扩建、开桌、开窗和两口新锅的挂牌状态。shop 为试摆后的店面。
function frontStall(shop) {
  const rainClosed=game.tomorrow.eventId==='rain' && game.draft.choice==='steady'
  const built=game.shop.owned.includes('tier1'), full=game.shop.owned.includes('tier2')
  const dining=shop.owned.includes('tier1'), double=shop.owned.includes('tier2')
  const tier=built?'tier2':'tier1'
  let rows=option('expand',goods[tier].name+' · '+(full?'已扩建':offer(tier)),
    built?'添乙桌、独立骑手窗和第五灶 · 总维护 5 文':'添甲桌、骑手窗和第四灶 · 维护 2 文',full || game.draft.expand,full)
  rows+=option('deliveryOpen','骑手窗 · '+(shop.deliveryOpen?'接外卖':'歇业'),
    rainClosed?'春雨 · 稳妥，明早收牌':!dining?'沿墙堂食后可开窗':double?'独立封袋，不占桌':'封袋 3 秒占用甲桌',shop.deliveryOpen,!dining || rainClosed)
  rows+=option('table','甲桌 · '+(shop.table?'开桌':'倒扣椅子'),'06:24 鸡蛋饼、07:28 葱油饼，各配豆浆',shop.table,!dining)
  rows+=option('tableB','乙桌 · '+(shop.tableB?'开桌':'倒扣椅子'),double?'06:08 菜包、07:40 鸡蛋饼，各配豆浆':'双开间后可开桌',shop.tableB,!double)
  for (const key of pans) {
    const oil=key==='fryer', other=oil?'skillet':'fryer'
    const bought=game.shop.owned.includes(key), pending=game.draft.smith===key
    const occupied=!double && shop[other] && game.draft.smith!==other
    const desc=oil?'下坯 3 秒 → 抖筷 3 秒 → 捞起':'排包 5 秒 → 淋水 5 秒 → 揭盖'
    const status=bought?'已买':pending?'撤销购买':offer(key)
    rows+=option('smith-'+key,icon(oil?'Y':'J')+goods[key].name+' · '+status,
      !dining?'扩建后可买，可同晚添锅':occupied?'请先卸下'+stations[other]:desc,bought || pending,bought || !dining || occupied)
    const locked=!shop.owned.includes(key) || (!double && (shop[other] || game.draft.smith===other))
    rows+=option('hang-'+key,(oil?'油条':'生煎')+' · '+(shop[key]?'已挂牌':'未挂牌'),
      oil?'06:16、07:02 替换葱油饼':'06:32、07:10 替换鸡蛋饼，旧票同步',shop[key],locked)
  }
  return '<div class="pairs front">'+rows+'</div><small>每晚限购一口锅或一件改件，改选会替换原采购。关桌仍计维护，零交付免维护。</small>'
}

// 展示耗材余量与按目标日期轮替的团单。shop 为试摆后的店面，source 是可询团体号或空值。
function routesStall(shop,source) {
  const dining=shop.owned.includes('tier1')
  let rows=''
  for (const [id,field] of [['bag','buyBags'],['liner','buyLiners']]) {
    const item=goods[id], n=game.draft[field]
    const full=shop[id]+item.quantity>item.cap
    const status=n?'已选 '+n+' 组':full?'库存已满':offer(id)+' / '+item.quantity+(id==='bag'?' 只':' 张')
    const next=full?'再点清空选购':n?'再点加购 '+price(id,null)+' 文':'点选加购'
    rows+=option('supply-'+id,item.name+' · '+status,'库存 '+shop[id]+'/'+item.cap+' · '+next,n>0,!dining || (!n && full))
  }
  if (source===null) {
    rows+='<div class="invitation">'+(dining?'上次失约，明早暂停询单':'扩建沿墙堂食后可购买耗材、接蓝票')+'</div>'
  } else {
    const b=groups[source]
    rows+='<div class="invitation">'+groupSummary(b)+'<small>普通预制限'+(b.prep.length===1?'豆浆':'菜包或豆浆')+'，不锁货。过窗失约，该团下次停询。</small></div>'
    rows+=option('group-'+source,'接下蓝票','整单交付 · 守约多收 4 文，得 1 人情',shop.group===source)
    rows+=option('declineGroup','谢绝','不扣钱，不影响下次询单',shop.group===null)
  }
  return '<div class="pairs routes">'+rows+'</div><small>内衬延长 4 秒好评期，取餐截止不变。满 3 朵换回头客签，次日起首单多收 3 文。</small>'
}
// 按灶列出原装、已有和可买的改件。shop 为试摆后的店面，当前摊签决定显示哪组灶。
function partsStall(shop) {
  let rows=''
  for (const [key,name] of Object.entries(stations)) {
    if (pans.includes(key)!==(stall==='pans')) continue
    const locked=pans.includes(key) && !game.shop.owned.includes(key)
    rows+=option('original-'+key,name,locked?'购锅后次晚开放':'原装 · 免费',!locked && shop.parts[key]===null,locked)
    for (const [id,item] of Object.entries(goods)) if (item.station===key) {
      const owned=game.shop.owned.includes(id)
      const status=owned?'免费换装':game.draft.smith===id?'撤销购买':offer(id)
      rows+=option('smith-'+id,item.name+' · '+status,item.effect,shop.parts[key]===id,locked)
    }
  }
  return `<div class="parts">${rows}</div><small>每晚新买一件，点新件即替换采购。已购可免费换装，换装不退货。</small>`
}

// 展示熟客资格、竹匾来源和额外批次。shop 是试摆后的店面。
function friendsStall(shop) {
  const d=game.draft
  let tickets=''
  for (const [key,guest] of Object.entries(regulars)) {
    const eligible=game.eligible.includes(key)
    tickets+=option('regular-'+key,oldSlip(key,shop),eligible?clock(guest.at)+' 到店 · 再点取下':'今日未送达',shop.regular===key,!eligible)
  }
  let extra=''
  for (const id of ['B','M']) {
    const r=recipe(shop,id)
    const sale=id==='B' && game.tomorrow.eventId==='market' && ['steady','bold'].includes(d.choice)
    const cost=sale?'菜包按特价笼数计费':id==='M' && shop.milkSale?'首批豆浆省 1 文':'开门记食材费 '+r.cost+' 文'
    extra+=option('extra-'+id,icon(id)+'加备'+r.short+' × '+r.yield,cost,d.extra===id,!shop.tray && !d.free)
  }
  return `<div class="pairs">${tickets}
    ${option('tray','加备竹匾 · '+(game.shop.tray?'已备一张':offer('tray')),'可留到以后，每早最多加备一批',shop.tray,game.shop.tray)}
    ${option('free','请许姨捎竹匾 · 2 人情','兑换即用，不能同时自购',d.free,game.shop.hearts<2)}
    ${extra}</div><small>只夹一张旧票，客人到店时备齐并成功交付，得 1 人情。</small>`
}

// 展示明日特殊牌和三种处理方式，切摊后保留选择。无参数。
function newsStall() {
  const {eventId}=game.tomorrow
  const notice=notices[eventId]
  if (!notice) throw Error('没有可选的巷口消息 '+eventId)
  let options=''
  for (const id of choices) {
    options+=`<button name="chooseEvent" value="${id}" aria-pressed="${game.draft.choice===id}">
      <canvas data-icon="${id}" aria-hidden="true"></canvas>
      <b>${choiceNames[id]}</b><small>${eventDetail(eventId,id)}</small></button>`
  }
  return `<div class="news"><div class="headline"><b>明日 · ${cards[eventId].name}</b>${notice.note}</div>
    <div class="choices" role="group" aria-label="巷口消息三选一">${options}</div></div>
    <small>选一项，结账前可改选。红心赠品也要备齐，整票交付才算加价和人情。</small>`
}

// 汇总各摊位的草稿和买后余额，不结账。无参数。
function evening() {
  const {shop,spent,cart,offer:source,event,purchases}=preview(game)
  const cash=walletCash(game), balance=cash-spent, affordable=spent===0 || balance>=0
  const special=event.eventId!=='plain', pending=special && event.choice===null
  const tag=game.sale==='milk'?'明早首批豆浆省 1 文':
    goods[game.sale].name+' '+goods[game.sale].cost+' → '+price(game.sale,game.sale)+' 文'
  let tabs=''
  for (const [id,title] of Object.entries(stalls)) {
    if (id==='news' && !special) continue
    const status=id==='news'?`<small>${cards[event.eventId].name} · ${pending?'待选':choiceNames[event.choice]}</small>`:''
    tabs+=`<button name="stall" value="${id}" aria-pressed="${stall===id}">${title}${status}</button>`
  }
  const items=[]
  for (const id of new Set(cart)) {
    const n=id==='bag'?game.draft.buyBags:id==='liner'?game.draft.buyLiners:1
    items.push(goods[id].name+(n>1?'×'+n:''))
  }
  if (shop.free) items.push('人情换匾')
  for (const item of purchases) if (item.id==='crate') items.push('订筐 '+item.paid+' 文')
  const body={news:newsStall,front:frontStall,parts:partsStall,pans:partsStall,routes:routesStall,friends:friendsStall}[stall](shop,source)
  const plain=game.day>=3 && !special?'<b>巷口消息 · 明日平常日</b>':''
  return `<header><h1 id="heading">第${game.day}晚 · 许姨的早市</h1>
    ${plain}<em>红签　${tag}</em><b>人情 ${shop.hearts}</b></header>
    <nav>${tabs}</nav><section class="stall">${body}</section>
    <footer><div aria-live="polite">现钱 ${cash} − 花费 ${spent} ＝
      <strong>买后 ${balance} 文</strong><small>${items.length?items.join('、'):'今晚不添置'}${affordable?'':' · 余额不足'}</small></div>
      ${streetLinks()}
      <button name="confirm" class="primary" ${affordable && !pending?'':'disabled'}>${pending?'请先选定巷口消息':'定好了，明早开门'}</button></footer>`
}

// 更换或撤销当晚唯一一单铁器，已拥有的改件只换装。d 是草稿，id 是锅或改件号。
function chooseSmith(d,id) {
  const key=goods[id].station
  if (game.shop.owned.includes(id)) {
    d.parts[key]=id
    return
  }
  const previous=d.smith
  if (previous!==null) {
    const oldKey=goods[previous].station
    if (pans.includes(previous)) d[previous]=false
    else if (d.parts[oldKey]===previous) d.parts[oldKey]=game.shop.parts[oldKey]
  }
  d.smith=previous===id?null:id
  if (d.smith===null) return
  if (pans.includes(id)) d[id]=true
  else d.parts[key]=id
}

// 在副本上变更试摆并校验依赖关系。value 是晚间按钮的操作码。
function plan(value) {
  const d={...game.draft,parts:{...game.draft.parts}}
  const [action,id]=value.split('-')
  switch (action) {
    case 'expand': {
      d.expand=!d.expand
      const built=game.shop.owned.includes('tier1')
      if (built) d.tableB=d.expand
      else d.table=d.expand
      if (!d.expand) {
        if (!built) {
          d.deliveryOpen=false
          d.buyBags=0
          d.buyLiners=0
          d.group=null
        }
        if (pans.includes(d.smith) && (!built || d[d.smith==='fryer'?'skillet':'fryer'])) chooseSmith(d,d.smith)
        if (d.fryer && d.skillet) {
          d.fryer=game.shop.fryer
          d.skillet=game.shop.skillet
        }
      }
      break
    }
    case 'table': case 'tableB': case 'deliveryOpen': d[action]=!d[action]; break
    case 'hang':
      if (!pans.includes(id)) throw Error('未知挂牌锅具 '+id)
      d[id]=!d[id]
      break
    case 'supply': {
      if (!['bag','liner'].includes(id)) throw Error('未知耗材 '+id)
      const field=id==='bag'?'buyBags':'buyLiners'
      const limit=Math.floor((goods[id].cap-game.shop[id])/goods[id].quantity)
      d[field]=d[field]===limit?0:d[field]+1
      break
    }
    case 'group': d.group=id; break
    case 'declineGroup': d.group=null; break
    case 'smith': chooseSmith(d,id); break
    case 'original': d.parts[id]=null; break
    case 'regular': d.regular=d.regular===id?null:id; break
    case 'tray':
      d.buyTray=!d.buyTray
      d.free=false
      if (!d.buyTray) d.extra=null
      break
    case 'free':
      d.free=!d.free
      d.buyTray=false
      if (!d.free) d.extra=null
      else if (d.extra===null) d.extra='B'
      break
    case 'extra': d.extra=d.extra===id && !d.free?null:id; break
    default: throw Error('未知试摆操作 '+value)
  }
  preview(game,d)
  game.draft=d
}

const pages={prep:preparation,pause:pausePage,ledger,story,shop:equipmentShop,review,evening,album,gallery:galleryPage,
  honors:honorsPage,decor:decorPage,rescue,destinations}

// 生成摆件或徽章的图文标记。entry 为剧情配置。
function prize(entry) {
  if (!entry.trophy) return '<span class="badge">★</span> '+entry.badge
  const item=trophies[entry.trophy]
  return icon(entry.trophy)+item.place+' · '+item.name
}

// 按熟客列出好感、剧情门槛和已经收到的礼物。无参数。
function galleryPage() {
  const c=game.cameos
  let cards=''
  for (const [key,visitor] of Object.entries(visitors)) {
    let chapters=''
    for (const [id,entry] of Object.entries(stories)) {
      if (entry.visitor!==key) continue
      const done=c.completed.includes(id)
      const status=c.unlocked.includes(id)?'收摊赴约':'好感 '+entry.level+' 解锁'
      chapters+=`<div class="chapter">
        <b>${entry.title}</b><small class="${done?'collected':'locked'}">${prize(entry)}</small>
        ${done?`<button name="replayCameo" value="${id}" aria-label="重玩${entry.title}">重玩剧情</button>`:`<small>${status}</small>`}
      </div>`
    }
    cards+=`<section class="visitor"><div>${icon(key)}<strong>${visitor.name}</strong>
      <span>♥ 好感 ${c.affection[key]}</span></div>${chapters}</section>`
  }
  return `<h1 id="heading">老街奇遇图鉴</h1>
    <small>送达熟客的早点可增加好感　·　剧情 ${c.completed.length}/${Object.keys(stories).length}　·　摆件 ${c.trophies.length}/${Object.keys(trophies).length}</small>
    <div class="collection">${cards}</div>
    <div class="row"><button name="intro">重看序章</button><button name="back" class="primary">返回</button></div>`
}

// 给账页、图鉴和过场填入像素插图。无参数。
function paintIcons() {
  for (const canvas of article.querySelectorAll('canvas[data-icon]')) illustration(canvas,canvas.dataset.icon)
}

// 换页或试摆时重建弹层，试摆后恢复对应选项的键盘焦点。无参数。
function showPage() {
  const view=decorOpen?'decor':wall?'honors':gallery?'gallery':spotlight ?? (game.paused?'pause':game.screen)
  if (currentView!==view || view==='evening' || decorOpen) {
    const focused=document.activeElement
    const keep=currentView===view && article.contains(focused) && focused.matches('button')
    const scroll=decorOpen && currentView===view?article.querySelector('.decor-body').scrollTop:0
    if (view==='evening' && !['evening','parlor','festival','night','rush'].includes(currentView)) stall=game.tomorrow.eventId==='plain'?'front':'news'
    currentView=view
    article.dataset.view=view
    overlay.hidden=view==='title' || view==='open'
    if (overlay.hidden) {
      article.replaceChildren()
      return
    }
    if (!Object.hasOwn(pages,view)) throw Error(`第${game.day}天 ${game.tick/hz}秒 未知页面 ${view}`)
    article.innerHTML=pages[view](game)
    if (decorOpen) {
      paintDecor(article)
      article.querySelector('.decor-body').scrollTop=scroll
    } else paintIcons()
    // 购买后指令改成换装，槽位和编号保持不变。
    let target='button:enabled'
    if (keep) target=decorOpen?`button[value="${focused.value}"]`:`button[name="${focused.name}"][value="${focused.value}"]`
    article.querySelector(target).focus({preventScroll:true})
  }
  if (view==='prep') for (const button of article.querySelectorAll('[name=choose]'))
    button.setAttribute('aria-pressed',String(button.value===game.prep))
  if (view==='pause') for (const button of article.querySelectorAll('[name=toggle]')) {
    // 让选中角标定位在各自按钮内，给勾号留出右侧空位。
    button.style.position='relative'
    button.style.paddingRight='3.8cqw'
    button.textContent=(button.value==='music'?'音乐':'音效')+(sound[button.value]?' 开':' 关')
    button.setAttribute('aria-pressed',String(sound[button.value]))
  }
}

// 按逻辑矩形放置原生按钮，鼠标、触屏与键盘共用同一条指令。item 为布局热区。
function makeButton(item) {
  let button
  if (item.action==='honors' || item.action==='decor') {
    actions.insertAdjacentHTML('beforeend',item.action==='decor'?decorButton():honorsButton(game))
    button=actions.lastElementChild
  } else {
    button=document.createElement('button')
    actions.append(button)
  }
  const [x,y,w,h]=item.rect
  Object.assign(button.style,{left:x/width*100+'%',top:y/height*100+'%',
    width:w/width*100+'%',height:h/height*100+'%'})
  button.name=item.action
  if (['gallery','parlor','skipTutorial','night','rush'].includes(item.action)) button.textContent=item.label
  if (item.arg!==undefined) button.value=item.arg
  return button
}

// 根据当前页面启停热区，厨王赛和夜摊使用独立票夹且不推进白天教学。无参数。
function syncButtons() {
  if (sequence?.kind==='rush') {
    actions.inert=sequence.game.phase==='done'
    return updateButtons(rushControls(sequence.game))
  }
  if (sequence?.kind==='night') {
    actions.inert=sequence.market.phase==='done'
    return updateButtons(nightControls(sequence.market))
  }
  actions.inert=decorOpen || wall || gallery || sequence!==null || parlor!==null
  if (actions.inert) return
  const previous=feedback.tutorial.step
  const guide=advanceTutorial(game,feedback.tutorial)
  if (previous!=='done' && feedback.tutorial.step==='done') localStorage.setItem(guidedKey,'true')
  updateButtons(controls(game,sound,lined,guide))
}

// 只增删发生变化的热区，避免按下与抬起之间替换同一张票。list 为本帧的按钮描述列表。
function updateButtons(list) {
  const active=new Set()
  for (const item of list) {
    const key=item.action+'-'+item.arg
    active.add(key)
    const label=item.action==='honors'?honorsLabel(game):item.label
    if (item.action==='honors' && buttons.has(key) && buttons.get(key).getAttribute('aria-label')!==label) {
      buttons.get(key).remove()
      buttons.delete(key)
    }
    if (!buttons.has(key)) buttons.set(key,makeButton(item))
    const button=buttons.get(key)
    if (button.getAttribute('aria-label')!==label) {
      button.setAttribute('aria-label',label)
      if (item.action==='toggle') button.setAttribute('aria-pressed',String(sound[item.arg]))
      if (item.action==='toggleFestival') button.setAttribute('aria-pressed',String(game.festival.enabled))
    }
    if (item.action==='liner') button.setAttribute('aria-pressed',String(lined))
  }
  for (const [key,button] of buttons) if (!active.has(key)) {
    button.remove()
    buttons.delete(key)
  }
}

// 判断营业时钟是否运行。无参数。
function running() { return game.screen==='open' && !game.paused }

// 判断短动画是否尚未播完。event 为带有营业帧号的引擎事件。
function visible(event) { return game.tick-event.tick<lifetime[event.kind]*hz }

// 消费一次性音效和营业动画事件。无参数。
function playEvents() {
  let save=false
  const now=performance.now()
  // 连击小费也可能触发财富荣誉，新增事件随本轮一起消费。
  for (const event of game.events) {
    // 核心进入首日备料时发出的门铃改在实际拉满卷帘门时播放。
    if (event.kind==='door' && game.screen==='prep') continue
    // 开门的 rain / cold 和翻牌、探店、合照的 eventCard / shutter / photo 都由核心发出一次。
    if (event.kind==='serve' || event.kind==='leave') {
      const amount=onDeliverJuice(feedback.juice,event,now)
      if (amount) {
        creditReward(game,'comboTip',amount)
        syncHonors(game)
        save=true
      }
    }
    if (event.kind==='honorWin') {
      announcements.push(...event.newly)
      save=true
    } else sound.cue(event.kind)
    if (Object.hasOwn(lifetime,event.kind)) effects.push(event)
  }
  game.events.length=0
  if (save) saveAccount()
}

// 按解锁顺序逐项播放横幅和编钟。now 为单调时钟毫秒数。
function showAnnouncements(now) {
  if (bannerStart!==null && now-bannerStart>=2800) {
    announcements.shift()
    bannerStart=null
    banner.hidden=true
  }
  if (!announcements.length) return
  if (bannerStart===null) {
    bannerStart=now
    banner.hidden=false
    sound.cue('honorWin')
  }
  banner.classList.toggle('guided',running() && feedback.tutorial.step!=='done')
  renderHonor(banner,announcements[0],now-bannerStart)
}

// 同步营业和账页的声画。now 为当前单调时钟的毫秒值。
function present(now) {
  playEvents()
  effects=game.screen==='open'?effects.filter(visible):[]
  if (game.delivery?.status!=='accepted') lined=false
  syncButtons()
  showPage()
  draw(game,sound,effects,now,lined)
}

// 只累计实际营业毫秒，按整帧推进，保留不足一帧的余量。now 为当前毫秒值。
function step(now) {
  const tut=feedback.tutorial
  if (shouldFreezeForTutorial(game,tut)) {
    lastTime=now
    return false
  }
  elapsed+=now-lastTime
  lastTime=now
  const frames=Math.floor(elapsed*hz/1000)-game.tick
  if (frames===0) return false
  if (tut.step==='done') advance(game,frames)
  else {
    // 低帧率下也要停在收餐或翻面的第一帧，丢弃等待点击期间的积压时间。
    for (let i=0;i<frames;i++) {
      advance(game,1)
      if (shouldFreezeForTutorial(game,tut)) {
        elapsed=game.tick*1000/hz
        break
      }
    }
  }
  return true
}

// 接管画布和焦点，屏蔽底下的票据与工位。state 为过场状态，title 为读屏标题，body 为控件内容。
function stage(state,title,body) {
  const now=performance.now()
  sequence={...state,start:now,ms:0}
  currentView='stage'
  syncButtons()
  overlay.hidden=false
  article.dataset.view=currentView
  article.dataset.kind=state.kind
  article.innerHTML=`<h1 id="heading">${title}</h1>${body}`
  paintIcons()
  article.querySelector('button:enabled').focus({preventScroll:true})
  draw(game,sound,effects,now,lined,sequence)
}

// 回到序章或奇遇之前的界面。无参数。
function leaveStage() {
  sequence=null
  delete article.dataset.kind
  present(performance.now())
}

// 按核心结算顺序列出本店前五名。rush 为已校验的店铺战绩。
function rushBoard(rush) {
  let rows=''
  for (const [i,row] of rush.board.entries()) {
    rows+=`<tr><td>${i+1}</td><td>${rushRank(row.score).name}</td><td>${row.score}</td>
      <td>${row.served}</td><td>${row.maxCombo}</td></tr>`
  }
  return `<section class="rush-board"><h2>本店厨王榜 · TOP 5</h2>
    <table><thead><tr><th>名次</th><th>段位</th><th>得分</th><th>送达</th><th>连击</th></tr></thead>
    <tbody>${rows || '<tr><td colspan="5">尚无战绩，等你来夺榜！</td></tr>'}</tbody></table>
    <small>共 ${rush.plays} 局 · 最高 ${rush.bestScore} 分 · 最长 ${rush.bestCombo} 连击</small></section>`
}

// 开赛前展示规则，收锣后展示本局战报。result 为核心结算结果，赛前为空。
function showRush(result=null) {
  const card=result?`<section class="rush-result">
    <h2>🏅 ${result.rank.name}</h2>
    <strong>${result.score} 分</strong>${result.isNewBest?'<em>刷新纪录</em>':''}
    <p>送达 ${result.served} 单 · 最高 ${result.maxCombo} 连击</p>
    <b>钱庄奖金 ＋${result.prize} 文</b></section>`:
    `<section class="rush-rules"><h2>60 秒 · 四灶抢单</h2>
    <p>开局每样有 1 份。点金边评委席交付，耐心剩一半以上多得 50 分。</p>
    <p>点灶台或按 1–4 开做、翻面或抖筷、收餐。按 Esc 提前收锣。</p>
    <p>每 5 连击点燃 8 秒 FEVER，加热和得分翻倍。评委超时就断连熄火。</p></section>`
  currentView=article.dataset.view='rush'
  actions.inert=true
  overlay.hidden=false
  article.innerHTML=`<h1 id="heading">🔥 老街厨王争霸赛</h1>
    <div class="rush-panels">${card}${rushBoard(game.rush)}</div>
    <div class="row"><button class="primary" name="startRush">${result?'再来一局':'敲锣开赛'}</button>
      ${result?'<button name="copyRush">复制挑战口令</button>':''}
      <button name="leaveRush">返回</button></div>
    <small role="status">${result?'复制口令，去微信邀请好友挑战。':'不消耗营业天数，奖金直接存入钱庄。'}</small>`
  article.scrollTop=0
  article.querySelector('[name="startRush"]').focus({preventScroll:true})
}

// 在点击手势内写入微信口令，回执仅更新原战报。result 为本局结算结果。
async function copyRush(result) {
  const status=article.querySelector('[role="status"]')
  if (!navigator.clipboard?.writeText) {
    status.textContent='剪贴板不可用，请通过 HTTPS 或本机地址打开游戏。'
    return
  }
  status.textContent='正在复制挑战口令…'
  try {
    await navigator.clipboard.writeText(buildRushShareText(result))
    status.textContent='挑战口令已复制，去微信粘贴吧！'
  } catch (error) {
    status.textContent=error.name==='NotAllowedError'?'复制被拒绝，请允许浏览器写入剪贴板。':'复制失败，'+error.message
    if (error.name!=='NotAllowedError') throw error
  }
}

// 用独立种子和时钟开赛，第零帧即播放锣声并挂上热区。无参数。
function startRush() {
  const [seed]=crypto.getRandomValues(new Uint32Array(1))
  const now=performance.now()
  sequence={kind:'rush',game:createRush(seed),start:now,notice:[],result:null}
  overlay.hidden=true
  article.replaceChildren()
  stepRush(now)
  actions.querySelector('[name="cook"]').focus({preventScroll:true})
}

// 按 60 Hz 补足整帧再受理输入，补位后的新票不能承接旧点击。now 为毫秒时钟，action 为可选指令，arg 为灶台或席号。
function stepRush(now,action,arg) {
  const m=sequence.game
  if (m.settled || sequence.frozen) return
  const frames=Math.floor((now-sequence.start)*hz/1000)-m.tick
  if (!frames && !action && !m.events.length) return
  const ticket=action==='deliver'?m.slots[arg]:null
  advanceRush(m,frames)
  if (action && m.phase==='play' && (action!=='deliver' || ticket===m.slots[arg])) rushAction(m,action,arg)
  for (const event of m.events) {
    sound.cue(event.kind)
    if (event.order) sequence.notice[event.order.slot]=event
    if (event.kind==='lack') sequence.notice[arg]=event
  }
  m.events.length=0
  syncButtons()
  draw(game,sound,effects,now,lined,sequence)
  if (m.phase==='done') {
    sequence.result=act(game,'settleRush',m)
    saveAccount()
    showRush(sequence.result)
  }
}

// 分派赛前、赛场与战报按钮，离开时交还原入口焦点。name 为按钮名，value 为灶台编号或席号字符串。
function rushClick(name,value) {
  if (name==='startRush') return startRush()
  if (name==='leaveRush') {
    leaveStage()
    shop.querySelector('[name="rush"]').focus({preventScroll:true})
    return
  }
  if (name==='copyRush') return copyRush(sequence.result)
  stepRush(performance.now(),name,name==='deliver'?Number(value):value)
}

// 从标题、账本或晚间摊位开局，保留原页面所用的店铺状态。无参数。
function startNight() {
  const now=performance.now()
  sequence={kind:'night',market:createNightMarket(),start:now,notice:null}
  currentView=article.dataset.view='night'
  overlay.hidden=true
  article.replaceChildren()
  syncButtons()
  draw(game,sound,effects,now,lined,sequence)
  actions.querySelector('[name="start"]').focus({preventScroll:true})
}

// 一次性入账并展示本局收据。m 为已经收摊的夜市。
function nightBill(m) {
  const amount=settleNightMarket(game,m)
  if (amount>0) {
    syncHonors(game)
    saveAccount()
  }
  let served=0,sweet=0,salty=0
  for (const o of m.orders) if (o.status==='served') {
    served++
    if (o.actual==='TS') sweet++
    if (o.actual==='TX') salty++
  }
  article.innerHTML=`<h1 id="heading">深夜食堂 · 夜市账单</h1>
    <p>营业 ${Math.ceil(m.tick/hz)} 秒　送达 ${served} / ${m.orders.length} 单</p>
    <div class="totals"><span>收入<b>${m.income}</b></span><span>成本<b>${m.cost}</b></span>
      <span>净赚<b>${signed(m.net)}</b></span></div>
    <p>甜豆腐脑 ${sweet} 碗　咸豆腐脑 ${salty} 碗</p>
    <p>对味 ${m.matchedTofu} 次　给反 ${m.wrongTofu} 次</p>
    <p class="note blue">钱庄入账 ${amount} 文　·　${m.net<0?'亏损不扣现钱':'现钱 '+walletCash(game)+' 文'}</p>
    <div class="row"><button class="primary" name="night">再来一局</button>
      <button name="leaveNight">返回</button></div>`
  overlay.hidden=false
  article.querySelector('[name="night"]').focus({preventScroll:true})
}

// 先按 60 Hz 追到当前帧，截止后不再响应旧票。now 为毫秒时钟，action 为可选操作，arg 为菜号、工位或票号。
function stepNight(now,action,arg) {
  const m=sequence.market
  if (m.settled || sequence.frozen) return
  const frames=Math.floor((now-sequence.start)*hz/1000)-m.tick
  if (!frames && !action) return
  advanceNight(m,frames)
  if (m.phase==='play' && action) nightAction(m,action,arg)
  for (const event of m.events) {
    sound.cue(event.kind)
    if (['serve','lack','leave'].includes(event.kind)) sequence.notice=event
  }
  m.events.length=0
  syncButtons()
  draw(game,sound,effects,now,lined,sequence)
  if (m.phase==='done') nightBill(m)
}

// 分派夜市操作，返回时还原进入前的账页和摊签。name 为按钮名，value 为字符串参数。
function nightClick(name,value) {
  if (name==='night') return startNight()
  if (name==='leaveNight') {
    leaveStage()
    shop.querySelector('[name="night"]').focus({preventScroll:true})
    return
  }
  stepNight(performance.now(),name,name==='deliver'?Number(value):value)
}

// 打开庙会或从活动返回摊位，未完成的局不发红包。无参数。
function enterFestival() {
  if (!game.festival.enabled) throw Error('过大年已关闭，无法进入庙会')
  const last=sequence?.game.kind
  sequence=null
  delete article.dataset.kind
  currentView=article.dataset.view='festival'
  actions.inert=true
  overlay.hidden=false
  showFestival(article,game,last)
  draw(game,sound,effects,performance.now(),lined)
}

// 恢复来时的账页、早市摊签或标题，并将焦点交还入口。无参数。
function leaveFestival() {
  present(performance.now())
  shop.querySelector('[name="festival"]').focus({preventScroll:true})
}

// 用独立种子开局，不消耗店铺的事件种子。kind 为活动编号。
function startFestival(kind) {
  if (!game.festival.enabled) throw Error('过大年已关闭，无法开局')
  const [seed]=crypto.getRandomValues(new Uint32Array(1))
  const m=createFestivalGame(kind,seed)
  stage({kind:'festival',game:m},festivalTitles[kind],festivalControls(m))
  updateFestival(article,m)
}

// 同步本次动作或落箭的音效，在首次到达终局时记账。m 为本局，cue 为核心返回的音效名或空值。
function syncFestival(m,cue) {
  if (cue!==null) sound.cue(cue)
  if (m.phase==='done') {
    act(game,'settleFestival',m)
    saveAccount()
  }
  updateFestival(article,m)
}

// 按独立的 60 Hz 时钟推进到输入或绘制时刻，灯谜不计时。now 为单调时钟毫秒数。
function stepFestival(now) {
  const m=sequence.game
  if (m.settled || sequence.frozen || m.kind==='lantern_riddles') return
  const frames=Math.floor((now-sequence.start)*hz/1000)-m.tick
  if (frames>0) syncFestival(m,advanceFestival(m,frames))
}

// 先检查截止帧，再处理仍有效的控件。name 为活动动作，value 为题目选项或重玩编号。
function festivalClick(name,value) {
  if (name==='startFestival') return startFestival(value)
  if (name==='festival') return enterFestival()
  const m=sequence.game
  stepFestival(performance.now())
  if (m.settled || sequence.frozen) return
  syncFestival(m,festivalInput(m,name,name==='answer'?Number(value):undefined))
}

// 开始一幕返乡故事，沿用画布上的幕名和进度刻度。index 为从零开始的幕号。
function intro(index) {
  const {title,lines}=introActs[index]
  stage({kind:'intro',act:index,text:lines.join('\n'),letters:0},title,
    `<button class="surface" name="advanceIntro" aria-label="${lines.join('')}">
      <span class="dialogue"></span><span class="prompt">点击 / 空格 ▸</span></button>
      <button class="skip" name="skipIntro">跳过序章</button>`)
  sequence.dialogue=article.querySelector('.dialogue')
}

// 按当前幕的播放时间逐字展示对白。count 为应显示的字符数。
function typeIntro(count) {
  const n=Math.min(count,sequence.text.length)
  if (n===sequence.letters) return
  sequence.letters=n
  sequence.dialogue.textContent=sequence.text.slice(0,n)
}

// 点击先补全对白，再换幕，图鉴回放不改变营业进度。skip 表示直接结束序章。
function advanceIntro(skip) {
  if (!skip && sequence.letters<sequence.text.length) {
    typeIntro(sequence.text.length)
    return
  }
  if (!skip && sequence.act+1<introActs.length) return intro(sequence.act+1)
  if (!gallery) {
    act(game,'begin')
    localStorage.setItem(introKey,'true')
  }
  leaveStage()
}

// 打开每日卷帘门场景。无参数。
function shutter() {
  stage({kind:'shutter',progress:0,drag:null},'开门营业',
    `<button class="surface" name="pull"><span class="strip">向上拖动卷帘门　·　连点三次或按空格　<b>0%</b></span></button>`)
}

// 拉到顶端才启动厨具和营业计时。value 为手势换算出的开启比例。
function pull(value) {
  const progress=Math.min(1,value)
  if (progress<=sequence.progress) return
  if (Math.floor(progress*12)>Math.floor(sequence.progress*12)) sound.cue('shutterPull')
  sequence.progress=progress
  article.querySelector('.strip b').textContent=Math.floor(progress*100)+'%'
  if (progress<1) return
  const bonusDay=game.decor.bonusDay
  act(game,'open')
  if (game.decor.bonusDay!==bonusDay) saveAccount()
  feedback.juice=createJuice()
  sound.cue('door')
  elapsed=0
  lastTime=performance.now()
  leaveStage()
}

// 晚间购买已结账，先放落闸音，进阁楼时再奏晚安曲。无参数。
function sleep() {
  playEvents()
  sound.cue('shutterDown')
  stage({kind:'sleep',attic:false},'收摊晚安',
    '<button class="surface" name="wake"><span class="strip">点击跳过 ▸</span></button>')
}

const tips={
  ultra_kaiju:'点击或按空格举起神光棒变身，光圈变金时格挡至少两次，再连按蓄力、释放哉佩利敖光线。',
  dora_delivery:'按住鼠标或空格上升，松开下降。避开乌云，穿过热气泡加速。',
  dora_cloud:'点亮灯的舱口，或用 1、2、3 送菜包、豆浆、鸡蛋饼。送齐六份就好！',
  shin_action:'移动鼠标、点选跑道或按左右键接满八份。躲开青椒，满能量按空格放光波。'
}
const battleButtons={
  ready:['transform','举起神光棒'],block:['block','铁锅格挡'],
  charge:['charge','连按蓄力'],beam:['beam','哉佩利敖光线！']
}
const dishes=['B','M','E']

// 创建队首奇遇或图鉴重玩，对白期间玩法停在第零帧。id 为剧情编号。
function startCameo(id) {
  act(game,gallery?'replayCameo':'startCameo',id)
  const entry=stories[id]
  stage({kind:'miniGame',mode:'talk'},entry.title,
    `<button class="surface" name="play"><span class="talk">
      <span class="speaker">${icon(entry.visitor)}${entry.title}</span>
      ${entry.intro.join('<br>')}<small>${tips[id]}</small><b>开始挑战　空格 ▸</b></span></button>
      <button class="skip" name="exit">${gallery?'返回图鉴':'改天再约'}</button>`)
}

// 生成与画布目标对齐的操作区。m 为刚开始或重试的玩法状态。
function miniControls(m) {
  switch (m.id) {
    case 'ultra_kaiju':
      return '<button class="battle" name="battle"></button>'
    case 'dora_delivery':
      return '<button class="surface" name="fly"><span class="strip">按住上升 · 松开下降</span></button>'
    case 'dora_cloud': {
      let ports=''
      for (const [i,id] of dishes.entries())
        ports+=`<button class="surface" name="serve" value="${id}"><span>${i+1}　${recipes[id].short}</span></button>`
      return `<div class="lanes">${ports}</div>`
    }
    case 'shin_action':
      return `<div class="lanes"><button class="surface" name="lane" value="0" aria-label="左道"></button>
        <button class="surface" name="lane" value="1" aria-label="中道"></button>
        <button class="surface" name="lane" value="2" aria-label="右道"></button></div>
        <button class="wave" name="wave">动感光波</button>`
    default: throw Error('未知奇遇控件 '+m.id)
  }
}

// 启动玩法专属的计时与输入，重试直接回到操作阶段。retry 表示是否重新开局。
function playMini(retry) {
  if (retry) act(game,'retryCameo')
  const m=game.miniGame
  stage({kind:'miniGame',mode:'play',wave:-1,waveAt:null,pointer:null,space:false},
    stories[m.id].title,miniControls(m))
  updateMini()
}

// 根据阶段切换操作提示，结束时保留画布中的合影或烟花。无参数。
function updateMini() {
  playEvents()
  const m=game.miniGame
  if (m.status==='playing') {
    if (m.id==='ultra_kaiju' && sequence.phase!==m.phase) {
      sequence.phase=m.phase
      article.querySelector('.battle').textContent=battleButtons[m.phase][1]
    }
    if (m.id==='shin_action') article.querySelector('.wave').disabled=m.energy<3
    if (sequence.waveAt!==null) sequence.wave=m.tick-sequence.waveAt
    return
  }
  sequence.mode='result'
  const entry=stories[m.id], won=m.status==='won'
  if (spotlight==='rescue' && won) return finishMini(true)
  const next=gallery?'返回图鉴':game.cameos.pendingQueue.length>1?'下一段奇遇':'继续收摊'
  const message=won?`${entry.ending}<small>${gallery?'已收藏':'收到纪念品'}　${prize(entry)}</small>`:tips[m.id]
  article.innerHTML=`<div class="outcome"><h1 id="heading">${won?entry.title:'差一点就成功了'}</h1>
    ${message}<div class="row">${won?`<button name="finish" class="primary">${next}</button>`:
      `<button name="retry" class="primary">再试一次</button><button name="exit">${gallery?'返回图鉴':'改天再约'}</button>`}
    </div></div>`
  paintIcons()
  article.querySelector('button').focus({preventScroll:true})
}

// 按顺序结算奇遇，暂缓时保留队首供下晚再玩。won 表示是否确认胜利结局。
function finishMini(won) {
  if (spotlight==='rescue') {
    if (won) {
      // 核心在校验胜局后一次发放护街红包，不改变正式图鉴的好感与队列。
      recordHeroSpotlight(game)
      saveAccount()
    }
    act(game,'exitCameo')
    spotlight=won?'destinations':null
    if (!won) act(game,'next')
    return leaveStage()
  }
  act(game,won?'completeCameo':'exitCameo')
  if (!gallery) {
    if (won && game.cameos.pendingQueue.length) return startCameo(game.cameos.pendingQueue[0])
    act(game,'next')
  }
  leaveStage()
}

// 以独立的 60 Hz 时钟补足整帧，变身前、对白和结局不消耗时限。now 为单调时钟毫秒数。
function stepMini(now) {
  const m=game.miniGame
  if (m.phase==='ready' || sequence.frozen) return
  const frames=Math.floor((now-sequence.start)*hz/1000)-m.tick
  if (frames===0) return
  advance(game,frames)
  updateMini()
}

// 先结算输入时刻再按最新战斗阶段送出动作。action 为操作名，arg 为菜品、跑道或按住状态。
function miniAction(action,arg) {
  const now=performance.now()
  stepMini(now)
  if (sequence.mode!=='play' || sequence.frozen) return
  const m=game.miniGame
  if (action==='battle') action=battleButtons[m.phase][0]
  if (action==='transform') sequence.start=now
  if (action==='hold' && m.rising===arg) return
  if (action==='lane' && m.lane===arg) return
  const hit=act(game,'cameoInput',{action,arg})
  if (hit && action==='wave') sequence.waveAt=m.tick
  updateMini()
}

// 推进过场画面与音效。now 为本次绘制的单调时钟毫秒数。
function animateStage(now) {
  if (sequence.kind==='rush') return stepRush(now)
  if (sequence.kind==='night') return stepNight(now)
  if (sequence.kind==='festival') {
    stepFestival(now)
    draw(game,sound,effects,sequence.frozen ?? now,lined,sequence)
    return
  }
  sequence.ms=now-sequence.start
  if (sequence.kind==='shutter' && sequence.lift) {
    const {from,time}=sequence.lift
    pull(from+(now-time)/850)
    if (!sequence) return
  }
  if (sequence.kind==='intro' && sequence.letters<sequence.text.length)
    typeIntro(1+Math.floor(sequence.ms/60))
  if (sequence.kind==='sleep') {
    if (sequence.ms>=sleepDuration) return leaveStage()
    if (sequence.ms>=1200 && !sequence.attic) {
      sequence.attic=true
      sound.cue('lullaby')
    }
  }
  if (sequence.mode==='play') stepMini(now)
  draw(game,sound,effects,now,lined,sequence)
}

// 先结算输入时刻的工序与客流，再交给状态机处理。action 为指令，arg 为指令参数。
function dispatch(action,arg) {
  const now=performance.now()
  if (currentView==='rush') return rushClick(action,arg)
  if (action==='rush') return showRush()
  if (parlor) return parlor.click(action,arg)
  if (decorOpen) {
    if (action==='leaveDecor') {
      decorOpen=false
      present(now)
      shop.querySelector('[name="decor"]').focus({preventScroll:true})
      return
    }
    decorAction(game,action,arg)
    saveAccount()
    return present(now)
  }
  if (action==='decor') {
    decorOpen=true
    return present(now)
  }
  if (action==='night') return startNight()
  if (wall) {
    if (action==='leaveHonors') {
      wall=false
      present(now)
      shop.querySelector('[name="honors"]').focus({preventScroll:true})
    } else if (honorsAction(article,game,sound,action,arg)) {
      saveAccount()
      playEvents()
    }
    return
  }
  if (action==='honors') {
    wall=true
    return present(now)
  }
  if (currentView==='festival') {
    if (action==='leaveFestival') return leaveFestival()
    if (action==='greet') return greet(article,arg)
    if (action==='startFestival') return startFestival(arg)
    throw Error('未知庙会入口 '+action)
  }
  if (action==='festival') {
    if (spotlight==='destinations') return startFestival('nian_battle')
    return enterFestival()
  }
  if (action==='parlor') {
    currentView=article.dataset.view='parlor'
    overlay.hidden=false
    parlor=createParlor(game,article,arg,sound,saveAccount,leaveParlor)
    syncButtons()
    return
  }
  if (running() && step(now)) {
    // 指针抬起时若已过询价或取餐截止帧，原按钮随订单一起失效。
    const expired=(action==='accept' || action==='decline') && game.delivery?.status==='declined'
    const missed=(action==='pack' || action==='liner') && game.delivery?.status==='missed'
    if (!running() || expired || missed) {
      present(now)
      return
    }
  }
  if (action==='begin' && !game.cameos.introSeen) return intro(0)
  if (action==='open') return shutter()
  if (action==='next' && game.screen==='ledger' && offerSpotlight()) {
    spotlight='rescue'
    return present(now)
  }
  if (action==='defend' && spotlight==='rescue') {
    game.miniGame=createMiniGame('ultra_kaiju')
    return playMini(false)
  }
  if (action==='continueEvening') {
    spotlight=null
    action='next'
  }
  if (action==='next' && game.screen==='ledger' && game.cameos.pendingQueue.length)
    return startCameo(game.cameos.pendingQueue[0])
  if (action==='intro') return intro(0)
  if (action==='replayCameo') return startCameo(arg)
  if (action==='skipTutorial') {
    skipTutorial(feedback.tutorial)
    localStorage.setItem(guidedKey,'true')
    if (game.screen==='prep') currentView=''
  }
  else if (action==='petCat') {
    const {tipped}=act(game,'petCat')
    const [x,y,w]=catArea(game)
    onPetJuice(feedback.juice,x+w/2,y+4,tipped,now)
    saveAccount()
  }
  else if (action==='gallery' || action==='back') gallery=action==='gallery'
  else if (action==='toggle') sound.toggle(arg)
  else if (action==='toggleFestival') {
    act(game,action)
    sound.setFestival(game.festival.enabled)
    saveAccount()
  }
  else if (action==='liner') {
    if (game.delivery?.status!=='accepted' || !game.shop.liner) throw Error('当前不能选内衬')
    lined=!lined
  }
  else if ((action==='restart' && game.screen==='prep') ||
           (action==='reset' && ['review','album'].includes(game.screen))) {
    if (!window.confirm('重新开店会清除本店存档，回到第一天。确定重新开店吗？')) return
    localStorage.removeItem(saveKey)
    clearFirstDay()
    localStorage.removeItem(guidedKey)
    localStorage.removeItem(introKey)
    Object.assign(game,firstDayGame())
    feedback.tutorial=createTutorial()
    feedback.juice=createJuice()
    announcements.length=0
    bannerStart=null
    banner.hidden=true
    sound.setFestival(game.festival.enabled)
    sound.setTrack(game.honors.track)
  } else if (game.screen==='evening' && action==='stall') {
    if (!Object.hasOwn(stalls,arg)) throw Error('未知早市摊位 '+arg)
    stall=arg
  } else if (game.screen==='evening' && action==='plan') plan(arg)
  else {
    // 首份口碑赏可能没有连击或新荣誉，交付成功后也要同步钱庄和当日领赏记录。
    const tipped=game.lab.tippedDay===game.day?game.lab.tipped.length:0
    act(game,action,arg)
    if (game.screen==='open' && game.lab.tippedDay===game.day && game.lab.tipped.length>tipped) saveAccount()
    if (action==='replayDay') sound.setTrack(game.honors.track)
    if (game.screen==='prep' && game.day>=2) {
      localStorage.setItem(saveKey,exportSave(game))
      clearFirstDay()
    }
    if (action==='buy' || action==='confirm') return sleep()
  }
  if (action==='resume') lastTime=now
  present(now)
}

// 分派过场按钮，拖动结束产生的点击不再额外抬门。name 为按钮名，value 为其字符串参数。
function stageClick(name,value) {
  if (sequence.kind==='rush') return rushClick(name,value)
  if (sequence.kind==='night') return nightClick(name,value)
  if (sequence.kind==='festival') return festivalClick(name,value)
  switch (name) {
    case 'advanceIntro': return advanceIntro(false)
    case 'skipIntro': return advanceIntro(true)
    case 'wake': return leaveStage()
    case 'pull':
      if (!sequence.dragged) pull(sequence.progress+1/3)
      return
    case 'play': return playMini(false)
    case 'retry': return playMini(true)
    case 'finish': return finishMini(true)
    case 'exit': return finishMini(false)
    case 'lane': return miniAction(name,Number(value))
    case 'serve': return miniAction(name,value)
    case 'wave': case 'battle': return miniAction(name)
    case 'fly': return // 飞行只看按下和松开。
    default: throw Error('未知过场按钮 '+name)
  }
}

// 捕获拉门和飞行手势，即使指针离开画布也能收到松开事件。event 为指针按下事件。
function press(event) {
  if (event.button!==0 || !event.isPrimary) return
  const button=event.target.closest('button')
  if (button?.name==='pull') {
    button.setPointerCapture(event.pointerId)
    sequence.dragged=false
    sequence.drag={id:event.pointerId,y:event.clientY,initial:sequence.progress}
  } else if (button?.name==='fly') {
    button.setPointerCapture(event.pointerId)
    sequence.pointer=event.pointerId
    miniAction('hold',true)
  }
}

// 把屏幕位移换算为卷帘行程或画布三等分跑道。event 为指针移动事件。
function move(event) {
  if (sequence?.drag?.id===event.pointerId) {
    const drag=sequence.drag, dy=drag.y-event.clientY
    if (dy>4) sequence.dragged=true
    if (sequence.dragged) pull(drag.initial+dy/(article.clientHeight*.65))
  } else if (sequence?.mode==='play' && game.miniGame.id==='shin_action' && event.target.closest('.lanes')) {
    const rect=article.getBoundingClientRect()
    const lane=Math.floor((event.clientX-rect.left)*3/rect.width)
    if (lane>=0 && lane<=2 && lane!==game.miniGame.lane) miniAction('lane',lane)
  }
}

// 释放单个指针，空格仍按住时保持飞行上升。event 为松开或取消事件。
function release(event) {
  if (sequence?.drag?.id===event.pointerId) sequence.drag=null
  if (sequence?.mode==='play' && sequence.pointer===event.pointerId) {
    sequence.pointer=null
    miniAction('hold',sequence.space)
  }
}

// 处理空格、方向键与数字键，阻止长按重复触发蓄力和翻页。event 为键盘按下事件。
function keyDown(event) {
  if (event.altKey || event.ctrlKey || event.metaKey) return
  if (currentView==='rush') {
    if (event.repeat) return
    const playing=sequence?.game.phase==='play'
    if (event.key==='Escape') return rushClick(playing?'finish':'leaveRush')
    if (playing && /^[1-4]$/.test(event.key)) rushClick('cook',rushKeys[Number(event.key)-1])
    return
  }
  if (sequence?.kind==='night') {
    if (event.key==='Escape' && !event.repeat) nightClick(sequence.market.settled?'leaveNight':'close')
    return
  }
  if (currentView==='festival' || sequence?.kind==='festival') {
    if (event.key==='Escape' && !event.repeat) return sequence?enterFestival():leaveFestival()
    if (sequence) festivalKey(article,event)
    return
  }
  if (parlor) {
    if (event.key==='Escape' && !event.repeat) parlor.click('leave')
    return
  }
  if (!sequence) {
    if (decorOpen && event.key==='Escape' && !event.repeat) return dispatch('leaveDecor')
    if (wall && event.key==='Escape') return dispatch('leaveHonors')
    if (gallery && event.key==='Escape') dispatch('back')
    return
  }
  if (event.code==='Space') {
    event.preventDefault()
    if (event.repeat) return
    if (sequence.kind==='intro') return advanceIntro(false)
    if (sequence.kind==='sleep') return leaveStage()
    if (sequence.kind==='shutter') {
      sequence.lift={from:sequence.progress,time:performance.now()}
      return
    }
    if (sequence.mode==='talk') return playMini(false)
    const m=game.miniGame
    if (sequence.mode==='result') return m.status==='won'?finishMini(true):playMini(true)
    if (m.id==='ultra_kaiju') miniAction('battle')
    if (m.id==='shin_action') miniAction('wave')
    if (m.id==='dora_delivery') {
      sequence.space=true
      miniAction('hold',true)
    }
    return
  }
  if (sequence.mode!=='play') return
  const m=game.miniGame, index=['1','2','3'].indexOf(event.key)
  if (index>=0 && m.id==='dora_cloud') miniAction('serve',dishes[index])
  if (m.id==='shin_action') {
    if (index>=0) miniAction('lane',index)
    if (event.key==='ArrowLeft' || event.key==='ArrowRight') {
      event.preventDefault()
      miniAction('lane',Math.min(2,Math.max(0,m.lane+(event.key==='ArrowLeft'?-1:1))))
    }
  }
}

// 释放空格时保留仍按下的飞行指针。event 为键盘抬起事件。
function keyUp(event) {
  if (event.code==='Space' && sequence?.mode==='play' && sequence.space) {
    sequence.space=false
    miniAction('hold',sequence.pointer!==null)
  }
}

// 恢复前台时平移玩法计时起点，排除后台停留时间。无参数。
function thaw() {
  if (sequence?.frozen && !document.hidden) {
    sequence.start+=performance.now()-sequence.frozen
    sequence.frozen=null
  }
}

// 在手势内同步创建声音通道，解析页面按钮。event 为店铺内的点击事件。
async function click(event) {
  const unlock=sound.ctx?.state!=='running'?sound.unlock():null
  const button=event.target.closest('button')
  if (button && !button.disabled) {
    let arg=button.value
    if (button.name==='pin') {
      if (!['yes','no'].includes(arg)) throw Error('周伯留票选项无效 '+arg)
      arg=arg==='yes'
    } else if (button.name==='accept' || button.name==='pack') {
      if (!['true','false'].includes(arg)) throw Error('外卖选项无效 '+arg)
      arg=arg==='true'
    }
    if (sequence) stageClick(button.name,arg)
    else dispatch(button.name,arg)
  }
  await unlock
}

// 切出窗口时冻结营业，回到页面后由玩家主动继续。无参数。
function pause() {
  if (['festival','night','rush'].includes(sequence?.kind) && !sequence.frozen) sequence.frozen=performance.now()
  if (sequence?.mode==='play' && !sequence.frozen) {
    sequence.frozen=performance.now()
    sequence.pointer=null
    sequence.space=false
    if (game.miniGame.rising) act(game,'cameoInput',{action:'hold',arg:false})
  }
  if (running()) {
    dispatch('pause')
    sound.update(game.tick/hz,false,false)
  }
}

// 切换标签页也触发暂停，避免后台时间计入营业。无参数。
function visibility() {
  if (document.hidden) pause()
  else if (document.hasFocus()) thaw()
}

// 驱动模拟、动效与音频，营业冻结时继续绘制箭头、爱心和横幅。无参数。
function frame() {
  const now=performance.now()
  if (sequence) animateStage(now)
  else if (running() && step(now)) present(now)
  else if (running() && feedback.tutorial.step!=='done') draw(game,sound,effects,now,lined)
  else if (currentView==='title' && (feedback.juice.particles.length || titleFrame!==Math.floor(now*6/1000))) {
    titleFrame=Math.floor(now*6/1000)
    draw(game,sound,effects,now)
  }
  // 茶室的街坊可能在定时回合中结束牌局。
  if (game.events.length) playEvents()
  showAnnouncements(now)
  const open=running()
  const frying=game.stations.pan.phase==='heat' || (game.shop.fryer && game.stations.fryer.phase==='heat') ||
    (game.shop.skillet && game.stations.skillet.phase==='heat' && game.stations.skillet.side===0)
  sound.update(game.tick/hz,open && frying,open)
  requestAnimationFrame(frame)
}

shop.addEventListener('click',click)
article.addEventListener('pointerdown',press)
article.addEventListener('pointermove',move)
article.addEventListener('pointerup',release)
article.addEventListener('pointercancel',release)
window.addEventListener('keydown',keyDown)
window.addEventListener('keyup',keyUp)
window.addEventListener('focus',thaw)
window.addEventListener('resize',resize)
window.addEventListener('blur',pause)
document.addEventListener('visibilitychange',visibility)
resize()
syncButtons()
showPage()
requestAnimationFrame(frame)
