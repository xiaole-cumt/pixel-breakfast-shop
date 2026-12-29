import {box,cut,oval,line,stamp,glint} from './pixels.mjs'
import {ink,navy,paper,wood,red,orange,gold} from './palette.mjs'

const colors={k:ink,n:navy,w:'#fff9df',p:'#ffc490',t:'#dc865e',r:red,o:orange,y:gold,
  b:'#58c5dd',c:'#bff7ee',d:'#346584',g:'#21837b',s:'#afbcca',a:'#745051',h:wood}

// 阿禾的贝雷帽沾着两滴颜料，背带裤口袋里藏着画笔。
const painter=[
  '........kk........','.....kkkggkkk.....','...kkgbbgggggkk...',
  '..kgbbggggggyygk..','.kgggggwggggggggk.','.kkkkkkkkkkkkkkkk.',
  '..khahhkhhhkhhhk..','..khhpppppppphhk..','..khpkkppppkkphk..',
  '.kppppppppppppppk.','.ktppkkppppkkpptk.','..kppttppppttppk..',
  '...kppppkkppppk...','....kkppppppkk....','...krryrrrryrrk...',
  '..krrryyyyyyrrrk..','..kppkyywwyykppk..','...kkkyygoyykkk...',
  '.....kooyyook.....','.....kppkkppk.....','....kgggkkgggk....',
  '....kkkkkkkkkk....'
]
const pup=[
  '...kkkkk....','..kwwwwwk...','.kawwkwkwk..','.kawwwwwkk.k',
  '..kwwkkwk.kw','...krrrkwwk.','...kwwwwwwk.','...kwkwkkwk.','...kk.kk.kk.'
]
// 米粒戴飞行护目镜和邮政挎包，尖耳与翼形尾巴区分飞行姿态。
const postcat=[
  '..kk..........kk..','..kbkk......kkbk..','..kbcgkkkkkkgcbk..',
  '..kbkdooooyydkbk..','.kkkooyyyyyyookkk.','.kdkkkkoookkkkddk.',
  '.kknccnkkknccnkkk.','.kbncbndddncbnbbk.','.kbkkkkbbbkkkkbbk.',
  '.kbcbkkbbbkkbcbck.','kbbcbkkbbbkkbcbbbk','kkbbwwwwkwwwwbbbkk',
  '.kbwwwwkkkwwwwbbk.','..kkwwwrrrwwwwkk..','...kgkkkkkkkogk...',
  '..kbbggggggoabbk..','..kcbbooooaabbck..','...kkkwwwwwkkk....',
  '....kdkrwrwkk.....','....kbkwwwwkbk....','...kcckkkkkkcck...',
  '...kkkk....kkkk...'
]
// 老卢的防风镜、霜鬓和斜襟反光条。
const keeper=[
  '......kk..kk......','....kkankknnkk....','...kannnnnnnnnk...',
  '..kannnnnnnnnnnk..','..knnnnppnnnnnnk..','..ksnppppppppnsk..',
  '..kspkkkppkkkpsk..','.kppppppppppppppk.','.ktkkkkkkkkkkkktk.',
  '.ktkwckkppkwckktk.','..kpkkkpttpkkkpk..','..kpppaahhaapppk..',
  '...kpaapwwpaapk...','....kksssssskk....','...krrkkkkkkrrk...',
  '..krwwrssssrwwrk..','..ksssrwwrrssssk..','..krrksrrssskrrk..',
  '..kppknnnnnnkppk..','...kkknnkknnkkk...',
  '....knnnkknnnk....','....kkkkkkkkkk....'
]
const portraits={shin:painter,dora:postcat,ultra:keeper}

// 三件纪念品使用同一块 16 像素画布，图鉴和店内共用点阵。
const icons={
  sticker:[
    '......kkkk......','....kkwwwwkk....','..kkwwrrrrwwkk..','.kwwrrryyrrrwwk.',
    '.kwrryywwyyrrwk.','kwrrywwwwwwyrrwk','kwrywwkwwkwwyrwk','kwrywwwwwwwwyrwk',
    'kwryywkkkkwyyrwk','kwrryyyyyyyyrrwk','kwrrrrroorrrrwwk','.kwrwrrrrrwkwsk.',
    '.kwwrrrwrkkssk..','..kkwwrrkwssk...','....kkwwkkk.....','......kk........'
  ],
  doorCharm:[
    '......kkkk......','....kkbyybkk....','..kkbbywwybbkk..','.kbbddddddddbbk.',
    '.kcdkwwwwwokdbk.','.kcdkwrrwookdbk.','.kcdkwwwookkdbk.','.kcdkbbkooykdbk.',
    '.kcdkcckooykdbk.','.kcdkbckoyykdbk.','.kcdkwwkoookdbk.',
    '.kcdkcckoookdbk.','.kcdkbbkookkdbk.','.kcdkkkkkkdddbk.',
    'kwwccccccccccwwk','kkkkkkkkkkkkkkkk'
  ],
  spark:[
    '.......kk.......','......kyyk......','.....kywwyk.....','....kkkkkkkk....',
    '...krooyyoork...','..kkkkkkkkkkkk..','...khcyyyychk...','...khcywwychk...',
    '...khywwwwyhk...','...khowwwyohk...','...khooyyoohk...','...kkkkkkkkkk...',
    '....kryyyyrk....','...khhroorhhk...','..koyyyyyyyyok..','..kkkkkkkkkkkk..'
  ]
}

