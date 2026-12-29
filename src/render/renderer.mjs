import {use,box,cut,line,oval,grain,glint,stamp} from '../art/pixels.mjs'
import {lights,ink,paper,wood,navy,gold,red,green,orange} from '../art/palette.mjs'
import {boat,calico,flower,food,fryer,guest,giftHeart,skillet,steam,tool} from '../art/sprites.mjs'
import {cameo,trophy} from '../art/cameoSprites.mjs'
import {couplets,upsideFu,lantern,plaque,scarf,firework} from '../art/festivalSprites.mjs'
import {visitors,trophies} from '../core/cameos.mjs'
import {drawIntro,drawShutter,drawSleep,drawMiniGame} from './cutscenes.mjs'
import {drawFestival} from './festivalRenderer.mjs'
import {drawNight} from './nightRenderer.mjs'
import {drawRush} from './rushRenderer.mjs'
import {drawHonorBanner} from './honorsView.mjs'
import {decorWidth,drawWall,drawHanging,drawCounterDecor} from './decorSprites.mjs'
import {drawTutorialOverlay,drawJuice,nextGoalHint} from './tutorial.mjs'
import {guests,recipes} from '../core/config.mjs'
import {missing,hz,canClose,regularHint} from '../core/engine.mjs'
import {recipe,regularTicket} from '../core/market.mjs'
import {tableBlocked,tooLateToPack} from '../core/orders.mjs'
import {clock} from '../core/format.mjs'
import {width,height,stoves,ticket,customerName,tableSign,tableSignB,blueSign,riderSign,riderMain,riderSide,
  shutter,titleSound,festivalSwitch,festivalGate,bookSound,close,pause,catArea} from './layout.mjs'

const cream='#fff6dc', honey='#ffc268', jade='#245351', rust='#98392b'
const labels=[]
// 暂存文字供放大后绘制。str 为文案，x、y 为中心，size 为字号，c 为颜色，face 为字族。
function label(str,x,y,size,c=ink,face='sans') { labels.push({str,x,y,size,c,face}) }

