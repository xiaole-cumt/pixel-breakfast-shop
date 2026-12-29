import {box,cut,oval,line,glint,stamp} from './pixels.mjs'
import {ink,wood,paper,gold,orange} from './palette.mjs'
import {plaqueName} from '../core/festival.mjs'

const wine='#751d35', red='#d82731', scarlet='#ff5132', shine='#fff49a', dark='#371b31'

// 绘制放射状双色烟花。x、y 为炸点，t 为绽放进度，r 为最大半径，c 为外圈颜色。
export function firework(x,y,t,r,c) {
  const reach=r*t*(2-t)
  for (let i=0;i<16;i++) {
    if (t>0.8 && i%2) continue
    const a=i*Math.PI/8, d=reach*(i%2?0.68:1)
    const u=Math.cos(a)*d, v=Math.sin(a)*d+t*t*r*0.32
    line(x+u*(0.55+0.45*t),y+v*(0.55+0.45*t),x+u,y+v,i%2?gold:c)
    if (t<0.65) box(x+u,y+v,2,2,paper)
  }
  if (t<0.35) glint(x,y,shine,3)
}

// 绘制屋檐灯笼。x、top 为挂钩，y 为灯芯高度，f 为动画帧，r 为灯身半径。
export function lantern(x,top,y,f,r) {
  const u=x+Math.round(Math.sin(f*0.26+x)*r/5)
  line(x,top,u,y,ink,2)
  oval(u,y,r+5,r+5,'#ffb02b2c')
  box(u-1,y+r,3,r,wine)
  box(u,y+r,1,r,gold)
  for (const k of [-1,1]) {
    cut(u-r/2,y+k*r-2,r+1,5,ink,1)
    box(u-r/2+1,y+k*r-1,r-1,3,gold)
  }
  oval(u,y,r+2,r,ink)
  oval(u,y,r+1,r-1,wine)
  oval(u,y,r-1,r-1,red)
  oval(u,y,Math.floor(r*0.66),r-1,scarlet)
  oval(u,y,Math.floor(r/3),r-1,'#ff9035')
  for (const k of [-1,1]) box(u-r+1,y+k*Math.floor(r/2),2*r-1,1,'#a4243280')
  glint(u-r/3,y-r/3,shine,1)
}

// 在两根柱子上洒金贴联。left、right 为柱心，y 为上沿，step 为字距，label 为排字函数。
export function couplets(left,right,y,step,label) {
  for (const [x,verse] of [[right,'晨光蒸出千家暖'],[left,'早点香飘百巷春']]) {
    const w=step+3, h=7*step+4, u=x-Math.floor(w/2)
    box(u,y,w,h,wine)
    box(u+1,y+1,w-2,h-2,red)
    for (const [i,ch] of [...verse].entries()) {
      box(i%2?u+1:u+w-2,y+2+i*step,1,1,gold)
      label(ch,x,y+2+(i+0.5)*step,step-1,shine,'sign')
    }
  }
}

// 画菱形倒福，点阵从右下角反向排入。x、y 为贴纸中心。
export function upsideFu(x,y) {
  for (let i=-9;i<=9;i++) {
    const w=9-Math.abs(i)
    box(x-w,y+i,2*w+1,1,wine)
    if (w) box(x-w+1,y+i,2*w-1,1,red)
  }
  stamp(x-5,y-5,[
    'ggggggg..g.','g..g..g..g.','ggggggg..g.','g..g..g.ggg','ggggggg..g.',
    '........g..','.ggggg.g...','.g...g.gggg','.ggggg.....','.........g.','ggggggg...g'
  ],{g:shine})
}

// 挂金匾。x、y 为匾心，label 为排字函数，size 为字号。
export function plaque(x,y,label,size) {
  const w=4*size+14,h=size+5
  cut(x-w/2,y-h/2,w,h,ink)
  cut(x-w/2+1,y-h/2+1,w-2,h-2,gold)
  box(x-w/2+3,y-h/2+2,w-6,1,shine)
  label(plaqueName,x,y,size,wine,'sign')
}

// 画围巾结和金线流苏。x、y 为颈部中心，s 为像素倍率。
export function scarf(x,y,s) {
  stamp(x-6*s,y,[
    'krssssssssrk','krrrrrrrgrrk','.kkkkkkrsrk.','.......rrk..',
    '.......ggk..','.......rrk..'
  ],{k:wine,r:red,s:'#ff6948',g:gold},s)
}

// 画封口红包。x、y 为红包中心。
export function envelope(x,y) {
  cut(x-8,y-10,17,21,wine)
  cut(x-7,y-9,15,18,red)
  for (let i=0;i<5;i++) box(x-7+i,y-8+i,15-2*i,1,scarlet)
  oval(x,y-2,3,3,gold)
  box(x-1,y-3,2,2,wine)
}

