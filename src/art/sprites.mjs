import {box,cut,line,oval,stamp,grain} from './pixels.mjs'
import {ink,paper,wood,navy,red} from './palette.mjs'

const foods={
 J:[{k:'#603324',b:'#B56528',g:'#4D8C4A',s:'#2B2523',p:'#FFF3D8',l:'#FFFEF1',h:'#E8CAA0',y:'#F4A839'},[
 '................','......kkkk......','....kkpggpkk....','...kllgphslpk...',
 '..kplsplhplgpk..','.kplllggpllsphk.','.kllgllpslpgphk.','kpllplllplllpphk',
 'kplllllpppppphhk','khpppppppppphhhk','kyhhhhppphhhhyyk','kbyyyyhhhyyyybbk',
 '.kbbbyyyybybbbk.','..kkbbbbbbbbkk..','....kkkkkkkk....','................']],
 Y:[{k:'#9F5922',y:'#E5A43B',l:'#FFE082',b:'#C57729',p:'#E1AC70',s:'#B2794A'},[
 '.....kk.........','....kllyk..kk...','....klybk.klyk..','...klyybkklyyk..',
 '...klybk.klybk..','...klybkklyybk..','..klyybkklybk...','..klybkklyybk...',
 '..klybkklybk....','.klyybkklybk....','.klybkklyybkppps','.kbybkklybkppps.',
 '..kkpklyybkpps..','...spkbybkpps...','.....skkkpps....','........sss.....']],
 B:[{k:'#633c31',g:'#5E9B56',p:'#F7F1E1',s:'#CBBFA8',l:'#fffff4',h:'#e6dbc4'},[
 '................','......kkk.......','....kkgpgkk.....','...kplsgslpk....',
 '..kplsplpslpk...','.kplspllppslpk..','.klshplllppshpk.','kplhplplllphhpk.',
 'klppllpplllpphsk','kpllpplpppppphsk','khpppppppppphhsk','kshhpppppphhssk.',
 '.ksshhhhhhsssk..','..kkssssssskk...','....kkkkkkk.....','................']],
 M:[{k:'#623d34',p:'#F4EFE6',l:'#FFF6DC',s:'#d4bba0',r:'#C85A3F',o:'#9c3e30'},[
 '................','...kkkkkkkkkk...','..kppppppppppk..','.kpsllllllllspk.',
 '.kpllllllllllpk.','..kppppppppppk..','..kssppppppssk..','..korrrrrrrrok..',
 '...krrrpprrok...','...krrpppprok...','...krrrpprrok...','...krrrrrrrok...',
 '...ksppppppsk...','....ksppppsk....','.....kkkkkk.....','................']],
 E:[{k:'#683321',y:'#F2BC45',o:'#B96B2B',g:'#4D8C4A',r:'#8F3424',l:'#ffe791',s:'#fff3cb'},[
 '................','.........kkk....','.......kklgykk..','.....kklyyyyook.',
 '...kklyyyoyyyok.','..klyyglyyggoyk.','.kllyyyoyyyyook.','kllkkgyyyyyoook.',
 'klosskkoyoyyokk.','kyogrsokyyokk...','klyylrgkokk.....','.koyylskk.......',
 '..koyyok........','...kkkk.........','................','................']],
 C:[{k:'#744126',y:'#E4AA4F',o:'#A6682A',g:'#4B8F45',p:'#F5EAD4',l:'#ffda73'},[
 '................','.....kkkkkk.....','...kklllgllkk...','..klllooooyylk..',
 '.klyogllllyoyyk.','.kloylyoogyloyk.','kgyolloylyyloylk','klyolyogloylgyyk',
 'kyyolyylllyloyok','koyyogyyylloyyok','pkoyyloooogyookp','ppkoyygyyyyoookp',
 'pppkkoooooookppp','pppppkkkkkkppppp','..........pppppp','..............pp']]
}
// 绘制早点。id 为菜号，x、y 为左上角，s 是整数倍数。
export function food(id,x,y,s=1) {
  if (!Object.hasOwn(foods,id)) throw Error('未知早点点阵 '+id)
  const [colors,rows]=foods[id]
  stamp(x,y,rows,colors,s)
}
// 绘制方形铁锅、油花、沥油篦与提篮。x、y 为油面中心，s 为工序，f 为动画帧，part 为已装改件。
export function fryer(x,y,s,f,part) {
  const steel='#9eafb2', shine='#e6eadb', hot=s.phase!=='idle'
  for (const d of [-1,1]) {
    cut(x+d*39-7,y-6,15,13,ink)
    box(x+d*39-5,y-4,11,3,steel)
  }
  cut(x-43,y-14,87,44,ink,4)
  cut(x-41,y+7,83,20,navy)
  box(x-38,y+14,77,3,'#56626d')
  for (const d of [-35,35]) box(x+d,y+19,3,3,steel)
  cut(x-43,y-15,87,29,ink,4)
  cut(x-41,y-13,83,25,steel,3)
  cut(x-38,y-11,77,21,navy)
  cut(x-36,y-8,73,17,hot?'#dc6325':'#aa4c24')
  box(x-33,y-6,67,12,hot?'#f3962f':'#d57229')
  for (let i=0;i<13;i++) box(x+grain(i,59)-31,y+grain(i+21,13)-6,5,1,'#ffc04d')
  if (hot) {
    for (const offset of (part==='wideRack'?[-5,0,5]:[-4,3])) {
      const top=y+offset+(f%2)
      cut(x-27,top-2,46,5,'#9F5922')
      box(x-25,top-1,42,3,s.side?'#E5A43B':'#ffda87')
      for (let i=0;i<6;i++) box(x-24+i*7,top-1,4,1,'#fff3af')
    }
    for (let i=0;i<22;i++) {
      const u=x+grain(i+81,68)-34, t=(i+f)%6
      const v=y+grain(i,15)-6-(i%3?0:t*2)
      oval(u,v,t<3?1:2,1,'#ffe082')
      box(u,v-1,1,1,'#fff9d3')
    }
  }
  if (part==='wideRack') {
    cut(x+16,y-16,24,30,navy)
    for (let i=0;i<6;i++) box(x+17+4*i,y-15,2,28,steel)
    for (let i=0;i<7;i++) box(x+17,y-14+4*i,22,1,shine)
    box(x+14,y-17,28,2,shine)
  } else if (part==='autoLift') {
    cut(x+25,y-25,9,40,ink)
    box(x+27,y-23,4,36,steel)
    box(x+27,y-23,1,34,shine)
    cut(x+20,y-27,19,8,ink)
    box(x+22,y-25,15,4,'#dc5031')
    for (const d of [-30,21]) line(x+d,y+7,x+d,y-11,shine,2)
    box(x-30,y+7,54,2,shine)
    box(x+21,y-11,9,3,steel)
  }
  if (s.phase==='flip') {
    const top=y-29-[0,2,4,2][f%4]
    for (const d of [0,1]) {
      const u=x-35+d*12,v=x-11+d*5
      line(u,top,v,y,ink,4)
      line(u+1,top+1,v+1,y,'#ffcf71',2)
      box(u,top,4,4,'#ab3827')
    }
  }
}

