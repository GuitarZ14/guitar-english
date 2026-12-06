# GUITAR ENGLISH

给吉他老师用的英语训练站。

> 查看本分支的[最终成果、截图与离线句库](docs/final-results.md)。当前仅供评审，未发布。

- 经典版：<https://guitarz14.github.io/guitar-english/>
- 新体系 v2 Beta：<https://guitarz14.github.io/guitar-english/v2/>

经典版保留原有背词、句库、全站学习排行榜和 12 周计划；新体系在 `v2/` 里并行开发，不改旧数据。

## 文档

- [现状核查报告](docs/00-audit.md)
- [课程体系重构设计](docs/01-curriculum.md)
- [分阶段实施计划](docs/02-implementation-plan.md)
- [v2 Beta 说明](v2/README.md)

## 本地预览

```bash
python3 -m http.server 8765
# 经典版：http://127.0.0.1:8765/
# v2：   http://127.0.0.1:8765/v2/
```

## 内容与测试

```bash
node tools/audit.mjs            # 核查经典版内容
node tools/validate-content.mjs # 校验 v2 内容 JSON
node tools/test-core.mjs        # SRS / 迁移单元测试
```

## 当前状态

v2 是 Phase 1 可运行 beta，内容包 1：A 60 / B 30 / C 30 / S 24 / D 3。12 周全量内容、阶段测试题库、角色模拟分支、多口音音频和 v2 云同步尚未完成。

## API Key

AI 反馈使用用户自备的 OpenAI 兼容 API Key。Key 只保存在浏览器本地，不写入代码、不写入 `gtrEnglishV2`、不进入导出文件。不要把 Key 发到公开仓库或聊天记录里。
