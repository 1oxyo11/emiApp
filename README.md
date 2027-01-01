# 轻舟（emiApp）· 基于大模型的智能陪伴系统

面向大学生的端云协同情绪陪伴与安全守护系统，第二十届全国大学生软件创新大赛「AI+健康」赛题项目。

## 仓库结构

```
.
├── README.md
├── .gitignore
├── doc/                                  项目文档
│   ├── 基于大模型的智能陪伴系统-项目计划书.docx
│   ├── 技术清单.docx
│   ├── 职责清单.docx
│   ├── 软件创新大赛.md
│   └── 47dec17010848b70e5fba395bcda556e.jpg
├── server/                               服务端（Spring Boot 3.4 / JDK 21）
│   ├── README.md                         接口约定、本地运行与安全说明
│   ├── pom.xml
│   └── src/
│       ├── main/java/cn/emi/             Application / Mood / MoodApi
│       ├── main/resources/
│       │   ├── application.properties
│       │   └── db/
│       │       ├── migration/V1__core.sql   九张表 + RLS + HNSW 迁移
│       │       └── runtime-grants.sql       运行时受限角色授权
│       └── test/java/cn/emi/             MoodApiTest / MoodChecks
├── validation/                           B01–B04 验证脚手架（Node + Docker）
│   ├── README.md                         任务表、实测记录与复现步骤
│   ├── compose.yaml                      pgvector 0.8.0-pg17 + Flyway 11.3.4
│   ├── lab.mjs                           B01 数据库实验（迁移/隔离/向量/恢复）
│   ├── seed.sql / probe.sql / constraints.sql
│   ├── trace.mjs                         B02 端云链路时延统计
│   ├── metrics.mjs                       B03 问卷/抽取/风险盲测统计
│   └── *.test.mjs                        对应工具的单元测试
└── .github/workflows/b05-check.yml       B05 后端检查（feat/b05-mood-api 分支）
```

## 文档说明

| 文件 | 说明 |
|---|---|
| `doc/基于大模型的智能陪伴系统-项目计划书.docx` | 区域赛初赛项目计划书（项目概述 / 技术方案 / 项目计划 / 伦理合规） |
| `doc/技术清单.docx` | 分层技术选型：Android 原生 Kotlin + Compose、React Web 周报页、Spring Boot 3、PostgreSQL 17 + pgvector 0.8、大模型与语音 |
| `doc/职责清单.docx` | 两人团队分工矩阵、阶段检查点、协作与单点备份机制 |
| `doc/软件创新大赛.md` | 备忘 |
| `doc/47dec17010848b70e5fba395bcda556e.jpg` | 大赛通知扫描件 |

## 技术栈（概要）

- 客户端：Android 原生，Kotlin + Jetpack Compose（尚未开始）
- Web 周报页：React + Vite + TypeScript（尚未开始）
- 服务端：Spring Boot 3.4.13（JDK 21）、Spring Security OAuth2 Resource Server（JWT）、Spring JDBC、Flyway
- 数据：PostgreSQL 17 + pgvector 0.8（`vector(1024)`、HNSW、pg_trgm、行级安全 RLS）、Redis 7（规划中）
- AI：国产大模型 API、流式 ASR / TTS、bge-m3 embedding（尚未接入）

## 服务端实现（`server/`，B05 第一版）

已实现**情绪自评**相关接口，面向 Android 联调；尚未接入真实身份服务、聊天模型和生成式周报，仅使用合成数据。

| 接口 | 说明 |
|---|---|
| `GET /health` | 进程存活返回 `UP`，无需鉴权 |
| `PUT /api/v1/consents/emotion` | 用户明确同意后建立授权，首次调用创建用户，重复授权返回 204 |
| `DELETE /api/v1/consents/emotion` | 撤销授权，204；撤销后停止读取和新增，旧数据保留 |
| `POST /api/v1/check-ins` | 提交情绪打卡 `{"rating":4,"tags":["CALM","HAPPY"]}`，201 返回 id、energy、tags、UTC createdAt |
| `GET /api/v1/check-ins?from=&until=` | 按时间升序查询，左闭右开，最多 31 天 |
| `DELETE /api/v1/check-ins/{id}` | 删除本人记录，204；不存在或归他人返回 404 |
| `GET /api/v1/weekly?start=` | 从周一开始返回 7 天 `days`（count、meanEnergy），按 Asia/Shanghai 划分自然日 |

