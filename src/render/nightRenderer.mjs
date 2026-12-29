import {box,cut,oval,line,glint,grain} from '../art/pixels.mjs'
import {gold,ink,paper,wood} from '../art/palette.mjs'
import {guest} from '../art/sprites.mjs'
import {cameo} from '../art/cameoSprites.mjs'
import {hz} from '../core/orders.mjs'
import {signed} from '../core/format.mjs'
import {nightGuests,nightRecipes} from '../core/nightMarket.mjs'
import {nightTickets,nightStoves,ladleArea,nightClose,nightAvailability} from './layout.mjs'

const midnight='#171832', indigo='#293154', mint='#84edc9', peach='#ffb1ba', cream='#fff7df'
const short={K:'烤串',W:'馄饨',TS:'甜豆花',TX:'咸豆花'}
const names={K:'炭火烤肉串',W:'紫菜小馄饨',TS:'桂花甜豆腐脑',TX:'卤汁咸豆腐脑'}

// 画夜幕、远处的楼窗和沿街瓦房。art 为共享画笔，f 为每秒十帧的动效时钟。
function street(art,f) {
  art.sky(112,'#101635','#766099')
  for (let i=0;i<104;i++) {
    const x=grain(i,480), y=grain(420+i,78)
    if ((f+i*7)%53<4) glint(x,y,cream,1)
    else box(x,y,1,1,i%3?'#d6dbff':'#ffcd89')
  }
  oval(133,23,16,16,'#fff3a51a')
  oval(133,23,11,11,'#ffedb4')
  oval(138,19,10,10,'#242852')
  art.cloud(101,36,1,'#706698')
  for (let i=0;i<24;i++) {
    const x=i*21,y=42+grain(620+i,34)
    box(x,y,20,110-y,'#25264a')
    for (let j=0;j<12;j++) {
      const c=grain(i*12+j,5)
      box(x+2+j%3*6,y+4+Math.floor(j/3)*7,3,4,c===0?'#efad73':c===1?'#7580b0':'#36395d')
    }
  }
  for (let i=0;i<8;i++) art.house(i*64-12,63+grain(i,18),62,113,'#52425e',i%3!==1)
  box(0,52,480,60,'#19163952')
  for (const x of [0,158,316,474]) {
    box(x,47,6,66,ink)
    box(x+1,48,2,66,'#ae5a41')
  }
  box(0,46,480,4,midnight)
  box(0,47,480,1,'#d49060')
  for (const [i,ch] of [...'深夜食堂'].entries()) {
    const x=174+44*i, y=21+Number((f+3*i)%20<10)
    box(x-1,0,2,45,'#ce6c45')
    oval(x,y,22,22,'#ff942621')
    cut(x-10,y-18,21,37,ink)
    box(x-8,y-17,17,35,gold)
    oval(x,y,18,15,'#902539')
    oval(x,y-1,16,14,'#f05a32')
    oval(x,y-1,13,14,'#ff953c')
    oval(x,y-1,10,13,'#ffca65')
    for (const dy of [-11,10]) box(x-12,y+dy,25,1,'#ef7d39')
    box(x-2,y+18,5,4,'#e34830')
    art.label(ch,x,y,17,'#802333','sign')
  }
}

// 绘制倒计时、营业流水与收摊牌。m 为夜市，art 为共享画笔。
function ledger(m,art) {
  const secs=Math.ceil((m.limit-m.tick)/hz)
  art.tile(5,5,99,37,indigo,'#ba825e')
  art.label('剩余',26,21,11,cream)
  art.label(secs+' 秒',69,21,16,secs>10?gold:'#ff8478')
  box(12,33,85,2,midnight)
  box(12,33,85*(1-m.tick/m.limit),2,secs>10?mint:'#ff8478')
  art.tile(331,5,79,38,indigo,'#ba825e')
  art.label('收入 '+m.income,370,16,11,cream)
  art.label('净赚 '+signed(m.income-m.cost),370,30,11,gold)
  const [x,y,w,h]=nightClose
  art.tile(x,y,w,h,'#9b3c39','#ffb859')
  art.label('收摊',x+w/2,y+18,13,cream)
}

