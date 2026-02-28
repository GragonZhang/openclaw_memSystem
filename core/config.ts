/**
 * OpenClaw Memory System - Configuration
 */

import type { StorageConfig, WorkerConfig, LayerConfig } from './types.js';
import { ContextLayer, Priority } from './types.js';

declare const process: { env: Record<string, string | undefined> };

// ============================================================================
// Default Configuration
// ============================================================================

export const DEFAULT_CONFIG = {
  // Worker Service
  worker: {
    port: 37777,
    host: 'localhost',
    maxRetries: 3,
    timeout: 30000,
    llm: {
      provider: 'openai' as const,
      model: 'gpt-4o-mini',
      temperature: 0.1
    }
  } as WorkerConfig,

  // Storage
  storage: {
    sqlite: {
      path: './data/memory.db'
    },
    vectorStore: {
      provider: 'chroma' as const,
      dimension: 1536,
      collectionName: 'memory_observations'
    },
    graphStore: {
      provider: 'neo4j' as const,
      url: 'bolt://localhost:7687',
      username: 'neo4j',
      password: 'password'
    }
  } as StorageConfig,

  // Layered Compression
  layers: {
    [ContextLayer.SYSTEM]: {
      budget: 0.05,
      compressionRatio: 0,
      priority: Priority.P0_CRITICAL
    },
    [ContextLayer.PROJECT]: {
      budget: 0.10,
      compressionRatio: 0.10,
      priority: Priority.P1_HIGH
    },
    [ContextLayer.TASK]: {
      budget: 0.30,
      compressionRatio: 0.50,
      priority: Priority.P2_MEDIUM
    },
    [ContextLayer.WORKING]: {
      budget: 0.55,
      compressionRatio: 0.70,
      priority: Priority.P2_MEDIUM
    }
  } as Record<ContextLayer, LayerConfig>,

  // Compaction
  compaction: {
    triggerThreshold: 0.80,
    targetRatio: 0.60
  },

  // Retention (Provenance)
  retention: {
    hot: {
      days: 30,
      storage: 'sqlite'
    },
    warm: {
      days: 90,
      storage: 's3'
    },
    cold: {
      storage: 'graph'
    }
  },

  // Three-Stage Pipeline (SimpleMem)
  pipeline: {
    windowSize: 5,
    overlapSize: 2,
    densityThreshold: 0.3,
    similarityThreshold: 0.85
  },

  // Terminology
  terminology: {
    minTermFrequency: 3,
    extractionBatchSize: 100
  }
};

// ============================================================================
// Environment-based Configuration
// ============================================================================

export function loadConfig(): typeof DEFAULT_CONFIG {
  const env = (typeof process !== 'undefined' && process.env) ? process.env : {};
  return {
    ...DEFAULT_CONFIG,
    worker: {
      ...DEFAULT_CONFIG.worker,
      port: parseInt(env.MEMORY_WORKER_PORT || '37777'),
      host: env.MEMORY_WORKER_HOST || 'localhost',
      llm: {
        ...DEFAULT_CONFIG.worker.llm,
        apiKey: env.OPENAI_API_KEY || ''
      }
    },
    storage: {
      ...DEFAULT_CONFIG.storage,
      sqlite: {
        path: env.MEMORY_DB_PATH || './data/memory.db'
      },
      graphStore: {
        provider: 'neo4j' as const,
        url: env.NEO4J_URL || 'bolt://localhost:7687',
        username: env.NEO4J_USER || 'neo4j',
        password: env.NEO4J_PASSWORD || 'password'
      }
    }
  };
}

// ============================================================================
// Constants
// ============================================================================

export const CONSTANTS = {
  MAX_OBSERVATION_LENGTH: 1000,
  MAX_SESSION_SIZE: 50 * 1024 * 1024, // 50MB
  EMBEDDING_DIMENSION: 1536,
  DEFAULT_PAGE_SIZE: 20,
  MAX_PAGE_SIZE: 100
} as const;
