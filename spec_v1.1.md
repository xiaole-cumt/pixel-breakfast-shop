# v1.1.0 设计规范：老街装潢铺 DIY & 今日特供小黑板

## 1. 目标与边界
- 为玩家赚到的现钱提供极具满足感的个性化消费出口：在「🎨 老街装潢铺」购买并随心切换 **墙纸主题 / 屋檐挂饰 / 柜台摆件 / 今日特供黑板标语**，并在 480×270 主店面画布（标题页与营业中）实时呈现。
- **零回归铁律**：装潢消费与每日招财猫挂牌加成全部走 `finance.mjs` 独立账目（`cashAdjust` + 流水），绝不改动 `g.pages` 早点经营账与既有 96 项单测校准；兼容 v2–v10 旧档（无 `decor` 字段时自动补默认）。

## 2. 核心数据与接口（`src/core/decor.mjs`）
- `decorCatalog`：
  - `wall`（墙纸主题，必选其一）：
    - `classic`: `{slot:'wall', name:'暖木原色', price:0, desc:'老街青砖暖木本色'}`
    - `morning`: `{slot:'wall', name:'青瓷晨雾', price:18, desc:'淡青釉砖配米白台面'}`
    - `nostalgia`: `{slot:'wall', name:'八零花砖', price:26, desc:'墨绿格纹复古怀旧瓷砖'}`
    - `neon`: `{slot:'wall', name:'赛博霓虹', price:38, desc:'深靛夜墙与粉青霓虹灯带'}`
  - `hanging`（屋檐挂饰，默认 `none`）：
    - `none`: `{slot:'hanging', name:'留白屋檐', price:0, desc:'素雅原木屋檐'}`
    - `chime`: `{slot:'hanging', name:'和风木风铃', price:12, desc:'晨风拂过叮当轻响'}`
    - `luckyCat`: `{slot:'hanging', name:'招财猫灯牌', price:22, desc:'挂上后每日开摊首招财 +2 文'}`
    - `neonSign`: `{slot:'hanging', name:'早安霓虹牌', price:32, desc:'闪烁粉青像素手写灯牌'}`
  - `counter`（柜台摆件，独立于奇遇摆件位，默认 `none`）：
    - `none`: `{slot:'counter', name:'清空台角', price:0, desc:'保持柜台宽敞'}`
    - `bonsai`: `{slot:'counter', name:'迎客小盆栽', price:10, desc:'青翠多肉添晨气'}`
    - `radio`: `{slot:'counter', name:'红白收音机', price:16, desc:'随伴奏飘出复古音符'}`
    - `fishbowl`: `{slot:'counter', name:'玻璃金鱼缸', price:24, desc:'小红金鱼吐泡游弋'}`
- `slogans`（6 条免费黑板标语）：
  - `kpi`: `'现磨热浆，不卷 KPI'`
  - `tofu`: `'甜咸豆腐脑，概不引战'`
  - `light`: `'大古同款，喝了有光'`
  - `cat`: `'猫主子监工，童叟无欺'`
  - `crisp`: `'油条现炸，脆到隔壁'`
  - `lucky`: `'早起吃热乎，诸事皆顺'`
- `newDecor()` 返回 `{owned:['classic'], wall:'classic', hanging:'none', counter:'none', slogan:'kpi', bonusDay:null}`。
- `validateDecor(decor, day)`：严格校验所有字段、槽位合法性、`owned` 去重且均为合法编号、已装备项必须免费或已拥有、`bonusDay` 为 `null` 或 `1..day` 正整数；非法立即抛错。
- `buyDecor(g, id)`：校验编号与未重复购买，要求 `walletCash(g) >= item.price`（不扣存折），调用 `spendDecor(g, item.price)`（在 `finance.mjs` 中扣减 `cashAdjust` 并记入 `decor` 负向流水），加入 `owned` 并自动装备到对应 `slot`，发出 `decorPlace` 音效事件并 `syncHonors(g)`。
- `equipDecor(g, id)`：允许免费项或已拥有项随时切换，发出 `decorPlace` 音效事件。
- `setSlogan(g, id)`：切换黑板标语，校验合法性。
- `collectDecorBonus(g)`：每日开门营业（`act(g, 'open')`）时若 `g.decor.hanging==='luckyCat'` 且 `g.decor.bonusDay !== g.day`，通过 `creditReward(g, 'decorBonus', 2)` 发放每日招财 `+2` 文，设置 `bonusDay = g.day` 并同步荣誉（不影响早点营业账与老档测试）。

## 3. 音效与前端渲染（子单 1 负责音效，子单 2 负责前端与画布）
- `soundEngine.mjs` 新增 `decorPlace`：温暖木槌敲击 + 轻盈风铃三音（E6→G6→B6）。
- `src/render/decorSprites.mjs` 与 `renderer.mjs`：
  - 墙纸改变店铺后墙/瓷砖纹理与装饰灯带（仅在室内墙面层绘制，绝不遮挡菜品、客人、小票、蒸汽与交互按钮）。
  - 屋檐挂饰绘于铺子左上方屋檐区（风铃轻摆、招财猫摆手、霓虹牌闪烁）。
  - 柜台摆件绘于左台角或空位（不遮挡三花猫、纸船和奇遇三件摆件）。
  - 铺面小黑板文字或悬停提示展示当前标语。
- `src/render/decorView.mjs`：独立「🎨 装潢铺」弹窗，提供墙纸 / 屋檐挂饰 / 柜台摆件三栏商品卡（展示价格、状态、一键购买/装配）与 6 条特供黑板标语单选栏，并同步持久化 `game.decor`（含首日 `firstDecor` 与 `saveAccount()`）。
