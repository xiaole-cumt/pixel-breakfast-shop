import {box,cut,oval,line,grain,glint,stamp} from '../art/pixels.mjs'
import {ink,wood,navy,red,orange,gold,paper,green} from '../art/palette.mjs'
import {calico,food,steam,guest} from '../art/sprites.mjs'
import {cameo,trophy,rotor,giant,kaiju} from '../art/cameoSprites.mjs'
import {recipes} from '../core/config.mjs'
import {hz} from '../core/orders.mjs'

const night='#24233e',ice='#b1ebee',jade='#236561',white='#fff9e3'
export const sleepDuration=3200
export const introActs=[
  {title:'深夜格子间',lines:[
    '在大城市打拼了整整两年。凌晨一点的写字楼，只有键盘声和早凉透的咖啡。',
    '那天关掉电脑，我忽然想起老家巷口六点钟蒸笼掀开时的白气。']},
  {title:'凌晨返乡列车',lines:['辞了职，买了一张清晨的返乡车票。','车窗外天一点点亮起来，心也跟着松了。']},
  {title:'青砖巷口老铺',lines:['回到熟悉的小县城，盘下这间街角老早点铺。','不卷 KPI 了，把早饭做得热乎就行。']},
  {title:'拉开新生活',lines:['天快亮了。先备好第一笼料，拉起卷帘门，','招待老街的街坊们吧。']}
]

// 绘制固定星位和闪烁的亮星。f 为动画帧，h 为星空高度。
function stars(f,h) {
  for (let i=0;i<75;i++) {
    const x=grain(i+7,480),y=grain(2*i+17,h)
    if ((i+f)%17===0) glint(x,y,white,2)
    else box(x,y,1,1,i%2?ice:gold)
  }
}

// 绘制主角侧脸和衬衫。x、y 为发顶中心，s 为倍率，rest 表示闭眼。
function owner(x,y,s,rest) {
  stamp(x-8*s,y,[
    '......kk..kk....','....kkhhkkhhk...','...khhaahhhhhk..','..khhahhhhhhhhk.',
    '..khhhhhhhhphhk.','.khhhhhhppppppk.','.khhhkhpppkkkpk.','.khhppppppppppk.',
    rest?'.khptpppppkkkpkk':'.khptppppppkkpkk','..khptpppppkkppk','..khhppppttpppk.',
    '...kkhppppppkk..','....kwttppkk....','...kbwwkkwwk....','..kdbbwwrwbbk...',
    '..kdbbbwrwbbk...','.kdddbbbrbbbbk..','.kddbbbbbbbbbk..','kkkkkkkkkkkkkkk.'
  ],{k:night,h:'#453343',a:'#805056',p:'#ffcc92',t:'#ea8a65',w:white,r:red,b:'#6193ad',d:'#42607f'},s)
}

// 画城市窗景、车灯、键盘和冷咖啡。ms 为本幕毫秒数，art 为共用街景与排字画笔。
function office(ms,art) {
  art.sky(135,'#151831','#43618d')
  stars(Math.floor(ms/180),82)
  for (let i=0;i<24;i++) {
    const x=21*i,y=12+grain(i+3,72)
    box(x,y,20,125-y,night)
    box(x+4,y-4,10,4,night)
    for (let j=y+5;j<108;j+=7) for (let k=0;k<3;k++)
      box(x+3+5*k,j,3,3,['#394464','#6386a2','#394464','#ffcd83'][grain(i*37+j+k,4)])
  }
  box(0,110,480,20,'#394262')
  for (let i=0;i<16;i++) {
    const x=(grain(i,480)+ms/11)%500-10
    box(i%2?x:480-x,i%2?113:119,10,2,i%2?gold:red)
  }
  for (const x of [0,100,218,336,465]) box(x,0,9,126,'#131b31')
  box(0,124,480,146,night)
  box(0,129,480,8,'#425475')
  box(0,155,480,38,'#505f7e')
  for (const x of [0,435]) cut(x,83,48,115,'#24304a')
  const on=ms<4300
  owner(146,56,6,!on)
  cut(67,111,86,92,'#17182e')
  cut(70,114,79,86,'#333756')
  box(83,122,3,65,'#525878')
  cut(250,50,135,100,'#16192c')
  cut(254,54,127,91,'#3f526c')
  box(259,59,117,80,on?'#71c9e2':'#22283d')
  if (on) {
    for (let i=0;i<8;i++) box(267,69+i*8,22+grain(i,70),3,i%3?ice:'#4782ab')
    for (let i=0;i<85;i++) box(171+i,59+Math.floor(i/5),1,107-Math.floor(i/3),'#73dbff39')
    art.label('01:00',344,124,15,night,'num')
  }
  box(308,149,15,10,night)
  cut(284,157,64,5,night)
  cut(209,163,106,16,night)
  for (let i=0;i<12;i++) for (let j=0;j<3;j++) box(213+8*i,165+j*4,6,3,'#7088ac')
  line(164,149,217,167,'#39516f',12)
  oval(229,170+(on?Math.floor(ms/140)%2:0),13,6,'#e89c79')
  cut(376,131,30,43,'#98c7df')
  box(379,146,24,24,'#543442')
  box(380,147,4,21,'#bc7f61')
  box(374,130,34,4,ice)
  line(390,131,399,111,'#cee1eb',3)
  if (!on) box(0,0,480,190,'#12173566')
}

