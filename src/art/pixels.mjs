// 所有底层图元最终只填充整像素矩形。
let ctx
// 选择当前离屏绘图上下文。target 是二维画笔。
export function use(target) { ctx=target; ctx.imageSmoothingEnabled=false }
// 画矩形。x、y 为左上角，w、h 为宽高，c 为颜色。
export function box(x,y,w,h,c) {
  ctx.fillStyle=c
  ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))
}
// 绘制阶梯切角框。x、y 为左上角，w、h 为尺寸，c 为填色，r 为切角。
export function cut(x,y,w,h,c,r=2) {
  box(x+r,y,w-2*r,h,c)
  box(x,y+r,w,h-2*r,c)
  if (r>=2) box(x+1,y+1,w-2,h-2,c)
}
// 绘制椭圆。x、y 为中心，a、b 为半轴，c 为颜色。
export function oval(x,y,a,b,c) {
  for (let i=-b;i<=b;i++) {
    const half=Math.round(a*Math.sqrt(1-(i/(b+0.38))**2))
    box(x-half,y+i,half*2+1,1,c)
  }
}
// 整数插值描线。x、y 为起点，u、v 为终点，c 为颜色，w 为笔宽。
export function line(x,y,u,v,c,w=1) {
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(u-x),Math.abs(v-y))))
  for (let i=0;i<=n;i++) box(x+(u-x)*i/n,y+(v-y)*i/n,w,w,c)
}
// 按字符索引颜色绘制点阵。x、y 为起点，rows 是字符行，colors 为色表，s 为放大倍数。
export function stamp(x,y,rows,colors,s=1) {
  for (const [j,row] of rows.entries()) for (let i=0;i<row.length;i++) {
    const k=row[i]
    if (k==='.') continue
    if (!Object.hasOwn(colors,k)) throw Error('点阵缺少颜色 '+k)
    box(x+i*s,y+j*s,s,s,colors[k])
  }
}
// 绘制像素闪光。x、y 为中心，c 为颜色，r 为半径。
export function glint(x,y,c,r=3) {
  box(x-r,y,2*r+1,1,c)
  box(x,y-r-1,1,r*2+3,c)
  if (r>2) box(x-1,y-1,3,3,c)
}
// 固定种子纹理噪点。i 为格子编号，n 为取值上限。
export function grain(i,n) {
  const v=Math.sin(i*76.83+0.34)*3903.5
  return Math.floor((v-Math.floor(v))*n)
}
