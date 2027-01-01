# 轻舟（emiApp）· 基于大模型的智能陪伴系统

面向大学生的端云协同情绪陪伴与安全守护系统，第二十届全国大学生软件创新大赛「AI+健康」赛题项目。

## 当前进度

截至 2027 年 1 月 1 日，服务端已支持情绪数据授权与撤回、打卡、历史查询、删除和按周统计。周统计仅汇总用户自评，空白日期不填零。产品定位为非医疗辅助工具。

| 模块 | 已完成 | 尚待验证或开发 |
|---|---|---|
| [服务端](server/README.md) | Spring Boot 3.4.13 构建成功，3 项测试通过 | 真实身份服务、移动端联调、并发压测 |
| [数据库](validation/README.md) | PostgreSQL 17.6、pgvector 0.8.0，九张核心表，迁移、隔离、备份恢复和级联删除验证通过 | 默认查询计划及并发场景下的性能 |
| [调研与语音工具](validation/field/README.md) | 匿名问卷、访谈编码、统计报告、语音计时工具；Node.js 测试共 28 项通过 | 30–50 份问卷、5–8 人访谈、校园网与手机热点实测 |
| [Android 语音测试工程](validation/field/android/) | Kotlin 端侧识别、离线固定回复、语音合成与计时源码 | 由客户端同伴配置 SDK、编译 APK 并在真机上验证 |

正式 Android 客户端、React 周报页、长期记忆检索与生成式对话仍在规划或开发中。当前语音测试工程仅用于验证固定场景。

### 数据库实测

10 万条 1024 维合成向量，写入耗时 5.421 秒，首次构建 HNSW 索引耗时 47.386 秒。Top5 查询 P95 在恢复前为 **9.26 ms**，恢复后为 **12.95 ms**，均低于 50 ms 目标。两次数据摘要一致。测试采用受控执行计划和串行查询，仅衡量数据库端延迟。详见[验证记录与复现步骤](validation/README.md)。

## 快速验证

在仓库根目录运行。需要 JDK 21、Maven 3.9、Node.js 24 或 26 和已启动的 Docker Desktop。首次运行需要联网下载依赖与镜像。**后端和数据验证无需 Android SDK。**

```powershell
# 后端测试与打包，使用临时 PostgreSQL 容器和模拟认证身份
mvn -B -f server/pom.xml verify

# 统计、语音协议、数据导入和迁移脚本静态检查
node --test validation/*.test.mjs validation/field/*.test.mjs

# 数据库小样本验证，成功后按需运行十万条全量验证
node validation/lab.mjs
node validation/lab.mjs --full
```

全量验证以 `PASS 100000` 为成功标记。备份恢复和重建索引期间可能暂时没有输出。脚本结束后清理本轮实验容器和数据卷，仅用于合成数据。

## 协作入口

- **客户端同伴**：先读[接口与鉴权约定](server/README.md)，再用 Android Studio 打开 [validation/field/android](validation/field/android/)。工程使用 SDK 35、Gradle 8.9，测试机要求 Android 12 及以上。先验证离线中文识别和播报，再做[双网测试](validation/field/README.md)。固定回复不计入真实模型延迟。
- **调研人员**：现场填写可打开 [form.html](validation/field/form.html)，线上收集可用[问卷导入文本](validation/field/问卷导入.txt)。按[采集说明](validation/field/README.md)整理数据，原始答卷、设备日志和密钥不得提交到仓库。
- **复核人员**：按[初赛复核清单](validation/field/acceptance.md)区分实测结果、原型演示和待办项。AI 辅助生成的代码须由主责人审读并由另一人复核后合并。

## 文档说明

| 文件 | 说明 |
|---|---|
| `doc/基于大模型的智能陪伴系统-项目计划书.docx` | 区域赛初赛项目计划书（项目概述 / 技术方案 / 项目计划 / 伦理合规） |
| `doc/技术清单.docx` | 分层技术选型：Android 原生 Kotlin + Compose、React Web 周报页、Spring Boot 3、PostgreSQL 17 + pgvector 0.8、大模型与语音 |
| `doc/职责清单.docx` | 两人团队分工矩阵、阶段检查点、协作与单点备份机制 |
| `doc/软件创新大赛.md` | 备忘 |
| `doc/47dec17010848b70e5fba395bcda556e.jpg` | 大赛通知扫描件 |
