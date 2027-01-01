# Nobeds 对接说明（2026-12-02 实测）

## 2026-12-29 · 入站重复订单和只读差异（本机候选）

本节记录本地适配器的防误写行为。未调用真实服务，未确认正式供应商契约。

1. 原始订单按门店隔离。内部订单号仍是来源自己的标识，不能代替 OTA 渠道号。在旧系统、手工单和新渠道记录间交叉核对渠道和完整编号。已知不同渠道、不同门店可独立使用同号，未知渠道同号需复核。改号报文、重复服务商号或模糊取消不会自动覆盖既有住宿。未知状态在问题摘要核对，只有符合差异条件的记录才有比对明细。
2. `GET /api/nobeds/order-reviews` 为 JOVIAN 内部查询。参数 `propertyId`、`epoch`，可选 `offset` 和精确数字 `orderId`。每次重新校验门店管理员。每页 10 条，顺序按本次报告。保留原摘要上限，最新明细单独用 `nobeds_order_review` 存储，每条最多列 50 个本地住宿，显示实际匹配数。多房不自动拆分或指派退款。
3. 订单报告代次 `orders_epoch` 区分同秒请求，`orders_map_epoch` 识别映射变更后再改回。开始和落库前复核配置、映射、权限及适用的登录会话。旧的启用和手动运行请求带 `expectedEpoch`，过期需刷新，停用仍允许。过期查询返回 409，撤权拒绝。旧摘要无明细时不从截断列表推算全部记录。
4. 刷新报告仅替换本地派生明细。查询接口不访问外部服务，房费仅由完整逐夜价或既有统一价计算。新旧订单同号但房费不同不自动计收，申请取消不等于取消确认。需要运营方先在授权来源核清真实归属。没有为缺号订单拼接姓名或联系方式。

## 2026-12-29 本地候选与实测边界

下文的历史供应商资料、价格和连接说明不代表三家酒店已有有效订阅、房源对应关系或切换权限。本轮仅检查本地代码及合成数据。未请求供应商接口，没有推送、导入或发送真实消息。文中试算和启用都指既有适配器。

- 试算在内存读取门店快照，无需解密账号，落库范围为门店试算报告。推送字段仍只有 `room_id/date/price/available/min_stay`。没有编造禁到、禁离、最长入住或分渠道价格字段。无效限制拦截房源放量，明确的停售日期仍可作为零库存候选。缺价日期不能假设已有渠道库存为零。外部房源数、合同分配量、渠道独立覆盖价和实际可售回读尚未核实。
- 对独立、固定房间核对占用时间窗口。混合宿舍、多人间、组合房和浮动排房走现有规划器。按默认入住与退房时刻核算最少入住晚数，最多连续 31 晚。不能核算时按零并提示。覆盖最短入住不保证任意更长住宿有连续同房，也不保证多个渠道在同一瞬间的库存一致。
- 在原表增量加入配置 `mapping_pending/push_epoch` 与回执 `push_epoch/pending`。回执按店、房源、日期和配置版本生效。保留旧记录。旧版启用标记且版本为 0 时不会自行触发重发。试算通过后仍要管理员明确开启。进程内同店运行互斥，状态改变则停止发新请求，不能撤回已发请求。未测试多实例并发。模拟回执只认可明确的 ok 或 JSON 布尔成功且无报错。真实回执格式和回读需授权实测。请求异常、无效成功页或中途断开不更新为已确认。
- 账号替换后原映射仅供参考。需要用最新账号检查结果复核，旧响应不能写到新账号的自动收件、导入或房价报告中。此项不涵盖独立服务器文件配置的手动消息路径。明细只显示受控的原因和房源、日期，最多 20 条，金额变动最多 10 个示例。总数独立计算。
- 开启同步前检查现有配置、旧站停售、渠道原始房型与价格计划编号、跨来源旧单及差异处理人，逐店完成回读和回退演练。未完成时继续保留原来源接单。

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

