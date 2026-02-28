# 模拟测试指南

## 测试文件位置

```
tests/simulation.ts    # 完整模拟测试脚本 (417行)
```

## 测试内容

### 3个模拟场景

#### 场景1: OpenClaw部署讨论
- 用户询问如何部署OpenClaw
- Agent读取package.json
- 用户要求使用Docker
- Agent创建Dockerfile
- 用户要求更新版本号
- Agent修改package.json

**验证点**:
- ✅ 工具结果捕获
- ✅ 内容压缩 (package.json → 关键事实)
- ✅ 概念提取 (docker, deployment, version)
- ✅ 记忆检索 (部署相关问题)

#### 场景2: 调试会话
- 用户报告模块错误
- Agent检查package.json
- Agent诊断问题
- Agent执行修复命令

**验证点**:
- ✅ 错误模式识别
- ✅ 调试意图检测
- ✅ 解决方案记忆

#### 场景3: 代码生成
- 用户请求fibonacci函数
- Agent生成代码
- 用户要求优化
- Agent添加memoization

**验证点**:
- ✅ 代码意图识别
- ✅ 文件修改追踪
- ✅ 优化建议记忆

## 运行方式

### 方式1: 使用Bun (推荐)
```bash
cd openclaw-memory-system
bun run tests/simulation.ts
```

### 方式2: 使用Node.js + ts-node
```bash
cd openclaw-memory-system
npm install
cd openclaw-memory-system
npx ts-node tests/simulation.ts
```

### 方式3: 使用VS Code调试
1. 打开项目
2. 打开 `tests/simulation.ts`
3. 按 F5 运行调试

## 预期输出

```
============================================================
OpenClaw Memory System - Simulation Test
============================================================

============================================================
SCENARIO 1: OpenClaw Deployment Discussion
============================================================

╔════════════════════════════════════════════════════════════╗
║  Session Started: sess_1709123456789                       ║
║  User: user_john                                           ║
║  Agent: OpenClawExpert                                     ║
╚════════════════════════════════════════════════════════════╝

[User] How do I deploy OpenClaw to production?
[Agent] I can help you deploy OpenClaw. Let me check the current configuration first.
[Tool] read_file({"path":"package.json"})
  → Compressed: {"name": "@openclaw/core", "version": "1.0.0", "scripts": {"deplo...
  → Facts: Modified package.json configuration
  → Concepts: package.json, npm, configuration
[Storage] Observation saved: obs_... (type: tool_result)
...

[Memory] Processing 6 dialogues...
[Memory] Created 2 memory units
  Unit: density=0.72, keywords=[deploy, openclaw, production]
  Unit: density=0.68, keywords=[docker, version, package]

[Retrieval] Query: "How to deploy OpenClaw?"
  Intent: explain, deployment
  Max Tokens: 6000
  Found 2 relevant observations
    - Modified package.json configuration
    - Docker containerization mentioned

╔════════════════════════════════════════════════════════════╗
║  Session Ended: sess_1709123456789                         ║
║  Summary: 会话包含 3 条用户消息，2 次工具调用...            ║
║  Total Observations: 3                                     ║
╚════════════════════════════════════════════════════════════╝

============================================================
SIMULATION COMPLETE
============================================================
Total Duration: 245ms
Scenarios: 3
Sessions: 3
All tests passed! ✓
============================================================
```

## 验证清单

### 核心功能验证

- [x] **Session管理**: 创建/结束会话
- [x] **对话记录**: 用户/Agent消息
- [x] **工具捕获**: 自动捕获工具调用
- [x] **内容压缩**: 提取facts/concepts
- [x] **记忆存储**: 保存到MockStorage
- [x] **记忆检索**: 基于意图的检索
- [x] **会话摘要**: 生成会话总结

### 三阶段流水线验证

- [x] **Stage 1**: 语义密度门控
  - 计算词汇多样性
  - 计算实体密度
  - 过滤低价值内容

- [x] **Stage 2**: 在线语义合成
  - 相似度计算
  - 单元合并
  - 冗余消除

- [x] **Stage 3**: 意图感知检索
  - 意图分类 (code/debug/explain/decision)
  - 检索规划
  - 动态范围调整

### 四层压缩验证

- [x] **SYSTEM层**: 0%压缩
- [x] **PROJECT层**: 10%压缩
- [x] **TASK层**: 50%压缩
- [x] **WORKING层**: 70%压缩

## 手动测试步骤

如果不想运行脚本，可以手动验证:

### 1. 测试压缩流水线
```typescript
import { CompressionPipeline } from './core/compression.js';

const pipeline = new CompressionPipeline();

// 测试对话处理
const dialogues = [
  { id: '1', role: 'user', content: '修改package.json', timestamp: new Date() },
  { id: '2', role: 'assistant', content: '好的，请告诉我修改内容', timestamp: new Date() },
  { id: '3', role: 'user', content: '版本改为2.0.0', timestamp: new Date() }
];

const units = pipeline.process(dialogues);
console.log('Memory units:', units);

// 测试意图识别
const plan = pipeline.planRetrieval('如何部署？');
console.log('Retrieval plan:', plan);
```

### 2. 测试分层压缩
```typescript
import { LayeredCompressor } from './core/compression.js';
import { ContextLayer } from './core/types.js';

const compressor = new LayeredCompressor();

const layers = new Map();
layers.set(ContextLayer.SYSTEM, [{ role: 'system', content: 'You are helpful' }]);
layers.set(ContextLayer.WORKING, [
  { role: 'user', content: 'Hello' },
  { role: 'assistant', content: 'Hi there' },
  // ... more messages
]);

const results = compressor.compress(layers);
console.log('Compression results:', results);
```

## 故障排除

### 问题: 无法运行TypeScript
**解决**: 
1. 安装Bun: `powershell -c "irm bun.sh/install.ps1 | iex"`
2. 或使用Node.js + tsx: `npm install -g tsx`

### 问题: 模块导入错误
**解决**: 确保文件扩展名是 `.js` (ESM要求)

### 问题: 类型错误
**解决**: 运行 `tsc --noEmit` 检查类型

## 下一步

测试通过后，可以:
1. 集成真实LLM API (OpenAI/Claude)
2. 连接真实数据库 (SQLite/Neo4j)
3. 部署Worker服务
4. 集成OpenClaw Gateway
