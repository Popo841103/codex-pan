# JOVIAN PMS · 验证与发布核验清单

### 2027-01-01 · 两次测试站发布复核

| 阶段 | 证据 |
|---|---|
| 现场基线 | 上线前 `/healthz` 为 HTTP 200 且 `test-only`，3 个核心资产与 `30fe0a7` 一致。隔离索引构建，归档和解包核对 75 个文件、205 处本地引用，34 个既有运行时文件变化，不含门店数据库、环境配置或部署工作流 |
| [edb1c0e](https://github.com/Popo841103/codex-pan/commit/edb1c0e6661abec3595c69f336968260bec38941) · [Actions 53122257827](https://github.com/Popo841103/codex-pan/actions/runs/53122257827) | 远端树与本机核验副本一致。Ubuntu Node 1,490/1,490、Python 5/5，部署步骤成功。前台两浏览器四组完整验收使用这个运行时版本 |
| [27e86b3](https://github.com/Popo841103/codex-pan/commit/27e86b3d700749d0b8360b4d69cbfd19863eba67) · [Actions 53123133905](https://github.com/Popo841103/codex-pan/actions/runs/53123133905) | 仅一个既有服务文件及一份测试变化。Windows Node 1,490/1,492，无跳过，保留已知两项私有文件权限差异。Python 5/5，登录与两步验证、注册、团队权限、前台权限 DOM 4 组通过。Ubuntu Node 1,492/1,492、Python 5/5，部署成功 |
| 线上只读 | 两次 Actions 均确认部署步骤实际执行并有备份成功标记。健康端点返回 `jovian-pms`、`test-only`。两次核对可公开提供的 24 个变更文件均逐字节匹配。本轮其余两个 src 文件供服务器内部使用，未公开。自助入住静态壳使用 `/checkin/`，不带客人专属链接。未访问私有服务代码 |
| 浏览器保护 | 新版本公开登录页 200、注册页 403，TLS 证书校验通过。两页均见 `Strict-Transport-Security: max-age=86400`、`Permissions-Policy: geolocation=(), microphone=(), usb=()`、`no-store`、禁止嵌入及禁止替换基准 URL。Chrome 临时无登录上下文分别在 390、320、1366 像素切换马、英、中登录界面，无页面异常。未对线上发起注册、登录或业务写请求 |
| 限制 | 更新脚本沿用原库且先做备份，日志证实备份步骤完成。未读真实备份，未演练该真实备份恢复，没有门店逐笔前后对账证据。合成环境检查了并发最后一间、同一笔 RM40 两次提交、旧渠道状态与恢复。真实渠道、两步验证覆盖率、运营接口令牌配置及跨物业账号数量未知，不可推断已经接管门店 |

本地复验浏览器保护可从仓库根目录运行 `node --test pms/test/https-headers.test.js`。四组权限流程沿用下文 DOM 方式，脚本名依次为 `dom-login-mfa.mjs`、`dom-trial-signup.mjs`、`dom-team-access.mjs`、`dom-desk-access.mjs`。本机离线图集为 `outputs/JOVIAN-PMS-Edge-20270101.html`。以下按时间保留发布前测试快照。

### 2027-01-01 · 桌面 Edge、日期回归与旧渠道升级（仅本机）

**版本核对。** 远端 [30fe0a7](https://github.com/Popo841103/codex-pan/commit/30fe0a74cadb6e1cc330f4618f5da02488020c54) 的 [Actions 52887282627](https://github.com/Popo841103/codex-pan/actions/runs/52887282627) 成功。以下是未发布的本机结果。运行时和四组浏览器脚本的共同 SHA-256 为 `b0e32ea11d2cd1627f2fd6139d04589f46320fa723543a4a19d46531eb7463fa`，与 Git 提交号分开记录。

| 覆盖 | 结果 |
|---|---|
| 桌面 Edge 159.0.4402.78 | 4/4。由使用者启动本机测试窗口，在独立上下文中连接回环服务。结果位于工作区外层 `outputs/Edge-Desk-19485-23129/checks.json`，标识 msedge，结论 EDGE PASS。早先隔离环境启动空白页失败未当作网站错误 |
| Chrome 159.0.8154.113 | 4/4。同版本摘要，`outputs/jovian-0101-price-date-browser/checks.json`。另有 320、390、1366 像素网格，验证语言、取消、滚动、筛选、历史与返回 |
| 两个浏览器分别复跑 | 两组多区间提交、缺价拒绝与重载，三语 27 个调价检查点含冲突、跨年两晚的独立 CSV 记录和关联计划修复。前台三语各 12 步，房费 RM240、净押金与交班差额均为 0，重载无重复收款 |
| 本地自动测试 | Windows Node 24.22.1 全量 1,488/1,490，零跳过。仅 NOBEDS 配置和客人密钥文件私有权限两项失败，未削弱 Ubuntu CI。Python 5/5。三语 DOM 共 13 组通过。7 项日期单测在吉隆坡、洛杉矶、UTC 环境各通过一次 |
| 旧记录与对账 | Chrome 三种时区实测近期列表、改价记录、筛选、明细与实际下载 CSV。异常数据仅注入虚构响应，0 次业务命令。6 批共 5,832 行做 84 次查询，累计 42,156 条匹配，三店 24 格核对一致 |
| 渠道与升级 | 两套旧库演练通过。30fe0a7 与候选往返保留 3 张主预订、288 条占位、22 条房价变动及 5 次重放。另用 30fe0a7 建立旧渠道表，两店重复升级后保留映射和回执，原先开启的一店待复核，自动推送选中 0 店。4,380 个日历格及 372 个报表格与独立计算一致。Chrome 三语渠道试算、差异查询和镜像复核均使用虚构响应 |

从仓库根目录运行。下方的 RELEASE_PMS 只接受 `30fe0a7` 的程序目录，脚本核对摘要并自建临时或内存库。浏览器分别指定本机程序，所有输出用新目录。四组入口会排除真实服务环境变量，禁用 Edge 回退。以下测试不使用任何线上门店。

```powershell
Push-Location pms
try { node --test --test-concurrency=2 --test-reporter=spec } finally { Pop-Location }
python -m unittest discover -s pms/test -p 'test_*.py'
foreach ($test in 'rate-readonly','rate-batch','rate-calendar','rate-history','rate-history-safety','rate-query-refresh','rates','rate-conflict','rate-policy-edit','bulk-rate-default','bulk-types','composer-parity','parity-workbench') {
  node "pms/verification/dom-$test.mjs" $env:JSDOM_ENTRY
  if ($LASTEXITCODE) { throw $test }
}
node pms/verification/run-desk-and-rates.mjs $env:PLAYWRIGHT_ENTRY .\edge-new msedge
node pms/verification/run-desk-and-rates.mjs $env:PLAYWRIGHT_ENTRY .\chrome-new chrome
node pms/verification/upgrade-rate-synthetic.mjs $env:RELEASE_PMS
node pms/verification/upgrade-push-synthetic.mjs $env:RELEASE_PMS
node pms/verification/upgrade-rehearsal.mjs
node pms/verification/desk-backup-drill.mjs
node pms/verification/rate-history-reconciliation.mjs
node pms/verification/channel-price-reconciliation.mjs
# 以下 Chrome 专项在仅设置 CHROME_PATH 的新进程中运行
node pms/verification/browser-rate-grid.mjs $env:PLAYWRIGHT_ENTRY .\chrome-grid
node pms/verification/browser-rate-audit-dates.mjs $env:PLAYWRIGHT_ENTRY .\chrome-dates
node pms/verification/browser-channel-preview.mjs $env:PLAYWRIGHT_ENTRY .\chrome-trial
node pms/verification/browser-channel-review.mjs $env:PLAYWRIGHT_ENTRY .\chrome-review
node pms/verification/browser-channel-review.mjs $env:PLAYWRIGHT_ENTRY .\chrome-mirror --smartorder
```

**未验证。** 本候选尚无线上或 Ubuntu 结果。旧版自动推送若曾启用，需先核实各店安排，升级后重新试算、明确启用。未查询真实开关或多店账号数。未切换三店，未进行真实 OTA、支付或门锁联调。合并和发布须使用者明确批准。

### 2026-12-31 · 官网夜审边界、旧报价和房价历史

本机验证范围为合成门店和临时 SQLite。未读取或改写 ISOLA、Lakeview 或其他线上门店的账号、订单、资金、库存。未修改 OTA 连接。远端 [30fe0a7](https://github.com/Popo841103/codex-pan/commit/30fe0a74cadb6e1cc330f4618f5da02488020c54) 与 [Actions 52887282627](https://github.com/Popo841103/codex-pan/actions/runs/52887282627) 只证明前次测试服务发布。本次候选没有推送、合并或部署，须先获本人明确同意。当前记录取代下面同日旧版结果。

| 验收 | 当前证据 |
|---|---|
| Node 与 Python | Windows Node 24.22.1 全量 1,481/1,483，跳过 0。仅 NOBEDS 配置与住客密钥私有文件两项平台差异。Python 5/5。未放宽 Linux 检查，本地结果不能代替本候选的 Ubuntu CI |
| 三语 DOM | 11 组通过。只读、单独新增、单独归档、单独批量分别核对控件、房型、价格与无写入。查询覆盖同码跨店、金额与百分比区别、刷新、语言切换、收藏、失效条件和 CSV |
| 官网 HTTP | 已审日查询和旧页提交、未审首日、闰日、共用空间、已卖完、无价转有价、同价停售、总价相同而逐夜不同、超限优惠、丢失标识、合法大表单和超长输入均覆盖。旧版无标识兼容的限制见[口径说明](../docs/pms/rate-scope-2026-12-28.md) |
| Chrome 共享服务 | Chrome 159.0.8154.113，四组全过，运行摘要 `37b4da1fb734662176701f7f548f1740530c273ff26b069aae0dae74147a14e0`。两笔多区间提交和 20 条历史，另组一笔提交 12 条改动、4 项抵达限制，三语 27 个调价检查点、36 步前台。每种语言房费 RM240，净押金和差额均为 0。换色期间版本不一致的旧轮次未计入 |
| Chrome 专项 | 320 英文、390 马来文、1366 中文验证历史与日历往返、12 条筛至 1 条和标题无遮挡。390 像素三语均核对房间和床位 RM255.50、两次阻止旧报价、改价后原请求仍按 RM477 接单、人数提示无标签原文、自助入住标志宽 160 和页面宽 390。三语离线图集在 320、390、1366 三种宽度下均加载 27 张图片且无页面横滚 |
| 升级与对账 | `30fe0a7` 与本机候选在同一临时库往返，最终 3 个主预订、288 个库存占位和 22 条变价记录，混合收款、押金、5 次回执重放一致。演练备份恢复成功。三店同房号 24 格一致。6 批 5,832 行历史做 84 次查询，累计匹配 42,156 条 |
| Edge | 同一版本的独立 Edge 在加载网页之前启动失败，完成 0/4。桌面离线 PASS 仅适用于当时版本。本轮 Chrome 离线和共享服务结果不计作 Edge |
| 交付 | 隔离索引相对 `30fe0a7` 生成本地补丁，按既有发布器打包并解压。75 个文件逐字节相同，33 个运行时变更均为现有文件，核对 203 处本地引用。未改变原暂存区、工作流或远端 |

**隔离边界。** `run-desk-and-rates.mjs` 清除子进程的 PMS 和运营接口环境变量。四个子脚本与下方四个浏览器专项均用独立浏览器上下文、内存库、虚构账号和回环 HTTP，拦截外部请求。`upgrade-rate-synthetic.mjs` 校验旧版程序摘要，只使用生成的临时库并禁用 fetch。不得传入现有酒店库、将演练库恢复到真实门店或依据演练断开原有渠道。

在仓库根目录运行。每次用不同的输出目录。JSDOM_ENTRY 指向 jsdom/lib/api.js，PLAYWRIGHT_ENTRY 指向本机 Playwright 入口。CHROME_PATH 指向本机 Chrome，EDGE_PATH 指向本机 Edge。网格专项优先采用 EDGE_PATH，若要用 Chrome 复跑四个专项，只在该组进程内移除 EDGE_PATH。按实际可执行文件记录浏览器。

```powershell
Push-Location pms
try { node --test --test-concurrency=2 --test-reporter=spec } finally { Pop-Location }
python -m unittest discover -s pms/test -p 'test_*.py'
foreach ($case in 'rate-calendar','rate-readonly','rate-batch','rates','rate-query-refresh','rate-history','rate-history-safety','bulk-rate-default','bulk-types','composer-parity','parity-workbench') {
  node "pms/verification/dom-$case.mjs" $env:JSDOM_ENTRY
  if ($LASTEXITCODE) { throw $case }
}
node pms/verification/upgrade-rate-synthetic.mjs $env:BASELINE_PMS_DIR
node pms/verification/desk-backup-drill.mjs
node pms/verification/rate-history-reconciliation.mjs
node pms/verification/run-desk-and-rates.mjs $env:PLAYWRIGHT_ENTRY $env:CHROME_TEST_OUTPUT chrome
foreach ($case in 'rate-grid','bulk-default','booking-quote','guest-mobile') {
  $savedEdgePath = $env:EDGE_PATH
  try {
    $env:EDGE_PATH = $null
    node "pms/verification/browser-$case.mjs" $env:PLAYWRIGHT_ENTRY (Join-Path $env:TEST_SCREENSHOTS $case)
    if ($LASTEXITCODE) { throw $case }
  } finally { $env:EDGE_PATH = $savedEdgePath }
}
node pms/verification/run-desk-and-rates.mjs $env:PLAYWRIGHT_ENTRY $env:EDGE_TEST_OUTPUT msedge
```

**实测缺口。** 线上跨物业账号数量、反代实际配置、管理员验证码启用状态及分店密钥未核验。真实渠道同步、支付和门锁均未测试。

### 2026-12-31 · 收到新版价格后立即撤销旧确认

**范围**　仅本机制成的候选与虚构门店，无线上写入。本节为本轮最新记录，早先同日结果仅对应各自文件版本。远端 `jovian-pms-test` 与成功的 [Actions 52887282627](https://github.com/Popo841103/codex-pan/actions/runs/52887282627) 仍对应 `30fe0a7`。本轮未推送，未合并，未核对真实店数据。

| 验证 | 结果 |
|---|---|
| Windows Node 24.22.1、Python | Node 1,467/1,469，跳过 0。仍为 NOBEDS 配置文件、住客密钥文件的两项私有权限检查。Python 5/5。未削弱校验，本候选尚无 Linux CI 结果 |
| DOM | 下方 14 个脚本全部通过。独立及内嵌窗口均在本店新版本到达时失效，其他店不会清除确认。检查保留草稿、0 个旧提交、三语复制金额、导出行数、越权房型不展示 |
| Chrome 159 合成共享服务 | 四组通过（运行摘要前缀 280bbeded8eb），包括 27 个三语调价检查点、36 步前台。拦截本机通知数量并推进浏览器时钟，实际价格读取、改价和 CSV 下载走被测逻辑。模拟闰日三晚，新价 1,234.56 与派生价 1,358.02 同批保存，复制母计划金额仅返回三行。新增 390 × 844 滚动验收后另一次运行的调价模块也已通过，三个语言版本逐一命中三行金额 |
| Edge | 桌面实见离线 PASS（含 MYR 1,234.56 x 3 langs），离线文件摘要 `4473efd0e9fa0fca9332c7534e81b8a94312f64e8446ed80d6b89e263949bcc5`。桌面连接两个独立的回环测试地址均超时。受限进程启动独立 Edge 在网页加载前失败。此问题不代表线上服务异常，Edge 共享验收仍待完成 |
| 旧库及历史 | 用 30fe0a7 生成空白临时测试库，先后两版各自读取同一份临时数据。3 单、288 个库存时段、22 条改价及 5 笔请求重放核对通过。新订单应付 510.35，已收 195 加补收 50，独立押金 30，待收 265.35。另通过临时备份恢复、三店同房号及 5,832 行历史共 84 组查询 |

加入窄屏命中检查后的最终 Chrome 四组全部通过，运行摘要 `06c79f8fbfc7f1362dc735a4b70d5ebd9de9cedc516a7e28668f411b15493b93`。桌面 Edge 离线演练与此次共享窗口检查仍需分开记录。

发布前在本机从 `30fe0a7` 重建候选，再按现有工作流的四个路径打包，交给仓库的 `pms/deploy/ci/extract-release.py` 解包。75 个文件字节一致，33 个运行时变更均沿用原文件，核对了 203 处本地引用。此项未连接主机，无法由此判断主机预装更新程序或在线后端。后续若本人明确同意发布，先核对目标分支未前移和完整候选变更范围，再核对新 Actions 部署步骤、测试站健康与静态资源。后端仅能在获授权的主机上复核，禁止公开 /server/。

在仓库根目录运行。旧版本目录只接受受信任的程序副本。禁止传业务库或用任何旧快照覆盖有新交易的门店。浏览器测试必须使用新的输出目录和对应浏览器可执行文件。

```powershell
Push-Location pms
try { node --test --test-concurrency=2 --test-reporter=spec } finally { Pop-Location }
python -m unittest discover -s pms/test -p 'test_*.py'
foreach ($case in 'rate-batch','rate-history-safety','rate-history','rate-conflict','rates','rate-calendar','rate-policy-edit','plan-concurrency','desk-refresh','desk-stale-form','desk-access','login-mfa','team-access','trial-signup') {
  node "pms/verification/dom-$case.mjs" $env:JSDOM_ENTRY
  if ($LASTEXITCODE) { throw $case }
}
node pms/verification/upgrade-rate-synthetic.mjs $env:BASELINE_PMS_DIR
node pms/verification/desk-backup-drill.mjs
node pms/verification/rate-history-reconciliation.mjs
node pms/verification/offline-rate-review.mjs $env:OFFLINE_TEST_HTML
node pms/verification/run-desk-and-rates.mjs $env:PLAYWRIGHT_ENTRY $env:CHROME_TEST_OUTPUT chrome
node pms/verification/run-desk-and-rates.mjs $env:PLAYWRIGHT_ENTRY $env:EDGE_TEST_OUTPUT msedge
```

### 2026-12-31 · 延迟回包、未提交计划与改价历史检索

本次仅运行合成验证。以下结果取代同日较早的浏览器状态。已发布版本为 `30fe0a7`，新候选未推送。

| 环境 | 实际结果 |
|---|---|
| Windows 候选 | Node 24.22.1 通过 1,466/1,468。仅 NOBEDS 私有配置文件和住客密钥权限两项失败，未削弱校验。Python 5/5。六组房价 DOM 通过 |
| Chrome 159.0.8154.113 | `run-desk-and-rates` 4/4，摘要 `5e66c7693d2bf5c92bce1b6b7d82c4fdd2763d676bb4cf67dac0f06a9f4e7936`。三语分别拦住本机服务成功响应，核对仅保存一次、禁止编辑和关闭、恢复响应后正常结束。三语前台共 36 步 |
| Microsoft Edge 桌面 | 打开本地离线页，核对文件与 PASS 标题，包含 20 条变更、2031 和 2034 两个日期、草稿取消、只读派生计划、房型检索及三语前台。离线文件 SHA-256 为 `8c589a68fd4c2184f06cff43aa910cfece9779394328a7ecd492ebeb3ade0c34`。该页使用内存模拟，不验证后端。独立 Edge 进程在页面打开前退出，未取得共享服务 Edge 的四项结果 |
| 数据保留 | 旧版两店升级、备份恢复、三店同名计划与同号房间通过。5,832 行历史和 84 组查询通过。跨店账号计数只在临时数据库核对空库、填充、升级、调价及重启，线上仍无统计结果 |
| 已发布安全版的隔离副本 | 复测成员授权、密码、注册、代理限次、运营汇总、酒店账本及恢复，44/44。无需用真实账号尝试登录或重置 |

在候选仓库根目录执行，输出指向新的本地路径。离线页用桌面 Edge 打开后核对完整 PASS 标题。共享测试要求四个模块全部通过，且 `checks.json` 的 browser、source、pass 必须对应本轮。不得用 Chrome 代替 Edge 记录。

```powershell
node pms/verification/offline-rate-review.mjs $env:OFFLINE_TEST_HTML
node pms/verification/upgrade-rate-synthetic.mjs $env:BASELINE_PMS_DIR
foreach ($name in 'rate-batch','rates','rate-history-safety','rate-conflict','rate-policy-edit','rate-history') {
  node "pms/verification/dom-$name.mjs" $env:JSDOM_ENTRY
  if ($LASTEXITCODE) { throw $name }
}
node pms/verification/run-desk-and-rates.mjs $env:PLAYWRIGHT_ENTRY $env:CHROME_TEST_OUTPUT chrome
node pms/verification/run-desk-and-rates.mjs $env:PLAYWRIGHT_ENTRY $env:EDGE_TEST_OUTPUT msedge
```

在 `30fe0a7` 的隔离程序副本的 pms 目录复跑安全测试。

```powershell
node --test test/security-members.test.js test/security-login.test.js test/trial-signup.test.js test/proxy-limits.test.js test/hotel-ledger.test.js test/server.test.js test/account-recovery.test.js
```

### 2026-12-31 · 房型授权异常与升级保留测试

本节为本地验收，未推送。线上基线仍为 `30fe0a7`。全部使用临时生成的门店、账号和账务。没有查询真实跨店账号、操作 Lakeview、提交线上改价或变更部署流程。

| 版本 | 验证结果 |
|---|---|
| 本机完整工作树 | Windows Node 24.22.1 共 1,468 项，1,466 通过、2 失败、0 跳过。重建副本在最后增加一条损坏角色防覆盖测试前为 1,465/1,467，Python 5/5。两者运行时代码一致 |
| 本机完整候选 | 10 组 DOM 通过，含批量调价、历史过滤与导出、并发、登录和成员权限。旧库升级、SQLite 备份恢复、6 批 5,832 行共 84 组查询核对通过。虚构三店同号测试拒绝过期写入和不同内容的重试各 3 次 |
| 浏览器 | Chrome 159.0.8154.113 四组均通过，源码摘要 `d593fc90734995c3b962be925c180e9897c954ab323259b24ab95e7232b99d74`。两次写入共 20 条，一次写入 12 条含 4 组禁止到店，三语价格校验共 24 项，前台三语 36 步。客用网页独立测试 2/2，390 像素三语共 6 张截图，标志宽 160 像素，选单右边界 370 像素 |
| 基于 30fe0a7 的独立权限补丁 | 只含 5 个已有运行时文件和 1 个测试。Windows Node 893/895、Python 5/5、6 组 DOM 通过。旧导出按原格式核对整数分，完整候选按三语货币格式核对。此补丁与完整候选互为备选 |

Windows 失败项均为 NOBEDS 配置与住客密钥文件权限检查，未调整断言。未在 Ubuntu 运行本轮改动，旧版 Actions 结果不能代替。Edge 仍待本版独立验证。

在仓库根运行。基线路径只能指向已核实的 `30fe0a7` 程序树的 pms 目录。升级脚本自行创建、检查并回收临时 SQLite，不接受已有数据库路径。

```powershell
node pms/verification/upgrade-rate-synthetic.mjs $env:BASELINE_PMS_DIR
node pms/verification/desk-backup-drill.mjs
node pms/verification/rate-history-reconciliation.mjs
node --test pms/test/rate-legacy-scope.test.js pms/test/rate-record-report.test.js
node pms/verification/dom-rate-batch.mjs $env:JSDOM_ENTRY
node pms/verification/run-desk-and-rates.mjs $env:PLAYWRIGHT_ENTRY $env:TEST_OUTPUT chrome
node pms/verification/browser-guest-mobile.mjs $env:PLAYWRIGHT_ENTRY $env:GUEST_TEST_OUTPUT
```

若验证 Edge，单独指定 `EDGE_PATH`、新输出目录与 `msedge` 参数，核对 `checks.json` 的浏览器、源码摘要、四项完成状态与通过标志。不得复用 Chrome 的 PASS。

### 2026-12-31 · 房价与共享前台候选

**已发布基线**　GitHub `jovian-pms-test` 的 `30fe0a74cadb6e1cc330f4618f5da02488020c54` 仅含安全更新。[任务 52887282627](https://github.com/Popo841103/codex-pan/actions/runs/52887282627) 核对 Ubuntu 891 项和 Python 5 项，部署步骤成功。公网健康为 test-only，GET /signup 返回 403，运营接口不带 p 返回 400。没有进行线上登录、支付或改价测试。

**未发布候选**　用相对上述提交的本机完整差异在新目录重建，未改原暂存区。Windows Node 24.22.1 全量 1,461/1,463，跳过 0，已知 NOBEDS 配置和住客密钥私有文件权限两项不通过。保留原断言。Python 5/5。独立房价测试 109/109。价格历史核对 6 个批次、5,832 行、84 组查询，匹配 42,156 项。另核对 10 组 DOM，均通过。

在重建副本的 pms 目录执行，路径参数指向本机已安装的测试依赖。

```powershell
node --test --test-concurrency=2
python -B -m unittest discover -s test -p "test_*.py"
node --test --test-concurrency=2 "test/rate*.test.js"
node verification/rate-history-reconciliation.mjs
foreach ($case in 'rate-calendar','rate-batch','rates','rate-history','rate-history-safety','rate-conflict','rate-policy-edit','login-mfa','team-access','trial-signup') {
  node "verification/dom-$case.mjs" $env:JSDOM_ENTRY
  if ($LASTEXITCODE) { throw $case }
}
node verification/run-desk-and-rates.mjs $env:PLAYWRIGHT_ENTRY $env:TEST_OUTPUT msedge
```

**浏览器实测**　Chrome 159.0.8154.113 的 `checks.json` 为通过，测试源摘要 `9aee41cf59dd9fe0b97ace94dbb95fa58eea8b972d94c387e6a17f77e3adf888`。独立测试均使用内存库。批量改价两次，写 20 项，排除缺价日和重复日期。另一场景一次写 12 条，重读后有四组禁止到店，再核对 R01。三语跨年报告和 CSV 各有两个价格日，晚数矛盾的原值不再当成有效数据。前台 3 × 12 步，房费 RM240、押金净额与交班差额均为零。

**未验证**　隔离 Edge 启动时报 Crashpad 管道故障，桌面 Edge 连接隔离端口超时。新版 `outputs/START-JOVIAN-EDGE.cmd` 自行运行四组用例，无需报端口、登录或保存账号。直接调用脚本应将 `EDGE_PATH` 指向桌面 msedge.exe，`TEST_OUTPUT` 选尚不存在的输出目录。Chrome 可用 `CHROME_PATH` 和参数 `chrome` 单独运行。必须核对新目录下 checks.json 的浏览器、源码摘要、通过状态和四组完成项，不能沿用旧结果。候选尚无 Ubuntu 发布任务，未变更门店或渠道数据。

### 2026-12-30 · 前台三语、收款竞态和断网回执（本机）

**基线**　GitHub 与本地 HEAD 均为 `45db2019dbaaafb27b04be653607d58050336190`。[Actions 52242140105](https://github.com/Popo841103/codex-pan/actions/runs/52242140105) 仅覆盖该提交。本次未推送、未发布、未访问线上订单或向站点写入。Windows Node 24.22.1 为 1438/1440，跳过 0。两项已知失败是 NOBEDS 配置与住客密钥私有文件权限，不降低校验。Python 5/5。语言修复后从原提交和本机候选补丁重建，83/83 个 DOM 场景通过。之后仅补充独立的双前台浏览器验证与交接说明，未改应用逻辑。

**先复现后修复**　延迟共享收退款响应后旧表单仍可用，放弃结账后另收房费会误弹退房，交班响应丢失后未暂停写入，刷新使马来语账单变回中文。补测交班、现金差异审批和双前台并发。仅核对模拟账，所有浏览器测试使用临时数据和独立浏览器环境。

- Chrome 36/36。每种语言单独登录，核对登录页与账单页刷新保留选项及实际文案。预订一晚 RM100，取消释放库存，恢复后改为两晚每晚 RM120。收 RM240 和押金 RM50。持有押金时禁止结账，退清后提前退房，选择保留总房费。可用库存释放，关账和交班核对 3 笔流水，住宿收入及应交现金均 RM240，押金净额、应收和交班差额均为零。刷新后无新增写入。
- 两浏览器上下文提交同一笔整单 RM40，HTTP 200 和 409，版本只加一。随后分别延迟两笔不同的 RM10，切换标签和返回主订单均使旧表单失效，各记一笔。另测交班回包两次丢失及审批后读取失败，重新读取回执且不重复写入。
- Chrome 共享房价与房情表验证通过。多区间保存 1 批、12 项变动、重读后 4 条限制入住变动，查询到 R01 并返回。桌面 Edge 已连接，但访问本机测试站超时。独立 Edge 进程在加载页面前因 Crashpad 管道错误退出。尚未取得可核实的 Edge 前台验收记录。

从 `pms` 目录复跑。浏览器入口只允许选择本机的 msedge 或 chrome，传入本机 Playwright 模块和单独的输出路径。测试不访问正式系统。

```powershell
node --test --test-concurrency=2
python -B -m unittest discover -s test -p "test_*.py" -v
node verification/dom-settlement.mjs $env:JSDOM_ENTRY
node verification/dom-receipt-recovery.mjs $env:JSDOM_ENTRY
node verification/browser-desk-journey.mjs $env:PLAYWRIGHT_ENTRY $env:TEST_OUTPUT chrome
node verification/browser-desk-journey.mjs $env:PLAYWRIGHT_ENTRY $env:TEST_OUTPUT msedge
# 后两条使用本机已经指定的 CHROME_PATH。按输出核实实际浏览器。
node verification/browser-desk-conflict.mjs $env:PLAYWRIGHT_ENTRY $env:TEST_OUTPUT
node verification/edge-shared-review.mjs $env:PLAYWRIGHT_ENTRY $env:TEST_OUTPUT
```

本机启动器位于仓库外 `outputs/START-JOVIAN-EDGE.cmd`。输出按次分目录，需核对 `msedge-desk.json`、三语截图及 `rates.log` 的 Edge 结果。命令内容预览或只看到 PASS 文本不能代替执行记录。

### 2026-12-30 · 同价开售、改价查询和共享套间时段（本机）

**版本与边界**　工作区与 GitHub `jovian-pms-test` 的提交基线为 `45db2019dbaaafb27b04be653607d58050336190`。[Actions 52242140105](https://github.com/Popo841103/codex-pan/actions/runs/52242140105) 只覆盖原提交。本轮为本机未提交改动。未合并、未部署、未操作实际门店或外部渠道。

| 项目 | 本轮证据 |
| --- | --- |
| 红灯 | 先复现同价修复漏更新派生价、直接计划 CTD 修复未进入查询、关联销售状态缺失、匿名日余量误作带时间报价。随后复现旧损坏金额和 500 晚被显示为有效值，以及同编号计划误显示另一名称 |
| Node / Python | Windows Node 24.22.1 通过 1438/1440，跳过 0。两项既有私有权限失败涉及 NOBEDS 配置、住客加密密钥，未放宽检查。Python 5/5。尚无本轮 Ubuntu CI |
| 共享前台 | 临时 SQLite 模拟两套间，旧客 18:00 退，另有未分配套间 19:00 到。完整店与受限前台的日余量都是 2。15:00 查整店为 0，匿名日数量不能给带时间的请求报价，返回 `scope`。另用受限员工对同一房号提交，15:00 和 17:59 均返回 `inventory_conflict`，原状态不变，18:00 成功一次 |
| 浏览器 | 隔离 Chrome 三语 24/24。原价重开前预览曾只列 2 格。修正后一次提交 3 格，刷新后按照派生计划、销售状态、批号筛选，历史、报表和下载的 CSV 只有实际更正的那天。马来文 412 像素下确认可滚动读到最后一条派生更正。同号计划只显示编号，原价格和两个日期仍可查 |
| 历史与导出 | 6 批共 5832 条模拟记录，84 组筛选比对 42156 条匹配结果。查询及导出不修改旧记录。30 模块离线合成页面在 Chrome 通过，另含同价重开与三语历史断言 |
| DOM | 以本轮中段补丁从原提交重建后 83/83。补上同号计划的名称歧义保护后，重跑下列 7 项相关 DOM 验证均通过。最终在共享套间回归中追加实际命令断言，4 个相关 Node 文件 56/56，不与全量重复加总 |
| 临时提取 | 本机候选 74 文件、54 次语法检查、健康、本机 22 件资源摘要和 489 个标识。临时 SQLite 备份恢复、收款重放、4 个模拟前台 16 轮 789 次非登录请求通过。改期、分房、恢复取消和新建竞争最后一间时只有一笔成功，3 笔版本过期，按新版本再试均返回冲突 |
| 三店演练 | 四个 CSV 渠道标签，12 笔重复收款与 12 个含糊表头被拒绝。16 笔模拟订单及 MYR 1841 不变。另测三店各 400 间，1197 个到期未退，每店只接受最后一间。没有真实 OTA 往返 |

**Edge 和外部验收**　隔离 Edge 离线尝试超时。独立临时目录启动 Edge 浏览器通道时出现 Crashpad 管道中断 `0x6D`，未能在目标 Edge 核验页面。没有在员工个人会话运行测试。上述结果不能用作测试站通过或外部渠道可用的证明。三店继续用原接单系统。

**复跑**　从 `pms` 目录执行。其他 DOM 全量命令和环境变量见下方 12 月 29 日记录。只使用合成数据库，临时浏览器仅连接回环测试服务。

```powershell
node --test --test-concurrency=2
python -B -m unittest discover -s test -p "test_*.py" -v
node --test test/rate-calendar.test.js test/rate-record-report.test.js test/room-scope-availability.test.js test/channel-inventory-aliases.test.js
node verification/rate-history-reconciliation.mjs
node verification/three-property-transfer.mjs
foreach ($case in 'rate-history','rate-history-safety','rate-conflict','rate-batch','rate-calendar','rate-policy-edit','rates') {
    node "verification/dom-$case.mjs" $env:JSDOM_ENTRY
    if ($LASTEXITCODE -ne 0) { throw $case }
}
node verification/browser-rate-current.mjs $env:PLAYWRIGHT_ENTRY "$env:PMS_OUTPUT/rates"
node verification/offline-rate-review.mjs "$env:PMS_OUTPUT/rates-offline.html"
```

### 2026-12-29 · 受限账号库存、价格和窄屏历史（本机模拟）

**范围**　GitHub `jovian-pms-test` 与本机 HEAD 同为 `45db2019dbaaafb27b04be653607d58050336190`。[Actions 52242140105](https://github.com/Popo841103/codex-pan/actions/runs/52242140105) 仅覆盖原提交。以下候选版未提交或发布。未使用真实账号、住客、营业库或渠道。

| 检查 | 实测 |
| --- | --- |
| Node 24.22.1 / Python | Windows Node 1432/1434，跳过 0。仍是 NOBEDS 配置文件和住客加密密钥私有权限两项失败。未降低权限校验。Python 5/5。候选版未在 Ubuntu CI 执行 |
| 库存与房价 | 6 个文件 72/72，包含在 Node 总数内。先复现 3 个分房失败和 3 个计划作用域问题。复核切换查看日 2 → 0 → 2、先后退房 0 → 0 → 2、离店日释放、冲突时 iCal 拒绝不确定的空房以及受限视图不含隐藏资料 |
| DOM | 从原提交加候选补丁在临时目录重建，83/83 通过。之后仅更新窄屏 CSS、浏览器断言、发布标识检查和文档。前端与服务端 JS 与重建版本一致 |
| 本机独立无头 Chrome | 房价与历史三语 21/21，改期三语 4/4。含另一位受限前台登录、历史两日期保留、同号报价拒绝、独立计划一次提交与 CSV 核对。先复现 412 像素时快捷键覆盖操作时间，再验证 320、390、412、760 像素。30 模块离线页自检通过，无页面异常 |
| 改期与三店演练 | 648 个场景、4356 个房晚。606 个允许，42 个拒绝。324 个待收，282 个待退。三店 × 四种 CSV 来源标签，重复收款与歧义表头各拒绝 12 次。24 个价格格、6 次安全重试，16 笔订单及 MYR 1841 保留。另测三店各 400 间，共 1197 个到期未退，每店只接受最后一间，下一笔拒绝。无真实 OTA 请求 |
| 本机临时服务 | 提取 74 个文件，54 项 JS 语法检查。仅本机 `/healthz`、22 项 HTTP 文件摘要和 489 个标识。临时 SQLite 备份、恢复、收款重放和退房通过。4 客户端、16 轮、789 个非登录请求。另测同房晚改期、分房、取消恢复、新建竞争，1 笔生效，3 笔版本冲突，更新版本再请求均被拒绝 |

**复跑**　从 `pms` 目录执行，所有数据均为合成数据。浏览器参数见下一节。本轮 Windows 隔离 Edge 仍缺现场验收，Chrome 结果不代替 Edge。没有发布后的公网验证。

```powershell
node --test --test-concurrency=1
python -B -m unittest discover -s test -p "test_*.py" -v
$focused = 'room-scope-availability','rate-cell-integrity','overdue-availability','room-board','day-parity','bulk-types-preview'
$paths = $focused | ForEach-Object { "test/$_.test.js" }
node --test --test-concurrency=2 @paths
node verification/three-property-transfer.mjs
node verification/amendment-reconciliation.mjs
node verification/desk-concurrency-drill.mjs
node verification/desk-backup-drill.mjs
$cases = Get-ChildItem verification/dom-*.mjs
foreach ($case in $cases) {
    node $case.FullName $env:JSDOM_ENTRY
    if ($LASTEXITCODE -ne 0) { throw $case.Name }
}
node verification/communications-dom.mjs $env:JSDOM_ENTRY
node verification/dom-folio-split.mjs $env:JSDOM_ENTRY --amend
node verification/dom-folio-split.mjs $env:JSDOM_ENTRY --lines
node verification/browser-rate-current.mjs $env:PLAYWRIGHT_ENTRY "$env:PMS_OUTPUT/rates"
node verification/browser-amend-prices.mjs $env:PLAYWRIGHT_ENTRY "$env:PMS_OUTPUT/amend"
```

### 2026-12-29 · 改期、分房与取消恢复（本机模拟）

**发布边界。** 本机 HEAD 与 GitHub `jovian-pms-test` 相同，均为 `45db2019dbaaafb27b04be653607d58050336190`。[Actions 52242140105](https://github.com/Popo841103/codex-pan/actions/runs/52242140105) 对应原提交。本批未提交、推送或部署，未使用线上账号或真实订单。

| 验证范围 | 结果 |
| --- | --- |
| Windows Node 24.22.1 | 1427/1429，跳过 0。仍为 NOBEDS 配置文件和住客加密密钥私有权限两项失败。保留原校验，候选版尚无 Ubuntu CI 结果 |
| Python | 5/5 |
| 房态、改期、恢复与权限 | 15 个文件 162/162。跨午夜入住及撤销退房核对实际所在房。未配置营业日时，同一受限快照切换日期显示 2 → 0 → 2，核对可见范围、无隐藏房号或订单号及原数据未变。设置营业日后核对退房前后 0 → 2 |
| 逐夜金额 | 648 个场景、4356 个房晚。606 个允许、42 个拒绝。允许的场景中 324 个待收、282 个待退 |
| DOM | 批中从原提交加当时工作区补丁重建，83/83 通过。补充分段、跨午夜及受限投影后重跑下列 12 项，前 9 项通过，续跑最后 3 项通过 |
| 无头 Chrome | 三语多区间房价和历史 18 项、改期 4 项通过。含跨年离散日期同次提交、版本冲突拒绝、重新读取历史和 CSV、占用房不可选、改期冲突时不保留旧预览。成功续住样例为 MYR 100 + 125 + 100，另附加费 15，已收 70，待收 270，押金 30 独立 |
| 临时提取后启动 | 仅打包受跟踪运行文件，排除账号恢复配置。74 个文件，54 项 JS 语法检查。初次检查发现旧的自然日占用调用标识已更名，更新为实际的自然日、营业日和分段检查并增加断言。重验本机健康、22 件 HTTP 资源的全文摘要和 480 个标识。后端路径不公开。临时 SQLite 备份、复原和重放通过 |
| 四前台 HTTP | 16 轮 789 次非登录请求，80 次生效、240 次版本冲突、128 次原请求重放。另测未退房下最后一间入住，以及同房晚续住、换房、恢复取消和新建竞争。一笔生效、三笔版本冲突、胜者重放不重复执行，另三笔按新版本再请求均返回库存冲突。核对流水、押金、余额、订单、审计和幂等记录 |

**在 `pms` 目录复核。** 下列命令只访问模拟库或本机服务。环境变量指向本机 jsdom、Playwright 模块入口和仓库外的截图目录。

```powershell
node --test --test-concurrency=2
python -B -m unittest discover -s test -p "test_*.py" -v
node verification/amendment-reconciliation.mjs
node verification/desk-concurrency-drill.mjs
node verification/desk-backup-drill.mjs
node verification/verify-ui-review.mjs --local-only
$checks = 'rate-history','reservation-restore','assign-room','booking-requests','room-scope','room-board','day-parity','home-parity','bulk-parity','bulk-types','rate-batch','workflows'
foreach ($check in $checks) {
    node "verification/dom-$check.mjs" $env:JSDOM_ENTRY
    if ($LASTEXITCODE -ne 0) { throw $check }
}
node verification/browser-rate-current.mjs $env:PLAYWRIGHT_ENTRY "$env:PMS_OUTPUT/rates"
node verification/browser-amend-prices.mjs $env:PLAYWRIGHT_ENTRY "$env:PMS_OUTPUT/amend"
```

**待验收。** 隔离 Edge 在此环境此前启动遇到 Crashpad 管道错误，本批只采用隔离 Chrome。未连接现场浏览器。未验证三店真实导入、在住及未结账核对、外部渠道双向同步和切回。NOBEDS、支付、TTHotel 保持未配置。

### 2026-12-29 · 前台和官网库存复核（本机工作区）

**基线**　GitHub 比较 `jovian-pms-test` 与 `45db2019dbaaafb27b04be653607d58050336190` 一致。[Actions 52242140105](https://github.com/Popo841103/codex-pan/actions/runs/52242140105) 只覆盖旧版本。本次未触发发布，未按新版本检查公网。保留既有 10 项暂存和工作流。

- **复现。** 两间房中有一间逾期在住，另一间已被预订。旧版页面已报零房，前台仍能接受早先的申请。单独可售的整套和单间还可能共用同一间。现分别在组合询价前和前台成单时复核。官网未通过的申请不新增事件或使用优惠，确认冲突时原申请可在库存释放后重试。预约没有触发真实收款。
- **用例变化。** 新增 20 项。对两处需要“已存在下一单”的旧测试，先建下一单再发生逾期，保留原库存、入住冲突、版本和审计断言。各自增加逾期后新建同房必须失败的断言。两处 Windows 权限用例和运行时校验原样保留。
- **全量。** Windows Node 24.22.1 通过 1391/1393，跳过 0。仅原有 NOBEDS 配置、住客加密密钥文件的两项私有权限断言失败。Python 5/5。单独跑库存、申请、报表和批量试排六个文件 76/76，分段房间用例 11/11。
- **界面。** 本次运行下列 11 个 DOM 脚本，均通过。草稿重报价覆盖 84 个合成场景。房价批量提交覆盖非连续区间、星期、派生价、版本冲突和刷新后历史。库存覆盖三语门店切换、手动将查看日期调早、房价日历与管理页、房态分享的本地预览、当天和未来库存。未复制或发送。此次未重跑全套 83 个 DOM 脚本。
- **隔离 Chrome。** 三个脚本合计 33 项 PASS。房价 18、草稿 12、官网申请 3。每种语言核实两间房加一张床共 MYR 477，保留原有报价，第一次取消确认不写订单，再次确认只创建一个主单且没有收款。过高报价被拒，优惠后可再申请。另核实多区间 WK 改价后刷新、历史明细和 CSV 一致。仅回环地址和内存库。隔离 Edge 启动仍报 Crashpad `TransactNamedPipe 0x6D`，未计入通过。
- **安装范围。** 本地按原安装范围提取 74 个文件，54 项语法检查和本机 HTTP 的 22 个文件、471 个标识通过。SQLite 备份还原通过。四个模拟前台共 789 个非登录请求，16 轮内 80 个成功写入、240 次版本冲突、128 次幂等重放。最后一间的单独回归只接受一单，保留原在住，拒绝另外三个旧版本和四次新提交，四次重放不重复落单。
- **未验证。** 新版本 Ubuntu CI、现场 Edge、真实物业房型映射和完整迁移、增量和账务差异、真实 OTA 双向联调、支付、门锁及切换回退。三店维持原有业务来源。

在仓库根目录运行 Python 和单项脚本，Node 全量从 `pms/` 运行。DOM 名称统一为 `pms/verification/dom-名称.mjs`，传入本机 jsdom 的 `lib/api.js`。浏览器脚本传 Playwright 入口和独立测试输出目录，使用隔离 Chrome 可执行文件。

```text
python -B -m unittest discover -s pms/test -p "test_*.py" -v
cd pms
node --test --test-concurrency=2
cd ..
node --test pms/test/overdue-availability.test.js pms/test/bulk-types-preview.test.js pms/test/public-continuous-availability.test.js pms/test/booking-selection-consistency.test.js pms/test/inventory-report-segments.test.js pms/test/public-quote-restrictions.test.js
node --test pms/test/segment-occupancy.test.js
DOM  booking-requests  rate-calendar  rate-batch  draft-requote  rate-history  bulk-types  rate-conflict  rates  rate-history-safety  rate-policy-edit  property-site
Chrome  browser-rate-current.mjs  browser-draft-requote.mjs  browser-booking-quote.mjs
node pms/verification/verify-ui-review.mjs --local-only
```

### 2026-12-29 · 开售校验、价格日和草稿并发（仅本机）

**版本**　`jovian-pms-test` 与本机提交 `45db2019dbaaafb27b04be653607d58050336190` 比较一致。GitHub [Actions 52242140105](https://github.com/Popo841103/codex-pan/actions/runs/52242140105) 为基线成功记录。未推送本机补丁，未触发新部署，未使用线上账号、真实业务数据或任何已登录的浏览器会话。

- **红灯与修正**　合成旧政策复现了两个非连续日期一起开售、主计划或关联计划损坏时整批仍成功的问题。补充 `public-quote-restrictions.test.js`、`rate-calendar.test.js` 后修复。默认日历的一处长提示与原短标签冲突，恢复短标签并用 title 和 aria-label 提供详情。首次全量检查还发现餐项同时失效时不应返回销售状态。修复后，异常计划只显示有独立验证依据的已记停售提示，不返回有效价格或 sale。原 `channel-rate-terms.test.js` 断言未改。单独运行三个文件 41/41。
- **全量**　在 Windows 的 `pms` 目录以 Node 24.22.1 执行 `node --test --test-concurrency=1`，1,371/1,373 通过，0 跳过。仅 NOBEDS 配置和客人加密密钥两项私有文件校验失败，未放宽检查。仓库根目录执行 `python -B -m unittest discover -s pms/test -p "test_*.py" -v`，5/5 通过。未用旧的 Linux 记录代替本轮 CI。
- **DOM**　基于原提交和累积补丁重建副本，不带账号恢复配置。用 Node 运行所有 `pms/verification/dom-*.mjs`、`communications-dom.mjs` 及 `dom-folio-split.mjs` 的 `--lines`、`--amend` 分支。第一版 82/83，默认日历短标签用例失败。修正后重新生成隔离副本，最终 83/83 通过。示例为 `node pms/verification/dom-booking-preparation.mjs <jsdom/lib/api.js绝对路径>`。同法执行 `dom-booking-engine.mjs`、`dom-default-calendar.mjs`、`dom-rate-batch.mjs` 及 `dom-rate-history.mjs`。最终复测中门店草稿 5 次读取都返回 HTTP 200，耗时 11 至 56 毫秒。保留原 8 秒限制，补记状态与耗时，原超时原因没有足够证据定性。
- **三语浏览器**　使用独立无头 Chrome、全新浏览器上下文与合成内存库。设置 CHROME_PATH 后执行 `node pms/verification/browser-rate-current.mjs <Playwright入口> <截图目录>`。18 组通过，含两日期同批更新、重载、真实下载的明细 CSV、过期写入、无效政策、仍可停售及房型余量。用同一命令参数执行 `pms/verification/browser-draft-recovery.mjs` 通过 21 组，含同店保存未返回时切换语言、其他门店独立读写、模拟 503 读写失败、旧本地页面冲突、损坏草稿保护和恢复后重新读取。测试页面未访问外网。可看本机图文记录 `../outputs/JOVIAN-guards.html`。
- **本地安装检查**　`node pms/verification/verify-ui-review.mjs --local-only` 和本机 `../outputs/JOVIAN-local-extract-check.py` 通过。新增草稿资源及房型余量、取消政策、报表区间标识。74 个文件，54 项语法检查，回环 /healthz 为 test-only，22 份前端资源与本机哈希一致，471 个标识。SQLite 备份恢复、4 台前台并发 789 次请求、最后一间仅一笔写入成功。
- **现场缺口**　`node pms/verification/offline-rate-review.mjs <HTML路径>` 生成的最新版离线演练在 Chrome 通过，包含两日跨年价格、历史核对及外币拦截。未操作桌面 Edge，未完成目标 Edge 共享访问。三家酒店没有迁移或切换。仍需核对真实房号、房型和订单增量、渠道收发及回退。NOBEDS、支付、TTHotel 未完成实测。

### 2026-12-29 · 跨年改价、报价和营业日（本机候选）

**发布状态**　GitHub `jovian-pms-test` 与本机提交 `45db2019dbaaafb27b04be653607d58050336190` 比较结果相同。此前 [Actions 52242140105](https://github.com/Popo841103/codex-pan/actions/runs/52242140105) 成功，仅覆盖原提交。本轮没有合并、推送、部署或切换渠道。以下均使用合成数据。

- **全量回归**　在 Windows 的 `pms` 目录以 Node 24.22.1 执行 `node --test --test-concurrency=1`，1,366/1,368 通过。两个失败来自 NOBEDS 配置、客人加密密钥的私有文件权限检查。没有关闭检查、修改断言或降低 Ubuntu CI 要求。仓库根目录执行 `python -B -m unittest discover -s pms/test -p "test_*.py" -v`，5/5 通过。改价报表三语用例此前发现新表格属性含内部字段名，改为通用列分组后 `node --test pms/test/rate-record-report.test.js` 11/11 通过。
- **DOM**　从原提交和累积补丁重建隔离副本，排除账号恢复配置。用 Node 24.22.1 并行两个进程执行 `pms/verification/dom-*.mjs`、`communications-dom.mjs` 以及 `dom-folio-split.mjs` 的 `--amend`、`--lines` 分支。首轮 82/83 通过。`dom-booking-preparation.mjs` 等待门店草稿加载超时，未记录出错请求的状态，原因未定位。同一补丁重建后保持脚本、断言和超时原样，单独连续 3/3 通过。批量改价、改价历史和导入各复测 1/1 通过。复核示例为 `node pms/verification/dom-rate-history.mjs <jsdom/lib/api.js绝对路径>`，同法执行 `dom-import-property.mjs`、`dom-draft-requote.mjs` 和 `dom-rate-batch.mjs`。此前在 Node 26 并行运行时，批量改价一次未找到门店按钮，隔离复测通过。
- **独立 Chrome**　以 CHROME_PATH 指向浏览器，执行 `node pms/verification/browser-rate-current.mjs <Playwright入口> <截图目录>`。最终运行时版本在中文、英文、马来文共 15 组检查通过。核对了 360、760、1080、1440 像素宽度的明细表以及桌面和手机中的导航遮挡。合成 WK 在 2031-01-01 和 2034-02-02 分别由 MYR 120 和 140 改为 263.71，重载后房态同批两天、统计两行、下载的 CSV 含表头和两条明细。原订单价格不变。以相同参数执行 `browser-import-property.mjs`，在住资格与本店营业日一致。未初始化时收款营业日为空且界面提示。另覆盖同房 20:29 冲突与 20:30 衔接。
- **金额与恢复**　在仓库根目录用 Node 分别执行 `pms/verification/three-property-transfer.mjs`、`upgrade-rehearsal.mjs`、`rate-history-reconciliation.mjs`、`channel-price-reconciliation.mjs`。三店预演核对 24 项房价及 16 笔订单，保留原金额 MYR 1,841。价格历史核对 5,832 行和 84 次查询，渠道价格核对 4,380 个日格。另用本机 `../outputs/JOVIAN-intake-153.mjs` 重试 6 批，153 笔合成订单仍为 51 笔收款。
- **安装副本**　`node pms/verification/verify-ui-review.mjs --local-only` 与本机 `../outputs/JOVIAN-local-extract-check.py` 检查提取后的 74 个文件、54 项语法、21 份 HTTP 资源及 452 个标识。SQLite 备份恢复和四台前台 789 次请求通过。四台同时分配最后一间，只有一台成功，另外三台的过期版本被拒绝，重放没有重复入账。
- **未通过实测的边界**　此前 Edge 只完成旧版离线改价演练，桌面连接测试端口超时。未再接管桌面。新跨年流程和共享访问仍须用目标 Edge 验收。三店未迁移。真实订单增量、渠道回执、可售数、回退、NOBEDS、支付和 TTHotel 未完成现场联调。本机并发通过不代表 OTA 已同步。

### 2026-12-29 · 门店导入与并发价格复核（本机候选）

**代码基线**　GitHub 比较 `45db2019dbaaafb27b04be653607d58050336190` 与 `jovian-pms-test` 为相同。旧 [Actions 52242140105](https://github.com/Popo841103/codex-pan/actions/runs/52242140105) 成功，未发布本机改动。未读取正式库、客人资料、凭据或外部渠道。

**先复现后修复**　原导入可能把取消状态当成预订，忽略独立时刻、已收列或渠道编号，跨店同房号还可能导入当前门店。补充用例复现括号内来源被错误解析为直订、付款方式错误降为银行、带外币的金额列按马币记账。修正后导入与渠道定向 55/55。日历独立测试漏载两个渠道函数，接入实际函数并补检标签过滤后 6/6。改价竞争原来只刷新主日历，修正后 DOM 和 Chrome 都确认弹窗内价格及历史一并更新。

- **全量**　Windows Node 26.13.1 在 `pms` 执行 `node --test --test-concurrency=2`，1,358/1,360 通过。仅 NOBEDS 配置及客人加密密钥两个私有文件权限用例失败。未跳过、改低断言或修改 CI。仓库根目录执行 `python -B -m unittest discover -s pms/test -p "test_*.py" -v` 通过 5/5。以原提交重建隔离副本，排除账号恢复配置。83/83 DOM 通过，含所有 dom-*.mjs、communications-dom.mjs、dom-folio-split.mjs 的 --lines 与 --amend 分支。
- **重点 DOM**　在仓库根对 `pms/verification/` 下的 `dom-import-property.mjs`、`dom-order-contacts.mjs`、`dom-rate-conflict.mjs` 分别用 Node 执行，首个参数为 jsdom/lib/api.js 的绝对路径。覆盖三语、门店切换、51 行分页、不同到离时刻、金额空值和零值、外币、Hotels.com 识别、同名计划和过期草稿。
- **浏览器**　用 CHROME_PATH 指向独立 Chrome，分别执行 `node pms/verification/browser-rate-current.mjs <Playwright入口> <本机截图目录>` 和 `node pms/verification/browser-import-property.mjs <Playwright入口> <本机截图目录>`。三语内存共享测试通过。前者确认两组闰日价格及历史、三日竞争返回 409，后者确认写入、重载、重复导入拒绝、中断、分批和回退。含三语金额文件异常、20:29 拦截、20:30 衔接、0005 原编号和本店筛选。离线 30 模块页在 Chrome 通过。Edge 启动时 Crashpad 管道 0x6D，独立无头运行也未返回测试标题或截图，不列为通过。
- **预演**　在仓库根分别以 Node 执行 `pms/verification/three-property-transfer.mjs`、`upgrade-rehearsal.mjs`、`rate-history-reconciliation.mjs`、`channel-price-reconciliation.mjs`。通过三店四种渠道标签、16 笔住宿和 24 个价格单元、三店各 400 间的最后一间、升级与重启、5,832 行价格历史的 84 次查询、4,380 个价格日期的独立复算。工作区额外命令 `node ../outputs/JOVIAN-intake-153.mjs` 使用临时内存库，153 笔合成住宿、6 次分批重放、12 次改名重复尝试均符合预期，脚本不随发布安装。
- **本机安装检查**　临时目录提取 74 个文件，54 个脚本语法检查通过。`node pms/verification/verify-ui-review.mjs --local-only` 验证本机测试健康、21 个前端文件及 444 处标识，包括 data-import-property-matches、data-import-unreported、data-import-page-count 和 recordedChannelLabel。临时 SQLite 备份与恢复通过。四前台 789 次非登录请求，最后一间仅一笔成功。未验证本批 Ubuntu、线上服务、正式跨平台切换或 NOBEDS、支付、TTHotel。

### 2026-12-29 · 多区间调价及前台价格复核（本机）

核对 GitHub `jovian-pms-test` 与本机 HEAD 同为 `45db2019dbaaafb27b04be653607d58050336190`。原 [Actions 52242140105](https://github.com/Popo841103/codex-pan/actions/runs/52242140105) 成功。下面仅验证本机改动和合成数据，未推送。未核验新版本在 Ubuntu 或公网的表现。

- **复现**　先在三语 DOM 和 Chrome 模拟输入 47 后恢复 0，浏览器随后依次发出 change 和 blur。修正前批量选房会直接加进草稿，普通住宿提交错误金额。钟点房 3 小时 25 变 8 小时 35、同价换房的静默和失焦用例新增 12 项修复前均失败，修复后草稿复核合计 63/63。普通住宿与批量选房同样先显示变化，不发首次提交。
- **三语 Chrome**　全新浏览器环境和内存共享服务，禁止外部请求。两个范围含同一闰日，两组固定价后分别上调及下调 10%，检验 2 个批次、8 个变更、解除限制、刷新后历史、390 像素价格预览、同名归档目标变化、批量关房和入住房号。普通住宿、钟点与批量失焦复核后，对比整份业务状态不变。离线验证 30 个模块也在 Chromium 通过。独立 Edge 启动报 Crashpad `TransactNamedPipe 0x6D`，没有进入页面。不能据此判断公网或员工浏览器故障。
- **多店**　`three-property-transfer.mjs` 在三家合成酒店分别加载四种平台名称。12 次重复和 12 个有歧义的编号表头被拦截。三店共 16 单，已收 MYR 1,841。每店两套同名计划、三个日期范围、四个去重后的指定工作日。共 24 个价格与预览逐一相符。3 个过期版本、3 次同一请求编号改用其他金额的重放及 1 次跨店写入被拒，6 次相同请求安全重放。16 单和收款原样保留。独立演练三店各 400 间时，每店只有最后一间能入住。数字仅为合成规模。平台名称用于 CSV 来源核对，未验证真实格式、签约或回执。
- **回归**　Windows Node v26.13.1 为 1,344/1,346。仅 NOBEDS 配置文件与客人加密密钥文件两项私有权限检查失败，断言未改。Python 5/5。失效餐项和合法停售日另有 Node 与 DOM 用例。DOM 共 83 项，计入单项复测。初轮并行时房价批量脚本未找到测试店，单跑和重新构建均通过。更新表单校验后，旧前台脚本只直接赋值，触发静默恢复保护。改用实际 input、change 和点击，增加房号及订单唯一性断言后单项通过。原超时及业务校验保留。
- **安装检查**　仅在临时目录使用现有提取逻辑，排除账号恢复配置。74 个文件、54 次 JS 语法校验、21 个本机 HTTP 资源和 426 个标识。备份还原及外键检查通过。四前台共 789 次请求，含 80 次成功改动、240 次过期版本拦截和 128 次重放。最后一间争用只有一个成功。旧版升级保留双店账号权限、96 条占用记录与 24 份回执。6 批改价 5,832 行，共 84 次查询。渠道对照 4,380 个日数据，2,160 个共同单元格一致。
- **限制**　NOBEDS 仅试算，支付与 TTHotel 未实测。真实房型库存、销售价、客户及订单未导入，原接单通道未变。后续发布需获负责人明确同意，再查新提交的 Actions、测试站健康与静态文件。不要以原版 Actions 或本机输出代替新版本发布证据。

仓库根目录复验。沿用下文的 jsdom、Playwright 和 Chrome 路径，测试资料来自脚本自身生成的合成数据。

```powershell
Push-Location pms
node --test --test-concurrency=2
Pop-Location
python -B -m unittest discover -s pms/test -p "test_*.py" -v
node pms/verification/verify-ui-review.mjs --local-only
node pms/verification/three-property-transfer.mjs
node pms/verification/upgrade-rehearsal.mjs
node pms/verification/rate-history-reconciliation.mjs
node pms/verification/channel-price-reconciliation.mjs
foreach ($name in 'rate-batch','bulk-types','reservation-restore','draft-requote','front-desk-walkthrough','plan-concurrency','rate-policy-edit','property-site','booking-engine','sync-review') {
  node "pms/verification/dom-$name.mjs" $jsdom
  if ($LASTEXITCODE) { throw $name }
}
node pms/verification/browser-rate-current.mjs $playwright $output
node pms/verification/offline-rate-review.mjs "$output/rate-offline.html"
```

### 2026-12-29 · 交接核对、房态偏好、改价追溯（本机）

**版本与证据**　核对时 GitHub `jovian-pms-test` 与本机 HEAD 为 `45db2019dbaaafb27b04be653607d58050336190`。[既有流水线](https://github.com/Popo841103/codex-pan/actions/runs/52242140105) 只对应旧提交。本批未推送或部署。保留原暂存区，未读线上门店资料或连接外部账号。没有本批公网或 Ubuntu CI 结论。

- **先复现再修复**　模拟门店出现旧客到离店日未退与同房重复在住，或旧手工单与来源备用编号重合，旧试运行仍可能显示匹配。新检查覆盖床位与整套共用、换房分段、旧记录缺房号、同主单多个房间和渠道不明。一次回归误把仅有房型的 NOBEDS 测试记录当作指定房号，已恢复其原库存规划，原断言保留。
- **金额与来源**　逐夜价按日期核对，等总额两晚互换可见。测试区分已收为零、来源没有提供已收、原账受保护、前台另收及押金。门店修改、缺少金额核对的旧试运行和未保存配置均不能直接转单。订单列表页数不明时需要明确结束证据。异常日期和不能精确转成原客户端数字的酒店号在发送前拦截。以上使用本地合成输入，无真实网络。
- **浏览器**　隔离 Chrome 使用合成本地 HTTP 与 SQLite。中文、英文、马来语各测逐夜价和已收变化、未知已收、完全匹配，再修改未保存酒店号。页面只截取核对面板。检查四张业务表无变化和无外部请求。412 像素下发现表格溢出和浮动按钮遮挡，改为窄屏单列，新增订单入口移到本页标题旁。Edge 隔离进程在启动时出现 Crashpad `TransactNamedPipe 0x6D`，未能验收。另测离线三店清单中马文四种回复、重复行与跨店防混、390 和 1300 像素、3 张合成图，无网络请求。
- **回归**　Windows 本机 Node v26.13.1 全量 1,342 项，通过 1,340 项，仅 NOBEDS 配置私有文件和客人加密密钥私有文件两项失败，原断言不变。同步相关集中回归 76/76，Python 5/5。干净副本 DOM 83/83。之后补了列表页数与酒店号检查以及浮动按钮定位，已在最终副本复测同步、改价历史、账号和门店切换四个 DOM。并行运行时出现本机超时，单独复测三语 Chrome 房价、历史、批量关房和现场入住通过，未更改超时或断言。临时安装副本 74 个文件，54 个 JS 通过语法检查，21 个本机 HTTP 文件核对 416 个标识。合成备份恢复、旧版升级、三店导入、最后一间房竞争与四前台 789 次请求均通过。复核 5,832 行改价历史、4,380 个日库存和 372 个报表单元格。
- **部署边界**　新逻辑已并回安装器既有文件。没有执行真实同步、转单、库存写入、OTA 接管、支付或门锁操作。外部接入和真实订单核对仍未验证。

从仓库根目录复验，jsdom 和 Playwright 使用既有本机入口文件。Chrome 只运行隔离上下文。

```powershell
Push-Location pms
node --test --test-concurrency=1
Pop-Location
python -B -m unittest discover -s pms/test -p "test_*.py" -v
node pms/verification/verify-ui-review.mjs --local-only
node pms/verification/three-property-transfer.mjs
node pms/verification/upgrade-rehearsal.mjs
node pms/verification/rate-history-reconciliation.mjs
node pms/verification/channel-price-reconciliation.mjs
node pms/verification/dom-sync-review.mjs $jsdom
node pms/verification/dom-display-options.mjs $jsdom
node pms/verification/dom-desk-refresh.mjs $jsdom
node pms/verification/dom-rate-history.mjs $jsdom
node pms/verification/browser-channel-review.mjs $playwright $output --smartorder
node pms/verification/browser-rate-current.mjs $playwright $rateOutput
```

### 2026-12-29 · 关房、日价、三店导入防重（仅本机）

本次对照 `jovian-pms-test` 与 GitHub 时均为 `45db2019dbaaafb27b04be653607d58050336190`。[原 Actions](https://github.com/Popo841103/codex-pan/actions/runs/52242140105) 成功，只覆盖原提交。没有本批 Actions、发布或公网验收。未改工作流或私有文件权限断言。

**先复现再修复**

- 批量选房曾在房价刷新时静默接受两晚同额互换，首次从计划转手工可能误用零价。中英马 DOM 复核单房型、多房型、自动排房、保留手填和显式零价。批改中已停用餐项曾仍可明确开售。已知默认价首次覆盖时的原限制曾显示未知。改价历史核对 6 批、5,832 条、84 次查询、42,156 个匹配项，未放宽报表日期范围。
- 日历批量关房在旧版仅单段。现有 `bulk_block` 支持原来的一段或 `ranges` 与 `weekdays` 组合，两种输入不可混用。JOVIAN 延续单段不超过 366 晚与 100 个资源的保护，额外沿用最多 20 段，合计最多 366 个不同晚上，星期一为 1、星期日为 7。按实际日期去重合并，任一冲突回退，无部分库存、收据或审计。测试覆盖跨店同号、闰日、末夜冲突、开回一段、重试和确认失效。
- 日历日库存与带时间的渠道连续库存分开。合成 372 间房、360 笔住宿、12 个维修区间，核对 4,380 个日可售量、372 个报表格、4,380 个渠道条件组合和 2,160 个共同日期结果。200 间房、100 单、四房型连续 14 天的一次本机对比由 3,219 毫秒降至 35 毫秒，计数均为 2,100。仅计算时间，测试用规划次数而非速度做断言。
- 同店新建或改名曾允许两个同名可售单元。导入重复订单仅改表头及换房也曾重复计收。合成三店四种来源标签中，12 次重复和 12 次不明确编号被阻止。三个有冲突的关房命令全部回退，三次有效关房后报表与日历一致，16 笔住宿已收 MYR 1,841.00。未使用平台真实导出或账号。
- 3 × 400 个合成房间，保留 1,197 笔到期未退，逐店最后一间入住成功，再订拒绝。四前台 16 轮 789 次本机 HTTP 请求，80 次生效、240 次旧版本拒绝、128 次重放。抢最后一间仅一笔成功。备份恢复、重启和从原版本升级演练通过。

**本机结果**

- Windows Node v26.13.1 共 1,325 项，通过 1,323 项。仅 NOBEDS 配置私有文件与客人加密密钥私有文件权限两项失败，未跳过。Python 5/5。早期颜色回归已修复。独立重建后 DOM 83/83，包括拆账的两个附加模式。74 个安装文件的临时副本通过 54 项 JS 语法和 21 个本机 HTTP 文件共 409 个标识检查，不含账户恢复配置。
- 合成 Chrome 中英马分别完成房价、批量关房与导入。初次按版本差计数时把异步退房清洁算进关房，已在浏览器测试中先等待并核对清洁任务的房号与日期，再断言关房只增加一个版本。三语均通过。导入测试的第 17 行冲突在第一批写入前被拒绝。离线 30 模块在 Chromium 通过，验收页嵌入 15 张合成截图。隔离 Edge 启动阶段 Crashpad 报 `TransactNamedPipe 0x6D`，无 Edge 成功结论。
- 真实酒店资料、Windows 以外的本轮 CI、NOBEDS、支付、TTHotel 和实际渠道联调未验证。真实在用系统与账号保持不变。

**从仓库根目录复核，用现有本机依赖路径代入变量**

```powershell
Push-Location pms
node --test --test-concurrency=2
Pop-Location
python -B -m unittest discover -s pms/test -p "test_*.py" -v
node pms/verification/verify-ui-review.mjs --local-only
node pms/verification/three-property-transfer.mjs
node pms/verification/upgrade-rehearsal.mjs
node pms/verification/desk-concurrency-drill.mjs
node pms/verification/desk-backup-drill.mjs
node pms/verification/rate-history-reconciliation.mjs
node pms/verification/channel-price-reconciliation.mjs
Get-ChildItem pms/verification/dom-*.mjs | ForEach-Object { node $_.FullName $jsdom }
node pms/verification/communications-dom.mjs $jsdom
node pms/verification/dom-folio-split.mjs $jsdom --amend
node pms/verification/dom-folio-split.mjs $jsdom --lines
node pms/verification/browser-rate-current.mjs $playwright $roomOutput
node pms/verification/browser-import-property.mjs $playwright $importOutput
node pms/verification/offline-rate-review.mjs $offlineHtml
```

### 2026-12-29 · 首次补价、异常日与实际在住占用（本机，未发布）

已核对 `jovian-pms-test` 与 `45db2019dbaaafb27b04be653607d58050336190` 相同。[Actions 52242140105](https://github.com/Popo841103/codex-pan/actions/runs/52242140105) 成功仅覆盖原提交。本机工作树保留原有暂存。本轮未推送、合并、发布或复核线上站点。未操作真实客人、订单、收款、渠道和设备。

**复现与回归**

- 先复现已存在但从未设价的房型没有输入框，主动补价会被拒绝。合成默认计划编辑、空值、零值、重复提交和越权限制均已验证。真实 Chrome 截图显示窄屏七天金额不可辨认，390 像素宽度断言先失败，改为自适应排版后实测 320、390、412 及 1420 像素。
- 不合法的销售值、到离限制、父计划或星期价曾显示为正常价。房态、价格日历、批改现价、逐夜对照与预订准备现在受同一门店日价校验保护。有效的限住价、零价、停售、未定价与重复价仍分别验证。保留历史，不凭当前默认价补写旧记录。
- 到离衔接时实际仍在住的房间曾导致自动入住失败。单店两个房间的演练中只安排 R2。按段换房的批量清洁曾把数组下标误用为操作日，修复后前后两段和两种选择顺序均核对，混选失败不留部分更改。
- Windows Node v26.13.1 全量 1,308 项，通过 1,306。仅 `communications.test.js` 的 NOBEDS 私有配置及 `self-checkin.test.js` 的密钥文件权限两项失败。未放宽校验。Python 5/5。
- DOM 首轮隔离副本 82/83，批量改价流程在加载合成门店时未找到选择按钮。原脚本单独复核通过。应用窄屏和分段清洁修复后，从基线及累计改动重新构建独立目录，最终完整 DOM 83/83。未跳过测试或放宽断言。
- 本地 Chrome 共享模式使用内存库和环回 HTTP，中文、英文、马来文分别在新库完成首价 86.50、未分房直接入住、旧单仍在 R1、新单 R10。多区间改价、调整模式恢复、重新读取旧价通过。离线 Chromium 重放 30 模块，通过标识 `first default + rate guard + walk-in R2 + clean R1`。Edge 专用进程在启动时出现 `TransactNamedPipe 0x6D`，桌面窗口也无法可靠定位，已停止交互。未验收本版 Edge，未使用桌面画面制作报告。
- 合成三店各 400 间，1,197 个已到计划离店日仍在住房间。每店只有 R400 可接新客，再增加一单时拒绝且原记录不变。用例仅演练本地分配算法，不代表门店实况或真实渠道同步性能。
- 用现有解包器在隔离目录检查 74 个候选文件、54 个 JS 语法、21 个 HTTP 资产的 387 个标识。合成备份恢复、4 前台 16 轮 789 次请求通过。另测四台竞争最后一间，一单成功，三单版本冲突，四次同键重放未新增，四次刷新后申请均因占用被拒，无新增收据。升级保留测试权限、已有收据、夜审与月结更正。
- 价格历史 6 批 5,832 行，84 次查询 42,156 项匹配。离线渠道试算 4,380 个日价和库存单元，2,160 个共同单元一致。NOBEDS、支付及 TTHotel 仍无实联结论。

**复核命令**

从仓库根目录运行，DOM 使用已有 jsdom 入口。浏览器脚本另传已安装的 Playwright 模块入口和独立输出目录，按本机路径指定 `CHROME_PATH`。

```text
cd pms
node --test --test-concurrency=2
cd ..
python -m unittest discover -s pms/test -p "test_*.py" -v
node pms/verification/dom-default-calendar.mjs <jsdom/lib/api.js>
node pms/verification/dom-rate-batch.mjs <jsdom/lib/api.js>
node pms/verification/dom-rate-conflict.mjs <jsdom/lib/api.js>
node pms/verification/browser-rate-current.mjs <playwright/index.mjs> <output>
node pms/verification/offline-rate-review.mjs <local-html>
node pms/verification/three-property-transfer.mjs
node pms/verification/desk-concurrency-drill.mjs
node pms/verification/upgrade-rehearsal.mjs
node pms/verification/rate-history-reconciliation.mjs
node pms/verification/channel-price-reconciliation.mjs
node pms/verification/verify-ui-review.mjs --local-only
```

[房价口径](../docs/pms/rate-scope-2026-12-28.md) · [切换准备](../docs/pms/readiness-2026-12-28.md)

### 2026-12-29 · 改价模式、预订报价与来源核对（本机候选）

**范围与版本**。本地 `jovian-pms-test` 的 HEAD 和 [GitHub 基线](https://github.com/Popo841103/codex-pan/commit/45db2019dbaaafb27b04be653607d58050336190) 相同。只读核实 [Actions 52242140105](https://github.com/Popo841103/codex-pan/actions/runs/52242140105) 成功，其范围止于原提交。以下改动留在工作树，未改线上数据、原有暂存、工作流或权限。未发布，未验证候选公网行为。

**先红后绿**

1. 多区间改价预览从百分比被还原为固定价后，旧测试界面仍留有 10。DOM 和共享 Chrome 分别验证百分比、固定金额、差额之间的切换，旧确认、数值与方向失效，正确重填后两个计划分两次提交并重新读取价格历史。回读覆盖 0、135.79、110.01、111.11。详情见 [计价核对](../docs/pms/rate-scope-2026-12-28.md)。
2. 计划已解除父级关联或基础计划停用时，原预订页仍可显示低价 110。现有效计划报价为 180，库存保持 10。前台、渠道试算和预订页共享受检范围，正常零价、显式日价和离店限制继续有效。只发布子计划不要求同时发布基础计划。中英马前台提示已验证。
3. 来源缺失且有编号的 CSV 曾能创建另一笔直订及收款。现指明缺失行和解决方式。旧 SmartOrder 记录没有原始来源标签时，按待核对来源比较本店已知编号，拒绝另一份预订及付款。保留明确直订与其他已知来源的合法同号。主单来源、历史收据和原账不回写。
4. 下载的预订模板用真实解析器在三语界面回读。马来文付款标签、在住与预订状态、缺来源提示、已收和付款方式已核对。Chrome 测出原错误表格在 274 像素容器里占 650 像素，修复后 360 与 412 像素视口的三种语言均不再需要横向滚动查看原因。明细历史表保留独立滚动。

**验收等级**

- Windows Node v26.13.1 全量 1,292 项，通过 1,290。两项失败为 `NOBEDS config requires private files and rejects malformed credentials without exposing them` 与 `guest encryption keys persist privately and missing keys never silently replace encrypted history`。未降低校验。相关子集 438/438，Python 5/5。
- 在基线和工作树累计补丁重建的临时目录跑完整 DOM，首轮 81/83。原始 `dom-smart-lock.mjs` 及 `dom-sync-review.mjs` 分别等候合成界面超时，使用原脚本和原时限单独复验两项通过。保留首轮超时记录。之后的窄屏样式仅影响导入错误表格，独立用实际 Chrome 在三语窄屏验证。
- 共享 Chrome 使用环回地址和一次性内存库。改价、导入及预订申请各覆盖中文、英文、马来文。16 笔两批导入的第 17 行冲突时零写入，正确时写入并撤销。双浏览器上下文测试 396 + 81 = 477，确认生成一个主订单与三个住宿项，预收和押金均为零。
- 桌面 Edge 与 Chromium 离线验收均显示 `mode reset + source check + OTA 50`、`20 changes`。独立启动共享 Edge 仍在启动阶段出现 `TransactNamedPipe 0x6D`，未完成该项。桌面 Edge 未使用测试账号或任何现有真实网页。
- 价格历史 5,832 行、84 次查询。372 间独立合成房、360 项模拟住宿与 12 项维修，核查 4,380 个房型日和两段查询重叠的 2,160 项。另验三店同号隔离、旧库升级、备份恢复、四前台 16 轮 789 个请求。临时运行包检查 74 个文件、54 项 JS 语法、21 个 HTTP 文件和 381 个标识。只在本机验证 `healthz` 和服务端文件不公开。
- 未向实际门店导入、切换渠道、操作资金或设备。真实 NOBEDS、支付、TTHotel 均未验收。须负责人明确同意后才能推送触发发布、合并或上线。获准后核对新 SHA 的动作结果、测试站健康和前端 `editorMode`、`data-import-source`、`data-import-method`、`termsForNight`。服务端仅授权主机侧复核。

**复验**。仓库根目录，模块路径和输出目录使用下节的环境变量。桌面 Edge 另用生成的隔离 HTML 在专用测试页打开。全量 DOM 命令和两项复验使用相同脚本。

```sh
(cd pms && node --test --test-concurrency=2)
python -B -m unittest discover -s pms/test -p "test_*.py" -v
node --test --test-concurrency=2 pms/test/*channel*.test.js pms/test/parent-channel-references.test.js pms/test/import*.test.js pms/test/smartorder*.test.js pms/test/sync*.test.js pms/test/nobeds*.test.js pms/test/*reservation*.test.js pms/test/room-scope-*.test.js pms/test/order-*.test.js pms/test/*rate*.test.js pms/test/*booking*.test.js pms/test/public*.test.js pms/test/catalog.test.js
for f in pms/verification/dom-*.mjs pms/verification/communications-dom.mjs; do node "$f" "$JSDOM" || exit 1; done
node pms/verification/dom-folio-split.mjs "$JSDOM" --amend
node pms/verification/dom-folio-split.mjs "$JSDOM" --lines
node pms/verification/dom-smart-lock.mjs "$JSDOM"
node pms/verification/dom-sync-review.mjs "$JSDOM"
node pms/verification/browser-rate-current.mjs "$PLAYWRIGHT" "$OUT/prices"
node pms/verification/browser-import-property.mjs "$PLAYWRIGHT" "$OUT/import"
node pms/verification/browser-booking-quote.mjs "$PLAYWRIGHT" "$OUT/booking"
node pms/verification/offline-rate-review.mjs "$OUT/consistent-edge.html"
node pms/verification/channel-price-reconciliation.mjs
node pms/verification/three-property-transfer.mjs
node pms/verification/upgrade-rehearsal.mjs
node pms/verification/rate-history-reconciliation.mjs
node pms/verification/verify-ui-review.mjs --local-only
```

### 2026-12-29 · 三店预订移交与重复编号（本机候选）

版本 `45db2019dbaaafb27b04be653607d58050336190` 与 GitHub `jovian-pms-test` 比较为 identical。[Actions 52242140105](https://github.com/Popo841103/codex-pan/actions/runs/52242140105) 属于该旧版本。本轮没有发布、没有向真实系统生成订单、账务、消息或门锁操作。

**本机合成实测**

- Windows Node v26.13.1 全量 1,281 项，通过 1,279。仅 NOBEDS 私有配置文件和客人资料密钥文件的权限断言失败，未跳过或放宽。预订、导入、渠道、同步、订单和门店权限子集 271/271。Python 5/5。新增用例位于 `manual-channel-reference.test.js`、`parent-channel-references.test.js`、`order-contact-display.test.js`。
- 用基线文件及累计补丁在空临时目录重建，校验内容与工作树一致。83/83 条 DOM 流程通过。重点覆盖 `dom-import-property`、`dom-reservation-restore`、`dom-bulk-types`、`dom-order-contacts`。浏览器静默恢复时先复核，再保存。语言与国家保持分开，CSV 前 15 列不移动，追加语言代码和两项显示名。
- **Chrome + 共享内存服务**。中文、英文、马来文均验证已有主单含第二编号，16 笔模拟预订分两批，CSV 第 17 行冲突。在选择文件时没有预检请求。点击确认后两次只读核对，行数据仅含行号、渠道和编号，未产生写命令且原状态不变。改正后两批 16 项逐笔核对应付 MYR 180 和已收 MYR 80，撤销后原订单保留，另一门店版本不变。马来文 412 像素额外验证房间导入第二批遇版本冲突、查历史、撤销首批、再导入 115 间。跨批断网仍须核对，未承诺整份文件原子提交。
- **桌面 Edge、Chromium 离线**。专用文件显示 `JOVIAN RATE TEST PASS`。本轮新标记为 `alternate blocked + 18:21 + 224 reviewed`，同时回归多区间调价、零价与历史。Edge 没有连共享接口。
- **隔离运行时**。74 个打包文件、54 个 JS 语法检查、21 个 HTTP 文件、370 个标识通过。只在临时服务核对健康与静态资源，`/server/` 文件拒绝访问。三店 6 间、4 个住宿项、MYR 401.00 合成已收通过。基线升级、备份恢复、四前台 16 轮 789 次请求、房价历史 5,832 行和 84 次查询通过。无真实物业授权、接收、回流或切换验证。

在仓库根目录复验。下列环境变量分别指本地 jsdom、Playwright 模块入口和临时证据目录。运行 Chrome 前将 `CHROME_PATH` 指向测试浏览器。所有服务使用合成账号、临时库或内存库。

```sh
(cd pms && node --test --test-concurrency=2)
python -B -m unittest discover -s pms/test -p "test_*.py" -v
node --test --test-concurrency=2 pms/test/*channel*.test.js pms/test/parent-channel-references.test.js pms/test/import*.test.js pms/test/smartorder*.test.js pms/test/sync*.test.js pms/test/nobeds*.test.js pms/test/*reservation*.test.js pms/test/room-scope-*.test.js pms/test/order-*.test.js
for f in pms/verification/dom-*.mjs pms/verification/communications-dom.mjs; do node "$f" "$JSDOM" || exit 1; done
node pms/verification/dom-folio-split.mjs "$JSDOM" --amend
node pms/verification/dom-folio-split.mjs "$JSDOM" --lines
node pms/verification/browser-import-property.mjs "$PLAYWRIGHT" "$OUT"
node pms/verification/offline-rate-review.mjs "$OUT/orders-edge.html"
node pms/verification/three-property-transfer.mjs
node pms/verification/upgrade-rehearsal.mjs
node pms/verification/rate-history-reconciliation.mjs
node pms/verification/verify-ui-review.mjs --local-only
```

**尚待负责人同意和后续复核**。候选未提交或部署，Ubuntu CI 和外网验证仍待做。获准后核对对应新 SHA 的 Actions、测试站健康、前端 `checkImportParts`、`data-stay-contact`、`reviewRestored`，后端 `checkImportReferences` 仅由有权限的主机侧检查。NOBEDS、支付和 TTHotel 的实店连接仍未验证。

### 2026-12-29 · 多区间当前价与历史回读（本机候选）

原分支 `jovian-pms-test` 基线 `45db2019dbaaafb27b04be653607d58050336190`。只读核对 [Actions 52242140105](https://github.com/Popo841103/codex-pan/actions/runs/52242140105) 成功仅覆盖原版。此次限定本机、合成门店与一次性存储，没有接触真实订单、账务、门锁或客户资料。未合并、发布或对公网做候选验证。

| 项目 | 命令及结果 |
| --- | --- |
| Windows Node 26.13.1 | 在 pms 内运行 `node --test --test-concurrency=2`，首两次均为 1257 项、1255 通过。补充同店计划重码的 3 项回归后，最终 1260 项、1258 通过，无跳过。保留 Windows 已知的两项私有文件权限失败（communications.test.js 第 11 行、self-checkin.test.js 第 111 行），未放宽 Ubuntu CI。 |
| 定价与报价 | 仓库根目录 `node --test --test-concurrency=2 pms/test/rate*.test.js pms/test/channel-rate-terms.test.js pms/test/property-site.test.js pms/test/role-room-types.test.js pms/test/weekday-default-rate.test.js pms/test/booking-preparation.test.js` 107/107 通过，补测计划重码后为 110/110。覆盖冲突、缺价、零价、星期、派生、门店授权、跨日禁离和默认价快照。 |
| Python | `python -B -m unittest discover -s pms/test -p "test_*.py" -v` 通过 5/5。 |
| DOM | `node pms/verification/dom-<名称>.mjs <jsdom/lib/api.js>`。81 个流程（含拆账的两种额外模式）首轮 79 通过，cancel-atomic 等待已夜审拒绝超时，room-scope 连接重置。单独按顺序跑 room-scope、cancel-atomic、rate-history、rate-history-safety、rate-batch、settlement 六项均通过。首轮失败未抹除，未改失败断言。另修正 settlement 复用同一文档时重复装载应用的问题，保留欠款、押金、确认与有理由重开检查。最终从固定基线提取源码和验证文件，在无仓库的独立临时目录严格检查并还原本地候选，253 个文件按统一行尾核对，未提取账号恢复配置。在该副本并行度 2 重跑 81/81 全部通过。其后只补浏览器断言与交接文档，运行时代码和 DOM 脚本不变。 |
| 本机共享模式 | `node pms/verification/browser-rate-current.mjs <playwright/index.mjs> <截图目录>`，CHROME_PATH 指向 Chrome。中文、英文 1420 像素及马来文 412 像素，含 390 像素历史明细。冲突整批拦截，移除冲突日后重叠闰日去重，默认价 0 与 135.79 有凭据。两次保存得到两份回执、八条历史、四个组，按第二计划筛选剩两组。重新读取后金额为 110.01 与 111.11。在 Chrome 中补测负数固定价重选、静默修改加减方向及幅度后点提交均无写入。九张合成截图及本地验收页已检查。 |
| 桌面 Edge 与浏览器边界 | `node pms/verification/offline-rate-review.mjs <file.html>` 的 30 模块离线页在桌面 Edge 通过，含计划搜索、多区间、正负方向重核、20 行历史与 4 组禁到、渠道重号及预收保护。加入最终样式和表单修复后重新生成，再次在桌面 Edge 刷新，状态从 LOADING 变为 PASS，独立 Chromium 也通过。独立启动 Edge 的 `node pms/verification/edge-rate-batch.mjs <playwright/index.mjs> <输出目录>` 在导航前遇到 TransactNamedPipe 0x6D，未验证 Edge 共享模式。显式指定 EDGE_PATH 为 Chrome 及 ALLOW_CHROMIUM_FALLBACK=1 后通过跨年、星期与重复提交。浏览器本机启动失败不能作为公网状态证据。 |
| 对账演练 | `node pms/verification/rate-history-reconciliation.mjs` 核对 6 批、5832 行、84 次查询与 42156 条匹配。`node pms/verification/channel-price-reconciliation.mjs` 核对 372 间、4380 个逐日结果和 2160 个重叠结果。`node pms/verification/three-property-transfer.mjs` 核对三店、6 间、4 项住宿和 401.00 已收款。均使用合成样本。 |
| 安装与连续运行 | `node pms/verification/upgrade-rehearsal.mjs` 两店、96 个占用项、24 个回执。另以本地包解开 74 个文件，54 项语法、21 个 HTTP 文件及 362 个标识通过，备份恢复和四端 16 轮 789 个 HTTP 请求完成。 |

待负责人明确同意后才可合并和发布。届时先核对新提交与 Actions，再查测试站 /healthz 和公开前端标识 `data-rate-plan-search`、`data-rate-current`、`data-rate-sign`、`data-rate-cell-conflict`、`data-rate-history-row` 与 `data-history-detail`。服务端保护与存储需主机侧核实。三店继续保留原系统，真实价和库存回读、旧单归属、补传、切换与回切仍待验证。

### 2026-12-29 · 订单重号、误取消与差异页验收（仅本机）

沿用 `jovian-pms-test` 的 `45db2019dbaaafb27b04be653607d58050336190`。只读核对该版 [Actions 52242140105](https://github.com/Popo841103/codex-pan/actions/runs/52242140105)，没有提交、推送、发布或切换门店。使用 Windows Node 26.13.1、临时内存或本地 SQLite 和合成身份。未使用供应商账号或客人资料。

| 验证命令或场景 | 实测结果 |
| --- | --- |
| 在 pms 内执行 `node --test --test-concurrency=2` | 1243 项，1241 通过，无跳过。较上次新增 37 项。仅 Windows 的 communications.test.js 第 11 行与 self-checkin.test.js 第 111 行私有文件权限失败。保留校验及 Ubuntu CI。 |
| 仓库根目录 `node --test --test-concurrency=2 pms/test/nobeds*.test.js pms/test/channel-*.test.js pms/test/smartorder*.test.js pms/test/sync*.test.js pms/test/brand.test.js` | 154/154。包含双向重号、同店换源、不同门店同号、同主单增房、模糊取消、原预收与全店快照未变、映射和账号改回、晚到响应、撤权、旧报告与精确检索。 |
| `python -B -m unittest discover -s pms/test -p "test_*.py" -v` | 5/5。 |
| `node pms/verification/dom-sync-review.mjs <jsdom/lib/api.js>` | 中英马三语、过期详情、未保存编辑及映射保护通过。81 个 DOM 流程（含拆账两种额外模式）并发首轮 80 通过。dom-settlement.mjs 第 43 行在第二次打开订单时未找到按钮，保留首次失败记录，原脚本单独重跑两次通过，未修改断言。 |
| `node pms/verification/browser-channel-review.mjs <playwright/index.mjs> <截图目录>` | CHROME_PATH 指向 Chrome。中英马三语各 53 条差异，0 条拟写入。十条翻页、返回、精确查 7105 不混入 710500、改期 300.50 → 425.75、旧报告被 409 拒绝、同号 R03 与 R04 分别 274.50 与 337.50。仅本机登录有 POST，读取无业务写入，未请求外部服务。 |
| `node pms/verification/offline-rate-review.mjs <file.html>` | 30 个模块的离线合成页在桌面 Edge 及隔离 Chromium 均显示 `PASS / duplicate guard + 300.50 + paid 50`。校验两种到达顺序、不同主单、换渠道和缺渠道的取消、同号改期、预收不变以及既有多区间调价。桌面 Edge 未连共享服务。 |
| `node pms/verification/three-property-transfer.mjs`、`node pms/verification/channel-price-reconciliation.mjs`、`node pms/verification/rate-history-reconciliation.mjs` | 三店 6 间、4 项住宿、已付 401.00。另一组合成样本 372 间、4380 个逐日结果、2160 个重叠日期结果一致。价格历史 6 批 5832 行，84 次查询逐项核对 42156 条匹配结果。 |
| `node pms/verification/upgrade-rehearsal.mjs` 与本地解包复测 | 两店旧版升级、96 个库存占用项、24 条回执及重启通过。本机解包 74 个文件，54 项语法、21 个 HTTP 文件与 350 个标识通过。备份恢复、前台四端 16 轮 789 个请求中 80 次成功写入、240 次过期拒绝、128 次幂等重放。未向线上主机请求后端源码。 |

待负责人同意后才可做发布核验。核对新提交对应的 Actions、测试站健康与公开静态资源 `data-ota-comparison`、`data-review-row`、`data-review-search`、`/api/nobeds/order-reviews`、`channel_reference_conflict`。服务端逻辑需要主机侧证据。另按 [门店核查](../docs/pms/readiness-2026-12-28.md) 验证实际映射、变化归属和回切，不据本机结果判断供应商已接通。

### 2026-12-29 · 渠道房价核对与三店重名房源（本机）

沿用 `45db2019dbaaafb27b04be653607d58050336190`。只读查得 [Actions 52242140105](https://github.com/Popo841103/codex-pan/actions/runs/52242140105) 为原提交成功。本候选没有推送或部署。没有用公网结果推定服务器逻辑已安装。用本机 Node 26.13.1、临时 SQLite、独立测试身份与合成数据。

| 验证 | 结果 |
| --- | --- |
| 在 pms 目录执行 `node --test --test-concurrency=2` | 新增 44 项。首轮发现试算样式误用蓝色，改回项目品牌变量后全量重跑 1206 项，1204 通过，0 跳过。仅保留 Windows 原有的 communications.test.js 第 11 行、self-checkin.test.js 第 111 行私有文件权限失败。未改权限要求、测试豁免和 CI。 |
| 下列命令在仓库根目录执行。 `node --test --test-concurrency=2 pms/test/channel-*.test.js pms/test/nobeds*.test.js pms/test/brand.test.js` | 84/84。含新旧回执、过期账号、未分房跨房型、套房与床位重叠、受限视图、长住、改价回退、晚退和并发拦截。 |
| `python -B -m unittest discover -s pms/test -p "test_*.py" -v` | 5/5。 |
| `node pms/verification/dom-sync-review.mjs <jsdom/lib/api.js>` | 三语、价格、可售与待核对提示、过期试算、未保存编辑和换号保护均通过。DOM 全集 81 个场景，含 dom-folio-split 的 --amend 与 --lines。并发运行时 dom-booking-preparation 等待草稿超时，原样单独重跑通过。未修改断言或等待时间。 |
| `node pms/verification/browser-channel-preview.mjs <playwright/index.mjs> <截图目录>` | CHROME_PATH 指向本机 Chrome。中英马 3 种语言均通过，含 412 像素马来文。七晚、停售 1 天、最少 3 晚、180.50 改 191.25、旧报告、缺价 6 天与 CTA、旧页面更换账号后 409。仅本机临时服务，未点击启用，外部请求及推送回执数均为 0。 |
| `node pms/verification/three-property-transfer.mjs` | 3 店 6 间 4 项住宿，收款合计 MYR 401.00。三店重复房号、渠道订单号及房源编号。7 天试算含周六价。店 A 延住后仅对应日期少 1 间，另两段关房为零，其他店整段库存及房价不变。 |
| `node pms/verification/channel-price-reconciliation.mjs` | 虚构 372 间独立客房、360 笔固定住宿、12 个维修区间、12 类、365 天。独立算式核对 4380 格，180 天窗口重叠 2160 格一致，覆盖闰日、最少连住、窗口以外和晚退。 |
| `node pms/verification/offline-rate-review.mjs <file.html>` | 桌面 Edge 与 Chromium 离线合成页显示 PASS，28 个模块，含多段日历价、零价与 250.21、连续两晚核算、重复对应和价格历史。无共享写入。 |
| `node pms/verification/edge-rate-batch.mjs <playwright/index.mjs> <截图目录>` | 显式设置 ALLOW_CHROMIUM_FALLBACK=1、EDGE_PATH 为本机 Chrome，内存服务实测两次原子写入和 20 行审计、重载、缺价拦截和筛选。Edge 的共享服务路径未通过本次实测。 |
| `node pms/verification/rate-history-reconciliation.mjs` 与 `node pms/verification/upgrade-rehearsal.mjs` | 6 批 5832 行、84 次查询、42156 条匹配。原版本合成升级保留两店权限、96 条占用、24 条回执、账务及夜审。 |
| 本机候选提取、备份还原和并发冒烟 | 74 个文件、54 个语法检查、通过临时 HTTP 核对 21 个文件及 343 个标识。临时备份恢复与 4 台前台 789 个非登录请求通过。本轮未碰真实数据库。 |

真实账号、订阅、渠道接管、人工消息配置、NOBEDS 端回读、支付和 TTHotel 仍未验证。线上核验须经负责人同意发布并确认新提交的 Actions 后再做。

### 2026-12-29 · 三店合成迁入和同号核对

验证基线 `45db2019dbaaafb27b04be653607d58050336190`。仓库为 Popo841103/codex-pan 的 jovian-pms-test。Windows 下使用 Node 26.13.1。GitHub 只读核对远端仍为该提交，[Actions 52242140105](https://github.com/Popo841103/codex-pan/actions/runs/52242140105) 成功。本批未推送、未部署、未做公网业务验证。

| 本机验收 | 本轮实测 |
| --- | --- |
| `cd pms` 后执行 `node --test --test-concurrency=2` | 1162 项，1160 通过，0 跳过。仅 communications.test.js 第 11 行和 self-checkin.test.js 第 111 行保留原有 Windows 私有文件权限断言失败。较上轮增加 45 项。 |
| 以下回到仓库根目录。 `python -B -m unittest discover -s pms/test -p "test_*.py" -v` | 5/5 通过。 |
| `node pms/verification/dom-import-property.mjs <jsdom/lib/api.js>` 及同参 dom-sync-review | 全集 81/81，包括 79 个脚本和 dom-folio-split 的 --lines、--amend。覆盖空价与零价、费用、映射过期、只读报告、重复编号、保留旧房源和禁用项。 |
| `node pms/verification/three-property-transfer.mjs` | 单一内存库里生成 3 店 6 间，4 项住宿，3 店相同房号与渠道单号。原来源改期只动 1 店，应付 240 → 360，已付 50，未付 310。另店 51 和双房 244+56 均保留，合计已付 401。模拟渠道同号改期、取消与多房分别只报告差异，订单、预占、回执、通知和审计不重复写入。单店 operations 看不到另外两店。 |
| `node pms/verification/browser-import-property.mjs <playwright/index.mjs> <截图目录>` | CHROME_PATH 指向本机 Chrome。中、英、马三语独立内存服务，导入房型和房间、同号拦截、交接时分、免费项、含预收与尾差的住宿及撤销。马来文 412 像素宽屏另测 115 行两批，第二批模拟 HTTP 409 后显示已存 1/2，合成撤销首批，再导 115 行成功。最大请求 23994 字节。 |
| `node pms/verification/offline-rate-review.mjs <本地文件.html>` | 28 模块，独立文件禁网，合成内存。桌面 Microsoft Edge 与 Chromium 均实见 PASS，含导入 180.50 与周末 220、含餐条件 1→3、价格历史、同日交接、20 行改价等。桌面 Edge 仅验证离线界面。 |
| `node pms/verification/edge-rate-batch.mjs <playwright/index.mjs> <截图目录>` | 受限启动 Edge 仍报 TransactNamedPipe。明确指定 ALLOW_CHROMIUM_FALLBACK=1 与 EDGE_PATH 为 Chrome 后，本机共享写入验收通过，两次原子写入、20 行审计、重载、缺价拦截及筛选。未把兼容路径记作 Edge 共享服务通过。 |
| `node pms/verification/rate-history-reconciliation.mjs`、`node pms/verification/upgrade-rehearsal.mjs` | 6 批 5832 行 84 次查询 42156 项相符。旧版本两店合成库升级、96 个占用、24 个回执、旧单付款回放、重启、夜审及月结更正通过。 |
| `node pms/verification/verify-ui-review.mjs --local-only` | 本机响应及服务端文件不对外检查通过。隔离提取候选 74 文件，54 项语法检查，21 个 HTTP 资源、328 个标识。备份恢复与本机四前台 789 次请求演练通过，应用 80、拒绝过期 240、重放 128。 |

仅本地内部链路。尚缺候选 Linux CI、真实供应商沙箱验证、真实门店授权资料复核、单渠道回切及现场验收。未接管或在任何外部系统试单。

### 2026-12-29 · 价格计划、接单与交接（本机合成验收）

- 基线 `45db2019dbaaafb27b04be653607d58050336190`，本轮未提交、未推送、未触发 Actions。先前远端运行不能证明当前候选已部署。未对公网调用写接口，未查阅真实订单。
- 仓库根目录下执行 `cd pms` 后 `node --test --test-concurrency=2`，Windows Node 26.13.1 最终 1115/1117，0 跳过。保留 communications.test.js 与 self-checkin.test.js 两项私有文件权限断言失败。回到仓库根目录执行 `python -B -m unittest discover -s pms/test -p "test_*.py" -v`，5/5。
- DOM 全集 81/81（79 个脚本含 communications-dom，另加 dom-folio-split 的 --amend 与 --lines）。运行格式 `node pms/verification/dom-import-property.mjs <jsdom/lib/api.js>`。同样复跑 dom-sync-review、dom-booking-requests、dom-draft-requote、dom-meal-desk 和 dom-rate-conflict。新场景先复现再修复，涵盖三语 51 个草稿场景、切店慢文件、优惠与部分未报价、冲突单次提示、移出日期的计划餐券及同号渠道变更。同步界面测试仅提供内存响应，后端测试仅合成回包，不证明真实供应商支持。
- `node pms/verification/browser-booking-quote.mjs <playwright/index.mjs> <临时输出目录>`、browser-draft-requote 同参，CHROME_PATH 指向测试浏览器。Chrome 独立客人及前台会话查询、九折后 MYR 477.00 两间房和一床、先取消确认再接受，仅 1 主单和 3 住宿项。改价 295.26 → 317.01、税费 150.75 → 155.25、相同 130.25 条款更新，过期请求 409，复核后一次成功。中英马来文均通过。edge-rate-batch 的独立 Edge 启动受 Windows TransactNamedPipe 限制，Chromium 兼容路径实测两次原子提交 20 行，重载、缺价、历史筛选通过。offline-rate-review 合成 HTML 同样只计 Chromium 通过。本轮没有将桌面 Edge 或公网算作通过。
- 运行 `node pms/verification/<脚本>.mjs`。rate-history-reconciliation 6 批 5,832 行、84 查询、42,156 次匹配，amendment-reconciliation 648 组，arrival-reconciliation 348 路径，housekeeping-reconciliation 120 组 480 晚。upgrade-rehearsal 旧版两店数据、96 个占用、24 个回执、重启及先前账务校验通过。
- 以已有发布器本地解包，排除账号恢复配置。74 个文件，54 份语法检查，`node pms/verification/verify-ui-review.mjs --local-only` 共 21 个 HTTP 资源、313 个标识。desk-backup-drill 验证临时数据库恢复，desk-concurrency-drill 为 4 个模拟前台 × 16 轮，80 生效、240 陈旧版本拒绝、128 幂等重放。未对真实主机、真实渠道或真实恢复能力作断言。
- 未完成项见同日 WORKBUDDY-HANDOFF.md。新代码仍在已有运行时文件，测试与文档不需要新增发布器入口。

## 2026-12-29　首页按夜统计、保洁任务与检查交接

原仓库 `Popo841103/codex-pan` 的 `jovian-pms-test` 基线仍为 `45db2019dbaaafb27b04be653607d58050336190`，已核对 [原 Actions 52242140105](https://github.com/Popo841103/codex-pan/actions/runs/52242140105) 成功。本次工作区未推送、未合并、未部署。未用公网 `/healthz` 或旧流水线表示本版已发布。没有登录参考后台、读客户数据、操作真实库存、资金或设备。业务说明见[房态与保洁交接](../docs/pms/housekeeping-desk-2026-12-28.md)。

| 核验 | 结果和限制 |
| --- | --- |
| 先复现 | 新首页测试在旧代码 4 项全失败。失配任务可签完，取消可夹带耗材，两张运营查询只显示 open。DOM 重现了手动新建带入旧任务、检查切房带入勾选与备注、并发换房后错误写入已卸载表单。均有针对性复验。 |
| 全量与专项 | Windows Node 26.13.1 通过 1,071/1,073，跳过 0，退出码 1。失败仅 `communications.test.js:11`、`self-checkin.test.js:111` 私有文件权限检查。未改断言或 CI。专项共 237/237，Python 5/5。 |
| DOM | 79/79（含修正后复跑）。一次全套中 `dom-operations-completion` 发现原有 `taskId:done` 可查编号被翻译替换。已恢复原格式，仅本地化新增复核标记。原断言不改，复跑该脚本、`dom-parity-workbench`、`dom-housekeeping-desk` 均通过。77 份脚本及拆账的两种附加模式。手动派工、客房检查、并发更新与任务列表用隔离 Store 和合成账号。 |
| 综合核对 | 120 组房间或床位换房，含跨月、年末、闰日、预排和在住。480 次逐夜核对，原房任务完成拒绝 120 次，原任务取消并生成新任务 120 组。另核对改期、提前离店、撤销入住、取消、历史房费、三语运营表及 CSV。 |
| 实际界面 | 独立 Chrome 使用仅回环临时服务，三语验证 409 后再次核价、两种入住路径、换房后复核及旧任务取消、新任务生成，重新读取订单及账单不变。换房由第二个模拟操作者经内存服务发起。复核提醒在 390 和 1440 像素下可见。另跑 Chrome 桌面与窄屏，覆盖混合收款、回执丢失、钟点房及双窗口交接。桌面 Edge 用本机 28 模块离线页验证，标题含 `cleaning R02 to R03`、`sold 2 ADR 100`，不代表 Edge 完成共享写入。 |
| 上一版升级 | 以旧提交的程序生成两店测试库。96 条占用与 24 份回执，原登录和角色、夜审、交班、AR 与佣金更正、收款、押金、旧任务均核对。副本退房、重启、生成任务后再重启，同回执不重复派工，原库不变。 |
| 本机安装演练 | 仅用发布名单中的 74 个文件，排除账号恢复配置。54 个 JS 通过语法检查，临时服务健康，20 个网页资源及 293 个标识通过，私有服务端文件未对外提供。备份恢复与四前台 16 轮共 789 次请求通过，应用 80 次、旧版本拒绝 240 次、重放 128 次。没有作真实门店性能推断。 |

以下从原仓库根目录执行。浏览器和依赖路径沿用下方的本机参数，变量 JSDOM_API、PLAYWRIGHT_ESM 是本机 jsdom、Playwright 入口文件，CHROME_PATH 指向本机 Chrome，SYNTHETIC_SCREENSHOTS 和 OFFLINE_HTML 指向仓库外的新截图目录和新 HTML 文件。检验脚本 `verify-ui-review` 必须带本地参数才能复验本机候选。

```cmd
cd pms
node --test --test-concurrency=2
cd ..
python -B -m unittest discover -s pms/test -p "test_*.py" -v
node --test pms/test/assignment-time-choices.test.js pms/test/desk-restart-continuity.test.js pms/test/mirror-segment-coverage.test.js pms/test/overdue-availability.test.js pms/test/public-continuous-availability.test.js pms/test/stay-handoff-overlap.test.js pms/test/sync-rehearsal.test.js pms/test/mirror-integrity.test.js pms/test/desk-receipt.test.js pms/test/desk-payment-integrity.test.js pms/test/purge-integrity.test.js pms/test/desk-decision-replay.test.js pms/test/desk-account.test.js pms/test/member-property-changes.test.js pms/test/member-access.test.js pms/test/role-permissions.test.js pms/test/amend-postings.test.js pms/test/reservations.test.js pms/test/tax-settings.test.js pms/test/daily-prices.test.js pms/test/rate-remap.test.js pms/test/rates.test.js pms/test/rate-plan-edit.test.js pms/test/arrival-quote.test.js pms/test/segment-move-room.test.js pms/test/bulk-types-preview.test.js pms/test/rate-record-report.test.js pms/test/order-filters.test.js pms/test/order-columns.test.js pms/test/order-filter-details.test.js pms/test/order-scope-columns.test.js pms/test/dashboard.test.js pms/test/dashboard-segments.test.js pms/test/housekeeping-*.test.js
node pms/verification/housekeeping-reconciliation.mjs
node pms/verification/upgrade-rehearsal.mjs
node pms/verification/dom-housekeeping-desk.mjs "%JSDOM_API%"
node pms/verification/dom-housekeeping-inspection.mjs "%JSDOM_API%"
node pms/verification/dom-housekeeping-manual.mjs "%JSDOM_API%"
node pms/verification/browser-draft-requote.mjs "%PLAYWRIGHT_ESM%" "%SYNTHETIC_SCREENSHOTS%"
node pms/verification/browser-ui-review.mjs "%PLAYWRIGHT_ESM%" "%SYNTHETIC_SCREENSHOTS%"
node pms/verification/offline-rate-review.mjs "%OFFLINE_HTML%"
node pms/verification/verify-ui-review.mjs --local-only
node pms/verification/desk-backup-drill.mjs
node pms/verification/desk-concurrency-drill.mjs
```

现场核对仍缺旧任务的人工归属、断网或关闭页面后漏派复核、同房同日同类住宿替换和正式班组交接。NOBEDS、支付、TTHotel 仍按未配置处理。此验证不授权生产迁移。

## 2026-12-28　从预订到入住及实际换房的核对

本机候选以 `45db2019dbaaafb27b04be653607d58050336190` 及未提交改动为起点。GitHub 的同一分支仍指向该提交，原 [Actions 52242140105](https://github.com/Popo841103/codex-pan/actions/runs/52242140105) 成功。没有合并、推送或部署本候选，因此没有本次 Linux 成绩、测试站版本或公开资源核对结论。所有订单、账号、时刻、税费及房间均为合成数据。完整业务步骤见 [前台验证](../docs/pms/readiness-2026-12-28.md)。

| 项目 | 实际结果 |
| --- | --- |
| 先复现再改 | 12:01 退的房被计入 12:00 可选，清空人数再填回同值丢失原入住人，主单、收款与取消误显示次日房号，漏分房只报状态错误，在住换房置脏错误房间。改价报表的可见金额、状态和时间搜索出错。直接入住没有额外费用预览，小写免收代码未识别，自动排房和税费经手人显示 local。 |
| Node 与 Python | Windows Node 26.13.1 全套 1,061/1,063，未跳过，退出码 1。仅 `communications.test.js:11` 与 `self-checkin.test.js:111` 的文件私有权限断言失败，未改检查或 Ubuntu CI。另跑专项 197/197。Python 5/5。 |
| 界面 | 77/77（75 份脚本加两种拆账模式），含新 `dom-arrival-quote.mjs` 的中、英、马 30 种场景。核对同一主单切换日期、分房与入住分开、不同房段下合并收款和取消的显示、改单冲突、改价筛选、CSV 与权限。 |
| 实际浏览器 | 独立 Chrome 限制在本机临时服务。两种入住路径在三语各完成一次，含 409 未写入、新金额复核、已分房状态、入住后自动清洁任务、经手人、320 / 390 / 1440 像素布局。另核对多人收款、断网回执、改期和价格计划混合下单。两批多区间房价共 20 行历史，重载检查通过。 |
| Edge | 桌面 Edge 的 28 模块离线页通过，标题含 arrival 145 reviewed、limit 30、bulk 12:01、search 135.80。在住时直接预排未来换房被原规则拒绝。演练保留这项断言，先在合成库撤销入住，回到预订状态安排次日换房，然后重新入住并核对只有一行代收。首日查询 R01、次日 R02，当日提前换入第三间只置脏 R01。独立无头 Edge 在打开网页前出现 TransactNamedPipe 0x6D，未取得 Edge 共享写入结论。属于本机浏览器启动失败，未发起线上访问。 |
| 金额与兼容 | 双房 174 组成对入住，另 18 组缺国籍；1,392 次逐日余额核对。改期 648 组，4,356 次余额核对。历史 5,832 行、84 组查询、42,156 次匹配。原版本程序生成的两店合成库升级与重启核对通过，96 条占用、23 份回执。 |
| 包与恢复 | 本机按发布器名单解出 74 个文件，54 项语法检查、20 个 HTTP 资源与 286 个标识通过。未带入账号恢复文件。副本恢复、四前台 16 轮 789 次请求（80 次应用、240 次旧版本拒绝、128 次重放）均通过。无商业环境性能承诺。 |

从仓库根目录执行。下列为全套命令及重点复验入口。批量数量超过上限时最初只在批量小计显示，缺少底栏的原字段提示。修复后原有 dom-workflows 断言保留，还检查上限数字、两个按钮和改回合法值的恢复。通过浏览器截图发现订单表仍显示预排末段。随后让列表房号、房型分组、搜索、筛选及 CSV 共用与详情相同的当日房段，增加对表格与 CSV 的断言。浏览器模块、jsdom 与仓库外截图路径见下节。离线页生成后用桌面 Edge 打开检查标题。原脚本的内存服务和合成数据库无需实际登录信息。

```cmd
cd pms
node --test --test-concurrency=2
cd ..
python -B -m unittest discover -s pms/test -p "test_*.py" -v
node --test pms/test/assignment-time-choices.test.js pms/test/desk-restart-continuity.test.js pms/test/mirror-segment-coverage.test.js pms/test/overdue-availability.test.js pms/test/public-continuous-availability.test.js pms/test/stay-handoff-overlap.test.js pms/test/sync-rehearsal.test.js pms/test/mirror-integrity.test.js pms/test/desk-receipt.test.js pms/test/desk-payment-integrity.test.js pms/test/purge-integrity.test.js pms/test/desk-decision-replay.test.js pms/test/desk-account.test.js pms/test/member-property-changes.test.js pms/test/member-access.test.js pms/test/role-permissions.test.js pms/test/amend-postings.test.js pms/test/reservations.test.js pms/test/tax-settings.test.js pms/test/daily-prices.test.js pms/test/rate-remap.test.js pms/test/rates.test.js pms/test/rate-plan-edit.test.js pms/test/arrival-quote.test.js pms/test/segment-move-room.test.js pms/test/bulk-types-preview.test.js pms/test/rate-record-report.test.js pms/test/order-filters.test.js pms/test/order-columns.test.js pms/test/order-filter-details.test.js pms/test/order-scope-columns.test.js
node pms/verification/arrival-reconciliation.mjs
node pms/verification/amendment-reconciliation.mjs
node pms/verification/rate-history-reconciliation.mjs
node -e "const fs=require('node:fs'),cp=require('node:child_process'),p='pms/verification/'; for(const f of fs.readdirSync(p).filter(n=>n.startsWith('dom-')&&n.endsWith('.mjs')||n==='communications-dom.mjs')) cp.execFileSync(process.execPath,[p+f,process.argv[1]],{stdio:'inherit'})" "%JSDOM_MODULE%"
node pms/verification/dom-folio-split.mjs "%JSDOM_MODULE%" --amend
node pms/verification/dom-folio-split.mjs "%JSDOM_MODULE%" --lines
```

如需只验收本轮主要入口，以下命令可逐条执行。

```cmd
node pms/verification/dom-arrival-quote.mjs "%JSDOM_MODULE%"
node pms/verification/dom-stay-summary.mjs "%JSDOM_MODULE%"
node pms/verification/dom-bulk-types.mjs "%JSDOM_MODULE%"
node pms/verification/dom-composer-parity.mjs "%JSDOM_MODULE%"
node pms/verification/dom-rate-history-safety.mjs "%JSDOM_MODULE%"
node pms/verification/dom-report-reconciliation.mjs "%JSDOM_MODULE%"
node pms/verification/browser-draft-requote.mjs "%PLAYWRIGHT_MODULE%" "%SYNTHETIC_SHOTS%/arrival"
node pms/verification/browser-ui-review.mjs "%PLAYWRIGHT_MODULE%" "%SYNTHETIC_SHOTS%/ui"
node pms/verification/offline-rate-review.mjs "%SYNTHETIC_SHOTS%/arrival-offline.html"
node pms/verification/verify-ui-review.mjs --local-only
```

本人同意后才进入既有测试站发布流程。上线前另做旧页面重载、目标环境密钥及恢复、员工演练和渠道联调。NOBEDS、支付和 TTHotel 均未实测。

## 2026-12-28　新单复核、改期费用与多人改价

基线 `45db201`，包含同一工作树中的既有候选。下列结果均来自本地合成资料。没有部署、没有访问门店数据，原版本的 Actions 结果不代表本候选。

| 范围 | 实测 |
| --- | --- |
| 入账信息和改期 | 原版在编辑人员或日期时重建已登记费用，部分原始字段丢失，已入账 21 条时还会触发新单限额。新加 4 个用例均通过。跨年、闰日和月末共 648 组，成功 606 组，已冻结日期保护拒绝 42 组。独立核对 4,356 个截至日余额。见 [详细算例](../docs/pms/rate-scope-2026-12-28.md)。 |
| 新单与改价 | 中英马 DOM 中原先 24 组有 21 组失败，修正后 24/24。价格计划并发编辑、归档和权限失效先复现再修正。旧窗不得二次覆盖。 |
| 独立 Chrome 回环 | 三语各走两名员工改价和下单。首次提交 409，订单数为零。重看更新后 200，只保存一份主单，手工两晚不变。另测三语改期，原价、缩短、延长、平移、统一价、待退款、无效日期，以及 1,440、390 和 320 像素宽度，保存后核对原商品和账单。两名前台合并收款共 MYR 40，另一请求发生版本冲突。多区间改价 2 批、20 条历史并重载核验。 |
| 桌面 Edge 离线 | 专用合成页标题为 JOVIAN RATE TEST PASS。两晚计划价 130.25 改为 152.00 后要再次提交，改期预览从 95.50 到 191.00 和 221.00，错误日期禁用。没有用此页验证共享写入。 |
| 全套回归 | Windows Node 26.13.1 共 1,053 项，1,051 通过，0 跳过，退出码 1。仅原有 `communications.test.js:11` 及 `self-checkin.test.js:111` 私有文件权限断言失败，原断言和 Ubuntu 工作流不变。另跑专项 152/152、Python 5/5、DOM 76/76（74 份脚本及拆账两种附加参数）。 |
| 连续性 | 价格历史 5,832 行、84 组查询、42,156 次匹配。旧版合成库 2 店、96 条占用、23 份回执和非零月结更正，跨版本重启通过。副本恢复及四前台并发通过，789 个请求中含 80 次应用、240 次过期和 128 次重放。本机临时发布目录核对 74 个文件、54 个 JS、20 个 HTTP 资源和 272 个标识，不含账号恢复文件。 |

在仓库根目录运行，环境变量用法同下节。合成截图目录应在仓库外。为复查首次提交是否写入，Chrome 脚本同时断言门店修订、订单数量和最终保存金额。

```cmd
cd pms
node --test --test-concurrency=2
cd ..
python -B -m unittest discover -s pms/test -p "test_*.py" -v
node --test pms/test/amend-postings.test.js pms/test/reservations.test.js pms/test/daily-prices.test.js pms/test/rate-plan-edit.test.js
node pms/verification/amendment-reconciliation.mjs
node pms/verification/dom-draft-requote.mjs "%JSDOM_MODULE%"
node pms/verification/dom-plan-concurrency.mjs "%JSDOM_MODULE%"
node pms/verification/browser-draft-requote.mjs "%PLAYWRIGHT_MODULE%" "%SYNTHETIC_SHOTS%/quote"
node pms/verification/browser-amend-prices.mjs "%PLAYWRIGHT_MODULE%" "%SYNTHETIC_SHOTS%/amend"
node pms/verification/offline-rate-review.mjs "%SYNTHETIC_SHOTS%/rate-offline.html"
node pms/verification/upgrade-rehearsal.mjs
node pms/verification/rate-history-reconciliation.mjs
node pms/verification/verify-ui-review.mjs --local-only
```

**发布边界**　价格计划与草稿的提示依赖新版网页，应用前应重新载入旧页面。本人同意后才可走测试分支现有流程，再核对候选的 Ubuntu 测试、Actions 发布、测试站健康与页面资源。当前没有外部服务实测或门店切换结论。

## 2026-12-28　跨版本接续、成员和门店权限

`jovian-pms-test` 工作树，基线 `45db2019dbaaafb27b04be653607d58050336190`。本机测试，没有将候选交给 Actions 或部署。此前成功记录不作候选证明。未操作真实门店。

| 层次 | 结果 |
| --- | --- |
| Windows Node 26.13.1 | 首轮在新增样式中发现偏蓝的色值。改为共用品牌变量，品牌 4/4。随后完整重跑 1,047/1,049，无跳过，退出码 1。仅 `communications.test.js:11` 与 `self-checkin.test.js:111` 的私有文件权限用例失败。未改这些检查，也未改 Ubuntu 工作流。 |
| 专项与 DOM | 原 86 个专项加 26 个成员和角色测试，112/112。Python 5/5。完整 DOM 74/74，72 个脚本和两种附加拆账模式。新覆盖三语动作文案、角色与附加授权分开、取消不写、明确撤权、旧表单冲突、原角色和其他店保留、轮询失败暂停与重试。 |
| 独立 Chrome | 两个上下文，一次确认一次提交，未读数相同。将浏览器时钟推进 60 秒观察正常轮询，旧店账单及付款表单消失，另一店重载可用。两店订单及所有账款不变。两前台合并收款一次成功一次冲突，合计 MYR 40。另测断网后回执、窄屏交接和多区间房价 2 批 20 条写入、缺价阻止及筛选。 |
| Edge 与历史 | 桌面 Edge 仅在合成离线页复核，标题 JOVIAN RATE TEST PASS。共享写入由 Chrome 回环验证。历史核对 5,832 行、84 组查询、42,156 个按日匹配项。 |
| 包和恢复 | 本机临时解包核查 74 个运行文件、54 个 JS、20 个 HTTP 资源和 262 个标识，排除账号恢复文件。副本还原通过。4 个前台、16 轮、789 次请求（不含登录），80 次应用、240 次过期、128 次重放。无真实服务器性能结论。 |
| 升级演练 | 新脚本固定读取原仓库 `45db201` 下的 JS 源码，无输入路径。旧版单笔房费和单笔押金分别记账。第二间房离店日到达才转应收。核对 2 店、96 条占用、23 份回执、旧登录、授权、交班、夜审、非零 AR 及佣金月结与更正。候选在独立备份上重放旧收款、移除第二店、退押、退房并重启。核对旧库没有变化。 |

在仓库根目录，使用本机安装的 Node、Python、jsdom 和 Playwright。浏览器脚本使用新建上下文和本机随机端口。使用 `CHROME_PATH` 指定浏览器，`PLAYWRIGHT_MODULE`、`JSDOM_MODULE` 指向相应模块入口，`SYNTHETIC_SHOTS` 是仓库外新目录。升级演练需要本地 Git 中已有固定的历史提交。

```cmd
cd pms
node --test --test-concurrency=2
cd ..
python -B -m unittest discover -s pms/test -p "test_*.py" -v
node --test pms/test/member-property-changes.test.js pms/test/member-access.test.js pms/test/role-permissions.test.js pms/test/desk-account.test.js
node pms/verification/upgrade-rehearsal.mjs
node pms/verification/desk-backup-drill.mjs
node pms/verification/desk-concurrency-drill.mjs
node pms/verification/dom-member-properties.mjs "%JSDOM_MODULE%"
node pms/verification/dom-team-role-review.mjs "%JSDOM_MODULE%"
node pms/verification/dom-desk-refresh.mjs "%JSDOM_MODULE%"
node pms/verification/browser-team-membership.mjs "%PLAYWRIGHT_MODULE%" "%SYNTHETIC_SHOTS%/member"
node pms/verification/browser-desk-conflict.mjs "%PLAYWRIGHT_MODULE%" "%SYNTHETIC_SHOTS%/conflict"
node pms/verification/rate-history-reconciliation.mjs
node pms/verification/verify-ui-review.mjs --local-only
```

发布前须本人明确同意。发布后再按原流程核对对应提交的 Actions、测试站健康与静态资源。新增标识含 `data-member-scope`、`member_stale`、`expectedMemberVersion`、`expectedRoleVersion`、`deskAccessVersion`。后端以授权主机核验为准。仅许可的培训库可做写入演练。ISOLA 切换和渠道联调见 [前台核查](../docs/pms/readiness-2026-12-28.md)。

## 2026-12-28　双前台冲突、切换账号和改价历史

只在原工作区、临时目录、回环服务器及隔离浏览器操作。核对 GitHub 后，分支仍为 `45db2019dbaaafb27b04be653607d58050336190`，最近成功的 [Actions 52242140105](https://github.com/Popo841103/codex-pan/actions/runs/52242140105) 只覆盖原提交。未推送、部署、操作真实业务或读取参考站的客人资料。候选发布待本人明确同意。

| 范围 | 本轮结果与限制 |
| --- | --- |
| Node 26.13.1 | Windows 1,039/1,041，0 跳过。两项原有私有文件权限检查仍失败，分别是 communications.test.js 第 11 行和 self-checkin.test.js 第 111 行。校验及 Ubuntu 流水线未改。 |
| 专项 | 前一轮 73 项加 desk-account 2 项、desk-decision-replay 11 项，共 86/86。Python 5/5。 |
| DOM | 首轮 71/72。新建门店前渲染无门店范围的财务报表，产生 report_input。移除无范围时的报表调用，避免打开空选择框，并加强 dom-empty-property 断言。修后完整重跑 72/72、退出码 0。包括 70 个脚本和两个额外拆账模式。 |
| 改价与历史 | 6 批、5,832 条前后快照与预览逐条相同。按 2 店、6 组筛选、7 类项目共 84 组对照，按日期展开的 42,156 个匹配项一致。受限房型由全部变更为仅房间时，8 条记录仍显示为 2 组。有效筛选在普通刷新后保留。 |
| 独立 Chrome 159 | 两个独立浏览器上下文均准备收取 MYR 40，首笔 200，旧表单 409。两个账号分别查到每项实收 20、余额 80、流水 1 条。截图曾发现提示文字被日期栏遮挡，增加位置断言，修正间距后重跑通过。另用同一上下文两个页签验证 320 像素宽的退出菜单、换人登录和旧页自动清空。重跑三语日期、模拟丢失押金响应、真实表单两次改价共 20 行历史、刷新和 CTA 4 组。无真实支付。 |
| 桌面 Edge | 28 模块本机离线测试在最终样式下 PASS。共享版交互通过隔离 Chrome，未将其算作 Edge 访问共享站点。 |
| 本机试解包 | 最后一次样式调整后重新生成临时副本。74 个运行文件，54 个 JS 语法检查，20 个公开文件共 252 个标识，后端路径不对外，核对成功。SQLite 备份还原和四账号合成并发演练通过。排除账号恢复文件，未接触线上主机。 |

在仓库根目录执行。JSDOM 指本地 jsdom/lib/api.js，PLAYWRIGHT 指本地 playwright/index.mjs，CHROME_PATH 指 Chrome 可执行文件，截图目录使用新的本机临时目录。界面全量沿用下方枚举规则，包含本轮新增的 dom-desk-stale-form 与 dom-rate-history-safety。

```text
(cd pms && node --test --test-concurrency=2)
node --test pms/test/assignment-time-choices.test.js pms/test/desk-restart-continuity.test.js pms/test/mirror-segment-coverage.test.js pms/test/overdue-availability.test.js pms/test/public-continuous-availability.test.js pms/test/stay-handoff-overlap.test.js pms/test/sync-rehearsal.test.js pms/test/mirror-integrity.test.js pms/test/desk-receipt.test.js pms/test/desk-payment-integrity.test.js pms/test/purge-integrity.test.js pms/test/desk-decision-replay.test.js pms/test/desk-account.test.js
python -m unittest discover -s pms/test -p "test_*.py" -v
node pms/verification/rate-history-reconciliation.mjs
node pms/verification/dom-desk-stale-form.mjs JSDOM
node pms/verification/dom-rate-history-safety.mjs JSDOM
node pms/verification/dom-receipt-recovery.mjs JSDOM
node pms/verification/dom-empty-property.mjs JSDOM
node pms/verification/dom-team-access.mjs JSDOM
node pms/verification/browser-desk-conflict.mjs PLAYWRIGHT CONFLICT_SCREENSHOTS
node pms/verification/browser-ui-review.mjs PLAYWRIGHT UI_SCREENSHOTS
node pms/verification/edge-rate-batch.mjs PLAYWRIGHT RATE_SCREENSHOTS
node pms/verification/verify-ui-review.mjs --local-only
node pms/verification/desk-backup-drill.mjs
node pms/verification/desk-concurrency-drill.mjs
```

改价浏览器脚本本次显式设置 EDGE_PATH 为 Chrome 且 ALLOW_CHROMIUM_FALLBACK 为 1，日志标为 Chromium fallback。DOM 和 Node 未因最后的纯样式改动重复执行，最后的页面样式另以桌面 Edge、隔离 Chrome 和试解包复查。未验证当前候选在 Ubuntu、目标测试站、现场终端或真实渠道上的结果。

## 2026-12-28　复验收款回执、清理保护和改价确认

本机，Node 26.13.1。候选基于 `45db201`，保留原来的改动和索引，未向远程写入。原提交成功的 Actions 无法验证这些本地更改。只使用合成资料、回环地址和独立浏览器。

| 验收 | 结果 |
| --- | --- |
| Node | Windows 共 1028 项，1026 通过、0 跳过。仍是 communications.test.js 第 11 行和 self-checkin.test.js 第 111 行两个私有文件权限用例失败。Ubuntu 工作流和断言均未变。 |
| 专项与 Python | 原 55 项加 desk-payment-integrity 7 项、desk-receipt 1 项和 purge-integrity 10 项，共 73/73。Python 5/5。 |
| DOM | 第一轮 69/70，前台流程使用固定 100 毫秒等待，偶尔过早查询。改成等待实际刷新完成，保留原断言并加入三语首个营业日及日期栏检查。关键 9 次复跑通过。最终完整重跑 70/70，进程退出码 0。 |
| 桌面 Edge | 28 模块离线合成页 PASS。标题含 rate history 12-3-0-1 MYT 和 handoff 12:01。隔离 Edge 启动报告 TransactNamedPipe，未进入共享页面，不能算作共享服务实测。 |
| 隔离 Chrome | 原批量改价测试补充只触发 change 和无事件改价，执行两次原子提交、20 行历史、刷新及禁止抵达 4 组。临时 HTTP 服务上的收银界面两次丢失响应，经刷新只读确认 MYR 10 押金只有一笔。手机宽度 320、360、390 下日期显示检查通过。 |
| 本机试解包 | 通过仓库的 extract-release.py 将本机副本解到独立临时目录。只打包 74 个运行文件，排除账号恢复配置。54 个 JS 语法检查通过。该副本通过只读健康、20 个完整公开文件、244 个标识、后端路径拒绝访问、合成备份还原与四账号并发。已清理临时目录。未运行安装、SSH、部署或真实备份。 |

在仓库根目录运行下列命令。JSDOM 是本机 jsdom/lib/api.js 路径，PLAYWRIGHT 为本机 playwright/index.mjs。全量 DOM 按下文枚举方式执行，新增 dom-receipt-recovery.mjs。通过环境变量 CHROME_PATH 指定隔离 Chrome。edge-rate-batch 默认要求 Edge，明确设置 EDGE_PATH 为 Chrome 且 ALLOW_CHROMIUM_FALLBACK 为 1 时才记为 Chrome 回退。

```text
(cd pms && node --test --test-concurrency=2)
node --test pms/test/assignment-time-choices.test.js pms/test/desk-restart-continuity.test.js pms/test/mirror-segment-coverage.test.js pms/test/overdue-availability.test.js pms/test/public-continuous-availability.test.js pms/test/stay-handoff-overlap.test.js pms/test/sync-rehearsal.test.js pms/test/mirror-integrity.test.js pms/test/desk-receipt.test.js pms/test/desk-payment-integrity.test.js pms/test/purge-integrity.test.js
python -m unittest discover -s pms/test -p "test_*.py" -v
node pms/verification/dom-receipt-recovery.mjs <JSDOM>
node pms/verification/dom-front-desk-walkthrough.mjs <JSDOM>
node pms/verification/dom-data-cleanup.mjs <JSDOM>
node pms/verification/dom-rate-batch.mjs <JSDOM>
node pms/verification/dom-rate-history.mjs <JSDOM>
node pms/verification/desk-concurrency-drill.mjs
node pms/verification/desk-backup-drill.mjs
node pms/verification/verify-ui-review.mjs --local-only
node pms/verification/offline-rate-review.mjs <OUTPUT>/JOVIAN-frontdesk-final-edge.html
node pms/verification/browser-ui-review.mjs <PLAYWRIGHT> <OUTPUT>/frontdesk-final-ui
node pms/verification/edge-rate-batch.mjs <PLAYWRIGHT> <OUTPUT>/frontdesk-prices-edge
```

经本人同意发布到原测试站后，先核对该 SHA 的 Actions 与 Linux 结果，随后运行不带 --local-only 的公开文件验证。核对 app.js 中的 X-Jovian-Receipt、previewPayload、deskDate，workspace.css 中的 --desk-dates 与 demo-store.js 的 testOrderCleanup。私有 server 文件只在授权主机内核查 deskReceipt 与 x-jovian-receipt。正式可用性仍以[业务清单](../docs/pms/readiness-2026-12-28.md)为准。

## 2026-12-28　前台接班、换房时段与试运行核查

当前候选没有发布。基线 45db201 的 Actions 52242140105 仅作历史参照。Node 26.13.1，临时 SQLite、内存数据或回环 HTTP。没有读取真实门店状态、发送消息、写入 SmartOrder 或更改部署工作流。

| 验证路径 | 结果 |
| --- | --- |
| 新增八文件专项 | 55/55，包括两个前台连接争用、重开数据库、交接分钟、选房范围、逾期房态、整段询价、镜像分段更新和 12 项来源同步演练、9 项来源账务与在住保护 |
| 全部 Node | 1008/1010，无跳过。失败仍为 communications.test.js 第 11 行 NOBEDS 配置文件及 self-checkin.test.js 第 111 行住客密钥私有权限。未降低要求 |
| Python 与 JS 语法 | 5/5。54 个运行时 JS 文件通过 node --check |
| DOM | 69/69，包含新 dom-rate-policy-edit 和 dom-sync-review。全量运行期间补充来源费率和分摊校验，额外单独复跑同步页。来源少房、逐夜价差异和禁止转本地已在三语界面复验 |
| Edge | 28 模块离线合成 HTML，标题包含 PASS、handoff 12:01、rooms 1+1=0 continuous、rate history 12-3-0-1 MYT。未验证桌面 Edge 到沙箱共享端口 |
| 隔离 Chrome | browser-ui-review.mjs 连接本机内存服务，桌面和窄屏实跑。权限刷新失败重试、换房、收银错误回退与更正、钟点退房、餐食、保洁等通过，浏览器及本机服务均退出 |
| 本机 HTTP | verify-ui-review.mjs --local-only 检查 test-only、20 项公开文件完整内容及 236 个标识。三个后端模块请求均拒绝。该模式仅监听临时回环地址，不通过公网 |

在仓库根目录复跑。CHROME_PATH 指向本机 Chrome，PLAYWRIGHT 为本地 playwright/index.mjs。JSDOM 为 jsdom/lib/api.js。全套 DOM 为 verification 中所有 dom-*.mjs、communications-dom.mjs，另加 dom-folio-split.mjs 的 --amend 及 --lines。Edge 仅打开导出的合成页。

```text
node --test pms/test/assignment-time-choices.test.js pms/test/desk-restart-continuity.test.js pms/test/mirror-segment-coverage.test.js pms/test/overdue-availability.test.js pms/test/public-continuous-availability.test.js pms/test/stay-handoff-overlap.test.js pms/test/sync-rehearsal.test.js pms/test/mirror-integrity.test.js
node pms/verification/desk-concurrency-drill.mjs
node pms/verification/desk-backup-drill.mjs
(cd pms && node --test --test-concurrency=2)
python -m unittest discover -s pms/test -p "test_*.py" -v
node pms/verification/dom-rate-policy-edit.mjs <JSDOM>
node pms/verification/dom-sync-review.mjs <JSDOM>
node pms/verification/dom-front-desk-walkthrough.mjs <JSDOM>
node pms/verification/browser-ui-review.mjs <PLAYWRIGHT> <OUTPUT>/desk-checked-ui
node pms/verification/offline-rate-review.mjs <OUTPUT>/JOVIAN-desk-checked-edge.html
node pms/verification/verify-ui-review.mjs --local-only
```

本人明确同意并经原流程发布后，先确认对应 SHA 的 Actions 和 Ubuntu 测试，再执行下列公网只读检查。主机命令仅限有授权时在服务器本机执行，后端文件未公开。原部署目标为测试服务。正式营业的其余证据见[切换前清单](../docs/pms/readiness-2026-12-28.md)。

```text
curl -fsS https://pms.jovianhome.com/healthz
node pms/verification/verify-ui-review.mjs
grep -n 'releaseBlock' /opt/jovian-pms-test/current/server/store.js
grep -n 'reviewTrial' /opt/jovian-pms-test/current/server/smartorder-sync.js
```

## 2026-12-28　房价批次重载、权限与报表（本机合成）

Windows Node 26.13.1。当前 45db201 仅作基线。最近成功的 Actions 52242140105 不覆盖本机候选。未改 CI、权限检查或真实数据。

| 核验 | 结果 |
| --- | --- |
| Node | 两个新增专项文件 10/10，计入全量 953/955，无跳过。communications.test.js 的 NOBEDS 配置及 self-checkin.test.js 的住客密钥两项 Windows 私有文件权限检查仍失败 |
| Python | 5/5 |
| DOM | 全套 67/67。在扩充重载断言和收尾修正后另复跑下列 8 项，8/8。连续日显示为起止区间，非连续日另列 |
| 桌面 Edge | 离线 28 模块标题 PASS，rate history 12-3-0-1 MYT。临时回环端口在桌面 Edge 和独立客户端均超时。隔离 Edge 启动时管道失败，未进入预览 |
| 本机隔离 Chrome | HTTP + 内存 SQLite。preview、saved、amounts、history、pass 均完成。1 批、修订号 +1、12 条、刷新后禁止抵达 4 组、R01，进程退出码 0。已查看三张本机合成截图 |
| 本地发布标识 | 验证器语法及本地文件 18 个、标识 222 个匹配。未将候选发送到测试站，未以本次结果推断公网可用性 |

从仓库根目录运行，JSDOM 和 PLAYWRIGHT 分别为已安装的 jsdom/lib/api.js 与 playwright/index.mjs 绝对路径。隔离 Chrome 使用 CHROME_PATH 指向已安装的浏览器，输出目录只保留合成截图。Edge 打开离线 HTML。全套 DOM 范围沿用下节的脚本集合，另含新增的 dom-default-calendar 与 dom-detached-default。

```text
node --test pms/test/default-plan-scope.test.js pms/test/rate-record-report.test.js
(cd pms && node --test --test-concurrency=2)
python -m unittest discover -s pms/test -p "test_*.py" -v
node pms/verification/dom-default-calendar.mjs <JSDOM>
node pms/verification/dom-detached-default.mjs <JSDOM>
node pms/verification/dom-front-desk-walkthrough.mjs <JSDOM>
node pms/verification/dom-rate-batch.mjs <JSDOM>
node pms/verification/dom-rate-calendar.mjs <JSDOM>
node pms/verification/dom-rates.mjs <JSDOM>
node pms/verification/dom-rate-history.mjs <JSDOM>
node pms/verification/dom-report-reconciliation.mjs <JSDOM>
node pms/verification/offline-rate-review.mjs <OUTPUT>/JOVIAN-rate-scope-acceptance.html
node pms/verification/edge-shared-review.mjs <PLAYWRIGHT> <OUTPUT>/rate-1228-isolated-chrome
node --check pms/verification/verify-ui-review.mjs
```

先取得本人明确同意，发布后按提交查看 Actions 和 Ubuntu，成功后再执行下列只读核验。最后一项限有授权的主机端。/server/ 不公开。

```text
curl -fsS https://pms.jovianhome.com/healthz
node pms/verification/verify-ui-review.mjs
grep -n 'defaultRatePlanCode' /opt/jovian-pms-test/current/server/store.js
```

## 2026-12-28　多房取消、恢复、收银追溯与夜审当前房间（本地候选）

本机 Node 26.13.1。仅合成数据、内存 SQLite、本机回环 HTTP 和离线 Edge。本轮未连接测试站写入或执行真实夜审、结账、发码或设备操作。代码以 45db201 为基线，未提交和发布。

| 范围 | 结果 |
| --- | --- |
| 新增专项 | 24/24。多房取消与登记失效 10，恢复原价 5，收银明细 6，分段夜审 3。包含在全量 Node 内 |
| 全量 Node | Windows 943/945，未跳过。communications.test.js 的 NOBEDS 配置私有文件及 self-checkin.test.js 的住客密钥私有文件仍失败。没有降低权限校验或更改 CI |
| Python | 5/5 |
| DOM | 65 个不同场景通过，含复跑。一次并行运行在两文件更新期间 dom-bulk-parity.mjs 遇到 shortReceiptId 导出不匹配。文件固定后单独通过，前 14 个场景重跑通过。最后的分段夜审修正后，另复跑夜审、房态、订单和收银等 15 个相关场景通过 |
| Edge | 本机离线合成页加载 28 个模块。两项合计 MYR 175.50，违约金 MYR 12.75 只归首间，恢复第二间账单 MYR 95.50。另在 Edge 内运行分段夜审逻辑，核对当日使用 R01、吉隆坡跨午夜后 R02 有人时跳过。共享事务由本机 HTTP 与 SQLite 测试覆盖，Edge 未连接在线数据库 |
| 本地发布标识 | 16 个文件 205 项标识均存在。验证器通过语法检查。没有把本地标识当成公网验收 |

仓库根目录复验，JSDOM 是已安装的 jsdom/lib/api.js 路径。Edge 仅打开下列脚本生成的离线文件，核对标题含 PASS、cancel 2 + restore 95.50 和 audit R01 + midnight。

```text
node --test pms/test/cancel-selection.test.js pms/test/restore-charge.test.js pms/test/cashier-report-trace.test.js
node --test --test-name-pattern="night audit" pms/test/segment-occupancy.test.js
(cd pms && node --test --test-concurrency=2)
python -m unittest discover -s pms/test -p "test_*.py" -v
node pms/verification/dom-cancel-atomic.mjs <JSDOM>
node pms/verification/dom-cancel-picker.mjs <JSDOM>
node pms/verification/dom-report-reconciliation.mjs <JSDOM>
node pms/verification/dom-night-audit.mjs <JSDOM>
node pms/verification/offline-rate-review.mjs <OUTPUT>/JOVIAN-selection-acceptance.html
node --check pms/verification/verify-ui-review.mjs
```

全套 DOM 为 pms/verification/dom-*.mjs、communications-dom.mjs 及 dom-folio-split.mjs 额外的 --amend、--lines 两种方式。上轮 Chrome 自动退出超时仍未确认修复。真实第三方服务均未核验。

发布须先取得用户本人明确同意。届时按现有流水线检查对应提交的 Actions 和 Ubuntu，再用下列命令核对健康与文件内容。最后两条仅供已获授权的主机端只读核对。后端文件不对外提供。

```text
curl -fsS https://pms.jovianhome.com/healthz
node pms/verification/verify-ui-review.mjs
grep -n 'cancelBatchId' /opt/jovian-pms-test/current/server/store.js
grep -n 'order_cancelled' /opt/jovian-pms-test/current/server/self-checkin.js
```

## 2026-12-28　收银、房价与分段房态（本地候选）

合成数据新增专项 34/34。Windows Node 919/921，保留 NOBEDS 配置与住客加密密钥两项私有文件权限失败。Python 5/5。DOM 首轮 63 项通过，dom-daily-prices.mjs 并行时无输出，单独复跑通过，合计 64/64。Edge 离线回滚与 Chrome 共享模式业务断言通过。Windows 上 Playwright 等待 Chrome 退出超时，手动结束了对应测试命令，未计作进程正常退出。

Windows 失败分别为 communications.test.js 中的 NOBEDS config requires private files and rejects malformed credentials without exposing them，以及 guest encryption keys persist privately and missing keys never silently replace encrypted history。本轮未更改密钥、文件权限和 CI。Chrome 共享房价测试另核对一次提交、版本加一、12 条价格变动、重新加载和 4 组禁止到店记录。单独的空白页关闭实验也在断开后等待 Chrome 退出，Windows 报告无法完成结束进程操作。未调整系统策略。仅业务断言和页面证据通过，关闭问题待独立环境复测。

工作目录为仓库根，Node 26.13.1。JSDOM 参数指向本地已安装的 jsdom/lib/api.js，浏览器参数指向本机 Playwright 的 index.mjs。所有写入仅限合成数据。可复验命令如下。

```text
node --test pms/test/cashier-lines.test.js pms/test/segment-occupancy.test.js pms/test/segment-departure.test.js pms/test/rate-remap.test.js pms/test/public-quote-restrictions.test.js
(cd pms && node --test --test-concurrency=2)
python -m unittest discover -s pms/test -p "test_*.py" -v
node pms/verification/dom-cashier-lines.mjs <JSDOM>
node pms/verification/dom-cancel-picker.mjs <JSDOM>
node pms/verification/dom-daily-prices.mjs <JSDOM>
node pms/verification/dom-folio-split.mjs <JSDOM>
node pms/verification/dom-folio-split.mjs <JSDOM> --lines
node pms/verification/dom-folio-split.mjs <JSDOM> --amend
node pms/verification/browser-ui-review.mjs <PLAYWRIGHT> <OUTPUT>
node pms/verification/edge-shared-review.mjs <PLAYWRIGHT> <OUTPUT>
node pms/verification/offline-rate-review.mjs <OUTPUT>/JOVIAN-cashier-acceptance.html
```

全套界面脚本为 verification/dom-*.mjs、communications-dom.mjs 及上述两个拆账额外模式。Chrome 使用隔离浏览器连接回环地址和 SQLite 内存库，验证 390 与 1440 像素下两行现金和卡合计 55.00，拒绝超额退押金后版本与订单不变，改正后恰增一个版本、两行同组流水。Edge 在无网络的本地文件中检查输入、合计与失败回滚，不代表 Edge 已验证共享写入。

本地静态核对覆盖 16 个文件、193 个标识，包括 bindCashier、data-pay-total、postCashier、cashierBatchId 和 derivedChange。待明确批准发布后，再核对新提交对应的 Actions、测试站 /healthz 与公开资产。未对外探测 /server/，本地标识不能证明服务端已上线。

## 2026-12-28　钟点房、住宿明细与夜审（本地待批准）

**发布限制**　改动仍在原工作区，保留先前暂存的文件与后续修改，尚未提交、推送、合并或部署。用户本人明确同意前仅准备与测试。推送发布分支的 pms/** 即会触发原有检查和发布，不能用推送来试跑。

原分支 jovian-pms-test 的 GitHub 和本机 HEAD 均为 [45db201](https://github.com/Popo841103/codex-pan/commit/45db2019dbaaafb27b04be653607d58050336190)。已复核该版本的 [发布记录 52242140105](https://github.com/Popo841103/codex-pan/actions/runs/52242140105) 和更早的 [多区间调价与历史 52085831198](https://github.com/Popo841103/codex-pan/actions/runs/52085831198)，两次验证与测试服务部署均成功。Edge 直读 [原测试站健康页](https://pms.jovianhome.com/healthz) 返回 ok、jovian-pms、test-only。命令行本次 DNS 解析报 ENOTFOUND，未以公网哈希核实当前文件。本次本机候选已核对 16 项资源的 183 个标识。没有从公网访问 /server/。

**已发布基线**　[首次排房、分段换房、包栋列及角色刷新](../docs/pms/room-assignment-access-2026-12-28.md) 在 45db201。当次 Ubuntu Node 873/873，Python 5/5，Windows Node 871/873，DOM 60/60。原版本公开资源 16 项核对记录属于此前发布。

**本地候选**　[主单与单项住宿卡片](../docs/pms/stay-summary-2026-12-28.md) 共用本店房型、已选价格计划、到离日期与时刻、成人儿童婴儿人数。时段单不显示原服务端已拒绝的普通编辑与续住。详见 [夜审、退房与报表口径](../docs/pms/hourly-boundary-2026-12-28.md)。

房态 → 订单详情、换房提示、整单日志、打印预览、退房确认及日历导出使用实际使用日。首页 → 夜审工作台将当日未离和已退未结分列。处理全部按马来西亚操作自然日和实际离店日比较。已夜审的钟点单限制撤销退房，授权例外仍受原结账保护。日库存和远期库存、住客账、登记与入住人、客户明细、佣金、发票查询、住宿流水及房间异动同步修正，不修改历史快照或计价。批量调价和退房的确认框与说明改成同一行。

本机 Windows Node 26.13.1 通过 885/887。仅原有 NOBEDS 配置及客人加密密钥文件的两项私有权限检查未通过，保留原断言。Python 5/5，DOM 62/62。桌面 Edge 独立合成页通过多区间两次保存、20 项历史变化、分组筛选、闰日 22:00 → 24:00 和登记卡。Edge 对临时回环端口超时，隔离无头 Edge 启动失败。Chrome 在本机隔离共享服务核对单次提交、修订号 +1、重载后的 12 项变化与 4 组禁止到店，单查排除的 1 月 2 日无结果，扩至 1 月 3 日只显示 3 日的 4 组。另验证单次钟点退房和 390 像素宽度。未把离线 Edge 当作共享后台实测。

在 pms 目录用 Node 24+ 执行，参数使用本机实际安装的 jsdom 和 Playwright 入口。桌面 Edge 打开生成的本机 HTML。Chrome 测试由 CHROME_PATH 指定本机浏览器，所有业务样本均在隔离内存中。
~~~sh
node --test
python -m unittest discover -s test -p "test_*.py" -v
node --test test/hourly-audit-boundary.test.js test/hourly-report-boundary.test.js test/stay-summary.test.js test/calendar-view.test.js
node verification/dom-stay-summary.mjs node_modules/jsdom/lib/api.js
node verification/dom-hourly-boundary.mjs node_modules/jsdom/lib/api.js
node verification/dom-rate-batch.mjs node_modules/jsdom/lib/api.js
node verification/dom-rate-history.mjs node_modules/jsdom/lib/api.js
node verification/dom-assign-room.mjs node_modules/jsdom/lib/api.js
node verification/dom-desk-refresh.mjs node_modules/jsdom/lib/api.js
node verification/dom-order-bundle.mjs node_modules/jsdom/lib/api.js
node verification/offline-rate-review.mjs ../JOVIAN-hourly-acceptance.html
node verification/edge-shared-review.mjs node_modules/playwright/index.mjs ../synthetic-review
node verification/browser-ui-review.mjs node_modules/playwright/index.mjs ../synthetic-review
~~~
完整 DOM 枚举 verification 下的 dom-*.mjs、communications-dom.mjs 以及 dom-folio-split.mjs 的 --amend 和 --lines 两种模式。只有用户同意并经原有流程部署后，才按对应版本执行 node verification/verify-ui-review.mjs 比对公开资源。

本次未执行真实业务，未访问客人消息、凭据、真实订单、资金或门锁。既有参考记录与 JOVIAN 独立实现分开记录，未核对第三方钟点续时、历史目录名称、实际设备或渠道。NOBEDS、支付和 TTHotel 均未配置。未对本地候选执行 Ubuntu CI 或发布验证。

---

## 2026-12-28　保洁、餐食与多房型选房

沿用 Popo841103/codex-pan 的 jovian-pms-test 分支和[原测试站](https://pms.jovianhome.com/web/)。各行对应同一条提交历史，后续版本包含前面的改动。

| 现场说明 | 运行时 | Actions | Ubuntu Node | Windows Node | 合成 DOM |
| --- | --- | --- | --- | --- | --- |
| [保洁概览与派工](../docs/pms/housekeeping-desk-2026-12-28.md) | [97325ca](https://github.com/Popo841103/codex-pan/commit/97325ca4987af48c28b30a9ded3e33f43c0358e3) | [52233908119](https://github.com/Popo841103/codex-pan/actions/runs/52233908119) | 847/847 | 845/847 | 55/55 |
| [餐食明细与汇总](../docs/pms/meal-desk-2026-12-28.md) | [9a0e2c1](https://github.com/Popo841103/codex-pan/commit/9a0e2c1f1bf87aeef05ad438de55e224c91bc528) | [52237211243](https://github.com/Popo841103/codex-pan/actions/runs/52237211243) | 855/855 | 853/855 | 56/56 |
| [多房型批量选房](../docs/pms/composer-rooms-2026-12-28.md) | [e62f5da](https://github.com/Popo841103/codex-pan/commit/e62f5da1ac47faf5b281f50fa76fd73680917f84) | [52238864017](https://github.com/Popo841103/codex-pan/actions/runs/52238864017) | 862/862 | 860/862 | 57/57 |

在 pms 目录使用 Node 24 或更新版本。下列 DOM 脚本最后一个参数是本机已安装的 jsdom 入口。验证脚本只访问公开的测试服务。部署新版本后，须在相同运行时提交的工作区核对文件。
~~~sh
node --test
python -m unittest discover -s test -p "test_*.py" -v
node verification/dom-housekeeping-desk.mjs node_modules/jsdom/lib/api.js
node verification/dom-meal-desk.mjs node_modules/jsdom/lib/api.js
node verification/dom-bulk-types.mjs node_modules/jsdom/lib/api.js
node verification/browser-ui-review.mjs node_modules/playwright/index.mjs ../synthetic-review
node verification/offline-rate-review.mjs ../JOVIAN-rate-review.html
node verification/verify-ui-review.mjs
~~~
重点标识为 app.js 的 data-hk-desk、data-hk-assign、data-meal-desk、data-meal-group、data-meal-redeem、data-meal-reverse，以及 reservation-ui.js 的 bulkTypePreview、data-bulk-matrix、data-bulk-remaining 与 data-bulk-subtotal。

补充记录 · 多房型版首次与 Node、浏览器同时跑 DOM 时，dom-desk-access.mjs 在切换为只读角色后的界面检查失败一次。原断言单独连跑两次通过，随后以两个并行进程重跑全部 57 项。未更改断言，首次失败原因未确定。另以 edge-shared-review.mjs 在隔离 Chromium 验证一次房价批量提交、修订号增加 1、重载后 12 项变化、4 组禁止到店历史与 R01 查询。

三批 Python 在本地和 Ubuntu 均为 5/5。Windows Node 26.13.1 均仅有 NOBEDS 配置及宾客加密密钥文件私有权限两项失败，未修改校验。每次先确认 Actions 成功，再只读检查 [健康页](https://pms.jovianhome.com/healthz) 返回 jovian-pms 和 test-only，16 份公开文件逐项核对标识及 LF 归一化 SHA-256。服务端以合成测试和部署记录为据，未访问 /server/ 或主机文件。

Edge 在本机离线合成页核对了 14 天任务、80 行房态、餐食剩余 2 份及多房型草稿 MYR 427.75。Windows 隔离的无界面 Edge 启动超时，共享后台用 Chrome 的内存测试服务完成桌面与 390 像素宽度验证。三语 DOM 另核对原单 MYR 140.00 加 MYR 318.50 后合计 MYR 458.50。截图仅保存在本机。

参考实见沿用已有只读调研。保洁审批与返工、餐食核销细节及金额公式、批量一口价分摊和逐行排房规则仍缺证据。本次未操作真实商户、客人消息、账号、订单、资金、设备或生产数据。NOBEDS、支付及 TTHotel 仍按未配置处理。

---

## 2026-12-27　房态表、跨页预览与导出

在原仓库 Popo841103/codex-pan 的 jovian-pms-test 分支接续 3e85c57。[运行时 4cef13a](https://github.com/Popo841103/codex-pan/commit/4cef13a0dd0318082d11b4facc0f519b68960eb3) 经 [Actions 52105620641](https://github.com/Popo841103/codex-pan/actions/runs/52105620641) 部署到原测试站，Ubuntu Node 826/826，Python 5/5。未新建仓库、分支或服务，未改账号、数据库、部署流程和现有财务规则。

房态 → 房态表支持按日、入住或离店日期查询房间与床位，按房型、房号、分组、状态、脏净、渠道、入住类型和关键字筛选。预订人链接返回原住宿详情。手机展开「更多筛选」。房情表保留按房型汇总。单日与房态表共用占用判定，未重新排房的暂存恢复单不再显示在旧房段。两天 80 行按 50 + 30 翻页，打印预览和 CSV 包含两页，未实际打印。

Windows Node 26.13.1 通过 824/826，保留 NOBEDS 配置与宾客加密密钥的两项文件权限失败。Python 5/5，DOM 54/54。Chromium 在隔离共享服务通过桌面与 390 像素宽度复核，33 张合成截图只存本机。多区间价格只提交一次，修订号增加 1，重载后 12 项变化和 4 组禁止到店历史可核对，R01 住宿与原订单、资源、关房和营业日不变。

Edge 离线合成页通过 80 行预览和三语回归。桌面 Edge 访问临时 127.0.0.1 端口两次超时，另一独立进程也无法连接。共享交互由同进程启动的隔离 Chromium 验证，未确认桌面 Edge 共享模式。Actions 成功后另行核验公网 /healthz 返回 ok、jovian-pms、test-only。15 份公开资产标识与换行归一后的 SHA-256 均一致。未对线上订单执行操作，未从外部读取 /server/。

参考系统的筛选枚举、独立权限、打印模板和导出格式仍未验证。31 天区间和 50 行分页为 JOVIAN 展示选择，清洁状态与清洁备注仅取当前值。NOBEDS、支付和 TTHotel 仍未配置。详见[依据与核对口径](../docs/pms/room-board-2026-12-27.md)。

### 本批复核命令

从 pms 目录运行，使用本机测试依赖及隔离的合成输出目录。最后一条在原流水线成功后运行。

```sh
node --test --test-concurrency=3
python -m unittest discover -s test -p "test_*.py" -v
node --test test/room-board.test.js test/brand.test.js
node verification/dom-room-board.mjs "$JSDOM_API"
node verification/browser-ui-review.mjs "$PLAYWRIGHT_INDEX" "$SYNTHETIC_OUT"
node verification/edge-shared-review.mjs "$PLAYWRIGHT_INDEX"
node verification/offline-rate-review.mjs "$SYNTHETIC_OUT/offline.html"
node verification/verify-ui-review.mjs
```

全套 DOM 包括 dom-*.mjs、communications-dom.mjs 以及 dom-folio-split.mjs 的 --amend、--lines 两种额外模式。共享脚本传入 Playwright 入口时使用本机隔离 Chromium，可通过 CHROME_PATH 指定已安装的浏览器。不带参数仅启动五分钟的回环服务供桌面浏览器复核。Edge 打开本机离线页应显示 JOVIAN RATE TEST PASS、Edge、board 80。公网标识包括 renderRoomBoard、data-room-board、data-board-query、data-board-print 与 data-board-csv。

---

## 2026-12-27　房型授权、按人员交班和窄屏报表入口

继续使用原仓库 Popo841103/codex-pan 和 jovian-pms-test 分支，接续 e0db7d4。[运行时 4771018](https://github.com/Popo841103/codex-pan/commit/4771018d614adef691c2442ed950e6f416861fff) 经 [Actions 52102292324](https://github.com/Popo841103/codex-pan/actions/runs/52102292324) 验证并部署到既有测试站。Ubuntu Node 818/818，Python 5/5。未更改发布方式、账号和历史账本。

首页 → 夜审保留原授权入口。限定房型的员工可核对可见异常，不能执行整店夜审和交班。统计 → 应收账款、佣金及客户 → 企业客户按门店区分整店账和已授权住宿。整店储值与月结不从局部流水重算。客户档案按当前明确绑定的住宿展示，解绑和撤权后刷新生效。交班和经理报表按已存的时间和操作人筛选，接待与收银共用规则。窄屏可横向进入原二级菜单。

Windows Node 26.13.1 通过 816/818，保留 NOBEDS 配置及宾客加密密钥两项私有文件权限失败。Python 5/5，DOM 53/53。Chromium 本机共享服务生成 31 张合成验收截图，仅本机保存。Edge 离线页通过三语工作台和原有房价、报表交互。24,420 条合成异动按日查询返回限定员工 210 条、管理员 315 条，空日 0 条。

公网在 Actions 成功后复核 /healthz，返回 ok、jovian-pms、test-only。15 份公开资产的标识与换行归一后的 SHA-256 均匹配。服务端权限依据本地合成测试及 Ubuntu CI，未从外部读取 /server/，未做主机文件核对或线上业务写入。

授权细则属于 JOVIAN 实现，未核实参考系统对独立档案的精细授权。仍缺其他独立子系统全覆盖、生产规模性能、真实班次和外部服务实测。NOBEDS、支付、TTHotel 按未配置处理。详见[操作与验证边界](../docs/pms/desk-access-2026-12-27.md)。

### 本批复核命令

从 pms 目录运行。先指定本机测试依赖和合成输出位置，最后一条在原流水线成功后运行。

```sh
node --test --test-concurrency=3
python -m unittest discover -s test -p "test_*.py" -v
node --test test/room-scope-accounts.test.js test/room-scope-customers.test.js test/audit-volume.test.js test/internal-display.test.js
node verification/dom-desk-access.mjs "$JSDOM_API"
node verification/dom-source-summary.mjs "$JSDOM_API"
node verification/dom-audit-history.mjs "$JSDOM_API"
node verification/browser-ui-review.mjs "$PLAYWRIGHT_INDEX" "$SYNTHETIC_OUT"
node verification/offline-rate-review.mjs "$SYNTHETIC_OUT/offline.html"
node verification/verify-ui-review.mjs
```

全套 DOM 包括 dom-*.mjs、communications-dom.mjs 以及 dom-folio-split.mjs 的 --amend、--lines 两种额外模式。Edge 只打开本地合成文件，标题出现 JOVIAN RATE TEST PASS 和 desk 3 langs。公开资产核对包含 data-desk-scope、data-note-scope、deskScopeShift、commissionClosedThrough、wholeDeskAction 和 r.actor===h.operator。

---

## 2026-12-27　历史查询与首页流水汇总

接续 Popo841103/codex-pan 的 jovian-pms-test 分支 ff6558c。[运行时 8a60622](https://github.com/Popo841103/codex-pan/commit/8a60622decfa2579d702d3760abe824392082157)，[Actions 52099060456](https://github.com/Popo841103/codex-pan/actions/runs/52099060456) 已检查并部署至原测试站。Ubuntu Node 803/803，Python 5/5。

- 首页 → 流水汇总。按支付方式列常规、AR 核销、储值、记一笔与合计，笔数和净额分别列出。原住宿明细与押金保留。AR 一次核销多笔应收只计一次，企业余额抵扣不重复算入外部流水。手工记一笔按填报日，其他按马来西亚操作日。营业总览不再把无渠道的记一笔重复计入每个渠道。
- 统计 → 房间异动记录、财务异动、佣金、交班与经理接待记录，日历 → 房态日志，住宿项与主单操作记录。共享首页预取上限仍为 500 条。更早记录按门店、房型和查询用途逐页读取。财务异动导出需完整获取各页，网络失败可从中断页重试。改价历史继续读取独立的 rateChanges。详见[证据、口径与复现](../docs/pms/history-and-transactions-2026-12-27.md)。

Windows Node 26.13.1 通过 801/803，新增 9 项通过。已知 NOBEDS 配置与客人加密密钥的两项私有文件权限断言失败，未放宽检查。Python 5/5，DOM 52/52。Chromium 本机内存服务复核 505 条后续操作之前的房间异动、四类流水合计 MYR 83.25 及押金 MYR 15.00 独立显示，桌面与手机共 29 张合成截图留在本机。Edge 离线复核 MYR 41.25 的独立样本、异动、原有多区间房价与价格记录。

部署后 /healthz HTTP 200，ok=true、jovian-pms、test-only。15 个公开文件功能标识及统一换行后 SHA-256 与本机一致。未登录线上系统、未执行服务端主机 grep，不以公开资源证明线上权限或实际交易。未访问真实客人、资金或门锁。未重登参考站。多来源计算为 JOVIAN 独立实现，参考站的计数与冲销细节仍未核实。后续待核对大体量历史查询性能、独立客户目录、门店级 AR 与班次快照的授权边界。NOBEDS、外部支付、TTHotel 仍未配置。

### 本批复核命令

在 pms 目录下运行，路径用本机依赖替换。最后一项在部署成功后执行。

```sh
node --test --test-concurrency=3
python -m unittest discover -s test -p "test_*.py" -v
node --test test/audit-history.test.js test/reconciliation-sources.test.js
node verification/dom-audit-history.mjs <jsdom-api-path>
node verification/dom-source-summary.mjs <jsdom-api-path>
node verification/browser-ui-review.mjs <playwright-index-path> <synthetic-output-dir>
node verification/offline-rate-review.mjs <synthetic-offline-html>
node verification/verify-ui-review.mjs
```

52 个 DOM 场景覆盖所有 dom-*.mjs、communications-dom.mjs 和 dom-folio-split.mjs 的 --amend、--lines。公开标识包括 data-history-next、data-history-retry、data-source-summary、data-source-total、data-stay-receipts、data-movement-grid。私有历史接口仅用本机合成会话验证。

---

## 2026-12-27　按门店和房型限制前台可见范围

接续 Popo841103/codex-pan 的 jovian-pms-test 分支 9415703。[运行时 336da94](https://github.com/Popo841103/codex-pan/commit/336da9423040ca31af9f957f4c323e1253a413b0)，[Actions 52096701306](https://github.com/Popo841103/codex-pan/actions/runs/52096701306) 检查及部署成功。Ubuntu Node 794/794，Python 5/5。沿用原仓库与原发布流程。

- 订单 → 住宿订单 → 主订单概览。按当前门店授权房型显示住宿、小计和导出。部分主单显示中英马提示，隐藏整单结账及整笔冲销。房费明细、房间异动、申请、通知、房态日志、可见审计按当前范围筛选。
- 单日房态、房价房量、每日及未来库存。跨房型的共享空间仍保留占用。未分房时由整店规划器核对可售量，不能把预排当成固定房号。合成对照中备用套房空闲、被占用、释放后，两种角色可售均为 2、0、2。详见[房型范围复核](../docs/pms/room-scope-review-2026-12-27.md)。

本机 Windows Node 26.13.1 通过 792/794，14 项新增用例通过。仅原有 NOBEDS 配置和客人加密密钥两项私有文件权限断言失败，未放宽检查。Python 5/5，DOM 50/50。Chromium 本地合成环境复核桌面及手机布局，26 张截图留在本机。Edge 离线页核对授权小计 MYR 175.50、房价预览、历史、房费及交易。部署后 /healthz 返回 200、ok=true、jovian-pms、test-only，14 个公开文件标识及统一换行后的 SHA-256 一致。未登录测试站进行业务操作，未执行主机 grep，公开资产不验证服务端授权结果。

未重登 SmartOrder 或读取实际客人资料。未改真实订单、资金、数据库或门锁。未覆盖独立客户目录、门店级 AR、佣金及班次快照的全量房型权限核对。仍需核实超过 500 条的历史查询、跨来源去重和大量待排共享订单的性能。NOBEDS、支付、TTHotel 仍未配置。

### 本批复核命令

在 pms 目录下运行，路径用本机依赖替换。最后一项在部署成功后执行。

```sh
node --test --test-concurrency=3
python -m unittest discover -s test -p "test_*.py" -v
node --test test/room-scope-read.test.js test/room-scope-notices.test.js test/room-scope-availability.test.js
node verification/dom-room-scope.mjs <jsdom-api-path>
node verification/browser-ui-review.mjs <playwright-index-path> <synthetic-output-dir>
node verification/offline-rate-review.mjs <synthetic-offline-html>
node verification/verify-ui-review.mjs
```

50 个 DOM 场景包含全部 dom-*.mjs、communications-dom.mjs 和 dom-folio-split.mjs 的 --amend、--lines 两种额外参数。公开标识包括 data-limited-reservation、data-scope-totals、sharedOccupancy、sharedAvailability。

---

## 2026-12-27　住宿明细、房间异动和交易对账

原仓库 Popo841103/codex-pan，分支 jovian-pms-test，接续 ed370bd。[运行时 eb9291a](https://github.com/Popo841103/codex-pan/commit/eb9291a43dafd469dfaf733e0eee4c3a7b8f67f2)。[Actions 52093531452](https://github.com/Popo841103/codex-pan/actions/runs/52093531452)。检查与部署成功，Ubuntu Node 780/780，Python 5/5。

- 统计 → 房费明细、客房其他消费明细、客房违约金明细、房间异动记录。单晚只计一个间夜，钟点房计费独列，消费与取消操作时刻另列。异动保留撤销、恢复、换房和批量暂存的可见快照，不用当前账单回填历史。
- 统计 → 运营查询工作台 → 交易汇总 / 收银明细。汇总按马来西亚交易日，直达明细默认入住日。单、双分组可下钻并返回。合并收款按分摊行统计，冲销按退款行，内部转移不计收银，押金独立。查询和 CSV 都按当前门店关联字段。详见[六张报表核对](../docs/pms/finance-report-review-2026-12-27.md)。
- 本机 Windows Node 26 通过 778/780。仅原有 NOBEDS 配置和客人加密密钥两项私有文件权限断言失败，未改校验。Python 5/5，DOM 49/49。Chromium 24 张合成界面检查，Edge 离线页复核房费 MYR 120.00、收款 MYR 35.25 及交易日期切换。测试站 /healthz 返回 HTTP 200、ok=true、jovian-pms、test-only。13 个公开前端和领域文件的功能标识、换行标准化后的 SHA-256 均与本机匹配。此项不证明已登录的线上交易流程。
- 未重登参考站，沿用既有只读证据。未接触线上交易、客人、门锁或账号。服务端代码不对外提供。未核验共享审计按房型完整裁剪、超过最近 500 条的异动追溯，以及住宿、AR、记一笔及储值之间跨来源去重。未配置的外部渠道、支付、门锁不作联调结论。

### 复核命令

在 pms 目录执行。DOM 路径指向本机已安装的 jsdom/lib/api.js，浏览器测试使用隔离的合成环境。最后一条只在部署成功后核对公开资源。

```sh
node --test --test-concurrency=3
python -m unittest discover -s test -p "test_*.py" -v
node verification/dom-report-reconciliation.mjs <jsdom-api-path>
node verification/dom-parity-workbench.mjs <jsdom-api-path>
node verification/browser-ui-review.mjs <playwright-index-path> <synthetic-output-dir>
node verification/offline-rate-review.mjs <synthetic-offline-html>
node verification/verify-ui-review.mjs
```

本次 DOM 共 49 个场景，含所有 dom-*.mjs、communications-dom.mjs 及 dom-folio-split 的 --amend 与 --lines 变体。部署后检查 data-room-charge-totals、data-report-operator、data-movement-kind、data-transaction-view、data-receipt-totals、data-transaction-drill 和 groupKey2。

---

## 2026-12-27　首页快捷功能、房态显示与订单草稿

原分支 jovian-pms-test 从 b5533e6 增量更新至 [运行时 b286a08](https://github.com/Popo841103/codex-pan/commit/b286a08be12e2333aa50803bf224090f39d423ae)。[Actions 52089644207](https://github.com/Popo841103/codex-pan/actions/runs/52089644207) 检查和部署均成功。Ubuntu Node 24 通过 760/760，Python 5/5。本地 Windows Node 26 通过 758/760，仍为既有两项私有文件权限失败，未降低校验。Python 5/5，DOM 48/48。公开 /healthz 返回 200、ok=true、jovian-pms、test-only。12 个公开文件的关键标识和统一换行后全文 SHA-256 与运行时一致。

[对照依据、操作与验收范围](../docs/pms/display-drafts-review-2026-12-27.md)

### 重跑验证

从原仓库根目录执行。完整 DOM 枚举和浏览器依赖说明沿用下节。包括本轮新增的 dom-display-options、dom-reservation-extras 和更新后的 dom-home-parity。无须线上账号。

```bash
(cd pms && node --test --test-concurrency=3)
python -m unittest discover -s pms/test -p 'test_*.py' -v
for f in pms/verification/dom-*.mjs pms/verification/communications-dom.mjs
do
  node "$f" "$JSDOM_API" || exit 1
done
node pms/verification/dom-folio-split.mjs "$JSDOM_API" --amend
node pms/verification/dom-folio-split.mjs "$JSDOM_API" --lines
node pms/verification/browser-ui-review.mjs "$PLAYWRIGHT_API" ../outputs/JOVIAN-display-review
node pms/verification/offline-rate-review.mjs ../outputs/JOVIAN-rate-review.html
# 发布成功后核对公开文件
node pms/verification/verify-ui-review.mjs
```

公开标识含 dashboard-ui.js 的 data-shortcut-count、data-source-window，app.js 的 data-calendar-preferences、room-drag-preview，workspace-ui.js 的 roomDisplayOrder、stayDisplayName，reservation-ui.js 的 reservation-item-dialog、data-item-apply，和公开 /src/demo-store.js 中的分段换房保护。离线 HTML 含本地代码，只在隔离测试中使用，未上传。

仅在合成数据上执行操作。Chrome 本机内存服务验证桌面真实拖动、手机布局及取消；Edge 运行禁网合成页面，核对两批调价、20 条变更、六页签、显示偏好和 MYR 152.50 加 5.25 合计 157.75。未做 Edge 共享 API 验收、线上订单写入或私有 /server/ 读取。

未覆盖参考系统未核实的高级状态配色、独立消费日、逐日分摊、现金支出记账、附件和消息发送、报表全部下钻。NOBEDS、支付、TTHotel 按未配置处理。

---

## 2026-12-27　多区间调价、价格历史及前台订单核对

继续使用 [Popo841103/codex-pan 的 jovian-pms-test 分支](https://github.com/Popo841103/codex-pan/tree/jovian-pms-test/pms)。运行时提交从 b430f13 顺序追加，只有测试站发布。没有新建 GitHub 仓库、改工作流、覆盖账号与数据库或操作真实订单、房价、资金、消息、门锁。

|功能及运行时|GitHub Actions 检查和实际发布|Ubuntu Node 24|本机 Windows Node 26|Python|本机 DOM|
|---|---|---|---|---|---|
|[1a3578f 多段房价及历史](https://github.com/Popo841103/codex-pan/commit/1a3578f085237de61be33af572010f54c6664461)|[52085831198 成功](https://github.com/Popo841103/codex-pan/actions/runs/52085831198)|739/739|737/739|5/5|44/44|
|[9ef8423 前台概览与订单](https://github.com/Popo841103/codex-pan/commit/9ef84234f3a986391f78d88cf3a761dbdb564ba9)|[52087822941 成功](https://github.com/Popo841103/codex-pan/actions/runs/52087822941)|751/751|749/751|5/5|46/46|

Windows 两项失败仍为 NOBEDS 私有文件和客人加密密钥文件权限，未修改断言。预订引擎准备页并行测试曾超时，原用例单跑和完整 46 条重跑均通过。

详见 [房价与历史验收](../docs/pms/rates-review-2026-12-27.md) 和 [前台队列、筛选及每日房价](../docs/pms/frontdesk-review-2026-12-27.md)。

### 复核方法

从仓库根目录运行，jsdom 和 Playwright 使用测试机已安装的模块入口。两个浏览器流程仅使用隔离合成数据。最后一条在发布成功且工作树与该运行时一致后执行。

```bash
(cd pms && node --test --test-concurrency=4)
python -m unittest discover -s pms/test -p 'test_*.py' -v
for f in pms/verification/dom-*.mjs pms/verification/communications-dom.mjs
do
  node "$f" "$JSDOM_API" || exit 1
done
node pms/verification/dom-folio-split.mjs "$JSDOM_API" --amend
node pms/verification/dom-folio-split.mjs "$JSDOM_API" --lines
node pms/verification/edge-rate-batch.mjs "$PLAYWRIGHT_API" ../outputs/JOVIAN-rates
node pms/verification/browser-ui-review.mjs "$PLAYWRIGHT_API" ../outputs/JOVIAN-desk-review
node pms/verification/offline-rate-review.mjs ../outputs/JOVIAN-rate-review.html
node pms/verification/verify-ui-review.mjs
```

浏览器实测记录见两篇复核文档。Edge 桌面仅打开离线合成 HTML。房价共享服务场景用 ALLOW_CHROMIUM_FALLBACK=1 和指向 Chrome 的 EDGE_PATH 执行，前台场景使用 CHROME_PATH。

重点检查 app.js 的 data-rate-preview、data-order-filters，dashboard-ui.js 的 data-today-summary，reservation-ui.js 的 daily-prices-dialog，workspace-ui.js 的 data-rate-history-row，以及 /src/dashboard.js 的 departureDate、/src/order-filters.js 的 stayType。脚本同时核对其他公开脚本和 CSS 共 11 个文件。

### 验证边界与剩余工作

- 独立部署后，公网 /healthz 均为 HTTP 200、ok=true、jovian-pms、test-only。两个版本分别核对 9 和 11 个公网文件，标识和统一换行后的 SHA-256 与发布版本一致。没有公网访问 /server/，未实测服务器内部文件或登录后的在线写入。
- Chrome 在本机隔离内存数据库上跑真实交互和刷新。Microsoft Edge 用禁用外部网络的合成页面，标题返回 PASS，未验证其连接共享 API。测试用 HTML 不发布。真实客人会话未打开，截图均来自合成 JOVIAN。参考依据采用既有只读记录。没有新增运行时模块。
- 仍需核实参考系统跨日实际办理口径、订单导出字段权限、批量改价未打开的高级控件及报表明细。不将合成测试外推成真实 OTA、NOBEDS、支付、TTHotel 接通。

---

## 2026-12-27　前台工作流复核与测试站发布

[运行时 9784e8c](https://github.com/Popo841103/codex-pan/commit/9784e8c4cd78fafa2e170b70d268ecdad429ae99) 在 9e69c95 基础上增量修改。[Actions 52081369420](https://github.com/Popo841103/codex-pan/actions/runs/52081369420) 的检查与实际部署均成功。Ubuntu Node 24 通过 727/727，Python 通过 5/5。本地 Windows Node 26 通过 725/727，保留 NOBEDS 私有配置和客人加密密钥两项文件权限失败，未降低校验。Python 5/5、合成 DOM 41/41、Chromium 桌面与手机窗口检查通过。

公网 /healthz 返回 HTTP 200、jovian-pms、test-only。app.js、dashboard-ui.js、reservation-ui.js、workspace-ui.js、order-columns.js、workspace.css 的页面标识与统一换行后的全文 SHA-256 均和运行时提交一致。仅核对公开资源，未通过公网读取服务端文件，未操作在线订单、账务、客人消息或门锁。

从仓库根目录运行。JSDOM_API 指向已安装的 jsdom/lib/api.js，PLAYWRIGHT_API 指向 Playwright 的 index.mjs。CHROME_PATH 可指定本机 Chromium 可执行文件。浏览器验证仅使用本地内存库和一次性浏览器上下文。

```bash
(cd pms && node --test)
python3 -m unittest discover -s pms/test -p 'test_*.py' -v
for file in pms/verification/dom-*.mjs pms/verification/communications-dom.mjs
do
  node "$file" "$JSDOM_API" || exit 1
done
node pms/verification/dom-folio-split.mjs "$JSDOM_API" --amend
node pms/verification/dom-folio-split.mjs "$JSDOM_API" --lines
node pms/verification/browser-ui-review.mjs "$PLAYWRIGHT_API" ../outputs/JOVIAN-ui-review
# 先确认目标提交的 Actions 已部署，再用同一提交的文件核对测试站
node pms/verification/verify-ui-review.mjs
```

新增 DOM 覆盖 dom-home-parity、dom-day-parity、dom-bulk-parity、dom-composer-parity、dom-settings-parity。旧脚本更新了当前数据中心的导航、角色门店复选框、姓名拆栏、异步回显时序及 32 个对照视图的断言。权限及业务校验仍保留。

[证据边界和页面矩阵](../docs/pms/smartorder-ui-review-2026-12-27.md)。部署后检查仅证实健康与静态资源。已登录业务写入、真实第三方服务及 SmartOrder 真实表单提交均未测试。

---

最新批次18（2026-11-11）：运行时 `27a8ec0`；Actions `43003098392` 测试及实际部署成功，Node24 **620/620**、Python **5/5**、DOM/通讯/分账 **36/36**。按每把锁完整有效窗口生成合成码，17:00后至次日05:00缓冲期可生成/重开显示，到期拒绝；线上41资源及sage/字标/Logo核验通过。详见本文末批次18节与 `pms/verification/batch18-passcode-window.md`。

最新批次16（2026-11-11）：功能 `962a04d`、样式 `a2f36bf`、最终测试/发布 `cea399d362cdbfedb5ddb1dd416d739900285296`；Actions `42998081874` 测试及实际部署成功，Node24 **614/614**、Python **5/5**、DOM/通讯/分账 **36/36**。已提供智能锁集成设置、19品牌入口、TTLock合成绑定/加密测试密码与房卡帮助；真实锁云端/硬件/开门均未接入，9.12及9.15仍部分。详情见本文末尾批次16节及 `pms/verification/batch16-smart-lock.md`。

换电脑后按这份清单跑，不要只信「Actions 显示成功」。所有命令在 `pms/` 目录下执行，Node 要求 **24**（用到 `node:sqlite`）。

当前验证基线（2026-11-11）：功能`96ff297`、最终运行时`5b40732`，Node534/534、Python5/5、DOM30/30；Actions42859317901已部署，公网健康/四份JS与CSS哈希/26模块GET核验通过，矩阵63已有/36部分/0缺失/15禁止或外部，详见本文末尾中文节。

## 本地测试

```bash
cd pms
npm test                                                  # 全量 Node 测试
python3 -m unittest discover -s test -p "test_*.py" -v    # 发布包边界测试
bash -n deploy/update-vultr-test.sh
bash -n deploy/ci/setup-server.sh
bash -n deploy/ci/receive-release.sh
```

历史基线（2026-11-04，`4baad16`）：Node **402/402**，Python **5/5**，**18** 个 DOM 脚本，37 个运行时 JS 语法检查，部署 shell `bash -n`。改 `deploy/update-vultr-test.sh` 后必须同步 `deploy/ci/BOOTSTRAP.txt` 内嵌的 base64+gzip 副本与 SHA-256（`test_release_archive.py` 会拦截不同步，否则新服务器会装回旧脚本）；重生成用确定性 gzip：`gzip.compress(data, compresslevel=9, mtime=0)`。

## 可选的 DOM 流程验证

jsdom 需已安装；每个脚本把 `node_modules/jsdom/lib/api.js` 作为第一个参数传入：

```bash
node verification/dom-notifications.mjs node_modules/jsdom/lib/api.js
```

全部 17 个脚本：

```
dom-workflows.mjs  dom-financial.mjs  dom-comparison.mjs  dom-settlement.mjs
dom-rates.mjs  dom-night-audit.mjs  dom-manager-report.mjs  dom-accommodation.mjs
dom-extra-penalty.mjs  dom-occupancy.mjs  dom-team-access.mjs  dom-property-site.mjs
dom-data-cleanup.mjs  dom-booking-requests.mjs  dom-notifications.mjs
dom-empty-property.mjs  dom-trial-signup.mjs  communications-dom.mjs
```

DOM 脚本是**进程内 jsdom + 合成 provider / 合成设备**，不等于真机 Edge、手机扫码、真实门锁或与供应商的联调验收。

## 发布链路

1. `git push origin jovian-pms-test`。
2. 只有 `pms/**` 或工作流文件变化才会触发 Actions（`continuity/`、`docs/`、`handoff/` 的改动不会触发部署）。
3. Actions：Node 测试 → Python 测试 → shell 语法 → 检查部署密钥与主机 → 生成发布包（`extract-release.py`）→ `receive-release.sh` → `update-installed.sh`。
4. **发布包只刷新既有文件**，不安装新增运行时模块；所以新增逻辑必须并进已有文件。
5. 发布会重启服务；备份目录形如 `/var/backups/jovian-pms-test/update-*`。

## 线上核验（从公网能验证的部分）

```bash
curl -s https://pms.jovianhome.com/healthz
# {"ok":true,"service":"jovian-pms","data":"test-only"}

curl -s https://pms.jovianhome.com/web/workspace-ui.js | grep -o "severityUrgent\|noticeCheckinReview" | sort -u
curl -s https://pms.jovianhome.com/web/workspace.css | grep -o "sev-urgent" | head -1
curl -s https://pms.jovianhome.com/web/app.js | grep -o "noticeView==='checkin'"
curl -s -o /dev/null -w "%{http_code}\n" https://pms.jovianhome.com/web/backend.js   # 200

# 019cbe8 条件式升级规则：
curl -s https://pms.jovianhome.com/web/workspace-ui.js | grep -o "notice-rule-form\|noticeRuleTitle\|data-notice-rule-at-least" | sort -u
curl -s https://pms.jovianhome.com/web/app.js | grep -o "notice_rule_save\|noticeRules" | sort -u
curl -s https://pms.jovianhome.com/src/demo-store.js | grep -o "cleanNoticeRules\|escalateSeverity\|noticeRuleKinds" | sort -u

# a7e3b5f 前台一键办理入住：
curl -s https://pms.jovianhome.com/web/checkin-admin-ui.js | grep -o "sc_checkin\|checkinAtDesk\|checkin-at-desk\|checkinDeskReady\|checkinAlready" | sort -u
curl -s https://pms.jovianhome.com/web/workspace.css | grep -o "checkin-desk-action" | sort -u
```

公开站点（无脚本、无会话、`default-src 'none'`）：

```bash
curl -sD - -o /dev/null https://pms.jovianhome.com/sites/<slug> | grep -i content-security-policy
```

`app.js` 里 `import ... from './xxx.js'` 的每个模块都应返回 200，逐个核对。

## 后端只能间接验证

`/server/` 目录不对外提供，公网读不到 `server/store.js` 或 `server/self-checkin.js`。有主机权限时：

```bash
grep -c severityOf /opt/jovian-pms-test/current/server/store.js
grep -c derivedNotifications /opt/jovian-pms-test/current/server/store.js
grep -c rejection_reason /opt/jovian-pms-test/current/server/self-checkin.js
grep -c notice_rules_audit /opt/jovian-pms-test/current/server/store.js
grep -c cleanNoticeRules /opt/jovian-pms-test/current/server/store.js
grep -c checkinFromGrant /opt/jovian-pms-test/current/server/self-checkin.js
grep -c sc_checkin /opt/jovian-pms-test/current/server/self-checkin.js
grep -c commission_save /opt/jovian-pms-test/current/server/store.js
grep -c commissionChange /opt/jovian-pms-test/current/server/store.js
grep -c cash_variance_approve /opt/jovian-pms-test/current/server/store.js
grep -c handoverCash /opt/jovian-pms-test/current/server/store.js
grep -c cashExpectedTotal /opt/jovian-pms-test/current/src/demo-store.js
```

**不要**把「`/api/xxx` 无会话返回 401」当成新后端的证据——所有 `/api/` 路径都这样。`/healthz` 200 至少说明新后端已加载且启动成功（含建表与加列迁移），但不能证明某个函数在运行。

## Windows 已知两项失败（不要削弱）

- `NOBEDS config requires private files and rejects malformed credentials without exposing them`
- `guest encryption keys persist privately and missing keys never silently replace encrypted history`

两项测的都是 POSIX 私有普通文件与权限位语义，Windows 上不适用。Ubuntu CI 全通过即为发布门槛，不要为让 Windows 通过而降低校验。

## 证据等级写法

结论按「实见 / 文档 / 推断 / 未验证」标注：本地测试通过写「本地验证」，公网文件命中写「外部实见」，主机 grep 写「主机佐证」，供应商 / 门锁行为写「未联调」。合成 provider 的成功只能写成「合成测试通过」。

## P6 外部核验清单（2026-11-04，`546e331` / `d9cc9df`）

推送后约 30 秒部署上线（轮询 `web/workspace-ui.js` 出现 `cash_variance_approve`），以下为实见结果：

| 检查 | 结果 | 等级 |
|---|---|---|
| `GET /healthz` | 200 `{"ok":true,"service":"jovian-pms","data":"test-only"}` | 外部实见 |
| `web/workspace-ui.js` | `cashStatus` / `cashCount` / `cashCountNote` / `cashExpected` / `cashVariance` / `cashNotCounted` / `cashBalanced` / `cashPending` / `cashApproved` / `cashApprove` / `cashApproveReason` / `cashApproveConfirm` / `cashApprovedBy` / `cash_count` / `cash_variance_decided` / `handover-cash` / `data-cash-approve` / `cash_variance_approve` 全部命中 | 外部实见 |
| `web/app.js` | `cash_variance_approve` / `countedCash` / `handover-cash` / `data-cash-approve` / `cashApproveConfirm` / `cash_count` 命中 | 外部实见 |
| `src/demo-store.js` | `cashExpectedTotal` / `cashExpectedByMethod` / `cash_variance_approve` / `cash_count` 命中 | 外部实见 |
| `app.js` 的 12 个导入模块 | 全部 200 | 外部实见 |
| `workspace-ui.js` 的 2 个 `src/` 导入 | 全部 200 | 外部实见 |
| `GET /sites/no-such-property` | 404，CSP 仍 `default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'` | 外部实见 |
| `GET /server/store.js`、`/server/self-checkin.js` | 404（后端文件不对外提供） | 外部实见 |
| `roleTypes.admin` 的 `cash_variance_approve` 权限、`handoverCash` 审计字段 | 只能靠发布重启推断 | 推断 |

后端推断的主机佐证命令已加入上面的 grep 清单：`cash_variance_approve`、`handoverCash`（`server/store.js`）与 `cashExpectedTotal`（`src/demo-store.js`）。页面行为由 `verification/dom-night-audit.mjs` 在进程内 HTTP 驱动，不是公网浏览器验收。

## P7/P8 外部核验清单（2026-11-04，`b4754fc`）

推送后轮询 `web/catalog-ui.js` 出现 `newPropertySave` 即视为部署完成，以下为实见结果：

| 检查 | 结果 | 等级 |
|---|---|---|
| `GET /healthz` | 200 `{"ok":true,"service":"jovian-pms","data":"test-only"}` | 外部实见 |
| `web/catalog-ui.js` | `newPropertySave` / `newPropertyNote` / `catalogEmptyNote` / 改写后的 `catalogNote` 命中 | 外部实见 |
| `web/app.js` | `property_create` / `new-property-save` / `const noScope` 命中 | 外部实见 |
| `web/financial-ui.js` | `commissionHistory` / `commissionHistoryNote` 命中 | 外部实见 |
| `/web/*` 全部 14 个模块 | 全部 200 | 外部实见 |
| `GET /sites/no-such-property` | 404，CSP 仍 `default-src 'none'; ... form-action 'self'` | 外部实见 |
| `GET /server/store.js` | 404（后端文件不对外提供） | 外部实见 |
| `property_create` 权限、`noPropertyYet`、`starterInventory` 审计字段 | 只能靠发布重启推断 | 推断 |

主机佐证命令：

```bash
grep -c property_create /opt/jovian-pms-test/current/server/store.js
grep -c starterInventory /opt/jovian-pms-test/current/server/store.js
grep -c noPropertyYet /opt/jovian-pms-test/current/server/store.js
```

页面行为由 `verification/dom-empty-property.mjs` 在进程内 jsdom + 真实 in-process HTTP 驱动：全新安装 → 打开设置 → 页上创建 `COHUB-KL` → 切换门店 → 手填两个房型、一间大床房与一间三床宿舍 → 断言 4 个销售单位与待清洁状态。**不是公网浏览器验收**，也没有在线上新建过真实门店。

## P10 外部核验清单（2026-11-04，`4baad16`）

推送后轮询 `web/app.js` 出现 `signupDone` 即视为部署完成，以下为实见结果：

| 检查 | 结果 | 等级 |
|---|---|---|
| `GET /healthz` | 200 `{"ok":true,"service":"jovian-pms","data":"test-only"}` | 外部实见 |
| `GET /signup` | 200；CSP `default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'`；`X-Robots-Tag: noindex`；含 `name="username"` / `name="store"` / `name="company"` 字段；零 `<script>` 标签 | 外部实见 |
| `web/app.js` | `signupDone` / `signupDoneStore` / `window.__pmsUserOrigin` 等命中 | 外部实见 |
| `web/catalog-ui.js` | `__pmsUserOrigin` 命中 | 外部实见 |
| `POST /api/signup` | 403（注册走 `/signup` 表单路由，无 `/api/signup`） | 外部实见 |
| `GET /server/store.js` | 404（后端文件不对外提供） | 外部实见 |
| `Store.signup()`、`origin` 迁移、trial 拒绝、成员继承、500 上限 | 只能靠发布重启推断 | 推断 |

主机佐证命令：

```bash
grep -c "origin='trial'" /opt/jovian-pms-test/current/server/store.js
grep -c signup_closed /opt/jovian-pms-test/current/server/store.js
grep -c renderSignupPage /opt/jovian-pms-test/current/server/http.js
```

页面行为由 `verification/dom-trial-signup.mjs` 在进程内 jsdom + 真实 in-process HTTP 驱动：公开页 → 无脚本表单注册 → 登录 → 空白设置页 → 服务端以 403 拒绝第二家门店。**刻意没有在线上服务真实注册试用账号**——不向共享测试库写入未被要求的账号。

## 第 22 批外部核验清单（2026-11-07，`9a15aed`，门店自定义角色）

```bash
curl -s https://pms.jovianhome.com/healthz
# {"ok":true,"service":"jovian-pms","data":"test-only"}

# 前端：矩阵与命令都应出现
curl -s https://pms.jovianhome.com/web/workspace-ui.js | grep -o "permissionModules\|roleDefinitions\|mod_selfCheckin\|act_commission_save\|role_in_use\|data-role-delete" | sort -u
curl -s https://pms.jovianhome.com/web/app.js | grep -o "role_save\|role_delete\|member_permission_save\|state.roles" | sort -u
curl -s https://pms.jovianhome.com/web/workspace.css | grep -o "perm-matrix\|role-editor" | sort -u
curl -s https://pms.jovianhome.com/web/workspace-ui.js | grep -o "data-perms-form\|memberExtraTitle" | sort -u
curl -s https://pms.jovianhome.com/web/app.js | grep -o "permsForm\|member_permission_save" | sort -u

# 工单 / 消息 / 自助入住按动作判定（旧的角色名判断应已消失）
curl -s https://pms.jovianhome.com/server/support.js 2>/dev/null  # 仍应 404（/server/ 不对外）
curl -s https://pms.jovianhome.com/web/workspace-ui.js | grep -c "act_"   # > 180（63 动作 × 3 语言词条）
```

后端在主机上（部署重启推断，非公网实见）：

```bash
grep -c "role_definitions" /opt/jovian-pms-test/current/server/store.js
grep -c "permissionsFor" /opt/jovian-pms-test/current/server/store.js
grep -c "member_permissions" /opt/jovian-pms-test/current/server/store.js
grep -c "permissionsFor(actor" /opt/jovian-pms-test/current/server/support.js
```

未做且刻意不做：没有在线上真实创建自定义角色或改动任何线上账号的权限——线上是共享测试库，核验只读前端资产与 `/healthz`；角色机制由 408 条 Node 测试与 19 条 DOM 流程在进程内真实验证。


### 子账单核验

运行 `node verification/dom-folio-split.mjs node_modules/jsdom/lib/api.js`，覆盖拆账、押金退回、分账收款、逐账结账和冲销。部署后验证 `curl -fsS https://pms.jovianhome.com/healthz`，以及 `curl -fsS https://pms.jovianhome.com/web/app.js | grep splitBillPanel`。后端主机使用 `grep -n billEvent /opt/jovian-pms-test/current/server/store.js` 佐证。

### AR 应收核验

运行 `node --test test/ar-ledger.test.js` 及 `node verification/dom-ar-ledger.mjs node_modules/jsdom/lib/api.js`。部署后检查 `curl -fsS https://pms.jovianhome.com/healthz`、`curl -fsS https://pms.jovianhome.com/web/financial-ui.js | grep arLedgerPage`。主机佐证 `grep -n arEventId /opt/jovian-pms-test/current/server/store.js` 与 `grep -n changeReceivables /opt/jovian-pms-test/current/src/demo-store.js`。

### AR 八张报表

运行 `node --test test/ar-reports.test.js` 和 `node verification/dom-ar-ledger.mjs node_modules/jsdom/lib/api.js`。公网核验 `curl -fsS https://pms.jovianhome.com/healthz`、`curl -fsS https://pms.jovianhome.com/web/financial-ui.js | grep arReportsPage` 和 `curl -fsS https://pms.jovianhome.com/src/financial-reports.js | grep receivableReports`。本批未修改 server/store.js，底账部署可在主机 `grep -n arEventId /opt/jovian-pms-test/current/server/store.js` 佐证。

### AR 月结快照

运行 `node --test test/ar-ledger.test.js test/ar-reports.test.js test/role-permissions.test.js` 与 `node verification/dom-ar-ledger.mjs node_modules/jsdom/lib/api.js`。部署后核验 `curl -fsS https://pms.jovianhome.com/healthz`、公开 `web/financial-ui.js` 的 `arPeriodPanel` 及公开 `src/demo-store.js` 的 `closeReceivableMonth`。主机佐证 `grep -n ar_close_month /opt/jovian-pms-test/current/server/store.js`。

### AR 独立调账

运行 `node --test test/ar-ledger.test.js test/ar-reports.test.js test/role-permissions.test.js` 和 `node verification/dom-ar-ledger.mjs node_modules/jsdom/lib/api.js`。公网核验 `/healthz`、`/web/financial-ui.js` 的 `arAdjustConfirm`、`/src/demo-store.js` 的 `ar_undo_adjust`。后端主机佐证 `grep -n ar_undo_adjust /opt/jovian-pms-test/current/server/store.js`。

### 渠道佣金月结

运行 `node --test test/commission-period.test.js test/role-permissions.test.js` 与 `node verification/dom-commission-period.mjs node_modules/jsdom/lib/api.js`。公网检查 `/healthz`、`/web/financial-ui.js` 的 `commissionPeriodPanel` 以及 `/src/demo-store.js` 的 `closeCommissionMonth`。主机佐证 `grep -n commission_close_month /opt/jovian-pms-test/current/server/store.js`。

### 按消费明细拆账

在 `pms` 执行 `node --test test/folio-split.test.js`。将 jsdom 路径传给 `node verification/dom-folio-split.mjs node_modules/jsdom/lib/api.js --lines`，另执行不带 `--lines` 的原手填流程。发布后检查 `/healthz` 和 `/web/app.js` 的 `split-lines-form`。主机检查 `grep -n folioSplitLines /opt/jovian-pms-test/current/src/demo-store.js` 和 `grep -n settle_split /opt/jovian-pms-test/current/server/store.js`。

### 主订单批量结账

在 `pms` 运行 `node --test test/reservation-settlement.test.js test/role-permissions.test.js` 和 `node verification/dom-reservation-settlement.mjs node_modules/jsdom/lib/api.js`。发布后核对 `/healthz` 和 `/web/app.js` 的 `settle-reservation`。主机检查 `grep -n settle_reservation /opt/jovian-pms-test/current/server/store.js`。

### 主订单合并收款

沿用主订单批量结账测试及 DOM 脚本，先登记一笔合并收款，再核验两个账页的分配流水和批次号。线上检查 `/web/app.js` 的 `reservation-payment`，主机检查 `grep -n payment_reservation /opt/jovian-pms-test/current/server/store.js`。

### 月结更正

运行 `node --test test/ar-ledger.test.js test/commission-period.test.js`，以及 `verification/dom-ar-ledger.mjs` 和 `verification/dom-commission-period.mjs`（传入 jsdom 路径）。合成测试覆盖原快照不变、已关闭日期拒绝、后续期末纳入差额及财务权限。发布后查 Actions 成功状态、公开 `/healthz` 和 `/web/financial-ui.js` 的 `data-ar-correction`。DOM 是合成数据验收，实际门店页面交互另验。

本机 Windows Node 424 项中 422 通过，余两项为既有私有文件权限用例；Python 5/5，AR 与佣金 DOM 均通过。

Actions 42754425077 成功，Linux Node 424/424、Python 5/5。外部实见 `/healthz` 返回测试站健康，`/web/financial-ui.js` 命中 `data-ar-correction` 和 `data-commission-correct`。已登录门店实际交互未验收。

### 改期与续住计价

合成测试覆盖缩短、平移、续住同时改价、已夜审晚保护及应付与逐夜入账明细一致。运行 `node --test test/reservations.test.js test/business-day.test.js` 和 `node verification/dom-folio-split.mjs <jsdom> --amend`。发布后检查 `/healthz`、`/web/app.js` 的 `data-amend-pricing`、`/web/financial-ui.js` 的 `data-movement-charge`。NOBEDS、支付和 TTHotel 仍未配置。

Windows Node 423/425，通过的范围包括本批；其余为两项既有权限测试。Python 5/5，改期续住 DOM 通过。

Actions 42757051292 成功，Linux Node 425/425、Python 5/5。公网健康检查和两个页面标识实见通过。测试覆盖合成数据，未在真实门店执行改期。

### 班次、夜审及金额核对

合成回归覆盖暂存库存与费用、保留收款、结账时恢复库存、交班跨时区时间边界、现金和非现金区分、按来源的账页转移余额核对。发布后检查公开健康端点、workspace-ui.js 的 data-night-audit-settings 与 data-night-audit-workbench，以及 financial-ui.js 的 data-financial-basis、data-movement-charge。

本机 Windows Node 425/427，只有两项既有私有文件权限测试失败。Python 5/5。夜审、财务、主订单收付、AR 和佣金月结 DOM 均通过。

运行时 `ad48dbb` 已部署到测试站。Actions 42789084376 成功，Linux Node 427/427、Python 5/5。公网健康检查、夜审与班次入口、交易与营业报表标识均已核验。交互验证使用合成数据。

### 夜审工作台与按人员交班

合成测试覆盖处理全部、自动调用不能跳过必处理异常、逐人交班和原现金口径。DOM 通过设置切换、批量处理、交班与差额审批。部署后检查健康端点和 workspace-ui.js 的 night-audit-handle-all、handover-mode、data-night-audit-settings。

Windows Node 427/429，余两项为已知私有文件权限用例。Python 5/5，夜审工作台 DOM 通过。

运行时 `0ccc249` 已部署测试站。Actions 42792436206 成功，Linux Node 429/429、Python 5/5。公网健康检查和夜审工作台、设置、处理全部及交班方式标识已核对。实际交互使用本地合成订单验证。

### 预订引擎设置预览

合成 `verification/dom-booking-engine.mjs` 通过，覆盖四张卡片、空状态、划线价状态、四个只读核验字段和房型房价维护跳转，页面操作不改变门店版本。Windows Node 427/429，余两项为既有私有文件权限失败。Python 5/5。公网验收检查 `/healthz` 与 `/web/workspace-ui.js` 的 `data-booking-engine-setup`。

运行时 `4d383b8` 已部署测试站。Actions 42793514069 成功，Linux Node 429/429、Python 5/5。公网健康端点、预订引擎、划线价与核验预览标识实见通过。交互验证使用合成数据。

## 暂存箱与住宿状态保护验证（2026-11-10）

- Windows Node 24：`cd pms` 后 `node --test`，431/433，通过本批新增 4 项，另 2 项为既有 Windows 私有文件权限失败；未改权限测试。Python `python -m unittest discover -s test -p test_*.py`，5/5。
- 合成 DOM：`node pms/verification/dom-workflows.mjs <jsdom/lib/api.js 的绝对路径>`，通过暂存当前/历史、搜索、打开取消表单、批量移出、锁房开关、拖动换房。服务端合成用例覆盖夜审边界、取消时间跨马来西亚午夜、已有取消费拦截和库存冲突。
- 公网复核仅检查健康及静态标识；不对真实订单、资金或门锁执行操作。后端源文件不对外；后端依据源码、合成测试及 Actions 判定。

发布：Actions [42795933551](https://github.com/Popo841103/codex-pan/actions/runs/42795933551) 成功，Ubuntu Node 433/433、Python 5/5。公网 `/healthz` 返回 `ok:true`、`data:test-only`；`/web/app.js` 已验证 `data-reservation-box`、`data-box-tab`、`data-box-cancel`、`data-box-restore`、`toggle-lock`、`data-stay-reversal`、`data-stay-drag`、`confirm-room-drag`；`/web/workspace-ui.js` 的预订引擎与夜审工作台标识仍在。


## 前台工具与显示规则审计补全（2026-11-10）

基线运行时 `e69f4a4`（Actions [42798753554](https://github.com/Popo841103/codex-pan/actions/runs/42798753554) 成功）已逐项审计。本批运行时 `c57d73f4589ec030e9a8466300d37b7652f9d4e8`，Actions [42825710371](https://github.com/Popo841103/codex-pan/actions/runs/42825710371) 的 Verify PMS 与 Deploy 均成功。逐项表见 `pms/verification/front-desk-audit.md`：原批次 1、3、6–11 完成，2、4、5 为文案部分完成，本批补齐；11 项在本次要求边界内均完成。

- **入口**：房态 → 日历 → 房态日志 / 智能锁列表 / 批量打印；住宿项详情底部 → 计划任务 / 打印中心 / 自助入住预览；设置 → 房态显示与前台住宿规则（也可从日历 → 显示设置进入）。分组用于日历筛选，显示设置可选择按房型、房间、分组排列。
- **规则**：房态日志仅查询，房号、操作日期、动作、操作人筛选与八列完整，保留关房/开房/置净/置脏/停用快照，不修改旧日志。操作日期按马来西亚自然日，关房起止按原库存日期；不拿营业日替代。未记录历史字段留空。智能锁 Private Door/Common Door 均可空，支持搜索输入，明确未开通；计划任务仅 All 空列表。打印中心仅两个页签和基础设置提示；批量打印仅过滤计数；自助入住仅外观且生成/确认禁用。三语独立 No Data 替换误导的创建订单提示，英文标题补全 Print Center。
- **规则**：管理员创建/改名分组并拖入房间；房型、房间、分组拖动排序影响对应日历显示。付款方式与既有渠道默认全部启用，可拖动排序/停用，账页与新预订使用保存后的选项。仅既有渠道枚举，不宣称连接 OTA。预发房卡默认关闭、分钟禁用且 0；开启接受整数 0–1440 分钟（相对入住时间），关闭归零。只保存门店设置，不实际发卡，不是智能锁密码。共享后端沿用授权及同一 reducer，双状态机一致性由合成测试覆盖。
- **验证**：Linux 本地 Node 24 `npm test --prefix pms` 439/439，Python 5/5；Ubuntu Actions 同为 Node 439/439、Python 5/5。25 个 DOM 脚本及 folio 的两种参数分支，共 27/27；38 个运行时 JS 语法及 CI 三个部署 shell 语法通过。增强 `dom-front-desk-tools.mjs` 覆盖所有工具只读、不增加 revision/audit、三种日历行序、分组创建/改名、选项停用/排序、房卡开关与订单/资金记录不变；新增两项 Node 测试覆盖共享/本地设置与五类日志快照一致及旧历史不变。
- **证据等级**：上述交互为本地进程内 jsdom + 内存 SQLite + 合成账号/订单验证，不是线上登录浏览器验收。公网 GET `/healthz` 200 返回 `{"ok":true,"service":"jovian-pms","data":"test-only"}`；GET 静态 JS 的新标识实见。后端 `/server/` 不公开，运行时行为依据源码、合成服务测试及发布重启推断，未取得主机佐证或供应商联调证据。
- **线上标识**：`/web/app.js` 命中 `referenceNoData`、`Print Center`、`data-room-status-logs`、`data-smart-lock`、`data-batch-print`、`data-registration-count`、`data-scheduled-task`、`data-print-center`、`data-self-checkin-preview`、`roomTypeOrder`、`groupOrder`；`/web/workspace-ui.js` 命中 `data-operations-display`、`data-layout-list`、`data-group-name`、`advanceEnabled`、`advanceMinutes`、`no key card is issued`；`/web/reservation-ui.js` 命中 `sourceOptions`；公开 `/src/demo-store.js` 命中 `saveDisplayPreferences`、`advanceCard`、`roomStatusRows`，`/src/inventory-actions.js` 命中 `export function roomStatusRows`。全部 17 个 web JS 与 app.js 的 21 个实际直接导入模块均通过 GET 200 检查。
- **刻意未做**：打印、模板设置内部、生成/复制/发送自助代码或链接、任务类型/自动发送、门锁设置字段/购买/远程开门/密码、真实发卡、NOBEDS/支付/TTHotel；未操作真实订单、资金或门锁，未修改线上账号或重置数据。日历 Overview/Reserve/Combined Room/Share、自动夜审/00:00 交班/跨午夜截账/补跑、无人归属流水、清空夜审、历史批量夜审/一键结账、计划自动重报价、附加费自动移日、Booking Engine Configure/税费/跟踪代码/倍率编辑/身份提交继续不做。跨夜审暂存恢复与 AR 保护保留。没有改部署工作流或新增运行时模块。

## 内部运营 A1–A9 验证与发布（2026-11-10）

运行时 `40df39059a0e0de2ce056bd7fcb31a04cac49b81`，基线 `c57d73f` + 文档 `f0f12c1`。使用 `gh run watch 42836859905 --exit-status --interval 5` 等待成功，Actions [42836859905](https://github.com/Popo841103/codex-pan/actions/runs/42836859905)、job `129901265793`：Verify PMS 与 Deploy 均成功，2026-11-10 14:43:21 UTC 完成。Ubuntu Node **449/449**、Python **5/5**；发布日志备份路径 `/var/backups/jovian-pms-test/update-8Fpq4WBO`，该路径只是发布流程原有备份，**不代表已自动加密**。

本地 Linux Node24全套449/449，新增10项；Python5/5；25个DOM脚本及folio `--lines`/`--amend`共27/27；37个runtime JS语法、CI三个部署shell语法、`git diff --check`通过。未改工作流、未弱化Ubuntu门禁，Windows既有私有权限测试规则原样保留。

| 项 | 入口与合成验证 | 公网及证据等级 |
|---|---|---|
| A1 | 设置→提醒；班次/账号规则、发出/查询/本人撤回、指定接收人、已读/铃铛、日期报表。Node验证当前马来西亚班次而非营业日匹配、只升不降、最新同作用域配置、其他人员/其他门店拒绝、原文不变及追加撤回。DOM验证发出/搜索/撤回/账号规则/报表。 | workspace-ui.js与demo-store.js新标识GET实见；业务交互为内存SQLite+合成账号，不是线上发通知。SMS/email/push未连接。 |
| A2 | 统计→佣金明细→默认费率/预期差额。费率生效日期与历史、四舍五入到分、首次账页应付基数快照、后改费率不重算、缺费率空值、管理员与门店隔离。DOM维护费率及历史通过。 | `commission_rate_save`、`expectedCommission` GET实见；无OTA账单导入或银行链接，预期不代表平台合同结算。 |
| A3 | 原佣金月结入口，勾确认后再次确认月份；账户管理员校验；月结快照保留预期及原营业日、关闭只读、当期更正；既有AR/夜审保护回归。`dom-commission-period.mjs`通过。 | 公开reducer标识实见；服务器权限/冻结依据源码、合成服务测试和成功发布，未线上修改账单。 |
| A4 | 设置→房型与房间→公开链接预览/逐行核对确认→可编辑房型草稿。DOM用本地fixture经真实HTTP，预览及未勾确认不写、失败行不导入、管理员逐行确认后仅存草稿。Node验证OG/JSON-LD缺字段、robots拒绝、私网与IPv6拒绝、权限及隔离。 | `data-listing-preview`、`data-listing-confirm`、`sourceSnapshot` GET实见；没有真实平台抓取。robots不可读/跳转/登录/受限页失败关闭，未验证照片下载。草稿不自动建库存或发布，实际房型/房间由现有编辑器人工维护。 |
| A5 | 门店网页或资源页→照片顺序/封面及三语描述，前后快照；公开站点查询结果显示。DOM实际GET合成站点、验证HTTPS图片CSP/封面/描述、填写无脚本多房型表单并记录一份请求；Node验证人工接受生成所有房型住宿、无部分订单和原字段兼容。 | frontend内容维护GET实见；公开HTML交互为本地合成站点，未在线上发布门店、提交请求或注册账号。无支付/自动确认。 |
| A6 | 离线 `server/self-checkin.js backup-seal/backup-rotate/backup-restore`；Node实际SQLite一致性backup、AES-GCM目录密封、根密钥/epoch轮换、新包恢复、旧包以原密钥CLI恢复、原guest key解密合成记录，错误密钥/篡改拒绝、恢复不覆盖运行库。 | **本地合成恢复演练通过**，不是主机恢复；server文件不公开。运行时工具随发布重启推断已部署，未获取主机执行佐证；发布器不调用它，现存线上备份没有自动加密。保留旧根密钥及纳入主机离线运维仍未做，按要求未改工作流。 |
| A7 | 日历底部→当前区间住宿查询与搜索；住宿详情底部→整单住宿及已有日志；DOM断言只读不增revision。旧前台工具/显示设置全套回归。 | 两个query标识GET实见。指定共享隐藏入口第9节在克隆中未找到，仓库现有研究第9节是自动化；未知条目保持未核验，不声称完整隐藏入口清单通过。 |
| A8 | 佣金/提醒页营业日范围报表及CSV；按渠道汇总账单/更正/预期/实际/差额/无费率数，提醒发出撤回明细；缺营业日原账单与更正单独计数，不拿自然日或月份首日补日期。DOM实际导出CSV，表格/筛选范围和BOM/转义/公式前缀防护已检查。 | `operationsReports`、`data-report-csv`、`unallocatedCorrections` GET实见；合成报表验收，不是银行/OTA核账。 |
| A9 | 全套测试、DOM、push、gh run watch、发布后GET；双状态机逐命令比对原订单与资金保留，新增设置账户管理员专属。 | Actions成功+以下只读GET实见；后端行为不冒充公网浏览器业务验收。 |

### 发布后的只读 GET（不是 HEAD）

- `GET https://pms.jovianhome.com/healthz`：200，`{"ok":true,"service":"jovian-pms","data":"test-only"}`。
- `GET /web/app.js`：200，本地SHA256完全一致，`data-listing-confirm`、`data-reservation-history-query`、`data-calendar-range-results`、`data-report-csv`、`operationsReports`、`unallocatedCorrections`全部命中。
- `GET /web/workspace-ui.js`：200，本地SHA256完全一致，`internalOperationsPanel`、`notice_scope_save`、`commission_rate_save`、`data-listing-preview`、`booking_content_save`、`data-calendar-range-query`全部命中。
- `GET /src/demo-store.js`：200，本地SHA256完全一致，`batchActions`、`scopedReminder`、`reminderForAccount`、`expectedCommission`、`operationsReports`、`sourceSnapshot`、`unallocatedCorrections`全部命中。
- 全17个web JS、app.js的21个不重复直接导入模块均GET200。
- `GET /server/store.js`、`GET /server/self-checkin.js`均404，后端文件继续不公开。
- `GET /sites/no-such-property`：404；CSP仍为 `default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'`。真实存在的发布站点增加HTTPS图片许可仅在本地合成HTTP检查，未修改线上站点内容。

复现命令见 `pms/verification/internal-operations-audit.md`。新增 `test/internal-operations.test.js` 与 `verification/dom-internal-operations.mjs` 只使用合成数据/本地fixture。没有线上账号/真实订单/资金/门锁写操作，没有数据重置；SmartOrder未做任何写入。

### 明确未做

外部短信/邮件/push、OTA结算导入/银行对账、真实锁/身份/支付/NOBEDS/TTHotel；发布器自动备份加密与主机真实恢复演练（已具备离线工具，未改流程）；未知共享隐藏入口清单逐项验收；网页草稿自动转销售库存/自动发布。全部Do NOT项继续不做，尤其Calendar Overview/Reserve/Combined Room/Share、自动夜审/00:00交班/跨午夜截账/补跑、历史批量处理、自动重报价/移附加费、Booking Engine Configure内部、税费/跟踪代码/倍率/身份提交与锁操作。跨夜审暂存恢复、AR保护保留。



## 全目录对照与内部运营查询续跑（2026-11-11，马来西亚/中国 UTC+8）

基线运行时 `40df390`、文档 `9d94165`；本批运行时 **`7e41bf3a4d1232dcffbd9f50a377930c4edd5719`**。保留并审查上次中断的5个运行时文件和2个测试脚本，补建中文 `pms/verification/parity-matrix.md`，修正目录连续编辑稳定ID、DOM旧选择器、iCal共享空间/关房遗漏；没有回退既有线上功能。

参考目录此次在本机只读获得，**A7“第9节未找到”的历史说明已被本批对照取代**。矩阵逐条列出1–9节114个编号入口，另附8个非编号流程/全局入口；编号统计：**已有32、部分62、缺失5、禁止或需外部接入15**。这是保守的功能差距表，不代表完整同款或供应商接通；参考资料、截图、客人资料与金额均未复制入库。

| 本批推进的21个入口 | JOVIAN入口与实际范围 |
|---|---|
| 2.7–2.9、2.12–2.13 | 统计→运营查询工作台：房价变更快照、每日/未来库存、计划到离清洁日历和当前清洁列表；库存沿用共享原子分配，不把不同产品重复相加，不虚构派工/历史清洁状态。 |
| 3.6–3.7 | 同工作台→iCal：匿名占用文件下载与粘贴全天fixture严格预览；覆盖共享套房/关房，未分房或逾期区间不确定时拒绝导出；没有公开订阅、网络抓取或保存导入。 |
| 4.11、5.2 | 工作台→客户住宿详情/内部账单，或住宿详情底部→内部账单；完整费用/净实收/押金分开，非税务发票，不按同名合并独立住宿记录。 |
| 5.3–5.5 | 客户→内部目录：标签组、标签、公司目录/已有AR引用；追加版本和标签绑定/解绑历史，没有公司储值或自动挂账。 |
| 6.1–6.6 | 工作台→营收、交易、渠道、销售（预订类型/公司）、住宿汇总及备忘录历史，13个查询均可搜索并导出同筛选CSV。备注历史从本版本起，旧记录不补日期；不是独立财务快记账。 |
| 7.3、7.5–7.6 | 客户 / 设置→房型与房间 / 工作台→内部目录：钟点房、餐食、物品定义与价格（MYR分）；钟点定义不创建小时库存，餐食不产生权益/核销，旧住宿不重报价。 |

三语zh/en/ms；目录修改和标签维护由服务端强制账号admin，门店/父项/整数金额/小时范围校验；本地及SQLite走同一reducer，保留追加审计与原版本。营收、销售、备注按记录营业日，交易按马来西亚自然日；押金独列。内部账单完整展示住宿快照，不冒充区间会计账单。CSV采用同一结果、UTF8 BOM、引号/换行转义及公式前缀防护。所有查询/预览不增加revision/audit。

**验证和发布：** Linux本地Node24 **463/463**（基线449，新增14），Python **5/5**；26个DOM脚本及folio `--lines`/`--amend`分支共 **28/28**；37个运行时JS与3个部署shell语法、`git diff --check`通过。新脚本覆盖六目录连续版本编辑、客户标签、13个查询/CSV、三语、离线ICS、账单及切店无旧结果。Node覆盖门店隔离、管理员限制、双状态一致、日期口径、共享空间、严格ICS、CSV和查询纯读。先前DOM旧按钮选择器失败已修正，完整重跑28/28。Ubuntu门禁未弱化，Windows既有私有文件权限规则未改。

`gh run watch 42851378626 --exit-status --interval 5` 返回成功；Actions [42851378626](https://github.com/Popo841103/codex-pan/actions/runs/42851378626)，job `129952661926`，Verify和Deploy均成功，2026-11-10 16:07:57 UTC完成（本地11月11日00:07:57）。CI同样Node463/463、Python5/5。发布器原有备份 `update-vxBcjMlu`；不代表已自动加密。

**剩余缺口（下一优先）**：2.10/2.11餐食权益及可撤销核销、4.13统一失败预订列表、2.8/2.9库存全部分项/筛选、6.8–6.12交班/经理/账簿/权责经营/客账报表完整维度、7.25/9.21节假日、7.26清洁检查项；独立客户档案、按小时预订、公司储值、真实iCal同步及已核验汇率/渠道倍率仍未完成。矩阵保留“部分/缺失”，未以简化查询宣称完整财务系统。

**边界**：没有重置数据、修改既有账号/数据库或真实订单/资金/门锁，没有新增运行时文件或修改发布工作流。用户全部Do NOT项继续不做；特别是日历Overview/Reserve/Combined Room/Share，自动夜审/00:00交班/跨午夜截账/补跑、无人归属流水、清空/历史批量夜审或一键结账、自动重报价/移附加费、Booking Engine Configure内部、税费/跟踪代码/划线倍率/身份提交、锁购买/远开/密码、NOBEDS/支付/TTHotel。跨夜审暂存恢复及AR保护保留并通过既有回归。

### 发布后只读GET与证据等级

- GET `/healthz` 200，精确返回 `{"ok":true,"service":"jovian-pms","data":"test-only"}`。
- GET `/web/app.js`、`/web/workspace-ui.js`、`/src/demo-store.js`、`/src/financial-reports.js` 均200，四份文件与本地逐字节/SHA256一致。新标识分别包括 `runParityQuery` / `data-internal-invoice`，`parityWorkspacePage` / `directoryPanel`，`changeDirectory` / `memoHistory`，`parityReport` / `occupancyIcal` / `previewIcal` / `ical_unresolved`。
- 全部web JS及app.js直接导入模块合并去重的GET检查全部200；`/server/store.js`仍404，不公开后端源码。
- 上述交互验收为本地真实HTTP + jsdom + 合成账号/内存SQLite；公网只有GET资产核验，未登录线上写业务数据。后端部署行为依赖源码、合成服务测试和成功发布重启推断，未取得主机执行或供应商联调证据。


## 餐食、库存、清洁与营业日报表续跑（2026-11-11，UTC+8）

基线运行时 `7e41bf3`、文档 `f0a4796`；本批运行时 **`03d67f677ac7835db1f39e7ab9a5046010037823`**，已推送 `jovian-pms-test` 并实际部署。Actions [42855630092](https://github.com/Popo841103/codex-pan/actions/runs/42855630092)，job `129967754962`，Verify与Deploy成功；`gh run watch 42855630092 --exit-status --interval 5`退出0。2026-11-10 16:33:35 UTC完成（本地11月11日00:33:35）。发布器原有备份 `update-b18ZFksR`，不代表自动加密。

矩阵114条：**已有48、部分51、缺失0、禁止或需外部接入15**。本批16条从部分/缺失提升为已有：**2.7–2.13、4.13、6.7、6.11–6.12、7.5、7.25–7.26、9.10、9.21**。已有指明确列出的JOVIAN内部能力，不代表供应商全部字段或接入。

| 入口 | 本批实现与边界 |
|---|---|
| 客户 / 设置→房型与房间 / 统计→运营查询工作台下方 | 餐食分类、计价单位、单价、启停追加版本；管理员分配使用日权益、运营核销、管理员带原因撤销。快照保留，超量/重复撤销/跨门店/取消或暂存住宿拒绝；核销按马来西亚使用日，不自动收费或重报价。 |
| 工作台→餐食明细/汇总、失败及未完成预订 | 使用日权益/已核销/剩余与CSV；人工内部失败记录加现有网站拒绝/撤回等请求统一查询/状态/渠道/CSV，无OTA失败推送、自动重试或供应商字段假造。 |
| 工作台→每日/未来库存 | 全分项、房型/渠道占用过滤、31日纵向或横向矩阵及同结果CSV；共享套房竞争在房型过滤后仍保留。渠道不分摊门店容量，各房型共享选择不能相加，干净/脏房只是当前快照。 |
| 工作台→房价及可售变更历史 | 同时过滤受影响日、操作日、房型、计划、人员和实际变化项目；原批次及before/after保留。 |
| 目录→清洁检查项；工作台→清洁列表/日历/检查记录 | 管理员检查项启停/改名/关联房型；完整适用检查表逐项保存名称快照、结果、备注、人员、时间；人工任务指派/进行/完成/取消，负责人限有效本门店账号；检查/任务不自动改房态，不生成历史状态。 |
| 目录→节假日与活动；工作台→节假日历 | 日期、名称、类型、热度、显示追加版本；逐日日历、列表、搜索、CSV。仅人工内部假日，无未经核验国家节假日或官方订阅。 |
| 工作台→交班/经理/账簿/权责经营/客账余额 | 五类新增营业日查询和CSV；新交易记录权威营业日并另列马来西亚交易日，旧缺日期不倒填。权责借贷及押金负债分开，期间与截至结束日所在月累计；客账期初+费用−净收款−AR−账单转入=期末，押金独列，仅涵盖已知日期账项。原自然日现金流与经理公式页保留。 |

**仍保留部分的业务报表**：6.8/6.9虽新增收银汇总/明细、接待分页、交班窗口/操作员/方式/渠道筛选和CSV，房卡明确未接通；接待仅可读最近500条审计，新日志记录营业日，不追造历史。班次仅筛选已完成交班窗口内有时间戳的操作，房晚不凭空分班。6.10新增营业日统一明细及当前整单住宿账簿快照，但仍缺完整创建/完成时间过滤及全部业务分类。没有储值、外部会计、房卡供应商集成。

**验证**：本地Linux Node24 **490/490**（新增27），Python **5/5**；27个DOM脚本加folio `--lines`/`--amend`共 **29/29**；37个运行时JS、4个部署shell语法及`git diff --check`通过。Ubuntu Actions同样Node490/490、Python5/5。新Node逐命令比对双状态机、权限/门店隔离/幂等/原记录保留、共享套房/逾期/矩阵、两种日期口径及财务公式；新DOM在本地真实HTTP+jsdom+合成账号/内存SQLite操作完整新增链。首轮旧internal-operations DOM等待内容入库后抢先导航，已明确等待新form替换，完整29分支重跑全过；没有放松业务busy guard或Ubuntu门禁。Windows既有私有文件权限规则未改。

**后续优先**：独立客户档案、6.1–6.6统计完整维度及有住宿归属的快记账、6.10创建/完成日期账簿过滤、小时预订；之后再评估明确授权范围内iCal持久导入。房卡/储值/OTA失败推送及真实外部会计不冒充接通。全部Do NOT项继续不做，跨夜审暂存恢复、AR、资金/押金分离等原保护保留。

本批未重置数据、修改既有账号/数据库或操作真实订单/资金/门锁；SmartOrder仅本机只读入口资料参考，无个人数据/截图复制。新增运行逻辑并入5个既有runtime文件，未新增部署runtime文件、未改发布工作流。详见 `pms/verification/operations-completion-audit.md` 和 `pms/verification/parity-matrix.md`。

### 本批发布后只读GET证据

检查时间：`2026-11-10T16:34:17.820762+00:00`。

- GET `/healthz`：200，精确返回 `{"ok":true,"service":"jovian-pms","data":"test-only"}`。
- GET `/web/app.js`：200，本地逐字节及SHA256一致（`81a3a728e4d1cd6b50d6ad9cb371bd8bf7cbca116e3340332785342e8d3b2d9d`）；标识 `data-operations-command`, `updateInspectionItems`全部命中。
- GET `/web/workspace-ui.js`：200，本地逐字节及SHA256一致（`6fed3a9fe5f2a0c6acfc6880e28a9632bb04eb098dce7644d3e3843a7788a9b5`）；标识 `data-operations-panel`, `data-holiday-calendar`, `data-inspection-item`全部命中。
- GET `/src/demo-store.js`：200，本地逐字节及SHA256一致（`3e6d01962a30c3d72d930d97eb6be630ae20921cae619c1f42ae2718cd5c3022`）；标识 `operationsActions`, `mealEntitlements`, `housekeepingTasks`, `postingBusinessDate`全部命中。
- GET `/src/financial-reports.js`：200，本地逐字节及SHA256一致（`9d6abc789edbba235e95dc7bf0c3467898e235bcc99fa87548be75744416282e`）；标识 `mealRedemption`, `guestBalances`, `monthAmount`, `q.layout==='matrix'`全部命中。
- 所有web JS与app.js直接导入模块合并去重26个，GET **26/26** 为200；GET `/server/store.js` 为404，后端仍不公开。
- 公网验收仅健康和资产GET，未登录线上、发通知、提交预订、核销餐食或修改任何业务。后端功能依据源码、内存SQLite合成测试及成功部署重启，未冒充主机执行或真实供应商联调。


## 独立客户、统计维度与账簿续跑（2026-11-11，UTC+8）

基线运行时`03d67f6`、文档`1e9924c`。本批功能提交 **`96ff297d72b6afc6cb5fc112389d4f9efbfc266e`**；随后以 **`5b407329efb13e0036d065dc6231a97e873efb80`** 修正旧流水`at:null`误变Unix纪元日期的边界，明确列为日期未分配。两次均已推送`jovian-pms-test`并实际部署，不回退原有功能或数据。

最终Actions [42859317901](https://github.com/Popo841103/codex-pan/actions/runs/42859317901)，job`129980844356`，Verify和Deploy成功；`gh run watch 42859317901 --exit-status --interval 5`退出0。2026-11-10 16:54:47 UTC完成（马来西亚/本地11月11日00:54:47）。Ubuntu Node **534/534**、Python **5/5**。前次Actions`42859098210`/job`129980067044`也成功（Node533/533）。最终发布器原有备份`update-N3V2AIwp`，不代表自动加密。

矩阵共114条：**已有63、部分36、缺失0、禁止或需外部接入15**，本批15条由部分提升：**4.11、4.14–4.15、5.1–5.2、6.1–6.6、6.10、7.6、7.11–7.12**。已有仅表示矩阵明确列出的JOVIAN内部能力，不代表供应商全部字段或外部服务。

| 已完成行 | 入口与实际范围 |
|---|---|
| 5.1–5.2 | 客户/设置→内部目录→独立客户档案；客户档案与有归属业务。独立编号、允许同名、新建/修改/停用追加版本，联系方式/生日/证件末四位选填，管理员明确绑定/解绑住宿及原因。不自动合并，不改住宿快照；待收/待退/押金独列。 |
| 6.1–6.5 | 统计→运营查询工作台→营收/交易/渠道/销售/住宿汇总。前四类双维度及房型/渠道/已记录计划/状态/账项类型/创建完成日期过滤，住宿五维度和共享容量，搜索/CSV同结果。营收按费用营业日，交易按马来西亚自然日；房晚与小时费用分开，渠道/细分条件不虚构容量归属。 |
| 6.6、7.11 | 目录→快记账分类；客户档案与有归属业务→有住宿归属快记账；工作台→快记账/备忘录历史。管理员方向/启停追加版本，运营收退款必须选住宿及原因，类别快照保留，沿用余额/关闭/拆账/AR/暂存保护。不做无人归属收支或非住宿支出。 |
| 6.10 | 工作台→统一账簿记录。营业日费用/四类收退款/AR/账单转账、完整住宿快照；新增创建与实际退房的马来西亚日期起止过滤、时间/创建人/状态。完成时间从本版显式退房记录，撤销退房清空当前时间；旧记录不倒填，不以计划离店冒充完成。 |
| 4.14–4.15 | 工作台→收退款流水明细/交易汇总。住宿归属、人员/方式/渠道/房型/参考号/备注、自然日与另列营业日，搜索/分类/CSV；四类流水和押金独列，混合明细无误导性金额合计。 |
| 4.11、7.12 | 目录→内部账单模板；住宿详情→内部账单，或工作台→内部账单。纯文字标题/页脚/启停管理员版本，完整费用及押金独立快照、CSV和专用打印样式；非税务发票，不维护税费、不注入代码、不提交外部票据。 |
| 7.6 | 目录→物品；客户档案与有归属业务→物品费用。确认住宿/数量/原因后按保存时名称和单价快照写入当前营业日；改目录不重算旧费用，无自动物品库存。 |

**小时预订已推进，但7.3继续部分**：目录→钟点定义后，在“客户档案与有归属业务→小时预订（整日保留库存）”创建指定资源订单；工作台→小时预订查询/CSV，详情显示使用日/起止时间。整点、整数小时、不跨午夜；价格为最低时长基础价加向上取整额外单位，保存定义快照。使用日整日保留库存，复用现有共享原子及SQLite claims，实际退房后释放；同日办理入住、付清且押金清零才退房标脏。拒绝已夜审日、逾期在住共享资源和普通改期重报价。尚无精细小时段分配、预定同日多次周转或自动周转，不为完成指标改成已有。

**6.8/6.9继续部分**：从本版起完整追加接待事件，与旧可读audit去重；旧日志仅最近500条可读记录、不追造。交班仅筛选人工已完成窗口，不把房晚凭空分班，房卡仍未接通。

**回归**：本地Linux Node24 **534/534**（新增44）、Python **5/5**；28个DOM脚本加folio`--lines`/`--amend`共 **30/30**；37个runtime JS和6个shell语法、`git diff --check`通过。新增Node覆盖独立客户同名隔离/显式绑定/追加版本、财务保护、统计勾稽与日期口径、旧空时间、小时冲突和夜审，并逐命令比对本地reducer与SQLite的orders/directory/completion/reception状态、权限/隔店/幂等。新DOM通过本地HTTP+jsdom+合成账号/内存SQLite运行完整业务链、三语、CSV、切店清空及查询不写审计；打印为window.print桩验证，未声称真实打印机或线上写业务验收。旧DOM选择器报表数由23更新为27。Windows既有私有权限规则和Ubuntu门禁均未弱化。

新增运行逻辑并入6个既有runtime文件，新增test/verification文件不参与运行时安装；无新runtime依赖/模块/数据表，未改发布工作流或claims结构。没有修改既有账号/真实订单/资金/门锁或重置数据库；SmartOrder只用已有只读观察作流程参考，未复制未核验字段或客人资料。全部Do NOT继续不做，既有夜审、暂存恢复、AR、账单关闭与押金保护保留。

**下一优先**：小时库存精细时间窗与人工周转；明确授权边界内iCal持久导入；公司目录非储值内部能力；首页/前台仍为部分的内部设置。真实房卡/OTA/支付/锁及外部会计不冒充接通。逐行范围和复现见`pms/verification/parity-matrix.md`、`pms/verification/customer-statistics-audit.md`。

### 最终版本公网只读GET证据

检查时间：`2026-11-10T16:55:07.090843+00:00`。

- GET `/healthz` 200，精确返回`{"ok":true,"service":"jovian-pms","data":"test-only"}`。
- GET `/web/app.js` 200，逐字节与本地一致；SHA256 `27c15cb18402d4043821cf91ffc06b8c77ad4de14f3c041c039f0ff209f4f66c`；标识`data-completion-command`、`data-hourly-stay`、`invoice-print`全部命中。
- GET `/web/workspace-ui.js` 200，逐字节与本地一致；SHA256 `322f366852fb7367b5a2038825ab4875e5458d7e0e66c5c132d9016f85ca9a46`；标识`completionPanel`、`createdFrom`、`customerProfiles`全部命中。
- GET `/src/demo-store.js` 200，逐字节与本地一致；SHA256 `79bf167f25d97b958c216add3e5e25709c65c43e3191f085b5fc8d4c065d106a`；标识`completionActions`、`customerLinks`、`whole_day_hold`、`completedAt`全部命中。
- GET `/src/financial-reports.js` 200，逐字节与本地一致；SHA256 `a86b2250b4fbe87af052ec71fb7d81cd1540af31141cde80b35aedb2c5b770ef`；标识`transactionDetail`、`dimension2`、`customerProfiles`、`t.at?localDay(t.at):''`全部命中。
- GET `/web/style.css` 200，逐字节与本地一致；SHA256 `53c1ef90cff874216585716df90b968530310366c985f9ddd517e14430365426`；标识`body.invoice-print`全部命中。
- 全部web JS与app直接导入模块合并去重，GET **26/26** 为200；`/server/store.js`为404，不公开后端源码。
- 公网仅GET健康和资产，未登录或写入线上业务。后端依据源码、合成SQLite回归与成功部署重启，未取得主机执行或供应商联调证据；不把前端哈希匹配当作后端运行直接证明。


## 小时库存、离线iCal与前台内部能力续跑（2026-11-11，UTC+8）

基线`96ff297` / `5b40732`、文档`0a7c5a9`；保留并补完三份中断未提交改动。功能提交 **`71e1ec356c8b7b5f8acecf769132927d5239adb5`** 已推送jovian-pms-test并实际部署。Actions [42926522741](https://github.com/Popo841103/codex-pan/actions/runs/42926522741)，job`130214267142`，Verify及Deploy成功；`gh run watch 42926522741 --exit-status --interval 5`退出0。2026-11-10 23:50:24 UTC完成（本地11月11日07:50:24）；Ubuntu Node560/560、Python5/5。发布器备份`update-fkq5IV46`，不代表自动加密。

矩阵114条：**已有79、部分20、缺失0、禁止或需外部接入15**。本批16条提升：**1.1、1.2、3.6、5.5、7.3、7.9、7.16–7.18、7.20、7.22–7.23、7.27、9.11、9.17、9.19**。已有只表示矩阵逐行写明的内部能力，人工到期待办不等于自动调度，内部入住指引不等于身份提交或门锁，持久粘贴iCal不等于联网同步。

| 入口 | 实现及边界 |
|---|---|
| 目录→钟点定义；客户→小时预订；前台工作台→整点库存查询 | 新单整点时间窗、24小时格、相邻复用、共享套房/床位冲突；不跨午夜，24:00仅为结束。旧整日记录保持保护，在住必须人工退房及清洁周转。小时费用保留、过夜房晚不计小时单；日库存同资源去重，到店数按订单。 |
| 统计→运营查询工作台→前台内部工作台→保存粘贴iCal/撤销 | 管理员资源及原因确认生成持久hold，匿名区间不保存ICS/摘要/UID；重复/冲突/跨店/已夜审拒绝，撤销保留原导入，普通或批量开房不能绕过。无抓取/订阅。 |
| 公司目录及前台工作台→公司关联与当前账项 | 公司联系人和已有AR引用沿用；管理员原因绑定/解绑住宿，逐住宿费用/待收待退/押金独列；不互抵、不改原账、不储值或自动挂账。 |
| 设置→房型与房间 / 客户 / 工作台→前台内部工作台；首页摘要 | 管理员版本化门店显示资料/说明/抵达指引、参考时间/欢迎词/人工检查清单、公告、多条可停用快捷回复及人工复制、纯文本打印标题页脚。首页显示本店公告/未完成任务；设置不改房价/营业日/入住权限/既有订单。 |
| 前台工作台→人工待办；住宿详情→计划任务 | 马来西亚到期日/标题/备注/可选住宿/状态追加版本，详情按住宿列出并预选维护。无自动发送、调度、夜审或补跑。 |
| 前台工作台→打印；住宿详情→打印；日历→批量打印 | 工作台及住宿常规/内部登记卡实际预览/打印，批量到店日/资源/状态同筛选，专用CSS；纯读、非税务发票、不提交身份。原账单打印保留。 |

本地Linux Node24 **560/560**（新增26），Python **5/5**；29个DOM脚本加folio两分支 **31/31**，37个runtime JS及6个shell语法、diff检查通过。新Node覆盖双状态、管理员/隔店/幂等、追加版本、小时共享/相邻/重叠/旧记录/夜审、iCal撤销及开房绕过、日库存去重；新DOM操作上述链、三语和切店。打印是window.print桩，无真实打印机或线上业务写入验收。上轮测试期间编辑源码导致模块导出混版及trial-signup超时；冻结后两脚本单独通过，再完整31分支全过，未放松业务busy guard或Ubuntu门禁，Windows私有权限测试未改。

运行逻辑并入7个既有runtime文件，无新runtime模块/依赖、无发布流程改动或数据重置。claims原表/唯一键保留，内部night键改为YYYY-MM-DD@HH；下一次成功业务事务内按完整门店状态重建，整日24槽、小时指定槽，失败回滚。新增v10写入保护，旧runtime只读不代表可写回滚，恢复应使用理解小时槽的runtime；不得删除保护绕过。claims最多24倍，合成测试不代表大体量性能验收。

未操作真实账号/订单/资金/生产数据/门锁；全部Do NOT及跨夜审暂存恢复、AR、押金/关闭保护保留。下一优先：安全日历/单日显示、内部渠道清单、角色矩阵、经理/交班报表剩余维度；公开iCal订阅、已核验汇率、房卡/外部消息不冒充接通。完整复现见pms/verification/desk-completion-audit.md及parity-matrix.md。

### 公网只读GET证据

检查时间：`2026-11-10T23:51:03.401043+00:00`。GET /healthz=200，精确返回`{"ok":true,"service":"jovian-pms","data":"test-only"}`。以下公开资产全部200，与本地逐字节一致，所有标识命中：

| 资产 | SHA256 | 新标识 |
|---|---|---|
| /web/app.js | `80ece4a32c3238392166616bd8dcf33f69447b5d829ebdd8fb7b68ca05caba43` | data-desk-command, data-hour-grid, stayPrintCard |
| /web/workspace-ui.js | `a82eefd07d4c9011f08f5b6b0119a94cb85cdeb9f54c06cb6c4efc061da49379` | deskPanel, data-corporate-stays, data-desk-summary |
| /src/demo-store.js | `1f7cb20a991239771a83522c32c58c8945caefb927b176f51332939bebc895f6` | deskActions, hourlyInventory, hour_slots, deskReplies |
| /src/inventory.js | `c04c9e5f722575ff07eac4b7ef3f28e10efc3ea5204eee4670668861b623b216` | Invalid hourly interval, hour_slots |
| /src/financial-reports.js | `bb3dffe6918681c439324df710e835a5439f8d0508012741f6f37da4614ec080` | occupied:units(active), !occupiesInventory(o)||o.hourly |
| /web/style.css | `b9de8acd4d6a65ac084ea1f578ebda16beaf755612ebaf5aefe56a52ab3ad9b9` | body.desk-print, body.stay-print |

全部web JS及app直接导入模块合并去重GET **26/26** 为200；/server/store.js=404，后端不公开。公网只做GET，未登录线上或写业务；后端依据源码、合成SQLite回归和成功部署重启，不将前端哈希当作后端运行直接证明。结构化证据见pms/verification/desk-live-verification.json。


## 内部显示、来源、权限与交班报表续跑（批次08，2026-11-11）

运行时提交`609de426a32928e708d6039558888e9141c64135`已推送并实际部署。Actions [42942563248](https://github.com/Popo841103/codex-pan/actions/runs/42942563248) Verify/Deploy成功；`gh run watch 42942563248 --exit-status --interval 5`退出0。Linux Node24 **574/574**（新增14），Python **5/5**；30个dom-*.mjs、communications-dom及folio两分支 **33/33**，37份runtime JS/6份shell语法和diff检查通过。最后账项筛选修正后重跑全Node及internal-display/operations-completion DOM通过。已修复新表单选择器与旧工具处理器重合，未削弱业务busy guard或Ubuntu门禁。

矩阵114条现为**已有91、部分8、缺失0、禁止或外部15**。本块12条提升：**1.4、2.1、2.5、3.1、4.12、6.8、6.9、7.14、7.19、7.21、7.24、9.2**。入口：顶栏双日期与本店角色；日历→单日住宿显示；渠道/设置→内部来源和人工定日消息草稿；设置→团队权限→有效动作矩阵；统计→工作台→经理/交班新增四分页；首页/设置→人工夜审只读摘要及历史筛选；网站预订请求→文字/状态过滤。详细范围、复现和保护见`pms/verification/internal-display-audit.md`及矩阵逐行。

只读单日包含离店日，显示当前订单/清洁快照及小时窗，不声称历史状态或额外可售；来源只使用既有ID，管理员原因追加版本，停用禁止新使用，旧单原来源保留。消息仅内部人工草稿/已处理，不发送或后台执行。经理/交班净收与押金独列，营业日选账、马来西亚交易日另列；已完成窗口含起不含止，房晚不凭空分班，旧缺时间/营业日不补猜，房卡未接通。新前台动作在双状态及共享审计保存deskChange；查询不写revision/audit。网站请求历史按当前门店请求归属筛选。

新逻辑并入5份既有运行文件，无新runtime文件/依赖/表，无发布流程变更、数据重置或真实业务操作。v10小时库存、夜审、暂存恢复、AR、押金及账单保护保留。全部Do NOT继续不做，合成DOM不等于真实浏览器或外部验收。

公网只读GET时间`2026-11-11T01:58:21.699721+00:00`：精确`/healthz` 200返回`{"ok":true,"service":"jovian-pms","data":"test-only"}`；全部**26/26**公开web/app直接导入模块200且与本地逐字节一致。新标识`data-source-command`、`staff-context`、`dailyStays`、`internalSourcePanel`、`data-audit-read`、`data-effective-permissions`、`channel_source_save`、`message_draft_save`、`actorSummary`、`handoverWindows`全部命中；`/server/store.js`404，不公开后端。结构证据`pms/verification/internal-display-live.json`；后端依据成功部署及合成SQLite验证，不把前端哈希当直接后端运行证明。公网未登录或写业务。

下一块继续3.4内部Booking Engine状态/准备视图、4.5住宿More保护说明、9.23安全准备入口；3.2倍率、3.3未核验汇率、3.7公开订阅、9.12门锁、9.15外部自助入住仍部分，不冒充接通。


## 内部Booking Engine准备与住宿More最终续跑（批次09，2026-11-11）

已在同一轮继续处理剩余8条中的安全内部范围，完成**3.4、4.5、9.23**。运行时提交`39e3a70266fa27b2a8efb1c1cfd29a43b554fa59`已推送jovian-pms-test；Actions [42948038133](https://github.com/Popo841103/codex-pan/actions/runs/42948038133) **Verify/Deploy成功**，`gh run watch 42948038133 --exit-status --interval 5`退出0。前块`609de42`及文档`368f8a2`分别Actions42942563248、42942775579也成功，没有回退已上线内容。

矩阵114条最终**已有94、部分5、缺失0、禁止或外部15**。相对42e9a1e累计15条由部分提升：**1.4、2.1、2.5、3.1、3.4、4.5、4.12、6.8、6.9、7.14、7.19、7.21、7.24、9.2、9.23**。前12条入口及证据见批次08；本块入口：

| 行 | 入口与完成范围 |
|---|---|
| 3.4 | 渠道→内部网站预订准备检查：实际保存网站记录/草稿发布状态、9格三语标题描述联系文字有无、当前房型/计划/草稿数量、四类人工请求状态；本店选定房型/计划31日以内已保存价格覆盖，零价/关价/缺价区分。不是供应商接通、连续入住报价或实时可售。 |
| 4.5 | 住宿详情→More操作前核对：资源/分房锁（非门锁）、暂存、账单关闭、拆账/AR/转账记录数、最近夜审；待收/待退/押金分列，跳转原住宿修改/账项/日志/来源标签。快照不保证动作可执行，服务端及既有夜审/余额/共享库存/原因保护保留。 |
| 9.23 | 设置→Booking Engine安全页→内部准备四步：资源→房价→内部网站草稿→人工请求；只导航和检查，不自动保存/发布/接受请求，不进入供应商Configure，不编辑税费/倍率/跟踪代码或提交身份。 |

本地及Ubuntu Node24 **586/586**（本块新增12；本轮累计新增26），Python **5/5**；31个dom-*.mjs、communications-dom及folio两分支共 **34/34**。完整DOM首轮33通过，旧booking-engine“页面没有表单”断言需适配新增只读查询：改为只允许该一张表单，实际提交后确认revision仍0，重跑通过；未修改运行时来规避测试，未弱化Ubuntu门禁。37个runtime JS、6个shell语法及diff检查通过。新DOM通过本地HTTP/内存SQLite检查保存草稿、9格语言、价格覆盖/坏范围、四步导航、渠道入口、More标签跳转及隔店，最终revision/audit/orders不变；不是实际浏览器、供应商或线上业务写入验收。

运行逻辑只并入3份既有文件，无新runtime模块/依赖/表、无部署流程变更。本块只读，不增加状态机写规则；本地/共享读结构一致。整轮均未重置数据库、修改真实账号/客账/订单/资金/门锁，v10小时库存及跨已夜审日期暂存恢复/AR/账单关闭/押金保护不变。全部Do NOT继续不做。详细复现见`pms/verification/booking-preparation-audit.md`。

### 最终运行时公网只读GET

时间`2026-11-11T02:52:24.781801+00:00`：精确GET `/healthz` 200，返回`{"ok":true,"service":"jovian-pms","data":"test-only"}`。全部**26/26**公开web模块及app直接导入模块200、与本地逐字节一致；`/server/store.js`404，不公开源码。新标识`data-preparation-query`、`stayMorePanel`、`bookingPreparationPanel`、`data-preparation-coverage`、`data-stay-more-review`、`data-preparation-steps`、`bookingPreparation`、`pricedDays`、`missingDays`、`textChecks`全部命中；前块来源/草稿标识保留。结构化状态及SHA256见`pms/verification/booking-preparation-live.json`。公网只GET，未登录或写业务；前端哈希不是后端运行直接证据，后端依据成功部署和合成SQLite验证。

### 剩余5项及下一优先

**3.2**划线倍率禁止编辑；**3.3**没有已核验汇率源，不虚构MYR换算；**3.7**匿名ICS文件已能导出，但公开订阅URL/外部服务及可见性撤销策略未实现；**9.12**无已验门锁供应商/硬件，不购买/开锁/生成发送密码；**9.15**不生成发送代码或提交身份，内部指引不能冒充外部自助入住。均保留部分，不为凑总数转为已有或从矩阵删除。

当前授权边界内不继续实施上述外部/禁止能力。下一优先是内部显示与报表真实使用反馈、小时claims规模性能验收、持续回归既有夜审/AR/暂存保护；外部依赖在另行明确授权和核验条件后再评估。


## Batch 09 real-browser Origin fix — 2026-11-11

Corrected shared Referrer-Policy to same-origin and overriding recovery/self-checkin meta policies; strict Origin, cross-site and staff CSRF checks remain. Earlier verification missed native Chromium Origin:null because Node/curl supplied synthetic Origin headers. Real local Chromium156 reproduced the old 403 and passed native signup/request/lookup/withdraw plus JSON POST from three document contexts on isolated memory SQLite. Node24 587/587, Python5/5; full endpoint/form audit and commands: `pms/verification/browser-origin-audit.md`. No runtime files added, no business state-machine changes, workflow/data/accounts untouched; live deployment confirmation pending. Parity stays94/5/0/15.


### Batch 09 verified deployment and optional flow completion

Fix `6a94889` deployed: Actions [42949881584](https://github.com/Popo841103/codex-pan/actions/runs/42949881584) Verify and actual Deploy steps succeeded. Curl health exact test-only JSON with Referrer-Policy same-origin; signup/staff/recovery/checkin/error/private-path headers checked, changed recovery and `/checkin/` HTML byte-identical. Self-checkin public route is `/checkin/`; corrected verification scripts to use this route and assert pages load200, then reran real Chromium156 successfully. Public checks are GET-only. Evidence `pms/verification/browser-origin-live.json`.

Optional local HTTP end-to-end test added: signup→room type/three rooms→overnight reservation/check-in/payment→MYR50 extra→room move→balance payment/checkout; two-hour MYR15 stay also checked in/paid/out; shift handover. HTTP state through existing reports reconciles MYR165 folios/revenue/cash-day receipts/shift, zero due/deposit, released dirty rooms. Business date and Malaysia cash date are deliberately distinct. No runtime inconsistency found. Final Node24 **588/588**, Python **5/5**, all DOM **34/34**, real Chromium **8 POSTs** (old null-origin rejection then seven real-origin successes). Details and reproducible commands in browser-origin-audit.md. Both state machines unchanged; no reset, real business operation, new runtime file/dependency or workflow change. Follow-up test/docs push must be checked via its own Actions run.


### Batch 09 final release confirmed

Follow-up `eaf290145bdf86dd7b78cacf8fc219dad17ecdfc` pushed and deployed successfully: Actions [42950246388](https://github.com/Popo841103/codex-pan/actions/runs/42950246388), including Verify PMS and actual Deploy steps (watch exit0). Final local Node588/588, Python5/5, DOM34/34, Chromium native forms/JSON verified; runtime JS and deployment shell syntax passed. After this deployment curl again returned exact /healthz test-only JSON, HTTP200 and Referrer-Policy:same-origin; /signup HTTP200 with same-origin. No live POST/login or business writes performed. Full form/endpoint audit, earlier synthetic-header blind spot and local-only business flow are documented in `pms/verification/browser-origin-audit.md`. Final documentation commit changes only root continuity/handoff files and does not trigger the pms deployment workflow.

## Batch 10 / pink local acceptance — 2026-11-11

Local Node24 599/599, Python5/5; syntax/diff pass. 32 DOM scripts + communications + folio --lines/--amend =35 scenarios. Full loop's large dom-workflows hit the original35-second cap; isolated retry and requested timeout300 both exited0. Desk/folio reruns pass. Real local Chromium verifies clickable navigation, computed pink/hover/white/selected colors, monogram/theme and desktop/mobile screenshots. Contrast and no-old-blue regression tests pass. Extended HTTP flow reconciles MYR365 and zero final claims; A–K details and conservative H limits are in `pms/verification/batch10-front-desk-audit.md`. Final deployment IDs/GET hashes are recorded after the push below; public frontend equality is not direct proof of private server code.

## Batch 11 retest leftovers — 2026-11-11

Final runtime `107bb64` deployed successfully: [Actions42980444862](https://github.com/Popo841103/codex-pan/actions/runs/42980444862), Ubuntu Node24 **602/602**, Python **5/5**. Full isolated DOM **35/35** plus affected presentation reruns; 37 JS/4 shell syntax and whitespace checks pass. A: shift/invoice MYR + guest/room/type names. B: historical-undated label and inspectable detail, four legacy receipts stay four after a new attributed MYR105 receipt; no date backfill. The user's exact private live four are consistent with legacy history but were not individually inspected. C: documented inventory-only iCal holds retain SUMMARY as visible block label; no guest/OTA mapping invented. D: remaining commission/corporate/AR/directory/daily-stay UI and staff CSV use MYR/names; quick-entry accepts MYR. Control/API/storage IDs and cents preserved.

Full store instructions, commit list, regression/failure corrections and evidence limits: [BATCH11-RETEST.md](BATCH11-RETEST.md); public hashes: [BATCH11-LIVE.json](BATCH11-LIVE.json). Exact health test-only JSON; all30 JS dependencies plus CSS/index32/32 match final runtime, private /server/store.js404. No new runtime files, state-machine write rules, database reset, workflow/palette change, real business operations or prohibited features. Public GET only; not a new live financial acceptance or direct proof of private server execution.


## Batch 12 — official company branding (2026-11-11)

Official supplied JOVIAN HOME artwork replaces the round J monogram and generated PWA placeholders. Emblem in compact header/icons/favicon; full artwork in login/header lockup/offline/recovery/checkin/signup/public property pages. Original JPG unchanged, black artwork preserved, rose #d6336c unchanged. Existing server embeds the full derivative for publisher compatibility; new web/logo.png is an asset, no new runtime module. Both state machines/business rules/data/accounts/workflow unchanged.

Runtime `7078d0d`, [Actions42981520724](https://github.com/Popo841103/codex-pan/actions/runs/42981520724) Verify/Deploy success. Local Node24 603/603, Python5/5; Chromium isolated local branding acceptance and read-only live header/login/icon/favicon/offline checks passed. Four PNGs and seven other public assets byte-identical; exact test-only health; private server404. No live login or POST. Reproduction, crops, publisher details and limits: BATCH12-LOGO.md; structured live hashes: BATCH12-LIVE.json.


## 批次13 — 品牌配色改为深青绿色（2026-11-11）

运行时提交 `1464f5a7b8bb80b7be76735e30ecb748e4d49dd4` 已推送 `jovian-pms-test`；[Actions 42988351010](https://github.com/Popo841103/codex-pan/actions/runs/42988351010) 的 **Verify PMS / Deploy existing PMS test service 均成功**，Ubuntu Node24 **605/605**、Python **5/5**。

共享 `pms/web/style.css :root` 使用业主指定的12项深青绿色 token：primary `#0f766e`、hover `#115e59`、link `#0b5f58`、tint `#ccfbf1`、soft `#f0fdfa`、selected `#99f6e4`、focus/ink `#134e4a`、border `#b6e3de`、muted `#4d6b67`、canvas `#f4fbfa`、shadow `#134e4a26`。主题元数据、manifest、离线页及现有浏览器验收同步；离线缓存升至v3，保留只缓存公开离线页的规则。日历悬停/选中使用深青文字，避免浅青底白色勾号。官方黑色星球及JOVIAN HOME字标、原图和所有Logo资产未改动。

本地 Node24 **605/605**、Python **5/5**，32个dom脚本、communications及folio的lines/amend两分支共 **35/35**；37份运行时JS语法、3份CI shell语法和diff检查通过。真实本地Chromium验证主按钮/悬停/白字、选中导航、日历悬停文字、官方Logo、主题及桌面/手机截图；只用内存合成SQLite。AA对比度断言通过，旧蓝色扫描明确允许本次青绿色，但继续禁止SmartOrder蓝色范围；新增精确12项token和旧品牌色清除断言。产品UI、主题、server/src、测试及当前浏览器验收grep无指定旧色命中；旧批次文档保留历史记录。

公网只读GET证据见根目录 `BATCH13-LIVE.json`：精确 `/healthz` 200返回 `{"ok":true,"service":"jovian-pms","data":"test-only"}`；40份公开资源（含两份CSS、29份JS、主题/HTML与四份Logo PNG）200且与本地逐字节一致，CSS包含全部12项深青token、无旧品牌色。自助入住使用真实公开路由 `/checkin/`。真实公网Chromium未登录验证按钮 `rgb(15, 118, 110)`、悬停 `rgb(17, 94, 89)`、白字、主题、Logo解码及断网离线Logo；favicon和四份PNG字节一致。`/server/store.js`404，未把前端哈希当作私有后端执行证明。

本批仅品牌展示与验收调整，无新运行时文件、状态机/业务逻辑/数据库/账号/部署工作流变更，无真实订单、资金、生产数据、门锁操作。双状态机均未修改，营业日与马来西亚自然日、跨已夜审日期暂存恢复及AR保护原样保留；全部Do NOT事项继续不做。后续文档提交仅根目录与continuity，不触发部署。

公网GET核验时间：`2026-11-11T08:38:03.282084+00:00`；浏览器配色核验：`2026-11-11T08:37:22.209Z`。


## 批次14 — 缩小员工首页页头字标（2026-11-11）

运行时提交 `f5e8e018eb0cee3000921d6dd15175967dc5bbbf` 已推送 `jovian-pms-test`；[Actions 42988977809](https://github.com/Popo841103/codex-pan/actions/runs/42988977809) **Verify PMS / Deploy existing PMS test service 均成功**。本地及Ubuntu Node24 **605/605**、Python **5/5**，`git diff --check`通过；没有旧92×64尺寸测试需要更新，既有官方Logo浏览器验收继续检查 `.header-wordmark` 来源为 `logo.png`。

唯一运行时变更为既有 `pms/web/workspace.css` 的 `.header-wordmark`：移除强制92×64及尺寸/零padding的 `!important`，默认 `width:auto;height:40px;max-height:40px;object-fit:contain;align-self:center`；保留白底、左边框与响应式左padding。实际后段 `min-width:761px` 桌面规则使用56px页头，因此在该规则内限制为32px；既有 `max-width:1200px` 隐藏规则保留。左侧徽标、登录Logo 240px、所有官方黑色Logo资产及批次13深青token均未修改。

公网只读GET证据 `BATCH14-LIVE.json`：`2026-11-11T08:41:58.242340+00:00`，`/healthz` HTTP200精确返回 `{"ok":true,"service":"jovian-pms","data":"test-only"}`；`/web/workspace.css` GET200、SHA256 `89c059cb89cb4b53cb2dd3c5b9d5fbe36b219b633bfdc8e0c2b39b8bab42a927` 与本地一致，无旧强制64px字标高度。style.css、index.html、logo.png、icon-512.png也GET200且逐字节一致。真实公网Chromium未登录检查1920/1440/1201宽：字标32px、页头56px、顶部10.5px/底部13.5px留白；1200/760/390宽均隐藏。登录Logo仍240px，官方Logo来源/解码、四份PNG、favicon及离线Logo既有浏览器验收通过。先前本地CSS拦截预验与最终实际线上CSS验证明确区分，证据中的 `localCss:false` 为最终线上结果。

无新运行时文件、业务逻辑、状态机、数据库、账号或部署工作流变更；未登录线上、POST、操作真实订单/资金/生产数据/门锁。跨已夜审日期暂存恢复及AR保护保持；全部Do NOT事项继续不做。本批仅CSS尺寸修改，未重复全套业务DOM；不把公开资源一致当作私有后端执行证明。后续交接/证据提交仅根目录与continuity，不触发部署。


## 批次15 — 护眼鼠尾草绿品牌配色（2026-11-11）

运行时提交 `10c96959c9b2f8706e640ceac4a5823ecb5bb124` 已推送 `jovian-pms-test`；[Actions 42989819984](https://github.com/Popo841103/codex-pan/actions/runs/42989819984) **Verify PMS / Deploy existing PMS test service 均成功**，本地及Ubuntu Node24 **605/605**、Python **5/5**。三个CI部署shell语法、diff检查通过，未放宽Ubuntu门禁。

共享 `pms/web/style.css :root` 改为指定的低饱和苔绿/鼠尾草绿12项token：primary `#3f6a58`、hover `#335648`、link `#335c4c`、tint `#d7e6db`、soft `#f5f8f4`、selected `#c4dbd0`、focus `#2c4a3e`、border `#c5d6ce`、ink `#243830`、muted `#52685f`、canvas `#eef4ea`、shadow `#24383026`。按钮为柔和绿色，画布为浅绿纸色；HTML主题、manifest、离线页及既有浏览器验收同步，公开离线页缓存升至v4，缓存范围规则不变。AA按钮白字、链接、选中项和辅助文字对比度断言通过；旧蓝色范围与已退役品牌色断言保留并扩展。产品web/server/src、测试和当前配色浏览器脚本grep无指定旧青/玫红色字面值；历史批次记录保留。

本地真实Chromium仅用内存合成SQLite，验证主按钮/悬停/白字、选中导航、日历悬停文字、官方Logo、主题及桌面/手机截图。此批仅配色与验收更新，未重复全套业务DOM。公网只读GET证据 `BATCH15-LIVE.json`：`2026-11-11T08:48:39.917072+00:00`，`/healthz` HTTP200精确返回 `{"ok":true,"service":"jovian-pms","data":"test-only"}`；**28份**公开资源GET200且与本地逐字节一致，包含全部web JS、两份CSS、主题/HTML及四份Logo PNG；style.css含全部12项新token、无旧青色主色。恢复页使用 `/web/recovery.html`、自助入住使用 `/checkin/`；核验脚本初次误用 `/recovery/` 得404，修正公开路径后全数通过，未改动产品路由。

`BATCH15-BROWSER.json` 记录真实公网Chromium未登录核验：按钮 `rgb(63, 106, 88)`、悬停 `rgb(51, 86, 72)`、白字及sage主题；1920/1440/1201宽字标32px，1200/760/390隐藏。`workspace.css`完全未修改，批次14默认40px/width auto、紧凑32px及1200断点隐藏规则保留；官方黑色星球与字标、原图及所有Logo资产均未修改。前端资源一致不作为私有后端直接执行证明。

无新增运行时文件、业务逻辑、双状态机、数据库、账号、部署工作流变更；营业日与马来西亚自然日、跨已夜审日期暂存恢复及AR保护保持。没有线上登录或POST、真实订单/资金/生产数据/门锁操作，全部Do NOT事项继续不做。最终文档与证据提交只改根目录及continuity，不触发新部署。


## 批次16 — 智能锁设置与 TTLock 合成优先（2026-11-11）

功能提交 `962a04d664c2d155d3ac66fe2ab2ca8b7c3dd0b2`，复选框复用既有样式 `a2f36bf`，DOM等待连接渲染完成的最终测试提交 `cea399d362cdbfedb5ddb1dd416d739900285296` 均在 `jovian-pms-test`。最终 [Actions 42998081874](https://github.com/Popo841103/codex-pan/actions/runs/42998081874) / job `130447072288` 的 **Verify PMS / Deploy existing PMS test service 均成功**；Ubuntu Node24 **614/614**、Python **5/5**。先前功能Actions `42996430977`、样式Actions `42997042651`也成功，最终核验以cea399d为准。

设置 → 集成分开智能锁与房卡。智能锁的账户/锁具/设置三部分已有；19品牌只作显示目录，只有TTLock（Sciener / Tongtong / 科技侠）可建立无厂商密码的本地合成连接。其余品牌明确等待官方API或测试账户，不接收/存储密码。管理员可添加、编辑、删除本店客房锁（一间现有客房）或公共门（本店一个或多个房型）绑定；锁名TEST、IDSYNTH前缀，合成网关和在线/离线状态不代表硬件检查。日历列表可按房型、房号、锁名、ID搜索，默认没有连接/绑定，不播种锁具、客人、订单或财务数据。

每店可编辑自动生成开关、客房/公共门入住前与退房后小时数、0–3天提前量、TTLock自动6位或4–9位长度，取消不保存。共享后端使用与本地相同的reducer规则；设备设置仅门店admin可写，单项授权不能绕过门店角色限制。operations默认可查看/生成/撤销测试码，请求仍检查有效账号、门店与动作权限，设置保留修订/幂等保护；夜审、跨已审日期暂存恢复和AR保护未放宽。

住宿详情智能锁动作显示客房与公共门的测试码及Malaysia有效窗口。自动生成只在相关业务保存、绑定/设置更新或打开住宿智能锁面板时检查资格和提前天数，没有新增后台调度；不混用营业日与马来西亚自然时间。密码使用原访客密钥AES-256-GCM及每记录AAD加密到sl_access，不进入未加密properties/receipts/audit、日志或URL；密钥恢复保护包含该表。改变日期/分房/绑定/设置、取消/暂存/离店等使旧码失效，撤销清空密文；手工撤销不被自动模式立即恢复，可明确再次生成。

所有本批下发/撤销只经进程内合成提供者；真实厂商API、主机、客户端凭据、真实锁ID均未加入。远程开锁始终409拒绝，不宣称实体门打开；页面提示将来真实连接需要网关与锁在线，并注明当前未核验硬件。已绑定的既有自助入住保留人工身份审核、付款/押金、时间、清洁和占用限制，只可显示test_active合成测试码，不借此宣称设备确认或真实开门；无绑定仍是原tthotel disconnected、checkin_lock_offline/not_connected且无PIN。房卡仅结构与帮助，明确未连接发卡器或Room Key Assistant，无发/读/注销卡；提前发房卡规则和分配锁房不变。没有向客人发邮件/外部密码消息，也没有身份提交、付费SKU、采购或真实业务操作。**9.12与9.15均保持部分**，真实TTLock云端/硬件及其他品牌官方接口仍待验证。

本地完整Node24 **614/614**、Python **5/5**；33份dom-*.mjs、communications-dom及folio的lines/amend两分支共 **36/36**。新增9项Node测试涵盖19品牌限制、客房/公共门、窗口/长度/提前量、密文/无明文、未绑定不出码、远程拒绝、撤销与重新生成、权限/作用域/幂等/修订及既有自助入住保护；新增DOM覆盖三语、连接/绑定/搜索、保存/取消、房卡无操作、详情展示/撤销/拒绝开门。DOM模拟与真实浏览器分开记录：真实本地Chromium仅内存合成SQLite，已验证无密码连接、绑定、长度设置与三语房卡帮助，证据 `BATCH16-LOCAL-BROWSER.json`；既有browser-brand也通过。全部runtime JS、3份CI shell语法及diff检查通过；没有降低Ubuntu门禁。

最终公网只读GET `BATCH16-LIVE.json`：`2026-11-11T09:48:10.673574+00:00`，`/healthz` 200精确返回 `{"ok":true,"service":"jovian-pms","data":"test-only"}`；**41份公开资源逐字节匹配**，包含app所有直接/间接引用的 **26个浏览器模块**、主题/HTML、CSS及Logo资产。全部12项sage token保持，primary `#3f6a58`、canvas `#eef4ea`；workspace.css和官方黑色Logo均与批次15一致。`/server/store.js`404，未把公开哈希当作私有后端执行证明。

`BATCH16-BROWSER.json`：`2026-11-11T09:48:02.539Z`，真实公网Chromium未登录、GET-only、无页面错误，按钮 `rgb(63, 106, 88)`、悬停 `rgb(51, 86, 72)`、白字与sage主题；1920/1440/1201宽字标32px，1200/760/390隐藏，来源logo.png且解码成功。CSS默认40px/width auto、紧凑32px、1200断点隐藏规则全部保留。线上不登录、不POST、不操作真实订单/钱款/身份或门锁；硬件验证仍未进行。SmartOrder研究仅作流程参考，没有复制研究文件、截图、锁ID、邮箱、token或密码入库。所有新增逻辑并入既有server/src/web文件，没有新增runtime模块，也未改部署工作流及任何Do NOT事项。最终交接与证据提交只改根目录及continuity，不触发新部署。


## 批次17 — 智能锁UI与小时住宿密码窗口（2026-11-11）

运行时 `e9e4c57a95555fda5ae080f69ae06f419fa53a48` 已推送 `jovian-pms-test`；[Actions 42999835806](https://github.com/Popo841103/codex-pan/actions/runs/42999835806) / job `130452958853` 的 **Verify PMS / Deploy existing PMS test service 均成功**，Ubuntu Node24 **617/617**、Python **5/5**。本地同为617/617、5/5，33份dom、communications及folio两分支共 **36/36**；最终智能锁DOM独立重跑也通过。JS、3份CI shell语法及diff检查通过，Ubuntu门禁未改。

六项修复：① TTLock成功连接后主控件显示「仅本地测试连接」并禁用重复连接；成功提示4秒清除，导航/集成标签/住宿详情/工具弹窗清除。② 添加/编辑合成锁与门锁类型使用正确三语标签。③ 公共门复选框及关联列复用 `typeName` / `names`，既有房型ID无需重绑即可显示标准大床等名称，不再空白/UUID；公共门忽略遗留房号关联。④ 搜索客房锁才匹配该房号；公共门只匹配绑定房型名、锁名、ID（及原品牌），不展开房型下的所有房号。⑤ TEST任意大小写开头不重复加前缀，旧 `TEST · TEST-101` 在显示时修正，无需重绑。⑥ `stayTimes` 统一真实Malaysia UTC+8时段，小时住宿优先使用已存usageDate/startTime/endTime，leadDays仅控制可生成时机。

2026-11-11 **14:00–17:00** 小时住宿，客房/公共门前后各12小时，正确窗口均为 **2026-11-11 02:00 → 2026-11-12 05:00（马来西亚）**，不再采用15:00/次日12:00的默认酒店时刻。0–3提前天数不移动窗口，生成资格及住宿结束判断也使用真实时段。窗口进入测试码签名，读取/生成/同步撤销不匹配旧签名并清空密文；自动模式打开住宿面板可生成新窗口合成码，自动关闭则正确显示窗口/未生成，显式生成更新，不继续显示旧03:00–00:00。没有批量重置或改写既有E2E绑定、客人、订单、财务记录。

扩展Node/现有DOM覆盖：names无name的已存绑定、三语添加编辑与门类型、连接状态、提示超时及跨页清除、101不返回公共门、公共门关联列无UUID/房号、TEST前缀、私门/公共门小时窗口、所有leadDays、旧签名密文撤销与再生、远程拒绝。新增DOM第二次设置保存曾仅等DB未等刷新触发既有writing保护；测试改为同时等待新form、持久值及完成提示后独立重跑通过，没有放宽产品保护。本地真实Chromium `BATCH17-LOCAL-BROWSER.json` 验证连接主控件、导航提示清除、弹窗、TEST名称、设置和三语房卡；既有browser-brand也通过，均为隔离合成内存SQLite。

线上只读GET `BATCH17-LIVE.json`（`2026-11-11T10:00:54.793376+00:00`）：`/healthz` HTTP200精确返回 `{"ok":true,"service":"jovian-pms","data":"test-only"}`；**41份公开资源逐字节匹配**，app全部直接/间接 **26个模块** GET200。全部12项sage token保持，primary `#3f6a58`、canvas `#eef4ea`；workspace.css、官方黑色Logo及图标与批次15完全一致；`/server/store.js`404。

真实公网Chromium `BATCH17-BROWSER.json`（`2026-11-11T10:00:46.760Z`）未登录、GET-only、无页面错误，按钮 `rgb(63, 106, 88)`、hover `rgb(51, 86, 72)`、白字、sage主题；1920/1440/1201宽字标32px，1200/760/390隐藏，来源logo.png且成功解码；CSS默认40px/width auto及紧凑32px规则保留。公开资源一致只证明浏览器交付，不当作私有后端、线上特定住宿或真实门锁的直接操作验收；未登录或操作线上E2E住宿，小时窗口以本地合成数据验证。

详细复现与边界见 `pms/verification/batch17-smart-lock-fixes.md`。`server/store.js`继续调用同一 `demo-store.apply`，双状态机名称/绑定规则一致；密码服务复用同一时段与窗口。营业日未参与Malaysia时间计算，原self-checkin、night-audit、boxed-stay restore及AR保护通过。9.12/9.15仍「部分」，合成测试不等于云端/硬件接入。远程开锁继续原测试模式409拒绝、不宣称物理门打开；不邮件/外发密码、不调用TTLock/Sciener云端、不操作真实订单/钱款/生产数据/门锁。无新增runtime文件、部署工作流/Logo/配色改动，无夜审自动化、Beds24、生产渠道或其他Do NOT事项。最后中文交接与JSON证据提交只改根目录和continuity，不触发新部署。


## 批次18 — 完整有效窗口内生成与显示合成测试密码（2026-11-11）

运行时 `27a8ec0713a90a927a185e8af224398f1a80582d` 已在 `jovian-pms-test`；[Actions 43003098392](https://github.com/Popo841103/codex-pan/actions/runs/43003098392) / job `130463790946` 的 **Verify PMS / Deploy existing PMS test service 均成功**。续跑先核对本地bf86836上的三份未提交代码/测试与远端27a8ec0完全一致，保留stash副本后仅fast-forward，无force push或覆盖线上改动。验证说明已随运行时提交，本次只补根目录/continuity交接与证据，不重复触发部署。

修正批次17剩余边界：生成入口原先用住宿原始结束时间拒绝，现按每把锁 `smartLockWindow(...).until` 筛选。小时住宿14:00–17:00、前后12小时，17:00后仍可手动生成、自动补建及重开查看，至次日05:00；过期锁不生成，全部过期手动400拒绝、自动静默，读取不显示活跃PIN/accessId。不同门的结束时间独立判断；leadDays仍仅限制自动生成最早时机，不移动窗口，也不阻挡已开始住宿的缓冲期。`lockEligible`已分房、confirmed/checked_in、非暂存规则不变；实际checkout后的状态仍不合资格。签名变更撤销旧密文后可为当前签名补建，手工撤销仍不被自动恢复。

本地Node24 **620/620**、Python **5/5**，33份dom、communications及folio两分支 **36/36**；对齐远端后完整Node/Python再次通过，全部runtime JS/三份CI shell语法及diff检查通过。Node受控Malaysia时钟覆盖2026-11-11 18:10生成两把门数字与accessId、窗口02:00→2026-11-12 05:00、重读/重复生成、04:59:59可用和05:00精确边界、不同门独立过期。既有DOM增加17:00后旧签名自动补建、显示数字/窗口/撤销、重开保留、手动再生、05:00隐藏与拒绝；DOM使用2027-01-20合成日期。批次17连接状态、三语标签、typeName、101搜索、无双TEST及leadDays断言保留。self-checkin、night-audit、跨已夜审日期boxed-stay restore及AR原保护通过，Ubuntu门禁未改。

真实本地Chromium品牌验收首次在截图等待字体超时，未修改产品或放宽测试，独立重跑通过；合成SQLite、无线上登录。公网只读GET `BATCH18-LIVE.json`（`2026-11-11T10:38:25.969651+00:00`）：`/healthz` HTTP200精确返回 `{"ok":true,"service":"jovian-pms","data":"test-only"}`；**41份公开资源逐字节一致**、app直接/间接 **26个模块** GET200、`/server/store.js`404。全部12项sage token保持，primary `#3f6a58`、canvas `#eef4ea`，workspace.css和官方黑Logo资产与批次15一致。

真实公网Chromium `BATCH18-BROWSER.json`（`2026-11-11T10:38:23.350Z`）未登录、GET-only、无页面错误：按钮sage与hover/白字/主题通过，1920/1440/1201宽字标32px，1200/760/390隐藏，logo.png解码成功。CSS默认40px/width auto、紧凑32px及1200px隐藏规则保留。公开资源一致不当作私有后端或线上特定住宿操作证明；赵六住宿、E2E测试绑定与TTLock本地连接均未清除或改写。缓冲期行为由受控时钟Node/DOM直接验证，未登录线上展示或记录PIN。

密码服务仍复用同一窗口与既有reducer；双状态机、营业日/Malaysia自然日边界不变。远程开锁始终拒绝，不宣称实体门打开；无TTLock/Sciener云端API、无邮件/外发密码，无真实订单/资金/生产数据/门锁操作。9.12/9.15仍部分，真实硬件/云端未接入；无新runtime模块、无数据库重置、无部署工作流/Logo/字标/配色变更，全部Do NOT事项保留。细节见 `pms/verification/batch18-passcode-window.md`。
