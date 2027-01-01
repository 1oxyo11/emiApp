# B05 · 情绪自评 API

基于 B01–B04 已验证的 V1 表结构。面向 Android 联调的第一版，尚未接入真实身份服务、聊天模型和生成式周报。只用合成数据。提交由 AI 辅助生成，B 审读验收，A 复核后合并。

## 验证

在仓库根目录使用 JDK 21、Maven 3.9 和运行中的 Docker Desktop：

    mvn -B -f server/pom.xml verify

首次运行需联网拉取依赖和容器。测试使用临时 pgvector PostgreSQL 17、Flyway V1 和非管理员角色，单连接池交替访问两位模拟用户。MockMvc 注入模拟认证主体，不验证外部签名服务。无需配置真实账号。

## 接口约定

除 GET /health（进程存活返回 UP）外均需 Authorization: Bearer <JWT>。令牌由受信任的单一签发方签发，aud 包含 emi-app，sub 为稳定 UUID。应用按事务设置 app.user_id，客户端不可传入其他用户 ID。无凭证 401，未授权情绪数据 403，参数错误 400。

|请求|结果|
|---|---|
|PUT /api/v1/consents/emotion|用户明确同意后调用，首次建立用户，重复授权返回 204|
|DELETE /api/v1/consents/emotion|204，撤销后停止读取和新增，旧数据仍保留|
|POST /api/v1/check-ins|201，返回 id、energy、tags 和 UTC createdAt|
|GET /api/v1/check-ins?from=2027-01-01&until=2027-01-08|按时间升序，左闭右开，最多 31 天|
|DELETE /api/v1/check-ins/{id}|204，撤权后仍可删除；记录不存在或归他人返回 404|
|GET /api/v1/weekly?start=2026-12-28|从周一开始，返回 start、count 和 7 个日期项 days|

打卡请求示例为 `{"rating":4,"tags":["CALM","HAPPY"]}`。标签可选 HAPPY、CALM、ANXIOUS、SAD、TIRED、ANGRY，至少一个。暂定 1–5 分线性映射为 0、25、50、75、100。按 Asia/Shanghai 划分自然日，允许一天多次记录，每日 meanEnergy 取算术平均，空日为 null。仅统计自评，不做临床判断。

## 本地服务配置

迁移账号独立运行 Flyway 的 src/main/resources/db/migration。另建无继承提权、非表所有者、非超级用户且无 BYPASSRLS 的专用登录角色 emi_runtime，再由迁移账号执行 src/main/resources/db/runtime-grants.sql。应用不使用管理员凭据。设置环境变量 DB_URL（PostgreSQL JDBC URL）、DB_USER（emi_runtime）、DB_PASSWORD、JWT_ISSUER、JWT_JWKS_URI（签发方 HTTPS 公钥集）。禁止将密钥、令牌、用户数据提交到仓库。

    mvn -f server/pom.xml spring-boot:run

默认仅监听 127.0.0.1:8080。发布前需完成真实令牌联调、TLS、敏感信息保护、限流和审计复核。
