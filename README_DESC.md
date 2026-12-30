# VoiceStudio 使用手册 · 从第一句配音到批量生成

**第一次用，先打开 [语音克隆](http://localhost:3901/#/clone)，选「小满 · 元气女声」，写一句话，点「合成音频」。** 做完前两课，你就能给短视频配一条有情绪的普通话旁白。后面的课按需要选读。

本手册按这台 Windows 电脑的 VoiceStudio 0.5.7 网页版编写。本机已保存小满，已选用 VoxCPM2。换到别的电脑，先查看那台机器的音色和模型。

| 我现在想做什么 | 从这里开始 |
| --- | --- |
| 生成、试听、找到 WAV 文件 | [第一课 · 第一次配音](#first) |
| 让同一个人说得兴奋、神秘、自然 | [第二课 · 调情绪](#emotion) |
| 从零设计一个新声音，或者使用自己的录音 | [第三课 · 创建和维护音色](#voices) |
| 做多人故事、有声书、视频配音或字幕 | [第四课 · 选择工作区](#studio) |
| 用 PowerShell 让别的程序调用小满 | [第五课 · 第一次调用 API](#api) |
| 用 Python 分段配音、拼成一条成品 | [第六课 · 批量自动化](#batch) |
| 从音频生成字幕，备份和管理音色 | [第七课 · 更多 API](#more) |
| 重启电脑后打不开网页，或生成失败 | [启动和排错](#help) |

<a id="first"></a>

## 第一课　让小满说第一句话

### 1. 找到正确的页面

- [语音克隆 / Voice cloning](http://localhost:3901/#/clone) 用来**使用已有音色**。小满已经建好，平时从这里进。
- [声音设计 / Design](http://localhost:3901/#/design) 用来**创造新音色**。你打开的 `#/design` 是这个页面。
- 如果界面是英文，打开 [Settings → General](http://localhost:3901/#/settings/general)，在 **Language** 里选简体中文（`zh-CN`）。配音页面底部的「语言」控制朗读语言，两处设置各管一件事。

先分清四个东西。**模型**决定能做什么，**音色**决定谁说，**文本**决定说什么，**情绪**决定怎么说。

| 本次练习 | 网页上看哪里 | API 中怎么写 |
| --- | --- | --- |
| 合成模型 | 顶部 TTS 显示 VoxCPM2 · Selected | `model = voxcpm2` |
| 说话人 | 小满 · 元气女声 | `voice = 6511b072` |
| 朗读内容 | 文本 / Script | `input` |
| 表达方式 | 情绪 → 演绎指导 | `instruct` |

### 2. 生成一条短视频旁白

1. 打开 [语音克隆](http://localhost:3901/#/clone)。在左侧「已保存的声音」里点 **小满 · 元气女声**。如果当前是别的声音，点上方「更换声音 / Change voice」再选。
2. 看文本框上方的名字，确认是小满。点「声音样本 / Voice sample」能试听她的参考录音，也可直接[听本机参考音](http://127.0.0.1:3900/profiles/6511b072/audio)。
3. 把下面这句复制到中间的 **文本 / Script**，替换原来的示例。先保留语言 `Auto`、音频质量「标准」，情绪留空。

   > 先别划走！拍日落的时候，试着把手机放低一点。你看，路边的小水洼，也能装下一整片晚霞！

4. 点右下角 **合成音频 / Synthesize audio**。第一次加载模型可能需要几分钟。出现进度提示后等这一条完成，避免重复点击。
5. 在下方新出现的波形旁点 ▶。确认听到的是刚写的「先别划走」，检查开头、停顿和最后的「晚霞」有没有读完整。点「检查音频 / Check audio」还能检查削波或长静音，读音和情绪仍需自己听。

![语音克隆页面示意，左侧选声音，中间写文本，右下角合成](docs/media/electron/voice-cloning.webp)

*图中是项目自带的 Demo Voice。实际操作请选择小满。窗口较窄时，底部部分按钮只显示图标，悬停可看名称。*

### 3. 把成品拿去剪视频

**用浏览器打开 `localhost:3901` 时**，播放器的「另存为」可能是灰色的。网页生成的 WAV 已经保存在后端电脑上。

1. 在这台 Windows 电脑按 `Win + R`，粘贴 `%APPDATA%\OmniVoice\outputs`，回车。
2. 按「修改日期」从新到旧排序，播放刚生成的 WAV，核对内容。文件名通常是一串短 ID。
3. **复制**到视频项目目录，按用途命名，例如 `01-日落开场.wav`。保留原文件，方便历史记录继续播放。历史记录有保留上限，重要成品请单独保存。

用 Electron 桌面客户端时，可以直接点成品旁的「另存为 / Save as…」。如果后端设置过 `OMNIVOICE_DATA_DIR`，把上面的目录换成该目录下的 `outputs`。也可以在 [生成历史数据](http://127.0.0.1:3900/history) 里搜索文案，找到 `audio_path`，把文件名接在 `http://127.0.0.1:3900/audio/` 后面打开。

**练习完成的标志**　关闭网页播放器，用系统播放器打开你复制出来的文件，能听到整句旁白。

<a id="emotion"></a>

## 第二课　同一句话，演两遍

保持「小满」和 VoxCPM2 不变。这次只改变情绪，听听差别。

**文本框里只放要念出来的话。**

> 哇，你快看！下雪了，真的下雪了！我们等了整整一个冬天，终于等到啦！

点合成按钮左边的 **情绪 / Emotion**（心电图形状的图标），在 **演绎指导 / Delivery direction** 里填第一行的指令，点弹窗外关闭，再合成。保存或听完第一条后，替换成第二行的指令，再次合成。

| 想要的效果 | 可直接粘贴的演绎指导 | 试听时注意 |
| --- | --- | --- |
| A · 兴奋 | 女孩高兴地尖叫，特别激动，大笑着欢呼 | 开头的「哇」是否明亮，「快看」是否干脆 |
| B · 耳语 | 悄悄话，压低嗓音，十分小声，缓慢温柔地耳语 | 开头的气声、音量和句间停顿 |
| 日常讲解 | 像给朋友讲操作步骤，节奏自然，数字和关键词读清楚 | 有没有过快、吞字 |
| 悬念开场 | 放轻声音，带着好奇，问句结尾稍微上扬 | 是否有提问的感觉 |

从右上角 **Recent takes** 可以回听上一条。这个版本的中文按钮写作「最近拍摄的」。想恢复普通读法，清空演绎指导，或点情绪面板右上角的重置按钮。

在本机的 `artifacts\xiaoman-voxcpm2\` 目录下，可以直接对照听 `joy.wav` 和 `wonder.wav`。两次 API 练习的文案、音色、种子和其他参数相同，只有 `instruct` 不同。网页重新生成时，结果可能略有变化。

### 一条视频里有三种情绪怎么办

VoxCPM2 的演绎指导作用于**整次合成**。情绪像导演给演员的提示，强弱会随声音和句子变化。想让转折落在指定位置，就把句子分开生成。

| 顺序 | 文本 | 演绎指导 |
| --- | --- | --- |
| 01 · 抓住注意力 | 快看，窗外下雪了！ | 惊喜，笑着招呼朋友 |
| 02 · 留个停顿 | 嘘，听听雪落下来的声音。 | 压低嗓音，缓慢温柔地耳语 |
| 03 · 发出邀请 | 走，咱们去堆个雪人吧！ | 轻快，兴奋，结尾上扬 |

把三段依次放入剪辑软件，段间先留约 0.25 秒，按画面调整。[第六课](#batch)会用 Python 一次生成并拼好这三段。

**调不好时，按这个顺序试。** 先把长句拆短、加标点，再改一句具体的演绎指导，最后才试「语音控制 / Voice controls」里的高级参数。每次只改一项。单纯提高 WAV 位深不会让声音更有感情。

<a id="voices"></a>

## 第三课　创建自己的音色，并长期维护

### 方法 A　没有录音，从文字设计

打开 [声音设计](http://localhost:3901/#/design)，确认顶部 TTS 为 VoxCPM2。下面两段内容要放在不同位置。

**左侧「描述你想要的声音 / Describe your voice」** 填音色描述。

> 年轻成年女性，标准普通话，声音清脆明亮，带着笑意，活泼俏皮，轻松自然的短视频博主口吻，吐字干净，节奏轻快，录音棚清晰人声。

**中间「文本 / Script」** 填试读稿。

> 今天教你一个拍照的小技巧。把手机翻过来，镜头贴近水面。看，整个天空都装进了这一小片水洼里！

点「合成音频」，再听一遍。若声音太夸张，把「活泼俏皮」替换成「亲切自然，轻松聊天」，试读稿保持不变。这是小满的设计练习，重新生成会得到不同的候选声音。

<details>
<summary>对照声音设计页面，找描述框、试读框和保存按钮</summary>

![声音设计示意，左上是描述，中间下方是试读文本，左下是设计档案名称](docs/media/electron/voice-design.webp)

</details>

**同名的两个「保存为声音配置」，存的东西有区别。**

| 你点的位置 | 保存内容 | 适合的用途 |
| --- | --- | --- |
| 设计页左下方，填写「配置名称」后保存 | 设计档案 `design` | 以后继续调整性别、音高等设计条件 |
| 右上角 Recent takes → 点开满意的那条成品 → 详情里的「保存为声音配置」 | 用该条音频新建参考音档案 `clone` | 长期使用这个声音，每条另配情绪 |

如果你想做一个固定的短视频主播，选第二种。起个新名字，例如「晴禾 · 试音 01」，点「保存」。回到[语音克隆](http://localhost:3901/#/clone)，重新选择它，换一句新文案试读。小满也采用固定参考音的方式，所以在语音克隆页可以找到她。

### 方法 B　已经有一段合适的录音

1. 使用自己的声音或已获授权的录音。选一段 **5～15 秒**、单人、清晰、无配乐、没有明显混响的完整话语，优先用 WAV。
2. 在[语音克隆](http://localhost:3901/#/clone)点「更换声音」，找到「添加新声音」，拖入文件或点录音。
3. 核对参考文本。它应逐字对应录音里原本说的话。缺少文本时平台会尝试用已安装的识别模型转写，有错字要改正。
4. 选择「保存为声音配置」，填名字并保存。另写一句**录音里没有说过**的话测试。听起来像同一个人，又准确说出了新内容，就可以复用。

### 维护、备份和恢复

- **查看或改名**　打开[已保存的声音](http://localhost:3901/#/personas)，悬停音色并点铅笔进入编辑。改名后 ID 保持不变，程序仍然可以使用原 ID。
- **只换情绪**　回到语音克隆页面改「演绎指导」即可。无需新建音色或替换录音。
- **备份**　在声音编辑器展开「导出角色 / Export persona」，勾选「包括语音片段 / Include voice clip」，再导出 `.ovsvoice`。它包含参考音频，请妥善保存。`.wav` 用于剪辑，`.ovsvoice` 用于恢复音色。
- **恢复**　进入[音色库](http://localhost:3901/#/gallery) →「我的导入 / My Imports」→ 导入 `.ovsvoice`。导入会创建新档案，记得按[第五课](#api)查询新 ID。当前小满能用就无需再导入。
- **换参考录音**　想保留旧声音做比较，可以先另建一个「试音 02」。直接替换原录音会保留 ID 和历史，但会清除旧音频的锁定状态、种子和授权记录。先备份，再决定是否替换。

本机已留好 `artifacts\xiaoman-voxcpm2\xiaoman.ovsvoice` 和 `xiaoman.wav`。前者是小满的音色包，后者是当时选定的约 7.2 秒参考音频。

<a id="studio"></a>

## 第四课　除了单句配音，其他页面怎么用

| 想做的事 | 页面和第一步 | 完成后检查 |
| --- | --- | --- |
| 两个人说对话 | [故事 / Stories](http://localhost:3901/#/stories) → 添加第一句 → 添加台词 → 为每行选择声音 → 生成 | 角色轮流说话，有没有串音 |
| 给小说分章配音 | [有声书 / Audiobook](http://localhost:3901/#/audiobook) → 填脚本 → 选主声音 → 分配角色 → 创建有声读物 | 先做一小章，检查角色和停顿 |
| 音频变文字 | [转录 / Transcribe](http://localhost:3901/#/transcriptions) → 选 Accurate → 上传第一课的 WAV | 对照原稿听开头和结尾，校对后复制文字 |
| 让一段视频说另一种语言 | [配音 / Dubbing](http://localhost:3901/#/dub) → 选源语言和人数 → 拖入短视频 → 选目标语言 → 翻译所有片段 → 校对 → 选声音 → 生成配音 | 先用十几秒视频检查人声、字幕和口型时序 |
| 一批视频配音 | [批量配音 / Batch](http://localhost:3901/#/batch) → 添加视频 → 目标语言 → 语音 → 添加到队列 | 在 Completed 看结果，完成和保存前保持后端运行 |
| 一批文字配音 | [第六课的 Python 脚本](#batch) | 每句一个 WAV，再得到一条完整 WAV |

转录会用到语音识别模型（ASR），跨语言视频还要用翻译模型。缺少模型时，先在[模型设置](http://localhost:3901/#/settings/models)查看对应分类。做普通文本配音时先用已经就绪的 TTS 即可。部分视频或批量成品的保存依赖桌面客户端。

### 试一段两人有声书

把下面三行粘贴进有声书的脚本框，选择主声音，再到「配音阵容 / Cast」给「旁白」和「小满」分别选择音色。角色名是脚本标签，需要与实际音色建立对应关系。未分配的角色会用主声音朗读。

```text
# 第一章 初雪
[voice:旁白] 窗外忽然安静了下来。[pause 0.5s]
[voice:小满] 快看，下雪了！
```

试听时确认「第一章」被识别为章节，旁白后有短暂停顿。把 `0.5s` 改成 `1s` 再听，就能判断停顿是否自然。以上标记用于长文编辑器，普通配音练习只填台词即可。

<a id="api"></a>

## 第五课　第一次用 API 生成语音

### 1. 看懂地址和请求

网页让你点按钮，API 让程序把同样的文本和音色参数交给后端。只跑 API 时，启动后端就够了。

| 地址 | 用法 |
| --- | --- |
| [http://localhost:3901/](http://localhost:3901/) | 供人使用的网页。`#/clone`、`#/design` 是页面地址 |
| [http://127.0.0.1:3900/health](http://127.0.0.1:3900/health) | 后端健康检查。看到 `"status":"ok"` 后再继续 |
| [http://127.0.0.1:3900/docs](http://127.0.0.1:3900/docs) | 可交互的 API 文档，搜索 `/v1/audio/speech` 查看参数 |
| [http://127.0.0.1:3900/openapi.json](http://127.0.0.1:3900/openapi.json) | 机器可读的完整接口定义 |

- **GET** 用于查询。浏览器直接打开[音色列表](http://127.0.0.1:3900/profiles)，按 `Ctrl + F` 搜索「小满」，就完成了一次 API 查询。
- **POST** 用于提交任务或创建内容。生成语音需要把文案和设置发给服务器，直接把地址粘进浏览器会变成 GET，可能返回 `405`。
- **PUT** 用于更新，例如修改音色名称。**DELETE** 会删除数据，入门练习用不到。
- 本机回环访问默认免密钥。示例里的 `127.0.0.1` 总是指运行脚本的那台机器。其他设备访问请先看[共享设置](docs/sharing.md)和 [API 鉴权](docs/api-auth.md)。

### 2. 用 PowerShell 查音色 ID

按 `Win + R`，输入 `powershell`，回车。复制下方整段执行。代码块里的命令可以粘贴到同一个窗口，不用逐行改写。

```powershell
$api = 'http://127.0.0.1:3900'
(Invoke-RestMethod "$api/health" -TimeoutSec 10).status
$r = Invoke-WebRequest -UseBasicParsing "$api/profiles" -TimeoutSec 20
$voices = [Text.Encoding]::UTF8.GetString($r.RawContentStream.ToArray()) | ConvertFrom-Json
$voices | Select-Object id, name, kind, language | Format-Table -AutoSize
```

应先看到 `ok`，再看到音色表。其中一行应当类似下面这样。

```text
id       name             kind  language
6511b072 小满 · 元气女声   clone zh
```

Windows PowerShell 5.1 有时会把中文 JSON 读成乱码，所以上面专门按 UTF-8 解码。**只复制 `id` 那一列的值。** 同名档案可能有多个，之前导入过备份也可能产生新 ID。换机器时，把下文所有 `6511b072` 换成你查到的 ID。

### 3. 整段复制，生成第一条 WAV

下面的例子可以独立运行。会在当前 Windows 用户的 `VoiceStudio-Lab` 文件夹生成一个带时间戳的 WAV。脚本通过 `POST /v1/audio/speech` 提交 JSON，后端直接返回音频字节，`OutFile` 负责存盘。

```powershell
$api = 'http://127.0.0.1:3900'
$folder = Join-Path $HOME 'VoiceStudio-Lab'
New-Item -ItemType Directory -Force -Path $folder | Out-Null
$wav = Join-Path $folder ("xiaoman-" + (Get-Date -Format 'yyyyMMdd-HHmmss-fff') + ".wav")

$body = @{
    model = 'voxcpm2'
    voice = '6511b072'
    input = '哇，你快看！下雪了，真的下雪了！我们等了整整一个冬天，终于等到啦！'
    instruct = '女孩高兴地尖叫，特别激动，大笑着欢呼'
    language = 'zh'
    response_format = 'wav'
    seed = 829
    num_step = 12
    guidance_scale = 1.65
} | ConvertTo-Json

$params = @{
    Uri = "$api/v1/audio/speech"
    Method = 'POST'
    ContentType = 'application/json; charset=utf-8'
    Body = [Text.Encoding]::UTF8.GetBytes($body)
    OutFile = $wav
    TimeoutSec = 600
}
Invoke-WebRequest -UseBasicParsing @params -ErrorAction Stop
Get-Item -LiteralPath $wav | Format-List FullName, Length
```

**成功后**，在同一个 PowerShell 窗口执行 `Invoke-Item -LiteralPath $wav` 即可试听。也可以按 `Win + R` 输入 `%USERPROFILE%\VoiceStudio-Lab` 查找文件。API 直接返回的音频由调用方保存，无需去网页历史里找。

**再试一次**，只把 `instruct` 那一行改成下面这行，重新运行整个代码块。你会得到另一个文件，可以和第一条对比。

```text
    instruct = '悄悄话，压低嗓音，十分小声，缓慢温柔地耳语'
```

### 4. 换成自己的程序，哪些参数需要改

```http
POST http://127.0.0.1:3900/v1/audio/speech
Content-Type: application/json
```

下面是同一接口的精简 JSON，可用在支持 HTTP 的客户端。请求体选择 JSON，响应选择保存为二进制文件。

```json
{
  "model": "voxcpm2",
  "voice": "6511b072",
  "input": "今天教你一个拍照的小技巧。",
  "instruct": "像跟朋友分享新发现，轻快，带着笑意",
  "language": "zh",
  "response_format": "wav"
}
```

| 字段 | 意义 | 实际建议 |
| --- | --- | --- |
| `model` | 合成引擎 | 明确写 `voxcpm2`。`tts-1` 会跟随当前活动引擎 |
| `voice` | 已保存的音色 | 小满用 `6511b072`。`default`、`alloy` 等会走默认声音 |
| `input` | 要读的台词 | 必填，单次最多 4096 个字符。长文按意思和情绪分段 |
| `instruct` | 这条怎么说 | 选填。普通语气可以省略。想固定人声并换情绪，优先选 `clone` 类型档案 |
| `language` | 朗读语言 | 中文用 `zh`。不指定时可能沿用音色设置 |
| `response_format` | 返回的音频格式 | 示例用 `wav`。默认是 `mp3`，改格式时同时改扩展名，MP3 编码需要 FFmpeg |
| `seed` | 随机种子 | 比较情绪时先固定，想试另一种演绎再换。跨设备、版本不保证完全一致 |
| `num_step` | 模型采样步数 | 练习用 `12`。更多步数通常更慢，效果需要试听 |
| `guidance_scale` | 引导强度 | 练习用 `1.65`，它不等于「开心程度」或音量百分比 |

第一次接入自己的程序，通常只要轮换 `input` 和 `instruct`。先检查 HTTP 状态，再保存音频。失败时应读取响应中的错误文字，避免把错误 JSON 存成一个打不开的 WAV。

<a id="batch"></a>

## 第六课　用 Python 给三段文案配音并自动拼接

这个练习会得到 `01.wav`、`02.wav`、`03.wav` 和成品 `final.wav`。每段使用同一个音色 ID，各有自己的演绎指导。脚本按顺序发送请求，段间插入 0.25 秒静音。

### 先运行本机现成的例子

这台机器已在项目虚拟环境中安装 `requests`。在 PowerShell 运行下面两行。若只拿到了这份 Markdown，按下一小节保存脚本即可。

```powershell
Set-Location -LiteralPath 'C:\Users\fuhan\Documents\github\VoiceStudio'
& .\.venv\Scripts\python.exe -X utf8 .\artifacts\xiaoman-voxcpm2\tutorial\xiaoman.py
```

屏幕会显示音色名、输出目录和当前段号。每次运行都会在 `%USERPROFILE%\VoiceStudio-Lab` 下新建一个日期时间文件夹。打开其中的 `final.wav`，先听第一句和最后一句的活力，再听第二句有没有放轻声音。

### 再改成自己的台词

把代码复制到编辑器，以 UTF-8 编码另存为 `%USERPROFILE%\xiaoman.py`。先只改 `lines` 这三行。每行括号内第一项是台词，第二项是情绪。增加一行就多生成一段，上一行末尾要有英文逗号。

```python
from datetime import datetime
from pathlib import Path
import io
import wave

import requests

api = "http://127.0.0.1:3900"
voice = "6511b072"
lines = [
    ("快看，窗外下雪了！", "惊喜，笑着招呼朋友"),
    ("嘘，听听雪落下来的声音。", "压低嗓音，缓慢温柔地耳语"),
    ("走，咱们去堆个雪人吧！", "轻快，兴奋，结尾上扬"),
]

session = requests.Session()
session.trust_env = False
profile = session.get(f"{api}/profiles/{voice}", timeout=20)
profile.raise_for_status()
print("本次使用", profile.json()["name"])
folder = Path.home() / "VoiceStudio-Lab" / datetime.now().strftime("%Y%m%d-%H%M%S-%f")
folder.mkdir(parents=True)
print("输出目录", folder)

for i, (text, mood) in enumerate(lines, 1):
    print(f"正在生成第 {i} 段", text)
    response = session.post(f"{api}/v1/audio/speech", json={
        "model": "voxcpm2", "voice": voice, "language": "zh",
        "input": text, "instruct": mood, "response_format": "wav",
        "seed": 829, "num_step": 12, "guidance_scale": 1.65,
    }, timeout=600)
    if not response.ok:
        print(response.text[:500])
    response.raise_for_status()
    with wave.open(io.BytesIO(response.content), "rb") as audio:
        if audio.getnframes() == 0:
            raise ValueError(f"第 {i} 段没有音频")
    (folder / f"{i:02}.wav").write_bytes(response.content)

# 按原采样率拼接，每两段之间留 0.25 秒。
with wave.open(str(folder / "final.wav"), "wb") as out:
    for i in range(1, len(lines) + 1):
        with wave.open(str(folder / f"{i:02}.wav"), "rb") as src:
            fmt = (src.getnchannels(), src.getsampwidth(), src.getframerate())
            if i == 1:
                expected = fmt
                out.setparams(src.getparams())
            else:
                if fmt != expected:
                    raise ValueError("音频格式不一致，请先统一模型和采样率")
                channels, width, rate = fmt
                out.writeframes(bytes((rate // 4) * width * channels))
            out.writeframes(src.readframes(src.getnframes()))
print("已合成", folder / "final.wav")
```

在 PowerShell 执行你自己的版本。

```powershell
Set-Location -LiteralPath 'C:\Users\fuhan\Documents\github\VoiceStudio'
& .\.venv\Scripts\python.exe -X utf8 "$HOME\xiaoman.py"
```

**进阶练习**　把 `rate // 4` 改为 `rate // 2`，间隔就变成半秒。若某句没读好，可以先拿单独的 WAV 去剪辑软件替换，避免每次重做整条视频。拼接代码适用于本例返回的同规格 PCM WAV，不适用于直接拼接 MP3。

<a id="more"></a>

## 第七课　字幕、备份和音色管理 API

### 例 1　把刚才的 WAV 变成 SRT 字幕

在运行过第五课合成代码的 PowerShell 窗口继续。`$wav` 指向刚生成的音频。换了窗口时，先执行 `$api = 'http://127.0.0.1:3900'`，再运行 `$wav = 'C:\Users\fuhan\Documents\github\VoiceStudio\artifacts\xiaoman-voxcpm2\tutorial\snow.wav'` 使用练习素材。

这次使用 `POST /v1/audio/transcriptions`。上传文件要用表单，`curl.exe` 中的 `-F` 代表一个表单字段，`@` 表示读取本地文件内容。`whisper-1` 是兼容接口接受的模型名，本机实际调用已选中的语音识别引擎。

```powershell
$srt = [IO.Path]::ChangeExtension($wav, ("auto-" + (Get-Date -Format 'yyyyMMdd-HHmmss-fff') + ".srt"))
curl.exe --noproxy "*" --fail --silent --show-error -F "file=@$wav" -F "model=whisper-1" -F "language=zh" -F "response_format=srt" "$api/v1/audio/transcriptions" -o "$srt"
if ($LASTEXITCODE -eq 0) { Get-Content -Encoding UTF8 -LiteralPath $srt }
```

成功时同目录出现带 `.auto-时间戳.srt` 后缀的文件，里面有序号、开始时间、结束时间和文字。保留自动版，另存一份再校对。要处理其他素材，先把 `$wav` 改为实际音频的完整路径。

**校对练习**　本机测试时，自动字幕第一条从约 0.94 秒的「下雪了」开始，漏了「哇，你快看」，最后还把「啦」写成了「了」。把下面的音频和两版字幕分别导入剪辑软件，检查开头、结尾和字幕时间。

| 项目下的练习文件 | 用途 |
| --- | --- |
| [snow.wav](artifacts/xiaoman-voxcpm2/tutorial/snow.wav) | 第五课的实际配音 |
| [snow-raw.srt](artifacts/xiaoman-voxcpm2/tutorial/snow-raw.srt) | 自动识别的原始字幕 |
| [snow.srt](artifacts/xiaoman-voxcpm2/tutorial/snow.srt) | 按原稿和试听校对的示范字幕 |
| [final.wav](artifacts/xiaoman-voxcpm2/tutorial/final.wav) | 第六课的三段拼接成品 |
| [xiaoman.py](artifacts/xiaoman-voxcpm2/tutorial/xiaoman.py) | 第六课可直接运行的完整脚本 |

这些是本机练习文件，放在项目的 `artifacts` 目录，默认不随 Git 同步。换机器时可以复制该目录，或用前面的代码重新生成。

### 例 2　导出小满并检查备份能否用于恢复

复制以下完整代码到 PowerShell。第一步下载 `.ovsvoice`，第二步读取包内信息，不会重复创建音色。

```powershell
$api = 'http://127.0.0.1:3900'
$folder = Join-Path $HOME 'VoiceStudio-Lab'
New-Item -ItemType Directory -Force -Path $folder | Out-Null
$backup = Join-Path $folder ("xiaoman-" + (Get-Date -Format 'yyyyMMdd-HHmmss-fff') + ".ovsvoice")
curl.exe --noproxy "*" --fail --silent --show-error -X POST "$api/personas/export/6511b072" -o "$backup"
if ($LASTEXITCODE -ne 0) { throw '导出失败，请核对音色 ID' }
$info = "$backup.json"
curl.exe --noproxy "*" --fail --silent --show-error -F "file=@$backup" "$api/personas/inspect" -o "$info"
if ($LASTEXITCODE -ne 0) { throw '无法读取音色包' }
Get-Content -Encoding UTF8 -Raw -LiteralPath $info | ConvertFrom-Json | Select-Object name, kind, preview_only
$backup
```

看到 `小满 · 元气女声`、`clone`、`preview_only = False`，说明包里有可复用的声音素材。将显示路径对应的 `.ovsvoice` 复制到备份位置。要恢复时，用第三课的网页导入方式，或者用表单 `file` 提交到 `POST /personas/import`。恢复返回的字段叫 `profile_id`。

### 例 3　通过 API 新建音色（可选，会写入音色库）

已经有小满就可以跳过这一节。准备自己的授权录音，保存为 `%USERPROFILE%\VoiceStudio-Lab\reference.wav`。把代码中的 `name` 改为新名字，`transcript` 改为录音的逐字原文。参照第六课，保存为 `%USERPROFILE%\create_voice.py`，用项目的 Python 执行。

```python
from pathlib import Path
import requests

api = "http://127.0.0.1:3900"
clip = Path.home() / "VoiceStudio-Lab" / "reference.wav"
name = "晴禾 · 试音 01"
transcript = "大家好，欢迎来到我的摄影小课堂。今天我们来拍一场日落。"

client = requests.Session()
client.trust_env = False
listing = client.get(f"{api}/profiles", timeout=20)
listing.raise_for_status()
if any(row["name"] == name for row in listing.json()):
    raise SystemExit("同名音色已经存在，请先核对音色列表")

with clip.open("rb") as f:
    result = client.post(
        f"{api}/profiles",
        data={"name": name, "kind": "clone", "language": "zh", "ref_text": transcript},
        files={"ref_audio": (clip.name, f, "audio/wav")},
        timeout=180,
    )
result.raise_for_status()
print("新音色 ID", result.json()["id"])
```

```powershell
Set-Location -LiteralPath 'C:\Users\fuhan\Documents\github\VoiceStudio'
& .\.venv\Scripts\python.exe -X utf8 "$HOME\create_voice.py"
```

记下打印出的新 ID，把第五课中的 `voice` 换成它。`ref_text` 说明参考音频原来说了什么，`input` 才是下一次要生成的新台词。

### 例 4　不提供真人录音，直接用 API 设计音色

小满的参考音就是这样做出来的。给 `POST /v1/audio/speech` 发送下面的 JSON。这次省略 `voice`，由 VoxCPM2 根据 `description` 创造一个声音。返回的是一段试音 WAV，此时音色库还没有新增档案。

```json
{
  "model": "voxcpm2",
  "language": "zh",
  "response_format": "wav",
  "description": "年轻成年女性，标准普通话，声音清脆明亮，带着笑意，活泼俏皮，轻松自然的短视频博主口吻，吐字干净，节奏轻快，录音棚清晰人声。",
  "input": "今天教你一个拍照的小技巧。把手机翻过来，镜头贴近水面。看，整个天空都装进了这一小片水洼里！",
  "seed": 3157,
  "num_step": 14
}
```

在 PowerShell 练习时，沿用第五课的合成代码，删掉 `voice` 和 `instruct` 两行。在 `$body` 里加入 `description = '年轻成年女声，清脆明亮，带着笑意，标准普通话'`，再换成上面的试读稿、种子和采样步数。你可以先试听几个版本，只把满意的那一条复制为 `reference.wav`，回到例 3 用实际试读稿填写 `transcript`。

**以后复用时**，把返回的 ID 填入 `voice`，去掉 `description`，用 `instruct` 控制本次语气。这样就把「创造声音」「保存声音」「用它说新台词」三个步骤串起来了。

### 接口速查

所有路径都接在 `http://127.0.0.1:3900` 后面。把 `{id}` 连同大括号替换为实际音色 ID。需要核对参数时打开 [API 文档](http://127.0.0.1:3900/docs) 或[网页内的 API 说明](http://localhost:3901/#/settings/openapi)。

| 任务 | 方法与路径 | 关键参数或返回值 |
| --- | --- | --- |
| 检查服务 | `GET /health` | `status` 为 `ok` 说明服务已启动，模型还可能需要加载 |
| 查实际引擎 | `GET /engines/tts`、`GET /engines/asr` | 两个接口分别查询合成和识别。`active` 是已选引擎，`active_model` 是可选的模型标识。IndexTTS 2.5 的 `active_model` 可以为空，此时右上角显示引擎名称 |
| 列出已保存的档案 | `GET /profiles` | 每个对象的 `id`、`name`、`kind` |
| 看某个档案 | `GET /profiles/{id}` | 查 `ref_text`、`language`、`audio_url` |
| 听参考样音 | `GET /profiles/{id}/audio` | 返回参考音频或锁定的样音 |
| 创建克隆档案 | `POST /profiles` | 表单 `name`、`kind=clone`、`ref_audio`、`ref_text`，返回 `id` |
| 改名或纠正参考文本 | `PUT /profiles/{id}` | JSON 只传要改的字段，例如 `{"name":"晴禾 02"}` |
| 替换克隆档案的录音 | `PUT /profiles/{id}/audio` | 表单 `ref_audio` 和相符的 `ref_text`，保留 ID。先备份 |
| 程序直接取音频 | `POST /v1/audio/speech` | JSON 用 `voice`、`input`、`instruct`，返回音频 |
| 希望网页历史也保留成品 | `POST /generate` | 表单用 `engine=voxcpm2`、`profile_id`、`text`、`instruct`，默认返回 WAV，响应头含 `X-Audio-Id` 和 `X-Audio-Path` |
| 查看近期成品 | `GET /history` | 找到 `audio_path`，用 `GET /audio/{文件名}` 取音频 |
| 语音转文字或字幕 | `POST /v1/audio/transcriptions` | 表单 `file`、`language`、`response_format`，可选 `json`、`text`、`srt`、`vtt` 等 |
| 导出、检查、导入 | `POST /personas/export/{id}`、`POST /personas/inspect`、`POST /personas/import` | 导出返回文件，检查和导入通过 `file` 上传音色包 |

**最常见的参数混淆**　`/v1/audio/speech` 使用 JSON 的 `voice + input`，`/generate` 使用表单的 `profile_id + text`。给已有项目接入时，先用第五课的接口跑通一条，再决定是否需要平台历史。

<a id="help"></a>

## 启动和排错

### 关机后如何重新打开

这台电脑已经准备好依赖。先打开[后端健康检查](http://127.0.0.1:3900/health)和[网页代理检查](http://localhost:3901/api/health)。两边都显示 `ok` 就直接[进入工作台](http://localhost:3901/#/clone)。只需要 API 时检查第一个地址即可。

**只有后端没在运行、3900 端口空闲时**，打开一个 PowerShell 窗口运行以下命令。保留窗口，等待 `/health` 返回 `ok`。

```powershell
Set-Location -LiteralPath 'C:\Users\fuhan\Documents\github\VoiceStudio'
$env:OMNIVOICE_PORT = '3900'
$env:OMNIVOICE_UI_PORT = '3901'
& .\.venv\Scripts\python.exe -m uvicorn main:app --app-dir backend --host 127.0.0.1 --port 3900
```

**只有网页没启动、3901 端口空闲时**，另开一个 PowerShell 窗口运行下方命令。保留窗口，打开 [http://localhost:3901/](http://localhost:3901/)。

```powershell
Set-Location -LiteralPath 'C:\Users\fuhan\Documents\github\VoiceStudio'
$env:OMNIVOICE_PORT = '3900'
$env:OMNIVOICE_UI_PORT = '3901'
bun run dev:frontend
```

想停服务时，等任务完成，在自己启动的相应终端按 `Ctrl + C`。如果端口已被占用或缺依赖，按 [Windows 启动说明](README_RUN_SOL.md) 排查，别重复启动同一个后端。

### 看现象找原因

| 现象 | 先做什么 |
| --- | --- |
| 页面显示 `Set up` 或 `Unavailable` | 打开 [TTS 模型设置](http://localhost:3901/#/settings/models/tts)，找到 VoxCPM2，点 Select，确认显示 Selected。若仍不可用，查看缺的是引擎环境还是模型文件 |
| 模型标着 Installed，第一次却等很久 | 先看[日志](http://localhost:3901/#/settings/logs)。本机曾出现缓存缺主权重、首次加载补下载的情况。等加载完成再试短句 |
| 设计页找不到小满 | 她的类型是 `clone`。去[语音克隆](http://localhost:3901/#/clone)或[已保存的声音](http://localhost:3901/#/personas)查找 |
| 听到了参考录音、其他人的声音，或名字冲突 | 区分「声音样本」和成品播放器。调用前用 `GET /profiles/{id}` 确认名字和音频，尤其是导入或换机后。重名可导致 `409`，不存在的 ID 还可能被当成预设名 |
| 只有语速变了，情绪不明显 | 检查顶部引擎和「演绎指导」。换成短句，写明音量、重音、语气，按第二课分段。文字指导的效果因句子而异 |
| PowerShell 里中文乱码或拿到的文件很小 | 使用第五课的 UTF-8 写法。确认状态码和返回格式，别把报错文本当音频播放 |
| `404`、`405`、`422` | 依次检查地址或 ID、请求方法、字段名称和 JSON/表单格式。检查所用端口是 3900 |
| `503` 或超时 | 先查 `/health`。`starting` 就等启动完成。若状态已正常，查模型日志、显存及是否有其他任务占用，避免连续重试 |
| API 已生成，网页找不到历史 | 打开脚本显示的输出路径。需要同时保留网页历史时看上方 `/generate` 一行 |
| 想导出 MP3 却报编码错误 | 先用 WAV，检查 [媒体工具设置](http://localhost:3901/#/settings/media) 中的 FFmpeg |

**最后独立试一次**　把自己的短视频文案拆成开场、讲解和收尾三句，保持同一音色，分别指定情绪，生成一个 `final.wav`。能找到成品、听出转折、换一条文案再生成，就掌握了这套流程。

进一步阅读可看 [VoxCPM2 的控制方式](docs/engines/voxcpm2.md)、[情绪和停顿](docs/expressive-speech.md)、[音频质量](docs/audio-quality.md) 和 [API 鉴权](docs/api-auth.md)。
