import {box,cut,glint,line,oval} from '../art/pixels.mjs'
import {gold,ink,navy,paper,wood} from '../art/palette.mjs'
import {guest,food,steam,tool} from '../art/sprites.mjs'
import {cameo} from '../art/cameoSprites.mjs'
import {visitors} from '../core/cameos.mjs'
import {hz,missing} from '../core/orders.mjs'
import {rushRecipes} from '../core/rush.mjs'
import {width,height,rushFinish,rushSeats,rushStoves,rushKeys,rushJudgeName,rushPrompt} from './layout.mjs'

const wine='#641e2b', red='#a82c29', amber='#ff9b36', light='#fff6ba', jade='#136055'
const stoveNames={steamer:'蒸笼',milk:'浆锅',pan:'饼铛',fryer:'炸锅'}

// 画红金记分牌，倍率按下一单可获得的分值显示。m 为赛局，art 为共享画笔。
function scoreboard(m,art) {
  const seconds=Math.ceil((m.limit-m.tick)/hz)
  const multiplier=(1+Math.min(2,Math.floor(m.combo/3)*0.25))*(m.fever?2:1)
  box(0,0,width,55,wine)
  box(0,5,width,44,red)
  for (const y of [4,49]) box(0,y,width,2,gold)
  for (const x of [87,147,219,298]) box(x,11,1,32,'#ea7650')
  art.label('老街厨王',46,19,16,light,'sign')
  art.label('争 霸 赛',46,37,12,gold,'sign')
  art.label(seconds+'秒',117,23,16,seconds<=10?'#ffffff':light)
  box(96,37,42,4,wine)
  box(96,37,42*(1-m.tick/m.limit),4,seconds<=10?'#ff9173':gold)
  art.label('得分',183,16,11,paper)
  art.label(String(m.score),183,34,18,light,'num')
  art.label(m.combo+' 连击',259,16,12,paper)
  art.label('×'+multiplier,259,34,16,light,'num')
  const progress=m.fever?m.fever/(8*hz):m.combo%5/5
  art.label(m.fever?'FEVER '+Math.ceil(m.fever/hz)+'秒':'FEVER '+m.combo%5+'/5',354,19,13,light)
  cut(307,30,94,10,wine)
  box(309,32,90*progress,6,gold)
  box(309,32,90*progress,2,light)
  if (!m.fever) for (let i=1;i<5;i++) box(309+i*18,32,1,6,wine)
  art.tile(...rushFinish,wine,gold)
  art.label('提前收锣',441,27,12,paper)
}

// 绘制一张点单票、评委及耐心刻度。m 为赛局，art 为画笔，i 为席号，f 为动画帧，event 为该席最近一次反馈。
function seat(m,art,i,f,event) {
  const [x,y,w,h]=rushSeats[i], order=m.slots[i]
  if (!order) {
    art.tile(x,y,w,h,wine,'#b55735')
    const served=event?.kind==='serve'
    const text=served?'+'+event.order.points+' 分':event?.kind==='leave'?'超时 · 断连':'评委入席中'
    art.label(text,x+w/2,y+39,served?19:13,served?gold:paper)
    return
  }
  const lack=missing(m,order), ready=!lack.length, left=order.expires-m.tick
  const warn=event?.kind==='lack' && m.tick-event.tick<hz/2
  const color=ready?gold:warn?'#ff7059':'#9f5840'
  cut(x,y,w,h,color,4)
  cut(x+3,y+3,w-6,h-6,ready?'#fff3bd':paper)
  cut(x+4,y+4,55,h-8,ready?'#f4bd60':'#deb48a')
  oval(x+31,y+55,22,4,'#69363566')
  if (Object.hasOwn(visitors,order.guest)) {
    cameo(order.guest,x+(order.guest==='shin'?23:31),y+13,f,2)
  } else guest(order.guest,x+16,y+8,f)
  art.label(rushJudgeName(order.guest),x+31,y+67,11,ink)
  if (ready) glint(x+6,y+7,light,2+f%2)
  for (const [j,dish] of order.dishes.entries()) {
    const cy=y+(order.dishes.length===1?26:16+j*20)
    food(dish,x+65,cy-8)
    art.label(rushRecipes[dish].name,x+111,cy,13,lack.includes(dish)?red:ink)
  }
  cut(x+64,y+47,78,18,ready?jade:warn?red:wood)
  art.label(Math.ceil(left/hz)+'秒 · '+(ready?'交付':'缺货'),x+103,y+56,11,paper)
  box(x+65,y+69,76,4,'#deb48a')
  box(x+65,y+69,76*left/order.patience,4,left<=4*hz?red:jade)
}

