import {visitors} from './cameos.mjs'
import {syncHonors} from './honors.mjs'

export const stakes={
  practice:{name:'亲友练习局',stake:0,entry:0,cap:0},
  small:{name:'街坊小局',stake:2,entry:6,cap:24},
  medium:{name:'老街中局',stake:5,entry:15,cap:60},
  high:{name:'茶室大局',stake:10,entry:30,cap:120}
}
const rewardNotes={honor:'荣誉赏金',catTip:'招财猫小费',heroBonus:'护街红包',comboTip:'连击小费',
  nian_battle:'年兽赏金',firecrackers:'炮仗红包',lantern_riddles:'灯谜赏钱',pitch_pot:'投壶雅礼',
  nightMarket:'深夜宵夜盈利',fortune:'红竹求签赏金',decorBonus:'招财猫开摊赏金',rushPrize:'老街厨王争霸赛奖金',
  secretTip:'秘方口碑赏',songTip:'街坊点歌小费'}
const notes={deposit:'存钱',withdraw:'取钱',borrow:'借款',repay:'还款',decor:'老街装潢铺',lab:'秘方研发费',
  depositInterest:'存息',debtInterest:'借息',cards:'斗地主',mahjong:'麻将',...rewardNotes}

// 建立独立的钱庄账户。无参数。
export function newFinance() {
  return {cashAdjust:0,deposit:0,debt:0,ledger:[]}
}

// 检查文钱精度。value 是有符号的文数。
function money(value) {
  if (!Number.isSafeInteger(value)) throw Error('金融金额必须是安全整数')
  return value
}

// 读取可用现钱，不含存折。g 为店铺。
export function walletCash(g) {
  return money((g.pages.length?money(g.pages.at(-1).balance):0)+money(g.finance.cashAdjust))
}

// 核对账户和流水。f 为金融存档，day 为当前营业日。
export function validateFinance(f,day) {
  if (!f || !Number.isSafeInteger(day) || day<1 || money(f.deposit)<0 || money(f.debt)<0 ||
      !Array.isArray(f.ledger) || f.ledger.length>24) throw Error('金融账户格式错误')
  money(f.cashAdjust)
  let previous=1
  for (const row of f.ledger) {
    if (!row || !Number.isSafeInteger(row.day) || row.day<previous || row.day>day ||
        typeof row.kind!=='string' || !Object.hasOwn(notes,row.kind) ||
        typeof row.note!=='string' || !row.note.trim()) throw Error('金融流水格式错误')
    money(row.cashAfter)
    const amount=money(row.amount)
    if (['deposit','repay','debtInterest','decor','lab'].includes(row.kind)?amount>=0:
        ['cards','mahjong'].includes(row.kind)?Math.abs(amount)>120:amount<=0)
      throw Error('金融流水金额错误')
    previous=row.day
  }
}

// 原子记账。g 为店铺，kind 为业务编号，amount 为有符号收支，cash 为现钱增量，
// deposit、debt 为变动后存款和欠款，note 为流水说明。存息与借息仅滚入各自本金。
function post(g,kind,amount,cash,deposit,debt,note=notes[kind]) {
  const f=g.finance
  const row={day:g.day,kind,amount,note,cashAfter:money(walletCash(g)+cash)}
  money(row.cashAfter+deposit)
  const next={cashAdjust:money(f.cashAdjust+cash),deposit,debt,ledger:[...f.ledger.slice(-23),row]}
  validateFinance(next,g.day)
  Object.assign(f,next)
  return row
}

// 办理存取借还。g 为店铺，kind 为业务编号，amount 为正整数文数。
export function transact(g,kind,amount) {
  if (money(amount)<=0) throw Error('金融金额必须为正整数')
  const {deposit,debt}=g.finance
  if ((kind==='deposit' || kind==='repay') && amount>walletCash(g)) throw Error('现钱不足')
  let row
  switch (kind) {
    case 'deposit':
      row=post(g,kind,-amount,-amount,deposit+amount,debt)
      break
    case 'withdraw':
      if (amount>deposit) throw Error('存折余额不足')
      row=post(g,kind,amount,amount,deposit-amount,debt)
      break
    case 'borrow':
      if (debt+amount>120) throw Error('借款超过120文上限')
      row=post(g,kind,amount,amount,deposit,debt+amount)
      break
    case 'repay':
      if (amount>debt) throw Error('还款超过欠款')
      row=post(g,kind,-amount,-amount,deposit,debt-amount)
      break
    default: throw Error('未知钱庄业务 '+kind)
  }
  syncHonors(g)
  return row
}

