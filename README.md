# AI Review Handbook

面向业务方的 AI Review 协作手册：讲清楚 **业务、契约、服务** 三层怎么分工，业务需要提供什么，服务保证什么，以及新社区如何接入。

## 只读一页

先看 [`docs/00-one-page.md`](docs/00-one-page.md)。一页讲完三层机制、四个契约、四条边界规则和 5 步接入。

## 适用读者

- **业务 / 社区维护者**：想知道自己要做什么决定、提供什么文件、保留什么权力。
- **服务 / 平台同学**：想知道契约怎么设计、模板和填写指导怎么生成、边界怎么守。
- **评审 / 管理者**：想知道 AI 能做什么、不能做什么、误报漏报怎么闭环。

## 推荐阅读顺序

| 顺序 | 文档 | 回答的问题 |
|---|---|---|
| 1 | [00-one-page](docs/00-one-page.md) | 一页看懂三层机制 |
| 2 | [01-three-layers](docs/01-three-layers.md) | 业务、契约、服务各拥有什么 |
| 3 | [02-business-vs-contract](docs/02-business-vs-contract.md) | 业务层和契约层到底差在哪 |
| 4 | [03-business-inputs](docs/03-business-inputs.md) | 业务要填哪些文件、做哪些选择题 |
| 5 | [04-contract-files](docs/04-contract-files.md) | 每个契约文件的字段怎么设计 |
| 6 | [05-onboarding-kit](docs/05-onboarding-kit.md) | 模板、填写指导、校验器怎么配套 |
| 7 | [06-boundary-rules](docs/06-boundary-rules.md) | 六条硬规则和失败语义 |
| 8 | [07-business-conversation](docs/07-business-conversation.md) | 怎么和业务讲这套机制 |
| 9 | [08-workflow-labels](docs/08-workflow-labels.md) | 工作流涉及的全部标签含义、映射规则与评论字段速查 |
| 10 | [09-vllm-ascend-community-briefing-and-onboarding](docs/09-vllm-ascend-community-briefing-and-onboarding.md) | `vllm-ascend` 社区进展汇报、722 单痛点基线、实时看板导览与 5 步接入教程 |

## 一页结论

> 业务定义“什么是对的、什么重要、什么可以关”；  
> 服务定义“怎么稳定、安全、可复现地跑出来、看出来”；  
> 人保留“最终写不写”的授权。  
> 三者通过版本化契约交接，而不是互相读对方的内部实现。

## 仓库结构

```text
docs/           机制、边界、契约、接入说明
schema/         JSON Schema，机器可校验的字段定义
templates/      业务可直接复制的 YAML 模板
examples/       完整示例（mock-vllm-ascend）
scripts/        校验脚本
assets/         一页 PPT、架构参考图
```

## 配套资产

- 一页 PPT：[`assets/ai-review-three-layer-20261130.pptx`](assets/ai-review-three-layer-20261130.pptx)
- ClawSweeper 架构与接入边界参考：[`assets/clawsweeper-architecture-boundary.html`](assets/clawsweeper-architecture-boundary.html)

## 维护约定

- 机制变化：先改 `docs/`，再同步 `schema/`、`templates/`、`examples/`。
- 字段变化：必须同时更新 schema、模板、填写指导和校验器。
- 任何模板/示例都必须通过 `npm run validate`。
