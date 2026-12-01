# GUITAR ENGLISH 分阶段实施计划

这份文档回答：**怎么改、先改什么、每一步影响什么、怎么回滚。**

前置结论：现有 `index.html` 是一个 137 KB 的单文件应用，内容、状态、UI、账号全部耦合在一起。直接在这个文件里继续堆 900+ 条内容和四层掌握度，会变成不可维护的巨石。建议采用 **“经典版保留 + 新体系 beta 并行 + 逐步切换”** 的方式。

本文档只描述方案，不改现有代码。Phase 0 的审计产物已经生成；Phase 1 之后才动应用代码。

---

## 一、总体策略

### 1.1 三条底线

1. **旧进度不能丢。** `gtrEnglishV1` 原样保留，不覆盖、不删除；新体系写 `gtrEnglishV2`。
2. **旧页面不能坏。** `index.html` 在切换前保持可用；新体系放在 `v2/` 或 `beta.html`。
3. **每一步可回滚。** 每个 Phase 独立提交；出问题可以退回上一个 Phase，不需要“整体回滚”。

### 1.2 目录结构

```
guitar-english/
  index.html                 # 现有经典版，切换前基本不动
  logo.svg
  favicon.svg
  docs/
    00-audit.md
    01-curriculum.md
    02-implementation-plan.md
    audit/
      summary.json
      inventory.csv
  tools/
    audit.mjs                # 已存在：解析旧站内容
    validate-content.mjs     # 新增：校验新内容 JSON
  v2/
    index.html               # 新体系入口（beta）
    css/
      app.css
    js/
      app.js                 # 路由/页面
      store.js               # localStorage + 云同步
      migrate.js             # v1 -> v2
      srs.js                 # 四档调度
      speech.js              # TTS/ASR 封装
      assess.js              # 掌握度/测试评分
      ui/
        today.js
        module-a.js
        module-b.js
        module-c.js
        listening.js
        sentences.js
        report.js
        plan.js
    data/
      core.json              # 模块 A
      phrasal.json           # 模块 B
      phrases.json           # 模块 C
      listening.json         # 模块 D
      sentences.json         # 长难句
      plan.json              # 8 周计划
      legacy-v1.json         # 旧内容快照/映射（只读）
```

```mermaid
flowchart LR
  V1[gtrEnglishV1<br/>旧 localStorage] -->|只读备份| MIG[migrate.js]
  SNAP[legacy-v1.json<br/>旧内容快照] --> MIG
  MIG --> V2[gtrEnglishV2<br/>新状态]
  V2 --> SRS[srs.js<br/>双轨四档]
  V2 --> AS[assess.js<br/>掌握度证据]
  DATA[data/*.json<br/>A/B/C/D/S] --> UI[v2 UI]
  SRS --> UI
  AS --> UI
  UI -->|可选| CLOUD[en_v2_saves]
  V1 -.保留回滚.-> CLASSIC[index.html 经典版]
```

为什么不用构建工具：

- 现有站点是 GitHub Pages 静态托管，没有构建链。
- 新体系用原生 ES modules + JSON 就能跑，部署简单。
- 内容 JSON 可以单独校验、单独 diff、单独回滚。
- 如果以后要上 Vite/打包，再迁移也不迟。

为什么放 `v2/` 而不是直接改 `index.html`：

- 旧用户继续用经典版，不受影响。
- 新体系可以在 `?beta=1` 或隐藏入口测试。
- 迁移失败不会污染旧数据。
- 最终切换时只需改一个入口链接/重定向。

---

## 二、数据 schema v2

### 2.1 内容条目

所有模块共用基础字段：

```json
{
  "id": "a-neck",
  "module": "A",
  "type": "term",
  "level": 1,
  "tags": ["anatomy"],
  "related": ["a-fretboard", "a-thumb"],
  "createdAt": "2026-12-01",
  "version": 1
}
```

模块 A：

```json
{
  "id": "a-neck",
  "module": "A",
  "type": "term",
  "term": "neck",
  "ipa": "/nɛk/",
  "pos": "n.",
  "zh": "琴颈",
  "example": "Keep your thumb behind the neck when you play barre chords.",
  "collocation": "the back of the neck",
  "level": 1
}
```

模块 B：

