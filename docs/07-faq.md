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

- 如果目标仓库已经维护了 `.github/agent-review/`（如 `vllm-ascend` 的 `domains.yaml`、`context/architecture.md`、`prompts/common_rules.md` 以及 `L0/L1/L2` checklist），服务会自动从受信任的基线分支（`origin/main`）编译整套规则库。
- 所有合法的 `ruleId`（如 `general#state-lifecycle`、`L1#no-new-env-vars`、`L2-exec#310p-parity`）会动态注入 JSON Schema 强枚举约束，防止模型编造不存在的规则号；同时在模型运行前先执行确定性静态预检，并在评论中生成指向对应规则文件的精确行号直链。

---

## 3. 接入时需要在主仓放 API Key 或改动我们的 CI Workflow 吗？

**不需要。**

- 计算工作流、只读沙箱与大模型密钥（`LLM_BASE_URL`、`LLM_API_KEY`）完全托管在独立服务仓的 Actions Secrets 中，主仓零密钥、零 CI 改造。
- Phase 1（影子试跑）仅需授予 GitHub App 只读权限，主仓**零评论、零打标、零打扰**，结果只在外部实时看板展示。

---

## 4. 如果某条评论不准确或产生误报，怎么反馈、怎么纠偏？

有两条最轻量的反馈通道：

1. **直接在 Bot 评论下点 Emoji Reaction**：
   - `👍`（准确 / 有帮助）
   - `👀` 或 `😕`（部分准确 / 需微调）
   - `👎`（不准确 / 误报）
   - 线上看板每 4 小时自动拉取 Reaction 统计，计算 **Maintainer 认可准确率** 并将 `👎` 自动归集进 **Badcase 诊断闭环**。
2. **单条免评或人工接管**：
   - 给任意 Issue/PR 打上 `ai-review:skip` 标签，Bot 立即跳过且后续重跑不再覆盖该条评论与标签。

---

## 5. 接入后业务方需要维护多少配置？

默认开箱即用；如需自定义，社区只需决定以下 8 项业务策略（其余由服务校验和运行）：

1. **审查范围**：仅 Issue、仅 PR，还是 Issue + PR 均开启；
2. **标签维度与命名**：沿用默认 `ai-review:*` / `impact:*` / `merge-risk: 🚨 *`，或映射到社区指定标签；
3. **分流结论映射**：5 类结论（可修复 / 缺信息 / 疑似重复 / 需维护者 / 超范围）分别对应什么标签；
4. **关单策略**：默认 `none`（仅建议、永不自动关闭）；
5. **写入模式**：影子试跑（`dry_run=true`）或评论 + 白名单辅标（`dry_run=false`）；
6. **保护标签**：明确哪些标签（如 `security`、`release-blocker`）绝对受保护；
7. **知识库来源**：自动复用 `.github/CODEOWNERS`、`.github/agent-review/` 及可选模块联络人表；
8. **验收门禁**：确认 Phase 1 → Phase 2 的抽检样本量与人工改标率阈值。

---

## 6. 如果线上出现异常，怎么立刻停掉？

提供三级紧急熔断开关，最快 **30 秒内** 生效：

1. **单条豁免**：在对应 Issue/PR 上打 `ai-review:skip`；
2. **服务总开关**：将服务仓变量 `AI_REVIEW_ENABLED` 设为 `false`（或切回 `dry_run=true`）；
3. **社区侧硬切断**：仓库 Admin 在 GitHub App Installation 页面直接点击 **Suspend（挂起）**，所有令牌即时失效。
