import {box,cut,oval,line,glint,grain} from '../art/pixels.mjs'
import {ink,paper,gold,orange} from '../art/palette.mjs'
import {guest} from '../art/sprites.mjs'
import {cameo} from '../art/cameoSprites.mjs'
import {nian,lantern,scarf,crackerString,cracker,gong,firework,bronzePot,bambooArrow,
  riddleLantern,envelope} from '../art/festivalSprites.mjs'
import {hz} from '../core/orders.mjs'

const night='#201c39', cinnabar='#e03935', jade='#67e4ca'
const colors=[gold,'#ff8072',jade,'#c399ff','#ff9ed6']

// 绘制灯火老街和错缝青砖。f 为动画帧，art 为共用画笔。
function courtyard(f,art) {
  art.sky(156,'#151937','#914456')
  for (let i=0;i<68;i++) {
    const x=grain(i,480), y=grain(i+81,112)+28
    if ((i+f)%31===0) glint(x,y,paper,1)
    else box(x,y,1,1,'#ffddb59a')
  }
  for (const r of [29,22,16]) oval(372,66,r,r,'#ffcf7520')
  oval(372,66,13,13,'#ffe19a')
  art.cloud(349,74,1,'#99556a')
  for (let i=0;i<16;i++) {
    const y=111+grain(i,24)
    box(i*31,y,32,156-y,'#382a48')
    box(i*31-2,y,36,3,night)
    for (let j=0;j<4;j++) box(i*31+4+6*j,y+8,3,5,j%3?'#ee9657':'#99546a')
  }
  for (let i=0;i<2;i++) {
    art.house(i?350:56,99,74,156,'#773c43',true)
    art.house(i?414:-6,73,72,156,'#9a4c3c',true)
    lantern(i?411:69,82,101,f,8)
  }
  box(0,156,480,114,'#352a43')
  for (let j=0;j<10;j++) {
    const y=157+j*12
    for (let i=-1;i<11;i++) {
      const x=i*48+(j%2)*24
      box(x,y,47,11,['#595169','#514b63','#4e485f'][grain(i+11*j,3)])
      box(x+2,y,43,1,'#75647a')
    }
  }
  for (let i=0;i<54;i++) box(grain(i,480),158+grain(i+55,106),3,2,i%3?cinnabar:gold)
}

// 绘制顶栏和三组数据。title、left、right 为中左右文案，art 为共用画笔。
function header(title,left,right,art) {
  box(0,0,480,29,night)
  box(0,27,480,2,'#a8453a')
  art.tile(158,2,164,28,'#932331',gold)
  art.label(title,240,15,15,paper,'sign')
  art.label(left,79,14,12,paper)
  art.label(right,401,14,12,gold)
}

// 绘制下方提示或结算红包。m 为本局，message 为提示或成绩，art 为共用画笔。
function banner(m,message,art) {
  cut(9,236,462,30,night,4)
  art.label(message,m.settled?191:240,251,12,paper)
  if (m.settled) {
    envelope(373,251)
    art.label('+'+m.amount+' 文',420,251,13,gold)
  }
}

// 绘制夜空中升空并绽放的礼花。x、y 为炸点，age 为经过帧，c 为烟花色，r 为半径。
function rocket(x,y,age,c,r) {
  if (age<6) {
    const v=156-(156-y)*age/6
    line(x,v,x,v+14,orange,2)
    glint(x,v,paper,2)
  } else if (age<22) firework(x,y,(age-6)/16,r,c)
}

// 绘制七位助威街坊。f 为动画帧，stunned 表示铜锣命中，won 表示胜利。
function supporters(f,stunned,won) {
  for (const [i,id] of ['周','许','岚','唐','shin','dora','ultra'].entries()) {
    const x=44+i*63, t=f+i*2, y=182-Math.round((won?7:3)*Math.abs(Math.sin(t*0.6)))
    oval(x,230,22,4,'#211b38aa')
    if (i<4) {
      guest(id,x-15,y,t,'serve')
      scarf(x,y+22+Math.floor(t/3)%2,1)
      if (id==='周') gong(x-12,y+29,stunned)
      if (id==='许') crackerString(x+17,y+18,2)
    } else {
      cameo(id,x,y+4,t,2,won)
      scarf(x,y+32+Math.floor(t/3)%2,2)
    }
  }
}

