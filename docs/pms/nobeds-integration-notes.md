# Nobeds 对接说明（2026-12-02 实测）

Nobeds 是 JOVIAN 选定的渠道管理器（API 方案 €99/月，一个订阅最多 1000 处房源）。
Booking、Agoda、Expedia、Trip.com、Airbnb、Hostelworld 走双向 API；Traveloka 只有 iCal，**不接**。

## 接口

- 文档：https://nobeds.com/api/ ，OpenAPI：https://nobeds.com/api/openapi.json ，Swagger：https://api.nobeds.com/swagger/index.html
- 基址 `https://api.nobeds.com`，**token 直接写在路径里**：`/api/<route>/<api_token>`。
  token 只放服务器（参照 SmartOrder 同步的做法：管理员在设置页填写、加密存库），绝不写进仓库或日志。
- 演示 token 就是字面量 `api_token`，只读，可随便测。
- 仓库里已有 `pms/server/nobeds-messages.js`（客人消息），可以复用它的请求方式。

| 用途 | 方法 + 路径 | 参数 |
|---|---|---|
| 房源 / 房间 | GET /api/rentals/{token} | room_id |
| 订单 | GET /api/bookings/{token} | fromdate, todate, order_id |
| 建单 / 取消 | POST / DELETE /api/bookings/{token} | （JOVIAN 不用；订单由 OTA 进来） |
| 房态房价（读） | GET /api/availability/{token} | room_id, fromdate, todate |
| 房态房价（写） | POST /api/availability/{token} | body: room_id, date, available, price, min_stay |
| 健康检查 | GET /api/status/{token} | |
| 其他 | messages、tasks、accounting、reviews、ical、hotels、logs、/mcp | |

## 实际返回字段（和 OpenAPI 示例不完全一样，以这里为准）

- rentals：`room_id`、`title`、`quantity`（同类房间数量；宿舍床位按回信：Capacity=1，Quantity=床位数）、`price_day`、`guests`、`active`、`type`、各渠道的 `<渠道>_room_id / _lasterror` 等。
- bookings：`order_id`、`room_id`、`vroom_id`、`checkin` / `checkout`（`2026-02-18T14:00:00`，无时区）、`name`、`email`、`phone`、`guests`、`nights`、`price`、`total`、`prepay`、`comission`、`balance`、`status`（如 `New`）、`canceled`、`referral`（渠道名，如 `Direct`）、`referral_order_id`（OTA 订单号）、`created` / `updated`。
- availability（读）：每天一行，`room_id`、`date`、`price`、`quantity`、`min_stay`、`closed`，以及各渠道单独的覆盖字段。
- webhook：Nobeds 回信说账号后台有 webhook（新增 / 修改 / 取消），文档在账号里，公开 OpenAPI 里没有。

## 建议的做法（照 SmartOrder 同步的模式）

1. 设置页加"Nobeds 同步"：管理员填 api_token，加密存库；先试运行。
2. 订单进来：复用 `external_sync` 镜像逻辑（`src/smartorder-sync.js` 的 normalize → `src/demo-store.js` 的 `applyExternalSync`），provider 增加 `nobeds`，外部编号 `order_id`，`referral` → 渠道，`canceled` → 取消。
3. 房态推出去：JOVIAN 房态变化后 POST availability（room_id 映射在设置页里配）。
4. 先只用演示 token / 免费账号测；ISOLA 在 JOVIAN 跑稳之前，OTA 继续挂在 SmartOrder 上，不要把真实房源的渠道切到 Nobeds（同一 OTA 只能接一家渠道管理器，切换才是超订风险点）。

## JOVIAN PMS 渠道工作台

选择门店后打开「渠道」。OTA 区显示 Trip.com、Agoda、Airbnb、Booking.com、Google Hotels/Maps 和 Hostelworld。Hostelworld 仅支持床位。CM 区显示该门店 Nobeds 配置及最近一次只读试运行的结果。

渠道页通过 `GET /api/nobeds/channel-status` 读取本门店在「设置 → 第三方集成 → Nobeds 同步」保存的状态。接口只提供状态和最近一次检查时间。保存配置后显示「待试运行」。只有最近一次报告确认账号启用且全部读取检查通过，才显示「上次只读检查通过」。

当前试运行读取 `status`、`rentals`、`bookings`。设置页的报告记录 Nobeds 账号名称、启用状态、订阅期限、房源摘要、订单数量及读取错误。渠道页只读取本门店的检查状态和时间。文档中提到的 `<渠道>_room_id` 和 `<渠道>_lasterror` 不在持久化报告中。房源编号、错误字段和订单来源也无法单独确认 OTA 的连接状态。

OTA 卡片显示「未配置」，详情显示「未连接」和「暂无数据」。显示以下明细前，需要验证 Nobeds 提供的只读接口、响应字段，以及每条记录与对应 PMS 门店的关联。

| 明细 | 待验证的数据 |
|---|---|
| 酒店与账号 | OTA 标识、酒店与账号标识或可安全显示的名称、连接或审批状态及各状态含义 |
| 映射 | OTA 酒店与账号标识、OTA 房型和价格计划标识、对应的 Nobeds 房源和价格计划，以及它们与本门店 PMS 房型和价格计划的关联 |
| 历史 | 同一 OTA 酒店与账号的连接或映射事件、事件时间和结果 |

Nobeds 卡片和详情继续显示本门店保存的只读检查结果。门店管理员可从详情打开 Nobeds 同步。原手工订单来源、内部网站预订准备检查和 OTA 客人聊天入口仍在渠道页。

「渠道 → 预订引擎」按门店维护站点、起始价、上架计划、税费、SEO 纯文本、划线价和网页预览。共享测试站通过 `GET /api/distribution-draft?propertyId=…` 读取草稿，通过同路径的 POST 保存。SQLite 在启动时添加 `distribution_drafts` 表，以当前登录账号 ID 和门店 ID 为联合主键。读写都检查当前门店成员资格，写入需要 `site_save` 权限和 CSRF 校验。保存时检查草稿版本；出现冲突时，重新打开工作区获取最新草稿。共享测试站从服务器读取，旧版浏览器草稿保留在原浏览器中。纯静态演示仍使用本地草稿。请只填写测试数据。在线支付显示未连接。

「渠道 → iCal」将测试导入和导出设置保存在同一份服务器草稿中。先到「设置 → 房间设置 → 内部渠道与人工来源」保存并启用如 Traveloka 的来源，再选择客房和 HTTPS 测试日历网址（例如 `https://calendar.example/room.ics`）。服务器校验门店房间、启用来源和 `.test` / `.example` 网址。导入只保存链接。导出按当前 PMS 域名生成测试链接占位符。日历订阅与定时同步待接入。Traveloka 使用 iCal 测试流程入口。
