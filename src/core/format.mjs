// 将营业秒数 seconds 换算为从六点起算的店内时间。
export function clock(seconds) {
  const m = 360+Math.floor(seconds)
  return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
}

// 格式化收支。amount 为整数铜钱数。
export function signed(amount) {
  return amount>0?'+'+amount:String(amount)
}
