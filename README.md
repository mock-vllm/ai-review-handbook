# `infra-sieve` AI Review Handbook

面向开源社区 Maintainer 与服务研发的 **`infra-sieve`**（`infra-sieve[bot]`）协作手册：一站式讲清楚 **4 份声明式配置、标签与评论体系、社区规则接入、`/sieve` 负反馈闭环**，以及 `vllm-ascend` 的真实代码库实测进展。

> **在线实时看板（Corporate Clean 版）**：**[https://mock-vllm.github.io/ai-review-dashboard/](https://mock-vllm.github.io/ai-review-dashboard/)**（每 4 小时自动刷新；浏览 [mock-vllm-ascend](https://github.com/mock-vllm/mock-vllm-ascend) 上的英文 AI 评论时，可直接点 `👍` / `👀` / `👎` 计分，Maintainer 也可回复 `/sieve wrong <reason>` 自动沉淀 Badcase）

---

## 按角色快速阅读

### 1. 社区 Maintainer / 业务方（★ 优先看第 1 篇总指南）

| 顺序 | 文档 | 回答的核心问题 |
|---|---|---|
| ★ **1** | **[docs/GUIDE.md](docs/GUIDE.md)** | **业务使用与接入完整指南（Guidance）**：怎么配 4 份配置文件、标签速查、怎么写与接入 `.github/agent-review/` 规则库、Maintainer 怎么用 `/sieve` 与看板做负反馈闭环 |
| 2 | [00-one-page](docs/00-one-page.md) | **3 分钟一页看懂**：业务 / 契约 / 服务三层分工、四条安全边界、5 步接入 |
| 3 | [09-vllm-ascend-community-briefing-and-onboarding](docs/09-vllm-ascend-community-briefing-and-onboarding.md) | **`vllm-ascend` 进展与汇报材料**：722 单社区痛点基线、263 条全量真实样本实测（192 Issue + 71 PR）、三阶段准入门禁与接入步骤 |
| 4 | [08-workflow-labels](docs/08-workflow-labels.md) | **标签与评论字段字典**：`ai-review:*`、`P0`–`P3`、`impact:*`、`merge-risk: 🚨 *`、PR 评级、规则 ID 直链与 `/sieve` Badcase 标签 |
| 5 | [07-faq](docs/07-faq.md) | **常见问题解答（FAQ）**：安全边界、与 `.github/agent-review` 融合、`/sieve` 权限门禁与 30 秒三级熔断 |
| 6 | [10-responsibility-area-review](docs/10-responsibility-area-review.md) | **`vllm-ascend` 责任田模块划分评估与业务确认单**：22 组切分体检、5 处待理顺问题、两层解耦映射建议与 6 项业务拍板清单 |

### 2. 准备自定义规则与配置的社区

| 文档 / 目录 | 说明 |
|---|---|
| [docs/GUIDE.md（第二、四章）](docs/GUIDE.md) | 4 份声明式配置包（`profile.json` / `labels.json` / `prechecks.json` / `.github/agent-review/`）与跨社区零代码复用机制 |
| [03-business-inputs](docs/03-business-inputs.md) | 业务侧决策模型（8 个核心决定与受控配置原则） |
| [`examples/mock-vllm-ascend/`](examples/mock-vllm-ascend/) | 对齐 `vllm-ascend` 的配置模板与校验示例 |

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
