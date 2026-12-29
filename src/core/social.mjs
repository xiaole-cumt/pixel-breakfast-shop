import {guests} from './config.mjs'
import {visitors,trophies} from './cameos.mjs'
import {nightGuests} from './nightMarket.mjs'
import {creditReward,walletCash} from './finance.mjs'
import {honors,honorProgress,syncHonors} from './honors.mjs'
import {emit} from './orders.mjs'

// 签号用于存档，签筒里的顺序决定相同种子与营业日摇出的签面。
export const fortunes={
  top:{name:'上上签 · 开门大吉',amount:6,poem:'晨雾散尽见金阳，一笼蒸出满巷香。'},
  wealth:{name:'大吉 · 财神偏爱',amount:5,poem:'铁铛翻出黄金甲，今日铜钱滚滚来。'},
  youtiao:{name:'招财签 · 油条发发',amount:4,poem:'双根入锅翻金浪，财源广进不用慌。'},
  light:{name:'奇遇签 · 光之庇佑',amount:4,poem:'心怀微光守老街，怪兽见了绕道走。'},
  mahjong:{name:'雀神签 · 自摸好运',amount:3,poem:'茶室方桌风正好，十三张牌听绝张。'},
  tofu:{name:'知音签 · 甜咸和气',amount:3,poem:'桂花咸卤各有所爱，一碗暖汤皆知音。'},
  warm:{name:'安康签 · 热汤暖胃',amount:2,poem:'慢火熬出老街味，平平安安又一朝。'},
  relax:{name:'摸鱼签 · 心宽体胖',amount:1,poem:'不卷 KPI 慢慢来，撸完三花再开锅。'}
}
const fortuneIds=Object.keys(fortunes)
const honorCount=Object.keys(honors).length
const playUrl='https://xiaole-cumt.github.io/pixel-breakfast-shop/'

// 为新店或尚无求签功能的旧档建立独立记录。无参数。
export function newSocial() {
  return {fortuneDay:null,fortuneId:null,totalFortunes:0}
}

// 核对最近一次求签和累计次数。social 为求签记录，day 为当前营业日。
export function validateSocial(social,day) {
  if (!social || typeof social!=='object' || Array.isArray(social) || Object.keys(social).length!==3 ||
      !Number.isSafeInteger(day) || day<1) throw Error('求签存档格式错误')
  const {fortuneDay,fortuneId,totalFortunes}=social
  if (!Number.isSafeInteger(totalFortunes) || totalFortunes<0) throw Error('求签次数错误')
  if (totalFortunes===0) {
    if (fortuneDay!==null || fortuneId!==null) throw Error('未求签却有签面记录')
    return
  }
  if (!Number.isSafeInteger(fortuneDay) || fortuneDay<totalFortunes || fortuneDay>day)
    throw Error('求签日期与次数不符')
  if (typeof fortuneId!=='string' || !Object.hasOwn(fortunes,fortuneId)) throw Error('求签编号错误')
}

// 每个营业日摇一次红竹签，入账成功后才记签并通知音效和荣誉墙。g 为店铺。
export function drawFortune(g) {
  const {social,day,seed}=g
  validateSocial(social,day)
  if (social.fortuneDay===day) throw Error('今日已求签，不可重复领赏')
  if (!Number.isInteger(seed) || seed<0 || seed>0xffffffff) throw Error('求签种子非法')
  // 混合日序后按高位分签，保持巷口消息的种子不变。
  const roll=Math.imul(seed^Math.imul(day,0x85ebca6b),0x9e3779b1)>>>0
  const id=fortuneIds[Math.floor(roll/2**32*fortuneIds.length)]
  const fortune=fortunes[id]
  creditReward(g,'fortune',fortune.amount)
  social.fortuneDay=day
  social.fortuneId=id
  social.totalFortunes++
  emit(g,'bambooShake')
  syncHonors(g)
  return {id,...fortune}
}

// 按优先级取当前掌柜称号，财富只算此刻的现钱与存款。g 为店铺。
export function bossTitle(g) {
  const {unlocked,stats}=g.honors
  if (unlocked.length===honorCount) return '传奇老街大掌柜'
  if (walletCash(g)+g.finance.deposit>=150) return '老街小财神'
  const progress=honorProgress(g)
  if (progress.nian_slayer[0] && progress.cameo_hero[0]) return '光与烟火守护神'
  if (stats.doudizhuWins+stats.mahjongWins>=3) return '茶室双栖雀神'
  if (g.shop.owned.includes('tier2')) return '双开间金牌老板'
  if (stats.pets>=3) return '猫主子御用厨师'
  if (stats.servedTotal>=10) return '热乎手艺人'
  return '返乡创业新掌柜'
}

