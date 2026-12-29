import {box,cut,oval,line,stamp,glint} from './pixels.mjs'
import {ink,navy,paper,wood,red,orange,gold} from './palette.mjs'

const colors={k:ink,n:navy,w:'#fff9df',p:'#ffc490',t:'#dc865e',r:red,o:orange,y:gold,
  b:'#1E90DD',c:'#bff7ee',d:'#346584',g:'#21837b',s:'#afbcca',a:'#745051',h:wood,
  R:'#E03A32',Y:'#F5C73D',K:'#161622',P:'#EB6B96',L:'#ffb9cf',D:'#ac3564'}

// 熟客共用 18×22 的画布，脚底对齐末行。
const shin=[
  '........kk........','.....kkkggkkk.....','...kkgbbgggggkk...',
  '..kgbbggggggyygk..','.kgggggwggggggggk.','.kkkkkkkkkkkkkkkk.',
  '..khahhkhhhkhhhk..','..khhpppppppphhk..','..khpkkppppkkphk..',
  '.kppppppppppppppk.','.ktppkkppppkkpptk.','..kppttppppttppk..',
  '...kppppkkppppk...','....kkppppppkk....','...kRRRRRRRRRRk...',
  '..kRRRRRRRRRRRRk..','..kppkRRRRRRkppk..','...kkYYYYYYYYkk...',
  '....kYYYkkYYYk....','.....kppkkppk.....','....kgggkkgggk....',
  '....kkkkkkkkkk....'
]
const pup=[
  '...kkkkk....','..kwwwwwk...','.kawwkwkwk..','.kawwwwwkk.k',
  '..kwwkkwk.kw','...krrrkwwk.','...kwwwwwwk.','...kwkwkkwk.','...kk.kk.kk.'
]
const dora=[
  '......kkkkkk......','....kkbbbbbbkk....','...kbbcccbbbbbk...',
  '..kbbccbbbbbbbbk..','.kbbccbbbbbbbbbbk.','.kbcbbbbbbbbbbbbk.',
  '.kbbbbbbbbbbbbbbk.','.kbbbkkbbbbkkbbbk.','.kbbkbbkbbkbbkbbk.',
  '.kbcbkkbbbkkbcbck.','kbbcbkkbbbkkbcbbbk','kkbbwwwwkwwwwbbbkk',
  '.kbwwwwkkkwwwwbbk.','..kkwwwrrrwwwwkk..','...kdkkkkkkkkdk...',
  '..kbbbbwwwwbbbbk..','..kcbbwwwwwwbbck..','...kkbwwwwwwbkk...',
  '....kbbwwwwbbk....','....kbbbbbbbbk....','...kcckkkkkkcck...',
  '...kkkk....kkkk...'
]
const ultra=[
  '......kk..kk......','....kkKnkkKKkk....','...kKnnKKKKKKKk...',
  '..kKnnKKKKKKKKKk..','..kKKKKppKKKKKKk..','..kKKppppppppKKk..',
  '..kKpkkkppkkkpKk..','.kppppppppppppppk.','.ktpwKKppppKKwptk.',
  '.ktppKKppppKKpptk.','..kpppppttpppppk..','..kppppppppppppk..',
  '...kpppkkkkpppk...','....kkppppppkk....','...kRRwKKKKwRRk...',
  '..kRwwwRwwRwwwRk..','..kwwKwwRRwwKwwk..','..kKKkwwKwwwkKKk..',
  '..kppkKKyyKKkppk..','...kkknnkknnkkk...',
  '....knnnkknnnk....','....kkkkkkkkkk....'
]
const portraits={shin,dora,ultra}