```json
{
  "id": "b-dial-in",
  "module": "B",
  "type": "phrasal",
  "phrase": "dial in",
  "zh": "调出（理想音色/参数）",
  "context": "Teacher: Take a minute to dial in a clean tone before we start.",
  "synonym": "fine-tune / set",
  "contrast": "dial back = 调低；turn up = 调大音量",
  "example": "Dial in a warm tone with the gain at nine o'clock.",
  "level": 2
}
```

模块 C：

```json
{
  "id": "c-now-try-metronome",
  "module": "C",
  "type": "lesson_phrase",
  "phrase": "Now try it with the metronome.",
  "function": "instruction",
  "scene": "学生看完示范后，老师让其独立尝试",
  "register": "neutral",
  "variants": ["Now give it a go with the metronome."],
  "zh": "现在跟着节拍器试一下。",
  "blank": "Now ____ it with the metronome.",
  "level": 1
}
```

模块 D：

```json
{
  "id": "d-03",
  "module": "D",
  "type": "listening",
  "title": "Why your barre chords buzz",
  "level": 1,
  "accent": "US",
  "wpm": 110,
  "duration": "0:42",
  "transcript": "…",
  "keywords": ["barre", "fret", "thumb", "pressure"],
  "gist_question": "What is the teacher's main point?",
  "detail_questions": ["Where should the thumb be?", "What causes the buzz?"],
  "inference_question": "What will the teacher probably ask the student to do next?",
  "shadow_chunks": ["keep your thumb behind the neck"],
  "retell_prompt": "用英语说出老师提到的三个要点。",
  "output_task": "录一段 60 秒：描述你按横按和弦时遇到的问题。"
}
```

长难句：

```json
{
  "id": "s2-012",
  "module": "S",
  "type": "sentence",
  "text": "If your chords sound muddy, check whether your fingers are touching the neighboring strings.",
  "zh": "如果你的和弦听起来浑浊，检查手指是否碰到了相邻的弦。",
  "stage": 2,
  "grammar": "if 条件句 + whether 宾语从句；主句用祈使句",
  "pronunciation": "sound muddy 连读；重音在 chords、muddy、fingers、neighboring",
  "related": ["a-muddy", "a-neighboring", "c-check"],
  "simplified": "Your chords sound muddy. Check your fingers. Are they touching other strings?",
  "level": 2
}
```

### 2.2 用户状态

```json
{
  "schemaVersion": 2,
  "createdAt": "2026-12-01T09:00:00+08:00",
  "updatedAt": "2026-12-01T10:00:00+08:00",
  "migratedFrom": "gtrEnglishV1",
  "settings": {
    "track": "8w_full",
    "dailyNewA": 18,
    "dailyNewB": 11,
    "dailyNewC": 6,
    "dailyNewS": 4,
    "reviewCap": 120,
    "rate": 0.9,
    "ttsVoice": "en-US"
  },
  "items": {
    "a-neck": {
      "recognition": {
        "stage": 3,
        "ease": 2.3,
        "interval": 7,
        "due": "2026-12-08",
        "lapses": 0,
        "lastGrade": 2
      },
      "production": {
        "stage": 1,
        "ease": 2.1,
        "interval": 3,
        "due": "2026-12-04",
        "lapses": 1,
        "lastGrade": 1
      },
      "mastery": 2,
      "evidence": [
        {
          "type": "production",
          "level": 2,
          "date": "2026-12-04",
          "score": 2,
          "source": "cloze"
        }
      ],
      "legacy": {
        "s": 3,
        "t": 1790000000000
      }
    }
  },
  "sessions": [
    {
      "date": "2026-12-01",
      "module": "A",
      "newCount": 18,
      "reviewCount": 102,
      "correct": 96,
      "minutes": 22
    }
  ],
  "errors": [
    {
      "tag": "preposition",
      "itemId": "b-plug-into",
      "count": 3,
      "lastSeen": "2026-12-01"
    }
  ],
  "plan": {
    "start": "2026-12-01",
    "week": 1,
    "track": "8w_full",
    "tests": {
      "placement": null,
      "stage1": null,
      "stage2": null,
      "stage3": null,
      "final": null
    }
  }
}
```

设计要点：

- `items` 用稳定 ID，不用数组下标。
- 识别轨和产出轨分开。
- `mastery` 是 0–4 的汇总，但由 `evidence` 推导，不手工设置。
- `legacy` 保留旧状态，便于审计和回滚。
- `sessions` 存每日汇总，不存每张卡的流水，控制体积。
- `errors` 存错误标签，不存全文。
- `plan.tests` 存测试结果，不存题目。

