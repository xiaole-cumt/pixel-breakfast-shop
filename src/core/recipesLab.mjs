import {recipes} from './config.mjs'
import {creditReward,spendLab} from './finance.mjs'
import {setJukebox,syncHonors} from './honors.mjs'
import {emit} from './orders.mjs'

export const secretRecipes={
  truffleBao:{name:'黑松露菌菇鲜包',dish:'B',price:16,tip:2,taster:'小新',
    quote:'动感超人吃完都能多放三道光波！',desc:'每日首份菜包交付额外口碑赏 +2 文'},
  osmanthusMilk:{name:'桂花冰糖热豆浆',dish:'M',price:14,tip:2,taster:'阿岚',
    quote:'花市带回来的糖桂花，配热浆刚刚好。',desc:'每日首杯豆浆交付额外口碑赏 +2 文'},
  cheeseCrepe:{name:'流心芝士葱香饼',dish:'E',price:20,tip:3,taster:'蓝胖子',
    quote:'比铜锣烧还香，大雄再也不赖床了！',desc:'每日首张鸡蛋饼交付额外口碑赏 +3 文'},
  saltedYoutiao:{name:'椒盐脆脆老油条',dish:'Y',price:18,tip:3,taster:'周伯',
    quote:'咔嚓一声响半条街，外酥里嫩！',desc:'每日首份油条交付额外口碑赏 +3 文'},
  sparkLatte:{name:'光之厚乳豆奶',dish:'M',price:24,tip:3,taster:'大古',
    quote:'巡逻前喝一杯，彩色计时器都不闪红灯了！',desc:'每日首杯豆浆交付叠加光之赏 +3 文'},
  midnightSkewer:{name:'十三香秘制串料',dish:'night',price:22,tip:5,taster:'广志',
    quote:'这味儿比公司楼下居酒屋还带劲！',desc:'深夜宵夜摊盈利结账额外口碑赏 +5 文（每日首局）'}
}
const songRequests=[
  {guest:'周伯',track:'teahouse',line:'清晨听段茶室悠闲小调，扫街都有劲儿。'},
  {guest:'大古',track:'morning',line:'巡逻前听听晨光微风，心里最踏实。'},
  {guest:'小新',track:'festival',line:'动感超人出场当然要放喜庆贺岁曲啦！'},
  {guest:'蓝胖子',track:'night',line:'放首老街夜话吧，陪我慢慢吃铜锣烧和鸡蛋饼。'}
]

// 为新店或旧档创建独立的研发与领赏记录。无参数。
export function newLab() {
  return {owned:[],active:[],tippedDay:null,tipped:[],songDay:null}
}

// 核对秘方编号。id 为待查询的秘方编号。
function checkRecipe(id) {
  if (typeof id!=='string' || !Object.hasOwn(secretRecipes,id)) throw Error('未知秘方编号')
}

// 核对研发、启用和每日领赏记录。lab 为研发室存档，day 为当前营业日。
export function validateLab(lab,day) {
  if (!lab || typeof lab!=='object' || Array.isArray(lab) || Object.keys(lab).length!==5 ||
      !Number.isSafeInteger(day) || day<1) throw Error('秘方研发室存档格式错误')
  for (const list of [lab.owned,lab.active,lab.tipped]) {
    if (!Array.isArray(list) || new Set(list).size!==list.length) throw Error('秘方清单无效或重复')
    for (const id of list) checkRecipe(id)
  }
  for (const id of lab.active) if (!lab.owned.includes(id)) throw Error('启用了未研发的秘方')
  for (const date of [lab.tippedDay,lab.songDay])
    if (date!==null && (!Number.isSafeInteger(date) || date<1 || date>day)) throw Error('秘方或点歌领赏日期错误')
  if (lab.tipped.length && lab.tippedDay===null) throw Error('秘方口碑赏缺少日期')
}

// 支付研发费并立即启用新秘方。g 为店铺，id 为秘方编号。
export function researchRecipe(g,id) {
  validateLab(g.lab,g.day)
  checkRecipe(id)
  if (g.lab.owned.includes(id)) throw Error('已研发该秘方，不可重复研发')
  spendLab(g,secretRecipes[id].price)
  g.lab.owned.push(id)
  g.lab.active.push(id)
  emit(g,'recipeUnlock')
  syncHonors(g)
}

// 切换秘方状态，保留当天已领的口碑赏记录。g 为店铺，id 为秘方编号。
export function toggleRecipe(g,id) {
  validateLab(g.lab,g.day)
  checkRecipe(id)
  const {owned,active}=g.lab
  if (!owned.includes(id)) throw Error('尚未研发该秘方')
  const index=active.indexOf(id)
  if (index<0) active.push(id)
  else active.splice(index,1)
  return index<0
}

// 用种子高低位与日序选取街坊，不推进巷口消息。g 为店铺。
export function dailySongRequest(g) {
  const {seed,day}=g
  if (!Number.isInteger(seed) || seed<0 || seed>0xffffffff || !Number.isSafeInteger(day) || day<1)
    throw Error('点歌种子或日序非法')
  const mixed=(seed^(seed>>>16))>>>0
  return {...songRequests[(mixed+day%songRequests.length)%songRequests.length]}
}

// 每天首次满足街坊点歌时切换曲目并发赏。g 为店铺。
export function fulfillSongRequest(g) {
  validateLab(g.lab,g.day)
  if (g.lab.songDay===g.day) throw Error('今日已满足点歌，不可重复领赏')
  const req=dailySongRequest(g)
  creditReward(g,'songTip',2)
  setJukebox(g,req.track)
  g.lab.songDay=g.day
  syncHonors(g)
  return {...req,tip:2}
}

// 按秘方逐笔记赏，同一单全部入账成功后才提交。g 为店铺，dishes 为交付菜号或夜市标记。
function collectSecrets(g,dishes) {
  const {lab,day}=g
  const tipped=lab.tippedDay===day?[...lab.tipped]:[]
  const pending={day,pages:g.pages,finance:{...g.finance}}
  let total=0
  for (const id of lab.active) {
    const item=secretRecipes[id]
    if (!dishes.includes(item.dish) || tipped.includes(id)) continue
    creditReward(pending,'secretTip',item.tip)
    tipped.push(id)
    total+=item.tip
  }
  Object.assign(g.finance,pending.finance)
  lab.tippedDay=day
  lab.tipped=tipped
  syncHonors(g)
  return total
}

// 结算白天整单的首份口碑赏。g 为店铺，dishes 为成功交付的菜号数组。
export function collectDishSecrets(g,dishes) {
  validateLab(g.lab,g.day)
  if (!Array.isArray(dishes)) throw Error('秘方交付清单无效')
  for (const dish of dishes)
    if (typeof dish!=='string' || !Object.hasOwn(recipes,dish)) throw Error('秘方交付菜号无效')
  return collectSecrets(g,dishes)
}

// 仅在夜市盈利后结算当天首笔十三香口碑赏。g 为店铺。
export function collectNightSecret(g) {
  validateLab(g.lab,g.day)
  if (!g.lab.active.includes('midnightSkewer')) return 0
  return collectSecrets(g,['night'])
}
