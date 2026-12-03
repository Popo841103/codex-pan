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

当前试运行报告没有可用于确认 OTA 连接、酒店账号、房型与价格计划映射或 OTA 连接历史的数据。这些明细显示「暂无数据」。门店管理员可从详情打开 Nobeds 同步。正式写入同步尚未启用。原手工订单来源、内部网站预订准备检查和 OTA 客人聊天入口仍在渠道页。

「渠道 → 预订引擎」按门店维护站点、起始价、上架计划、税费、SEO 纯文本、划线价和网页预览。配置仅保存在当前账号与门店对应的浏览器草稿。在线支付显示未连接。

「渠道 → iCal」可维护测试导入与导出链接。先到「设置 → 房间设置 → 内部渠道与人工来源」保存并启用如 Traveloka 的来源，再选择客房和测试日历网址（例如 `https://calendar.example/room.ics`）。导出生成当前 PMS 域名下的测试链接。链接管理仅修改浏览器草稿。每小时同步和日历订阅属于后续功能。Traveloka 使用 iCal 测试流程入口。
