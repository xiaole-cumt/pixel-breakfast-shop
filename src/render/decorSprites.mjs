import {box,cut,glint,line,oval,stamp,use} from '../art/pixels.mjs'
import {gold,ink,navy,paper,red,wood} from '../art/palette.mjs'
import {slogans} from '../core/decor.mjs'

// 左台角与餐盘共用这条分界线，右边的六道菜各留至少 38 像素。
export const decorWidth=60
const glazes={
  morning:['#629b99','#a5d4cb','#c8e5da','#fff6db'],
  nostalgia:['#163f3d','#246053','#39796b','#f0c884'],
  neon:['#19172e','#292445','#373064','#72fff0']
}

// 在指定内墙铺砖，边缘残砖只画到墙界。id 为墙纸编号，x、y 为左上角，w、h 为宽高。
export function drawWall(id,x,y,w,h) {
  if (id==='classic') return
  const [joint,dark,light,trim]=glazes[id]
  box(x,y,w,h,joint)
  for (let v=0;v<h-1;v+=14) for (let u=0;u<w-1;u+=16) {
    const a=x+u,b=y+v,tw=Math.min(15,w-u-1),th=Math.min(13,h-v-1)
    box(a,b,tw,th,(u/16+v/14)%2?dark:light)
    if (id==='morning') box(a,b,tw,1,trim)
    if (id==='nostalgia' && tw>=12 && th>=11) {
      box(a+4,b+6,7,1,trim)
      box(a+7,b+3,1,7,trim)
      box(a+6,b+5,3,3,'#ffe5b3')
    }
  }
  box(x,y+h-3,w,2,trim)
  if (id==='neon') {
    box(x,y+1,w,2,'#fb559f')
    box(x,y+3,w,2,'#ac397a')
    box(x,y+h-5,w,2,'#258a9e')
  }
}

// 绘制随风摆动的黄铜铃和红纸签。x、y 为绳结，f 为六帧时钟。
function chime(x,y,f) {
  const d=Math.round(2*Math.sin(f*.6))
  line(x,y,x+d,y+5,wood)
  x+=d
  oval(x,y+8,5,5,ink)
  oval(x,y+8,4,4,'#d67e32')
  box(x-2,y+5,2,4,gold)
  cut(x-7,y+9,15,4,ink,1)
  box(x-6,y+10,13,2,gold)
  line(x,y+13,x+d,y+16,ink)
  box(x+d-2,y+15,5,6,'#9a3028')
  box(x+d-1,y+15,3,5,red)
  box(x+d,y+16,1,3,paper)
}

// 绘制带铜钱和招手爪的灯牌。x、y 为挂点，f 为六帧时钟。
function luckyCat(x,y,f) {
  box(x-1,y,2,5,wood)
  cut(x-10,y+4,21,17,ink,3)
  cut(x-9,y+5,19,15,'#bc3f32')
  stamp(x-8,y+3,[
    '.kk......kk..','.kokkkkkkok..','.kpowwwwwpk..','kwoowwwwwwwk.',
    'kwwkkwwwkkwk.','kwwwwrwwwwwk.','.kwwkkkwwwk..','..krrrrrrk...',
    '.kwwwggwwwk..','.kwwgoogwwk..','.kwwgoogwwk..','.kwwwggwwwk..',
    '.kwkkwwwkkwk.','..kkkkkkkkk..'
  ],{k:ink,o:'#ec9139',w:paper,p:'#fd9c83',r:red,g:gold})
  const paw=y+8+Math.floor(f/3)%2*3
  cut(x+4,paw,5,y+17-paw,ink,1)
  box(x+5,paw+1,3,y+15-paw,paper)
  box(x+5,paw+2,3,1,'#e68b4b')
  box(x-6,y+18,13,1,gold)
}

// 用点阵写出“早安”，让灯牌随背景一起被前景遮挡。x、y 为挂点，f 为六帧时钟。
function neonSign(x,y,f) {
  for (const dx of [-8,8]) box(x+dx,y,1,6,navy)
  cut(x-12,y+4,25,16,'#281834')
  cut(x-11,y+5,23,14,'#a03783')
  box(x-10,y+6,21,12,'#292245')
  stamp(x-9,y+7,[
    '.ppppppp......c....','.p.....p...ccccccc.','.ppppppp...c..c..c.',
    '.p.....p.....c.....','.ppppppp..ccccccccc','....p.......c...c..',
    'ppppppppp....ccc...','....p........cc.c..','....p.....ccc....cc'
  ],{p:f%19===0?'#b45a92':'#ff93d1',c:f%19===2?'#479893':'#79fff3'})
}