// 绘制随铁轨摇晃的车厢、晨曦和旧皮箱。ms 为本幕毫秒数，art 为共用画笔。
function train(ms,art) {
  const dawn=Math.min(1,ms/4600),f=Math.floor(ms/170)
  art.sky(170,'#698aba','#ffcb82')
  oval(334,134-dawn*58,24,24,'#ffefaa')
  for (let i=0;i<6;i++) art.cloud((i*119+700-ms/95%700)%700-120,44+grain(i,54),2,'#ffd5ac')
  for (let j=0;j<2;j++) for (let i=0;i<14;i++) {
    const x=(i*46+644-ms/(j?13:34)%644)%644-62
    oval(x,151,64,15+grain(i+17*j,38),j?'#47727b':'#877b8e')
  }
  for (let i=0;i<2;i++) {
    const x=260*i+240-ms/3%260
    box(x,35,6,134,navy)
    box(x-15,49,36,4,navy)
    line(x,51,x+260,51,navy)
  }
  box(0,0,480,180,'rgba(27,33,79,'+(.68*(1-dawn))+')')
  box(0,0,480,18,night)
  box(0,18,480,8,'#937368')
  for (const x of [0,216,456]) {
    box(x,15,25,150,navy)
    box(x+4,20,16,142,'#ba9274')
    line(x+49,28,x+10,132,'#ffffff29',7)
  }
  box(0,152,480,118,night)
  box(0,153,480,8,'#c98a65')
  cut(4,62,89,138,'#244957')
  cut(8,68,82,38,'#bdbdad')
  owner(122,61+f%2,6,false)
  const y=136+f%2
  cut(285,y-10,39,18,ink)
  box(291,y-6,27,8,gold)
  cut(243,y,122,61,ink)
  cut(247,y+3,114,58,'#a35337')
  box(248,y+6,112,3,'#da945a')
  for (const x of [262,338]) {
    box(x,y+3,8,58,wood)
    box(x-1,y+16,10,8,gold)
    box(x+1,y+18,6,4,wood)
  }
  trophy('sticker',285,y+13,2)
}

// 画带筋条、锈斑和拉手的卷帘。x、top 为门洞左上角，w 为门宽，edge 为下沿，warm 为朝阳标记。
function slats(x,top,w,edge,warm) {
  const h=edge-top
  if (h<=0) return
  box(x,top,w,h,navy)
  for (let y=edge-11;y>=top;y-=11) {
    box(x+2,y,w-4,10,warm?'#ab9180':'#67748a')
    box(x+2,y,w-4,2,warm?'#ebc48c':'#a8b4be')
    box(x+3,y+8,w-6,2,'#30294155')
    for (let i=0;i<6;i++) box(x+grain(i+edge-y,w-26)+7,y+4,3+grain(i,12),2,'#56343144')
  }
  for (const u of [x,x+w-7]) box(u,top,7,h,'#1a1c325c')
  if (h<11) return
  box(x,edge-10,w,10,ink)
  box(x,edge-9,w,5,'#bdb7a6')
  if (h<23) return
  const cx=x+w/2
  cut(cx-26,edge-22,52,17,ink)
  cut(cx-23,edge-19,46,10,navy)
  box(cx-21,edge-18,42,3,gold)
  box(cx-23,edge-10,46,4,'#ebddbe')
}

