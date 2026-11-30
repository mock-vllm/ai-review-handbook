---
title: Ascend 910B 常见报错
owner: mock-vllm-ascend-maintainers
tags: [ascend, cann, torch-npu]
scope: issue
freshness_days: 90
last_verified: 2026-11-30
priority: high
---

# Ascend 910B 常见报错

## 缺少环境信息

如果 issue 没有提供以下信息，优先判定为 `needs_info`：

- vllm-ascend 版本
- CANN 版本
- torch_npu 版本
- 设备型号
- 最小复现步骤或日志

## Batched decode 错误

如果 batch size > 1 时返回错误 token，检查 `vllm_ascend/worker/model_runner.py`
中 `prepare_inputs()` 是否保留了每个 sequence 的 block table。
