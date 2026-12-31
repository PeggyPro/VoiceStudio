# VoiceStudio：Windows Web 启动修复

适用：`custom` 分支、Windows PowerShell，从源码启动浏览器版。**已经装好依赖的机器先走下面的日常启动，不要再用 `bun run dev:web` 做启动验收。** 这个入口仍会自动安装 JS、清端口，并运行 Python 环境准备。

## 1. 先把页面跑起来

在 IDE 的 **PowerShell** 终端切到仓库根目录，不要在 `backend` 子目录执行下列命令。这里的 `D:` 路径与截图里的 `C:` 路径已验证指向同一份工作区；不是两套依赖。

```powershell
Set-Location -LiteralPath 'D:\Users\fuhan\Documents\github\VoiceStudio'
curl.exe --noproxy '*' --silent --show-error --max-time 5 -w '\nHTTP %{http_code}\n' http://127.0.0.1:3900/health
```

按结果选择：

- **`HTTP 200` 且 `status` 为 `ok`**：如果是当前工作区的 VoiceStudio 后端，直接复用，跳到「前端」。本次检查时，3900 已经有这个后端在运行，不必再开一个。
- **连接失败，且 3900 无监听**：在当前终端执行「后端」，等 `/health` 变成 200，再另开终端启动前端。
- **`503` 且 `status` 为 `starting`**：后端已在初始化，先看它所在的终端，再重查 `/health`。其他响应或端口被占时，先按第 3 节确认占用者。

### 后端：只在 3900 没有监听时执行

```powershell
Set-Location -LiteralPath 'D:\Users\fuhan\Documents\github\VoiceStudio'
$env:OMNIVOICE_PORT = '3900'
$env:OMNIVOICE_UI_PORT = '3901'
& .\.venv\Scripts\python.exe -m uvicorn main:app --app-dir backend --host 127.0.0.1 --port 3900
```

保留终端。此命令直接使用已经配置好的 `.venv`，没有 `uv sync`，也不会重新选择 PyTorch 版本。它不带源码热重载；Python 代码变更后，在这个终端按 `Ctrl+C` 再启动即可。

### 前端：另开一个 PowerShell 终端

```powershell
Set-Location -LiteralPath 'D:\Users\fuhan\Documents\github\VoiceStudio'
$env:OMNIVOICE_PORT = '3900'
$env:OMNIVOICE_UI_PORT = '3901'
bun run dev:frontend
```

保留终端，打开 <http://localhost:3901/>。用 Vite 打印的 `localhost`，不要把它机械替换成 `127.0.0.1`；当前配置允许 `localhost` 绑定到 IPv6 回环。若 3901 已有本项目的 Vite 且代理检查通过，直接用现有页面，不要再启动一个。

**成功标准：页面实际渲染，且前端代理也能访问后端。** 在第三个终端检查：

```powershell
curl.exe --noproxy '*' --silent --show-error --max-time 5 -w '\nHTTP %{http_code}\n' http://localhost:3901/api/health
```

期望 `HTTP 200` 和 `"status":"ok"`。只看 `VITE ready` 或后端的 `Application startup complete` 都不够。这里验的是 Web 启动，不是 Electron 客户端或模型推理；浏览器版不依赖 `electron.exe`。

## 2. 为什么「装完了」还会启动失败