// 绘制年兽战。m 为年兽状态，f 为动画帧，art 为共用画笔。
function battle(m,f,art) {
  const won=m.hp===0, stunned=m.tick<m.stunUntil, charging=m.charging && !won
  const finale=won || (m.hp<100 && m.energy===0)
  for (let i=0;i<(finale?8:2);i++)
    rocket(finale?36+i*57:80+i*320,55+grain(i,45),(f+i*7)%32,colors[i%5],finale?38:22)
  const leap=m.tick%(3.5*hz)
  const dy=m.pounces && leap<12 && !stunned?Math.round(9*Math.sin(leap*Math.PI/12)):0
  nian(240,113+dy,f,charging,stunned || won)
  if (m.readyAt>m.tick) {
    const t=1-(m.readyAt-m.tick)/(0.6*hz)
    if (t<0.55) cracker(125+t*180,199-116*t-44*Math.sin(t*5.7),1)
    else firework(224,129,(t-0.55)/0.45,36,orange)
  }
  if (finale || charging) {
    for (let i=0;i<60;i++) {
      const x=grain(i,480), y=36+(grain(i+97,181)+f*4)%181
      if (Math.abs(x-240)>62) box(x,y,2,3,i%2?gold:cinnabar)
    }
  }
  supporters(f,stunned,won)
  header('年兽大作战','年兽  '+m.hp+' / 100','礼花  '+m.energy+'%',art)
  for (const [x,value,c] of [[13,m.hp,cinnabar],[335,m.energy,jade]]) {
    box(x,22,132,4,'#553346')
    box(x,22,Math.round(132*value/100),4,c)
  }
  cut(208,31,65,17,night)
  art.label(Math.ceil((m.limit-m.tick)/hz)+' 秒',240,40,11,gold)
  if (charging || stunned || won) {
    cut(306,114,97,23,charging?'#b7152d':night)
    art.label(won?'年兽退散':charging?'红光！敲锣':'震晕中',354,125,12,charging?paper:gold)
  }
  const tip=m.energy===100?'能量已满，齐放礼花！':charging?'快敲铜锣，打断扑击！':
    m.tick<m.readyAt?'炮仗冷却中':'扔炮仗攒能量，红光亮起时敲锣'
  banner(m,m.phase==='play'?tip:won?'年兽退散，老街迎春！':'时间到，年兽还有 '+m.hp+' 点体力',art)
}

// 绘制蜿蜒引线、已炸碎屑与三枚压轴礼花。m 为炮仗局，f 为动画帧，art 为共用画笔。
function firecrackers(m,f,art) {
  const age=m.lastLit===null?Infinity:(m.tick-m.lastLit)/hz
  for (let i=0;i<12;i++) {
    const x=42+i*36, y=114+Math.round(Math.sin(i*0.8)*18)
    if (i<11) line(x,y,x+36,114+18*Math.sin((i+1)*0.8),i<m.lit?'#583348':gold,3)
    if (i<m.lit) {
      for (let j=0;j<8;j++) box(x-14+grain(i*9+j,28),167+grain(i+j,46),4,2,cinnabar)
      if (i===m.lit-1 && age<0.45) firework(x,y+16,age/0.45,32,orange)
    } else {
      line(x,y,x,y+10,gold,2)
      cracker(x,y+22,2)
      if (i===m.lit) glint(x,y,paper,3+f%3)
    }
  }
  for (let i=0;i<3;i++) {
    const x=170+70*i
    if (m.lit>12+i) {
      const launch=m.lit===13+i && age<1.8 && m.phase==='play'
      rocket(x,77-i%2*9,launch?age*12:(f+8*i)%24,colors[i],39)
    } else {
      box(x-1,191,3,37,ink)
      cracker(x,199,2)
      for (let j=0;j<13;j++) box(x-j,176+j,j*2+1,1,j===12?gold:cinnabar)
      if (m.lit===12+i) glint(x+9,212,paper,3+f%3)
    }
  }
  header('放炮仗','已点 '+m.lit+' / 15','剩余 '+Math.ceil((m.limit-m.tick)/hz)+' 秒',art)
  art.tile(12,38,144,26,night)
  art.label('连击 '+m.combo+'    最佳 '+m.best,84,50,12,gold)
  const tip=age<0.2?'引信燃烧中':m.lit<12?'点燃大地红，接着点保持连击':'点燃压轴礼花！'
  banner(m,m.phase==='play'?tip:'点燃 '+m.lit+' 枚，最佳连击 '+m.best,art)
}