// 绘制搪瓷水壶与落水。x、y 是壶身中心，fine 为细嘴改件，pour 表示正向锅中淋水。
function kettle(x,y,fine,pour) {
  const reach=fine?23:17
  cut(x-13,y-7,12,13,ink)
  cut(x-11,y-5,8,8,'#e7a05a')
  line(x+4,y+2,x+reach-5,y-7,ink,fine?4:6)
  box(x+reach-5,y-7,7,4,ink)
  line(x+5,y+2,x+reach-4,y-6,'#8fcaca',fine?2:3)
  box(x+reach-4,y-6,5,2,paper)
  cut(x-8,y-6,18,14,ink,3)
  cut(x-6,y-5,14,11,'#408694')
  box(x-5,y-4,10,7,'#9ddcda')
  box(x-4,y-3,3,5,paper)
  cut(x-6,y-9,14,4,ink,1)
  box(x-1,y-11,4,3,wood)
  box(x-4,y-8,10,2,'#ffcc69')
  if (pour) for (let i=0;i<4;i++) box(x+reach+i,y-2+i*4,2,3,'#dcfcff')
}

// 画生煎平底锅、弧盖和水雾。x、y 为锅心，s 为工序，f 为动画帧，part 为改件，mist 为淋水动画进度，负值表示无雾。
export function skillet(x,y,s,f,part,mist) {
  const sealed=part==='sealLid', fine=part==='spout'
  cut(x-37,y+8,75,22,ink,4)
  cut(x-34,y+10,69,17,navy)
  for (let i=-3;i<=3;i++) {
    const flame=s.phase==='heat'
    oval(x+i*8,y+22,3,flame?3+grain(f+i,3):2,flame?'#eb5936':ink)
    if (flame) oval(x+i*8,y+23,2,2,'#ffc654')
  }
  for (const d of [-1,1]) {
    cut(x+40*d-6,y-6,13,11,ink)
    box(x+40*d-5,y-4,11,4,'#cb713d')
  }
  oval(x,y+6,40,13,ink)
  oval(x,y+5,39,12,'#454754')
  oval(x,y,41,14,navy)
  oval(x,y,40,13,'#b8b9ac')
  oval(x,y,38,11,'#22232d')
  oval(x,y+1,34,9,'#534540')
  for (let i=0;i<11;i++) box(x+grain(i,54)-28,y+grain(i+9,12)-5,3,1,'#ffc566')
  if (s.phase!=='idle') {
    for (const dx of [-29,0]) food('J',x+dx,y-21,2)
    if (s.side===1) steam(x+20,y-7,f,true,1)
  }
  if (sealed || s.side===1) {
    const top=y-(s.phase==='ready'?15+f%2*2:s.side===1?0:18)
    oval(x,top,39,10,ink)
    oval(x,top-2,37,10,'#6f8290')
    oval(x,top-5,31,10,'#b2c1bd')
    oval(x-9,top-8,15,4,'#edf0da')
    cut(x-8,top-19,17,7,ink)
    box(x-6,top-18,13,3,'#ce6938')
    if (sealed) {
      for (let i=-34;i<=34;i++) box(x+i,top+6-Math.round(i*i/170),1,2,'#7ee7e5')
      cut(x+17,top-16,7,7,navy)
      box(x+18,top-16,5,3,'#ffd166')
    }
  }
  if (s.phase==='flip' || fine) kettle(x-23,y-19-(s.phase==='flip'?[0,2,4,2][f%4]:0),fine,s.phase==='flip')
  if (mist>=0) for (let i=-3;i<=3;i++) {
    const u=x+i*(8+mist*4), v=y-5-mist*21+grain(i,6)
    oval(u,v,8,6,mist<0.6?'#ffffffee':'#ffffff88')
    box(u-3,v-8,5,3,'#ffffffcc')
  }
}