### 2.3 版本与兼容

- 内容文件带 `version` 字段；用户状态带 `schemaVersion: 2`。
- 新版本只做“加法”迁移：字段可以新增，不轻易删除。
- 每次启动检查 `schemaVersion`；低于当前版本时运行迁移链。
- 迁移函数必须是纯函数：输入 v1 对象 + 映射表，输出 v2 对象，不直接写 localStorage。

---

## 三、v1 → v2 迁移方案

这是整个计划风险最高的部分。目标：**不丢任何旧进度，不虚报任何掌握度。**

### 3.1 先冻结旧数据

在 `v2/data/legacy-v1.json` 中保存：

- 旧 `S` 数组的完整快照（115 句，按原顺序）
- 旧词库的完整快照（1481 条，按原数组和顺序）
- 每条的 `legacyIndex` / `legacyKey`
- 快照的 SHA-256

这份快照只读。以后无论新内容怎么排，旧进度都能通过“旧文本/旧词形”找到对应条目，而不是靠下标。

### 3.2 句子映射

旧 `D.box` 的 key 是 `S` 数组下标，value 是 `{b, due}`。

迁移步骤：

1. 遍历旧 `S` 快照，得到 `index -> {text, zh}`。
2. 用文本归一化（小写、去标点、压缩空格）在新 `sentences.json` 中查找同文本。
3. 找到：`oldIndex -> newId`。
4. 找不到：创建一条 `legacy-s-{index}` 的“遗留句”，保留原文、中文、`stage:1`，标记 `retired: true`，只进入复习，不进入新学。
5. 把旧 `b` 映射到新 `stage`：
   - `b=0` → `stage=0`
   - `b=1` → `stage=1`
   - `b=2` → `stage=2`
   - `b=3` → `stage=3`
   - `b=4` → `stage=4`
   - `b=5` → `stage=5`
6. `due` 原样保留；如果 `due` 已过期，进入复习队列。
7. 旧句子没有产出证据，`mastery` 最高只给 2（理解层），不给 3。

这样即使新句库只有 200 句、旧句库 115 句对不上，也不会丢进度。

### 3.3 单词映射

旧 `D.W` 的 key 是 `kk(x) = x.w.toLowerCase()`，value 是 `{s, t}`。

迁移步骤：

1. 遍历旧词库快照，得到 `lowercased term -> {w, z, source}`。
2. 构建新内容索引：
   - 模块 A：`norm(term) -> id`
   - 模块 B：`norm(phrase) -> id`
   - 模块 C/S：`norm(text) -> id`
3. 按以下优先级匹配：
   - 精确词形 + 精确中文义项
   - 精确词形（中文不同，取主义项，标记 `ambiguous`）
   - 归一化词形（连字符/空格/大小写）
   - 找不到：创建 `legacy-w-{hash}` 遗留词条，保留原文/中文，标记 `needs_enrichment: true`
4. 旧 `s` 映射到新识别轨 `stage = min(7, s)`：
   - `s=0` → 刚学
   - `s=1..7` → 对应阶段
   - `s>=8` → `stage=7`，`due=+60d`，`mastery=1`（只算识别，不算掌握）
   - `t=Infinity`（旧 `s>=9`）→ 识别轨 `stage=7`，`due=+60d`，`mastery=1`
5. 产出轨一律从 `stage=0` 开始，无证据。
6. 旧 `goal=50` 不直接沿用：
   - 保存 `legacyGoal: 50`
   - 新 `settings.dailyNewA` 默认 18
   - 首次进入新体系时显示迁移提示：“旧目标是 50 词/天，新体系建议 18 词/天；你可以在设置里改回，但不建议。”
7. 旧 `custom` 导入词：
   - 尝试匹配新内容
   - 匹配不到就创建 `legacy-w-custom-{hash}`，标记 `needs_enrichment`
   - 保留在复习队列，不进入新学

### 3.4 同形异义词

`pull off` 是典型案例：

- 旧 key 只有 `pull off`，无法区分“勾弦”和“成功做到”。
- 迁移时按旧中文匹配：
  - `z="勾弦"` → 模块 A 的 `a-pull-off`（勾弦）
  - `z="成功做到"` → 模块 B 的 `b-pull-off`（成功做到）