// 三件纪念品使用同一块 16 像素画布，图鉴和店内共用点阵。
const icons={
  sticker:[
    '......kkkk......','....kkwwwwkk....','..kkwwrrrrwwkk..','.kwwrrryyrrrwwk.',
    '.kwrryywwyyrrwk.','kwrrywwwwwwyrrwk','kwrywwkwwkwwyrwk','kwrywwwwwwwwyrwk',
    'kwryywkkkkwyyrwk','kwrryyyyyyyyrrwk','kwrrrrroorrrrwwk','.kwrwrrrrrwkwsk.',
    '.kwwrrrwrkkssk..','..kkwwrrkwssk...','....kkwwkkk.....','......kk........'
  ],
  doorCharm:[
    '..kkkkkkkkkkkk..','.kLLLLLLLLLLLLk.','.kLDDDDDDDDDDPk.','.kLDLLLLLLLLDPk.',
    '.kLDLPPPPPPPDPk.','.kLDLPPPPPPPDPk.','.kLDLPPPPPPPDPk.','.kLDLPPPPkkPDPk.',
    '.kLDLPPPkYYkDPk.','.kLDLPPPkYokDPk.','.kLDLPPPPkkPDPk.','.kLDLPPPPPPPDPk.',
    '.kLDLPPPPPPPDPk.','.kLDDDDDDDDDDPk.','kLLLLLLLLLLLLPPk','kkkkkkkkkkkkkkkk'
  ],
  spark:[
    '.......kk.......','......kYYk......','...k.kywwyk.k...','..kykYwccwYkyk..',
    '..kwyycwwcyywk..','...kyYwccwYyk...','....koywwyok....','.....koYYok.....',
    '......kwwk......','.....kYyyYk.....','......kwok......','......kyok......',
    '......kyok......','......kyok......','.....koyyok.....','......kkkk......'
  ]
}

// 绘制纪念品。id 为摆件编号，x、y 为左上角，s 为像素倍率。
export function trophy(id,x,y,s=1) {
  if (!Object.hasOwn(icons,id)) throw Error('未知奇遇摆件 '+id)
  stamp(x,y,icons[id],colors,s)
}

// 绘制金色旋翼。x、y 为转轴，f 为动画帧，s 为倍率。
export function rotor(x,y,f,s=1) {
  const r=[10,6,2,6][f%4]*s
  box(x-s,y,2*s,4*s,ink)
  box(x-r,y,2*r,2*s,wood)
  box(x-r,y,2*r,s,gold)
  box(x-s,y-s,2*s,2*s,red)
}

// 绘制熟客及随身物。id 为访客编号，x、y 为人物上沿中心，f 为动画帧，s 为倍率，served 表示刚收到早点。
export function cameo(id,x,y,f,s=1,served=false) {
  if (!Object.hasOwn(portraits,id)) throw Error('未知奇遇熟客 '+id)
  const bob=Math.floor(f/3)%2
  stamp(x-9*s,y+bob,portraits[id],colors,s)
  if (id==='shin') {
    stamp(x+7*s,y+13*s-bob,pup,colors,s)
  } else if (id==='dora') {
    rotor(x,y-3*s+bob,f,s)
  } else {
    trophy('spark',x,y+6*s+bob,s)
    box(x+6*s,y+18*s+bob,3*s,2*s,ink)
    box(x+6*s,y+18*s+bob,2*s,s,colors.p)
  }
  if (served) glint(x-11*s,y+4*s-bob,gold,2*s)
}

