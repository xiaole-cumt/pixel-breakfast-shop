# v1.3.0 设计规范：老街秘方研发室 & 今日街坊点歌互动

## 1. 目标与边界
- 在「📒 老街手账」中扩展第 5 个标签页「🍳 秘方与点歌」：玩家可花费现钱研发并开关 **6 道老街秘制限定配方**（附带街坊搞笑试吃评语与每日首单口碑打赏），并响应每日 **街坊点歌请求**（切换指定 BGM 赚 `+2` 文感谢小费）。同时微调标题页 6 键并排宽度，消除「🎨 装潢铺」折行。
- **零回归铁律**：所有研发扣款与口碑/点歌打赏均走 `finance.mjs` 独立流水（`lab` / `secretTip` / `songTip`），不碰存折、不改 `g.pages` 早点账本；向下兼容 v2–v12 旧档；既有 116 项单测零回归。

## 2. 核心逻辑（`src/core/recipesLab.mjs`）
- **6 道老街秘制配方（`secretRecipes`）**：
  1. `truffleBao`: `{name:'黑松露菌菇鲜包', dish:'B', price:16, tip:2, taster:'小新', quote:'动感超人吃完都能多放三道光波！', desc:'每日首份菜包交付额外口碑赏 +2 文'}`
  2. `osmanthusMilk`: `{name:'桂花冰糖热豆浆', dish:'M', price:14, tip:2, taster:'阿岚', quote:'花市带回来的糖桂花，配热浆刚刚好。', desc:'每日首杯豆浆交付额外口碑赏 +2 文'}`
  3. `cheeseCrepe`: `{name:'流心芝士葱香饼', dish:'E', price:20, tip:3, taster:'蓝胖子', quote:'比铜锣烧还香，大雄再也不赖床了！', desc:'每日首张鸡蛋饼交付额外口碑赏 +3 文'}`
  4. `saltedYoutiao`: `{name:'椒盐脆脆老油条', dish:'Y', price:18, tip:3, taster:'周伯', quote:'咔嚓一声响半条街，外酥里嫩！', desc:'每日首份油条交付额外口碑赏 +3 文'}`
  5. `sparkLatte`: `{name:'光之厚乳豆奶', dish:'M', price:24, tip:3, taster:'大古', quote:'巡逻前喝一杯，彩色计时器都不闪红灯了！', desc:'每日首杯豆浆交付叠加光之赏 +3 文'}`
  6. `midnightSkewer`: `{name:'十三香秘制串料', dish:'night', price:22, tip:5, taster:'广志', quote:'这味儿比公司楼下居酒屋还带劲！', desc:'深夜宵夜摊盈利结账额外口碑赏 +5 文（每日首局）'}`
- **数据结构与校验**：
  - `newLab()` 返回 `{owned:[], active:[], tippedDay:null, tipped:[], songDay:null}`。
  - `validateLab(lab, day)`：严格校验 5 字段；`owned` 无重复且均在 `secretRecipes`；`active` 无重复且为 `owned` 子集；`tipped` 无重复且均在 `secretRecipes`（`tipped.length===0` 时 `tippedDay` 可为 `null` 或 `1..day`，非空时 `tippedDay` 必须为 `1..day`）；`songDay` 为 `null` 或 `1..day`。非法立即抛错。
- **核心操作**：
  - `researchRecipe(g, id)`：校验编号与未重复研发，调用 `spendLab(g, item.price)`（在 `finance.mjs` 中校验 `walletCash(g) >= amount`，扣 `cashAdjust` 并记 `lab` 流水，不动存折），加入 `owned` 与 `active`，发 `recipeUnlock` 音效并 `syncHonors(g)`。
  - `toggleRecipe(g, id)`：校验已拥有，切换 `active` 启用/停用状态。
  - `dailySongRequest(g)`：按 `g.seed` 与 `g.day` 确定性生成当日街坊点歌（不修改 `g.seed`），从 4 组经典搭配中选 1 组：
    - `{guest:'周伯', track:'teahouse', line:'清晨听段茶室悠闲小调，扫街都有劲儿。'}`
    - `{guest:'大古', track:'morning', line:'巡逻前听听晨光微风，心里最踏实。'}`
    - `{guest:'小新', track:'festival', line:'动感超人出场当然要放喜庆贺岁曲啦！'}`
    - `{guest:'蓝胖子', track:'night', line:'放首老街夜话吧，陪我慢慢吃铜锣烧和鸡蛋饼。'}`
  - `fulfillSongRequest(g)`：校验今日尚未领过点歌赏（`g.lab.songDay !== g.day`），将 `g.honors.track` 切换为 `req.track`，调用 `creditReward(g, 'songTip', 2)` 发放 `+2` 文感谢小费，记 `g.lab.songDay = g.day`，同步荣誉并返回 `{...req, tip:2}`。
  - `collectDishSecrets(g, dishes)`：在白天营业交付含 `dishes` 的订单成功后调用；若 `g.lab.tippedDay !== g.day` 先重置当天的 `tipped = []` 与 `tippedDay = g.day`；对每个 `active` 中且 `dish` 命中 `dishes`、且今日尚未在 `tipped` 中的秘方，调用 `creditReward(g, 'secretTip', item.tip)` 发放口碑赏并记入 `tipped`，同步荣誉并返回总打赏额。
  - `collectNightSecret(g)`：在 `settleNightMarket` 盈利入账（`net > 0`）后调用；若 `midnightSkewer` 已启用且今日未触发，发放 `creditReward(g, 'secretTip', 5)` 并记入 `tipped`。

## 3. 音效与前端（子单 1 音效，子单 2 视图与排版修复）
- `soundEngine.mjs` 新增 `recipeUnlock`：短促蒸气嘶嘶 + 明亮四音上升和弦（C6→E6→G6→C7）。
- `src/render/labView.mjs` + `honorsView.mjs`：手账增至 5 页（`荣誉与音乐盒 | 每日求签 | 晒战绩名片 | 街坊人物志 | 秘方与点歌`），展示今日街坊点歌卡片（一键「满足点歌 +2 文」）与 6 道秘制配方研发/开关卡及街坊试吃评语。
- `src/render/layout.mjs` / `styles.css`：优化标题页首排 6 个按钮的宽度与文字间距，确保「🎨 装潢铺」与「🔥 厨王赛」单行显示不折行。
