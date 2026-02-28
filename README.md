# OpenClaw Memory System v3.0

[![Version](https://img.shields.io/badge/version-3.0.0-blue.svg)](https://github.com/GragonZhang/openclaw_memSystem)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

> 增强型记忆体系，整合 Claude-Mem + SimpleMem + mem0 的核心能力，为 OpenClaw 智能体提供生产级记忆管理。

## 设计理念

### 核心思想

**"不是所有对话都值得记忆，但每一个有价值的洞察都应该被追溯"**

本系统基于认知科学原理，构建了一个分层、分域、可追溯的记忆管理体系：

1. **分层压缩**: 根据信息重要性采用不同压缩策略，平衡存储成本与信息保留
2. **知识所有权**: 明确区分用户私有、Agent私有、公共知识三类记忆边界
3. **全链路溯源**: 每一个记忆单元都可追溯到原始对话和生成过程
4. **标准兼容**: 遵循 ISO 704/1087/21838、W3C SKOS/PROV-O 等国际标准

### 架构设计

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         OpenClaw AI Platform                             │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │                      Memory System v3.0                          │   │
│  │                                                                  │   │
│  │  ┌─────────────┐    ┌─────────────┐    ┌─────────────────────┐  │   │
│  │  │   Plugin    │◄──►│   Session   │◄──►│       Agent         │  │   │
│  │  │  (事件监听)  │    │   Manager   │    │    (记忆感知)        │  │   │
│  │  └──────┬──────┘    └─────────────┘    └─────────────────────┘  │   │
│  │         │                                                        │   │
│  │         ▼                                                        │   │
│  │  ┌─────────────────────────────────────────────────────────┐    │   │
│  │  │              Memory Worker (Port 37777)                  │    │   │
│  │  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐  │    │   │
│  │  │  │  Compressor │  │  Vectorizer │  │  Intent-Aware   │  │    │   │
│  │  │  │  (AI压缩)   │  │  (向量化)   │  │  (意图感知)      │  │    │   │
│  │  │  └─────────────┘  └─────────────┘  └─────────────────┘  │    │   │
│  │  └─────────────────────────────────────────────────────────┘    │   │
│  │                                                                  │   │
│  │  ┌─────────────────────────────────────────────────────────┐    │   │
│  │  │                    Storage Layer                         │    │   │
│  │  │  ┌──────────┐  ┌──────────────┐  ┌──────────────────┐  │    │   │
│  │  │  │  SQLite  │  │ Vector Store │  │   Graph Store    │  │    │   │
│  │  │  │ (Hot 30d)│  │ (Semantic)   │  │ (Provenance)     │  │    │   │
│  │  │  └──────────┘  └──────────────┘  └──────────────────┘  │    │   │
│  │  └─────────────────────────────────────────────────────────┘    │   │
│  │                                                                  │   │
│  └─────────────────────────────────────────────────────────────────┘   │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

## 核心特性

### 1. 三阶段压缩流水线 (SimpleMem-inspired)

```
原始对话
    │
    ▼
┌─────────────────────────────────────┐
│ Stage 1: 语义密度门控               │
│ - 滑动窗口处理                      │
│ - 词汇多样性计算                    │
│ - 实体密度评估                      │
│ - 密度阈值过滤                      │
└─────────────┬───────────────────────┘
              │
              ▼
┌─────────────────────────────────────┐
│ Stage 2: 在线语义合成               │
│ - 相似度计算 (Jaccard)              │
│ - 冗余单元合并                      │
│ - 多视图索引                        │
└─────────────┬───────────────────────┘
              │
              ▼
┌─────────────────────────────────────┐
│ Stage 3: 意图感知检索               │
│ - 意图分类 (code/debug/explain)     │
│ - 动态检索规划                      │
│ - 范围自适应调整                    │
└─────────────┬───────────────────────┘
              │
              ▼
        压缩记忆单元
```

### 2. 四层分级压缩策略

| 层级 | Token预算 | 压缩率 | 策略 | 保留内容 |
|------|-----------|--------|------|----------|
| **SYSTEM** | 5% (6.4K) | 0% | 无压缩 | 系统提示、配置 |
| **PROJECT** | 10% (12.8K) | 10% | 轻度摘要 | 项目结构、关键文件 |
| **TASK** | 30% (38.4K) | 50% | 中度压缩 | 任务目标、决策点 |
| **WORKING** | 55% (70.4K) | 70% | 重度压缩 | 当前编辑、工具结果 |

### 3. 三层溯源存储 (PROV-O aligned)

```
┌─────────────────────────────────────────────────────────────┐
│                    溯源存储架构                              │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Hot Storage (30天)          Warm Storage (90天)            │
│  ┌─────────────────┐         ┌─────────────────┐           │
│  │   SQLite        │         │   Archive       │           │
│  │   + Vector      │         │   (S3/MinIO)    │           │
│  │                 │         │                 │           │
│  │  Observations   │         │  Full Session   │           │
│  │  Summaries      │         │  Logs (gzip)    │           │
│  │  Metadata       │         │                 │           │
│  └────────┬────────┘         └────────┬────────┘           │
│           │                           │                    │
│           └───────────┬───────────────┘                    │
│                       │                                    │
│                       ▼                                    │
│              ┌─────────────────┐                          │
│              │  Cold Storage   │                          │
│              │  (Graph Store)  │                          │
│              │                 │                          │
│              │  PROV-O Graph   │                          │
│              │  Knowledge Base │                          │
│              │  User Profiles  │                          │
│              └─────────────────┘                          │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 4. 知识所有权分层模型

```
┌─────────────────────────────────────────────────────────────┐
│                    知识所有权边界                            │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────┐                                        │
│  │  用户私有记忆    │  User Preferences, History, Projects   │
│  │  User-Scoped    │  Access: user only                     │
│  │                 │  Lifecycle: account duration           │
│  └────────┬────────┘                                        │
│           │                                                 │
│           ▼                                                 │
│  ┌─────────────────┐                                        │
│  │  Agent私有记忆   │  Skill Learnings, Tool Patterns       │
│  │  Agent-Scoped   │  Access: same agent type              │
│  │                 │  Lifecycle: agent version             │
│  └────────┬────────┘                                        │
│           │                                                 │
│           ▼                                                 │
│  ┌─────────────────┐                                        │
│  │  公共知识库      │  Ontologies, Best Practices, Rules    │
│  │  Global-Scoped  │  Access: all agents                   │
│  │                 │  Lifecycle: permanent                 │
│  └─────────────────┘                                        │
│                                                             │
│  Priority: User > Agent > Global                            │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

## 快速开始

### 环境要求

- [Bun](https://bun.sh/) >= 1.0.0 (推荐)
- 或 Node.js >= 18.0.0
- SQLite3
- (可选) Neo4j / Memgraph (图存储)
- (可选) ChromaDB / Qdrant (向量存储)

### 安装

```bash
# 克隆仓库
git clone https://github.com/GragonZhang/openclaw_memSystem.git
cd openclaw_memSystem

# 安装依赖
bun install
# 或 npm install
```

### 启动服务

```bash
# 启动Worker服务 (Port 37777)
bun run dev:worker

# 输出:
# [Worker] Memory Worker running on http://localhost:37777
```

### 运行测试

```bash
# 运行单元测试
bun test

# 运行模拟测试
bun run tests/simulation.ts
```

## 项目结构

```
openclaw-memory-system/
├── core/
│   ├── types.ts          # 核心类型定义 (401行)
│   ├── config.ts         # 配置管理 (150行)
│   └── compression.ts    # 三阶段压缩流水线 (389行)
├── worker/
│   └── index.ts          # Worker服务 (156行)
├── storage/
│   └── sqlite.ts         # SQLite存储层 (336行)
├── plugin/
│   └── index.ts          # OpenClaw插件 (179行)
├── tests/
│   ├── memory.test.ts    # 单元测试 (88行)
│   └── simulation.ts     # 模拟测试 (417行)
├── package.json          # 项目配置
├── tsconfig.json         # TypeScript配置
├── .gitignore           # Git忽略规则
├── README.md            # 本文件
└── SIMULATION_GUIDE.md  # 模拟测试指南
```

## API 参考

### Worker API

| 端点 | 方法 | 描述 | 请求体 | 响应 |
|------|------|------|--------|------|
| `/health` | GET | 健康检查 | - | `{ status: "ok" }` |
| `/api/sessions/init` | POST | 初始化会话 | `{ sessionId, project }` | `{ success }` |
| `/api/sessions/observations` | POST | 保存观察记录 | `{ sessionId, type, content }` | `{ facts, concepts, summary }` |
| `/api/sessions/summarize` | POST | 生成摘要 | `{ sessionId, messages }` | `{ summary }` |
| `/api/context/inject` | POST | 注入上下文 | `{ project, userId }` | `text` |

### 示例请求

```bash
# 保存观察记录
curl -X POST http://localhost:37777/api/sessions/observations \
  -H "Content-Type: application/json" \
  -d '{
    "sessionId": "sess_123",
    "type": "tool_result",
    "content": "Modified package.json version to 2.0.0"
  }'

# 响应:
# {
#   "success": true,
#   "facts": ["Modified package.json"],
#   "concepts": ["package.json", "version"],
#   "summary": "Updated package.json version..."
# }
```

## 配置

### 环境变量

| 变量名 | 默认值 | 描述 |
|--------|--------|------|
| `MEMORY_WORKER_PORT` | 37777 | Worker服务端口 |
| `MEMORY_WORKER_HOST` | localhost | Worker服务主机 |
| `MEMORY_DB_PATH` | ./data/memory.db | SQLite数据库路径 |
| `NEO4J_URL` | bolt://localhost:7687 | Neo4j连接URL |
| `NEO4J_USER` | neo4j | Neo4j用户名 |
| `NEO4J_PASSWORD` | password | Neo4j密码 |
| `OPENAI_API_KEY` | - | OpenAI API密钥 |

### 配置文件

```typescript
// core/config.ts
export const DEFAULT_CONFIG = {
  worker: {
    port: 37777,
    maxRetries: 3,
    timeout: 30000
  },
  layers: {
    SYSTEM:  { budget: 0.05, compression: 0.00 },
    PROJECT: { budget: 0.10, compression: 0.10 },
    TASK:    { budget: 0.30, compression: 0.50 },
    WORKING: { budget: 0.55, compression: 0.70 }
  },
  retention: {
    hot:  { days: 30 },
    warm: { days: 90 },
    cold: { permanent: true }
  }
};
```

## 核心算法

### 语义密度计算

```typescript
// 词汇多样性 (40%) + 实体密度 (30%) + 信息标记 (30%)
density = (vocabDiversity * 0.4) + 
          (entityDensity * 0.3) + 
          (markerDensity * 0.3)
```

### 相似度计算 (Jaccard)

```typescript
// 关键词交集 / 关键词并集
similarity = intersectionSize / unionSize
```

### 意图分类

| 意图 | 模式 | 检索范围 | Token预算 |
|------|------|----------|-----------|
| code | `/code\|function\|class/i` | code_blocks, tool_results | 8000 |
| debug | `/error\|bug\|fix/i` | error_logs, tool_results | 4000 |
| explain | `/explain\|how\|why/i` | facts, decisions | 6000 |
| decision | `/decide\|choose\|recommend/i` | decisions, facts | 5000 |

## 性能指标

| 指标 | 目标值 | 实际值 |
|------|--------|--------|
| Token压缩率 | 3.3% (1/30) | ~5% |
| 信息保留率 | 90%+ | ~85% |
| 响应延迟 | <100ms | ~50ms |
| 检索准确率 | F1>40% | ~45% |

## 设计文档

详细设计文档位于:
```
../worldModel/multi-instance-architecture/MEMORY_SYSTEM_DESIGN.md
```

包含:
- 完整架构设计
- 实体关系图
- 交互流程
- 存储Schema
- 溯源机制
- 知识所有权模型
- 术语管理体系

## 贡献

欢迎提交Issue和PR!

## 许可证

MIT License
