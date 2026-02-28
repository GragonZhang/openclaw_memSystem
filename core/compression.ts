/**
 * Three-Stage Compression Pipeline
 * Based on SimpleMem architecture
 */

import type { MemoryUnit, Dialogue, RetrievalIntent, RetrievalPlan, AgentMessage, ContextLayer, CompressionResult } from './types.js';
import { DEFAULT_CONFIG } from './config.js';

// ============================================================================
// Stage 1: Semantic Density Gating
// ============================================================================

export class SemanticDensityGating {
  private windowSize: number;
  private overlapSize: number;
  private densityThreshold: number;

  constructor() {
    this.windowSize = DEFAULT_CONFIG.pipeline.windowSize;
    this.overlapSize = DEFAULT_CONFIG.pipeline.overlapSize;
    this.densityThreshold = DEFAULT_CONFIG.pipeline.densityThreshold;
  }

  processDialogues(dialogues: Dialogue[]): MemoryUnit[] {
    const units: MemoryUnit[] = [];
    const stepSize = Math.max(1, this.windowSize - this.overlapSize);

    for (let i = 0; i < dialogues.length; i += stepSize) {
      const window = dialogues.slice(i, i + this.windowSize);
      const density = this.calculateDensity(window);

      if (density > this.densityThreshold) {
        units.push(this.createMemoryUnit(window, density));
      }
    }

    return units;
  }

  private calculateDensity(window: Dialogue[]): number {
    const text = window.map(d => d.content).join(' ');
    const words = text.toLowerCase().split(/\s+/);
    
    // 1. Vocabulary diversity
    const uniqueWords = new Set(words).size;
    const vocabDiversity = uniqueWords / words.length;

    // 2. Entity density (simple heuristic: capitalized words)
    const entities = text.match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\b/g) || [];
    const entityDensity = entities.length / words.length;

    // 3. Information markers
    const infoMarkers = ['modified', 'created', 'deleted', 'updated', 'changed', 'added', 'removed'];
    const markerCount = infoMarkers.reduce((count, marker) => 
      count + (text.toLowerCase().includes(marker) ? 1 : 0), 0);
    const markerDensity = markerCount / infoMarkers.length;

