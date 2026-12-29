# v1.2.0 设计规范：老街厨王争霸赛（60 秒极限挑战 & 好友高分榜）

## 1. 目标与边界
- 提供可反复冲榜、适合朋友晒分比拼的 **60 秒快节奏厨王挑战赛**（不消耗白天经营天数、不修改 `g.pages` 早点账本），随时可从标题页、收摊账本与老街装潢/手账旁进入。
- **零回归铁律**：所有既有 105 项单测零回归；兼容 v2–v11 旧档（缺 `rush` 自动补空）；奖金仅通过 `finance.mjs` `creditReward(g, 'rushPrize', amount)` 入账。

## 2. 核心引擎（`src/core/rush.mjs`）
- **四灶台与快手菜单**（`rushRecipes`）：
  - `B` 菜包：`{name:'菜包', station:'steamer', steps:[150], yield:2}`（2.5 秒蒸 2 份）
  - `M` 豆浆：`{name:'豆浆', station:'milk', steps:[120], yield:2}`（2 秒煮 2 份）
  - `E` 鸡蛋饼：`{name:'鸡蛋饼', station:'pan', steps:[90,90], yield:1, flip:true}`（1.5s 翻面 1.5s 得 1 份）
  - `Y` 油条：`{name:'油条', station:'fryer', steps:[90,90], yield:2, flip:true}`（1.5s 抖筷 1.5s 得 2 份）
  - 开局自带库存 `{B:1, M:1, E:1, Y:1}`，让玩家开赛立刻可出餐。
- **赛制与帧推进（60 Hz，总长 3600 帧 = 60 秒）**：
  - `createRush(seed)`：建立独立挑战状态（不消耗店铺事件种子），3 个评委席位（`slots[0..2]`），7 位评委轮番登场（`['周','许','岚','唐','shin','dora','ultra']`），开局立刻填满 2 位评委，之后空位每隔 45 帧自动补客（FEVER 时 30 帧），每单 1–2 样菜，耐心 18 秒（1080 帧；后期随已交付数略缩，最低 12 秒 = 720 帧）。
  - `advanceRush(m, frames)`：推进时钟、推进 4 个灶台加热进度（FEVER 期间每帧按 2 倍速计时）、到期熟品等待收餐或翻面、评委超时离开（`left++`，`combo=0`，退出 FEVER）、满 3600 帧自动结束（`phase='done'`，触发 `rushGong`）。
  - `rushAction(m, action, arg)`：
    - `cook`（`arg`: `'steamer'|'milk'|'pan'|'fryer'`）：空灶开始制作；待翻面时翻面/抖筷；熟了直接收餐入库存（单键操作，节奏爽快！）。
    - `deliver`（`arg`: `0|1|2` 席位索引）：检查库存足够则扣货交付，`served++`，`combo++`，更新 `maxCombo`。
      - 计分：基础分 `100 * order.dishes.length` + 极速分（剩余耐心 >= 一半得 `+50`）× 倍率 `1 + Math.min(2, Math.floor((combo - 1) / 3) * 0.25)` ×（FEVER 时 `2`），四舍五入取整加入 `score`。
      - 连击每满 5 的倍数（`combo > 0 && combo % 5 === 0`）触发/续杯 **8 秒（480 帧）「🔥 灶火沸腾 FEVER」**，发出 `feverStart` 音效。
    - `finish`：允许提前收锣结束进入 `phase='done'`。
- **五档段位与奖金（`rushRank(score)`）**：
  - `score >= 3500`: `{id:'legend', name:'传说光之厨神', prize:25}`
  - `score >= 2400`: `{id:'master', name:'金牌厨圣', prize:16}`
  - `score >= 1500`: `{id:'chef', name:'老街名厨', prize:10}`
  - `score >= 800`: `{id:'skilled', name:'街巷熟手', prize:6}`
  - 否则：`{id:'novice', name:'见习学徒', prize:3}`（0 分且 0 送达奖 0 文）
- **结算与本地前 5 高分榜（`g.rush`）**：
  - `newRush()` 返回 `{bestScore:0, bestCombo:0, plays:0, board:[]}`。
  - `validateRush(rush, day)`：严格校验结构、非负整数、`board` 长度 `<= 5` 且每条含 `{score, served, maxCombo, rank, day}`。
  - `settleRush(g, m)`：仅在 `m.phase==='done' && !m.settled` 时一次性结算；发放 `prize`（`>0` 时调 `creditReward(g, 'rushPrize', prize)`），更新 `bestScore`/`bestCombo`/`plays` 与前 5 `board`（按 `score` 降序，`maxCombo` 次之），返回 `{score, served, maxCombo, rank, prize, isNewBest}`并调用 `syncHonors(g)`。
  - `buildRushShareText(result)`：生成带段位、分数、连击与在线链接的微信挑战口令。

## 3. 音效与前端（子单 1 音效，子单 2 画布与交互）
- `soundEngine.mjs` 新增 `feverStart`（热烈的五声上升和弦琶音）和 `rushGong`（开赛/收锣清脆铜锣音）。
- `src/render/rushRenderer.mjs` + `main.mjs` + `layout.mjs` + `styles.css`：
  - 480×270 像素赛场：顶部红金厨王横幅（倒计时、当前分、连击×倍率、FEVER 进度条）、三位评委头像与点单小票、下方四个一键操作灶台（蒸笼/豆浆/饼铛/炸锅，清晰显示“开做/翻面/收餐”与库存数）、FEVER 时四周金色焰光边框。
  - 赛前/赛后弹窗展示本地 Top-5 厨王榜、段位勋章、一键「复制挑战口令」与「再来一局」。