// 画带高光和厚底的木牌。x、y 为起点，w、h 为尺寸，fill、rim 分别为面色和边色。
function tile(x,y,w,h,fill,rim=wood) {
  cut(x,y,w,h,ink,3)
  cut(x+1,y+1,w-2,h-2,rim)
  cut(x+2,y+2,w-4,h-6,fill)
  box(x+4,y+2,w-8,1,'#fffdda68')
  box(x+4,y+h-5,w-8,1,'#250e201f')
}
// 画切成色阶的天光。h 为天空高度，top、bottom 为上下端颜色。
function sky(h,top,bottom) {
  // 解析十六进制分量。c 为色值，i 为分量起始索引。
  function channel(c,i) { return parseInt(c.slice(i,i+2),16) }
  for (let j=0;j<24;j++) {
    const rgb=[]
    for (const i of [1,3,5]) rgb.push(Math.round((channel(top,i)*(23-j)+channel(bottom,i)*j)/23))
    box(0,Math.floor(h*j/24),width,Math.ceil(h/24)+1,'rgb('+rgb.join(',')+')')
  }
}
// 画被朝阳照亮的层云。x、y 是左端与基线，s 为倍率，c 为云色。
function cloud(x,y,s,c) {
  for (const [a,b,w] of [[0,0,38],[5,2,26],[9,4,13],[12,6,7],[26,3,4],[43,0,6]])
    box(x+a*s,y-b*s,w*s,2*s,c)
  box(x+9*s,y+3*s,17*s,1,c)
}
// 绘制下垂的架空线。x、y 与 u、v 是端点，bend 是弧垂。
function cable(x,y,u,v,bend) {
  let a=x,b=y
  for (let i=1;i<=24;i++) {
    const f=i/24, p=x+f*(u-x),q=y+f*(v-y)+4*bend*f*(1-f)
    line(a,b,p,q,'#493542')
    a=p
    b=q
  }
}
// 画瓦檐、窗格与廊柱。x 是左边，y 是屋顶，w 为宽度，base 为街面，wall 为墙色，lit 表示亮窗。
function house(x,y,w,base,wall,lit) {
  box(x,y+6,w,base-y-6,wall)
  box(x,y+8,w,5,'#58304056')
  box(x+w-5,y+6,5,base-y-6,'#6940456b')
  for (let i=0;i<4;i++) box(x+3-i*2,y+i*2,w-6+i*4,2,['#414052','#596071','#495063','#303348'][i])
  for (let i=0;i<w;i+=5) {
    line(x+i+2,y+1,x+i,y+6,'#737885')
    box(x+i-1,y+7,3,2,'#292f41')
  }
  box(x-4,y+8,w+8,2,navy)
  box(x-3,y+10,w+6,1,'#84504a')
  for (let k=y+15;k<base-7;k+=25) {
    for (let j=x+5;j<=x+w-12;j+=13) {
      box(j,k,10,Math.min(16,base-k),wood)
      box(j+1,k+1,8,Math.min(14,base-k-1),lit?'#ffbe6c':'#4b5665')
      box(j+1,k+1,8,3,lit?'#ffe298':'#778294')
      box(j+4,k,1,Math.min(16,base-k),wood)
      box(j,k+5,10,1,wood)
    }
    if (k+16<base) {
      box(x-2,k+16,w+4,2,navy)
      box(x,k+18,w,2,'#4e304344')
    }
  }
  for (const j of [x,x+w-4]) {
    box(j,y+11,4,base-y-11,'#623a39')
    box(j,y+11,1,base-y-11,'#b96a4d')
  }
}
// 画成簇的树叶。x、y 为树冠中心，n 是枝叶扩散范围。
function leaves(x,y,n) {
  for (let i=0;i<75;i++) {
    const u=x+grain(5*i,n*2)-n,v=y+grain(5*i+1,n)-n/2
    cut(u,v,5+grain(i,6),5,i<35?'#264743':'#446247')
    if (i>34) {
      box(u+2,v-1,4,2,i%3?'#788543':'#a4a74c')
      box(u,v+2,2,1,'#cad267')
    }
  }
}
// 绘制老街、远楼和青砖地。phase 是晨光阶段，frame 是六帧时钟，cover 表示标题全景，festival 表示新春。
function street(phase,frame,cover,festival=false) {
  const [top,bottom,mist,far,road,wall]=lights[phase]
  const base=cover?183:57, horizon=cover?151:42
  sky(horizon,cover?'#6894b3':top,cover?'#ffcf87':bottom)
  const sx=cover?343:290, sy=cover?132:41-phase*7
  if (cover || phase>0) {
    for (const r of [42,33,25,20]) oval(sx,sy,r,r,'#ffcf8335')
    oval(sx,sy,cover?17:10,cover?17:10,'#fff5bb')
  }
  for (let i=0;i<9;i++)
    cloud((i*83+Math.floor(frame/6))%618-105,horizon-9-grain(i+45,cover?69:18),cover?2:1,mist)
  if (festival) {
    const age=frame%21, i=Math.floor(frame/21)
    if (age<7) firework((cover?[143,333,119,359]:[155,312,90,379])[i%4],
      cover?135:24,age/7,cover?19:11,[gold,'#ff6958','#86fff2',cream][i%4])
  }
  box(0,horizon,width,base-horizon,far)
  for (let i=0;i<36;i++) {
    const x=i*14, y=horizon-grain(i+30,cover?16:9)
    box(x,y,18,horizon-y+1,far)
    box(x+3,y-2,7,3,far)
    if (i%4===0) box(x+5,y-7,1,8,far)
    for (let j=0;j<3;j++) box(x+3+j*4,y+3,2,3,'#ffdf9977')
  }
  box(0,base,width,70,road)
  for (let i=0;i<8;i++) {
    const y=base+i*5
    box(0,y,width,1,'#6e47544a')
    for (let j=0;j<25;j++) line(j*23+i%2*12,y,j*23+i%2*12-2,y+4,'#73505042')
  }
  for (let i=0;i<2;i++) {
    const side=i===0
    for (let j=0;j<4;j++) {
      const w=cover?53+j*7:44+j*9
      const x=(cover?173:154)-j*(cover?53:47)
      house(side?x:480-x-w,base-(cover?32+j*22:22+j*9),w,base+j*5,wall,(j+i)%2)
    }
    const p=side?95:386, py=cover?76:20
    box(p,py,4,base-py,navy)
    box(p+2,py,1,base-py,'#85604c')
    for (const k of [4,10]) box(p-6,py+k,16,2,navy)
    for (const k of [-5,1,8]) box(p+k,py,2,5,navy)
    cable(side?0:480,py-34,p,py+4,16)
    leaves(side?28:445,cover?113:39,cover?36:17)
    leaves(side?141:332,base-9,cover?20:10)
  }
  cable(97,cover?80:24,388,cover?80:24,cover?42:12)
  cable(97,cover?86:30,388,cover?86:30,cover?32:11)
  if (!cover && phase===0) box(0,14,width,52,'#b4cbda38')
  if (phase>0) {
    for (let i=0;i<32;i++) box(sx-54-i*2,base+i,58,1,'#ffe5a34d')
  }
}
// 画红白条纹雨棚与流苏。large 表示标题页的大雨棚，phase 为晨光阶段。
function awning(large,phase) {
  const w=large?32:20,h=large?22:10
  for (let i=0;i<=480/w;i++) {
    const x=i*w-w/2,odd=i%2===0
    cut(x,h-6,w,12,'#49263670',4)
    cut(x,h-8,w,12,odd?'#752d31':'#ab7358',4)
    cut(x,h-9,w,11,odd?'#b84a39':'#ede2ce',4)
    box(x,0,w,h-5,odd?'#d6583c':'#fff0ce')
    box(x,h-6,w,2,odd?'#8e3333':'#daa678')
    box(x+2,0,2,h-6,'#ffffff35')
    if (phase>0) box(x+3,h-3,w-6,1,'#ffcf8070')
  }
}
// 画悬灯。x 为中轴，y 为灯芯高度，large 表示标题页的灯笼。
function lamp(x,y,large) {
  box(x-1,0,2,y,ink)
  for (const r of [21,16,11]) oval(x,y,r,r,'#ffbd4a22')
  if (large) {
    box(x-2,y+10,4,19,'#932f2d')
    box(x,y+12,1,16,gold)
    cut(x-7,y-18,15,36,ink)
    box(x-5,y-17,11,34,honey)
    oval(x,y,13,15,ink)
    oval(x,y,12,14,'#b7342b')
    oval(x,y,9,14,'#ef5933')
    oval(x,y,5,14,'#ff983d')
    for (let i=-10;i<=10;i+=5) box(x-10,y+i,21,1,'#a12d315a')
    glint(x-5,y-5,paper,2)
  } else {
    oval(x,y,5,6,'#f4b456')
    oval(x,y,4,5,cream)
    cut(x-6,y-7,13,5,navy)
    box(x-8,y-4,17,2,wood)
  }
}
// 画有接缝、木纹与钉眼的木台。y 为台面起始纵坐标，warm 为日照标记。
function counter(y,warm) {
  box(0,y,width,270-y,'#995d42')
  for (let k=y;k<270;k+=18) {
    box(0,k,width,2,wood)
    box(0,k+2,width,2,'#d58c58')
    for (let i=1;i<58;i++) box(grain(i+k,480),k+4+grain(i,14),grain(i,21)+2,1,i%3?'#ba7b56':'#7c4335')
    for (let x=k%5*50;x<480;x+=211) {
      box(x,k,2,18,wood)
      box(x+4,k+6,2,2,ink)
    }
  }
  if (warm) for (let i=0;i<270-y;i++) {
    box(237-i*2,y+i,110,1,'#ffcd7240')
    box(354-i*2,y+i,16,1,'#ffcd7240')
  }
}
// 绘制竹笼的单层。x、y 为上沿中心，r 为半宽，h 为层高。
function bamboo(x,y,r,h) {
  const b=Math.round(r*0.24)
  oval(x,y+h,r,b,ink)
  box(x-r,y,2*r+1,h,ink)
  for (let i=-r+2;i<=r-2;i++) {
    const z=Math.round(b*Math.sqrt(1-(i/r)**2))
    const c=Math.abs(i)>r*.85?'#99522c':i>r*.57?'#b96c38':i<-r*.35?'#e89647':'#f5b85d'
    box(x+i,y+z,1,h-1,c)
    box(x+i,y+z,1,2,'#99502c')
    box(x+i,y+z+2,1,1,'#ffdc82')
    if (i%13===0 || i%13===1) box(x+i,y+z+4,1,h-6,'#67352259')
    if (i%19===0) box(x+i,y+z+4,1,h-6,'#fff6a86b')
  }
  oval(x,y,r,b,wood)
  oval(x,y,r-2,b-1,honey)
  oval(x,y,r-5,b-3,'#833e29')
}
// 画招牌旁的梅花纹样。x、y 为花心。
function blossom(x,y) {
  for (const [u,v] of [[0,-5],[-5,-1],[5,-1],[-3,4],[3,4]]) oval(x+u,y+v,3,3,honey)
  oval(x,y,2,2,rust)
  box(x,y,1,1,cream)
}
// 画窗台的招财猫。x、y 为左上角，f 为动画时钟。
function cat(x,y,f) {
  const c={k:ink,w:cream,o:'#ef9740',s:'#e4b892',p:'#fa9286',r:rust,g:gold}
  const blink=f%26===2?'..kwkkkkwwwwwkkkkwk..':'..kwwkkwwwwwwwkkwwk..'
  stamp(x,y,[
    '...kk...........kk...','..kokk.........kkwk..','..koookkkkkkkkkwwwk..',
    '..kopoookoowwwwwpwk..','..kpooookowwwwwwwpk..','.koooooowwowwwwwwwwk.',
    '.kooowwwwwwwwwwwwwwk.','kwwwwwwwwwwwwwwwwwwwk',blink,
    'kkwpwwwpwkkkwwpwwwpkk','kwwpppwwwwkwwwwpppwwk','.kkwwwwwkkwkkwwwwwkk.',
    '...kkwwwwwwwwwwwkk...','...korkrrrrrrrkrwk...','..koowwwkgkwwwwwwwk..',
    '..kowwwwkgkwwwwwwwk..','..kswwwwwwwwwwwwwsk..','.kwwwwkwwwwwwwkwwwwk.',
    '.kwswskssssssskwswsk.','..kkkkkkkkkkkkkkkkk..'
  ],c,3)
}

