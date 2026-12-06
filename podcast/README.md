# Guitar English 短播客

三集均为原创英语文稿。配音使用本地运行的 [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M)，通过 [Kokoro ONNX](https://github.com/thewh1teagle/kokoro-onnx/tree/main) 渲染。网站只加载成品 MP3，不下载模型、不调用合成服务。

- 修改内容：`scripts.json`
- 重新生成：使用 Python 3.12、FFmpeg、`kokoro-onnx==0.4.9`、`soundfile==0.13.1`，运行 `python tools/render-podcasts.py --model /path/to/model.onnx --voices /path/to/voices.bin`。模型和语音向量来自 [Kokoro ONNX 模型版本](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.1)。
- `catalog.js` 由脚本生成，记录时长和章节起点。更新已发布的内容时，请同步更新音频和节目索引的缓存版本。

## 旅行对话系列

- 原有三集保留。旅行系列使用 `travel/batch-NNN.txt` 记录原创剧本：`#` 场景、`@` 集名、`+` 中英表达、`>` 旅客、`<` 另一名角色、`?` 听力问答、`!` 新情景跟说。
- 音频结构：盲听、两道细节问答、四个表达跟读、复听、换情景开口。以原时长显示，不把不足五分钟的音频标成 5:00。
- 运行 `python tools/render-travel-podcasts.py --batch batch-NNN --model /path/to/model.onnx --voices /path/to/voices.bin --jobs 4`，然后运行 `python tools/index-travel-podcasts.py`。每次更新提高 `index.html` 中 `podcast/travel/index.js` 的缓存版本。不要提交模型、.render-cache 或临时文件。旧音频可保留在 Git 索引而不批量下载。
- 首页只加载轻量目录；打开文稿时才加载对应批次。节目按发布日期顺序追加，不重写旧编号。发布前核对每个音频的时长、章节时间、解码、可达性及浏览器播放。 用 `python tools/verify-travel-podcast-batch.py --batch batch-NNN` 开始验收，再用 `node tools/serve-podcast-tests.cjs 8942` 启动本地测试页，运行 `tools/test-travel-podcast.cjs` 和 `tools/test-podcast.cjs`。验证器默认与当前已提交目录比较，不应在提交新批次后再以它为基准。
- 1,000 集内容路线：航空与行李 110、酒店与民宿 105、公交地铁及步行问路 130、铁路与长途 80、餐厅及饮食限制 130、购物支付及退换 100、景区门票和活动 80、租车与加油 65、网络与设备 65、丢失与求助 70、旅行中的日常闲聊 65。各集有独立的问题与决定，不靠换城市名凑数。
- 临近 GitHub Pages 的 1 GB 托管上限前核对实际发布文件大小；不把待制作节目、试听、剧本或重复场景计入正式集数。
