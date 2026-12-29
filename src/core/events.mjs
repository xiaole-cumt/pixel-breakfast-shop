// 无参开局沿用旧版的平常日校准路线，指定其他种子即可复现不同的牌序。
export const ordinarySeed=66746
export const cards={
  plain:{name:'平常日',weight:40},
  rain:{name:'春雨',weight:18},
  snow:{name:'小雪',weight:12},
  cold:{name:'寒潮',weight:12},
  market:{name:'菜场特价',weight:10},
  press:{name:'巷报探店',weight:8}
}
export const choices=['steady','bold','heart']

// 校验当日计划，允许试摆时暂不选列。day 为日序，plan 含种子、牌号和选项，confirmed 表示是否已确认。
export function validateEvent(day,plan,confirmed) {
  const {seed,eventId,choice}=plan
  if (!Number.isSafeInteger(day) || day<1 || !Number.isInteger(seed) || seed<0 || seed>0xffffffff)
    throw Error('巷口消息 日序或种子非法 '+day+' '+seed)
  if (!Object.hasOwn(cards,eventId) || (day<=3 && eventId!=='plain'))
    throw Error('第'+day+'天 巷口消息 牌面非法 '+eventId)
  if (choice===null && (!confirmed || eventId==='plain')) return
  if (eventId==='plain' || !choices.includes(choice))
    throw Error('第'+day+'天 巷口消息 '+eventId+' 选项非法或未选择 '+choice)
}

// 每跨一天推进一次种子，按剩余权重抽明日牌。day 为今日序号，seed 为今日种子，eventId 为今日牌号。
export function forecast(day,seed,eventId) {
  validateEvent(day,{seed,eventId,choice:null},false)
  const next=(Math.imul(seed,1664525)+1013904223)>>>0
  if (day<3) return {seed:next,eventId:'plain'}
  const pool=[]
  let total=0
  for (const [id,card] of Object.entries(cards)) {
    if (id===eventId && id!=='plain') continue
    total+=card.weight
    pool.push([id,total])
  }
  const roll=next/2**32*total
  for (const [id,limit] of pool) if (roll<limit) return {seed:next,eventId:id}
  throw Error('巷口消息 抽签池权重异常')
}

// 仅按街坊原始时刻调整新品替换后的票。row 为独立街坊票，eventId 为牌号，choice 为选项，返回空值表示撤票。
export function eventTicket(row,eventId,choice) {
  const {at}=row
  if (choice==='steady') {
    if (eventId==='snow' && at===78) return null
    if ((eventId==='rain' && at===46) || (eventId==='press' && at===32)) row.extraTime=6
  }
  if (choice==='bold') {
    if (eventId==='rain' && at===54) { row.dishes.push('E'); row.bonus=3 }
    if (eventId==='snow' && at===78) { row.dishes.push('C'); row.bonus=3 }
    if (eventId==='cold' && (at===0 || at===54)) { row.dishes.push('M'); row.bonus=1 }
    if (eventId==='press' && at===32) { row.dishes.push('C'); row.bonus=5 }
  }
  if (choice==='heart') {
    if ((eventId==='rain' && at===96) || (eventId==='cold' && at===0)) row.freeItems=['M']
    if ((eventId==='snow' && at===114) || (eventId==='market' && at===54)) row.freeItems=['B']
    row.dishes.push(...row.freeItems)
    if (eventId==='press' && at===32) row.freeItems=['M']
  }
  return row
}