// 绘制阿岚留在窗沿的小花。x 为花瓶中轴，y 为窗沿高度，f 为动画帧。
export function flower(x,y,f) {
  const tip=x+Math.floor(f/3)%2
  line(x,y-6,tip,y-19,'#386443',2)
  line(x,y-10,x-5,y-14,'#91b754',2)
  line(x,y-13,x+5,y-15,'#67924d',2)
  for (const [u,v] of [[0,-4],[-4,-1],[4,-1],[-2,3],[2,3]]) {
    oval(tip+u,y-21+v,3,3,'#a74a51')
    oval(tip+u,y-22+v,2,2,'#ffcfda')
  }
  oval(tip,y-22,2,2,'#ffce59')
  cut(x-5,y-9,11,9,ink)
  cut(x-4,y-8,9,7,'#85c8c1')
  box(x-3,y-8,2,5,paper)
}
// 绘制四帧热气。x、y 为根部，frame 为六帧时钟，bright 为日照标记，size 为宽度。
export function steam(x,y,frame,bright,size=2) {
  const c=bright?'#fff7e0db':'#fff4dfae'
  for (let j=0;j<3;j++) {
    const f=(frame+j)%4
    for (let i=0;i<6;i++) {
      const dx=[0,1,2,1,0,-1,-2,-1][(i+f)%8]
      box(x+(j-1)*size*5+dx,y-i*3-f,size,i===5?1:3,i===5?'#fff7e077':c)
    }
  }
}
// 画铁铲或木盘。flip 表示翻面，x、y 为图标中轴与底边。
export function tool(flip,x,y) {
  if (flip) {
    line(x-2,y-6,x+7,y-15,ink,4)
    line(x-2,y-6,x+7,y-15,'#eb9b48',2)
    stamp(x-8,y-10,['...kkkkk..','..kwwwwwk.','.kwswssswk','kwsswssswk','kwssswssk.','.kwsswsk..','..kwwsk...','...kkk....'],{k:ink,w:'#fff6dc',s:'#a3bdc3'})
  } else {
    cut(x-11,y-6,22,7,ink)
    box(x-9,y-4,18,3,'#c78242')
    box(x-10,y-5,20,1,'#ffe5a0')
    oval(x,y-8,6,3,ink)
    oval(x,y-8,5,2,paper)
    box(x-1,y-12,3,2,wood)
  }
}
// 绘制七像素见方的赠品红心。x、y 是图案左上角。
export function giftHeart(x,y) {
  stamp(x,y,['.rr.rr.','rrrrrrr','rrrrrrr','rrrrrrr','.rrrrr.','..rrr..','...r...'],{r:red})
}