- 旧状态只能给其中一条；另一条标记 `legacyAmbiguous: true`，不继承掌握度。
- UI 提示：“旧记录无法区分这两个义项，已把进度归到‘勾弦’，‘成功做到’从识别层重新开始。”

不要偷偷把一份进度复制给两个义项，那会虚报掌握。

### 3.5 其他状态

| 旧字段 | 新字段 | 处理 |
|---|---|---|
| `start` | `plan.start` | 原样保留 |
| `hist` | `sessions` | 按日期转换；`n/ok` 保留 |
| `wh` | `sessions` + 每日新词统计 | 合并；`n/r` 保留 |
| `rate` | `settings.rate` | 原样保留 |
| `box` | `items[*].recognition/production` | 按 3.2 映射 |
| `W` | `items[*].recognition` | 按 3.3 映射 |
| `custom` | `items[*]` legacy | 按 3.3 映射 |
| `goal` | `settings` + `legacyGoal` | 不直接沿用 50 |

### 3.6 迁移安全

- 迁移前自动导出 `gtrEnglishV1` 到 `gtrEnglishV1.backup.{timestamp}`。
- 迁移是“读旧写新”，旧 key 永不修改。
- 迁移失败：捕获异常，保留旧 key，显示“迁移失败，经典版仍可用”，不阻塞用户。
- 迁移完成后显示报告：
  - 迁移了多少句/词
  - 多少条找不到对应（进入遗留库）
  - 多少条多义冲突
  - 旧“掌握”中有多少只算识别层
- 提供“重新迁移”按钮（会清空 v2，但不动 v1）。
- 提供“导出 v2 JSON”和“导入 v2 JSON”。

### 3.7 云同步迁移

第一版 v2 **不直接复用** `en_saves`，避免污染旧数据：

- 新集合：`en_v2_saves`、`en_v2_progress`
- 旧集合保持不变
- v2 稳定后再考虑合并/迁移
- 云同步按 `updatedAt` 做条目级合并：
  - 同一 `itemId`，取 `updatedAt` 更新的状态
  - `sessions` 按日期合并，取较大值/并集
  - `errors` 按 tag 累加，取最近时间
  - 冲突时保留两份，标记 `conflict: true`，让用户选择
- 不做“整包覆盖”。
- 好友榜改用 `masteryCount`（Level 3+）和 `productionCount`，不再按“已学单词数”。

---

## 四、核心引擎设计

### 4.1 `srs.js`

职责：纯函数，输入条目状态 + 评分 + 当前时间，输出新状态。

```js
// 评分：0=Again, 1=Hard, 2=Good, 3=Easy
export function schedule(state, grade, now = Date.now(), track = "recognition") {
  // 返回 { stage, ease, interval, due, lapses, lastGrade }
}
```

规则：

- `Again`: `stage=max(0,stage-1)`，`due=now+10min`，`ease=max(1.3,ease-0.2)`，`lapses++`
- `Hard`: `interval=max(1, interval*1.2)`，`due=now+interval`，`ease=max(1.3,ease-0.15)`
- `Good`: `stage=min(7,stage+1)`，`interval=base[stage]*ease/2.3`，`due=now+interval`
- `Easy`: `stage=min(7,stage+1)`，`interval=base[stage]*ease/2.3*1.3`，`ease=min(2.8,ease+0.15)`
- `base = [0,1,3,7,14,30,60,120]` 天
- 产出轨：`interval *= 0.8`，但不能小于 1 天（Again 的 10 分钟除外）

边界：

- `stage=0` + Good → 1 天
- `stage=7` → 上限 120 天，不无限增长
- 时钟回拨/时区变化：用本地日期字符串比较，不直接用 UTC 差值；避免跨时区丢到期
- 同一条目同一天最多出现 2 次（Again 除外），防止刷

### 4.2 `store.js`

职责：持久化、迁移、导入导出、云同步。

```js
export const V1_KEY = "gtrEnglishV1";
export const V2_KEY = "gtrEnglishV2";

export function loadV2() {}
export function saveV2(state) {}
export function migrateV1(v1, mapping) {}
export function exportJson(state) {}
export function importJson(text) {}
export function backupV1() {}
```

要求：

- `saveV2` 防抖 300ms，避免每张卡写一次。
- 写入失败（配额满/隐私模式）时提示，不静默失败。
- `migrateV1` 不修改输入对象。
- 所有迁移日志写入 `state.migrationLog`，方便排查。

### 4.3 `assess.js`

职责：把练习结果转成掌握度证据。

