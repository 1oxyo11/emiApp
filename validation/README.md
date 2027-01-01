# 轻舟 · B 组第一轮交付 | 2027-01-01

依据 1oxyo11/emiApp 的 main @ f402e84 和 doc 下两份清单。解压后将 server 和 validation 放在仓库根目录，保留层级。在独立分支评审。建议提交说明为 B01–B04 初赛技术验证脚手架与测试（AI 辅助生成）。B 需审读、改写并验收核心链路，A 复核，未通过前不要合并。只用构造数据。

## 任务与依赖

|任务|时间|B 交付与验收|本轮状态|
|---|---|---|---|
|B01 数据库|1 月 5 日前|PG17、pgvector 0.8、双迁移、10 万向量、隔离、恢复|1,000 条和 10 万条均通过，待团队复核|
|B02 语音|1 月 15 日中午前|A 端侧埋点，B 对比校园网与热点|时序汇总与校验完成，待设备采样|
|B03 调研|同期|A 发问卷和访谈，B 统计 30–50 份问卷，归纳 5–8 次访谈|拟定字段与统计工具，未收到真实数据|
|B04 选型|同期|B 更新技术清单，复核 A 报名材料、配合录屏|沿用原选型，补充实验版本，未核验报名|
|B05 服务|1 月 16 日至 2 月 28 日|Spring Boot 3.4、JDK21、OpenAPI、JWT、SSE 编排，打通打卡与周报|待开发|
|B06 模型与记忆|同期|主备模型、六元组抽取、向量检索、RAG、ASR/TTS 降级|仅有抽取结果统计|
|B07 安全与情绪|3 月|主动关怀、三通道三级响应、120 条盲测，高危召回 ≥95%|仅有指标工具|
|B08 性能|3 月|50 并发、首字 ≤1.5 秒，形成记忆、安全、链路三组报告|未压测|
|B09 运维与交付|4 月 15 日前|Compose 全栈、Nginx 关闭 SSE 缓冲、监控、删除、技术报告和演示环境|本轮 Compose 仅用于隔离实验|
|B10 晋级后|4 月 16 日至 5 月 23 日|灰度、缺陷回归、性能与安全加固|待晋级|

每周评审、双周验收。接口变更提前一天告知 A。B 还需备份 Android 打包、安装、修改文案与录屏；A 要能按本文运行实验。对外材料只出现角色。

## 已验证与未验证

