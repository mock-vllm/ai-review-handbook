# 三层机制：业务 · 契约 · 服务

## 1. 为什么需要三层

如果业务直接写配置、服务直接读配置，会出现三个问题：

- 配置里混着“业务意图”和“服务约束”，改一个字段不知道影响谁；
- 没有版本，旧决策无法按当时的口径解释；
- 业务以为“填了就能生效”，服务以为“校验过了就是业务确认”。

三层机制把这三件事拆开：

```text
业务层（source）        契约层（compiled artifact）        服务层（runtime）
意图 / 语义 / 判断  ──►  版本化 / 可校验 / 双方签字  ──►  队列 / 沙箱 / 校验 / 发布
```

## 2. 业务层

业务层回答：**我们希望什么？**

业务拥有：

- 标签分层：维度、层级、语义、互斥、流转、示例；
- 知识库：内容、口径、owner、失效判断；
- ground truth：哪条 review 是误报、漏报、严重度不合理；
- 策略：关闭 / 保留 / 升级 / 保护标签；
- 最终判断：approve / merge / 争议 close / 安全处理。

业务不拥有：

- schema 的机器结构、版本机制、兼容规则；
- 队列、lease、沙箱、模型、发布实现；
- 确定性守卫（snapshot、protected labels、maintainer-authored、drift）。

业务层的输入是 **选择题 + 有限填空**，不是自由散文。详见 [03-business-inputs](03-business-inputs.md)。

## 3. 契约层

契约层回答：**服务如何无歧义地表达、校验、执行，并且可回滚？**

契约层是双方共同拥有的**编译产物**：

- 业务批准语义：映射对不对、close policy 合不合规、SLO 目标是否接受；
- 服务保证机制：schema 合法、字段可校验、版本可追溯、变更可灰度可回滚。

契约层包含：

| 契约 | 作用 |
|---|---|
| Label Contract | 标签体系 → verdict/label 投影、未知标签策略 |
| Decision Schema | verdict/evidence/confidence/comment 的结构 |
| Feedback Schema | 误报/漏报/严重度的反馈格式与仲裁 |
| Metrics Contract | 指标公式、分母、采样、SLO、保留期 |
| Change Protocol | 变更类型、兼容性、灰度、回滚、批准人 |

契约层不是业务配置的副本，而是**加了约束、默认值、版本、哈希和批准记录**的接口。详见 [04-contract-files](04-contract-files.md)。

## 4. 服务层

服务层回答：**怎么稳定、安全、可复现地跑出来、看出来？**

服务拥有：

- schema 推导、校验、未知标签策略、漂移告警；
- 队列、lease/claim、预算、只读沙箱、LLM 调用；
- context / evidence / verify / publish；
- 确定性 apply 守卫与审计；
- Dashboard、SLO、指标口径；
- 反馈采集、回归集、校准、灰度、回滚；
- 多社区隔离与权限边界。

服务不拥有：

- 定义“什么是对的”；
- 代替人做价值判断；
- 把业务标签直接当成写权限。

## 5. 人的位置

人不是“第三层之外的审批按钮”，而是三层之间的授权来源：

- 业务人：确认标签语义、close policy、知识库口径；
- 服务人：确认 schema、机制、安全边界；
- 维护者：approve / merge / 争议 close / 安全处理。

自动 close 只走确定性守卫允许的窄规则；AI 不 approve、不 merge。

## 6. 一张图记住

```text
业务说“要什么”
   │  选择题 / 标签 / 知识 / ground truth
   ▼
契约说“怎么锁死”
   │  版本 / schema / 哈希 / 双方批准
   ▼
服务说“怎么跑”
   │  队列 / 沙箱 / 校验 / 发布 / 观测 / 校准
   ▼
人保留“写不写”
```
