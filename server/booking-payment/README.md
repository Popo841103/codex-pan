# Airwallex 后端草稿

本目录不会随官网工作流发布。仅在独立审批后由服务器维护人员手动安装。当前两个开关均默认关闭，未设置、字符串或数字都不能开启。已签发的链接不受开关控制，关闭时须另外核查并停用仍有效的链接。已付款回调不受开关影响。

## 安装前

- 在具备 PHP 8.1+ CLI 和 Node 的隔离环境运行以下检查。CLI 测试仅在随机临时目录使用虚构订单和模拟 HTTP、邮件函数。
- 核对 MYR 价格、供货、配送与税费处理、适用的酒类销售与年龄核验要求、商户权限和退款流程。页面每次直接购买一种规格，数量 1–999。只收商品标价，不收运费，不锁库存。商品订单由客人到店自取，周二至周四、周日 8:45–21:00，周五、周六 8:45–22:00，周一休息，地址与时间写在付款页说明和官网 #pickup 区块；咖啡可由员工手动叫 Lalamove，运费按实价由客人先付；啤酒类只限自取，确认酒牌和送货时的年龄核对后再改 isDeliverable() 和 beer.html。含酒精商品须由买家勾选年满 21 岁，网页与 payment.php 都会检查（age_confirmed=1）；咖啡和无酒精汽水 beer-37 除外。先发布网页，再装后端。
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
3. 在服务器原有配置中明确设置下列布尔值。以一个版本安装 payment.php、notifications.php、mailer.php、catalogue.json、catalogue-names.json、pay.php、webhook.php、confirm.php，先更新后端再发布对应静态文件。无需安装生成脚本或测试。回滚时先阻断创建链接，保留收款通知与订单，避免恢复到未设住宿开关的入口。

```php
$stayPaymentsOpen = false;
$shopPaymentsOpen = false;
```

4. 经商品收款批准且完成验证后，仅将 $shopPaymentsOpen 改为 true。住宿另行审批，须重新确认价格、日期、房态与预订流程并更新禁用的前端表单后，才能考虑开启 $stayPaymentsOpen。前端开关无法代替服务端拒绝。
5. 商品目录以分为单位。价格变更必须运行 node server/booking-payment/catalogue.cjs 重新生成并复核，配套更新服务端快照与网页。切换期间关闭商品收款，避免旧页面和快照不一致。

## 回调及核对

主事件 payment_link.paid 须有 reference、id、amount 和 currency。payment_intent.succeeded 仅在带有本站 reference 或 metadata.order_ref 时按已存链接查询并核对成功意向 ID。仅有意向 ID 的通知直接忽略，不遍历订单。须确保主事件已订阅并验证实际字段。验签使用毫秒时间戳，允许五分钟时差。无关事件验签后返回 200，不保存正文。

confirm.php 仅读取已核验回调写入的状态，不显示住客资料、旧付款链接，也不主动更改订单。商品订单以 COHUB-SHOP- 开头，团队按订单号在 Airwallex 核对买家联系方式。商品邮件只发团队。住宿兼容旧编号并向住客发送收款回执。

## 付款通知

付款核验后，webhook.php 用发信邮箱（默认 Gmail，加密 SMTP）给团队发中文邮件，列出商品、数量、金额、时间、订单号，以及从 Airwallex 查到的客人姓名、电话、邮箱。服务器不需要发信程序。

- 先保存已付款状态，再发信。发信失败时回调返回 503，Airwallex 会在约三天内重复投递，成功后写入 notified_at，不再重发。个别情况下（邮箱已收信但回应超时）可能收到两封。
- 三天内仍未恢复：修好邮箱后，在 Airwallex 的 Settings > Developer > Events 选中该事件点 Re-trigger（限 30 天内）。没有 notified_at 的已付款订单会补发。
- 查不到客人联系方式时照常发信，并提示到 Airwallex 查看。
- 错误日志只写错误代码和订单号，不写收件人、正文或密码。
- 发信邮箱和应用专用密码保存在网站目录以外的 /etc/cohub/notify.php，只有 root 可写、网站账户可读。不要放进 config.php、仓库或聊天。

### 安装

前提：发信 Gmail 已开启两步验证并生成应用专用密码；Airwallex 的回调订阅包含 payment_link.paid（建议同时订阅 payment_intent.succeeded）。在服务器上以 root 执行，须完整克隆，不能用 --depth：

```sh
WORK=$(mktemp -d)
git clone -b cohub-website https://github.com/Popo841103/codex-pan.git "$WORK/site"
bash "$WORK/site/server/booking-payment/install-notify.sh"
rm -rf "$WORK"
```

脚本会提示输入邮箱和密码（密码不显示），先发一封测试邮件，成功后才备份并替换文件。线上文件与仓库记录不同，或测试邮件失败，都会停止且不改动线上文件。它不读写订单，也不修改 config.php。