实现要点：

- 除 `/health` 外均需 `Authorization: Bearer <JWT>`，`aud` 含 `emi-app`，`sub` 为稳定 UUID；无凭证 401、未授权数据 403、参数错误 400；
- 每次事务由服务端按认证主体执行 `SELECT set_config('app.user_id', ?, true)`，配合 RLS 隔离数据，客户端不能传入其他用户 ID；
- 评分 1–5 线性映射为 0/25/50/75/100，仅统计自评，不做临床判断；
- 运行时使用受限角色 `emi_runtime`（非表所有者、非超级用户、无 BYPASSRLS），由 `runtime-grants.sql` 授权；
- 默认仅监听 `127.0.0.1:8080`，配置项通过环境变量 `DB_URL`、`DB_USER`、`DB_PASSWORD`、`JWT_ISSUER`、`JWT_JWKS_URI` 注入。

数据库迁移 `V1__core.sql` 建立九张表：`users`、`consents`、`conversations`、`messages`、`memories`、`emotion_records`、`risk_events`、`weekly_reports`、`audit_logs`；`memories.embedding` 上建 HNSW 余弦索引 `memory_cosine`，`keywords` 上建 `pg_trgm` GIN 索引。

本地验证与运行：

```bash
mvn -B -f server/pom.xml verify     # Testcontainers 启动临时 pgvector PG17，MockMvc 注入模拟认证主体
mvn -f server/pom.xml spring-boot:run
```

## 验证脚手架（`validation/`，B01–B04）

| 工具 | 用途 |
|---|---|
| `lab.mjs` | B01 数据库实验：Flyway 迁移重复执行与校验、九张表 RLS、批量写入、重建 HNSW、Top5 P95 计时、跨用户读写隔离、`pg_dump` 备份恢复到另一库并比对摘要、级联删除；默认 1,000 条合成向量，`--full` 为 10 万条 |
| `trace.mjs` | B02 端云链路时延：读取设备单调时钟事件（stop/asr/token/audio/end），按 campus/hotspot 输出识别、首字、首音、整句的 P50/P95/最大值 |
| `metrics.mjs` | B03 统计：问卷单选分布、100 条记忆抽取 JSON 解析成功率、120 条风险盲测的高危召回与误报 |

复现方式：

```bash
node --test validation/*.test.mjs
node validation/lab.mjs                 # 1,000 条小样本
node validation/lab.mjs --full          # 100,000 条全量，约 1 分钟
node validation/trace.mjs trace.jsonl
node validation/metrics.mjs survey survey.json
```

## 验证记录（2027-01-01）

| 项目 | 结果 |
|---|---|
| `validation/*.test.mjs` | 12 项通过，0 项失败（含 SQL 文本契约检查） |
| B01 小样本（1,000 条） | 迁移、隔离、备份恢复、级联删除 PASS；恢复库 Top5 P95 0.42 ms |
| B01 全量（100,000 条 / 10 个合成用户 / 1024 维） | 批量写入 5.42 s、首次建 HNSW 47.39 s、恢复前 Top5 P95 **9.26 ms**、恢复后 **12.95 ms**，均低于 50 ms 门槛 |
| B02 语音链路 | 工具与协议已就绪，待真机采样（campus / hotspot 各 ≥30 次） |
| B03 调研 | 统计工具已就绪，未收到真实问卷与访谈数据 |

限制说明：B01 数据来自受控执行计划与串行查询，不代表默认计划、50 并发或端到端延迟；Top5 条数不等于近邻准确率；全程使用合成数据，未调用真实模型、未采集个人信息。

## 状态

- 2027-01-01：完成初赛文档（项目计划书、技术清单、职责清单）。
- 2027-01-01：B01 数据库验证通过（含 10 万条向量实测）；B02/B03 工具就绪待真实数据。
- 2027-01-01：B05 情绪自评 API（授权、打卡、周统计）与集成测试已合并，AI 辅助生成、待团队复核；Android 客户端与 Web 周报页尚未开始。
- 未合并分支：`feat/field-validation`。
