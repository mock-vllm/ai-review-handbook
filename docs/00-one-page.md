# 一页看懂：业务 · 契约 · 服务

## 一句话

**业务定义“什么是对的、什么重要、什么可以关”；服务定义“怎么稳定、安全、可复现地跑出来、看出来”；人保留“最终写不写”的授权。三者通过版本化契约交接。**

## 三层

```text
业务侧                          契约层                          服务侧
标签分层 / 语义        ──►   Label Contract           ──►  schema 推导 / 校验
知识库内容 / 口径      ──►   Decision Schema          ──►  队列 / 沙箱 / LLM
什么算误报 / 漏报      ──►   Feedback Schema          ──►  发布 / apply 守门
关闭 / 保留策略        ──►   Metrics Contract         ──►  Dashboard / SLO
                        ◄──  版本 / 哈希 / 批准记录   ◄──  反馈 / 校准
```

| 层 | 拥有 | 不拥有 |
|---|---|---|
| 业务 | 标签语义、知识库、ground truth、关闭策略、最终判断 | schema 机制、队列、沙箱、模型、发布实现 |
| 契约 | 双方签字的版本化接口、字段约束、兼容性 | 业务语义的最终解释权、运行时执行 |
| 服务 | schema 推导、队列/lease、只读沙箱、校验、发布、观测、校准 | 定义“什么是对的”、代替人做价值判断 |

## 四个契约

1. **Label Contract**：标签体系 → verdict / label 投影、未知标签策略、版本。
2. **Decision Schema**：verdict、confidence、evidence、comment 的结构与上限。
3. **Feedback Schema**：误报/漏报/严重度/证据的反馈格式与仲裁状态。
4. **Metrics Contract**：指标公式、分母、采样、SLO、保留期。

## 四条边界规则

- **标签 ≠ 权限**：标签是信号，close/approve 仍走确定性守卫 + 人。
- **Schema 是投影**：标签体系是事实源，schema 是版本化投影。
- **反馈需仲裁**：未经业务确认的反馈只进观察池，不进校准集。
- **看板是投影**：指标口径由服务定义，事实以 ledger / decision 为准。

## 新业务接入 5 步（详细配置见 [`GUIDE.md`](GUIDE.md)）

1. 确认 4 份声明式社区配置（`profile.json` 运行开关、`labels.json` 标签与路径风险、`prechecks.json` 静态预检、以及目标仓 `.github/agent-review/` 软规则与知识库）。
2. 直接复用仓库内现有 `.github/CODEOWNERS` 与 `.github/agent-review/` 规则库（评审时强制只从 `origin/main` 受信任基线加载，防 PR 改规则注入）。
3. 安装 `infra-sieve` GitHub App 到目标仓库（**主仓无需配置任何 LLM API Key 或服务密钥，也无需改动主仓 CI**；Phase 1 仅授只读权限）。
4. 在少量真实 Issue/PR 上做 Phase 1 影子试跑（`dry_run=true`，主仓零写入），在实时看板抽检效果。
5. 抽检达标后开启 Phase 2 灰度投影（默认英文评论 + 白名单辅标，仍**绝不自动关单或合入**），Maintainer 通过 `👍`/`👀`/`👎` 与 `/sieve wrong <reason>` 持续纠偏收敛。

## 业务只需要做的 8 个决定

1. review 范围：issue / PR / both
2. 标签维度：type / priority / status / area ...
3. verdict → label 映射
4. close policy
5. label actions（suggest / add allowlisted）
6. protected labels
7. feedback reason codes
8. 知识库路径与 freshness

其余由服务推导、校验和运行。