```js
export function evidenceFor({ itemId, type, score, date, source }) {}
export function masteryOf(evidence) {} // 0-4
export function weakItems(state, limit = 10) {}
export function errorTags(state) {}
```

规则：

- `type`: recognition / comprehension / use / production
- `use` 需要 2 次 `score>=2`，间隔 ≥1 天
- `production` 需要 2 次 `score>=2`，间隔 ≥7 天
- `mastery` 取最高层级
- 旧 `legacy` 证据不计入 `use/production`

### 4.4 `speech.js`

职责：封装 TTS/ASR，便于替换。

```js
export function speak(text, { rate, voice, lang }) {}
export function listen({ lang, timeout }) {} // Promise<{transcript, confidence}>
export function stop() {}
```

要求：

- TTS 支持选择 voice；没有合适 voice 时回退到 `en-US`。
- ASR 不支持时，显示“跳过/自评”，不阻塞流程。
- 录音（MediaRecorder）与识别分开：录音用于回放，识别用于评分。
- 不把录音上传云端。

### 4.5 内容校验 `tools/validate-content.mjs`

检查：

- JSON 可解析
- `id` 唯一
- 必填字段齐全
- `level` 在 1–3（A/B/C）或 1–4（D/S）
- A 的 `example` 词数 8–15
- A 的 `ipa` 以 `/` 开头结尾
- B 的 `contrast` 非空
- C 的 `function` 在四类内
- C 的 `register` 在 casual/neutral/formal 内
- D 的 `wpm` 在合理范围
- S 的 `stage` 1–4
- `related` 指向存在的 ID
- 归一化后无重复词形/文本（允许显式多义，需 `sense` 字段）
- 统计各模块/阶段数量，低于目标时报警

输出：`docs/audit/content-report.json`，CI/本地都能跑。

---

## 五、分阶段实施

### Phase 0：审计与设计（本次完成）

**范围**

- 读取代码、词库、句库、计划、SRS、存储、交互
- 生成 `docs/00-audit.md`
- 生成 `docs/01-curriculum.md`
- 生成 `docs/02-implementation-plan.md`
- 生成 `tools/audit.mjs`、`docs/audit/summary.json`、`docs/audit/inventory.csv`

**影响**

- 不改 `index.html`，不影响线上功能。
- 只新增 docs/tools 文件。

**验收**

- 所有数字可复现
- 线上/仓库版本一致
- 用户确认课程方向和每日时间

### Phase 1：Beta 骨架 + 数据层 + 迁移

> 实现状态（2026-12-01）：已可运行。入口 `v2/index.html`；内容包 1 为 A 60 / B 30 / C 30 / S 24 / D 3；已实现校准、12 周路线图、SRS v2、v1 迁移、导出/导入、AI 设置。阶段测试题库、角色模拟分支、多口音音频、v2 云同步仍未做。

**范围**

- 新建 `v2/index.html`、`v2/css/app.css`、`v2/js/*`
- 实现 `store.js`、`migrate.js`、`srs.js` 的骨架
- 实现“今日”页：复习队列、四模块入口、时间估算
- 实现 v1 → v2 迁移和迁移报告
- 用少量样例数据（每模块 5–10 条）跑通流程
- 入口：`v2/index.html`，暂不放进主导航；可用 `?beta=1` 或直接访问

**影响**

- 旧站完全不变
- 旧 localStorage 只读备份，不覆盖
- 新站写 `gtrEnglishV2`

**验收**

- 用旧数据 fixture 迁移，115 句 + 1481 词无丢失
- 刷新后 v2 状态保持
- 导出/导入可用
- 迁移失败可回退
- 移动端可用

### Phase 2：模块 A + 识别/产出双轨

**范围**

- 导入 360 条模块 A 内容
- 实现英→中、中→英、听音写词、搭配填空、造句
- 接入 `srs.js` 双轨调度
- 实现“今日 A”页面和掌握度条
- 内容校验通过

**影响**

- 仅影响 v2
- 旧站单词功能不变

**验收**

- 18 词/天可完成
- 复习上限 120 生效
- “掌握”只在产出轨达标后出现
- 抽样 30 条内容人工校对通过

### Phase 3：模块 B + C + 角色模拟

**范围**

- 导入 165 条 B、180 条 C
- B：语境填空、近义替换、易混辨析、听写
- C：功能识别、填空、语气判断、变体匹配
- 角色模拟：预写分支脚本，3–4 回合，评分表
- 每周 1–2 次角色模拟

