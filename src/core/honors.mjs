import {creditReward,walletCash} from './finance.mjs'
import {emit} from './orders.mjs'

// 同时达成多项时按墙上的陈列顺序入列。
export const honors={
  first_bag:{name:'第一袋热早饭',reward:5},
  paper_boat:{name:'窗台旧纸船',reward:8},
  dining_open:{name:'搬进长凳',reward:10},
  double_shop:{name:'老街双开间',reward:15},
  saver:{name:'会过日子',reward:8},
  rich_boss:{name:'老街小财神',reward:15},
  landlord_win:{name:'斗地主高手',reward:8},
  mahjong_win:{name:'老街雀神',reward:10},
  cameo_hero:{name:'光与奇遇',reward:10},
  cameo_all:{name:'全员好朋友',reward:20},
  nian_slayer:{name:'年兽退散',reward:12},
  cat_friend:{name:'猫主子认可',reward:6}
}
const counters={servedTotal:0,doudizhuWins:0,mahjongWins:0,pets:0,festivalWins:0,maxWealth:0}

// 建立独立的荣誉墙与点播设置。无参数。
export function newHonors() {
  return {unlocked:[],claimed:[],stats:{...counters},catPetDay:null,track:'auto'}
}

// 校验音乐盒模式。track 为自动模式或曲目编号。
function validateTrack(track) {
  if (!['auto','morning','festival','teahouse','night'].includes(track)) throw Error('音乐盒曲目无效')
}

// 校验荣誉记录。h 为荣誉存档，day 为读写时的营业日上限。
export function validateHonors(h,day=Number.MAX_SAFE_INTEGER) {
  if (!h || !h.stats || Array.isArray(h.stats) || Object.keys(h.stats).length!==Object.keys(counters).length)
    throw Error('荣誉统计格式错误')
  for (const key of Object.keys(counters))
    if (!Number.isSafeInteger(h.stats[key]) || h.stats[key]<0) throw Error('荣誉计数错误 '+key)
  for (const list of [h.unlocked,h.claimed]) {
    if (!Array.isArray(list) || new Set(list).size!==list.length) throw Error('荣誉列表无效或重复')
    for (const id of list)
      if (typeof id!=='string' || !Object.hasOwn(honors,id)) throw Error('未知荣誉编号')
  }
  for (const id of h.claimed) if (!h.unlocked.includes(id)) throw Error('荣誉未解锁却已领赏')
  if (h.catPetDay!==null && (!Number.isSafeInteger(h.catPetDay) || h.catPetDay<1 || h.catPetDay>day))
    throw Error('撸猫日期错误')
  // 仅在首次护街胜利后写入标记，旧档和新开店都没有此字段。
  if (Object.hasOwn(h,'heroSpotlight') && (h.heroSpotlight!==true || !h.unlocked.includes('cameo_hero')))
    throw Error('首日护街记录错误')
  validateTrack(h.track)
}

// 读取每项荣誉的当前值与门槛，供解锁判定和墙面进度共用。g 为店铺。
export function honorProgress(g) {
  const {stats,heroSpotlight}=g.honors, {owned}=g.shop
  return {
    first_bag:[stats.servedTotal,1],
    paper_boat:[Number(g.boat),1],
    dining_open:[Number(owned.includes('tier1') || owned.includes('tier2')),1],
    double_shop:[Number(owned.includes('tier2')),1],
    saver:[g.finance.deposit,30],
    rich_boss:[stats.maxWealth,150],
    landlord_win:[stats.doudizhuWins,1],
    mahjong_win:[stats.mahjongWins,1],
    cameo_hero:[Number(heroSpotlight===true || g.cameos.completed.length>0),1],
    cameo_all:[g.cameos.trophies.length,3],
    nian_slayer:[Number(stats.festivalWins>0 || g.festival.plaque),1],
    cat_friend:[stats.pets,3]
  }
}

// 扫描达成条件并返回新增编号。g 为店铺，notify 控制是否发出本批解锁提示。
export function syncHonors(g,notify=true) {
  const {stats,unlocked}=g.honors
  const wealth=walletCash(g)+g.finance.deposit
  if (!Number.isSafeInteger(wealth)) throw Error('荣誉财富超出安全整数范围')
  stats.maxWealth=Math.max(stats.maxWealth,wealth)
  const progress=honorProgress(g), newly=[]
  for (const id of Object.keys(honors)) {
    const [value,goal]=progress[id]
    if (value>=goal && !unlocked.includes(id)) newly.push(id)
  }
  unlocked.push(...newly)
  if (notify && newly.length) emit(g,'honorWin',{newly:[...newly]})
  return newly
}

// 首日收摊挑战胜利后结算一次，返回新解锁编号。g 为已结账的店铺，独立挑战不占用图鉴队列。
export function recordHeroSpotlight(g) {
  if (g.day!==1 || g.pages.length!==1 || g.honors.heroSpotlight || g.cameos.completed.includes('ultra_kaiju'))
    throw Error('首日护街红包不可领取')
  if (g.miniGame && (g.miniGame.id!=='ultra_kaiju' || g.miniGame.status!=='won'))
    throw Error('首日护街挑战尚未通关')
  creditReward(g,'heroBonus',20)
  g.honors.heroSpotlight=true
  return syncHonors(g)
}

// 领取一次赏金并检查财富门槛。g 为店铺，id 为荣誉编号，返回实收文数。
export function claimHonor(g,id) {
  const {unlocked,claimed}=g.honors
  if (typeof id!=='string' || !Object.hasOwn(honors,id)) throw Error('未知荣誉编号')
  if (!unlocked.includes(id)) throw Error('荣誉尚未解锁')
  if (claimed.includes(id)) throw Error('荣誉已领取赏金')
  const amount=honors[id].reward
  creditReward(g,'honor',amount)
  claimed.push(id)
  syncHonors(g)
  return amount
}

// 抚摸三花猫，每个营业日仅首回入账。g 为店铺。
export function petCalico(g) {
  const h=g.honors, tipped=h.catPetDay!==g.day
  const amount=tipped?2:0
  if (tipped) {
    creditReward(g,'catTip',amount)
    h.catPetDay=g.day
  }
  h.stats.pets++
  emit(g,'meow')
  return {tipped,amount,newly:syncHonors(g)}
}

// 保存音乐盒点播选择。g 为店铺，track 为模式或曲目编号。
export function setJukebox(g,track) {
  validateTrack(track)
  g.honors.track=track
}