// 画音乐或音效按钮。rect 是热区，music 区分乐符和扬声器，on 是开关，wide 为横排标记。
function audioButton(rect,music,on,wide) {
  const [x,y,w,h]=rect, cx=x+(wide?14:w/2),cy=y+(wide?16:11)
  tile(x,y+2,w,h-4,on?jade:'#594448',ink)
  const c=on?gold:'#d0b3a2'
  if (music) {
    box(cx-3,cy-4,2,8,c)
    box(cx-3,cy-5,9,3,c)
    box(cx+4,cy-5,2,8,c)
    oval(cx-5,cy+4,2,2,c)
    oval(cx+2,cy+3,2,2,c)
  } else {
    box(cx-6,cy-2,4,5,c)
    for (let i=0;i<4;i++) box(cx-3+i,cy-2-i,1,5+i*2,c)
    if (on) {
      box(cx+3,cy-2,1,5,c)
      box(cx+6,cy-3,1,7,c)
      for (const d of [-4,4]) box(cx+5,cy+d,1,1,c)
    }
  }
  if (!on) line(cx-6,cy+6,cx+5,cy-6,red,2)
  label((music?'音乐':'音效')+(wide?(on?' 开':' 关'):''),x+(wide?40:w/2),y+(wide?16:27),9,cream)
}
// 绘制开场挂匾、招财猫和早餐。g 为店铺，f 为动画帧，sound 为声音开关状态。
function cover(g,f,sound) {
  const festive=g.festival?.enabled
  street(1,f,true,festive)
  for (const x of [0,461]) {
    box(x,0,19,218,ink)
    box(x+2,0,14,218,'#81402f')
    box(x+4,0,3,218,'#ad5e3e')
    box(x+3,15,13,176,'#672e2880')
    drawWall(g.decor.wall,x+2,24,15,177)
  }
  drawWall(g.decor.wall,17,24,446,21)
  for (const x of [143,337]) {
    box(x-3,0,6,68,ink)
    box(x-1,0,2,68,honey)
    for (let y=28;y<58;y+=6) box(x-2,y,5,2,wood)
  }
  if (festive) {
    for (const x of [41,439]) lantern(x,0,62,f,15)
    for (const x of [9,470]) upsideFu(x,110)
    couplets(75,405,39,14,label)
  } else for (const x of [46,434]) lamp(x,60,true)
  awning(true,1)
  drawHanging(g,f)
  if (festive && g.festival.plaque) plaque(240,36,label,11)
  // 木匾采用两道金线和四角回纹，字影与字面分开绘制。
  cut(95,51,290,77,'#39222b66',5)
  cut(95,46,290,77,ink,5)
  cut(97,48,286,73,'#5d2426',4)
  cut(99,49,282,68,'#c96337',4)
  cut(101,51,278,64,'#782e28',3)
  cut(104,54,272,58,honey,3)
  cut(105,55,270,56,'#8b3027',3)
  for (let i=0;i<100;i++) box(109+grain(i,240),57+grain(i+4,51),grain(i+7,21),1,'#5d242648')
  for (const x of [111,369]) for (const y of [61,105]) {
    cut(x-4,y-4,9,9,honey)
    cut(x-3,y-3,7,7,rust)
    box(x-1,y-1,3,3,gold)
  }
  for (const x of [123,357]) blossom(x,83)
  for (const [i,ch] of [...'晨光早点铺'].entries()) {
    const x=154+i*43
    label(ch,x+1,85,37,'#4a2025','sign')
    label(ch,x,82,37,'#fff1bf','sign')
  }
  tile(165,110,150,25,jade,ink)
  for (const x of [178,302]) glint(x,121,gold,2)
  label('老街早点 · 巷口消息',240,121,11,cream)
  for (const [i,x] of [84,393,158,317].entries()) glint(x,89+i*22,cream,2+(f+i)%2)
  counter(201,true)
  drawCounterDecor(g,f,label)
  // 红格餐巾与前景大蒸笼。
  box(0,220,138,50,'#ffdfa0')
  for (let i=0;i<14;i++) box(i*10,220,5,50,'#cc403982')
  for (let i=0;i<5;i++) box(0,220+i*10,138,5,'#cc403982')
  oval(75,239,75,17,'#47202470')
  bamboo(71,208,64,20)
  bamboo(71,187,64,20)
  for (const [x,y] of [[27,148],[69,149],[48,159]]) food('B',x,y,3)
  for (let i=0;i<3;i++) steam(48+i*24,147+(i===1?7:0),f+i,true,1)
  oval(407,211,52,9,'#3d1f2666')
  const [catX,catY]=catArea(g)
  cat(catX,catY,f)
  oval(395,243,67,13,'#44233391')
  oval(394,237,63,14,ink)
  oval(394,234,63,14,'#85a4ab')
  oval(394,232,62,13,cream)
  oval(394,231,55,10,'#426786')
  oval(394,231,53,9,'#ecd2a4')
  food('C',397,194,3)
  food('E',359,198,3)
  food('M',311,189,3)
  steam(334,191,f,true,2)
  const [x,y,w,h]=shutter
  tile(x,y,w,h,gold,'#bd572c')
  box(x+5,y+3,w-10,2,'#fff9b2')
  for (let j=0;j<8;j++) box(x+20+j+f%2,y+10+j,1,15-2*j,rust)
  label('拉开卷帘门',249,170,16,'#652925')
  const [sx,sy,sw,sh]=festivalSwitch
  tile(sx,sy,sw,sh,festive?'#9b2632':jade,honey)
  label('过大年：'+(festive?'开':'关'),sx+sw/2,sy+16,12,cream)
  if (festive) {
    const [gx,gy,gw,gh]=festivalGate
    tile(gx,gy,gw,gh,'#9b2632',honey)
    for (const u of [gx+13,gx+gw-13]) glint(u,gy+15,gold,2)
    label('新春庙会',gx+gw/2,gy+16,13,gold,'sign')
  }
  audioButton(titleSound[0],true,sound.music,true)
  audioButton(titleSound[1],false,sound.effects,true)
}
// 根据已挂木牌上移街坊头像。g 为店铺，slot 为街坊票夹序号。
function guestTop(g,slot) {
  return [g.shop.table,g.shop.tableB,g.group,g.shop.deliveryOpen][slot]?4:16
}

// 绘制堂食木牌、占桌状态和倒计时。g 为店铺，f 为动画帧，rect 为牌位，name 为桌名，order 为当前桌单。
function dining(g,f,rect,name,order) {
  const [x,y,w,h]=rect, blocked=tableBlocked(g)
  const ready=order && !blocked && !missing(g,order).length
  tile(x,y,w,h,blocked?'#b8b6ac':ready?gold:'#e5a464',blocked?navy:wood)
  for (const dy of [5,23]) box(x+4,y+dy,w-8,1,'#98533155')
  cut(x+4,y+4,28,20,blocked?navy:ready?jade:rust)
  label(name,x+18,y+14,11,cream)
  if (!order) {
    label(blocked?'封袋占桌':'待客',x+69,y+15,10,blocked?navy:wood)
    return
  }
  const left=order.expires-g.tick/hz
  for (const [i,id] of order.dishes.entries()) food(id,x+34+18*i,y+6)
  if (blocked) box(x+33,y+5,36,18,'#a7a9a9ae')
  label(blocked?'占桌':ready?'交付':'备餐',x+87,y+9,10,blocked?navy:ready?jade:ink)
  label(Math.ceil(left)+'s',x+87,y+20,9,left<=8?rust:ink,'num')
  box(x+5,y+25,w-10,3,wood)
  box(x+5,y+25,Math.ceil((w-10)*left/(order.expires-order.at)),3,blocked?navy:left<=8?(f%2?red:rust):green)
}

