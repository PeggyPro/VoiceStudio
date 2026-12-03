# VoiceStudio 运行与维护

命令以 **PowerShell** 为准；cmd 下把 `$env:X = "v"` 换成 `set X=v`。
`bun` / `uv` 两段都成立，跟 IDE 无关。

---

## 0. 依赖到底从哪下（先看这张表）

本机 `.npmrc` 已经把 npm 默认源指向内网 Nexus；Python 侧 `uv.lock` 写死 `https://pypi.org/simple`，不受 `.npmrc` 影响。

**结论先说：没有任何一个源能独立装完这份依赖图。** 三个源各自缺不同的新版包，正确做法是**先钉住 lock，再按 Nexus → npmmirror → npmjs 的顺序补尾巴**（命令见一.1A）。

实测（同一份 1228 包的 lock）：

| 源 | 单独装的结果 | 缺什么 |
| --- | --- | --- |
| Nexus `100.64.0.8:8081` | 解析就崩：`No version matching "1.86.1" found for specifier "@scalar/api-reference" (but package exists)` | packument（版本列表）过期；绕过后仍有 **20~25 个 tarball 404**（上游每发一批新版就变一次） |
| `registry.npmmirror.com` | 装上 **603/604** 个 | 只缺 `electron-to-chromium@1.5.497` |
| `registry.npmjs.org` | 包最全，但吞吐 **0.07 MB/s**（8 条 Cloudflare 连接） | 不缺包，只是慢到像卡死 |

注意两端都会「有包没版本」：Nexus 缺 `@scalar/*` 这一批最新版，npmmirror 缺 `@scalar/icons@0.7.12`、`electron-to-chromium@1.5.497`。**换源要看缺哪个，不是固定哪个源更好。**

| 依赖 | 本机默认走的源 | 国内备用源 | 备注 |
| --- | --- | --- | --- |
| npm 包（bun） | `http://100.64.0.8:8081/repository/npm-group/`（Nexus，带缓存，最快） | `https://registry.npmmirror.com`、`https://registry.npmjs.org` | 三个源互补，按一.1A 的三段式补 |
| PyPI（uv） | `https://pypi.org/simple`（写死在 `uv.lock`） | `http://100.64.0.8:8081/repository/pypi-group/simple`、`https://mirrors.aliyun.com/pypi/simple` | 换源必须放弃 `--locked` |
| torch / torchaudio / torchvision | `https://download.pytorch.org/whl/cu128` | `https://mirrors.aliyun.com/pytorch-wheels/cu128` | 约 2.5 GB，整条链最慢的一段 |
| Electron 二进制 | GitHub Releases | `https://npmmirror.com/mirrors/electron/` | 约 120 MB，孤立的卡点 |
| Playwright 浏览器 | Playwright CDN | `https://npmmirror.com/mirrors/playwright` | 只在跑 UI 测试时需要 |
| electron-builder 辅助包 | GitHub Releases | `https://npmmirror.com/mirrors/electron-builder-binaries/` | 只在 `bun run dist` 时需要 |

`bun install` 同时还会解析 **1076** 个包——本仓库已把 `bun.lock` 移出版本控制（`.gitignore:21`，提交 `38e10ff37`），所以每次全新检出都要**从零解析**一遍，慢是结构性的，不是网络坏了。

---

## 一、首次安装

顺序固定：JS 依赖 → Electron 二进制 → Python 后端。

### 1. JS 依赖

**A. 正确流程：先钉 lock，再按 Nexus → npmmirror → npmjs 补尾巴**

四段命令，**逐条执行，直到某一段 `EXIT=0`**。`--frozen-lockfile` 只补装缺的包，装过的不会重下，所以多跑几段不浪费。

