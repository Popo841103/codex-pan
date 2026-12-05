# SmartOrder → JOVIAN 只读同步

并行期间 SmartOrder 是主系统（OTA 都接在它上面），JOVIAN 只做镜像：

- 只调用 SmartOrder 的查询接口：`/auth/token`、`/pms/api/v3/order/search`、`/order/search/history`、`/order/detail`。**从不调用任何写接口，SmartOrder 上的数据不会被改动或删除。**
- 同步退房日在 `2026-11-01` 及以后的订单（含 90 天前创建的长住单）。
- 一间房 = JOVIAN 一条住宿，外部编号 `订单号:房间序号`。新增、改期、换房、取消和已付金额都会跟着更新。
- 镜像订单：改期、改价、改房型、取消只能在 SmartOrder 改（`external_locked`）；入住、退房、收款、结账、同房型换房、清洁、备忘在 JOVIAN 办理。同步时状态只进不退，前台换的房和收的款保留；客人已入住后 SmartOrder 显示取消，只标冲突（`cancelled_after_checkin`），不自动取消。夜审不把镜像订单列为异常。
- SmartOrder 里换了房、而原房间在 JOVIAN 还被别的单占着（例如两张单互换房间）：先等本轮其他订单处理完再试；还不行就先不固定房间、只占房型库存，照样写入，报告里列为"暂未排房"，下一轮自动排到 SmartOrder 的房间。房型真的满了（超订）才报错，错误里附 SmartOrder 原始状态码和渠道，方便核对。
- 房号按 JOVIAN 房间名称匹配，房型按中/英文名匹配。对不上的订单只出现在报告里，不写入。
- 没有变化的订单不推进版本、不写操作日志。

## 配置（只放在服务器环境变量里，不进代码仓库）

```
SMARTORDER_CLIENT_ID=...
SMARTORDER_CLIENT_SECRET=...
SMARTORDER_HOTEL_ID=...          # SmartOrder 的 Hotel ID
SMARTORDER_PROPERTY_ID=...       # JOVIAN 的门店 ID
SMARTORDER_SYNC_USER=...         # 用来写入的 JOVIAN 管理员账号（操作日志里显示这个名字）
SMARTORDER_SYNC_MINUTES=10       # 可选，最少 5
SMARTORDER_SYNC_SINCE=2026-11-01 # 可选
```

变量齐全时，PMS 服务启动后自动每 N 分钟同步一次；缺任何一个就不启动。

## 先试运行

```
node server/smartorder-sync-cli.js --dry-run
```

只读取 SmartOrder，报告会写入多少条、哪些房型或房号对不上，不改 JOVIAN。

## 正式切换：停用 SmartOrder

JOVIAN 正式使用、OTA 改接 Nobeds 后，SmartOrder 同步只是过渡。切换步骤：

1. 「设置 → SmartOrder 同步」里取消「启用自动同步」并保存（开着时不允许转换，`sync_enabled`）。
2. 点「转为本地订单」（仅管理员，需确认，不能撤回）：所有镜像订单变成 JOVIAN 本地订单，可以改期、改价、取消；原 SmartOrder 订单号保留在渠道信息里。
3. 之后即使再跑同步，已转换的订单也不会被改。