// 绘制合照中翘尾的三花猫。x、y 为左耳上方的起点。
export function calico(x,y) {
  const c={k:ink,b:'#594550',w:'#fff7de',o:'#ec8d39',s:'#dab18a',p:'#ee9287',r:red,g:'#ffd166'}
  stamp(x,y,[
    '..kk...........kk.......','..kokk.......kkbk.......','..koookkkkkkkbbbk.......',
    '..kopoowwwwwbbpbk.......','.kooooowwwwwbbbbbk......','.kooowwwwwwwwwbbbk......',
    'kwwwwwwwwwwwwwwwwwk.....','kwwwkkwwwwwwwkkwwwk.....','kwwkwwkwwwwwkwwkwwk..kk.',
    'kwppwwwwwpwwwwwppwk.kbbk','kwwwwwwkwkwkwwwwwwk.kobk','.kwwwwwwkwkwwwwwwk..kook',
    '..kkwwwwwwwwwwwkk...kwwk','...krrrrrgrrrrrk....kwwk','..koowwwkgkwwwbbk..kbbk.',
    '..koowwwwgwwwwbbkkkbbbk.','..kswwwwwwwwwwwskookkk..','.kwwwkssssssskwwwkkk....',
    '.kwswkwwwwwwwkwswk......','..kkkkkkkkkkkkkkk.......'
  ],c)
}