```powershell
# 1) 只解析元数据生成 lock（9.7 秒，1228 包；元数据小，npmjs 也快）
bun install --lockfile-only --registry https://registry.npmjs.org/

# 2) 主力下载：Nexus，一次装掉绝大部分（实测 585 包 / 13.8 秒）
bun install --frozen-lockfile --registry http://100.64.0.8:8081/repository/npm-group/ --network-concurrency 16

# 3) 补 Nexus 404 的那批最新版（实测 603 包 / 10.9 秒）
bun install --frozen-lockfile --registry https://registry.npmmirror.com --network-concurrency 16

# 4) 补两边都缺的极少数（实测 1 包 / 1.9 秒）
bun install --frozen-lockfile --registry https://registry.npmjs.org --network-concurrency 4
```

**判成功只看最后一段的 `EXIT=0`，别看第 2 段失败就以为完了。** 第 2 段（Nexus）**经常 exit 1**，这是设计内的：它只负责把大部分包搬下来，剩下二十几个新版镜像跟不上，交给第 3 段。实测整条链：

```
2-nexus   exit=1   4.8s   failed to download concurrently@10.1.0 / playwright@1.65.2 / @vitejs/plugin-react@6.3.1 / posthog-js@1.456.7 ...
3-mirror  exit=0   7.8s   24 packages installed
```

装完再跑一次 `--frozen-lockfile` 应该立刻返回：

```
Checked 1075 installs across 1226 packages (no changes) [915.00ms]
```

**第 1 段 0.7 秒就返回 exit 0** 说明 lock 已经是最新的，直接跑第 2 段；但第 2 段若报下面这句，说明 lock 与 `package.json` 不同步（或被上次中断写坏），把第 1 段再跑一遍：

```
error: lockfile had changes, but lockfile is frozen
```

**结尾的斜杠必须带**（第 2 段）。实测少斜杠时 bun 会把最后一段路径吃掉：

```
error: GET http://100.64.0.8:8081/repository/is-odd - 400
error: is-odd@^3.0.1 failed to resolve
```

**为什么不直接 `bun install`**：`bun.lock` 不在版本控制里，全新检出时 bun 每次都要按「当前最新版」重新解析——你今天能装、明天上游发了新版就又崩，而且每次崩在不同包上。第 1 段把版本钉死，后面所有段都只搬运，不再解析。

**B. 没有 lock 时硬装的后果（正在发生的那次故障）**

```powershell
bun install --registry http://100.64.0.8:8081/repository/npm-group/ --network-concurrency 16
```

```
error: No version matching "1.86.1" found for specifier "@scalar/api-reference" (but package exists)
error: No version matching "0.34.1" found for specifier "@scalar/types" (but package exists)
error: No version matching "^1.69.9" found for specifier "@posthog/core" (but package exists)
```

`but package exists` = Nexus 有这个包，只是它缓存的**版本列表**（packument）还没同步到最新；可奇怪的是精确版本端点当时是通的：

