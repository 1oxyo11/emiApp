# 轻舟 · Web 前端（情绪自评与周报）

React 18 + TypeScript + Vite 的基础实现，只对接 `server/` 现有接口：情绪授权、打卡、本周记录、周报柱状图。

## 前端交接与验收

本阶段只做 React 网页交互及 API 联调。保留已有界面与样式，不增加 Android SDK、Kotlin 或设备要求。建议使用 Node.js 24 或 26。

| 层 | 文件 | 职责 |
|---|---|---|
| 页面 | src/App.tsx | 渲染、输入与连接设置 |
| 交互 | src/useMood.ts | 加载、授权、打卡、切周、删除、撤权、失败重试与过期响应处理 |
| 接口 | src/api/types.ts、client.ts、mock.ts | 实际请求与本地演示共用 EmiApi 契约 |

1. 本地演示同意授权，提交 1 分和 5 分两条打卡。同日均值应为 50，空白日为「—」。
2. 查看上一周、返回本周，检查记录与图表一致。删除前可以取消，确认后应刷新统计。
3. 撤回授权后清空页面，禁止新增和读取。服务端仍可按已知 ID 删除旧记录，页面不再展示旧记录。
4. 切换连接后不能显示上一身份的记录。真实模式需外部签发的测试 JWT，令牌仅在页面内存中保留。拒绝不安全的远程 HTTP 地址。默认走同源代理。
5. 测试 401、403、删除不存在记录、断网与重试。重试按钮只读取数据，不重复提交打卡。真实环境验收需另行记录，模拟测试不替代联调。

## 运行

```bash
cd web
npm ci
npm test           # Node 内置测试，模拟 HTTP 和本地存储
npm run dev        # http://localhost:5173，/api 代理到 127.0.0.1:8080
npm run build      # tsc --noEmit && vite build，产物在 web/dist
npm run preview    # 预览构建产物（同样代理 /api）
```

## 两种数据来源

顶栏「连接设置」可切换：

- **本地演示**（默认）：不依赖后端与令牌，数据存浏览器 `localStorage`（`emi.mock.v1`），规则与服务端一致（未授权 403、1–5 分映射 0/25/50/75/100、按 Asia/Shanghai 自然日聚合）。
- **真实后端**：填写接口地址（默认 `/api/v1`）与 Bearer Token（`sub` 为 UUID、`aud` 含 `emi-app`）。服务端尚未提供登录与令牌签发，令牌需由外部签发方获取后粘贴。

## 对应接口

| 页面动作 | 接口 |
|---|---|
| 同意授权 | `PUT /api/v1/consents/emotion` |
| 撤销授权 | `DELETE /api/v1/consents/emotion` |
| 提交打卡 | `POST /api/v1/check-ins` |
| 本周记录列表 | `GET /api/v1/check-ins?from=&until=` |
| 删除记录 | `DELETE /api/v1/check-ins/{id}` |
| 周报柱状图 | `GET /api/v1/weekly?start=` |

## 边界

- 只展示本人自评统计，不做诊断或疗效表述；
- 401/403/400/404 分别给出中文提示，403 时回到授权页；
- 未实现：登录注册、大模型对话、记忆与周报生成、紧急联系人页、多语言、图表库（柱状图用纯 CSS 绘制）。