// 画巷口店面和三花猫。f 为动画帧，art 为共用画笔，sun 为朝阳强度，closing 为落闸比例。
function shop(f,art,sun,closing) {
  const dusk=closing!==null
  art.street(1,f,true)
  box(0,218,480,52,'#b07b59')
  if (dusk) box(0,0,480,270,'#9a354c77')
  for (const x of [61,366]) {
    box(x,0,54,190,'#75838a')
    for (let i=0;i<19;i++) {
      box(x,10*i,54,1,navy)
      box(x+13+26*(i%2),10*i,1,10,navy)
      box(x+3,10*i+1,48,1,'#a6aaa0')
    }
  }
  box(112,0,257,189,wood)
  box(120,53,240,132,'#512e36')
  if (dusk) {
    box(125,56,230,123,'#c97e4e')
    for (const x of [165,240,315]) art.lamp(x,92,true)
    box(125,147,230,36,wood)
    for (let i=0;i<3;i++) art.bamboo(178,119+8*i,32,9)
    for (const x of [36,444]) {
      box(x-2,90,5,123,navy)
      if (closing>.18) for (const r of [36,26,17]) oval(x,86,r,r,'#ffba5544')
      cut(x-9,75,19,24,navy)
      box(x-6,79,13,15,closing>.18?white:'#7e6571')
    }
  }
  slats(120,56,240,56+Math.round(127*(dusk?closing:1)),sun>0)
  for (let i=0;i<34;i++) {
    box(48+i*12,0,11,19,navy)
    box(49+i*12,1,5,17,'#566473')
    oval(53+i*12,16,5,3,ink)
  }
  art.tile(141,12,198,46,'#862e29','#ba763c')
  for (const x of [152,328]) glint(x,33,gold,3)
  art.label('晨 光 早 点 铺',240,33,23,paper,'sign')
  for (const x of [92,388]) art.lamp(x,61,true)
  box(110,184,261,6,'#59424a')
  oval(321,189,20,3,'#492e3866')
  calico(309,168)
  if (sun>0) {
    for (let i=0;i<191;i++) box(328-i,i,114,1,'rgba(255,224,124,'+sun*.32+')')
    for (let i=0;i<18;i++) glint(337-grain(i,145),(grain(i+12,151)+f)%154+30,white,1)
    box(121,181,238,2,'#fff3a5')
  }
}

// 渲染序章。act 为从零开始的幕号，ms 为本幕已过毫秒数，art 为共用画笔。
export function drawIntro(act,ms,art) {
  if (!Number.isInteger(act) || !introActs[act]) throw Error('序章幕号错误 '+act)
  const f=Math.floor(ms*6/1000),{title,lines}=introActs[act]
  if (act===0) office(ms,art)
  if (act===1) train(ms,art)
  if (act>=2) shop(f,art,act===3?Math.min(1,.3+ms/2500):0,null)
  box(0,193,480,77,night)
  box(0,194,480,2,'#9c644c')
  cut(18,184,112,21,'#872f30')
  art.label('0'+(act+1)+'   '+title,74,195,11,gold)
  for (const [i,str] of lines.entries()) art.label(str,240,218+23*i,12,white)
  for (let i=0;i<4;i++) box(209+i*16,260,12,2,i===act?gold:'#71606a')
}

// 在已画好的营业场景前提升门帘。progress 为开启比例，f 为动画帧，labels 为尚未排版的文字队列。
export function drawShutter(progress,f,labels) {
  if (!Number.isFinite(progress) || progress<0 || progress>1) throw Error('卷帘门进度错误 '+progress)
  const edge=Math.round(230*(1-progress))
  if (!edge) return
  for (let i=labels.length-1;i>=0;i--)
    if (labels[i].y-labels[i].size/2<edge) labels.splice(i,1)
  box(0,edge,480,270-edge,'rgba(47,34,55,'+(.6*(1-progress))+')')
  for (let i=0;i<12;i++) box(0,edge+i*2,480,2,'rgba(255,215,128,'+((12-i)/19*(1-progress))+')')
  if (edge<143) for (const x of [65,94,392]) steam(x,136,f,true,2)
  slats(0,0,480,edge,false)
  if (edge>64) for (let i=0;i<2;i++) {
    const y=edge-39+i*7-f%3
    line(231,y,240,y-6,gold,2)
    line(240,y-6,249,y,gold,2)
  }
}