// 画蓝票的菜数、提醒和交付时限。g 为店铺，f 为动画帧。
function groupBoard(g,f) {
  const b=g.group, [x,y,w,h]=blueSign, now=g.tick/hz
  const waiting=b.status==='waiting', ready=waiting && !missing(g,b).length
  const urgent=waiting && b.dueAt-now<=4
  const alert=now>=b.remindAt && now<b.remindAt+3
  tile(x,y,w,h,ready?'#175c79':'#294e78',ready || (alert && f%2)?gold:navy)
  box(x+5,y+14,w-10,1,'#87b6c6')
  let status
  switch (b.status) {
    case 'booked': status=Math.ceil(b.opensAt-now)+'秒开窗'; break
    case 'waiting': status=(ready?'整交 ':'备齐 ')+Math.ceil(b.dueAt-now)+'s'; break
    case 'delivered': status='已交 +'+b.paid; break
    case 'missed': status='已过窗'; break
    default: throw Error('未知蓝票状态 '+b.status)
  }
  label('蓝票·'+(b.sourceId==='flowers'?'花市':'环卫'),x+28,y+9,9,cream)
  label(status,x+78,y+9,9,urgent?'#ffb69b':gold)
  const ids=[...new Set(b.dishes)]
  for (const [i,id] of ids.entries()) {
    const u=x+Math.round((i+.5)*102/ids.length)+3
    let count=0
    for (const dish of b.dishes) if (dish===id) count++
    label(recipes[id].short+count,u,y+22,9,cream)
  }
  if (urgent) for (let i=0;i<7;i++) box(x+w-8+i,y+h-2-i,7-i,1,orange)
}

// 画辐条车轮，开窗后点亮。x、y 为轮心，live 表示骑手到窗，f 为动画帧。
function wheel(x,y,live,f) {
  oval(x,y,7,7,ink)
  oval(x,y,6,6,live?gold:paper)
  oval(x,y,5,5,navy)
  for (let i=0;i<4;i++) {
    const angle=(i+(live?f%2/2:0))*Math.PI/2
    line(x,y,x+5*Math.cos(angle),y+5*Math.sin(angle),cream)
  }
  oval(x,y,1,1,orange)
}

// 绘制封袋麻绳和封口结。x、y 为绳头，progress 为已封比例。
function cord(x,y,progress) {
  box(x,y,96,3,ink)
  const n=Math.floor(96*progress)
  box(x,y,n,3,honey)
  for (let i=1;i<n-2;i+=4) line(x+i,y+2,x+i+2,y,cream)
  if (progress===1) {
    for (const d of [-1,1]) {
      oval(x+48+4*d,y,4,3,honey)
      oval(x+48+4*d,y,2,1,wood)
      line(x+48,y,x+48+5*d,y+4,gold)
    }
  }
}

// 画骑手窗的报价、耗材选择、封袋和递窗状态。g 为店铺，f 为动画帧，lined 表示本单选了内衬。
function riderBoard(g,f,lined) {
  const [x,y,w,h]=riderSign, d=g.delivery, now=g.tick/hz
  const live=d && now>=d.opensAt && now<d.dueAt
  const offer=d?.status==='offered', accepted=d?.status==='accepted'
  const split=offer || (accepted && g.shop.liner>0)
  const late=tooLateToPack(g)
  const ready=accepted && !missing(g,d).length
  const hand=live && d.status==='packed'
  tile(x,y,w,h,late?'#9b392c':hand || ready?gold:'#eabc77')
  wheel(x+12,y+14,live,f)
  if (!d || ['delivered','declined','missed'].includes(d.status)) {
    // 找出尚未询价的线路。trip 为当日一趟外卖。
    function nextTrip(trip) { return trip.status==='scheduled' }
    const next=g.deliveries.find(nextTrip)
    const result=!d?'骑手窗':d.status==='declined'?'已谢绝':d.status==='missed'?'已过窗':
      '已递 +'+d.paid+(d.rating==='good'?' 好评':'')
    label(result,x+62,y+9,10,ink)
    label(next?next.name+' '+clock(next.offerAt)+' 询价':'好评 '+g.shop.stars+'/3 · 签 '+g.shop.vouchers.length,x+62,y+21,8.5,wood)
    return
  }
  if (offer || accepted) {
    tile(x,4,w,23,navy)
    for (const [i,id] of d.dishes.entries()) food(id,x+4+i*18,6)
    label(offer?d.name+' '+(recipes[d.dishes[0]].price+recipes.M.price+2)+'文':late?'赶不上车':clock(d.opensAt)+'–'+clock(d.dueAt),x+72,14,9,late?'#ffbfa8':cream)
    if (split) {
      const [u,v,a,b]=riderSide
      tile(u,v,a,b,offer?'#963e32':lined?jade:paper)
      label(offer?'谢绝':lined?'✓衬':'加衬',u+a/2,v+15,10,offer || lined?cream:wood)
    }
    const cx=x+(split?riderMain[2]/2+9:63), c=late?cream:ink
    label(offer?'接下 '+Math.ceil(d.acceptBy-now)+'s':'封袋 '+Math.ceil(d.dueAt-now)+'s',cx,y+9,9,c)
    label(offer?(g.shop.bag?'纸袋 '+g.shop.bag:'散袋 2文'):late?'赶不上车':ready?'已备齐':'缺餐',cx,y+21,9,c)
    return
  }
  if (d.status!=='packing' && d.status!=='packed') throw Error('未知骑手状态 '+d.status)
  const packing=d.status==='packing'
  const action=packing?'封袋中':hand?'递窗':'待取'
  label(d.name+' · '+action,x+62,y+9,10,hand?jade:ink)
  const time=packing?Math.ceil((d.packEndTick-g.tick)/hz)+'秒封好':
    hand?Math.ceil(d.dueAt-now)+'秒离窗':Math.ceil(d.opensAt-now)+'秒到窗'
  label(time+(d.lined?' · 有衬':''),x+62,y+20,9,wood)
  cord(x+6,y+25,packing?(now-d.packStart)/(d.packEndTick/hz-d.packStart):1)
}
// 绘制等餐或离场的街坊。g 为店铺，order 为街坊单，f 为动画帧，pose 为动作，dx 为离场位移。
function customer(g,order,f,pose='idle',dx=0) {
  const x=ticket(order.slot)[0]+dx, y=guestTop(g,order.slot)
  if (order.cameo) {
    // 有木牌时缩小立绘，首格避开纸船，中间两格避开店名和旧票。
    const center=x+[62,44,64,54][order.slot]
    const s=y===4?1:2
    cameo(order.cameo,center,y,f,s)
    if (g.festival?.enabled) scarf(center,y+14*s+Math.floor(f/3)%2,s)
  } else {
    guest(order.guest,x+38,y,f,pose)
    if (g.festival?.enabled) scarf(x+53,y+22+Math.floor(f/3)%2,1)
  }
}

// 在空票位并排画成交立绘和对白，每行最多九字。g 为店铺，order 为已交付的奇遇单，f 为动画帧。
function cameoReply(g,order,f) {
  const [x,y]=ticket(order.slot), text=order.cameoLine
  const rows=text.length>18?3:2
  cut(x-2,y+5,82,30,ink,4)
  cut(x-1,y+6,80,28,cream,3)
  for (let i=0;i<4;i++) box(x+78+i,y+16+i,1,7-2*i,cream)
  let start=0
  for (let i=0;i<rows;i++) {
    let end=start+Math.ceil((text.length-start)/(rows-i))
    if (text[end]==='，') end++
    label(text.slice(start,end),x+39,y+20+(i-(rows-1)/2)*9,8)
    start=end
  }
  cameo(order.cameo,x+95,y+9,f,1,true)
  if (g.festival?.enabled) scarf(x+95,y+23+Math.floor(f/3)%2,1)
}

