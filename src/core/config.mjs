// 顺序同时决定成品格、账页与统计表的列序。
export const ids = ['B', 'M', 'E', 'C']
export const recipes = {
  B: {name:'香菇青菜包', short:'菜包', station:'basket', times:[8], yield:2, cost:2, price:3},
  M: {name:'热豆浆', short:'豆浆', station:'pot', times:[6], yield:2, cost:2, price:3},
  E: {name:'鸡蛋饼', short:'鸡蛋饼', station:'pan', times:[4,3], yield:1, cost:3, price:7},
  C: {name:'葱油饼', short:'葱油饼', station:'pan', times:[5,4], yield:1, cost:2, price:5},
  Y: {name:'油条', short:'油条', station:'fryer', times:[3,3], yield:2, cost:3, price:5},
  J: {name:'生煎', short:'生煎', station:'skillet', times:[5,5], yield:2, cost:6, price:8}
}
export const guests = {
  周:{name:'周伯', patience:32}, 唐:{name:'小唐', patience:24},
  岚:{name:'阿岚', patience:28}, 许:{name:'许姨', patience:32}
}
export const upgrades = {
  iron:{name:'厚底饼铛', cost:24, effect:'两种饼第一面都快 1 秒'},
  tap:{name:'定量盛浆器', cost:24, effect:'豆浆满 6 秒自动上台'},
  none:{name:'暂不添置', cost:0, effect:'保留余额和原有工序'}
}
const times = [0,16,32,46,54,62,70,78,96,114]

// 展开当日排单。day 为营业日，rows 每行首字为画像号，余下为菜号。
function schedule(day, rows) {
  const orders = []
  for (const [i,row] of rows.entries()) {
    orders.push({id:day+'-'+(i+1), at:times[i], guest:row[0], dishes:[...row.slice(1)]})
  }
  return orders
}
export const days = [
  schedule(1,['周BM','唐E','岚CM','许B','岚EM','许BM','唐C','岚BM','唐EM','许B']),
  schedule(2,['许B','唐CM','岚EM','唐E','许BM','岚CM','唐EM','许C','周BM','岚B'])
]
export const config = {recipes, guests, days, upgrades}

// 检查正整数列。values 是待检查的数值数组。
function positive(values) {
  for (const n of values) if (!Number.isInteger(n) || n <= 0) return false
  return true
}

// 开局验证引用、行号、时间与容量。data 是完整的四张配置表。
export function validate(data) {
  const stations = {B:'basket',M:'pot',E:'pan',C:'pan',Y:'fryer',J:'skillet'}
  for (const id of Object.keys(stations)) {
    const r = data.recipes?.[id]
    if (!r || r.station !== stations[id] || !r.name || !r.short ||
        !Array.isArray(r.times) || r.times.length !== (['pan','fryer','skillet'].includes(r.station)?2:1) ||
        !positive([...r.times,r.yield,r.cost,r.price]) || (r.station==='pan' && r.times[0]<2))
      throw Error('菜谱表 '+id+' 工位、名称或数值无效')
  }
  for (const key of '周唐岚许') {
    const g = data.guests?.[key]
    if (!g?.name || !positive([g.patience])) throw Error('画像表 '+key+' 无效')
  }
  for (const key of ['iron','tap','none']) {
    const u = data.upgrades?.[key]
    if (!u?.name || !u.effect || (key==='none'?u.cost!==0:!positive([u.cost])))
      throw Error('升级表 '+key+' 无效')
  }
  if (!Array.isArray(data.days) || data.days.length!==2) throw Error('排单表应有两天')
  for (const [d,rows] of data.days.entries()) {
    if (!Array.isArray(rows) || rows.length!==10) throw Error('排单表第'+(d+1)+'天应有十行')
    const ends = []
    for (const [i,row] of rows.entries()) {
      const id = (d+1)+'-'+(i+1)
      const label = '排单表 '+id+' 第'+times[i]+'秒 '
      if (row?.id!==id || row.at!==times[i]) throw Error(label+'编号或时刻无效')
      if (!Object.hasOwn(guests,row.guest) || !Array.isArray(row.dishes) ||
          row.dishes.length<1 || row.dishes.length>2 || new Set(row.dishes).size!==row.dishes.length)
        throw Error(label+'画像或菜品组合无效')
      for (const dish of row.dishes) if (!ids.includes(dish)) throw Error(label+'未知菜号 '+dish)
      while (ends.length && ends[0]<=row.at) ends.shift()
      const end = row.at+data.guests[row.guest].patience
      if (ends.length>=4 || end>150) throw Error(label+'票位或营业时间溢出')
      ends.push(end)
      // 按到期时间升序插入，保证先清理已过期的票。
      for (let j=ends.length-1;j>0 && ends[j]<ends[j-1];j--)
        [ends[j-1],ends[j]] = [ends[j],ends[j-1]]
    }
  }
}
validate(config)
