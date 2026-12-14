# AI Review Handbook

面向社区 Maintainer 与服务研发的 AI Review 协作手册：讲清楚 **业务、契约、服务** 三层权责边界、标签与评论体系、`vllm-ascend` 当前实测进展与 5 步接入指南。

> **在线实时看板**：**[https://mock-vllm.github.io/ai-review-dashboard/](https://mock-vllm.github.io/ai-review-dashboard/)**（每 4 小时自动刷新；浏览 [mock-vllm-ascend](https://github.com/mock-vllm/mock-vllm-ascend) 上的 AI 评论时，直接点 `👍` / `😕` / `👎` 即可参与准确率计分）

---

## 按角色快速阅读

### 1. 社区 Maintainer / 业务方（建议先看这 4 篇）

| 顺序 | 文档 | 回答的核心问题 |
|---|---|---|
| 1 | [00-one-page](docs/00-one-page.md) | **3 分钟一页看懂**：三层分工、四条安全边界、5 步接入 |
| 2 | [09-vllm-ascend-community-briefing-and-onboarding](docs/09-vllm-ascend-community-briefing-and-onboarding.md) | **`vllm-ascend` 进展与接入指南**：722 单社区痛点基线、29 条真实代码库实测案例（含原生融合 `.github/agent-review` 的 PR 预审）、三阶段准入门禁与实操接入 |
| 3 | [08-workflow-labels](docs/08-workflow-labels.md) | **标签与评论字段速查**：`ai-review:*`、`P0`–`P3`、`impact:*`、`merge-risk: 🚨 *`、PR 评级与规则 ID 直链说明 |
| 4 | [07-faq](docs/07-faq.md) | **常见问题解答（FAQ）**：安全边界、与 `.github/agent-review` 的关系、Emoji 纠偏与 30 秒熔断 |

### 2. 准备自定义规则与配置的社区

| 文档 / 目录 | 说明 |
|---|---|
| [03-business-inputs](docs/03-business-inputs.md) | 业务侧只需要做的 8 个决定与 3 类配置文件 |
| [`examples/mock-vllm-ascend/`](examples/mock-vllm-ascend/) | 对齐真实 `vllm-ascend` 的完整配置示例（Issue + PR、白名单标签与保护守卫） |

### 3. 平台 / 服务研发同学（契约与规范参考）

| 文档 | 说明 |
|---|---|
| [01-three-layers](docs/01-three-layers.md) | 业务、契约、服务三层职责划分 |
| [02-business-vs-contract](docs/02-business-vs-contract.md) | 业务语义层与版本化契约层的边界 |
| [04-contract-files](docs/04-contract-files.md) | Label / Decision / Feedback / Metrics 四个契约文件设计 |
| [05-onboarding-kit](docs/05-onboarding-kit.md) | 同源 Schema、模板、示例与校验器机制 |
| [06-boundary-rules](docs/06-boundary-rules.md) | 六条硬边界规则与失败安全语义 |

---

## 一页结论

> 业务定义“什么是对的、什么重要、什么可以关”；  
> 服务定义“怎么稳定、安全、可复现地跑出来、看出来”；  
> 人保留“最终写不写”的授权。  
> 三者通过版本化契约交接，而不是互相读对方的内部实现。

## 仓库结构

```text
docs/           业务指南、FAQ、标签手册、契约与边界规范
schema/         JSON Schema，机器可校验的字段定义
templates/      新社区可直接复制的 YAML 模板
examples/       完整示例（mock-vllm-ascend）
scripts/        模板与示例校验脚本（npm run validate）
assets/         三层机制一页 PPT
```

## 配套资产

- 三层机制一页 PPT：[`assets/ai-review-three-layer-20261130.pptx`](assets/ai-review-three-layer-20261130.pptx)

## 维护约定

- 机制变化：先改 `docs/`，再同步 `schema/`、`templates/`、`examples/`。
- 字段变化：必须同时更新 schema、模板、填写指导和校验器。
- 任何模板/示例都必须通过 `npm run validate`。
