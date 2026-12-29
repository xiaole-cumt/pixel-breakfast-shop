// 八小节和声从低音到高音排列，五声旋律按八分音符记录，空拍留白。
const chords=[[36,52,55,59],[33,48,52,55],[29,48,52,57],[31,47,50,52],
  [28,47,50,55],[33,48,52,55],[38,48,53,57,64],[31,47,50,52]]
const melody=[
  [76,0,79,81,0,79,0,72], [0,74,76,0,69,0,72,0],
  [69,0,72,0,76,0,74,72], [74,0,0,67,0,69,72,0],
  [76,79,0,0,81,0,79,76], [72,0,0,69,72,0,76,0],
  [74,0,69,72,0,74,76,0], [79,0,74,0,0,72,0,0]
]
// 贺岁曲用宫、商、角、徵、羽五音，末句留半拍接回鼓点。
const festivalMelody=[
  [72,76,79,0,81,79,76,74], [72,0,67,69,72,74,76,0],
  [79,79,81,84,81,0,79,76], [74,76,74,0,69,72,74,0],
  [76,0,79,81,84,81,79,0], [81,79,76,74,72,0,67,69],
  [72,74,76,79,81,84,81,79], [76,74,72,0,67,69,72,0]
]
const bpm={morning:92,festival:108,teahouse:96,night:78}
// 茶室的弱拍稍往后靠，留出木贝斯应答的空隙。
const teaMelody=[
  [0,67,0,72,0,0,69,0], [64,0,0,62,64,0,0,0],
  [0,69,0,72,0,76,0,0], [74,0,0,0,0,69,67,0],
  [0,64,67,0,0,74,0,0], [72,0,0,76,0,0,79,0],
  [0,76,0,72,74,0,0,69], [67,0,0,62,0,0,0,0]
]
// 夜话用高音区的短句与低音长音交错。
const nightMelody=[
  [84,0,0,88,86,0,0,0], [81,0,0,0,79,0,84,0],
  [88,0,0,91,0,88,0,0], [86,0,0,0,0,0,79,0],
  [83,0,0,86,91,0,0,0], [93,0,91,0,88,0,0,0],
  [86,0,0,81,84,0,88,0], [86,0,0,0,79,0,0,0]
]
// 将 MIDI 音高 n 转成赫兹。
function hz(n) { return 440*2**((n-69)/12) }