// 绘制三位街坊的发型、表情及衣饰。id 为夜客编号，x、y 为头顶中心，f 为动画帧。
function neighbor(id,x,y,f) {
  const suit=id==='hiroshi', sweet=id==='south', old=id==='north'
  if (!suit && !sweet && !old) throw Error('未知夜客 '+id)
  const hair=old?'#aca3aa':sweet?'#5b3141':'#302339'
  const coat=suit?'#42557e':sweet?'#da536e':'#357775'
  y+=Math.floor(f/5)%2
  cut(x-16,y+24,33,21,midnight,4)
  cut(x-14,y+25,29,17,coat,3)
  if (suit) {
    for (let j=0;j<10;j++) box(x-9+j,y+26+j,19-2*j,1,cream)
    line(x-2,y+29,x+2,y+41,'#b53347',3)
    line(x-11,y+29,x-3,y+39,'#7994ae',2)
    box(x+7,y+35,6,2,paper)
  } else {
    cut(x-15,y+24,31,7,old?'#d76b32':peach)
    box(x+5,y+29,6,11,old?gold:'#f999ab')
    for (const j of [33,38]) box(x-2,y+j,3,2,gold)
  }
  cut(x-15,y+1,31,sweet?27:20,midnight,4)
  cut(x-14,y+2,29,sweet?24:17,hair,4)
  cut(x-12,y+7,25,20,ink,4)
  cut(x-11,y+8,23,18,'#ffc492',3)
  box(x-13,y+15,27,4,'#ffc492')
  if (sweet) {
    for (const dx of [-12,12]) {
      oval(x+dx,y+3,5,5,hair)
      glint(x+dx,y+6,gold,2)
      box(x+dx-1,y+8,3,13,hair)
    }
    for (let j=-9;j<10;j+=4) box(x+j,y+6,4,5,hair)
  } else if (suit) {
    for (let j=-12;j<=12;j+=6) cut(x+j-3,y-1+grain(j,3),8,9,hair)
    for (let j=-6;j<=7;j+=3) box(x+j,y+23,1,1,'#98564c')
  } else {
    cut(x-14,y,29,9,'#24465a')
    box(x-15,y+6,32,3,'#437482')
    cut(x-6,y+19,13,3,cream)
  }
  for (const dx of [-6,6]) {
    box(x+dx-2,y+12,5,suit?2:1,hair)
    box(x+dx-1,y+15,3,f%41===0?1:3,midnight)
    box(x+dx-2,y+18,5,1,'#ec876c')
    if (old) {
      box(x+dx-4,y+13,9,1,ink)
      box(x+dx-4,y+18,9,1,ink)
      for (const a of [-4,4]) box(x+dx+a,y+14,1,4,ink)
    }
  }
  box(x-2,y+21,5,1,ink)
}

// 对齐熟客与新街坊的脚底。id 为客人编号，x 为中心横坐标，f 为动画帧，served 表示已拿到餐。
function portrait(id,x,f,served) {
  oval(x,106,21,4,'#120f2dbb')
  if (id==='dagu' || id==='dora') cameo(id==='dagu'?'ultra':'dora',x,62,f,2,served)
  else if (id==='tang') guest('唐',x-15,57,f,served?'serve':'idle')
  else neighbor(id,x,61,f)
}

