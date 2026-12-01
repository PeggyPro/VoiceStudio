# VoiceStudio 运行与维护

命令以 **PowerShell** 为准；cmd 下把 `$env:X = "v"` 换成 `set X=v`。
`bun` / `uv` 两段都成立，跟 IDE 无关。

---

## 0. 依赖到底从哪下（先看这张表）

本机 `.npmrc` 已经把 npm 默认源指向内网 Nexus；Python 侧 `uv.lock` 写死 `https://pypi.org/simple`，不受 `.npmrc` 影响。

| 依赖 | 本机默认走的源 | 国内备用源 | 备注 |
| --- | --- | --- | --- |
| npm 包（bun） | `http://100.64.0.8:8081/repository/npm-group/`（Nexus，带缓存） | `https://registry.npmmirror.com` | 命中 Nexus 缓存时最快 |
| PyPI（uv） | `https://pypi.org/simple`（写死在 `uv.lock`） | `http://100.64.0.8:8081/repository/pypi-group/simple`、`https://mirrors.aliyun.com/pypi/simple` | 换源必须放弃 `--locked` |
| torch / torchaudio / torchvision | `https://download.pytorch.org/whl/cu128` | `https://mirrors.aliyun.com/pytorch-wheels/cu128` | 约 2.5 GB，整条链最慢的一段 |
| Electron 二进制 | GitHub Releases | `https://npmmirror.com/mirrors/electron/` | 约 120 MB，孤立的卡点 |
| Playwright 浏览器 | Playwright CDN | `https://npmmirror.com/mirrors/playwright` | 只在跑 UI 测试时需要 |
| electron-builder 辅助包 | GitHub Releases | `https://npmmirror.com/mirrors/electron-builder-binaries/` | 只在 `bun run dist` 时需要 |

`bun install` 同时还会解析 **1076** 个包——本仓库已把 `bun.lock` 移出版本控制（`.gitignore:21`，提交 `38e10ff37`），所以每次全新检出都要**从零解析**一遍，慢是结构性的，不是网络坏了。

---

## 一、首次安装

顺序固定：JS 依赖 → Electron 二进制 → Python 后端。

### 1. JS 依赖（三选一）

**A. 内网 Nexus（默认，走缓存）**

```powershell
bun install --registry http://100.64.0.8:8081/repository/npm-group/ --network-concurrency 8
```

**结尾的斜杠必须带。** 实测少斜杠时 bun 会把最后一段路径吃掉：

```
error: GET http://100.64.0.8:8081/repository/is-odd - 400
error: is-odd@^3.0.1 failed to resolve
```

**B. 国内镜像，且不走本地缓存**（怀疑缓存中毒 / 想验证干净安装时用）

```powershell
bun install --registry https://registry.npmmirror.com --no-cache --network-concurrency 8 --cache-dir D:\bun-cache-fresh
```

- `--no-cache`：完全忽略本地 manifest 缓存，元数据重新取。
- `--cache-dir`：指向一个**新目录**，连已下载的 tarball 也不复用。只用 `--no-cache` 仍会读旧 tarball 缓存。

**C. 官方源**（出口网络通畅时）

```powershell
bun install --registry https://registry.npmjs.org/ --network-concurrency 8
```

`--network-concurrency` 默认 48，在代理/Nexus 前面容易把连接池打满，表现为长时间停在 `Installing [2/1076]` 不动。降到 8 明显更稳，总耗时通常反而更短。

**想先拿到 lock 再装**（避免每次重复解析）：

```powershell
bun install --lockfile-only --registry http://100.64.0.8:8081/repository/npm-group/
bun install --registry http://100.64.0.8:8081/repository/npm-group/
```

**看是哪个包卡住**（不下载，只解析，带完整 HTTP 日志）：

```powershell
bun install --dry-run --verbose --registry http://100.64.0.8:8081/repository/npm-group/ --network-concurrency 8
```

输出里逐行是 `HTTP/1.1 GET <真实地址>`，卡在哪一行就是哪个源/哪个包的问题。实测本机不带 `--registry` 时打的就是 Nexus，说明 `.npmrc` 已经生效。

### 2. Electron 二进制（最常见的「卡死」点）

`electron@44.3.0` 的 postinstall 从 GitHub Releases 拉约 120 MB，国内经常掉到几十 KB/s 或直接挂住。装 JS 依赖前先设：