渠道页通过 `GET /api/nobeds/channel-status` 读取本门店保存的只读报告，接口检查门店成员资格，不访问 Nobeds。保存凭据后显示「待试运行」。只有最近一次报告确认账号启用且全部读取检查通过，才显示「上次只读检查通过」。

试运行只对 Nobeds 的 `status`、`rentals` 和 `bookings` 发出 GET 请求。报告继续保留账号名称、启用状态、订阅期限、订单数量、日期范围和读取错误，并保存以下字段：

- `status.rentals[]` 中的 `roomId`、房源标题，以及 `integrations` 的 `airbnb`、`booking`、`expedia`、`agoda`、`hostelworld` 和 `trip` 状态。房源通过该编号与 `rentals[].room_id` 对应。
- Booking.com、Agoda、Expedia 和 Hostelworld 房源字段使用各自的渠道前缀，后缀为 `hotel_id`、`room_id`、`rate_id`、`check`、`errors`、`lastcheck`、`lasterror` 和 `lastsend`。
- Airbnb 使用 `listing_id`、`user_id`、`sync`、`instant`、`export`、`import`、`check`、`errors`、`lastcheck`、`lasterror` 和 `lastsend`，均带 `airbnb_` 前缀。
- Trip.com 使用 `trip_hotel_id`、`trip_room_id`、`trip_rate_id`、`trip_check`、`trip_errors` 和 `trip_lasterror`。演示接口未返回 `trip_lastsend`，如返回则保存。该接口未返回 `trip_lastcheck`。

映射编号仅保留安全整数，数字字符串统一转成整数。自由文本错误可能包含凭据或住客资料，报告只显示已隐藏敏感内容。渠道卡片分别显示已读到的连接状态和是否存在映射编号。详情显示对应 Nobeds 房源、OTA 编号及最近检查、错误和发送值。映射编号本身不能证明连接。旧报告需重新试运行才能显示新增字段。Expedia 字段仅存于报告。

Google Hotels 可在 Nobeds 后台查看，但当前只读 API 未提供 Google Hotels 连接或映射状态。JOVIAN 渠道页明确显示这个数据缺口。

Nobeds 卡片和详情继续显示本门店保存的只读检查结果。门店管理员可从详情打开 Nobeds 同步。原手工订单来源、内部网站预订准备检查和 OTA 客人聊天入口仍在渠道页。

「渠道 → 预订引擎」按门店维护站点、起始价、上架计划、税费、SEO 纯文本、划线价和网页预览。共享测试站通过 `GET /api/distribution-draft?propertyId=…` 读取草稿，通过同路径的 POST 保存。SQLite 在启动时添加 `distribution_drafts` 表，以当前登录账号 ID 和门店 ID 为联合主键。读写都检查当前门店成员资格，写入需要 `site_save` 权限和 CSRF 校验。保存时检查草稿版本；出现冲突时，重新打开工作区获取最新草稿。共享测试站从服务器读取，旧版浏览器草稿保留在原浏览器中。纯静态演示仍使用本地草稿。请只填写测试数据。在线支付显示未连接。

「渠道 → iCal」将测试导入和导出设置保存在同一份服务器草稿中。先到「设置 → 房间设置 → 内部渠道与人工来源」保存并启用如 Traveloka 的来源，再选择客房和 HTTPS 测试日历网址（例如 `https://calendar.example/room.ics`）。服务器校验门店房间、启用来源和 `.test` / `.example` 网址。导入只保存链接。导出按当前 PMS 域名生成测试链接占位符。日历订阅与定时同步待接入。Traveloka 使用 iCal 测试流程入口。

## OTA 客人聊天（2026-12-06）