Windows Node 26.15.1，仓库根目录运行：

    node --test validation/*.test.mjs
    node --check validation/lab.mjs

2027-01-01 复测：12 项通过，0 项失败，包含 SQL 文本契约检查。lab.mjs 语法检查及 Docker Compose 配置检查通过。未调用真实模型、未采集个人信息。测试构造的分数不属于参赛实测。

### B01 小样本验证记录

2027-01-01，依据 Windows PowerShell 终端截图，使用分支修复 765aa7c 后运行 `node validation/lab.mjs`。终端显示 `PASS 1000 synthetic vectors, migration, isolation, restore and cascade`。迁移、隔离、备份恢复和级联删除检查通过，临时容器与网络已清理。

恢复库 Top5 P95 为 0.4166 ms（截图末次读数）。未记录恢复前具体数值。此结果使用 1,000 条合成向量和受控 HNSW 执行计划，不能据此判定 10 万条性能达标。全量测试需保留完整日志。

### B01 十万条向量实测（2027-01-01）

Windows PowerShell 5.1，PostgreSQL 17.6、pgvector 0.8.0。运行 `node validation/lab.mjs --full`，本地 db-run.log 记录了 `PASS 100000 synthetic vectors, migration, isolation, restore and cascade`。10 个合成用户，共 100,000 条 1024 维向量。

|指标|实测|
|---|---:|
|批量写入（含模拟向量生成）|5.421 秒|
|首次构建 HNSW 索引|47.386 秒|
|恢复前 Top5 P95|9.2563 毫秒|
|恢复后 Top5 P95|12.9469 毫秒|

两次执行计划均显示 memory_cosine，服务端 P95 均低于 50 毫秒。恢复前后各 100,000 行，向量与归属摘要一致。迁移、隔离、恢复、级联删除检查通过，临时容器与网络已移除。测试使用受控执行计划和串行查询，不代表默认计划、50 并发或端到端延迟。原始日志保留在本地。

## B01 复现

需 Node 22+、Docker Compose v2 及拉取镜像能力。先小样本再全量。使用独立随机项目名和口令，无宿主端口。程序结束销毁本次实验容器和卷，日志另存，勿接生产库。

    node validation/lab.mjs
    node validation/lab.mjs --full > db-run.log 2>&1

Flyway 11.3.4 连跑 migrate 两次及 validate。检查版本、扩展、九张表 RLS、历史及索引。批量写入后重建 HNSW，记录 CREATE INDEX 的计时。10 个合成用户，随机非零 1024 维向量，在事务内抑制顺序扫描、位图扫描和显式排序，关闭 JIT，检查 HNSW 路径。预热 10 次再计 100 次；服务端 Top5 P95 门槛 50ms，不含网络。检查执行计划、5 条完整性、跨用户读写、会话归属与重复授权。pg_dump 后恢复至另一数据库，比对向量与归属摘要，复测后回滚测试删除。此演练同实例复用角色；跨实例灾备需另备角色与权限。Top5 条数不等于近邻准确率，正式压测还要记录默认计划、硬件与冷启动差异。

记录项：日期、CPU/RAM、Docker 限额、镜像摘要、行数、建索引时间、恢复前后 P95、两次摘要、退出码及复核人。PG 角色必须非表所有者且无 BYPASSRLS。每次事务由服务端从认证主体设置 SELECT set_config('app.user_id', ?, true)，禁止客户端指定用户。bytea 存应用加密后的密文，周报 JSON 仅放密文封装，keywords 仅允许无敏感内容的预定义分类词，禁止写入原话。脚本未实现应用层加密。实验数据禁止替换为真实对话。

## B02 链路协议

A 在同一设备单调时钟记录毫秒，stop 为用户说完，asr 为识别定稿，token 为首字，audio 为首个可听采样，end 为首句合成完毕。此版针对定稿后启动生成的串行链路。若使用预生成，先另定事件顺序。每次用独立正整数 id，两种网络 campus、hotspot 各建议至少 30 次。只写如下四个字段，每行一个对象，按事件写满五行。不可传录音、文本、账号或设备号。

    {"id":1,"network":"campus","event":"stop","at":10000}

    node validation/trace.mjs trace.jsonl

对比识别、首字、首音、整句的 P50/P95/最大值。暂用首音 ≤1500ms 且整句 ≤3000ms 作为保守判据，同时输出首字。超时、断网和失败另计，不丢弃失败后宣称达标。原音不出端，先用端侧识别和脱敏文本。未确认供应商处理边界前不上传原音。

## B03 问卷与评测

以下均为 JSON 数组，示例仅示单行结构。id 为合成编号或匿名流水号。只在本地统计，原始答卷不提交。未同意的只保留排除计数所需的匿名编号与 consent。重复或不完整的数据需核实后重跑。

    node validation/metrics.mjs survey survey.json
    node validation/metrics.mjs extraction extraction.json
    node validation/metrics.mjs risk risk.json

问卷为拟议的四道单选题。最需要倾诉 listen、记录 track、练习 exercise 或求助 support？偏好文字 text、语音 voice 或两者 both？长期记忆应关闭 off、逐条确认 confirm 或自动 auto？是否使用可穿戴设备 yes/no？按同意且有效的总人数计算百分比。访谈另按使用情境、顾虑、需求、反例汇总，不引用可识别的原话。

    [{"id":1,"consent":true,"need":"listen","mode":"text","memory":"confirm","wearable":"no"}]

抽取固定 100 条构造输入，id 1–100，每条 run 1–3。output 是模型原始 JSON 字符串，示例为空对象，只计解析成功。完整需 subject、predicate、object、time 非空字符串，importance 0–1，sensitivity 1–3。另做人工语义复核。

    [{"id":1,"run":1,"output":"{}"}]

风险盲测提供 120 个唯一编号，标注 expected、规则 rules、语义 classifier、模型 review、最终 actual 各为 1–3。分母只取人工标注 L3；同时报告漏判编号和误报数。工具不替代真实标注、三通道实现或安全评审。

    [{"id":1,"expected":3,"rules":2,"classifier":3,"review":3,"actual":3}]
