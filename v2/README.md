# GUITAR ENGLISH v2 Beta

这是新体系的 Phase 1 可运行版本。经典版 `index.html` 仍在，未被替换；页面底部有“体验新体系 v2 Beta”入口，也可以直接访问：

```
https://guitarz14.github.io/guitar-english/v2/
```

本地预览：

```bash
cd guitar-english
python3 -m http.server 8765
# 打开 http://127.0.0.1:8765/v2/
```

不能直接双击 `v2/index.html`，因为浏览器会阻止 `fetch` 读取本地 JSON。

## 截图

![今日页](../docs/screenshots/today.png)

![学习页](../docs/screenshots/study.png)

## 已实现

- 首次校准：12 题，选项乱序，按结果给 A2/B1/B2 和起始配额
- 12 周路线图（每天 60 分钟；内容包 1 覆盖第 1–3 周样张）
- 模块 A：60 条核心词，英→中识别、中→英拼写、例句、搭配、音标
- 模块 B：30 条动短/搭配，语境填空、近义、易混对比
- 模块 C：30 条教学句式，功能/语气/变体/填空
- 模块 S：24 句长难句，4 个阶段；盲听 → 主旨自评 → 语法/发音/简化版 → 复述
- 模块 D：3 段听力，关键词 → 盲听 → 文本 → 理解题 → 跟读 → 复述
- SRS v2：四档（忘记/模糊/记得/熟练）、识别轨/产出轨、每日复习上限 120
- 掌握度：0 未学 / 1 识别 / 2 理解 / 3 运用 / 4 产出；旧版“掌握”只算识别层
- v1 → v2 迁移：旧句子按文本匹配，旧单词按词形/中文匹配，匹配不到进“遗留复习”；旧数据不删除
- 导出/导入 JSON；导出不包含 API Key
- AI 反馈：用户自备 OpenAI 兼容 API Key；Base URL/模型可配置；Key 只存本机浏览器

## 还没做

- 12 周全量内容：目前是内容包 1（A60/B30/C30/S24/D3），后续需要内容包 2–4
- 阶段测试的完整题库和评分报告（第 4/6/8/12 周）
- 角色模拟的分支脚本
- 多口音音频（现在用系统 TTS；可切换英文 voice）
- 云同步（v2 暂不写 CloudBase，避免污染旧数据）

## 数据与安全

- 经典版状态：`gtrEnglishV1`（只读备份，不删除）
- v2 状态：`gtrEnglishV2`
- API Key：`gtrEnglishAIKeyLocal`（勾选“记住”）或 `gtrEnglishAIKeySession`（不勾选）
- Key 不写进代码、不进 `gtrEnglishV2`、不进导出文件
- 浏览器直连 AI 可能被 CORS 拒绝；如果失败，换支持浏览器调用的服务，或以后用云函数代理

## 内容校验

```bash
cd guitar-english
node tools/validate-content.mjs
```

## 回滚

- 不迁移动经典版，直接继续用 `index.html`
- v2 设置里有“重置 v2”，只删 `gtrEnglishV2`
- 迁移前会自动写 `gtrEnglishV1.backup.YYYY-MM-DD`