// 渲染窗外星月、台灯熄灭、钻被与呼吸。ms 为进入阁楼后的毫秒数，art 为共用画笔。
function attic(ms,art) {
  const f=Math.floor(ms/155),lit=ms<680,sink=Math.min(1,ms/840),breath=Math.round(2*Math.sin(ms/180))
  box(0,0,480,270,'#744758')
  for (let x=0;x<480;x+=24) {
    box(x,0,2,224,'#51364c')
    box(x+3,0,1,224,'#986052')
  }
  cut(263,17,168,119,ink)
  box(268,21,158,110,'#263865')
  for (let i=0;i<42;i++) {
    const x=271+grain(i,147),y=26+grain(i+101,89)
    if ((i+f)%9===0) glint(x,y,white,2)
    else box(x,y,2,1,ice)
  }
  oval(378,62,22,22,paper)
  oval(386,55,21,21,'#263865')
  box(343,19,6,114,wood)
  box(267,91,160,5,wood)
  box(255,131,184,6,'#bf7955')
  box(0,225,480,45,'#3e2941')
  for (const x of [105,411]) cut(x,136,18,112,ink)
  cut(111,178,311,51,wood)
  cut(114,179,309,30,'#dda781')
  oval(182,178,60,16,white)
  owner(176,102+29*sink+breath,4,ms>450)
  const y=169-14*sink+breath
  cut(195-10*sink,y,217,59,'#305573')
  cut(199-10*sink,y,213,48,'#418590')
  for (let i=0;i<7;i++) {
    box(207+i*31,y+1,7,46,'#63a0a0')
    glint(225+i*30,y+23,paper,3)
  }
  box(196-10*sink,y+1,16,49,ice)
  box(122,207,290,15,'#8f5044')
  cut(19,172,82,63,wood)
  cut(23,177,74,32,'#b96b4c')
  box(55,190,8,5,gold)
  box(56,119,6,53,ink)
  cut(42,166,34,6,ink)
  if (lit) for (const r of [91,68,48]) oval(59,119,r,r,'#ffbd5830')
  for (let i=0;i<34;i++) box(43-i/3,92+i,32+i*2/3,1,lit?'#ffe899':'#947079')
  if (!lit) {
    box(0,0,480,270,'#14193d9c')
    box(268,21,158,110,'#79b6ff24')
    for (let i=0;i<3;i++) {
      const rise=((ms-680)/18+63-i*17)%63
      if (ms>=680+i*215 && ms<1750) art.label(i?'z':'Z',192+rise*.67,132-rise,16-i*3,ice,'num')
    }
  }
  if (ms>1700) box(0,0,480,270,'rgba(255,237,187,'+Math.min(1,(ms-1700)/300)+')')
}

// 播放黄昏落闸和阁楼晚安。ms 为收摊起算的毫秒数，art 为共用画笔。
export function drawSleep(ms,art) {
  if (ms<1200) shop(Math.floor(ms*6/1000),art,0,Math.min(1,ms/1070))
  else attic(ms-1200,art)
}

// 把三等分的接物道映射到画布中心。lane 为从左算起的道号。
export function laneCenter(lane) {
  if (![0,1,2].includes(lane)) throw Error('接物道号错误 '+lane)
  return 80+lane*160
}

// 绘制有刻度的能量或航程条。x、y 为左端，w 为宽度，ratio 为进度，c 为颜色，n 为分段数。
function meter(x,y,w,ratio,c,n) {
  cut(x,y,w,10,night)
  box(x+2,y+2,w-4,6,'#54475e')
  box(x+2,y+2,(w-4)*ratio,6,c)
  for (let i=1;i<n;i++) box(x+2+(w-4)*i/n,y+2,2,6,night)
}

