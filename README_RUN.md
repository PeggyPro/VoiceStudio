# VoiceStudio 运行与维护

所有命令都可以直接粘贴到 IDE 底部终端里执行，不区分 PowerShell / cmd。

## 一、首次安装

```
bun install
bun run setup:api
```

装在 `backend` 子目录跑也可以，bun 会自动往上找到仓库根目录的 `package.json` 和 `bun.lock`。

## 二、启动项目

启动 web：

```
bun run dev:web
```

启动桌面：

```
bun run dev:desktop
```

## 三、`--frozen-lockfile` 不是装不上

`bun install --frozen-lockfile` 是 CI 专用模式：只要 bun 认为需要改动 `bun.lock`，它就直接报错退出、一个包都不装，并打印：

```
error: lockfile had changes, but lockfile is frozen
note: try re-running without --frozen-lockfile and commit the updated lockfile
```

本地开发**不要加这个参数**，直接 `bun install`。加参数只在这些情况下用：

```
bun install --frozen-lockfile
```

- 验证当前 `bun.lock` 与 `package.json` 是否严格一致
- 在 CI 上防止依赖被悄悄改动

## 四、安装卡住 / 依赖状态错乱的修复

按顺序试，前一步好了就停。

**第 1 步：结束卡住的 bun 进程**

```
taskkill /F /IM bun.exe
```

**第 2 步：强制重装（不清 node_modules）**

```
bun install --force
```

注意 `--force` 会重新向 registry 取最新版本，可能改动 `bun.lock`；想严格按锁文件装就去掉 `--force`。

**第 3 步：清掉 node_modules 再装**

```
cmd /c rmdir /s /q node_modules
cmd /c rmdir /s /q electron\node_modules
bun install
```

**第 4 步：连下载缓存一起重建**（会重新下载全部依赖，最慢）

```
cmd /c rmdir /s /q "%USERPROFILE%\.bun\install\cache"
bun install
```

## 五、安装太慢 / `Slow filesystem detected`

默认缓存目录 `C:\Users\<用户>\.bun\install\cache` 里有 45 万个小文件、4 GB 以上，Windows 上每次安装都要遍历一遍，非常慢。

在仓库根目录新建 `bunfig.toml`，把缓存挪到 D 盘：

```toml
[install]
cacheDir = "D:\\bun-cache"
```

然后再跑 `bun install`。这行配置属于本机环境，不想提交就写进 `.git/info/exclude`。

## 六、装完必须检查

```
git status --porcelain bun.lock
git diff bun.lock
```

`bun.lock` 有变更且属于正常依赖升级时，和代码一起提交；不想让它被改就又回到 `--frozen-lockfile` 的用法（只在 CI 上）。

## 七、常见报错对照

| 报错 | 原因 | 处理 |
| --- | --- | --- |
| `lockfile had changes, but lockfile is frozen` | 本地状态和 `bun.lock` 不一致，且用了 `--frozen-lockfile` | 去掉参数跑 `bun install` |
| `Couldn't find patch file: patches/xxx.patch` | `patchedDependencies` 指向的补丁文件缺失 | 拉全仓库（补丁在 `patches/` 目录，需一起检出） |
| `Slow filesystem detected` | 缓存目录文件数太多 | 见第五节，把 `cacheDir` 放到本地盘 |
| 安装长时间 100% CPU 但 `node_modules` 不动 | 上一次安装残留状态导致空转 | 见第四节，`taskkill` 后 `--force` 重装 |