export class SoundEngine {
  // 准备独立的开关，首次点击前不创建音频设备。无参数。
  constructor() {
    this.music=true
    this.effects=true
    this.festival=false
    this.track='auto'
    this.ctx=null
    this.weather=null
    this.weatherSource=null
  }
  // 建立增益节点。to 是输出节点，value 是线性增益。
  bus(to,value) {
    const node=this.ctx.createGain()
    node.gain.value=value
    node.connect(to)
    return node
  }
  // 首次手势建立信号链与共享噪声，恢复时沿用原时钟。无参数。
  unlock() {
    if (!this.ctx) {
      const c=this.ctx=new AudioContext()
      this.bgm=this.bus(c.destination,this.music?0.14:0)
      this.fx=this.bus(c.destination,this.effects?0.36:0)
      this.ambient=this.bus(this.fx,1)
      this.piano=c.createBiquadFilter()
      this.piano.type='lowpass'
      this.piano.frequency.value=1400
      this.piano.connect(this.bgm)
      this.buffer=c.createBuffer(1,c.sampleRate*2,c.sampleRate)
      const samples=this.buffer.getChannelData(0)
      for (let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1
      this.oil=this.bus(this.ambient,0)
      const hiss=this.noiseSource(this.oil,2100,0.8)
      hiss.loop=true
      hiss.start()
      this.next=c.currentTime+0.05
      this.beat=0
      this.bird=c.currentTime+12+8*Math.random()
      this.bell=c.currentTime+14+8*Math.random()
    }
    return this.ctx.resume()
  }
  // 解析当前实播曲目，自动模式跟随庙会开关。无参数。
  get activeTrack() {
    if (this.track!=='auto') return this.track
    return this.festival?'festival':'morning'
  }
  // 仅在实播曲目变化时从首拍开始。previous 为切换前的实播曲目。
  restartTrack(previous) {
    if (!this.ctx || previous===this.activeTrack) return
    this.beat=0
    this.next=this.ctx.currentTime+0.05
  }
  // 选择点播模式，解锁前只记选择。mode 为自动模式或曲目编号。
  setTrack(mode) {
    if (typeof mode!=='string' || (mode!=='auto' && !Object.hasOwn(bpm,mode))) throw Error('音乐盒曲目无效')
    const previous=this.activeTrack
    this.track=mode
    this.restartTrack(previous)
  }
  // 切换过大年状态。on 为是否启用庙会，手动点播时保持乐句连续。
  setFestival(on) {
    if (typeof on!=='boolean') throw Error('贺岁音乐开关须为布尔值')
    const previous=this.activeTrack
    this.festival=on
    this.restartTrack(previous)
  }
  // 切换一条总线。key 为 music 或 effects。
  toggle(key) {
    if (!['music','effects'].includes(key)) throw Error('未知声音通道 '+key)
    this[key]=!this[key]
    // 标题页尚未解锁音频时只记录选择，首次建链时按开关设置增益。
    if (this.ctx===null) return
    const music=key==='music'
    if (!music && !this.effects) this.playWeather(null)
    const node=music?this.bgm:this.fx
    node.gain.setTargetAtTime(this[key]?(music?0.14:0.36):0,this.ctx.currentTime,0.005)
  }
  // 建立滤波噪声。out 为输出，freq 为频率，q 为品质因数，type 为滤波器类型。
  noiseSource(out,freq,q,type='bandpass') {
    const src=this.ctx.createBufferSource(), filter=this.ctx.createBiquadFilter()
    src.buffer=this.buffer
    filter.type=type
    filter.frequency.value=freq
    filter.Q.value=q
    src.connect(filter).connect(out)
    return src
  }
  // 切换营业底噪，暂停或静音即停止声源。kind 为雨声、寒风或空值。
  playWeather(kind) {
    if (this.weatherSource?.kind===kind || (!this.weatherSource && kind===null)) return
    if (this.weatherSource) {
      this.weatherSource.src.stop()
      this.weatherSource=null
    }
    if (kind===null) return
    if (kind!=='rain' && kind!=='cold') throw Error('未知天气音效 '+kind)
    const rain=kind==='rain'
    const out=this.bus(this.ambient,rain?0.048:0.095)
    const src=this.noiseSource(out,rain?1850:280,0.65,'lowpass')
    src.loop=true
    src.start()
    this.weatherSource={kind,src}
  }
  // 创建短音包络。out 为输出，t 为起点，len 为总时长，v 为峰值，attack 和 hold 为起音和保持秒数。
  envelope(out,t,len,v,attack,hold=0) {
    const amp=this.bus(out,0)
    amp.gain.setValueAtTime(0,t)
    amp.gain.linearRampToValueAtTime(v,t+attack)
    if (hold) amp.gain.linearRampToValueAtTime(v*0.75,t+attack+hold)
    amp.gain.exponentialRampToValueAtTime(0.00001,t+len)
    return amp
  }
  // 合成乐音或滑音。out 为输出，freq 为频率或滑音节点列，t 为起点，len 为时长，v 为音量，type 为波形，attack 和 hold 为起音和保持秒数。
  tone(out,freq,t,len,v,type='sine',attack=0.004,hold=0) {
    const osc=this.ctx.createOscillator()
    osc.type=type
    if (Array.isArray(freq)) {
      osc.frequency.setValueAtTime(freq[0],t)
      for (let i=1;i<freq.length;i++) osc.frequency.linearRampToValueAtTime(freq[i],t+i*len/(freq.length-1))
    } else osc.frequency.value=freq
    osc.connect(this.envelope(out,t,len,v,attack,hold))
    osc.start(t)
    osc.stop(t+len)
  }
  // 合成摩擦和刷鼓。out 为输出，t 为起点，freq 为中心频率，len 为时长，v 为音量，q 为带宽参数。
  noise(out,t,freq,len,v,q=0.8) {
    const src=this.noiseSource(this.envelope(out,t,len,v,len*0.16),freq,q)
    src.start(t,Math.random())
    src.stop(t+len)
  }
  // 演奏电钢音。n 是音高，t 是时间，v 是音量，len 是音长。
  key(n,t,v,len) {
    this.tone(this.piano,hz(n),t,len+0.38,v,'sine',0.018)
    this.tone(this.piano,hz(n)*2,t,len+0.38,v*0.16,'triangle',0.018)
  }
  // 排入贺岁拨弦、鼓点和小锣。t 为音频时间，bar 为小节号，beat 为节内八分音符序号。
  festivalBeat(t,bar,beat) {
    const note=festivalMelody[bar][beat], out=this.bgm
    if (note) {
      this.tone(out,hz(note),t,0.56,0.23,'triangle',0.002)
      this.tone(out,hz(note)*2,t,0.16,0.085)
    }
    if (beat===0 || beat===4 || beat===7) {
      this.tone(out,[165,82,65],t,0.24,beat===7?0.12:0.28)
      this.noise(out,t,720,0.065,0.14)
    }
    if (beat===2 || beat===6) this.noise(out,t,3600,0.095,0.13)
    if (beat===0 && bar%2===0) {
      for (const f of [540,811,1320]) this.tone(out,f,t,0.86,0.055)
    }
  }
  // 排入切分木贝斯、颤音电钢和刷鼓。t 为起点，bar 为小节号，beat 为节内八分音符序号。
  teahouseBeat(t,bar,beat) {
    const chord=chords[bar], note=teaMelody[bar][beat]
    if (beat%2) t+=0.052
    if (beat===0 || beat===3 || beat===6) {
      const bass=hz(chord[0]+(beat===3?7:0))
      this.tone(this.bgm,bass,t,1.05,0.32,'triangle',0.012)
      this.tone(this.bgm,bass*2,t,0.19,0.085)
    }
    if (beat===1 || beat===5)
      for (const n of chord.slice(1)) this.key(n,t,0.085,1.1)
    if (note) {
      const f=hz(note), vibrato=[f]
      // 每秒五次轻颤，基频上下浮动约四音分。
      for (let i=0;i<10;i++) vibrato.push(f*1.0025,f*0.9975)
      this.tone(this.piano,vibrato,t,2,0.21,'sine',0.03,0.18)
      this.tone(this.piano,f*2,t,0.48,0.055,'triangle',0.012)
    }
    if (beat===2 || beat===6) this.noise(this.bgm,t,2900,0.36,0.085,0.55)
    if (beat===7) this.noise(this.bgm,t,4300,0.15,0.045)
  }
  // 排入八音盒钟琴与低音铺底。t 为起点，bar 为小节号，beat 为节内八分音符序号。
  nightBeat(t,bar,beat) {
    const note=nightMelody[bar][beat]
    if (beat===0) {
      const bass=hz(chords[bar][0])
      this.tone(this.bgm,bass,t,3.6,0.21,'sine',0.32,0.85)
      this.tone(this.bgm,bass*2,t,3.1,0.075,'sine',0.45,0.6)
    }
    if (note) {
      this.tone(this.bgm,hz(note),t,2.3,0.16)
      this.tone(this.bgm,hz(note)*2.01,t,0.73,0.053)
      this.tone(this.bgm,hz(note)*3.98,t,0.17,0.025)
    }
  }
  // 排入八分音符。t 是音频时间，peak 表示早高峰。
  playBeat(t,peak) {
    const bar=Math.floor(this.beat/8)%8, beat=this.beat%8
    this.beat++
    switch (this.activeTrack) {
      case 'festival': return this.festivalBeat(t,bar,beat)
      case 'teahouse': return this.teahouseBeat(t,bar,beat)
      case 'night': return this.nightBeat(t,bar,beat)
    }
    const chord=chords[bar], note=melody[bar][beat]
    if (beat===0 || beat===4) {
      this.tone(this.bgm,hz(chord[0]),t,1.7,0.38,'sine',0.03)
      for (let i=1;i<chord.length;i++) this.key(chord[i],t+i*0.012,0.13,1.8)
    }
    if (note) this.key(note,t,0.29,0.66)
    if (beat%2 || peak) this.noise(this.bgm,t,3800,0.14,peak?0.13:0.07)
    if (beat===2 || beat===6) this.tone(this.bgm,[620,400],t,0.085,0.095,'triangle')
  }
  // 短窗口排程，避免累计定时器漂移。seconds 为营业秒数，frying 表示饼铛正在加热，open 为是否营业。
  update(seconds,frying,open) {
    if (!this.ctx || this.ctx.state!=='running') return
    const now=this.ctx.currentTime, peak=open && seconds>=46 && seconds<86
    this.next=Math.max(now,this.next)
    while (this.next<now+0.12) {
      this.playBeat(this.next,peak)
      this.next+=30/bpm[this.activeTrack]
    }
    if (this.peak!==peak) {
      this.peak=peak
      this.ambient.gain.setTargetAtTime(peak?0.501:1,now,0.05)
    }
    if (this.frying!==frying) {
      this.frying=frying
      this.oil.gain.setTargetAtTime(frying?0.055:0,now,0.025)
    }
    this.playWeather(open && this.effects?this.weather:null)
    if (!open) return
    if (now>=this.bird) {
      for (const d of [0,0.16]) this.tone(this.ambient,[2400,3300,2700],now+d,0.13,0.032,'sine',0.024)
      this.bird=now+12+8*Math.random()
    }
    if (now>=this.bell) {
      for (const d of [0,0.14]) for (const f of [2600,3900]) this.tone(this.ambient,f,now+d,0.46,0.026)
      this.bell=now+14+8*Math.random()
    }
  }
  // 播放单次状态转换提示。kind 为引擎事件名。
  cue(kind) {
    const t=this.ctx.currentTime,out=this.fx
    // 按顺序敲击各音。notes 为频率序列，gap 为间隔，len 为时长，v 为音量，delay 为延迟。
    const run=(notes,gap,len,v,delay=0)=>{
      for (const [i,f] of notes.entries()) this.tone(out,f,t+delay+i*gap,len,v)
    }
    switch (kind) {
      case 'feverStart':
        // 宫、商、角、徵、羽快速上行，让相邻音的余响叠在一起。
        return run([72,74,76,79,81].map(hz),0.065,0.56,0.25)
      case 'rushGong':
        // 短促的槌击叠上略微下滑的非整数倍泛音，留出清亮锣尾。
        this.noise(out,t,3400,0.045,0.32)
        for (const f of [438,661,927,1435,2083])
          this.tone(out,[f*1.035,f,f],t,1.15,0.16,'sine',0.002)
        return
      case 'recipeUnlock':
        // 揭盖时先冒一股蒸气，随后依次响起 C6、E6、G6、C7。
        this.noise(out,t,4200,0.18,0.24,0.65)
        return run([84,88,91,96].map(hz),0.075,0.62,0.2,0.065)
      case 'decorPlace':
        // 木槌触木后迅速降音，随后风铃依次响起 E6、G6、B6。
        this.noise(out,t,760,0.035,0.16,1.2)
        this.tone(out,[420,215],t,0.13,0.26,'triangle',0.002)
        return run([88,91,95].map(hz),0.095,0.92,0.15,0.075)
      case 'bambooShake':
        // 竹签擦过筒壁，来回四下轻重交替，最后落下一签，留一声清响。
        for (const [i,f] of [970,1240,1030,1320].entries()) {
          const at=t+i*0.105
          this.noise(out,at,3400,0.055,0.25,1.3)
          this.tone(out,f,at+0.012,0.075,i%2?0.18:0.25,'triangle',0.001)
        }
        return this.tone(out,2093,t+0.48,0.82,0.23,'sine',0.002)
      case 'meow':
        this.tone(out,[680,980,740],t,0.48,0.21,'sine',0.06,0.30)
        return this.tone(out,[680,980,740],t,0.48,0.055,'triangle',0.08,0.26)
      case 'honorWin': {
        const chimes=[79,81,84,86,91].map(hz)
        run(chimes,0.11,1.28,0.19)
        for (const [i,f] of chimes.entries()) this.tone(out,f*2.7,t+i*0.11,0.42,0.052)
        return
      }
      case 'firecracker':
        for (const d of [0,0.052,0.135]) {
          this.noise(out,t+d,3800,0.058,0.62)
          this.tone(out,[530,130],t+d,0.075,0.24,'triangle',0.001)
        }
        return
      case 'firework':
        this.tone(out,[480,1120,2450],t,0.42,0.2,'sine',0.3)
        this.tone(out,[175,58,43],t+0.42,0.62,0.46)
        this.noise(out,t+0.42,980,0.36,0.6)
        for (let i=0;i<7;i++) this.noise(out,t+0.51+i*0.046,5200-i*390,0.12,0.24)
        return
      case 'gong':
        this.noise(out,t,1500,0.12,0.35)
        for (const f of [217,323,454,711,1021])
          this.tone(out,[f*1.06,f,f],t,2.4,0.19,'sine',0.012)
        return
      case 'cardPlay':
        this.noise(out,t,3900,0.075,0.33)
        return this.noise(out,t+0.045,820,0.065,0.52)
      case 'bomb':
        this.tone(out,[136,48,34],t,0.78,0.62,'triangle')
        this.noise(out,t,420,0.41,0.58)
        return run([660,990,1320,1980],0.055,0.23,0.2,0.09)
      case 'mahjongTile':
        for (const d of [0,0.043]) {
          this.tone(out,1540,t+d,0.083,0.29,'triangle',0.001)
          this.tone(out,3110,t+d,0.115,0.16)
        }
        return
      case 'riddleWin':
        run([hz(76),hz(81)],0.18,0.94,0.27)
        return run([hz(76)*2.7,hz(81)*2.7],0.18,0.35,0.1)
      case 'pitchHit':
        this.noise(out,t,750,0.054,0.37)
        return run([1060,1680,2730],0,0.73,0.18,0.015)
      case 'shutterPull':
        this.noise(out,t,3100,0.09,0.27,1.5)
        return this.tone(out,[860,1530],t+0.014,0.105,0.16,'triangle')
      case 'shutterDown':
        for (let i=0;i<11;i++) {
          this.noise(out,t+i*0.095,1750-i*110,0.19,0.25)
          this.tone(out,[440-i*25,130],t+i*0.095,0.115,0.1,'triangle')
        }
        return this.tone(out,[145,48],t+1.04,0.16,0.34,'triangle')
      case 'lullaby':
        return run([76,72,74,67].map(hz),0.38,0.86,0.13)
      case 'henshin':
        this.tone(out,[240,880,3200],t,0.55,0.22,'triangle',0.26)
        return run([220,330,440,660],0,1.15,0.15,0.36)
      case 'timerBeep':
        return run([1040,780],0.135,0.17,0.26)
      case 'beam':
        this.tone(out,[1700,2450,130],t,0.88,0.23,'triangle',0.12)
        this.noise(out,t,980,0.95,0.48)
        for (let i=0;i<6;i++) this.noise(out,t+0.55+i*0.064,2200+i*490,0.18,0.35)
        return
      case 'block':
        this.noise(out,t,3600,0.07,0.38)
        return run([610,1450,2780],0,0.43,0.18)
      case 'copter':
        for (let i=0;i<6;i++) {
          this.tone(out,[145,205,152],t+i*0.07,0.105,0.13,'triangle',0.022)
          this.noise(out,t+i*0.07,560,0.085,0.11)
        }
        return
      case 'actionWave':
        for (let i=0;i<4;i++) this.tone(out,[300+i*220,640+i*320],t+i*0.065,0.23,0.2,'triangle')
        return
      case 'cameoUnlock':
        return run([72,79,83,86].map(hz),0.085,0.96,0.16)
      case 'rain': case 'cold':
        this.weather=kind
        return
      case 'eventCard':
        this.noise(out,t,1150,0.14,0.22)
        return this.noise(out,t+0.07,4100,0.085,0.24)
      case 'shutter':
        for (const d of [0,0.072]) {
          this.noise(out,t+d,3200,0.047,0.42,1.1)
          this.tone(out,[960,340],t+d,0.05,0.18,'triangle',0.001)
        }
        return
      case 'photo': return run([72,76,79,81,84,88].map(hz),0.14,1.32,0.21)
      case 'ring':
        for (const d of [0,0.15]) {
          this.tone(out,2400,t+d,0.52,0.17)
          this.tone(out,3600,t+d,0.31,0.09)
        }
        return
      case 'pack':
        this.noise(out,t,1300,0.16,0.34)
        this.noise(out,t+0.09,2300,0.14,0.27)
        return this.tone(out,[450,960],t+0.19,0.11,0.18,'triangle')
      case 'clapper':
        for (const d of [0,0.14]) {
          this.tone(out,780,t+d,0.12,0.32,'triangle',0.002)
          this.noise(out,t+d,1550,0.04,0.22,1.6)
        }
        return
      case 'steamSplash': return this.noise(out,t,3600,0.26,0.58,0.48)
      case 'starUp': return run([hz(79),hz(86)],0.12,0.55,0.22)
      case 'door':
        this.tone(out,[76,235],t,0.58,0.2,'triangle')
        for (let j=0;j<7;j++) this.noise(out,t+j*0.044,500+j*120,0.09,0.16)
        return run([523,659,784],0.025,1.25,0.18,0.23)
      case 'basketStart': case 'basketReady': return run([320,370],0.11,0.24,kind==='basketReady'?0.4:0.24)
      case 'panStart': return this.noise(out,t,4200,0.18,0.48)
      case 'sizzleGrill':
        // 油滴落炭时接连爆开，细碎的火星逐渐稀疏。
        for (const [i,delay] of [0,0.016,0.043,0.055,0.09,0.14,0.21].entries())
          this.noise(out,t+delay,4200+850*(i%3),0.036,0.44-i*0.04,1.3)
        return
      case 'brothLadle':
        // 两个气泡先后冒出，后一个更轻。
        this.tone(out,[260,420],t,0.15,0.22,'sine',0.016,0.065)
        return this.tone(out,[260,420],t+0.1,0.12,0.14,'sine',0.012,0.05)
      case 'fryerStart': return this.noise(out,t,2800,0.22,0.54)
      case 'chopsticks': return run([1680,1950],0.042,0.055,0.22)
      case 'fryerReady':
        this.noise(out,t,5600,0.075,0.23)
        return this.tone(out,1320,t,0.18,0.19)
      case 'saleTag':
        this.noise(out,t,1900,0.1,0.21)
        return this.noise(out,t+0.05,3700,0.12,0.15)
      case 'hammer':
        for (const d of [0,0.14]) {
          this.noise(out,t+d,820,0.05,0.32)
          this.tone(out,[390,210],t+d,0.11,0.27,'triangle')
        }
        return
      case 'potStart': return this.noise(out,t,720,0.32,0.29)
      case 'flip': case 'spatula': return run([1450,2180],0,0.09,0.19)
      case 'panReady': return run([720,1080],0.055,0.15,0.17)
      case 'potReady': return run([1120,2240],0,0.16,0.18)
      case 'collect': return run([659,784],0.08,0.28,0.21)
      case 'serve':
        this.noise(out,t,2600,0.17,0.31)
        return run([880,1319],0.09,0.45,0.19,0.09)
      case 'lack': return run([196,165],0.11,0.16,0.36)
      case 'sweep':
        for (const d of [0,0.42]) this.noise(out,t+d,900,0.22,0.41,0.67)
        return
      case 'leave': return run([330,262],0.13,0.43,0.18)
      case 'close':
        this.weather=null
        this.playWeather(null)
        return run([523,587,659,784,1047],0.115,0.9,0.2)
      case 'gift': return run([523,587,659,784,1047],0.115,0.9,0.2)
      default: throw Error('未知声音事件 '+kind)
    }
  }
}