```powershell
# 这个 200 并不代表解析能过
curl.exe -s -o NUL -w "%{http_code}`n" http://100.64.0.8:8081/repository/npm-group/@scalar%2fapi-reference/1.86.1
```

Nexus 的缓存失效接口在本机不可用（`POST /service/rest/v1/repositories/npm/proxy/npm-proxy/invalidate-cache` → 404），所以**不要试图去刷新它**，直接按 A 走：用 npmjs 解析一次、Nexus 下载。

**C. 孤立的 npmjs 直连——这台机器上不要当主力**

```powershell
bun install --registry https://registry.npmjs.org/
```

实测：8 条连接全落在 Cloudflare（104.16.x.x），吞吐 **0.07 MB/s**，`Installing [1064/1076]` 就是这一段——最后十几个包每个都在龟速爬，看起来像卡死，其实是没死。它只适合在 A 的第 4 段补一两个小包。

**看是哪个包卡住**（不下载，只解析，带完整 HTTP 日志）：

```powershell
bun install --dry-run --verbose --registry http://100.64.0.8:8081/repository/npm-group/
```

输出里逐行是 `HTTP/1.1 GET <真实地址>`，卡在哪一行就是哪个源/哪个包的问题。实测本机不带 `--registry` 时打的就是 Nexus，说明 `.npmrc` 已经生效。

### 2. Electron 二进制（第二常见的「卡死」点）

`electron` 的 postinstall 从 GitHub Releases 拉约 120 MB，国内经常掉到几十 KB/s 或直接挂住。装 JS 依赖前先设：

```powershell
$env:ELECTRON_MIRROR = "https://npmmirror.com/mirrors/electron/"
$env:ELECTRON_BUILDER_BINARIES_MIRROR = "https://npmmirror.com/mirrors/electron-builder-binaries/"
$env:PLAYWRIGHT_DOWNLOAD_HOST = "https://npmmirror.com/mirrors/playwright"
bun install --registry http://100.64.0.8:8081/repository/npm-group/ --network-concurrency 16
```

只想先跑 web、暂时不跑桌面壳：

```powershell
$env:ELECTRON_SKIP_BINARY_DOWNLOAD = "1"
```

之后需要桌面时再单独补装：

```powershell
bun x electron --version
```

（走同一个 `ELECTRON_MIRROR`。）

### 3. Python 后端

```powershell
bun run setup:api
```

它内部是 `uv sync --locked` + `uv run --no-sync python scripts/setup.py`。这里不要换源也能装，只需要放宽超时：

**A. 保 `--locked`（推荐先试这个）**

```powershell
$env:UV_HTTP_TIMEOUT = "300"
$env:UV_CONCURRENT_DOWNLOADS = "4"
bun run setup:api
```

**B. 换国内 / 内网镜像**（A 反复超时再上）

`setup:api` 里 `--locked` 是写死的，换 index 后 uv 会判定 lock 过期并直接退出：

```
The lockfile at `uv.lock` needs to be updated, but `--locked` was provided. To update the lockfile, run `uv lock`.
```

所以换源时绕开 `setup:api`，按下面三步手动跑：

```powershell
$env:UV_HTTP_TIMEOUT = "300"
$env:UV_NO_CACHE = "1"

# 1) 用镜像 + torch 镜像同步（不带 --locked）
uv sync --default-index http://100.64.0.8:8081/repository/pypi-group/simple `
        --index pytorch-cuda=https://mirrors.aliyun.com/pytorch-wheels/cu128

# 2) 跑仓库自己的安装后脚本
uv run --no-sync python scripts/setup.py

# 3) 还原入库的 lock（镜像地址不能提交）
git checkout -- uv.lock
```

- `--index pytorch-cuda=<url>` 是 uv 支持的 `名字=地址` 形式，用来把 `pyproject.toml` 里那个 `pytorch-cuda` 索引原地替换掉，torch 才走国内镜像。
- `UV_NO_CACHE=1` 就是「不走缓存」的 Python 侧开关；只想换缓存位置用 `UV_CACHE_DIR`。
- 公网备选索引：`https://mirrors.aliyun.com/pypi/simple`、`https://pypi.tuna.tsinghua.edu.cn/simple`。
- `uv.lock` 是入库文件，换源跑完必须还原，否则下一轮 `git diff` 全是镜像域名。

---

## 二、启动项目