**影响**

- 仅影响 v2
- 旧站句库不变

**验收**

- B/C 内容无重复、关联 ID 有效
- 角色模拟可完成一轮并生成反馈
- 至少 6 个场景卡可用

### Phase 4：模块 D + 输出任务

**范围**

- 导入 30 段听力文本（先文本 + TTS，后期音频）
- 五步训练：关键词 → 盲听 → 字幕 → 跟读 → 复述
- 输出任务：每周 3 次，录音 + 评分表
- 错误模式记录
- 多口音：TTS voice 选择；没有多口音时明确标注“文本模拟”

**影响**

- 仅影响 v2

**验收**

- 30 段全部可播放/可读
- 每段有主旨/细节/推断题
- 输出任务可录音、回放、自评
- 错误标签进入复习

### Phase 5：长难句 200 + 阶段测试

**范围**

- 导入 200 句，四阶段各 50
- 每句语法/发音/关联/简化版
- 阶段测试 1/2/3
- 测试报告

**影响**

- 仅影响 v2

**验收**

- 四阶段数量正确
- 语法/发音字段非空
- 关联 ID 有效
- 测试可评分并生成报告

### Phase 6：8 周计划 + 掌握度报告 + 云同步

**范围**

- 8 周日历/品位可视化
- 每日/每周任务生成
- 掌握度报告
- v2 云同步（`en_v2_saves`）
- 好友榜改掌握度排序

**影响**

- 仅影响 v2
- 旧云集合不变

**验收**

- 计划可随进度调整
- 报告能列出弱项和错误模式
- 两台设备合并测试不丢数据
- 好友榜不再按“学词数”排序

### Phase 7：切换与收尾

**范围**

- 主导航加入“新体系”入口
- 收集反馈 1–2 周
- 修 bug、补内容
- 最终把 `index.html` 指向 v2，保留 `?classic=1` 回退
- 更新 README/使用说明

**影响**

- 首次影响旧用户体验
- 必须提前公告 + 提供回退

**验收**

- 旧用户迁移成功率 ≥99%
- 回退可用
- 移动端/桌面端通过
- 无 P0/P1 bug

---

## 六、对现有功能的影响

| 功能 | Phase 1–6 | Phase 7 切换后 |
|---|---|---|
| 经典版背单词 | 不变 | 保留 `?classic=1` |
| 经典版句库 | 不变 | 保留 |
| 12 周计划 | 不变 | 新体系用 8 周，经典版保留 12 周 |
| 好友榜 | 不变 | 新榜按掌握度；旧榜保留只读 |
| 云同步 | 旧集合不变 | 新集合；旧数据可导入 |
| localStorage | 只读备份 | 新 key；旧 key 不删 |
| 品牌/视觉 | 不变 | 沿用品牌色，简化 CSS 层叠 |

---

## 七、测试计划

### 7.1 单元测试

- `srs.js`：四档评分、stage 边界、ease 边界、120 天上限、Again 的 10 分钟、产出轨 0.8 系数
- `migrate.js`：
  - 空数据
  - 只有单词、没有句子
  - 只有句子、没有单词
  - `s=0/5/9`、`t=Infinity`
  - `b=0/3/5`
  - `custom` 词
  - 同形词 `pull off`
  - 找不到映射的遗留项
  - 旧 `goal=50`
- `assess.js`：Level 0–4 推导、两次证据间隔、旧证据不计入
- `store.js`：保存/读取、配额失败、导出/导入、迁移幂等

### 7.2 内容校验

- `node tools/validate-content.mjs`
- 目标数量：
  - A 360（L1 120 / L2 140 / L3 100）
  - B 165
  - C 180（50/45/50/35）
  - D 30（8/8/8/6）
  - S 200（每阶段 50）
- 重复/多义：
  - 归一化词形重复必须显式标 `sense`
  - 同中文不同英文允许，但需 `note`
- 关联 ID 必须存在

### 7.3 E2E

- 首次打开 v2：无 v1 数据 → 空白开始
- 有 v1 数据 → 迁移 → 报告 → 今日页
- 学一张 A 卡 → 刷新 → 状态保持
- 完成一次句子 → 刷新 → 到期时间正确
- 导出 → 清空 → 导入 → 状态一致
- 模拟两台设备冲突 → 合并 → 不丢条目
- 迁移失败 → 回退经典版 → 数据仍在