// 画竹笼、浆锅、饼铛和炸锅及对应工序。art 为画笔，x 为灶心，s 为工序，f 为动画帧。
function cookware(art,x,s,f) {
  const hot=s.phase!=='idle'
  oval(x,216,38,4,'#3c17277a')
  if (s.dish==='B') {
    art.bamboo(x,202,31,10)
    if (hot) for (const dx of [-16,1,-7]) food('B',x+dx,dx===-7?193:186)
    else art.bamboo(x,193,31,8)
  } else if (s.dish==='Y') {
    cut(x-39,194,79,23,navy)
    cut(x-35,196,71,14,'#b95b27')
    box(x-32,198,65,10,amber)
    if (hot) for (const dy of [198,204]) {
      cut(x-24,dy,46,5,wood)
      box(x-22,dy+1,42,3,s.step?gold:light)
    }
    if (s.phase==='flip') for (const dx of [0,8]) line(x-18+dx,201,x-32+dx,180,wood,3)
  } else if (s.dish==='M') {
    cut(x-37,195,75,7,navy)
    cut(x-28,192,57,25,navy,4)
    box(x-25,196,51,17,'#78a0a2')
    box(x-21,198,5,13,'#abd1c3')
    oval(x,192,28,6,ink)
    oval(x,192,25,4,hot?paper:navy)
    if (hot) for (let i=0;i<4;i++) oval(x-15+10*i,191-(i+f)%4,2,2,'#fffdf1')
  } else {
    line(x+16,204,x+41,194,navy,6)
    oval(x-5,206,32,11,ink)
    oval(x-5,203,30,10,navy)
    if (hot) {
      oval(x-5,202,25,8,s.step?amber:gold)
      for (let i=0;i<6;i++) box(x-22+i*6,199+i%3*2,3,2,jade)
    }
    if (s.phase==='flip') tool(true,x+18,198-f%3)
  }
  if (s.phase==='heat') steam(x,195,f,true,1)
}

// 绘制单灶的键位、库存、火候和动作。m 为赛局，art 为画笔，i 为灶位序号，f 为动画帧。
function stove(m,art,i,f) {
  const [x,y,w,h]=rushStoves[i], cx=x+w/2, key=rushKeys[i]
  const s=m.stations[key], recipe=rushRecipes[s.dish], active=s.phase==='flip' || s.phase==='ready'
  art.tile(x,y,w,h,'#bb603b',active?gold:wood)
  cut(x+4,y+4,w-8,21,wine)
  food(s.dish,x+8,y+6)
  art.label(recipe.name,cx-10,y+15,12,paper)
  art.label('存'+m.stock[s.dish],x+87,y+15,12,gold)
  cookware(art,cx,s,f)
  const progress=s.phase==='idle'?0:1-s.remaining/recipe.steps[s.step]
  box(x+8,222,w-16,5,ink)
  box(x+8,222,(w-16)*progress,5,active?light:gold)
  art.tile(x+5,230,w-10,26,active?gold:s.phase==='heat'?wine:jade,active?amber:wood)
  cut(x+10,234,16,16,ink)
  art.label(String(i+1),x+18,242,12,light,'num')
  const text=s.phase==='ready'?'收餐 +'+recipe.yield:stoveNames[key]+' '+rushPrompt(s)
  art.label(text,cx+9,242,12,active?ink:paper)
  if (active) glint(x+w-9,228,light,2+f%2)
}

// 用内外两层跳动的像素火舌围住赛场，避开按钮。f 为动画帧。
function flames(f) {
  for (const side of [0,1]) {
    for (let x=0;x<width;x+=4) {
      const h=3+(x/4+f)%5
      box(x,side?height-h:0,4,h,amber)
      box(x+1,side?height-h+2:0,2,h-2,light)
    }
    for (let y=0;y<height;y+=5) {
      const w=3+(y/5+f)%5
      box(side?width-w:0,y,w,5,gold)
      box(side?width-w+2:0,y+1,w-2,3,light)
    }
  }
}

// 在共享的 480×270 画布绘制厨王赛。m 为赛局，art 为画笔，notice 按席位保存交付、缺货和超时事件。
export function drawRush(m,art,notice) {
  const f=Math.floor(m.tick/6)
  box(0,0,width,height,ink)
  scoreboard(m,art)
  for (let i=0;i<rushSeats.length;i++) seat(m,art,i,f,notice[i])
  box(0,146,width,4,'#b55735')
  box(0,146,width,1,gold)
  for (let i=0;i<rushStoves.length;i++) stove(m,art,i,f)
  if (m.fever) flames(f)
}