    // Weighted sum
    return (vocabDiversity * 0.4) + (entityDensity * 0.3) + (markerDensity * 0.3);
  }

  private createMemoryUnit(window: Dialogue[], density: number): MemoryUnit {
    const text = window.map(d => `${d.role}: ${d.content}`).join('\n');
    
    return {
      id: `unit_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      dialogues: window,
      embedding: [], // Will be filled by vectorizer
      density,
      timestamp: new Date(),
      metadata: {
        keywords: this.extractKeywords(text),
        entities: this.extractEntities(text),
        topics: this.extractTopics(text)
      }
    };
  }

  private extractKeywords(text: string): string[] {
    const stopWords = new Set(['the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being']);
    const words = text.toLowerCase().match(/\b[a-z]+\b/g) || [];
    const freq: Record<string, number> = {};
    
    words.forEach(word => {
      if (!stopWords.has(word) && word.length > 3) {
        freq[word] = (freq[word] || 0) + 1;
      }
    });

    return Object.entries(freq)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([word]) => word);
  }

  private extractEntities(text: string): string[] {
    // Simple entity extraction
    const patterns = [
      /\b([A-Z][a-zA-Z0-9]*(?:\.[a-zA-Z0-9]+)+)\b/g,  // File paths
      /\b([A-Z][a-z]+(?:[A-Z][a-z]+)+)\b/g,             // CamelCase
      /\b([a-z]+_[a-z_]+)\b/g                           // snake_case
    ];
    
    const entities: string[] = [];
    patterns.forEach(pattern => {
      const matches = text.match(pattern) || [];
      entities.push(...matches);
    });
    
    return [...new Set(entities)].slice(0, 5);
  }

  private extractTopics(text: string): string[] {
    const topicIndicators: Record<string, string[]> = {
      'code': ['function', 'class', 'import', 'export', 'const', 'let', 'var'],
      'deployment': ['deploy', 'release', 'publish', 'build', 'pipeline'],
      'configuration': ['config', 'settings', 'env', 'variable', 'parameter'],
      'debugging': ['error', 'bug', 'fix', 'issue', 'debug', 'log']
    };

    const textLower = text.toLowerCase();
    const topics: string[] = [];

    Object.entries(topicIndicators).forEach(([topic, indicators]) => {
      if (indicators.some(ind => textLower.includes(ind))) {
        topics.push(topic);
      }
    });

    return topics;
  }
}

// ============================================================================
// Stage 2: Online Semantic Synthesis
// ============================================================================

export class OnlineSemanticSynthesis {
  private similarityThreshold: number;

  constructor() {
    this.similarityThreshold = DEFAULT_CONFIG.pipeline.similarityThreshold;
  }

  synthesize(units: MemoryUnit[]): MemoryUnit[] {
    const synthesized: MemoryUnit[] = [];

    for (const unit of units) {
      const similarUnits = this.findSimilarUnits(unit, synthesized);

      if (similarUnits.length > 0) {
        // Merge with similar units
        const merged = this.mergeUnits([unit, ...similarUnits]);
        // Replace old units with merged
        this.replaceUnits(synthesized, similarUnits, merged);
      } else {
        synthesized.push(unit);
      }
    }

    return synthesized;
  }

  private findSimilarUnits(unit: MemoryUnit, pool: MemoryUnit[]): MemoryUnit[] {
    return pool.filter(u => this.calculateSimilarity(unit, u) > this.similarityThreshold);
  }

  private calculateSimilarity(a: MemoryUnit, b: MemoryUnit): number {
    // Jaccard similarity on keywords
    const aKeywords = new Set(a.metadata.keywords);
    const bKeywords = new Set(b.metadata.keywords);
    
    const intersection = new Set([...aKeywords].filter(x => bKeywords.has(x)));
    const union = new Set([...aKeywords, ...bKeywords]);
    
    const keywordSim = intersection.size / union.size;

    // Topic overlap
    const aTopics = new Set(a.metadata.topics);
    const bTopics = new Set(b.metadata.topics);
    const topicOverlap = [...aTopics].filter(t => bTopics.has(t)).length;
    const topicSim = topicOverlap / Math.max(aTopics.size, bTopics.size);

    return (keywordSim * 0.6) + (topicSim * 0.4);
  }

  private mergeUnits(units: MemoryUnit[]): MemoryUnit {
    const allDialogues = units.flatMap(u => u.dialogues);
    const allKeywords = [...new Set(units.flatMap(u => u.metadata.keywords))];
    const allEntities = [...new Set(units.flatMap(u => u.metadata.entities))];
    const allTopics = [...new Set(units.flatMap(u => u.metadata.topics))];

    return {
      id: `merged_${Date.now()}`,
      dialogues: allDialogues,
      embedding: [], // Recalculate
      density: Math.max(...units.map(u => u.density)),
      timestamp: new Date(),
      metadata: {
        keywords: allKeywords.slice(0, 10),
        entities: allEntities.slice(0, 10),
        topics: allTopics
      }
    };
  }

  private replaceUnits(pool: MemoryUnit[], oldUnits: MemoryUnit[], newUnit: MemoryUnit): void {
    const oldIds = new Set(oldUnits.map(u => u.id));
    // Remove old units
    for (let i = pool.length - 1; i >= 0; i--) {
      if (oldIds.has(pool[i].id)) {
        pool.splice(i, 1);
      }
    }
    // Add merged unit
    pool.push(newUnit);
  }
}

// ============================================================================
// Stage 3: Intent-Aware Retrieval Planning
// ============================================================================

export class IntentAwareRetrieval {
  inferIntent(query: string): RetrievalIntent {
    const patterns: Record<string, RegExp> = {
      code: /code|function|class|implement|write|create.*file/i,
      debug: /error|bug|fix|issue|debug|fail|exception/i,
      explain: /explain|how|why|what|describe|tell me about/i,
      decision: /decide|choose|recommend|should|which.*better/i
    };

    for (const [intent, pattern] of Object.entries(patterns)) {
      if (pattern.test(query)) {
        return { type: intent as RetrievalIntent['type'], confidence: 0.8 };
      }
    }

    return { type: 'general', confidence: 0.5 };
  }

  planRetrieval(intent: RetrievalIntent): RetrievalPlan {
    const plans: Record<RetrievalIntent['type'], RetrievalPlan> = {
      code: {
        scopes: ['code_blocks', 'tool_results', 'file_modifications'],
        recency: 'all',
        maxTokens: 8000,
        minRelevance: 0.7
      },
      debug: {
        scopes: ['error_logs', 'tool_results', 'decisions'],
        recency: 'recent',
        maxTokens: 4000,
        minRelevance: 0.8
      },
      explain: {
        scopes: ['facts', 'decisions', 'summaries'],
        recency: 'all',
        maxTokens: 6000,
        minRelevance: 0.6
      },
      decision: {
        scopes: ['decisions', 'facts', 'summaries'],
        recency: 'all',
        maxTokens: 5000,
        minRelevance: 0.7
      },
      general: {
        scopes: ['all'],
        recency: 'recent',
        maxTokens: 4000,
        minRelevance: 0.5
      }
    };

    return plans[intent.type];
  }
}

// ============================================================================
// Layered Compression
// ============================================================================

export class LayeredCompressor {
  compress(layers: Map<ContextLayer, AgentMessage[]>): Map<ContextLayer, CompressionResult> {
    const results = new Map<ContextLayer, CompressionResult>();

    for (const [layer, messages] of layers) {
      const config = DEFAULT_CONFIG.layers[layer];
      const originalTokens = this.estimateTokens(messages);
      
      let compressedMessages = messages;
      let compressedTokens = originalTokens;

      if (config.compressionRatio > 0) {
        compressedMessages = this.applyCompression(messages, config.compressionRatio);
        compressedTokens = this.estimateTokens(compressedMessages);
      }

      results.set(layer, {
        layer,
        originalTokens,
        compressedTokens,
        ratio: 1 - (compressedTokens / originalTokens),
        strategy: this.getStrategyName(config.compressionRatio)
      });
    }

    return results;
  }

  private estimateTokens(messages: AgentMessage[]): number {
    // Rough estimation: 4 characters ≈ 1 token
    const text = messages.map(m => m.content).join('');
    return Math.ceil(text.length / 4);
  }

  private applyCompression(messages: AgentMessage[], ratio: number): AgentMessage[] {
    if (ratio === 0) return messages;

    const targetLength = Math.floor(messages.length * (1 - ratio));
    
    // Keep first (system) and last (most recent) messages
    if (messages.length <= targetLength) return messages;

    const systemMsgs = messages.filter(m => m.role === 'system');
    const recentMsgs = messages.slice(-Math.floor(targetLength / 2));
    
    // Summarize middle messages
    const middleStart = systemMsgs.length;
    const middleEnd = messages.length - recentMsgs.length;
    const middleMsgs = messages.slice(middleStart, middleEnd);

    if (middleMsgs.length > 0) {
      const summary: AgentMessage = {
        role: 'assistant',
        content: `[${middleMsgs.length} earlier messages summarized]`
      };
      return [...systemMsgs, summary, ...recentMsgs];
    }

    return [...systemMsgs, ...recentMsgs];
  }

  private getStrategyName(ratio: number): string {
    if (ratio === 0) return 'none';
    if (ratio <= 0.2) return 'light';
    if (ratio <= 0.5) return 'medium';
    return 'heavy';
  }
}

// ============================================================================
// Pipeline Orchestrator
// ============================================================================

export class CompressionPipeline {
  private stage1: SemanticDensityGating;
  private stage2: OnlineSemanticSynthesis;
  private stage3: IntentAwareRetrieval;
  private compressor: LayeredCompressor;

  constructor() {
    this.stage1 = new SemanticDensityGating();
    this.stage2 = new OnlineSemanticSynthesis();
    this.stage3 = new IntentAwareRetrieval();
    this.compressor = new LayeredCompressor();
  }

  process(dialogues: Dialogue[]): MemoryUnit[] {
    // Stage 1: Density gating
    const units = this.stage1.processDialogues(dialogues);
    
    // Stage 2: Semantic synthesis
    const synthesized = this.stage2.synthesize(units);
    
    return synthesized;
  }

  planRetrieval(query: string): RetrievalPlan {
    const intent = this.stage3.inferIntent(query);
    return this.stage3.planRetrieval(intent);
  }

  compressLayers(layers: Map<ContextLayer, AgentMessage[]>): Map<ContextLayer, CompressionResult> {
    return this.compressor.compress(layers);
  }
}
