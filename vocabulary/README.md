# 日常与出行词库 v1

- 在现有 568 个独立单词基础上增加 2,432 个。固定词组、整句、词形变体不用于凑数；少数兼有独立用义的词（例如 saw）仍按单词处理。
- 旅行场景优先名单由本项目整理，覆盖机场、交通、住宿、点餐、购物支付、求助就医、通信和观光。名单内一词可跨多个场景，按一个词计。易混场景词优先加入手写中英示例，未编写示例的条目使用词典释义，不生成无关或未经验证的例句。
- 词义和词频依据 MIT 项目 [ECDICT](https://github.com/skywind3000/ECDICT/tree/39cfb9672c0906b63569e0453c2e6abfb9ab182a) 的 CSV，见 LICENSE-ECDICT.txt。筛选词首、词性和常用程度，归并同词性释义。手写旅行释义和例句来自项目的 TSV。
- 英语音标来自 MIT [ipa-dict](https://github.com/open-dict-data/ipa-dict/tree/972cd67dd5f96bc5660e28070cde26e3928abcd7)，见 ../docs/pronunciation-sources.md 及其许可证；少量缺收的原词和音乐词由本项目补充参考读音（uk-ipa-overrides.tsv）。单词才在卡面展示音标，固定词组只保留听音。音标不是合成输入。
- 英式 repertoire、chorus、pick up on 使用 Kokoro v1 bf_emma 离线合成，0.8×。其余英音使用浏览器可用的本机 en-GB 声音。美音已有 Heart 的继续用 Heart，否则用本机 en-US，不用另一口音冒充。原句音频不改，不添加云服务。
- 重建：运行 `python3 tools/build-vocabulary-expansion.py ECDICT/ecdict.csv ipa-dict/data legacy-deck.json`。legacy-deck.json 由旧词表导出为 [英文, 中文, 类型]，不要混入用户的自定义词。