// 拼成可直接粘贴到微信的一段战绩，列出已经到手的摆件。g 为店铺。
export function buildShareText(g) {
  const {stats,unlocked}=g.honors
  const collected=[]
  for (const id of g.cameos.trophies) collected.push(trophies[id].name)
  const display=collected.length?'（'+collected.join('、')+'）':''
  return `我在《晨光早点铺》当上了「${bossTitle(g)}」！营业第${g.day}天，总财富${walletCash(g)+g.finance.deposit}文，`+
    `送出早饭${stats.servedTotal}份，点亮荣誉${unlocked.length}/${honorCount}，斗地主${stats.doudizhuWins}胜，`+
    `麻将${stats.mahjongWins}胜，已收摆件${collected.length}/${Object.keys(trophies).length}${display}。来老街吃口热乎的！ ${playUrl}`
}

// 同一街坊只占一页，白天和奇遇熟客沿用原画像号，其余沿用夜市客号。
export const almanac=[
  {id:'周',name:guests.周.name,tag:'清晨第一个老熟客',favorite:'香菇青菜包配热豆浆',
    bio:'天还没亮，周伯就扫到了铺子门口。你替他夹住一张小票，他替你在窗台上停了一艘报纸船。',
    quote:'我这扫帚还没搁稳，你就装好啦。喏，给你折的。'},
  {id:'许',name:guests.许.name,tag:'菜场挑鲜好手',favorite:'香菇青菜包',
    bio:'许姨的格纹小车里，青菜底下总压着一把小葱。路过铺子，她挑出最水灵的几根，搁在饼铛旁。',
    quote:'这把葱嫩，明早摊饼，记得给我留个焦边儿！'},
  {id:'岚',name:guests.岚.name,tag:'花市早班摊主',favorite:'鸡蛋饼配热豆浆',
    bio:'阿岚来拿早饭时，围裙上还沾着碎叶。花市里折了梗的花，到她手里正好插满窗边的小茶杯。',
    quote:'今天这枝开得早，送你陪着开门。'},
  {id:'唐',name:guests.唐.name,tag:'赶头班车的常客',favorite:'鸡蛋饼、紫菜小馄饨',
    bio:'小唐早上盯着巷口的公交，夜里踩着末班地铁回来。只有坐下喝馄饨汤的时候，他才肯把包卸下。',
    quote:nightGuests.tang.line},
  {id:'shin',name:visitors.shin.name,tag:'春日部小捣蛋',favorite:'不放青椒的鸡蛋饼',
    bio:'小新带着小白追过被风卷走的早饭。如今柜台上那张动感超人贴纸，就是他给掌柜的谢礼。',
    quote:visitors.shin.lines[0]},
  {id:'dora',name:visitors.dora.name,tag:'四次元老饕',favorite:'鸡蛋饼配热豆浆',
    bio:'蓝胖子本来是来找铜锣烧的。后来为了让睡过头的大雄吃上热早饭，连竹蜻蜓都用上了。',
    quote:visitors.dora.lines[0]},
  {id:'ultra',name:visitors.ultra.name,tag:'胜利队巡逻员',favorite:'热豆浆',
    bio:'大古巡逻回来爱捧一杯热豆浆。那回掌柜替他守住了老街，他把发光的神光棒留在了窗台。',
    quote:visitors.ultra.lines[0]},
  {id:'hiroshi',name:nightGuests.hiroshi.name,tag:'末班车后的夜宵客',favorite:'炭火烤肉串配咸豆腐脑',
    bio:'广志松开领带坐到炭炉旁，等着肉串滋滋冒油。吃完还要捎两串回家，特意嘱咐少放辣。',
    quote:nightGuests.hiroshi.line},
  {id:'south',name:'南方阿甜',tag:'桂花糖水派',favorite:'桂花甜豆腐脑',
    bio:'阿甜从南方带来一罐糖桂花。她和老陈争了半条街的甜咸，坐下却先替他把香菜递了过去。',
    quote:nightGuests.south.line},
  {id:'north',name:nightGuests.north.name,tag:'咸卤香菜派',favorite:'咸豆腐脑',
    bio:'老陈认准一勺热卤、一撮香菜。每次抢到靠炉子的座儿，都用帽子给阿甜占着旁边那张凳子。',
    quote:nightGuests.north.line}
]