// 绘制票夹与一份订单。g 是店铺，order 是订单，f 是动画帧。
function orderSlip(g,order,f) {
  const [x,top,w,h]=ticket(order.slot)
  const ready=!missing(g,order).length, y=top-(ready?f%2:0)
  const remain=order.expires-g.tick/hz, rush=remain<=8
  customer(g,order,f)
  cut(x,y,w,h,ink)
  cut(x+1,y+1,w-2,h-2,ready?gold:'#c89868')
  cut(x+3,y+3,w-6,h-6,ready?'#fff7c9':cream)
  const name=customerName(order)
  label(name,x+17,y+11,name.length>2?8:10)
  label(ready?'交付':'备餐',x+17,y+23,8,ready?'#136f4b':'#916246')
  // 赠品追加在原单后，探店免单则对应原有的那杯豆浆。
  const triple=order.dishes.length===3
  for (const [i,id] of order.dishes.entries()) {
    const u=triple?x+27+i*20:x+31+i*27
    food(id,u,y+4)
    if (order.freeItems?.includes(id) && order.dishes.lastIndexOf(id)===i)
      giftHeart(u+(triple?12:16),y+4)
    else if (!triple) label('1',u+20,y+13,8,ink,'num')
    label(recipes[id].short,u+(triple?8:10),y+24,triple?6.5:8.5)
  }
  if (ready) {
    cut(x+87,y+3,16,13,green)
    line(x+90,y+9,x+94,y+12,cream,2)
    line(x+94,y+12,x+100,y+5,cream,2)
  }
  label(Math.ceil(remain)+'s',x+94,y+23,rush?9:8,rush?'#b02d22':wood,'num')
  box(x+5,y+30,98,4,'#d6b997')
  box(x+5,y+30,Math.ceil(98*remain/(order.expires-order.at)),4,rush?(f%2?red:'#b73523'):green)
  if (rush) for (let k=0;k<8;k++) box(x+w-9+k,y+h-2-k,8-k,1,orange)
}
// 画斜雨、棚边水滴和砖缝间的涟漪。tick 为营业帧，暂停时雨滴随街景冻结。
function springRain(tick) {
  const rain='#B8D4E3'
  box(0,14,width,46,'#42648c52')
  for (let i=0;i<96;i++) {
    const step=Math.floor(tick*(i%2?1.5:2))+grain(i,54)
    const x=(grain(i+101,width)+width-Math.floor(step/3)%width)%width
    const y=8+step%54
    if (y>=14 && y<55) line(x,y,x-2,y+5,i%3?rain:'#dceefe88')
  }
  for (let i=0;i<12;i++) {
    const x=20+i*40, t=(tick+grain(i+23,56))%56
    box(x-1,13,3,1,rain)
    box(x,14,1,1+Math.floor(t/15),rain)
    if (t<22) {
      const y=14+Math.floor(t*t/12)
      box(x,y,1,3,'#e6f7ff')
      box(x-1,y+2,2,1,rain)
    }
  }
  for (let i=0;i<24;i++) {
    const x=i*20+grain(i,12), r=1+Math.floor((tick+grain(i,42))%42/6)
    box(x-7,58,15,2,'#7195ac99')
    if (r<7) {
      box(x-r,58,r*2,1,rain)
      box(x-r-1,57,2,1,cream)
      box(x+r,57,2,1,cream)
    }
  }
}

// 画随风飘落的雪花和棚沿、路沿的积雪。tick 为营业帧。
function lightSnow(tick) {
  const snow='#F0F6FA'
  box(0,14,width,46,'#bcd5e752')
  for (let x=0;x<width;x+=20) {
    const h=grain(x,3)
    box(x,55+h,20,5-h,snow)
    box(x,59,20,1,'#b5cada')
    box(x-8,3,17,2,snow)
    box(x-6,2,8+h,1,snow)
    box(x-5,5,4,1+h,snow)
  }
  for (let i=0;i<68;i++) {
    const x=grain(i+73,width)+Math.round(Math.sin(tick/49+i)*5)
    const y=14+(grain(i,43)+Math.floor(tick/(5+i%5)))%43
    if (i%7===0) glint(x,y,snow,1)
    else box(x,y,1+i%2,1+i%2,snow)
  }
}

// 沿街面叠加缓慢横移的冷雾。tick 为营业帧。
function coldMist(tick) {
  box(0,14,width,46,'#7195bc63')
  for (let i=0;i<14;i++) {
    const x=(grain(i,600)+Math.floor(tick/(3+i%4)))%600-60
    const y=26+grain(i+53,27)
    oval(x,y,43+grain(i,17),6,'#d8edf82b')
    box(x-17,y+2,33,1,'#e4f5ff40')
  }
}