// 绘制八角宫灯和谜签。x、y 为灯芯，lit 为是否答对，current 为是否正在作答，f 为动画帧。
export function riddleLantern(x,y,lit,current,f) {
  box(x-1,28,3,y-28,wood)
  if (lit || current) {
    for (const r of [43,36,30]) oval(x,y,r,r+3,lit?'#ffb53138':'#ff735022')
  }
  for (const side of [-1,1]) {
    const u=x+side*20
    box(u-1,y+16,3,24,wine)
    box(u,y+19,1,19,gold)
    cut(u-2,y+30,5,6,scarlet,1)
  }
  cut(x-26,y-25,53,51,dark,7)
  for (let i=-23;i<=23;i++) {
    const w=24-Math.max(0,Math.abs(i)-15)
    box(x-w,y+i,2*w+1,1,lit?scarlet:wine)
    box(x-w+5,y+i,2*w-9,1,lit?orange:red)
    box(x-10,y+i,21,1,lit?shine:current?scarlet:'#bd2934')
  }
  for (const k of [-1,1]) {
    box(x+10*k,y-22,1,45,lit?paper:'#ee7543')
    cut(x-19,y+24*k-3,39,7,dark)
    box(x-17,y+24*k-1,35,3,lit?shine:gold)
  }
  if (lit) {
    for (let i=0;i<6;i++) oval(x+8*Math.cos(i*Math.PI/3),y+8*Math.sin(i*Math.PI/3),4,4,scarlet)
    oval(x,y,4,4,gold)
    glint(x-23,y-18,shine,2+f%3)
  } else upsideFu(x,y)
  box(x-8,y+28,17,21,ink)
  box(x-7,y+28,15,20,current?shine:paper)
}

// 绘制一节金箍红炮仗。x、y 为中心，s 为倍率。
export function cracker(x,y,s) {
  stamp(x-4*s,y-7*s,[
    '.kkkkkk.','kyyyyyyk','kooooook','krsgrrrk','krsrrrdk','krsrrrdk','krsrrrdk',
    'krsrrrdk','krsrrrdk','krsrrrdk','krsrrrdk','kyyyyyyk','kooooook','.kkkkkk.'
  ],{k:ink,y:gold,o:orange,r:red,s:'#ff8051',g:shine,d:wine},s)
}

// 以金绳串起双排小炮。x、y 为手持引线的顶点，n 为炮仗对数。
export function crackerString(x,y,n) {
  box(x,y,2,n*10,gold)
  for (let i=0;i<n;i++) for (const k of [-1,1]) {
    line(x,y+i*10,x+5*k,y+i*10+3,gold)
    cracker(x+5*k,y+i*10+10,1)
  }
}

// 绘制铜锣和锣槌。x、y 为锣心，hit 为敲击状态。
export function gong(x,y,hit) {
  for (const [r,c] of [[13,ink],[12,gold],[10,'#bd612a'],[9,orange],[5,gold],[3,shine]]) oval(x,y,r,r,c)
  const u=x+(hit?1:12),v=y-(hit?1:9)
  line(x+16,y+10,u,v,wood,3)
  oval(u,v,4,4,wine)
  oval(u,v-1,3,2,scarlet)
  if (hit) glint(x-6,y-6,paper,4)
}

// 绘制青铜双耳投壶。x、y 为壶口中心，口沿半宽三十像素。
export function bronzePot(x,y) {
  const patina='#56a295', deep='#214552', light='#a5ce9b'
  oval(x,y+70,51,7,'#34142c77')
  for (const k of [-1,1]) {
    oval(x+k*27,y+19,12,16,ink)
    oval(x+k*27,y+19,10,14,patina)
    oval(x+k*27,y+19,6,10,deep)
  }
  cut(x-26,y+60,53,11,ink)
  box(x-24,y+62,49,6,patina)
  box(x-24,y+66,49,2,gold)
  for (let i=0;i<64;i++) {
    const w=i<25?22-Math.min(5,i):Math.round(17+17*Math.sin((i-25)*Math.PI/39))
    box(x-w,y+i,2*w+1,1,ink)
    box(x-w+2,y+i,2*w-3,1,deep)
    box(x-w+5,y+i,Math.round(w*1.25),1,patina)
    box(x-w+9,y+i,3,1,light)
  }
  for (const j of [13,22,36,53]) {
    const w=j<30?18:32
    box(x-w,y+j,2*w+1,3,deep)
    box(x-w,y+j,2*w+1,1,gold)
  }
  for (let i=-2;i<=2;i++) {
    const u=x+i*12
    line(u-5,y+45,u,y+40,gold,2)
    line(u,y+40,u+5,y+45,gold,2)
    line(u+5,y+45,u,y+50,deep,2)
    line(u,y+50,u-5,y+45,deep,2)
  }
  oval(x,y,33,9,ink)
  oval(x,y,32,8,gold)
  oval(x,y,30,6,deep)
  oval(x,y,10,5,red)
  oval(x,y,5,3,wine)
}

