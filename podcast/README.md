# Guitar English 短播客

三集均为原创英语文稿。配音使用本地运行的 [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M)，通过 [Kokoro ONNX](https://github.com/thewh1teagle/kokoro-onnx/tree/main) 渲染。网站只加载成品 MP3，不下载模型、不调用合成服务。

- 修改内容：`scripts.json`
- 重新生成：使用 Python 3.12、FFmpeg、`kokoro-onnx==0.4.9`、`soundfile==0.13.1`，运行 `python tools/render-podcasts.py --model /path/to/model.onnx --voices /path/to/voices.bin`。模型和语音向量来自 [Kokoro ONNX 模型版本](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.1)。
- `catalog.js` 由脚本生成，记录时长和章节起点。更新已发布的内容时，请同步更新音频和节目索引的缓存版本。
