# Airwallex 后端草稿

本目录不会随官网工作流发布。仅在独立审批后由服务器维护人员手动安装。当前两个开关均默认关闭，未设置、字符串或数字都不能开启。已签发的链接不受开关控制，关闭时须另外核查并停用仍有效的链接。已付款回调不受开关影响。

## 安装前

- 在具备 PHP 8.1+ CLI 和 Node 的隔离环境运行以下检查。CLI 测试仅在随机临时目录使用虚构订单和模拟 HTTP、邮件函数。
- 核对 MYR 价格、供货、配送与税费处理、适用的酒类销售与年龄核验要求、商户权限和退款流程。页面每次直接购买一种规格，数量 1–999。只收商品标价，不收运费，不锁库存。须先落实履约与联系买家的方式。
- 在批准的独立测试环境核实托管页收集联系电话、支付链接有效期和回调字段。确认本地订单与共享账户其他业务的事件隔离，确认邮件可达并建立失败对账流程。不要用真实付款验证草稿。

```sh
node server/booking-payment/catalogue.cjs --check
node tests/shop-offline.cjs
for file in server/booking-payment/*.php tests/booking-payment.php; do php -l "$file" || exit 1; done
php tests/booking-payment.php
```

## 经批准后的安装顺序

1. 备份现有后端，先在站点层限制直接访问内部文件。只允许公开访问 booking.html、pay.php、webhook.php 和 confirm.php。禁止 HTTP 访问订单目录及锁文件、临时文件、配置、凭据缓存、日志、目录 JSON 和内部 PHP。关闭生产 PHP 错误回显，对支付入口设置请求频率限制。
2. 在 /var/www/cohub/booking/ 保留原有服务器私有配置和数据。确认 orders/ 存在，仅 PHP 服务账户可写。配置须提供原有 airwallex_request 函数、MYR 币种、通知邮箱、验签密钥及住宿相关数组。不得将配置、订单或日志放入仓库。
3. 在服务器原有配置中明确设置下列布尔值。以一个版本安装 payment.php、notifications.php、catalogue.json、pay.php、webhook.php、confirm.php，先更新后端再发布对应静态文件。无需安装生成脚本或测试。回滚时先阻断创建链接，保留收款通知与订单，避免恢复到未设住宿开关的入口。

```php
$stayPaymentsOpen = false;
$shopPaymentsOpen = false;
```

4. 经商品收款批准且完成验证后，仅将 $shopPaymentsOpen 改为 true。住宿另行审批，须重新确认价格、日期、房态与预订流程并更新禁用的前端表单后，才能考虑开启 $stayPaymentsOpen。前端开关无法代替服务端拒绝。
5. 商品目录以分为单位。价格变更必须运行 node server/booking-payment/catalogue.cjs 重新生成并复核，配套更新服务端快照与网页。切换期间关闭商品收款，避免旧页面和快照不一致。

## 回调及核对

主事件 payment_link.paid 须有 reference、id、amount 和 currency。payment_intent.succeeded 仅在带有本站 reference 或 metadata.order_ref 时按已存链接查询并核对成功意向 ID。仅有意向 ID 的通知直接忽略，不遍历订单。须确保主事件已订阅并验证实际字段。验签使用毫秒时间戳，允许五分钟时差。无关事件验签后返回 200，不保存正文。

confirm.php 仅读取已核验回调写入的状态，不显示住客资料、旧付款链接，也不主动更改订单。商品订单以 COHUB-SHOP- 开头，团队按订单号在 Airwallex 核对买家联系方式。商品邮件只发团队。住宿兼容旧编号并向住客发送收款回执。重复回调不会重复发信，邮件投递失败须人工对账。
