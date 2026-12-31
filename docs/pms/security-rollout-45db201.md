# JOVIAN PMS 访问控制与上线核对

适用分支 `jovian-pms-test`，基于 `45db201`。本次不迁移业务记录、不重置账号、不更改发布流程。配置只由主机管理员在服务端设置，重启后生效。密钥、验证码、账号清单均不得提交到仓库或发送到聊天中。

## 默认生效

- 直接重置密码、变更全局角色、停用和调整物业归属，要求操作者是账号管理员，并在目标全部现有及新增物业拥有管理员身份和成员管理权限。成功重置使全部旧会话失效。此次选择共同管理员方案，未新增邮件重置通道。
- 逐店分配角色、清除覆盖角色恢复默认、编辑角色和追加单项权限，均按目标物业当前授权判断。不得授予操作者不具备的权限。部分物业越权时整个请求被拒绝。
- 公开试用注册默认关闭。仅 `PMS_PUBLIC_SIGNUP_ENABLED=true` 开放。关闭时 GET 和 POST /signup 均返回 403。新密码至少 10 个字符，已有密码仍可登录。过期恢复配置已置空，保留 JSON 文件用于现有更新程序。
- 限次按可信来源区分，登录再按用户名细分。必须核对本机反代覆盖 `X-Real-IP` 为 `$remote_addr`，并设置 `PMS_PUBLIC_ORIGIN`。应用仅采信从回环地址到达的单个有效 IP，其他情况使用连接来源。部署更新不重写活动代理。

## 需要单独配置

- 运营汇总必须指定唯一的 `p`。过渡期仅允许未配置 `READONLY_OPS_TOKEN` 时读取 `p=01`。中枢服务端准备好以后，使用独立随机令牌与 `Authorization: Bearer`，服务端 `READONLY_OPS_PROPERTY_ID` 仅对应一个物业，默认为 01。令牌不得放入公开网页或 URL。缺少 p 返回 400，启用后缺令牌返回 401，令牌越店返回 403。
- 账本导出使用 `PMS_FINANCE_API_KEYS` 的 JSON 对象，键为物业 ID，值为各店不同的随机密钥。不能与运营令牌复用。未设置映射时只支持旧密钥 `PMS_FINANCE_API_KEY` 和 `PMS_FINANCE_PROPERTY_ID` 配对。仅有旧全局密钥时，导出会暂停。错误映射及重复密钥会禁用导出。
- 两步验证按 [RFC 6238](https://www.rfc-editor.org/rfc/rfc6238) 采用 TOTP、SHA-1、6 位、30 秒，容许前后各一时间步。启用前由主机管理员通过安全渠道为每位管理员单独配对验证器，校对主机时钟，保留受控的运维恢复途径。服务端 `PMS_ADMIN_TOTP_KEYS` 为不可变用户 ID 到独立 20 字节随机密钥的 JSON 映射，值编码为 32 个大写 Base32 字符，无空格或填充。请勿使用测试向量作为密钥。
- 未配置两步验证时沿用原登录流程。设置非空映射后全局管理员及门店管理员必须验证，配置错误、重复或缺少对应管理员密钥均拒绝管理员登录，已指定密钥的其他账号同样需要验证。新管理员、角色提升及密钥轮换前应先核实配置。已登录的密码单因素会话无法作为两步验证会话使用，轮换密钥会使旧验证失效。新增两张仅用于验证码重放保护和会话验证的表。
- 上述环境值不能从网页标识推断。公网检查仅核对健康页、注册页及静态资源。禁止用真实账号尝试错误密码、对真实账本或门店数据发起测试。

## 验证

在仓库根目录使用 Node ≥24 和 Python 3。

```sh
cd pms
node --test
cd ..
python -m unittest discover -s pms/test -p 'test_*.py'
node pms/verification/dom-login-mfa.mjs /path/to/jsdom/lib/api.js
node pms/verification/dom-team-access.mjs /path/to/jsdom/lib/api.js
node pms/verification/dom-trial-signup.mjs /path/to/jsdom/lib/api.js
```

如需核对跨物业账号数，由有数据库只读权限的运维人员在服务端执行以下聚合查询。只返回数字，包含停用账号，不包含任何身份信息。

```sql
SELECT COUNT(*) FROM (
  SELECT user_id FROM user_properties
  GROUP BY user_id HAVING COUNT(DISTINCT property_id) > 1
);
```