// 绘制街坊和窗台提示。g 是店铺，f 是动画帧，phase 是光照段，effects 是未播完的事件，lined 为内衬选择。
function storefront(g,f,phase,effects,lined) {
  const festive=g.festival?.enabled
  street(phase,f,false,festive)
  if (festive) {
    for (const x of [124,356]) lantern(x,0,20,f,7)
  } else for (const x of [136,344]) lamp(x,29,false)
  awning(false,phase)
  drawHanging(g,f)
  if (g.eventId==='rain') springRain(g.tick)
  if (g.eventId==='snow') lightSnow(g.tick)
  if (g.eventId==='cold') coldMist(g.tick)
  const hint=regularHint(g)
  if (festive) {
    for (const x of [97,382]) upsideFu(x,11)
    if (g.festival.plaque) plaque(hint?319:240,hint?9:22,label,7)
  }
  if (hint) {
    const {at,dishes}=regularTicket(g.shop,hint)
    tile(124,1,80,26,'#dad5c6',f%2?gold:wood)
    for (const [i,id] of dishes.entries()) food(id,127+i*17,5)
    label(guests[hint].name+'旧票',181,8,9)
    label(Math.ceil(at-g.tick/hz)+'秒到',181,18,9,rust)
  }
  box(0,60,480,45,wood)
  box(0,61,480,3,'#cf8350')
  box(0,65,480,36,'#714134')
  for (let j=0;j<20;j++) {
    box(24*j,65,2,36,'#5b312b')
    box(24*j+3,65,1,36,'#995d42')
  }
  drawWall(g.decor.wall,0,60,width,44)
  // 第二天的旧票占据左柱，临时把左联挪到前两格票夹之间。
  const pinned=g.day===2 && g.pinned && !hint
  if (festive) couplets(pinned?124:6,474,23,8,label)
  // 交付特效仅持续 0.4 秒，空票位用成交时刻保留两秒对白，新单优先。
  const replies=[]
  for (const o of g.orders) if (o.cameo && o.status==='served' && g.tick/hz-o.servedAt<2)
    replies[o.slot]=o
  for (const e of effects) if ((e.kind==='serve' || e.kind==='leave') && e.order.guest) {
    if (e.kind==='serve' && e.order.cameo) continue
    const n=Math.floor((g.tick-e.tick)/4)
    customer(g,e.order,f,e.kind,n*4)
  }
  for (const [i,o] of g.slots.entries()) {
    const [x,y,w,h]=ticket(i)
    if (o) orderSlip(g,o,f)
    else if (replies[i]) cameoReply(g,replies[i],f)
    else {
      cut(x,y+3,w,h-6,'#542d2b')
      cut(x+1,y+4,w-2,h-8,'#693a30')
      for (let k=0;k<13;k++) box(x+5+8*k,y+19,4,1,'#b57249')
      glint(x+w/2,y+19,'#d19960',2)
    }
    cut(x+45,60,18,7,ink)
    box(x+47,61,14,4,'#be8146')
    box(x+48,61,12,1,gold)
  }
  if (g.shop.table) dining(g,f,tableSign,'甲桌',g.tableOrder)
  if (g.shop.tableB) dining(g,f,tableSignB,'乙桌',g.tableOrderB)
  if (g.group) groupBoard(g,f)
  if (canClose(g)) {
    tile(...close,gold)
    label('提前收摊',414,43,12)
  } else if (g.shop.deliveryOpen) riderBoard(g,f,lined)
  if (g.shop.regular==='岚') flower(g.shop.table?124:18,60,f)
  // 窗台两侧各留一块短木托，左侧托板下沿高于旧票和纸船。
  for (const id of g.cameos.trophies) if (id!=='sticker') {
    const x=id==='doorCharm'?4:460
    box(x-3,19,22,3,wood)
    box(x-2,19,20,1,honey)
    trophy(id,x,3)
  }
  if (pinned) {
    if (g.boat) boat(6,39,2)
    else {
      tile(3,22,43,37,'#dad5c6')
      label('周伯旧票',24,30,8)
      food('B',7,38)
      food('M',25,38)
    }
  }
  const [x,y,w]=catArea(g)
  box(x+1,y+26,w-2,3,wood)
  box(x+2,y+26,w-4,1,honey)
  calico(x+w/2-12,y+6)
}
// 画三层蒸笼与揭笼白汽。x 是中心，s 是工序，f 是帧号，bright 表示强光，puff 为揭盖后的帧数。
function basket(x,s,f,bright,puff) {
  for (let i=2;i>=0;i--) bamboo(x,127+i*12,40,12)
  const y=126-(s.phase==='ready'?4+f%2*2:0)
  if (s.phase==='ready') {
    food('B',x-17,116)
    food('B',x+1,116)
  }
  oval(x,y,42,10,ink)
  oval(x,y-1,40,9,honey)
  oval(x,y-2,35,7,'#c27a36')
  for (let i=-5;i<=5;i++) {
    const k=6-Math.floor(i*i/6)
    line(x+i*6-3,y+k-2,x+i*6+3,y-k-2,'#e59e4d',2)
  }
  cut(x-10,y-11,20,8,wood)
  box(x-8,y-10,16,3,honey)
  if (s.phase!=='idle') steam(x-23,124,f,bright)
  if (puff>=0) for (let i=-2;i<=2;i++) {
    oval(x+i*(6+puff*2),128-2*puff+Math.abs(i)*2,8-puff,6-puff,'#fff8deae')
  }
}
// 绘制铁铛与两面的饼色。x 为中轴，s 是工序，f 为帧号，iron 表示厚底，jump 为翻面进度，compact 表示紧凑布局。
function pan(x,s,f,iron,jump,compact) {
  cut(x-43,149,86,24,ink)
  cut(x-41,151,82,19,'#59606a')
  cut(x-37,155,74,12,navy)
  if (s.phase==='heat') for (let i=-4;i<=4;i++) {
    const y=162+grain(f*11+i,3)
    oval(x+i*8,y,4,5,'#ce4631')
    oval(x+i*8,y+2,2,3,gold)
  }
  if (!compact) for (const d of [-1,1]) {
    cut(x+d*53-12,134,25,10,ink)
    box(x+d*53-9,135,18,4,'#bc6a35')
  }
  const r=compact?44:52
  oval(x,iron?146:142,r,17,ink)
  oval(x,iron?144:141,r-1,16,'#41404a')
  if (iron) for (let i=-4;i<=4;i++) oval(x+i*11,159-Math.round(i*i/2),2,2,honey)
  oval(x,136,r,17,ink)
  oval(x,136,r-2,16,'#85828a')
  oval(x,137,r-3,15,'#2f3238')
  oval(x,136,r-8,12,'#494852')
  if (s.phase==='idle') {
    oval(x,136,35,9,'#383841')
    for (let i=0;i<15;i++) box(x+grain(i,51)-25,131+grain(3*i,11),3,1,'#66636b')
    return
  }
  const e=s.dish==='E', cooked=s.side===1
  const y=135-Math.round(17*Math.sin(Math.PI*jump))
  const b=Math.round(10*Math.abs(Math.cos(Math.PI*jump)))
  oval(x,y+2,34,b,'#a65728')
  oval(x,y,34,b,cooked?'#e69a34':e?'#ffda62':'#ffdda0')
  if (!e && b>4) {
    oval(x,y,26,b-2,'#c77c32')
    oval(x,y,24,b-3,cooked?'#ffbe4b':'#fada98')
  }
  for (let i=0;i<30;i++) {
    const color=i%3===0?'#498651':cooked?'#b95c28':'#fff0ad'
    box(x+grain(i,49)-25,y+grain(4*i,b+1)-b/2,3,2,color)
  }
}
// 画搪瓷豆浆桶和定量龙头。x 为中轴，s 为工序，f 为帧号，bright 为日照，tap 为升级标记，pour 为倒浆标记。
function pot(x,s,f,bright,tap,pour) {
  for (const d of [-1,1]) {
    cut(x+d*38-9,131,18,12,ink)
    cut(x+d*38-7,133,14,7,'#52748c')
  }
  oval(x,161,35,10,ink)
  oval(x,159,34,10,'#416783')
  box(x-35,126,71,36,ink)
  for (let i=-33;i<=33;i++) {
    const z=Math.round(8*Math.sqrt(1-(i/34)**2))
    box(x+i,126,1,32+z,i>17?'#b5bab8':i<-26?'#d6ccba':i<-18?'#fffbee':'#eae4d7')
    box(x+i,156+z,1,2,'#58859d')
  }
  oval(x,125,38,10,ink)
  oval(x,125,36,9,'#3b6e8c')
  oval(x,125,32,7,s.phase==='idle'?'#98adb0':cream)
  if (s.phase!=='idle') {
    for (let i=0;i<7;i++) oval(x+grain(f+i,49)-24,122+grain(i,7),2,1,'#edcc95')
    steam(x,123,f,bright)
  }
  cut(x-15,139,30,19,rust)
  label('豆 浆',x,148,10,cream,'sign')
  if (tap) {
    cut(x+19,142,14,13,wood)
    cut(x+20,143,12,11,orange)
    box(x+24,146,22,5,wood)
    box(x+25,146,20,3,gold)
    box(x+41,148,5,6,honey)
    box(x+35,141,3,6,wood)
    box(x+31,139,11,3,red)
    if (pour) {
      box(x+42,154,3,10,cream)
      food('M',x+31,159)
    }
  }
}