// 画带红羽的竹箭。x、y 为箭尖，angle 为指向弧度，正方向沿屏幕顺时针。
export function bambooArrow(x,y,angle) {
  const u=Math.cos(angle), v=Math.sin(angle)
  line(x,y,x-43*u,y-43*v,wood,3)
  line(x,y,x-43*u,y-43*v,gold)
  for (const k of [-1,1]) {
    line(x,y,x-6*u+k*2*v,y-6*v-k*2*u,'#e6edd9',2)
    line(x-30*u,y-30*v,x-40*u+k*4*v,y-40*v-k*4*u,k===1?scarlet:red,3)
  }
}

// 绘制金角年兽。x、y 为鼻尖，f 为动画帧，charging 表示蓄力，stunned 表示震晕。
export function nian(x,y,f,charging,stunned) {
  const fur=charging?'#ff6225':red, trim=charging?shine:gold
  oval(x,y+53,80,9,'#27152688')
  if (charging) {
    for (const r of [88,79,70]) oval(x,y,r,r-15,'#ff322b55')
    x+=f%2?2:-2
  }
  oval(x,y+23,62,32,dark)
  oval(x,y+21,59,31,wine)
  const floor=y+52
  y+=stunned?7:Math.round(2*Math.sin(f*0.7))
  // 两侧镜像的卷鬃、金角、兽耳和前爪。
  for (const k of [-1,1]) {
    const paw=x+k*49
    cut(paw-19,floor-19,39,23,dark,5)
    cut(paw-17,floor-17,35,18,fur,5)
    for (const d of [-11,0,11]) {
      cut(paw+d-4,floor-7,9,11,wine)
      cut(paw+d-3,floor-6,7,9,paper)
    }
    for (const [dx,dy,r] of [[54,13,19],[64,-4,16],[54,-21,17],[41,-34,17],[18,-39,16]]) {
      const u=x+k*dx,v=y+dy
      oval(u,v,r+2,r+2,dark)
      oval(u,v,r,r,wine)
      oval(u,v-3,r-3,r-3,fur)
      oval(u,v-4,r-7,r-7,scarlet)
      oval(u-k*2,v-2,r-10,r-10,wine)
    }
    for (let i=0;i<26;i++) {
      const u=x+k*(69-i), v=y-39+i
      const r=Math.min(i,25-i,10)
      box(u,v-r,2,2*r+3,dark)
      if (r>2) box(u,v-r+2,2,2*r-1,scarlet)
      if (r>5) box(u,v-r+5,2,2*r-7,wine)
    }
    for (let i=0;i<33;i++) {
      const u=x+k*(48-Math.floor(i*i/46)),v=y-66+i,r=1+Math.floor(i/3)
      box(u-r-2,v,2*r+5,2,dark)
      box(u-r,v,2*r+1,2,i%8===7?'#c06420':trim)
      box(u-r+1,v,2,1,shine)
    }
  }
  oval(x,y-5,50,43,dark)
  oval(x,y-6,48,40,fur)
  oval(x,y+16,34,24,trim)
  const jaw=stunned?6:charging?19:13+f%3
  oval(x,y+17,30,jaw,dark)
  oval(x,y+14+jaw,14,5,scarlet)
  for (const k of [-1,1]) {
    const u=x+k*24
    oval(u,y-11,19,18,trim)
    oval(u,y-11,16,15,dark)
    oval(u,y-11,13,12,paper)
    if (stunned) {
      for (const d of [-1,1]) line(u-7,y-12-6*d,u+5,y-12+6*d,wine,4)
      glint(u+k*35,y-53+f%4,shine,5)
    } else {
      oval(u-k*3,y-11,8,10,charging?red:dark)
      box(u-k*3-4,y-17,5,5,shine)
      box(u-k*3+2,y-8,2,2,paper)
    }
    for (let i=0;i<19;i++) {
      const v=y-22-Math.round(i*0.8)+Math.max(0,i-14)*2
      box(x+k*(6+i*2)-1,v,3,9,wine)
      box(x+k*(6+i*2)-1,v,3,6,trim)
    }
    oval(u,y+6,19,8,orange)
    oval(u,y+4,16,6,paper)
    for (let i=0;i<16;i++) {
      const w=10-Math.floor(i*0.6)
      box(x+k*(22-Math.floor(i/4))-Math.floor(w/2),y+8+i,w,1,paper)
    }
    oval(x+k*9,y+5,10,6,paper)
  }
  oval(x,y-32,8,10,trim)
  oval(x,y-32,5,7,wine)
  glint(x,y-33,shine,3)
  cut(x-13,y-6,27,13,dark,4)
  box(x-7,y-4,14,3,'#ad5261')
  for (const d of [-7,7]) box(x+d-2,y,5,3,'#160f28')
}
