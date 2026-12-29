# 《晨光早点铺》v0.8.0「老街荣誉墙 & 随身音乐盒」规范（spec_v0.8.md）

本规范由中枢（Gemini 4 Neon）锁定，打通早点铺经营、奇遇彩蛋、棋牌茶室、老街钱庄与新春庙会的长线收集成就感，并丰富音乐与交互温度。
核心铁律：**100% 保持既有 61 项单元测试零回归，不篡改原有早点账本校准数字，向下兼容旧版存档**。

---

## 1. 老街荣誉墙（12 项成就勋章，`src/core/honors.mjs`）

在 `game` 上挂载 `g.honors`：
- `unlocked`: 已达成成就 ID 数组（去重、保序）
- `claimed`: 已领取铜钱赏金的成就 ID 数组（去重）
- `stats`: `{ servedTotal, doudizhuWins, mahjongWins, pets, festivalWins, maxWealth }`
- `catPetDay`: 上次撸三花猫领招财小费的营业日序号（`null` 或正整数，每天限领 1 次 `+2` 文，走 `finance.mjs` 独立流水，不改 `g.pages` 经营账）
- `track`: 随身音乐盒点播模式（`'auto' | 'morning' | 'festival' | 'teahouse' | 'night'`，默认 `'auto'`）

### 12 项荣誉清单（每项可一键领赏一次，赏金入 `walletCash`）
1. `first_bag`「第一袋热早饭」：累计送出 ≥ 1 单早饭（赏 5 文）
2. `paper_boat`「窗台旧纸船」：收到周伯折的旧报纸小船（赏 8 文）
3. `dining_open`「搬进长凳」：扩建沿墙堂食或双开间（赏 10 文）
4. `double_shop`「老街双开间」：扩建双开间大铺（赏 15 文）
5. `saver`「会过日子」：老街钱庄存折余额 ≥ 30 文（赏 8 文）
6. `rich_boss`「老街小财神」：现钱 + 存折总额 ≥ 150 文（赏 15 文）
7. `landlord_win`「斗地主高手」：在老街茶室赢下 ≥ 1 局斗地主（赏 8 文）
8. `mahjong_win`「老街雀神」：在老街茶室胡出 ≥ 1 局推倒胡麻将（赏 10 文）
9. `cameo_hero`「光与奇遇」：通关任意 1 个小新/蓝胖子/大古奇遇剧情（赏 10 文）
10. `cameo_all`「全员好朋友」：集齐 3 件奇遇纪念摆件（赏 20 文）
11. `nian_slayer`「年兽退散」：在过大年庙会击败年兽（赏 12 文）
12. `cat_friend`「猫主子认可」：累计抚摸柜台三花猫 ≥ 3 次（赏 6 文）

### 核心纯函数契约
- `newHonors()` / `validateHonors(h)`：初始化与严格校验（拒绝非法轨道、重复/未解锁却已领赏、负计数）。
- `syncHonors(g)`：按当前 `g` 状态扫描 12 项条件，自动把新达成的成就追加进 `g.honors.unlocked` 并返回本次新解锁 ID 列表（供前端弹暖金成就横幅 + 播放 `honorWin`）。
- `claimHonor(g, id)`：校验已解锁且未领取后，记入 `claimed` 并通过 `creditReward` 发放对应铜钱赏金（流水记录 `honor`）。
- `petCalico(g)`：抚摸三花猫，`stats.pets++`；若 `catPetDay !== g.day`，置 `catPetDay = g.day` 并入账 `+2` 文招财猫小费（流水记录 `catTip`），返回 `{ tipped: boolean, amount: number, newly: string[] }`。
- `setJukebox(g, track)`：校验并更新 `g.honors.track`。

---

## 2. 随身音乐盒 4 曲点播与新音效（`src/audio/soundEngine.mjs`）
- 新增 `setTrack(mode)`（支持 `'auto' | 'morning' | 'festival' | 'teahouse' | 'night'`）：
  - `'auto'`：过大年模式播 `festival`，其余播 `morning`（保持原行为完全一致）；
  - `'morning'`：92 BPM 晨光五声 Lo-fi 电钢；
  - `'festival'`：108 BPM 喜庆五声锣鼓贺岁；
  - `'teahouse'`：96 BPM 慵懒茶室五声爵士（切分木贝斯 + 柔和颤音长音电钢 + 轻刷鼓）；
  - `'night'`：78 BPM 老街夜话八音盒（清亮高音正弦钟琴 + 轻缓低音铺底）。
- 新增 2 种音效：
  - `meow`：三花猫软萌双段滑音喵呜（`680 → 980 → 740Hz` 轻柔三角/正弦混合）；
  - `honorWin`：荣誉解锁金光编钟上行五声琶音（`G5-A5-C6-D6-G6`）。

---

## 3. 前端交互与视觉（子单 2 落实）
- **标题页与暂停页**：新增「🏆 荣誉墙」按钮（有未领赏成就时带醒目红点/数字角标），弹窗分两栏清晰展示 12 项成就进度、像素徽章、一键「领取赏钱」按钮与顶部「🎵 随身音乐盒」4 曲+自动切换条！
- **撸猫互动**：在标题页三花猫位置与营业/茶室旁支持点击三花猫，弹出可爱像素爱心与「喵～招财进宝 +2 文！」气泡并播 `meow`。
- **成就解锁横幅**：任意时刻达成新成就时，顶部柔和滑出 2.8 秒暖金像素成就条（不打断做饭或打牌）。

---

## 4. 两子单拆分
- **子单 1**：`src/core/honors.mjs` + 接入 `engine.mjs`/`finance.mjs`/`serve.mjs` + `soundEngine.mjs` 4 曲与 2 音效 + `tests/v08.test.mjs`（保证 61 项旧测 + 新测全绿）。
- **子单 2**：`src/render/honorsView.mjs`（荣誉墙与音乐盒点播视图）+ 接入 `main.mjs`/`layout.mjs`/`renderer.mjs`/`styles.css`/`serve.mjs`（含撸猫热区与顶部成就横幅）。