**必须在仓库根目录跑**（`D:\Users\fuhan\Documents\github\VoiceStudio`），不要在 `backend\` 里跑——`predev:web`、`setup:api`、`scripts\clear-dev-ports.mjs` 的相对路径都是按根写的。

```powershell
bun run dev:web       # web：setup:api + api + 前端（实测 Vite :3901、uvicorn :3900）
bun run dev:desktop   # 桌面（Electron）
```

其他入口：`bun run dev:api`（只起后端）、`bun run dev:frontend`（只起前端）、`bun run start`（跑已构建产物）。

`dev:web` / `desktop` 前面挂了 `predev:web`、`predesktop`，会**自动再跑一次 `bun install`**。别看到 `bun install` 就以为没装好：

- 依赖齐了的时候它只做重链接，实测 **`599 packages installed [3.9s]`**，然后自己往下走。
- 会打印 `Installing [2/1075]`——**这个数字不是进度条卡住，别按 Ctrl+C**，等 4 秒。
- 只有卡到 30 秒以上、且 `Get-Process bun | Select CPU` 显示 CPU 接近 100% 才是 §三那种 404 重试空转。

一次完整的健康启动实测输出（从根目录）：

```
bun install v1.4.3          Checked 1075 installs across 1226 packages (no changes) [833.00ms]
[setup] PyTorch: cuda        cuDNN 8 compat: 7 libraries ready
[fe]     VITE v8.4.1  ready in 1917 ms      ->  http://localhost:3901/
[api]    Application startup complete.      ->  Uvicorn running on http://127.0.0.1:3900
```

---

## 三、安装卡住的排查顺序

按顺序试，前一步好了就停。

**第 0 步：先看是不是 §5.0 那个「自动升级」在作祟**（最常见）

```powershell
# 连跑两次，两次字节数必须一样；变大就是又在升级
bun install; (Get-Item bun.lock).Length
bun install; (Get-Item bun.lock).Length
```

不一样 → 直接跳 §5.0，那条 `bunfig.toml` 一加，这个故障永久消失。

**第 1 步：结束残留进程**

```powershell
taskkill /F /IM bun.exe
taskkill /F /IM node.exe
```

**第 2 步：判断是「慢」还是「死」**

```powershell
# 看 bun 在跟谁说话、有几条连接
Get-NetTCPConnection -State Established | Where-Object { $_.OwningProcess -in (Get-Process bun).Id }
```

- 连着 `104.16.x.x`（Cloudflare = npmjs）：那是**慢**，不是死。本机实测 0.07 MB/s，最后十几个包能爬十分钟。直接杀掉换 Nexus。
- 连着 `100.64.0.8:8081` 又不动：Nexus 侧/隧道问题，见第 4 步。

```powershell
bun install --dry-run --verbose --registry http://100.64.0.8:8081/repository/npm-group/
```

- 卡在 `GET .../repository/npm-group/<包名>`：registry 侧问题。
- 解析完了、停在下载/`Installing [n/1076]`：tarball 侧慢 → 换 Nexus + 提并发。
- 完全没输出、CPU 100%：残留状态空转 → 第 3、4 步。

**最常见的那种「卡死」：`Installing [1050/1075]` + 屏幕上一片 404，CPU 打满**

```
error: failed to download @scalar/blocks@0.11.2: 404 Not Found
error: failed to download axios@1.22.0: 404 Not Found
error: failed to download flatted@3.5.1: 404 Not Found
error: failed to download posthog-js@1.456.7: 404 Not Found
...
Installing [1050/1075]
```

**这不是卡住，是在对 404 做重试。** 实测 3 分钟烧掉 **317 秒 CPU**，剩下那 25 个包 Nexus 永远拿不到，等一小时也不会前进。这样确认：

```powershell
Get-Process bun | Select-Object Id,CPU,StartTime
```

`CPU` 秒数接近「已运行秒数 × 100%」就是重试空转。**别等，直接 Ctrl+C**，然后跑 §一.1A 第 3 段——npmmirror 7.8 秒就把这 24 个补齐。

**第 3 步：换成 lock + Nexus（90% 的情况到这一步就结束了）**

```powershell
taskkill /F /IM bun.exe
bun install --lockfile-only --registry https://registry.npmjs.org/
bun install --frozen-lockfile --registry http://100.64.0.8:8081/repository/npm-group/ --network-concurrency 16
```

已下载过的包走缓存，不会重下。实测从零到装完十几秒；剩下 404 的尾巴按 §一.1A 第 3、4 段补。

**注意 `Installing [2/1076]` 这个数字**：有 lock 且 `--frozen-lockfile` 时它是「链接/解包已有缓存」，几秒就过；**没有 lock 时它是真下载**，1076 个包从头来，这就是你每次都要等十几分钟的原因。

**第 4 步：换新缓存目录（怀疑缓存坏了）**

```powershell
bun install --registry http://100.64.0.8:8081/repository/npm-group/ --cache-dir D:\bun-cache-fresh --no-cache
```

**第 5 步：确认是 Electron 二进制在拖**（`Installing` 早就跑完却没有下一步）

```powershell
$env:ELECTRON_MIRROR = "https://npmmirror.com/mirrors/electron/"
bun install --registry http://100.64.0.8:8081/repository/npm-group/
```

**第 6 步：清干净重装**（最后手段，会重新下载全部依赖）

```powershell
cmd /c rmdir /s /q node_modules
cmd /c rmdir /s /q electron\node_modules
bun install --registry http://100.64.0.8:8081/repository/npm-group/ --network-concurrency 16
```

---

## 四、缓存、慢文件系统

`Slow filesystem detected` 的成因是默认缓存目录里几十万个小文件，Windows 每次安装都要遍历。

缓存位置改成全局配置，别往仓库里塞文件：

```powershell
# %USERPROFILE%\.bunfig.toml
@'
[install]
cacheDir = "D:\\bun-cache"
'@ | Set-Content -Encoding utf8 "$env:USERPROFILE\.bunfig.toml"
```

- 全局 bunfig 对本机所有项目生效，仓库不受污染。
- 一定要放**本机盘**（SSD），不要放网络盘或虚拟机共享目录。
- 想只对某个项目生效，才在仓库根建 `bunfig.toml`（这个文件名**没被 `.gitignore` 忽略**，用 `Add-Content .git\info\exclude "`nbunfig.toml"` 挡在版本控制外，仓库依旧干净）。

环境变量要长期生效（**不要用 `setx`**）：

```powershell
[Environment]::SetEnvironmentVariable('ELECTRON_MIRROR','https://npmmirror.com/mirrors/electron/','User')
```

---

## 五、`bun.lock` 与 `--frozen-lockfile`

### 5.0 根因：`predev:web` 里那条不带参数的 `bun install` 会自动升级依赖

这是「装好了、一启动又卡安装」的真正原因，跟目录、跟源都无关：

| 现象 | 实测 |
| --- | --- |
| 启动时 `Installing [1071/1075]` 不动 | `bun.lock` 从 **325,251 → 436,395 字节**，被重新解析并升级了一批版本 |
| CPU 打满 | 后台两个 bun 进程，其中一个已烧 **2823 秒 CPU**（47 分钟） |
| 为什么卡住 | 升级出来的新版本 Nexus 上没有 → 404 → 无限重试 |

`bun install` 不带 `--frozen-lockfile` 时，bun 会按 `package.json` 的 semver 范围**重新解析**，把 lock 里「有更新」的包升级掉。上游仓库在完整 registry 上跑没事，这台机器上就是灾难。

**本机修法（一行，已在本机落地）**：仓库根建一个不提交的 `bunfig.toml`：

```powershell
@'
[install]
frozenLockfile = true
registry = "https://registry.npmmirror.com"
'@ | Set-Content -Path bunfig.toml -Encoding utf8
Add-Content .git\info\exclude "`nbunfig.toml"   # 只对本机生效，不进仓库
```

效果实测：反正 `bun install`（就是 `predev:web` 跑的那条）现在 **exit 0 / 4.6 秒 / lock 保持 325,251 字节不变**，之后再没出现过升级和 404 重试。整条 `bun run dev:web` 从根目录：

```
VITE v8.4.1  ready in 1580 ms      -> http://localhost:3901/
Application startup complete.      -> Uvicorn running on http://127.0.0.1:3900
Loaded 42 models from backend\config\models.yaml
```

**确认这行生效的办法**：连续跑两次 `bun install`，`(Get-Item bun.lock).Length` 必须两次都一样；一变就是又在升级。

**边界（实测）**：`frozenLockfile` 只在「lock 存在」时拦截升级。如果 `bun.lock` 被删了，bun 仍会重新解析（实测一次拉 1650 个包并写回新 lock）——所以 **lock 丢了先按 §5.1 从备份还原，别直接 `bun install`**。

### 5.1 lock 本身

本仓库 **`.gitignore` 忽略了 `bun.lock`**（`.gitignore:21`，提交 `38e10ff37`），所以**它随时可能被 `git clean` / 重新检出吞掉**——本机已经丢过一次，丢了之后每次安装都退回「从零解析最新版」，也就是 §一.1B 那个故障。

现在这份 lock 的实况：**325,251 字节 / 1226 个包 / 1075 条安装记录**。

- **别删它。** 有它以后重复安装只要 915 ms（`Checked 1075 installs across 1226 packages (no changes)`），删了就要重新解析。
- **已备份到仓库外**：`D:\bun-lock-backup\VoiceStudio.bun.lock`。丢了就 `Copy-Item D:\bun-lock-backup\VoiceStudio.bun.lock .\bun.lock -Force`，不用重新解析。
- **lock 里不写 URL**（bun 1.4.3 的文本格式只记 `name@version` + `sha512`），所以同一份 lock 三个源通用，不需要改地址——`--registry` 换哪个就从哪个下。
- 它不进版本库，所以不会被提交；上游仓库 / CI 镜像里有自己的 lock。
- **lock 存在后，本地也该加 `--frozen-lockfile`**（新版建议，取代旧版「本地别加」的说法）：不加的话 bun 一旦认为有更新就会重写 lock 并重新解析，等于把 §一.1B 的坑手动踩一遍。只有在**确实要升级依赖**时才去掉它。
- 万一真看到：

```
error: lockfile had changes, but lockfile is frozen
```

那是有 `package.json` 改动没同步进 lock，按 §一.1A 第 1 段重生成即可。

**装完后「某个包在 `node_modules` 里找不到」不是坏**：bun 用隔离布局，真实包在 `node_modules/.bun/node_modules/<包名>`，`node_modules` 顶层只放符号链接。实测 `@scalar/icons` 就在那里，版本 0.7.12。

---

## 六、装完检查

**三层自检，一条一条看输出**（`bun run dev:web` 能不能起，就取决于这三层）：

```powershell
# 第 1 层：JS 依赖（应打印 Checked ... (no changes) 且 $LASTEXITCODE 为 0）
bun install --frozen-lockfile --registry http://100.64.0.8:8081/repository/npm-group/