// 画落物、风筝和举盘的店主。m 为接物状态，f 为动画帧，art 为共用画笔，wave 为放波后的帧数。
function action(m,f,art,wave) {
  art.street(1,f,true)
  box(0,182,480,88,'#d69b64')
  for (let y=185;y<270;y+=9) box(0,y,480,2,'#b88156')
  for (const x of [160,320]) for (let y=0;y<270;y+=10) box(x-1,y,2,6,'#fff4c18c')
  const kite=137+Math.round(Math.sin(f/4)*9)
  line(27,221,kite,56,wood)
  for (let i=-16;i<=16;i++) {
    const w=16-Math.abs(i)
    box(kite-w,53+i,w,1,red)
    box(kite,53+i,w,1,gold)
  }
  for (const d of [-1,1]) box(kite+d*5,51,2,3,ink)
  box(kite-4,57,9,2,ink)
  cameo('shin',20,213,f,2,m.status==='won')
  const x=laneCenter(m.lane)
  box(x-79,188,158,82,'#ffed9855')
  owner(x,230,2,false)
  for (const d of [-1,1]) {
    line(x+d*12,260,x+d*22,230,navy,5)
    oval(x+d*22,231,4,4,'#ffc795')
  }
  cut(x-39,225,78,9,ink)
  box(x-37,226,74,5,'#bb673b')
  box(x-36,226,72,2,gold)
  for (const item of m.drops) {
    const u=laneCenter(item.lane),v=item.y
    if (item.dish==='pepper') {
      stamp(u-14,v-30,[
        '........kk....','.......kgk....','......kgk.....','..kkkkkgkkkk..',
        '.kgllgggggllk.','kgllggdggglggk','kglgggdggggdgk','kgggggdggggdgk',
        'kgggggdggggddk','.kdgggdgggddk.','.kddggdgggddk.','..kddgdggddk..',
        '..kdddkdddgk..','...kkk.kkkk...'
      ],{k:ink,l:'#d4f181',g:green,d:jade},2)
    } else food(item.dish,u-16,v-30,2)
  }
  if (wave>=0 && wave<30) for (const d of [-1,1]) {
    const r=wave*16
    for (let i=0;i<64;i++) {
      const a=i*Math.PI/64
      box(x+Math.cos(a)*(r+d*4),225-Math.sin(a)*(r+d*4),6,5,d===1?white:gold)
    }
  }
  cut(177,5,126,34,night)
  art.label('接住 '+m.score+'/8   '+(m.energy===3?'光波就绪':'动感能量'),240,16,10,white)
  meter(187,25,106,m.energy/3,gold,3)
}

// 绘制横向滚动的晨空和云层。distance 为已飞距离，art 为共用画笔。
function morningSky(distance,art) {
  art.sky(270,'#4e9ad0','#ffdfac')
  oval(384,61,34,34,'#fff5c6')
  for (let i=0;i<14;i++) {
    const x=(i*97+650-distance*(i%2?.4:.15)%650)%650-145
    art.cloud(x,44+grain(i+32,207),i%2?2:3,i%2?'#fff1da':'#fff8e692')
  }
}

