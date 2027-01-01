# 轻舟（emiApp）· 基于大模型的智能陪伴系统

面向大学生的端云协同情绪陪伴与安全守护系统，第二十届全国大学生软件创新大赛「AI+健康」赛题项目。

## 仓库结构

```
.
├── README.md
├── .gitignore
└── doc/                                  项目文档
    ├── 基于大模型的智能陪伴系统-项目计划书.docx
    ├── 技术清单.docx
    ├── 职责清单.docx
    ├── 软件创新大赛.md
    └── 47dec17010848b70e5fba395bcda556e.jpg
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

- 客户端：Android 原生，Kotlin + Jetpack Compose
- Web 周报页：React + Vite + TypeScript
- 服务端：Spring Boot 3（JDK 21）
- 数据：PostgreSQL 17 + pgvector 0.8、Redis 7
- AI：国产大模型 API、流式 ASR / TTS、bge-m3 embedding

## 状态

- 2027-01-01：完成初赛文档（计划书、技术清单、职责清单），代码尚未开始。