// 只用现钱支付装潢费。g 为店铺，amount 为正整数文数。
export function spendDecor(g,amount) {
  if (money(amount)<=0) throw Error('装潢金额必须为正整数')
  if (amount>walletCash(g)) throw Error('装潢现钱不足')
  return post(g,'decor',-amount,-amount,g.finance.deposit,g.finance.debt)
}

// 只用现钱支付秘方研发费。g 为店铺，amount 为正整数文数。
export function spendLab(g,amount) {
  if (money(amount)<=0) throw Error('秘方研发金额必须为正整数')
  if (amount>walletCash(g)) throw Error('秘方研发现钱不足')
  return post(g,'lab',-amount,-amount,g.finance.deposit,g.finance.debt)
}

// 记入活动奖励。g 为店铺，kind 为活动编号，amount 为奖励文数。
export function creditReward(g,kind,amount) {
  if (typeof kind!=='string' || !Object.hasOwn(rewardNotes,kind) || money(amount)<=0)
    throw Error('金融奖励错误')
  return post(g,kind,amount,amount,g.finance.deposit,g.finance.debt)
}

// 在新营业日将两项利息滚入本金。g 为已完成采购的次晨店铺。
export function accrueInterest(g) {
  const {deposit,debt}=g.finance
  const earned=deposit?Math.max(1,Math.floor(deposit/20)):0
  const owed=debt?Math.max(1,Math.floor(debt/10)):0
  const savings=money(deposit+earned), loan=money(debt+owed)
  if (earned) post(g,'depositInterest',earned,0,savings,debt)
  if (owed) post(g,'debtInterest',-owed,0,savings,loan)
}

// 用独立种子原地洗牌，不推进巷口消息。items 为待洗数组，seed 为无符号32位种子。
export function shuffle(items,seed) {
  if (!Number.isInteger(seed) || seed<0 || seed>0xffffffff) throw Error('茶室种子非法')
  for (let i=items.length-1;i>0;i--) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const j=Math.floor(seed/2**32*(i+1))
    ;[items[i],items[j]]=[items[j],items[i]]
  }
  return items
}

// 开桌验资并轮换牌友。g 为店铺，level 为底注档，seed 为洗牌种子，count 为街坊人数。
export function openTable(g,level,seed,count) {
  if (typeof level!=='string' || !Object.hasOwn(stakes,level)) throw Error('未知茶室档位')
  const {entry,stake,cap}=stakes[level]
  if (entry && walletCash(g)<entry) throw Error('茶室入场现钱不足')
  const pool=[
    {name:'周伯',line:'这手牌，配碗热豆浆！'},{name:'许姨',line:'慢点儿，我算算。'},
    {name:'阿岚',line:'趁热出手！'},{name:'小唐',line:'看准了再下筷！'}
  ]
  const lines={shin:'动感光波，看我出牌！',dora:'借我四次元口袋摸张好牌！',ultra:'相信光的力量，这把一定赢！'}
  for (const [id,visitor] of Object.entries(visitors))
    if (g.cameos.affection[id]>0) pool.push({name:visitor.name,line:lines[id]})
  shuffle(pool,seed)
  return {level,stake,cap,players:[{name:'掌柜',line:'请多指教！'},...pool.slice(0,count)],settled:false}
}

// 按玩家单局净额封顶并只结一次。g 为店铺，state 为终局，kind 为游戏编号，units 为带符号底注倍数。
export function settleRound(g,state,kind,units) {
  if (state.phase!=='done' || state.settled || state.kind!==kind) throw Error('牌局未结束或已结算')
  const {stake,cap}=stakes[state.level]
  const due=money(stake*money(units))
  const lossLimit=Math.min(cap,Math.max(0,walletCash(g)))
  const amount=due<0 && lossLimit>0?Math.max(-lossLimit,due):Math.max(0,Math.min(cap,due))
  if (stake) post(g,kind,amount,amount,g.finance.deposit,g.finance.debt,notes[kind]+' · '+stakes[state.level].name)
  state.settled=true
  state.amount=amount
  // 练习局底注为零，按阵营或胡牌的净倍数判胜。
  if (units>0) g.honors.stats[kind==='cards'?'doudizhuWins':'mahjongWins']++
  syncHonors(g)
  return amount
}