// 画横版飞行。m 为飞行状态，f 为动画帧，art 为共用画笔。物体过店主中轴时与核心同帧判定。
function delivery(m,f,art) {
  morningSky(m.distance,art)
  const x=88,y=m.y,finish=x+(m.limit-m.distance)*2
  for (let i=0;i<12;i++) {
    const u=(i*61+732-m.distance%732)%732-80
    art.house(u,214+grain(i,42),58,270,'#cca885',false)
  }
  if (finish<523) {
    box(finish-3,0,6,270,jade)
    for (let v=0;v<270;v+=12) box(finish-3,v,6,6,white)
    trophy('doorCharm',finish-40,94,5)
    cut(finish-29,76,58,17,jade)
    art.label('学校门口',finish,85,10,paper)
  }
  for (const {at,y:v,kind} of m.route) {
    const u=x+(at-m.distance)*2
    if (u< -33 || u>513) continue
    if (kind==='cloud') {
      oval(u,v,29,15,night)
      oval(u-4,v-8,17,14,night)
      oval(u-5,v-9,14,11,'#605676')
      oval(u,v-1,26,11,'#605676')
      for (const d of [-1,1]) line(u+d*4,v,u+d*11,v-4,gold,2)
      line(u,v+10,u-5,v+21,gold,3)
      line(u-5,v+21,u+5,v+20,gold,3)
      line(u+5,v+20,u,v+29,gold,3)
    } else if (kind==='bubble') {
      oval(u,v,15,15,white)
      oval(u,v,13,13,'#74d7d9')
      steam(u,v+8,f,true,1)
      glint(u+11,v-9,gold,3)
    } else throw Error('未知飞行物 '+kind)
  }
  if (m.boost) for (let i=0;i<7;i++) box(x-75+grain(f+i,20),y-12+i*4,38,2,i%2?white:gold)
  owner(x,y-13,1,false)
  rotor(x,y-17,f)
  cut(x-15,y+3,27,15,ink)
  box(x-13,y+5,23,10,orange)
  box(x-13,y+7,23,2,gold)
  food('B',x-20,y-4)
  food('M',x+3,y-2)
  if (m.status==='won') {
    guest('周',136,113,f,'serve')
    cameo('dora',194,116,f,2,true)
  }
  meter(152,10,178,m.distance/m.limit,gold,6)
  cut(344,4,75,23,night)
  art.label('护盾 '+m.shield+'/3',381,16,11,ice)
}

// 绘制飞艇的三个补给口与传送带。m 为传餐状态，f 为动画帧，art 为共用画笔。
function supply(m,f,art) {
  const won=m.status==='won'
  if (won) {
    art.sky(270,'#1a2149','#86507d')
    stars(f,210)
    oval(384,51,23,23,white)
  } else morningSky(m.tick,art)
  const y=117+Math.round(3*Math.sin(f/3))
  oval(240,y,219,79,navy)
  oval(240,y-2,216,75,'#b35c47')
  oval(240,y-9,213,66,'#ffbc6c')
  oval(240,y-20,199,49,'#ffe3a2')
  box(27,y-7,426,14,'#ac5344')
  for (const [i,id] of ['B','M','E'].entries()) {
    const x=laneCenter(i),on=m.demand===id
    for (const [r,c] of [[49,ink],[46,on?gold:'#9c837c'],[40,navy],[36,on?jade:night]]) oval(x,y,r,r,c)
    for (let j=0;j<8;j++) {
      const a=Math.PI*j/4
      oval(x+43*Math.cos(a),y+43*Math.sin(a),2,2,on?white:navy)
    }
    food(id,x-24,y-27,3)
    cut(x-36,y+27,72,19,on?gold:navy)
    art.label(recipes[id].short,x,y+37,12,on?ink:paper)
    if (on) {
      glint(x-30,y-31,white,4)
      for (let j=0;j<8;j++) box(x-8+j,y-65+j+f%3,17-2*j,1,red)
    }
  }
  cut(14,203,452,26,night)
  box(18,206,444,19,'#506779')
  for (let i=0;i<28;i++) box(18+16*i+f*3%16,206,4,19,navy)
  for (let i=0;i<6;i++) {
    const x=150+i*36
    cut(x-13,196,26,24,ink)
    cut(x-11,198,22,19,i<m.served?green:'#86716a')
    if (i<m.served) {
      line(x-6,206,x-1,211,white,2)
      line(x-1,211,x+6,202,white,2)
    }
  }
  cameo('dora',57,194,f,3,won)
  if (won) {
    for (const [i,id] of [...'周唐岚许'].entries()) guest(id,154+46*i,217,f,'serve')
    glint(241,56,white,10)
  }
  cut(170,4,140,24,night)
  art.label('云端补给   '+m.served+' / 6',240,16,12,gold)
}

