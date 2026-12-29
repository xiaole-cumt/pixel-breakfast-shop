import {creditReward,spendDecor} from './finance.mjs'
import {syncHonors} from './honors.mjs'
import {emit} from './orders.mjs'

export const decorCatalog={
  wall:{
    classic:{slot:'wall',name:'暖木原色',price:0,desc:'老街青砖暖木本色'},
    morning:{slot:'wall',name:'青瓷晨雾',price:18,desc:'淡青釉砖配米白台面'},
    nostalgia:{slot:'wall',name:'八零花砖',price:26,desc:'墨绿格纹复古怀旧瓷砖'},
    neon:{slot:'wall',name:'赛博霓虹',price:38,desc:'深靛夜墙与粉青霓虹灯带'}
  },
  hanging:{
    none:{slot:'hanging',name:'留白屋檐',price:0,desc:'素雅原木屋檐'},
    chime:{slot:'hanging',name:'和风木风铃',price:12,desc:'晨风拂过叮当轻响'},
    luckyCat:{slot:'hanging',name:'招财猫灯牌',price:22,desc:'挂上后每日开摊首招财 +2 文'},
    neonSign:{slot:'hanging',name:'早安霓虹牌',price:32,desc:'闪烁粉青像素手写灯牌'}
  },
  counter:{
    none:{slot:'counter',name:'清空台角',price:0,desc:'保持柜台宽敞'},
    bonsai:{slot:'counter',name:'迎客小盆栽',price:10,desc:'青翠多肉添晨气'},
    radio:{slot:'counter',name:'红白收音机',price:16,desc:'随伴奏飘出复古音符'},
    fishbowl:{slot:'counter',name:'玻璃金鱼缸',price:24,desc:'小红金鱼吐泡游弋'}
  }
}
export const slogans={
  kpi:'现磨热浆，不卷 KPI',tofu:'甜咸豆腐脑，概不引战',light:'大古同款，喝了有光',
  cat:'猫主子监工，童叟无欺',crisp:'油条现炸，脆到隔壁',lucky:'早起吃热乎，诸事皆顺'
}

// 两处留白共用 none，它代表空位，不是可持有的商品。
const items=new Map()
for (const group of Object.values(decorCatalog))
  for (const [id,item] of Object.entries(group)) if (id!=='none') items.set(id,item)

// 为新店或旧档建立独立的装潢记录。无参数。
export function newDecor() {
  return {owned:['classic'],wall:'classic',hanging:'none',counter:'none',slogan:'kpi',bonusDay:null}
}

// 核对黑板标语。id 为免费标语编号。
function checkSlogan(id) {
  if (typeof id!=='string' || !Object.hasOwn(slogans,id)) throw Error('装潢黑板标语编号无效')
}

// 校验装配位置和使用权。owned 为已拥有编号，slot 为槽位，id 为该槽位的装潢编号。
function checkPlacement(owned,slot,id) {
  if (typeof slot!=='string' || !Object.hasOwn(decorCatalog,slot) ||
      typeof id!=='string' || !Object.hasOwn(decorCatalog[slot],id)) throw Error('装潢槽位或编号无效')
  if (decorCatalog[slot][id].price && !owned.includes(id)) throw Error('尚未拥有该装潢')
}

// 核对装潢存档。decor 为装潢记录，day 为当前营业日。
export function validateDecor(decor,day) {
  if (!decor || typeof decor!=='object' || Array.isArray(decor) || Object.keys(decor).length!==6 ||
      !Number.isSafeInteger(day) || day<1) throw Error('装潢存档格式错误')
  const {owned,slogan,bonusDay}=decor
  if (!Array.isArray(owned) || new Set(owned).size!==owned.length) throw Error('装潢清单无效或重复')
  for (const id of owned) if (!items.has(id)) throw Error('装潢清单编号无效')
  for (const slot of Object.keys(decorCatalog)) checkPlacement(owned,slot,decor[slot])
  checkSlogan(slogan)
  if (bonusDay!==null && (!Number.isSafeInteger(bonusDay) || bonusDay<1 || bonusDay>day))
    throw Error('装潢招财日期错误')
}

// 放置已核准的装潢并提示音效。g 为店铺，slot 为槽位，id 为装潢编号。
function place(g,slot,id) {
  g.decor[slot]=id
  emit(g,'decorPlace')
}

// 用现钱购买并立即装配。g 为店铺，id 为商品编号。
export function buyDecor(g,id) {
  validateDecor(g.decor,g.day)
  const item=items.get(id)
  if (!item) throw Error('未知装潢编号')
  if (!item.price || g.decor.owned.includes(id)) throw Error('已拥有该装潢，不可重复购买')
  spendDecor(g,item.price)
  g.decor.owned.push(id)
  place(g,item.slot,id)
  syncHonors(g)
}

// 免费换装。g 为店铺，selection 为商品编号或含 slot、id 的指定槽位选项。
export function equipDecor(g,selection) {
  validateDecor(g.decor,g.day)
  let slot,id
  if (typeof selection==='string') {
    id=selection
    if (id==='none') {
      const {hanging,counter}=g.decor
      if ((hanging==='none')===(counter==='none')) throw Error('请指定要清空的装潢槽位')
      slot=hanging==='none'?'counter':'hanging'
    } else {
      if (!items.has(id)) throw Error('未知装潢编号')
      slot=items.get(id).slot
    }
  } else {
    if (!selection || typeof selection!=='object' || Array.isArray(selection)) throw Error('装潢选项无效')
    ;({slot,id}=selection)
  }
  checkPlacement(g.decor.owned,slot,id)
  place(g,slot,id)
}

// 免费切换黑板文字。g 为店铺，id 为标语编号。
export function setSlogan(g,id) {
  checkSlogan(id)
  g.decor.slogan=id
}

// 开摊时结算当日首笔招财，入账后才记录日期。g 为当天店铺。
export function collectDecorBonus(g) {
  validateDecor(g.decor,g.day)
  if (g.decor.hanging!=='luckyCat' || g.decor.bonusDay===g.day) return 0
  creditReward(g,'decorBonus',2)
  g.decor.bonusDay=g.day
  syncHonors(g)
  return 2
}