| 卡在哪条输出 | 证据与原因 | 怎么处理 |
| --- | --- | --- |
| `Installing [...]`，伴随 `404` 或 `No version matching ...` | 根目录 [`package.json`](./package.json#L24-L25) 的 `predev:web` **每次**会执行 `bun install`。历史日志确认 Nexus 当时返回过版本元数据缺失和包下载 404。仅凭 `Installing` 的数字、CPU 或 lock 字节数无法判定正在下载、重链接或升级。 | 依赖已经能跑，就按第 1 节启动；实际缺包才按第 4 节补。 |
| 已有 `Checked 1075 installs ... (no changes)`，随后 `Windows process inspection failed …` 或 `Ports still occupied by process …` | 这是另一个故障。历史失败日志里 JS 检查已完成，退出的是清端口脚本。本轮确认 3900 有旧的 VoiceStudio 后端，并单独执行了脚本生成的 PowerShell：原脚本把各行用 `; ` 拼接，在 `@{` 后插入了非法分号（`IncompleteHashLiteral`）；把分隔符改为换行后，同一 PID 能读出。旧修法只是把非零退出当成未知进程，所以报错可能变成端口仍被占。没有监听时不执行这段进程检查，解释了为什么有时能跑通。 | [`scripts/clear-dev-ports.mjs`](./scripts/clear-dev-ports.mjs#L191) 已修复检查和停止命令的拼接，保留进程归属与创建时间校验。日常分开启动则完全不经过自动清端口。 |
| 出现 `[setup] PyTorch:` 后停住 | 已经离开 JS 安装和清端口阶段。[`setup:api`](./scripts/setup-api.mjs#L42-L66) 会运行锁定的 Python 同步和原生库准备。这一步可能安装或修复 Python 依赖。 | 原有 `.venv` 能启动，就不必重复运行 setup。确实缺 Python 环境或依赖变化时，才单独执行 `bun run setup:api`，查看第一条具体错误。 |

因此，从根目录运行是为了统一路径和相对命令，**换目录本身解决不了这次故障**。保留锁文件也只解决依赖版本漂移，不解决 PowerShell 解析或端口冲突。

## 3. 端口被占：先确认归属，不批量杀进程

```powershell
Get-NetTCPConnection -State Listen -LocalPort 3900,3901 -ErrorAction SilentlyContinue |
    Select-Object LocalAddress, LocalPort, OwningProcess
```

用上一步的 `OwningProcess` 去任务管理器「详细信息」核对。也可以在 PowerShell 输入 PID 查看可执行路径和命令行：

```powershell
$ownerId = [int](Read-Host '输入要核对的 OwningProcess')
Get-CimInstance Win32_Process -Filter "ProcessId = $ownerId" |
    Select-Object ProcessId, ExecutablePath, CommandLine
```

- 如果是本项目、健康检查正常，直接复用。
- 如果是本项目且确实要重启，先在原终端按 `Ctrl+C`，再查端口。确认是本项目的残留进程、且原终端已关闭时，可以在仓库根目录用修好的 `bun scripts/clear-dev-ports.mjs 3900 3901`。它会尝试停止这两个端口上识别到的 VoiceStudio 进程；仍在用这些服务时不要跑这条命令。
- 如果是其他应用，不要停它，也不要批量结束 `bun.exe`、`node.exe` 或 `python.exe`。需要独立测试时，用另一对空闲端口，例如后端 `13910`、前端 `13911`。两个终端中的 `OMNIVOICE_PORT` 和 `OMNIVOICE_UI_PORT` 保持一致；后端 `--port` 与 `OMNIVOICE_PORT` 一致。若已有 VoiceStudio 后端在跑，第二实例用单独的 `OMNIVOICE_DATA_DIR`，不要共用数据目录。

## 4. 只有缺依赖时才安装

当前 `custom` 分支忽略 `bun.lock`，新检出不会带上本机的锁文件。本机这一版本的有效备份在 `D:\bun-lock-backup\VoiceStudio.bun.lock`，只在锁文件缺失且备份匹配当前 checkout 时恢复；不要覆盖手上已有的锁。若锁与清单不匹配，核对分支和依赖变更，使用该版本的锁或显式重新生成，再安装。

```powershell
# 在仓库根目录执行；有 lock 才补装
if (-not (Test-Path -LiteralPath .\bun.lock)) { throw '缺少 bun.lock；请先恢复与当前 checkout 匹配的版本。' }
bun install --frozen-lockfile --registry http://100.64.0.8:8081/repository/npm-group/
```

Nexus 报缺版本或 404 时，用同一份锁换直连镜像，结尾的 `/` 保留。镜像也缺那个版本，再用 npm 官方源；有一条成功就停止，不必三条都跑。

```powershell
bun install --frozen-lockfile --registry https://registry.npmmirror.com/
# 上面的镜像也缺包时才用这个：
bun install --frozen-lockfile --registry https://registry.npmjs.org/
```

若要**跳过 Bun 旧缓存**单独做一次对照，用新的空 `--cache-dir` 加 `--no-cache`。`--no-cache` 单独只跳过 Bun 的元数据缓存，既不清已有 `node_modules`，也不控制 Nexus 或公共镜像服务器的缓存。

```powershell
$freshBunCache = Join-Path $env:TEMP ('VoiceStudio-bun-' + [guid]::NewGuid().ToString('N'))
bun install --frozen-lockfile --registry https://registry.npmmirror.com/ --cache-dir $freshBunCache --no-cache
```

`.venv` 缺失或 Python 报出实际缺包时，先单独运行 `bun run setup:api`。npm 的 registry 参数不影响 Python；不要为解决清端口问题删 `.venv`、`node_modules` 或手改 `uv.lock`。

## 5. 本机验证与修复边界

- Windows PowerShell 5.1、Bun 1.4.3。使用受控的真实 TCP 监听器复现：旧清理脚本退出 1，测试端口仍在监听；修改后退出 0，正确清理本项目的测试进程。另一个不属于项目的测试进程保持运行。
- 用当前依赖、独立测试数据目录和空的离线模型缓存，在 13910/13911 完成了两次启动。两次均通过前端 HTTP、后端 `/health`、前端 `/api/health`；Chrome 实际渲染 VoiceStudio 首次运行向导，浏览器未报页面异常。原 3900 进程未被终止。
- 本次源码改动只修 Windows 清端口。`bun run dev:web` 的自动安装和 Python 准备逻辑仍在；第 1 节是已经装好时的日常入口。若以后调整一键入口，应把显式安装/同步与日常启动拆开，并在 Windows 上同时覆盖「空端口、同项目旧进程、其他进程占用」三种情况。

## 6. 启动命令速查（PowerShell）

**先检查后端。** 本项目后端返回 `HTTP 200`、`status` 为 `ok`，直接跳到终端 2；返回 `503`、`status` 为 `starting`，等它就绪。只有 3900 空闲时才执行终端 1；端口冲突见第 3 节。

```powershell
curl.exe --noproxy '*' --silent --show-error --max-time 5 -w '\nHTTP %{http_code}\n' http://127.0.0.1:3900/health
```

******-------------------------------------------------------------------******
**终端 1：启动后端，保持窗口打开。**

```powershell
# 使用现有 Python 环境启动 3900，不重新安装依赖。
Set-Location -LiteralPath 'D:\Users\fuhan\Documents\github\VoiceStudio'
$env:OMNIVOICE_PORT = '3900'
$env:OMNIVOICE_UI_PORT = '3901'
& .\.venv\Scripts\python.exe -m uvicorn main:app --app-dir backend --host 127.0.0.1 --port 3900
```

**终端 2：后端就绪后，另开窗口启动前端。前端已在运行则跳过。**

```powershell
# 在 3901 启动网页，并把 API 请求转给 3900。
Set-Location -LiteralPath 'D:\Users\fuhan\Documents\github\VoiceStudio'
$env:OMNIVOICE_PORT = '3900'
$env:OMNIVOICE_UI_PORT = '3901'
bun run dev:frontend
```

******-------------------------------------------------------------------******

保持终端打开，访问 <http://localhost:3901/>。可在空闲终端验证前端代理，预期返回 `HTTP 200`：

```powershell
curl.exe --noproxy '*' --silent --show-error --max-time 5 -w '\nHTTP %{http_code}\n' http://localhost:3901/api/health
```

**只有缺依赖才补装。** 在仓库根目录按缺项单独执行。补装 JS 前确认已有匹配的锁文件；换源或跳过 Bun 旧缓存见第 4 节。

```powershell
bun install --frozen-lockfile --registry http://100.64.0.8:8081/repository/npm-group/  # 补装 JS
bun run setup:api  # 准备 Python 环境
```
