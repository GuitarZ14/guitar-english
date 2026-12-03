# Guitar English 通用音频播放器验收

日期：2026-12-03。基于未发布V2分支的 `4d52f2a`，本次不合并main、不正式发布。

## 已完成并验证

- `index.html` 的 `audioUI(options)` 为全站共用组件：橙红圆形播放/暂停按钮，浅米底，深蓝灰控件，当前倍速按钮、图标循环及独立状态提示。
- 关键词、每个意群、连续意群、完整原句、整句听力/理解测试、单词四模式卡片、句库/收藏、完整与分段跟读、课堂教师提问和语音试听均已使用同一组件。
- 移除原分散的播放/慢速/循环/停止文字按钮和底部倍速条。点击组件倍速按钮调整0.5–1.5×，保留原`D.rate`和声音选择。调整时从当前词句/意群开头播放，面板说明了此行为。
- 播放时切换为暂停图标；暂停后为继续按钮。循环按钮开启高亮，只有实际活动播放器显示播放状态与动画。
- 动画仅表示播放/准备状态，没有示意波形、虚构音频进度或时长。支持减少动态效果偏好。
- 浏览器始终只有一个语音源：播放其他内容、页面导航、下一卡片、语音识别和pagehide会取消旧音频；旧回调不能重启循环或写入已切换的会话。
- 分段按真实完成事件顺序推进与高亮；只有整句完整播放完成后才记录听力证据。暂停、取消和关键词播放不会伪造整句听力完成。
- 暂停/倍速调整不额外消耗实战模式重播次数，原自设重播上限仍有效。
- 现有存储、评分、复习函数和CloudBase配置/认证/同步代码逐段比较未改变；经典514句和1769词条保护校验通过。没有迁移或清空学习记录。

## 真实原生播放与暂停限制

在隔离Chrome中使用真实鼠标操作、原生SpeechSynthesis实测：播放→暂停→继续至结束，真实单词循环两轮后关闭，真实1.2×倍速重启，切换句子及切换页面后speaking=false/pending=false。未发现JS控制台错误。

**当前测试环境的Chrome语音引擎不响应原生pause。**播放器在未收到暂停确认时实际取消发声，显示“已暂停 · 从本段开头继续”，继续按钮重新播放当前意群/词句。没有把仍在发声的状态当成已暂停；不能据此宣称当前引擎实现了原位断点继续。支持pause的引擎走原生暂停/继续路径，该分支已用合成适配器测试。

相关API核对：[SpeechSynthesis.pause](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis/pause)、[resume](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis/resume)。

## 测试命令与实际结果

| 命令 | 结果 |
|---|---|
| `node tools/test-audio-player.mjs` | 10项组件/合成生命周期及手机尺寸触摸检查、48组音频布局检查、5组原生语音检查通过 |
| `node tools/test-browser.mjs` | 9条学习流程、32状态×6宽度=192组布局回归通过 |
| `node tools/test-learning.mjs` | 原有26项学习/存储/评分回归通过 |
| `node tools/validate-classic.mjs` | 514句保护哈希、1769词条格式通过；新增词句均0 |
| `node tools/test-core.mjs` | 原Beta核心回归通过 |
| `node tools/validate-content.mjs` | errors=[]，warnings=[] |
| `node tools/build-site.mjs` | 22个运行文件，828382 bytes；主页面461906 bytes；无设计图或ZIP |
| `git diff --check`及Node语法检查 | 通过 |

宽度：320、375、390、768、1024、1440 CSS px。手机尺寸可见控件均至少44×44px；倍速面板展开时无横向溢出。浏览器真实流程在临时用户目录执行，学习数据为合成测试数据，没有使用真实账号或写入正式云数据。

结构化结果：[audio-player-verification.json](./audio-player-verification.json)。详细日志与截图目录：`/Users/guitarzry/Documents/Codex/2026-12-03/guitar-english-audio-player/`。

截图：`390-sentence.png`、`390-keywords.png`、`390-chunks.png`、`390-word.png`、`390-library.png`、`1440-sentence.png`与`native-paused.png`等。

## 已修改但未验证

- 手机真机Safari/Chrome及不同系统语音引擎；已通过的是Chrome移动尺寸检查。
- 扬声器实际听感未测试；原生语音检查以真实开始/结束事件和浏览器发声/队列状态为证据。
- 支持原生pause的其他真实浏览器未测试，当前平台的可用降级路径已经真实验证。

## 未完成或被阻塞

本次本地代码与验收无阻塞。正式发布未执行，继续保留草稿PR状态。

## 文件、预览与回滚

修改：`index.html`、`tools/test-browser.mjs`；新增：`tools/test-audio-player.mjs`、本验收说明和结构化证据。原设计资料保持本地原样。

本地构建预览：`http://127.0.0.1:8766/`。项目源文件预览：`http://127.0.0.1:8765/`。

重新启动预览：项目目录执行 `node tools/build-site.mjs`，再执行 `python3 -m http.server 8766 --bind 127.0.0.1 --directory /tmp/guitar-english-site`。

回滚：revert本次播放器提交即可恢复上一版控件，存储键和用户学习数据不需要回滚。