// 绘制带釉花盆和多肉叶片。x 为花盆中轴，y 为底边。
function bonsai(x,y) {
  for (const [u,v] of [[0,-15],[-7,-12],[7,-12],[-3,-10],[3,-10]]) {
    oval(x+u,y+v,4,4,'#224738')
    oval(x+u,y+v,3,3,u<0?'#54a369':'#82bd63')
    box(x+u-1,y+v-2,2,1,'#d2ee86')
  }
  cut(x-8,y-8,17,9,ink)
  box(x-6,y-6,13,5,'#e66f44')
  box(x-4,y-5,2,3,'#ffbc69')
  cut(x-10,y-9,21,4,wood,1)
  box(x-9,y-8,19,2,paper)
}

// 绘制红白收音机和升起的音符。x 为机身中轴，y 为底边，f 为六帧时钟。
function radio(x,y,f) {
  line(x-5,y-11,x-10,y-18,navy,2)
  cut(x-11,y-12,23,13,ink)
  box(x-10,y-11,21,10,red)
  box(x-9,y-10,19,3,paper)
  box(x+3,y-10,1,3,navy)
  for (let i=-8;i<1;i+=2) box(x+i,y-6,1,5,ink)
  oval(x+6,y-4,2,2,paper)
  const v=y-13-f%5
  box(x+6,v-3,1,4,gold)
  box(x+7,v-3,2,1,gold)
  box(x+3,v,4,2,gold)
}

// 绘制玻璃缸、游动的金鱼和气泡。x 为缸体中轴，y 为底边，f 为六帧时钟。
function fishbowl(x,y,f) {
  oval(x,y-8,11,8,navy)
  oval(x,y-8,10,7,'#b8eeeb')
  oval(x,y-7,9,6,'#439ab1')
  box(x-8,y-16,17,3,navy)
  box(x-7,y-15,15,1,paper)
  box(x-8,y-10,1,4,'#eaffff')
  const u=x+Math.round(3*Math.sin(f*.45)),d=Math.cos(f*.45)>0?1:-1
  box(u-5*d-1,y-9,3,5,'#ff742e')
  oval(u,y-7,4,2,'#ff512f')
  box(u+d,y-8,2,1,ink)
  box(u+4*d,y-10-f%4,2,2,paper)
  box(x-6,y-1,13,2,navy)
}

const hangings={chime,luckyCat,neonSign}
const ornaments={bonsai,radio,fishbowl}

// 屋檐左端避开奇遇木托和首日引导条。g 为店铺，f 为六帧时钟。
export function drawHanging(g,f) {
  const {hanging}=g.decor
  if (hanging==='none') return
  const [x,y]=g.screen==='title'?[111,24]:g.day===1?[111,18]:[35,1]
  hangings[hanging](x,y,f)
}

// 画台角摆件和今日特供板。g 为店铺，f 为六帧时钟，label 为高清文字队列入口。
export function drawCounterDecor(g,f,label) {
  const {counter,slogan}=g.decor, text=slogans[slogan], title=g.screen==='title'
  const x=title?149:decorWidth/2,y=title?184:235
  if (counter!=='none') {
    cut(x-14,y+1,29,4,wood,1)
    box(x-13,y+1,27,1,gold)
    ornaments[counter](x,y,f)
  }
  if (title) {
    cut(162,135,156,18,ink)
    cut(163,136,154,16,'#d99a53')
    box(165,137,150,14,'#193b39')
    label('今日特供',190,144,10,gold)
    label(text,263,144,10,paper)
  } else {
    const [first,second]=text.split('，')
    if (counter==='none') label('今日特供',x,228,10,gold)
    cut(1,239,58,30,ink)
    cut(2,240,56,28,'#dc9a52')
    box(4,242,52,24,'#193b39')
    label(first+'，',x,248,10,gold)
    label(second,x,260,10,paper)
  }
}

// 商品色块复用店面像素图。canvas 为带槽位和编号的 30×22 预览画布。
export function drawDecorPreview(canvas) {
  const {slot,id}=canvas.dataset
  const ctx=canvas.getContext('2d')
  if (!ctx) throw Error('无法创建装潢预览画布 '+id)
  use(ctx)
  if (slot==='wall') {
    if (id!=='classic') return drawWall(id,0,0,30,22)
    box(0,0,30,22,'#a15c3c')
    for (const y of [0,10]) {
      box(0,y,30,1,wood)
      box(0,y+1,30,1,'#e29b5b')
      box(y,y+4,9,1,'#803c2b')
    }
  } else if (slot==='hanging') {
    box(0,0,30,22,'#9ec4cc')
    box(0,0,30,3,wood)
    if (id!=='none') hangings[id](15,1,1)
  } else if (slot==='counter') {
    box(0,0,30,22,'#5a4843')
    box(0,20,30,2,'#db985f')
    if (id!=='none') ornaments[id](15,19,1)
  } else throw Error('未知装潢预览槽位 '+slot)
}