// 绘制票夹、菜名、可交付标记和耐心条。m 为本局，art 为画笔，f 为动画帧，notice 为有效反馈。
function tickets(m,art,f,notice) {
  for (const [i,[x,y]] of nightTickets.entries()) {
    const o=m.slots[i], cx=x+100
    if (o) {
      portrait(o.guest,x+24,f,false)
      const status=nightAvailability(m,o.dish), ready=status==='交付', wrong=status.startsWith('给')
      const left=o.expires-m.tick/hz
      art.tile(x+48,y+5,104,57,ready?'#fff3b7':paper,ready?gold:'#b36642')
      art.label(nightGuests[o.guest].name,cx,65,10,wood)
      art.label(nightRecipes[o.dish].name,cx,80,13,ink)
      const color=ready?'#176352':wrong?'#aa3036':'#765048'
      art.label(Math.ceil(left)+'秒 · '+status,cx,94,10,color)
      box(x+55,101,90,2,'#d2ac83')
      box(x+55,101,90*left/(o.expires-o.at),2,left<5?'#cf4234':'#32856b')
      if (ready) glint(x+53,79,gold,2+f%2)
    } else if (notice?.kind==='serve' && notice.order.slot===i) {
      const {guest,paid,tip,actual,dish}=notice.order
      portrait(guest,x+42,f,true)
      art.tile(x+67,65,75,29,midnight,gold)
      art.label('+'+paid+' 文',x+104,79,14,gold)
      if (tip) {
        for (const dx of [-21,0,20]) glint(x+42+dx,56+Math.abs(dx)/2+f%3,gold,3)
      } else if (actual!==dish) {
        for (let j=0;j<4;j++) box(x+48+j*3,60,2,8+j*2,midnight)
        art.label('！',x+17,71,22,cream)
      }
    }
    cut(cx-9,y-3,18,13,ink)
    cut(cx-7,y-2,14,10,'#bc784c')
    box(cx-5,y,10,2,gold)
  }
}

// 在柜沿显示近期反馈和操作提示，保留新票的完整热区。m 为本局，art 为画笔，notice 为有效反馈。
function speech(m,art,notice) {
  const latest=m.orders.at(-1)
  let text='点灶开火，做好再点收餐，最后点小票交付'
  if (latest.status==='waiting' && m.tick/hz-latest.at<3)
    text=nightGuests[latest.guest].name+' · '+nightGuests[latest.guest].line
  else if (m.stations.grill.phase==='flip') text='烤串翻面啦，点烤炉撒孜然！'
  else if (m.tick>10*hz) text='豆腐脑对味多赏 3 文，给反也能交付'
  let color=cream, fill=indigo
  if (notice) {
    const {kind,order}=notice
    if (kind==='serve') {
      text=order.line?order.line:'趁热吃！收到 '+order.paid+' 文'
      color=ink
      fill=order.actual===order.dish?'#ffe594':'#ffb7ab'
    } else if (kind==='lack') {
      text='还缺'+nightRecipes[order.dish].name+'，先点灶制作并收餐'
      color='#ffb7ab'
    } else if (kind==='leave') text=nightGuests[order.guest].name+' 等不及，先走了…'
  }
  cut(10,111,460,22,midnight)
  cut(12,112,456,20,fill)
  if (notice?.kind==='serve') {
    const x=nightTickets[notice.order.slot][0]+60
    for (let i=0;i<6;i++) box(x-i,107+i,2*i+1,1,fill)
  }
  art.label(text,240,122,11,color)
}

// 绘制一根炭烤肉串。x、y 为竹签左端，cooked 表示已经撒过孜然。
function skewer(x,y,cooked) {
  box(x,y,29,2,'#f8c580')
  for (let j=0;j<3;j++) {
    const u=x+5+j*6
    cut(u,y-3,6,7,'#742932',1)
    box(u+1,y-3,4,5,cooked?'#cf5729':'#f67c52')
    box(u+1,y-2,3,1,cooked?gold:'#ffd599')
    box(u+2,y+1,3,1,'#a3372b')
  }
}

// 画烤炉、翻面火星与落下的孜然。x 为炉心，s 为工序，tick 为夜市帧号。
function grill(x,s,tick) {
  const f=Math.floor(tick/4), hot=s.phase!=='idle'
  for (const dx of [-42,34]) box(x+dx,180,9,9,midnight)
  cut(x-58,150,116,35,midnight,4)
  cut(x-56,152,112,30,'#585068')
  box(x-52,155,104,19,'#742737')
  for (let i=0;i<26;i++) {
    const u=x-50+i%13*8, v=156+Math.floor(i/13)*9
    cut(u,v,8,8,['#a33c39','#ec5727','#ff9740'][grain(i+Math.floor(f/3),3)])
    box(u+1,v+1,5,3,'#602534')
  }
  for (let j=-48;j<=48;j+=8) line(x+j,152,x+j-4,173,'#30283a',2)
  box(x-55,175,110,2,'#a99493')
  for (let j=-4;j<=4;j++) box(x+j*11-3,179,7,2,hot?'#ff8834':midnight)
  if (hot) {
    for (const dx of [-39,2]) for (const y of [158,168]) skewer(x+dx,y,s.side===1)
    for (let i=0;i<13;i++) {
      const age=(f+7*i)%18
      box(x-48+grain(i,96)+age%3,156-age,1,age%3+1,i%2?gold:'#ff6239')
    }
    if (s.side===1 && s.phase==='heat') {
      const age=tick-(s.end-s.span)
      for (let i=0;i<54;i++) {
        const t=age-i%19
        if (t>=0 && t<26) box(x-39+grain(i,72),138+t,2,1,'#ffd76c')
      }
    }
  }
}