// 绘制围裙巨人。x、y 为头部中心，f 为动画帧，alert 表示计时器告急，guard 表示架锅格挡。
export function giant(x,y,f,alert,guard) {
  const crimson='#D63838',purple='#6A4B9C',silver='#E2E8F0'
  const white='#fff',shade='#a5b9d6'
  for (const d of [-1,1]) {
    const u=x+d*26
    cut(u-13,y+76,27,43,ink)
    cut(u-10,y+78,21,38,purple)
    box(u-10,y+96,21,10,silver)
    cut(u-15,y+107,31,12,ink)
    box(u-12,y+109,25,6,crimson)
    cut(x+d*47-14,y+24,29,58,ink)
    cut(x+d*47-11,y+27,23,52,purple)
    cut(x+d*47-11,y+27,23,20,crimson)
    box(x+d*47-11,y+47,23,5,silver)
    box(x+d*47-11,y+66,23,6,shade)
    oval(x+d*47,y+78,15,14,ink)
    oval(x+d*47,y+77,12,11,silver)
  }
  cut(x-38,y+21,77,72,ink)
  cut(x-35,y+24,71,66,crimson)
  for (const d of [-1,1]) line(x+d*28-2,y+25,x+d*15-2,y+52,silver,5)
  cut(x-30,y+55,61,39,white)
  box(x-35,y+55,71,5,shade)
  box(x-30,y+86,61,3,colors.b)
  cut(x-16,y+65,33,15,shade)
  glint(x,y+71,white,5)
  oval(x,y-21,14,17,ink)
  oval(x,y-21,10,13,gold)
  cut(x-34,y-20,69,44,ink)
  cut(x-30,y-18,61,38,shade)
  for (let i=-2;i<=2;i++) cut(x+i*11-5,y-16,10,35,silver)
  for (let i=0;i<4;i++) box(x-23-6*i,y-28+3*i,47+12*i,4,i===3?ink:purple)
  box(x-39,y-20,79,2,gold)
  for (const d of [-1,1]) {
    line(x+d*8,y-2,x+d*22,y-7,ink,3)
    oval(x+d*14,y+6,7,6,ink)
    oval(x+d*14,y+6,5,4,gold)
    box(x+d*14-2,y+4,4,3,white)
  }
  oval(x,y+41,15,15,ink)
  oval(x,y+41,12,12,gold)
  oval(x,y+41,9,9,alert?(f%2?crimson:'#ff8370'):(f%4<2?'#238ce7':'#54dbff'))
  glint(x-2,y+39,paper,4)
  if (guard) {
    line(x+44,y+83,x+94,y+17,ink,9)
    line(x+46,y+85,x+96,y+19,'#96605a',4)
    for (const [u,r,c] of [[94,20,ink],[96,17,'#9daebd'],[100,13,navy],[102,9,'#475069']])
      oval(x+u,y+15,r,42,c)
  }
}

// 绘制双钳怪兽。x、y 为躯干中心，f 为动画帧，hot 表示蓄力抬钳。
export function kaiju(x,y,f,hot) {
  const dark='#211d42',blue='#3862ae',violet='#694ba1',silver='#c8dbf2'
  const glow=hot?'#fff6a0':gold
  for (const d of [-1,1]) {
    const u=x+d*70,v=y-12+(hot?-15:f%3*2)
    line(x+d*32-10,y+8,u-10,v-10,dark,21)
    line(x+d*32-6,y+12,u-6,v-6,blue,13)
    oval(u,v,22,22,dark)
    oval(u,v,18,18,violet)
    oval(u,v-3,15,14,silver)
    for (const j of [-1,1]) {
      const tip=u+j*(hot?4:10)
      line(u+j*11-8,v-16,u+j*20-8,v-36,dark,17)
      line(u+j*20-6,v-34,tip-6,v-53,dark,13)
      line(u+j*11-5,v-13,u+j*20-5,v-33,silver,11)
      line(u+j*20-3,v-31,tip-3,v-50,silver,7)
    }
    oval(u,v,9,9,dark)
    oval(u,v,6,6,hot?glow:blue)
    cut(x+d*25-16,y+31,32,24,dark)
    cut(x+d*25-12,y+36,24,15,violet)
    box(x+d*25-12,y+46,24,4,silver)
  }
  oval(x,y,52,45,dark)
  oval(x,y,48,41,blue)
  for (let i=0;i<3;i++) {
    oval(x,y+23-i*11,31+i*4,13,dark)
    oval(x,y+21-i*11,28+i*4,11,violet)
    box(x-12,y+25-i*11,25,3,silver)
  }
  oval(x,y-26,42,36,dark)
  oval(x,y-27,38,32,violet)
  oval(x,y-31,32,26,blue)
  for (const d of [-1,1]) {
    const u=x+d*18
    oval(u,y-30,15,14,dark)
    oval(u,y-30,11,10,glow)
    oval(u,y-30,3,8,dark)
    box(u-6,y-36,4,4,paper)
    line(x+d*6-2,y-41,x+d*27-2,y-50,silver,5)
    line(x+d*18-2,y-16,x+d*8-2,y-9,silver,5)
  }
  for (let i=-2;i<=2;i++) box(x+i*4-1,y-16,3,11-Math.abs(i)*2,dark)
}
