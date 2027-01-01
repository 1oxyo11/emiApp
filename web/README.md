# 轻舟 · Web 前端（情绪自评与周报）

React 18 + TypeScript + Vite 的基础实现，只对接 `server/` 现有接口：情绪授权、打卡、本周记录、周报柱状图。

## 运行

```bash
cd web
npm install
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