// 绘制锅口蒸汽。x 为锅心，f 为动效帧，active 表示是否正在烹煮。
function vapor(x,f,active) {
  for (let i=-1;i<=1;i++) for (let j=0;j<13;j++) {
    const y=(j+f+i*3+15)%15
    box(x+18*i+2*Math.sin((y+f+i)/3),151-y,active?4:2,1,y<9?'#fffbeaac':'#fffbea61')
  }
}

// 绘制汤锅、馄饨与紫菜。x 为锅心，s 为汤锅工序，f 为动效帧。
function soup(x,s,f) {
  const active=s.phase!=='idle'
  for (const dx of [-61,39]) cut(x+dx,159,23,10,midnight)
  oval(x,174,44,13,midnight)
  oval(x,174,42,10,'#ee6134')
  cut(x-46,155,93,27,midnight,4)
  cut(x-44,156,89,23,'#526481',3)
  box(x-35,161,8,15,'#92abc0')
  box(x-24,163,3,15,'#788ca6')
  box(x+27,163,9,15,'#35425e')
  oval(x,156,48,11,midnight)
  oval(x,156,46,9,'#c6d4da')
  oval(x,157,43,7,'#f9ce85')
  for (let j=0;j<14;j++) {
    const u=x+grain(j,70)-35, y=154+grain(112+j,7)
    if (j%2) box(u,y,4,2,'#474052')
    else oval(u,y,(j+f)%3,1,cream)
  }
  if (active) for (const dx of [-27,-10,7,24]) {
    const y=156+Math.round(Math.sin(f/2+dx)*3)
    oval(x+dx,y,6,4,'#cf834b')
    oval(x+dx,y-1,6,4,cream)
    box(x+dx-2,y-1,4,2,'#f6be79')
    box(x+dx+3,y+1,3,2,'#6c9344')
  }
  line(x+30,157,x+48,138,'#9ea5bc',3)
  oval(x+30,157,6,3,'#647694')
  vapor(x-4,f,active)
}

// 绘制木桶与两侧糖桂花、香菜卤汁勺。x 为桶心，s 为豆腐脑工序，f 为动效帧。
function tofu(x,s,f) {
  oval(x,179,45,9,ink)
  box(x-45,154,91,25,ink)
  for (let i=-5;i<=5;i++) box(x+8*i-3,154,7,27,i%2?'#b0663a':'#db8c4d')
  for (const y of [165,176]) {
    box(x-46,y,93,4,'#583540')
    box(x-46,y,93,1,'#fcb963')
  }
  oval(x,154,46,11,ink)
  oval(x,154,44,9,'#ecac63')
  oval(x,154,40,7,cream)
  for (let i=0;i<9;i++) oval(x-29+grain(i,57),152+grain(i+102,6),6,2,'#ffe5b2')
  for (const dir of [-1,1]) {
    const sweet=dir<0, u=x+dir*52, color=sweet?peach:'#f89b36'
    line(u,164,x+dir*68,142,ink,4)
    line(u,164,x+dir*68,142,color,2)
    oval(u,165,14,8,ink)
    oval(u,164,12,6,color)
    oval(u,164,10,4,sweet?'#fbe1b3':'#914424')
    for (let j=0;j<6;j++) box(u+grain(j,13)-7,161+grain(j+14,6),3,2,sweet?'#ed8536':'#92c551')
    if (s.dish===(sweet?'TS':'TX')) {
      oval(x,154,29,5,sweet?'#ffcea5':'#b66a38')
      for (let j=0;j<16;j++) box(x-23+grain(j,45),151+grain(j+82,6),3,2,sweet?'#ed8536':'#93c856')
    }
  }
  if (s.phase!=='idle') vapor(x,f,true)
}