// 绘制格挡判定圈和弹道。m 为战斗状态，art 为共用画笔。
function fireball(m,art) {
  const period=8*hz/3,step=m.tick%period,window=36
  const remaining=period-step,ready=remaining<=window
  const r=22+Math.max(0,remaining-window)*.42
  for (let i=0;i<48;i++) {
    const a=i*Math.PI/24
    box(188+r*Math.cos(a),127+r*Math.sin(a),3,3,ready?gold:red)
  }
  for (const d of [-1,1]) for (const j of [-1,1]) {
    box(189+22*d-5,128+22*j,11,2,white)
    box(189+22*d,128+22*j-5,2,11,white)
  }
  const travel=m.blocked?1-remaining/window:Math.max(0,(remaining-window)/(period-window))
  const x=190+180*travel
  for (let i=4;i>=0;i--) oval(x+(m.blocked?-1:1)*i*5,128,12-i,12-i,m.blocked?ice:red)
  oval(x,128,9,9,gold)
  oval(x-2,126,5,5,white)
  cut(141,191,143,23,ready?gold:night)
  art.label(m.blocked?'弹回去了！':ready?'铁锅格挡！':'等红圈收紧',212,203,12,ready?ink:white)
}

// 绘制必杀光束和烟花。f 为动画帧。
function fireworks(f) {
  for (const [h,c] of [[24,'#ff7058'],[15,gold],[8,white]]) {
    box(93,128-h,387,h*2,c)
    box(376-h,27,h*2,207,c)
  }
  for (let i=0;i<7;i++) for (let j=0;j<12;j++) {
    const a=j*Math.PI/6,r=5+((i*3+f)%12)*4
    const x=301+grain(i,141)+r*Math.cos(a),y=53+grain(i+60,138)+r*Math.sin(a)
    glint(x,y,[ice,gold,red,white][i%4],2)
  }
}

// 绘制巡灯战斗各阶段。m 为战斗状态，f 为动画帧，art 为共用画笔。
function battle(m,f,art) {
  const ready=m.phase==='ready',block=m.phase==='block',won=m.status==='won'
  art.sky(270,'#30204a','#dc6762')
  stars(f,159)
  for (let i=0;i<10;i++) art.house(i*50,150+grain(i,54),49,248,'#986068',won || i%3===0)
  box(0,238,480,32,night)
  if (!won) kaiju(376,136+f%3,f,block && !m.blocked)
  if (ready) {
    cameo('ultra',85,112,f,5)
    for (const r of [61,48,38]) oval(212,117,r,r,'#ffcf5830')
    trophy('spark',180,85,4)
    glint(213,101,white,5+f%3)
    art.label('举起巡夜灯',212,193,14,gold)
  } else {
    giant(94,111,f,m.phase==='charge',block)
    if (won) fireworks(f)
    else if (block) {
      fireball(m,art)
      if (m.tick<14) box(0,0,480,238,'rgba(255,226,115,'+(.9-m.tick/16)+')')
    } else if (m.phase==='charge' || m.phase==='beam') {
      const charged=m.phase==='beam'
      cut(141,33,198,40,night)
      art.label(charged?'释放晨光十字光线！':'连续蓄力  '+m.energy+'%   '+Math.ceil(15-m.tick/hz)+'s',240,46,12,gold)
      meter(151,56,178,m.energy/100,charged?gold:red,10)
      if (charged) glint(94,152,white,15+f%4)
    } else throw Error('未知战斗阶段 '+m.phase)
  }
  art.label('护盾 '+m.shield+'/3',72,253,12,ice)
  art.label('成功格挡 '+m.blocks+' 次',372,253,12,paper)
}

// 渲染奇遇画布。m 为核心玩法状态，ms 为画面时钟毫秒数，art 为共用画笔，wave 为放波后的帧数。
export function drawMiniGame(m,ms,art,wave=-1) {
  const f=Math.floor(ms*8/1000)
  switch (m.id) {
    case 'shin_action': action(m,f,art,wave); break
    case 'dora_delivery': delivery(m,f,art); break
    case 'dora_cloud': supply(m,f,art); break
    case 'ultra_kaiju': battle(m,f,art); break
    default: throw Error('未知奇遇画布 '+m.id)
  }
  const lost=m.status==='lost',done=m.status==='won'
  cut(421,4,54,23,night)
  art.label(Math.ceil((m.limit-m.tick)/hz)+'s',448,16,13,paper,'num')
  if (lost || done) {
    cut(150,5,180,24,night)
    art.label(lost?'再试一次':m.id==='dora_cloud'?'云端徽章 · 补给完成':'奇遇完成',240,17,13,done?gold:white)
  }
}