// 画旧报纸船。x、y 为左上角，s 为倍数。
export function boat(x,y,s=1) {
  stamp(x,y,['.......k........','......kwk.......','.....kwwsk......','....kwswssk.....','k..kwwwsssik..kk','kwkksswwiiskkkwk','kwwkkwsskkkwwwsk','.kwwwkkkwiwwssk.','..kwiwwwwwsssk..','...kkkkkkkkkk...'],{k:'#4d4343',w:'#fff6d7',s:'#d2baa0',i:'#89867b'},s)
}
// 绘制街坊。who 为画像号，x、y 为左上角，frame 为动画帧，pose 为待机、交付或离开。
export function guest(who,x,y,frame,pose='idle') {
  const z=who==='周', t=who==='唐', a=who==='岚', xu=who==='许'
  const hair=z?'#d2c7ad':t?'#364052':'#503136'
  const top={周:'#305275',唐:'#cccaca',岚:'#609487',许:'#9b4241'}[who]
  const shade={周:'#203752',唐:'#82899a',岚:'#35595b',许:'#682e37'}[who]
  const skin='#f7b27e',light='#ffcf98', bob=Math.floor(frame/3)%2
  const wave=pose!=='idle', smile=pose==='serve'
  // 在人物局部坐标绘制色块。u、v 为偏移，w、h 为尺寸，c 为颜色。
  function part(u,v,w,h,c) { box(x+u,y+v,w,h,c) }
  part(7,36,17,10,navy)
  part(6,45,9,3,ink); part(18,45,8,3,ink)
  part(7,37,4,8,'#48516a'); part(17,39,2,8,'#667387')
  y+=bob
  if (a) {
    cut(x+19,y,10,13,ink); cut(x+20,y+1,8,10,hair)
    part(22,4,6,2,'#e25b4d'); part(27,7,3,8,ink)
  }
  if (xu) cut(x+2,y+5,26,21,ink,4)
  cut(x+4,y+21,23,19-bob,ink,3)
  cut(x+5,y+22,21,16,shade)
  part(9,22,13,16,top); part(11,24,3,12,'#ffffff30')
  part(14,22,4,4,skin); part(15,26,1,10,shade)
  for (let j=0;j<3;j++) part(16,27+j*4,1,1,paper)
  part(5,25,3,10,top); part(23,24,3,10,top)
  if (z) {
    part(4,29,5,6,'#E87A30'); part(22,29,5,6,'#E87A30')
    part(4,30,5,1,paper); part(22,30,5,1,paper)
    part(18,27,4,2,'#fdc667')
    line(x+2,y+17,x+5,y+43,wood,2)
    line(x+2,y+17,x+5,y+43,'#d8a053')
    for (let i=0;i<9;i++) line(x+4,y+38,x+i,y+46,i%2?wood:'#ddaa54')
    part(2,39,6,2,'#bd5331')
  }
  if (t) {
    line(x+9,y+22,x+22,y+35,'#223654',3)
    cut(x+17,y+32,12,10,ink); cut(x+18,y+33,10,8,'#334d75')
    part(19,35,8,1,'#7187a1'); part(22,36,2,2,'#e5a352')
  }
  if (a) {
    part(10,23,2,7,paper); part(19,23,2,7,paper)
    part(9,28,13,11,paper); part(8,35,15,5,paper)
    for (const [u,v] of [[11,30],[17,34],[13,37]]) { part(u,v,2,2,'#719554'); part(u+2,v-1,1,2,'#98b768') }
  }
  part(5,35,3,3,skin); part(23,35,3,3,skin)
  if (a || xu) {
    part(21,37,11,9,wood); part(22,38,9,7,xu?'#b55949':'#dd9954')
    for (let i=0;i<3;i++) {
      part(22+i*3,38,1,7,'#ffc880'); part(22,38+i*3,9,1,'#edc893')
      line(x+25,y+37,x+22+4*i,y+31+i,'#6b953c',2)
      part(21+i*4,30+i,3,3,a?['#ff8685',paper,'#f7c43c'][i]:'#9ebf4a')
    }
    part(22,46,3,1,ink); part(29,46,3,1,ink)
  }
  if (t && frame%12<4) x-=2
  cut(x+4,y+2,23,21,ink,4)
  cut(x+5,y+3,21,16,hair,3)
  cut(x+6,y+9,19,14,ink,3); cut(x+7,y+10,17,12,skin,3)
  cut(x+8,y+10,15,10,light)
  part(5,14,3,4,skin); part(23,14,3,4,skin)
  for (let i=0;i<5;i++) {
    part(6+i*4,8,4,2+grain(i+who.charCodeAt(0),4),hair)
    if (xu || z) cut(x+5+i*4,y+2+i%2*2,6,6,hair)
  }
  part(9,5,6,2,z?'#fff1d3':'#ffffff35'); part(16,5,3,1,'#ffffff55')
  for (const u of [10,19]) {
    part(u,12,3,1,z?'#90766a':ink)
    part(u,14,2,smile?1:3,ink)
    if (smile) { part(u-1,15,1,1,ink); part(u+2,15,1,1,ink) }
    part(u-1,17,4,1,'#ee8e69')
  }
  if (z) part(13,18,6,2,'#fff0cf')
  part(14,19,4,1,ink)
  if (smile) part(15,20,2,1,'#bb533b')
  if (wave && z && smile) {
    part(12,28-bob,8,7,paper); part(12,31-bob,8,2,'#c85a3f')
    part(9,30-bob,5,4,skin); part(18,30-bob,5,4,skin)
  } else if (wave) {
    part(25,22,5,9,top); part(26,17+bob,5,6,skin); part(25,19+bob,2,3,skin)
  }
}