// 按工序生成按钮和进度。g 为店铺，key 为工位，area 为灶区，f 为动画帧，bright 为日照，effects 为短动画列表。
function station(g,key,area,f,bright,effects) {
  const [x,y,w,h]=area, mid=x+w/2, s=g.stations[key]
  const part=g.shop.parts[key], oil=key==='fryer', compact=w<=120, bun=key==='skillet'
  const flip=s.phase==='flip', ready=s.phase==='ready'
  const light=flip?orange:ready?(f%2?cream:gold):'#d18a53'
  cut(x,y,w,h,ink)
  cut(x+1,y+1,w-2,h-2,light)
  cut(x+3,y+3,w-6,h-6,bright?'#d9945b':'#b57049')
  // 灶后墙先铺砖，再画厨具、蒸汽和工序按钮。
  if (g.decor.wall==='classic') {
    for (let i=0;i<33;i++) box(x+5+grain(i,w-29),y+5+grain(i+15,65),18,1,'#88443150')
  } else drawWall(g.decor.wall,x+3,y+3,w-6,67)
  oval(mid+(bright?1:3),165,key==='pan' && !compact?60:43,9,'#4424265c')
  let puff=-1, pour=false, jump=0, mist=-1
  for (const e of effects) {
    if (e.kind==='collect' && e.dish==='B') puff=Math.floor((g.tick-e.tick)/10)
    if (e.kind==='collect' && e.dish==='M') pour=true
    if (e.kind==='flip') jump=(g.tick-e.tick)/(0.18*hz)
    if (e.kind==='steamSplash') mist=(g.tick-e.tick)/(0.5*hz)
  }
  if (key==='basket') basket(mid,s,f,bright,puff)
  if (key==='pan') pan(mid,s,f,part==='iron',jump,compact)
  if (key==='pot') pot(mid,s,f,bright,part==='tap',pour)
  if (g.eventId==='cold' && s.phase!=='idle' && (key==='basket' || key==='pot')) {
    steam(mid+18,125,f+2,true,3)
    steam(mid-6,124,f+1,true,2)
  }
  if (oil) fryer(mid,141,s,f,part)
  if (bun) skillet(mid,141,s,f,part,mist)
  if (s.phase==='idle') {
    const dishes={pan:['E','C'],basket:['B'],pot:['M'],fryer:['Y'],skillet:['J']}[key]
    const bw=(w-8)/dishes.length
    for (const [i,id] of dishes.entries()) {
      const left=x+5+bw*i
      tile(left,176,bw-2,34,paper,'#af592f')
      const small=compact && key==='pan'
      const cx=left+bw/2-1
      food(id,cx-(small?8:33),small?177:184)
      const name=small?recipes[id].short:{B:'蒸菜包',E:'摊鸡蛋饼',C:'煎葱油饼',M:'煮豆浆',Y:'油条下坯',J:'生煎排包'}[id]
      label(name,cx+(small?0:9),small?199:192,small?10:11)
    }
  } else if (s.phase==='heat') {
    const remain=s.end-g.tick
    let stage='加热中'
    if (key==='pan') stage=s.side===1?'第二面':part==='flipper'?'自动翻':'第一面'
    if (oil) stage=s.side===0?'初炸':part==='autoLift'?'自动捞':'复炸'
    if (bun) stage=s.side===1?'焖煎':part==='sealLid'?'自动淋':'煎底'
    if (part==='tap') stage='自动盛杯'
    tile(x+5,176,w-10,30,navy)
    label(recipes[s.dish].short+(w===96?' ':' · ')+stage+' '+Math.ceil(remain/hz)+'s',mid,186,10,cream)
    box(x+11,195,w-22,4,'#17232a')
    box(x+11,195,(w-22)*(1-remain/s.span),4,gold)
  } else if (flip || ready) {
    if ((!oil && !bun) || ready) tool(flip,x+21,127-f%3)
    tile(x+5,176,w-10,34,flip?orange:gold)
    const r=recipe(g.shop,s.dish)
    const action=bun?'揭盖':oil?'捞起':'收餐'
    label(flip?(bun?'淋水':oil?'抖筷':'翻面'):action+' '+r.short+' ×'+r.yield,mid,192,compact?11:12)
    if (flip && g.day===1 && !g.flipped) {
      cut(x+36,109,84,16,ink)
      label('点铲子翻面！',x+78,117,10,cream)
    }
  }
}
// 绘制台角、备餐盘与蓝皮账本。g 为店铺，f 为六帧时钟，sound 为声音开关，effects 为短动画列表。
function shelf(g,f,sound,effects) {
  box(0,214,width,56,ink)
  box(0,216,width,54,'#804633')
  drawCounterDecor(g,f,label)
  const stride=(288-decorWidth)/Object.keys(g.stock).length
  const compact=stride<48
  for (const [i,id] of Object.keys(g.stock).entries()) {
    let x=decorWidth+2+Math.round(i*stride),c='#e0a568'
    for (const e of effects) if (e.kind==='lack' && e.lack.includes(id)) {
      const step=Math.floor((g.tick-e.tick)/3)
      x+=step%2?2:-2
      c=step%2?red:'#ff9981'
    }
    const cx=x+Math.round(stride/2)-2
    tile(x,219,stride-4,47,c)
    const pad=compact?2:4
    cut(x+pad,223,stride-4-2*pad,36,paper)
    food(id,cx-(compact?15:17),227)
    label(g.stock[id],cx+(compact?8:9),235,compact?11:15,g.stock[id]?jade:'#957c65','num')
    label(recipes[id].short,cx,251,compact?9:10)
  }
  tile(288,217,191,51,'#325371',navy)
  for (let i=0;i<5;i++) cut(289,222+9*i,6,4,honey,1)
  label('第'+g.day+'天',314,229,9,cream)
  label(clock(g.tick/hz),353,229,12,gold,'num')
  box(298,237,72,1,'#7092a5')
  label('营业额',314,245,9,cream)
  label('食材费',314,257,9,cream)
  label(g.income,353,245,11,gold,'num')
  label(g.cost,353,257,11,cream,'num')
  for (const e of effects) if (e.kind==='serve' && g.tick-e.tick<21) glint(367,245,gold,3)
  audioButton(bookSound[0],true,sound.music,false)
  audioButton(bookSound[1],false,sound.effects,false)
  tile(...pause,paper)
  label('暂停',459,234,10)
  label('配方',459,248,9)
}
// 绘制营业全景。g 为店铺，f 为六帧时钟，sound 为音频状态，effects 为短动画列表，lined 为内衬选择。
function business(g,f,sound,effects,lined) {
  const phase=g.tick<46*hz?0:g.tick<86*hz?1:2
  storefront(g,f,phase,effects,lined)
  counter(104,phase===2)
  for (const [key,area] of Object.entries(stoves(g))) station(g,key,area,f,phase===2,effects)
  if (g.cameos.trophies.includes('sticker')) trophy('sticker',4,108)
  shelf(g,f,sound,effects)
}
// 过场与营业画面共用像素画笔和高清文字队列。
const art={sky,cloud,street,house,lamp,bamboo,tile,label}

// 在独立的透明顶层绘制横幅，弹窗打开时也能看见。canvas 为顶层画布，id 为荣誉编号，ms 为展示毫秒数。
export function renderHonor(canvas,id,ms) {
  const ctx=canvas.getContext('2d')
  const scale=canvas.width/width
  ctx.setTransform(scale,0,0,scale,0,0)
  ctx.clearRect(0,0,width,24)
  use(ctx)
  labels.length=0
  drawHonorBanner(art,id,ms)
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  for (const {str,x,y,size,c} of labels) {
    ctx.font='bold '+size+'px "Microsoft YaHei","PingFang SC",sans-serif'
    ctx.fillStyle=c
    ctx.fillText(str,x,y)
  }
}

// 后续营业日给旧票、骑手报价及窗台摆件留出位置。ctx 为最终画笔，g 为店铺，feedback 为引导和动效，time 为毫秒时钟。
function compactGoal(ctx,g,feedback,time) {
  const [x,w]=regularHint(g)?[206,148]:[126,228]
  ctx.save()
  ctx.scale(ctx.canvas.width/width,ctx.canvas.height/height)
  ctx.fillStyle='rgba(75,37,23,0.92)'
  ctx.fillRect(x,0,w,18)
  ctx.font='bold 10px "Microsoft YaHei","PingFang SC",sans-serif'
  ctx.fillStyle=paper
  ctx.fillText(nextGoalHint(g,feedback.tutorial,feedback.juice.combo,time),x+w/2,9,w-6)
  ctx.restore()
}