```powershell
$env:ELECTRON_MIRROR = "https://npmmirror.com/mirrors/electron/"
$env:ELECTRON_BUILDER_BINARIES_MIRROR = "https://npmmirror.com/mirrors/electron-builder-binaries/"
$env:PLAYWRIGHT_DOWNLOAD_HOST = "https://npmmirror.com/mirrors/playwright"
bun install --registry http://100.64.0.8:8081/repository/npm-group/ --network-concurrency 8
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

```powershell
bun run dev:web       # web：setup:api + api + 前端
bun run dev:desktop   # 桌面（Electron）
```

其他入口：`bun run dev:api`（只起后端）、`bun run dev:frontend`（只起前端）、`bun run start`（跑已构建产物）。

`dev:web` / `desktop` 前面挂了 `predev:web`、`predesktop`，会**自动再跑一次 `bun install`**。源没配好时表现为「启动卡在安装」，不是启动脚本的问题。

---

## 三、安装卡住的排查顺序

按顺序试，前一步好了就停。

**第 1 步：结束残留进程**

```powershell
taskkill /F /IM bun.exe
taskkill /F /IM node.exe
```

**第 2 步：判断卡在解析还是下载**

```powershell
bun install --dry-run --verbose --registry http://100.64.0.8:8081/repository/npm-group/ --network-concurrency 8
```

- 卡在 `GET .../repository/npm-group/<包名>`：registry 侧问题 → 换 B 源（npmmirror）再试。
- 解析完了、停在下载/`Installing [n/1076]`：tarball 侧问题 → 换 `--cache-dir` 新目录 + 降并发。
- 完全没输出、CPU 100%：残留状态空转 → 第 3、4 步。

**第 3 步：降并发 + 换源**

```powershell
bun install --registry https://registry.npmmirror.com --network-concurrency 6
```

**第 4 步：换新缓存目录（绕开坏缓存）**

```powershell
bun install --registry https://registry.npmmirror.com --cache-dir D:\bun-cache-fresh --no-cache
```

**第 5 步：确认是 Electron 二进制在拖**（`Installing` 早就跑完却没有下一步）

```powershell
$env:ELECTRON_MIRROR = "https://npmmirror.com/mirrors/electron/"
bun install --registry https://registry.npmmirror.com
```

**第 6 步：清干净重装**（最后手段，会重新下载全部依赖）

```powershell
cmd /c rmdir /s /q node_modules
cmd /c rmdir /s /q electron\node_modules
bun install --registry http://100.64.0.8:8081/repository/npm-group/ --network-concurrency 8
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
- 想只对某个项目生效，才在仓库根建 `bunfig.toml`（这个文件名没被 `.gitignore` 忽略，记得自行处理提交）。

环境变量要长期生效（**不要用 `setx`**）：

```powershell
[Environment]::SetEnvironmentVariable('ELECTRON_MIRROR','https://npmmirror.com/mirrors/electron/','User')
```

---

## 五、`--frozen-lockfile` 现在是什么状态

`--frozen-lockfile` 是 CI 专用模式：只要 bun 认为需要改 lock，就报错退出、一个包都不装：

```
error: lockfile had changes, but lockfile is frozen
note: try re-running without --frozen-lockfile and commit the updated lockfile
```

本仓库当前**.gitignore 忽略了 `bun.lock`**（`.gitignore:21`），本地安装根本没有 lock 可冻结，加这个参数只会让安装失败。本地**永远不加**。
只有在带 `bun.lock` 的上游仓库 / CI 镜像里它才有意义，用来防止依赖被悄悄改动。

---

## 六、装完检查

```powershell
git status --porcelain
git diff --stat
```

- `bun.lock` 已被忽略，**不会**出现在上面，也不需要提交。
- `uv.lock` 是入库文件：只要换过 Python 索引，就会看到它被改写 → `git checkout -- uv.lock` 还原再继续。
- `node_modules` 里的 `patches/` 补丁若报缺失，是仓库没拉全，不是安装问题。

---

## 七、常见报错对照

| 报错 | 原因 | 处理 |
| --- | --- | --- |
| `error: GET .../repository/<pkg> - 400` | registry 地址结尾少了 `/`，bun 吃掉了最后一段路径 | 地址补斜杠 |
| 长时间停在 `Installing [2/1076]` | 1076 个包全新解析 + 48 并发打满代理 | 降 `--network-concurrency`，换源，见第三节 |
| `node_modules/electron/install.js` 卡住 / 下载 0 KB | Electron 二进制走 GitHub | 设 `ELECTRON_MIRROR`，见一.2 |
| `The lockfile at 'uv.lock' needs to be updated, but '--locked' was provided` | 换过 Python 索引，`uv.lock` 与索引不匹配 | 去掉 `--locked`，按一.3B 手动跑，跑完 `git checkout -- uv.lock` |
| `error: lockfile had changes, but lockfile is frozen` | 用了 `--frozen-lockfile` | 去掉参数；本仓库也没有可冻结的 lock |
| `Slow filesystem detected` | 缓存目录文件数太多 | 见第四节，`cacheDir` 放本机 SSD |
| 100% CPU 但 `node_modules` 不动 | 上次安装残留导致空转 | `taskkill` 后换新 `--cache-dir` 重装 |
| `Couldn't find patch file: patches/xxx.patch` | `patchedDependencies` 的补丁没检出 | 拉全仓库（`patches/` 要一起拉） |
| torch 下载到一半超时 | `download.pytorch.org` 约 2.5 GB | 加大 `UV_HTTP_TIMEOUT`，或按一.3B 换 aliyun torch 镜像 |