// 绘制纪念品。id 为摆件编号，x、y 为左上角，s 为像素倍率。
export function trophy(id,x,y,s=1) {
  if (!Object.hasOwn(icons,id)) throw Error('未知奇遇摆件 '+id)
  stamp(x,y,icons[id],colors,s)
}

// 绘制邮袋风扇。x、y 为转轴，f 为动画帧，s 为倍率。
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
    line(x-8*s,y+17*s,x-12*s,y+8*s,wood,s)
    oval(x-12*s,y+8*s,s,2*s,'#39b6aa')
  } else if (id==='dora') {
    rotor(x,y-3*s+bob,f,s)
    stamp(x+8*s,y+13*s,['..kkk','kkwck','kwck.','kck..','kk...'],colors,s)
  } else {
    trophy('spark',x+5*s,y+6*s+bob,s)
  }
  if (served) glint(x-11*s,y+4*s-bob,gold,2*s)
}

// 绘制围裙灯神。x、y 为灯罩中心，f 为动画帧，alert 表示计时器告急，guard 表示架锅格挡。
export function giant(x,y,f,alert,guard) {
  const brass='#b56738',jade='#237273',face='#ffc659'
  for (const d of [-1,1]) {
    const u=x+d*26
    cut(u-13,y+76,27,43,ink)
    cut(u-10,y+78,21,38,jade)
    cut(u-15,y+107,31,12,ink)
    box(u-12,y+109,25,4,brass)
    cut(x+d*47-14,y+24,29,58,ink)
    cut(x+d*47-11,y+27,23,52,jade)
    for (let j=0;j<3;j++) box(x+d*47-11,y+35+j*11,23,4,brass)
    oval(x+d*47,y+78,15,14,ink)
    oval(x+d*47,y+77,12,11,orange)
  }
  cut(x-38,y+21,77,72,ink)
  cut(x-35,y+24,71,66,jade)
  for (const d of [-1,1]) line(x+d*28,y+25,x+d*15,y+52,paper,5)
  cut(x-30,y+49,61,45,paper)
  box(x-30,y+84,61,4,red)
  cut(x-16,y+65,33,15,'#d9bc92')
  glint(x,y+71,paper,5)
  oval(x,y-21,14,17,ink)
  oval(x,y-21,10,13,gold)
  cut(x-34,y-20,69,44,ink)
  cut(x-30,y-18,61,38,brass)
  for (let i=-2;i<=2;i++) cut(x+i*11-5,y-16,10,35,face)
  for (let i=0;i<4;i++) box(x-23-6*i,y-28+3*i,47+12*i,4,i===3?ink:jade)
  box(x-39,y-20,79,2,gold)
  for (const d of [-1,1]) {
    line(x+d*8,y-2,x+d*22,y-7,ink,3)
    box(x+d*14-2,y+2,5,8,ink)
  }
  oval(x,y+41,15,15,ink)
  oval(x,y+41,12,12,gold)
  oval(x,y+41,9,9,alert?(f%2?red:'#9c2437'):'#54dbdb')
  glint(x-2,y+39,paper,4)
  if (guard) {
    line(x+44,y+83,x+94,y+17,ink,9)
    line(x+46,y+85,x+96,y+19,'#96605a',4)
    for (const [u,r,c] of [[94,20,ink],[96,17,'#9daebd'],[100,13,navy],[102,9,'#475069']])
      oval(x+u,y+15,r,42,c)
  }
}

// 绘制焦锅怪的锅盖、炭火和双钳。x、y 为锅心，f 为动画帧，hot 表示蓄火。
export function kaiju(x,y,f,hot) {
  const coal='#2e223b',iron='#544157',fire=hot?'#ff5740':'#aa393b'
  for (let i=-4;i<=4;i++) {
    const v=y-46+Math.abs(i)*2-(i+f+6)%3*4
    oval(x+i*10,v,9,18,fire)
    oval(x+i*10,v+8,5,15,orange)
  }
  for (const d of [-1,1]) {
    const u=x+d*70,v=y-18+(hot?-15:f%3*2)
    line(x+d*32,y+18,u-7,v,coal,16)
    line(x+d*32,y+21,u-4,v+3,iron,8)
    oval(u,v,20,22,coal)
    oval(u,v,17,18,fire)
    for (const j of [-1,1]) {
      line(u+j*10-5,v-7,u+j*20-5,v-27,coal,11)
      line(u+j*20-5,v-27,u+j*10-5,v-39,coal,11)
      line(u+j*10-3,v-7,u+j*20-3,v-27,red,7)
      line(u+j*20-3,v-27,u+j*10-3,v-39,orange,7)
    }
    cut(x+d*25-16,y+31,32,24,coal)
    box(x+d*25-12,y+46,24,4,iron)
  }
  oval(x,y,55,45,coal)
  oval(x,y-4,49,40,iron)
  oval(x,y-40,60,12,coal)
  oval(x,y-43,55,7,fire)
  oval(x,y-44,45,4,gold)
  for (const d of [-1,1]) {
    line(x+d*12-5,y-7,x+d*34-5,y-18,coal,12)
    line(x+d*12-3,y-6,x+d*34-3,y-17,gold,7)
    box(x+d*21,y-12,4,6,paper)
  }
  oval(x,y+17,29,12,coal)
  oval(x,y+20,22,6,fire)
  for (let i=-2;i<=2;i++) box(x+i*9-3,y+7,6,6,paper)
}