// 绘制投壶院落。m 为投壶局，art 为共用画笔。
function pitchPot(m,art) {
  const x=328,y=123
  for (let i=0;i<114;i++) {
    const w=92+i
    box(275-w,156+i,2*w,1,'#9e2838')
    for (const k of [-1,1]) box(275+k*(w-6),156+i,3,1,orange)
  }
  bronzePot(x,y)
  for (let i=0;i<m.hits;i++) bambooArrow(x-8+i*3,y,1.15+i*0.16)
  const a=m.arrow
  if (a) {
    const dx=x+100*a.aim-76, t=a.progress
    for (let i=0;i<t;i+=0.045) box(76+dx*i,163-40*i-328*i*(1-i),2,2,gold)
    bambooArrow(76+dx*t,163-40*t-82*a.height,Math.atan2(656*t-368,dx))
  } else if (m.phase==='play') bambooArrow(76,163,-0.85)
  for (let i=0;i<6;i++) {
    const u=104+31*i, points=m.shots[i]
    cut(u-12,177,25,21,night)
    art.label(points===undefined?'·':points? '+'+points:'失',u,188,12,points?gold:paper)
  }
  header('投壶','余箭 '+(6-m.shots.length-Number(!!a))+' / 6','得分 '+m.score+'   命中 '+m.hits,art)
  cut(75,204,330,26,night)
  for (const [w,c] of [[150,'#685772'],[45,jade],[15,cinnabar]]) box(240-w,212,w*2+1,10,c)
  const marker=240+150*m.aim
  box(marker-2,207,5,19,ink)
  box(marker-1,207,3,19,paper)
  if (a) glint(240+150*a.aim,217,gold,2)
  banner(m,m.phase==='done'?'六箭投毕，共得 '+m.score+' 分':'对准红心投箭   红心 2 分   青区 1 分',art)
}

// 绘制灯谜长廊。m 为灯谜局，f 为动画帧，art 为共用画笔。
function riddles(m,f,art) {
  const n=m.answers.length
  header('猜灯谜','已答 '+n+' / 5','点亮 '+m.correct+' 盏',art)
  box(0,30,480,6,ink)
  box(0,31,480,2,orange)
  for (const [i,q] of m.questions.entries()) {
    const x=56+92*i, y=82+Math.round(4*Math.sin(f*0.25+i))
    const lit=m.answers[i]===q.answer
    riddleLantern(x,y,lit,i===n,f)
    art.label(i<n?lit?'中':'失':i+1,x,y+38,11,lit?'#157361':ink)
  }
  if (m.phase==='done') {
    art.tile(89,159,302,55,'#922736',gold)
    art.label(m.correct===5?'五灯齐明，另奖五文！':'灯谜揭晓，答对 '+m.correct+' 题',240,185,16,paper,'sign')
    banner(m,'一盏花灯三文钱',art)
  } else {
    const q=m.questions[n]
    art.tile(16,150,448,109,'#ffedc4')
    art.label(q.clue,240,178,14,ink,'sign')
    for (const [i,option] of q.options.entries()) {
      const x=81+i*106
      art.tile(x-47,205,94,36,'#932331')
      art.label((i+1)+'  '+option,x,222,12,paper)
    }
  }
}

// 绘制独立庙会画布。m 为活动局，ms 为动画时钟毫秒数，art 为店铺共用画笔与文字队列。
export function drawFestival(m,ms,art) {
  const f=Math.floor(ms*12/1000)
  courtyard(f,art)
  switch (m.kind) {
    case 'nian_battle': battle(m,f,art); break
    case 'firecrackers': firecrackers(m,f,art); break
    case 'pitch_pot': pitchPot(m,art); break
    case 'lantern_riddles': riddles(m,f,art); break
    default: throw Error('未知庙会画布 '+m.kind)
  }
}
