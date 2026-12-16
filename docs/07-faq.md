# 常见问题解答（FAQ）

本页汇总社区 Maintainer 与业务方在评估和接入 AI Review 时最常关心的问题。

---

## 1. AI 会不会误关 Issue、误合入 PR，或者乱改我们现有的标签？

**不会。** 安全边界由确定性代码强制执行，而不依赖模型自觉：

- **绝不自动关单 / 合入**：服务代码没有任何关闭 Issue/PR 或合入代码的写操作路径；即便评审给出 `close` 建议，也只是附带代码行号证据的提案，由 Maintainer 人工决定。
- **绝不触碰人工业务标签**：Bot 只在受控白名单命名空间内同步标签（`ai-review:*`、`P0`–`P3`、`impact:*`、`merge-risk: 🚨 *`），永远不会删除或覆盖社区维护的 `bug`、`RFC`、`310p`、`triaged` 等人工标签。
- **安全敏感单硬保护**：凡识别为安全漏洞披露，硬编码屏蔽 `ai-review:actionable` 标签并强制路由至 `ai-review:maintainer`。

---

## 2. 会不会和社区已有的 `.github/agent-review`（PR 规则库）冲突？

**不仅不冲突，而且原生兼容并增强。**

- 如果目标仓库已经维护了 `.github/agent-review/`（如 `vllm-ascend` 的 `domains.yaml`、`context/architecture.md`、`prompts/common_rules.md` 以及 `L0/L1/L2` checklist），`infra-sieve` 会自动从受信任的基线分支（`origin/main`）编译整套规则库。
- 所有合法的 `ruleId`（如 `general#state-lifecycle`、`L1#no-new-env-vars`、`L2-exec#310p-parity`）与 `labels.json` 标签词典会动态注入 JSON Schema 强枚举约束，防止模型编造不存在的规则号或标签；同时在模型运行前先按 `prechecks.json` 执行声明式静态预检，并在评论中生成指向对应规则文件的精确行号直链。
- 业务还可在 `<rules_dir>/context/issue-triage.md`、`labels.json`、`prechecks.json` 中通过普通 PR 自主维护规则与标签，详见 [GUIDE.md](GUIDE.md)。

---

## 3. 接入时需要在主仓放 API Key 或改动我们的 CI Workflow 吗？

**不需要。**

- 计算工作流、只读沙箱与大模型密钥（`LLM_BASE_URL`、`LLM_API_KEY`）完全托管在独立服务仓的 Actions Secrets 中，主仓零密钥、零 CI 改造。
- Phase 1（影子试跑）仅需授予 GitHub App 只读权限，主仓**零评论、零打标、零打扰**，结果只在外部实时看板展示。

---

## 4. 如果某条评论不准确或产生误报，怎么反馈、怎么纠偏？

提供三条极简、零跳转的反馈与控制通道：

1. **1 秒表情打分（统计整体准确率）**：直接在 `infra-sieve` 评论左下角点击 Reaction：
   - `👍`（准确可用，1.0 分）
   - `👀`（部分准确 / 需局部微调，0.5 分）
   - `👎`（不准确 / 误报，0.0 分）
2. **3 秒 `/sieve` 斜杠命令（精准记录错因，仅限 Maintainer 触发）**：直接在原 Issue/PR 评论区回复：
   ```text
   /sieve wrong [decision|label|rule|evidence|missing] <具体错因或改进建议>
   /sieve partial [decision|label|rule|evidence|missing] <局部微调建议>
   ```
   - **严格权限控制**：服务端两段式核验仓库 `admin` / `maintain` / `write` 权限，外部普通用户回复 `/sieve` 会被**完全静默忽略**。
   - **零刷屏回执**：受理贴 `👀`、完成贴 `🚀`，**绝不在目标仓新发多余回复**；后端自动抓取评审上下文并在服务仓建立标准化 Badcase Issue，同时自动计入看板准确率（`wrong` 等价 `👎`、`partial` 等价 `👀`）并置顶进入「质量对齐与坏例闭环」页。
3. **单条免评或人工接管**：
   - 给任意 Issue/PR 打上 `ai-review:skip` 标签，Bot 立即跳过且后续重跑不再覆盖该条评论与标签。

---

## 5. 接入后业务方需要维护多少配置？是否支持英文和中文？

默认开箱即用（默认输出**英文**，可通过 Profile `"language": "en" | "zh"` 切换）。如需自定义，社区只需维护 4 份声明式配置（详见 [GUIDE.md](GUIDE.md)）：

1. **`profile.json`**：审查范围（`issue`/`pr`）、语言（`en`/`zh`）、跳审标签、`/sieve` 权限与白名单；
2. **`labels.json`**：5 类分流标签、优先级、影响面/合入风险标签、受保护标签与路径风险映射；
3. **`prechecks.json`**：声明式确定性静态预检（新增行正则、高危目录触碰、伴随文件检查）；
4. **`.github/agent-review/`**：原生 PR `L0`/`L1`/`L2` 软规则、`domains.yaml` 与 `context/issue-triage.md` 领域知识。

---

## 6. 如果线上出现异常，怎么立刻停掉？

提供三级紧急熔断开关，最快 **30 秒内** 生效：

1. **单条豁免**：在对应 Issue/PR 上打 `ai-review:skip`；
2. **服务总开关**：将服务仓变量 `AI_REVIEW_ENABLED` 设为 `false`（或切回 `dry_run=true`）；
3. **社区侧硬切断**：仓库 Admin 在 GitHub App Installation 页面直接点击 **Suspend（挂起）**，所有令牌即时失效。