- Nobeds 的消息接口只覆盖 **Booking.com 和 Airbnb** 的聊天（`GET/POST /api/messages/{token}`，参数 `rid` = Nobeds 订单号）。Agoda、Trip.com、Expedia 的聊天 Nobeds 不提供，仍在各自后台回复。
- 使用设置页保存的 Nobeds 令牌（服务器 `PMS_NOBEDS_CONFIG` 文件配置仍优先）。
- 服务端每 1 分钟（`NOBEDS_INBOX_MINUTES`；Nobeds 消息没有推送，只能轮询）：读 Nobeds 订单 → 按 OTA 订单号（`referral_order_id` = JOVIAN `channelOrderId`）或 Nobeds 订单号自动关联会话 → 对待入住、在住、离店 14 天内的会话拉新消息，进「客人消息」。只读。
- 从 JOVIAN 回复默认关闭；管理员在「设置 → Nobeds 同步」打开后，发送会经 Nobeds 进入客人的 Booking.com / Airbnb 聊天，发出后收不回。
- 前提：ISOLA 的 Booking.com / Airbnb 已改由 Nobeds 连接（同一 OTA 只能接一家渠道管理器）。在此之前收件结果为 0。

## Agoda / Trip.com 客人消息（邮件，2026-12-06）

- Nobeds 不提供这两家的聊天。两家都会把客人留言转发到门店邮箱；Agoda 在 YCS「联系人 → 订阅 → Customer Messages」设置收件邮箱，Trip.com 默认用订单里的转发邮箱收发。
- JOVIAN「设置 → Nobeds 同步」下方新增「Agoda / Trip.com 客人消息（邮件）」：填邮箱地址和密码（加密存库），默认 Hostinger（imap.hostinger.com / smtp.hostinger.com）。ISOLA 用 info@jovianhome.com。
- 服务端每分钟（`MAIL_INBOX_MINUTES`）用 IMAP 读新邮件（只读，不删除、不标已读），按邮件主题 / 正文里的 OTA 订单号匹配 `source` 为 agoda / tripcom 的订单，挂进「客人消息」会话；对不上的在报告里列出主题。
- 回复默认关闭；打开后用 SMTP 从这个邮箱发到平台转发地址（In-Reply-To 引用原邮件）。
- 没有第三方依赖：`server/mail-client.js` 是自带的极简 IMAP / SMTP 客户端。

## Nobeds 订单导入（2026-12-06）

- 「设置 → Nobeds 同步」→「OTA 订单导入」：先试运行读到 Nobeds 房源，再把每个房源对应到 JOVIAN 房型并保存；可以「试运行导入」（只看不写）；「打开自动导入」后每分钟（`NOBEDS_ORDERS_MINUTES`）拉一次。
- 拉取窗口：入住日期 今天−30 天 ～ 今天+365 天。每张 Nobeds 订单写成一条 `external_sync`（provider `nobeds`，订单号 `nb-<order_id>-1`），沿用镜像规则：日期、价格、客人、取消跟 Nobeds；前台已办的入住、收款、同房型换房不被覆盖；不指定房间。
- 过渡期去重：同一渠道 + 同一 OTA 订单号（`referral_order_id`）已经在 JOVIAN（SmartOrder 镜像或手工录入）就不再建单，报告列出。
- 房型满了：未入住的单放进订单盒子，报告列出订单号。
- 「转为本地订单」只处理 SmartOrder 镜像，不动 Nobeds 订单。
- Nobeds 的 OpenAPI 里房态房价写入（POST availability）只有 room_id、date、price、available、min_stay，没有分渠道价格字段：渠道加价 / 减价要在 Nobeds 后台按渠道设置。

## 房态房价推送到 Nobeds（2026-12-06）

- 「设置 → Nobeds 同步」→「房态房价推送」：选推哪个价格计划、推未来几天（默认 180），试运行看会推什么，再「打开自动推送」（需确认）。
- 每 5 分钟（`NOBEDS_PUSH_MINUTES`）按房源对应关系逐天计算：可售数（JOVIAN 库存规则，关房 / 当天 closed 为 0）、价格（该计划当天价格或默认价，元）、最少晚数；和上次成功推送的值比较，只 POST 变化的格子。失败的格子不记为已推，下次重推。
- 计算出错时按 0 可售推（宁可少卖，不超订）。