### 7.4 手动/可用性

- iPhone Safari / Android Chrome / 桌面 Chrome
- TTS 无 voice、ASR 不支持、麦克风拒绝
- 深色模式（如果保留）
- 键盘操作、焦点、对比度
- 弱网/离线（localStorage 优先）
- 200+ 句列表滚动性能

---

## 八、风险与缓解

| 风险 | 影响 | 缓解 |
|---|---|---|
| 8 周时间不够 | 质量下降/放弃 | 提供 8 周核心/12 周标准；阶段测试不通过就延长 |
| 内容生产量大 | 延期/质量不稳 | 先回收旧内容；分批导入；每批校验 + 抽样人工校对 |
| 音标错误 | 学错发音 | CMUdict/词典 API + 人工校对 + 用户反馈入口 |
| AI 反馈没有后端 | 输出训练弱 | 先用评分表 + 预写角色脚本；LLM 作为可选 |
| ASR 不支持 | 朗读评分不可用 | 回退自评/录音回放；明确提示 |
| 云同步冲突 | 丢进度 | 条目级合并 + 冲突保留 + 导出备份 |
| 版权 | 下架/纠纷 | 原创脚本；不复制 YouTube 字幕 |
| 迁移错位 | 旧进度丢失 | 冻结快照 + 文本/词形映射 + 遗留库 + 回滚 |
| 单文件巨石 | 难维护 | v2 多文件；旧站不动 |
| 功能堆砌 | 用不起来 | 明确“不做清单”；每阶段只做一个核心能力 |

---

## 九、工作量估算（相对值，不是承诺）

| 工作 | 相对工作量 | 说明 |
|---|---|---|
| Phase 0 审计/设计 | 已完成 | 本文档 + 数据 |
| Phase 1 Beta/迁移 | 中 | 引擎 + 迁移 + 今日页 |
| Phase 2 模块 A 360 | 大 | 内容元数据是主要工作量 |
| Phase 3 B/C 345 | 大 | 语境/近义/易混/功能分类 |
| Phase 4 D 30 段 | 大 | 原创脚本 + 题目 + 输出任务 |
| Phase 5 长难句 200 | 大 | 语法/发音/关联/简化 |
| Phase 6 计划/报告/云 | 中 | 逻辑 + UI |
| Phase 7 QA/切换 | 中 | 测试 + 回退 |

内容量是主要瓶颈，不是前端代码。建议**先做 Phase 1 + Phase 2 的 60 条样张**，让用户实际用一周，确认卡片节奏、例句风格、掌握度标准，再批量生产剩余内容。这样可以避免“写了 900 条才发现方向不对”。

---

## 十、下一步建议

### 建议顺序

1. **确认三个决定**：每日分钟数、当前水平、AI 反馈方案（见 `01-curriculum.md` 第十三节）。
2. **批准 Phase 1**：只做 beta 骨架 + 迁移 + 今日页 + 每模块 5–10 条样例，不改旧站。
3. **用样例走一周**：确认每天能不能完成、卡片是否太重、迁移是否正确。
4. **再批量生产内容**：A → B/C → D → S，每批校验 + 抽样校对。
5. **阶段测试上线后再切换默认入口**。

### 不建议的顺序

- 不要先写 900 条内容再搭系统。
- 不要直接改 `index.html` 把所有模块塞进去。
- 不要在没有迁移方案的情况下重排句库。
- 不要用“学完多少词”作为上线标准。

---

## 附：Phase 1 的最小可运行范围

为了让下一步具体，Phase 1 只做这些：

- [ ] `v2/index.html` 能打开，显示“今日”页
- [ ] 读取 `gtrEnglishV1`，生成迁移预览（不写）
- [ ] 用户点“开始迁移”，写 `gtrEnglishV2`，显示报告
- [ ] 今日页显示：到期复习数、四模块入口、预计时间
- [ ] 模块 A 样例 10 条：英→中、中→英、听音写词、造句
- [ ] 模块 S 样例 5 句：盲听、主旨、跟读、复述
- [ ] `srs.js` 四档调度 + 120 上限
- [ ] 导出/导入 JSON
- [ ] 移动端可用
- [ ] `node tools/validate-content.mjs` 通过

Phase 1 不追求内容量，只验证：**数据模型、迁移、调度、交互节奏**。这四件事对了，后面的内容才有意义。