// 创建双分辨率渲染器。canvas 是页面显示画布，feedback 为引导与动效状态。
export function createRenderer(canvas,feedback) {
  const world=document.createElement('canvas')
  world.width=width
  world.height=height
  const ctx=world.getContext('2d'), out=canvas.getContext('2d')
  if (!ctx || !out) throw Error('无法创建游戏画布 2D 上下文')
  // 渲染当前画面。g 为店铺，sound 为音频，effects 为短动画，time 为毫秒时钟，lined 为内衬选择。
  // scene 为过场参数，kind 指定类型，act 为幕号，ms 为已过毫秒，progress 为开门比例，wave 为放波帧数。
  // 庙会和厨王赛通过 game 传入活动局，夜市通过 market 传入本局，notice 为操作反馈。
  return function draw(g,sound,effects,time,lined=false,scene=null) {
    use(ctx)
    labels.length=0
    if (scene?.kind==='rush') drawRush(scene.game,art,scene.notice)
    else if (scene?.kind==='night') drawNight(scene.market,art,scene.notice)
    else if (scene?.kind==='festival') {
      if (!g.festival?.enabled) throw Error('庙会未开启')
      drawFestival(scene.game,time,art)
    } else if (scene?.kind==='intro') drawIntro(scene.act,scene.ms,art)
    else if (scene?.kind==='sleep') drawSleep(scene.ms,art)
    else if (scene?.kind==='shutter') {
      const f=Math.floor(scene.ms*6/1000)
      business(g,f,sound,effects,lined)
      drawShutter(scene.progress,f,labels)
    } else if (scene?.kind==='miniGame' && g.miniGame) drawMiniGame(g.miniGame,time,art,scene.wave)
    else if (scene) throw Error('当前状态不可绘制过场 '+scene.kind)
    else if (g.miniGame) drawMiniGame(g.miniGame,time,art)
    else if (g.screen==='title') cover(g,Math.floor(time*6/1000),sound)
    else business(g,Math.floor(g.tick/10),sound,effects,lined)
    const scale=canvas.width/width
    out.imageSmoothingEnabled=false
    out.drawImage(world,0,0,canvas.width,canvas.height)
    out.textAlign='center'
    out.textBaseline='middle'
    const fonts={sans:'"Microsoft YaHei", "PingFang SC", sans-serif',sign:'"STZhongsong", "SimSun", serif',num:'Consolas, monospace'}
    for (const {str,x,y,size,c,face} of labels) {
      out.font='bold '+Math.round(size*scale)+'px '+fonts[face]
      out.fillStyle=c
      out.fillText(str,Math.round(x*scale),Math.round(y*scale))
    }
    if (!scene && !g.paused && (g.screen==='open' || g.screen==='title')) {
      if (g.day===1) drawTutorialOverlay(out,g,feedback.tutorial,feedback.juice.combo,time)
      else compactGoal(out,g,feedback,time)
      drawJuice(out,feedback.juice,time)
    }
  }
}
// 绘制第七夜的街景、灯笼、木匾和窗台合影。ctx 是合照画布的二维画笔。
function streetPhoto(ctx) {
  sky(82,'#4c466c','#ffba70')
  cloud(45,45,1,'#ffbd855c')
  cloud(162,51,2,'#ffd19780')
  box(0,82,288,16,'#ad6549')
  for (let i=0;i<3;i++) {
    const w=35+i*5, x=69-i*37
    for (const u of [x,288-x-w]) house(u,61-i*12,w,83+i*4,'#b46b4c',true)
  }
  for (const x of [12,276]) leaves(x,48,19)
  for (const x of [0,277]) {
    box(x,0,11,97,ink)
    box(x+2,0,7,97,'#854336')
    box(x+3,0,2,96,'#c06a3c')
  }
  for (const x of [32,256]) lamp(x,30,true)
  awning(false,1)
  for (const x of [95,191]) box(x,0,3,16,wood)
  tile(76,10,136,31,'#8d3028','#c9753d')
  for (const x of [89,199]) blossom(x,24)
  ctx.font='bold 17px "STZhongsong","SimSun",serif'
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  for (const [i,ch] of [...'晨光早点铺'].entries()) {
    ctx.fillStyle=ink
    ctx.fillText(ch,145+18*(i-2),26)
    ctx.fillStyle='#fff1bf'
    ctx.fillText(ch,144+18*(i-2),24)
  }
  for (const [x,y] of [[58,26],[67,52],[219,45],[234,21],[144,60]]) glint(x,y,cream,2)
  for (const [i,who] of [...'周唐岚许'].entries()) {
    const x=71+38*i, y=i===1?43:i===2?44:46
    oval(x+16,y+47,17,3,'#522b3980')
    guest(who,x,y,6,'serve')
  }
  counter(95,true)
  box(0,96,288,2,honey)
  for (const [x,w] of [[48,21],[239,14],[265,8]]) oval(x,101,w,3,'#58252e80')
  boat(32,81,2)
  calico(229,81)
  flower(265,101,0)
  glint(37,80,cream,2)
  glint(221,78,gold,2)
}

// 巷口消息的青伞、方孔铜钱和红心共用一圈透明边距。
const choiceIcons={
  steady:[
    '......kk......',
    '....kkkkkk....',
    '..kkhhggggkk..',
    '.khhgggggggjk.',
    '.khgggjggggjk.',
    'khgggjgggggjjk',
    'kggggjgggjjjjk',
    'kkkkkkkkkkkkkk',
    '......kw......',
    '......kw......',
    '...kk.kw......',
    '...kw.kw......',
    '...kwwwk......',
    '....kkk.......'
  ],
  bold:[
    '....kkkkkk....',
    '..kkhhyyyykk..',
    '.khhyyyyyyyok.',
    '.khyyyyyyyyok.',
    'khyyyooooyyyok',
    'khyyokkkkyyyok',
    'kyyyok..kyyyok',
    'kyyyok..kyyyok',
    'kyyyokkkkyyyok',
    'koyyyyyyyyyook',
    '.koyyyyyyyook.',
    '.koooooooowwk.',
    '..kkwwwwwwkk..',
    '....kkkkkk....'
  ],
  heart:[
    '..............',
    '..kkkk..kkkk..',
    '.krrrrkkrrrrk.',
    'krhhrrrrrrrrrk',
    'krhrrrrrrrrrsk',
    'krrrrrrrrrrrsk',
    'krrrrrrrrrrssk',
    '.krrrrrrrrssk.',
    '..krrrrrrssk..',
    '...krrrrssk...',
    '....krrssk....',
    '.....kssk.....',
    '......kk......',
    '..............'
  ]
}
const choiceColors={k:ink,h:cream,g:'#54b7a4',j:jade,w:wood,y:gold,o:orange,r:red,s:rust}

// 绘制手账或奇遇插图。canvas 为插图画布，id 为菜品、选项、合照、纸船、摆件或访客编号。
export function illustration(canvas,id) {
  const portrait=Object.hasOwn(visitors,id)
  canvas.width=portrait?34:id==='album'?288:16
  canvas.height=portrait?34:id==='album'?110:id==='boat'?10:16
  const ctx=canvas.getContext('2d')
  if (!ctx) throw Error('无法创建插图画布 '+id)
  use(ctx)
  if (id==='album') streetPhoto(ctx)
  else if (id==='boat') boat(0,0)
  else if (portrait) cameo(id,id==='dora'?16:13,id==='dora'?8:6,0)
  else if (Object.hasOwn(trophies,id)) trophy(id,0,0)
  else if (Object.hasOwn(choiceIcons,id)) stamp(1,1,choiceIcons[id],choiceColors)
  else if (Object.hasOwn(recipes,id)) food(id,0,0)
  else throw Error('插图编号无效 '+id)
}