# 第 2 层：Electron 二进制（应打印 v44.12.0；报 ENOENT/path.txt 缺失就是没装，见 §一.2）
& .\node_modules\.bun\electron@*\node_modules\electron\dist\electron.exe --version

# 第 3 层：Python 后端（应打印 torch 2.8.0+cu128 等版本号）
.\.venv\Scripts\python.exe -c "import torch, fastapi, transformers, soundfile, alembic; print('torch', torch.__version__); print('fastapi', fastapi.__version__)"

# 最后一步：前端 dev server 起得来（应打印 VITE ready + http://localhost:3901/）
bun run --cwd electron dev:web
```

实测本机三层全过：`Checked 1075 installs across 1226 packages` / `v44.12.0` / `torch 2.8.0+cu128`，Vite `ready in 1559 ms`。

**Electron 二进制单独补装**（`bun install` 跳过或没跑 postinstall 时，`dist\electron.exe` 不存在就是这个原因）：

```powershell
$env:ELECTRON_MIRROR = "https://npmmirror.com/mirrors/electron/"
Push-Location .\node_modules\.bun\electron@*\node_modules\electron
node install.js
Pop-Location
```

实测 151 MB / **28.8 秒**（GitHub 直连同样会卡在这里）。必须在 electron 包自己的目录里跑，否则 `Cannot find module 'install.js'`。

```powershell
git status --porcelain
git diff --stat
```

- `bun.lock` 已被忽略，**不会**出现在上面，也不需要提交。
- **装完立刻备份 lock**（它被忽略，任何 `git clean -xfd` 都会把它一起删掉；本机已经丢过一次）：

```powershell
New-Item -ItemType Directory -Force D:\bun-lock-backup | Out-Null
Copy-Item bun.lock D:\bun-lock-backup\VoiceStudio.bun.lock -Force
```

  真要 `git clean` 时用 `git clean -xfd -e bun.lock` 保住它。
- `uv.lock` 是入库文件：只要换过 Python 索引，就会看到它被改写 → `git checkout -- uv.lock` 还原再继续。
- `patches/` 补丁若报缺失，是仓库没拉全，不是安装问题。
- 最快的健康检查（几秒，能验证 electron workspace 的依赖链是通的）：

```powershell
bun run --cwd electron locale:check
```

---

## 七、常见报错对照

| 报错 | 原因 | 处理 |
| --- | --- | --- |
| 长时间停在 `Installing [1064/1076]` | 在直连 npmjs，Cloudflare 连接吞吐掉到 0.07 MB/s，没死只是在爬 | 杀掉换 Nexus，见第三节第 3 步 |
| `No version matching "1.86.1" found for specifier "@scalar/api-reference" (but package exists)` | Nexus 缓存的版本列表过期（包在、版本没登记）；精确版本端点照样 200，别被误导 | 按 §一.1A 用 npmjs 生成 lock 再 frozen 安装 |
| `failed to download <pkg>@<ver>: 404 Not Found`（`http://100.64.0.8:8081/...`） | 该版本 Nexus 没同步（实测 24 个：`@scalar/*`、`playwright`、`axios@1.22.0`、`posthog-js`、`flatted` 这类新发布） | 换 `--registry https://registry.npmmirror.com` 再跑一次 frozen |
| 停在 `Installing [1050/1075]`，刷一堆 404，CPU 打满 | bun 在重试那些 Nexus 永远拿不到的包（实测 3 分钟烧 317 秒 CPU），不是卡死 | Ctrl+C，直接跑 §一.1A 第 3 段 |
| `failed to download electron-to-chromium@1.5.497: 404`（npmmirror） | npmmirror 比 Nexus 还缺这一个 | 最后一段用 `https://registry.npmjs.org`，只有 1 个包，几秒 |
| `error: <pkg>@<ver> failed to resolve`（例如 `@scalar/icons@0.7.12`） | 镜像落后：npmmirror 只到 `0.7.11`，npmjs/Nexus 有 `0.7.12` | 换回 Nexus；别用 `--force`（它会去要最新版，更容易踩同步延迟） |
| `error: GET .../repository/<pkg> - 400` | registry 地址结尾少了 `/`，bun 吃掉了最后一段路径 | 地址补斜杠 |
| `node_modules/electron/install.js` 卡住 / 下载 0 KB | Electron 二进制走 GitHub | 设 `ELECTRON_MIRROR`，见一.2 |
| `The lockfile at 'uv.lock' needs to be updated, but '--locked' was provided` | 换过 Python 索引，`uv.lock` 与索引不匹配 | 去掉 `--locked`，按一.3B 手动跑，跑完 `git checkout -- uv.lock` |
| `error: lockfile had changes, but lockfile is frozen` | 用了 `--frozen-lockfile` | 去掉参数 |
| `Slow filesystem detected` | 缓存目录文件数太多 | 见第四节，`cacheDir` 放本机 SSD |
| 100% CPU 但 `node_modules` 不动 | 上次安装残留导致空转 | `taskkill` 后换新 `--cache-dir` 重装 |
| `Couldn't find patch file: patches/xxx.patch` | `patchedDependencies` 的补丁没检出 | 拉全仓库（`patches/` 要一起拉） |
| torch 下载到一半超时 | `download.pytorch.org` 约 2.5 GB | 加大 `UV_HTTP_TIMEOUT`，或按一.3B 换 aliyun torch 镜像 |
| `error: Windows process inspection failed for pid NNNN`（`predev:web` 直接退出） | `scripts/clear-dev-ports.mjs` 列完监听端口后，那个进程刚好在此时结束，`CreationDate` 读到 null 就抛异常——纯竞态 | 已修（`inspectWindows` 加了判空 + 读取失败按「未知进程」跳过）。再遇到就重跑一次 |
| `Ports still occupied by process NNNN` | 上一轮 dev 残留的 Vite/Uvicorn 还占着 3900/3901 | 按第三节第 1 步结束后重跑 |