// 绘制工位操作牌。art 为画笔，rect 为热区，text 为操作名，fill 为牌面颜色，color 为字色。
function plaque(art,rect,text,fill,color=ink) {
  const [x,y,w,h]=rect
  art.tile(x+2,y+h-35,w-4,34,fill,wood)
  art.label(text,x+w/2,y+h-19,12,color)
}

// 根据工序换牌并显示精确进度。m 为夜市，art 为共享画笔，f 为动效帧。
function kitchen(m,art,f) {
  for (const [key,rect] of Object.entries(nightStoves)) {
    const [x,y,w,h]=rect, cx=x+w/2, s=m.stations[key]
    cut(x,y,w,h,ink)
    cut(x+1,y+1,w-2,h-2,'#995038')
    for (let j=0;j<5;j++) box(x+2,y+2+j*11,w-4,10,j%2?'#764038':'#854636')
    oval(cx,183,65,7,'#4321369c')
    if (key==='grill') grill(cx,s,m.tick)
    if (key==='soup') soup(cx,s,f)
    if (key==='tofu') tofu(cx,s,f)
    if (s.phase==='idle') {
      if (key==='tofu') {
        plaque(art,ladleArea('TS'),'甜豆腐脑', '#ffd4dc')
        plaque(art,ladleArea('TX'),'咸豆腐脑', '#ffb759')
      } else {
        const dish=key==='grill'?'K':'W'
        plaque(art,rect,names[dish]+' · '+nightRecipes[dish].cost+' 文',paper)
      }
    } else if (s.phase==='heat') {
      const left=s.end-m.tick
      plaque(art,rect,short[s.dish]+' · '+Math.ceil(left/hz)+' 秒',indigo,cream)
      box(x+8,y+h-10,w-16,3,midnight)
      box(x+8,y+h-10,(w-16)*(1-left/s.span),3,mint)
    } else {
      const flip=s.phase==='flip'
      plaque(art,rect,flip?'撒孜然':'收餐 · '+short[s.dish],flip?gold:mint)
      for (const dx of [-55,55]) glint(cx+dx,206,cream,2+f%2)
    }
  }
}

// 画四格保温台，空格保留菜名和数量。m 为本局夜市，art 为共享画笔。
function shelf(m,art) {
  box(0,228,480,42,midnight)
  box(0,228,480,2,'#d48a53')
  art.label('保温台',28,249,12,gold,'sign')
  for (const [i,dish] of Object.keys(short).entries()) {
    const x=55+105*i, n=m.stock[dish]
    art.tile(x,233,102,34,n?'#286359':indigo,n?gold:'#936058')
    if (dish==='K') skewer(x+3,249,true)
    else {
      oval(x+17,252,12,6,'#87aaca')
      oval(x+17,249,14,6,cream)
      oval(x+17,248,12,4,{W:'#ffd28d',TS:peach,TX:'#b76229'}[dish])
      for (const dx of [-6,0,5]) box(x+16+dx,246+dx%3,4,3,dish==='TX'?'#8ebc51':cream)
    }
    art.label(short[dish]+' ×'+n,x+65,249,11,n?cream:'#d2cfdf')
  }
}

// 在 480×270 逻辑画布上绘制独立夜摊。m 为夜市，art 为共享画笔，notice 为最近的交付或缺货事件。
export function drawNight(m,art,notice) {
  const f=Math.floor(m.tick/6)
  const current=notice && m.tick-notice.tick<(notice.kind==='serve'?2.8:1.6)*hz?notice:null
  street(art,f)
  ledger(m,art)
  tickets(m,art,f,current)
  box(0,110,480,118,'#492633')
  speech(m,art,current)
  kitchen(m,art,f)
  shelf(m,art)
}
