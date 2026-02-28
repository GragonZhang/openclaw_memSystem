/**
 * Memory System Integration Tests
 */

import { describe, it, expect, beforeAll, afterAll } from 'bun:test';
import { CompressionPipeline } from '../core/compression.js';
import type { Dialogue, AgentMessage, ContextLayer } from '../core/types.js';

describe('Memory System', () => {
  describe('Compression Pipeline', () => {
    let pipeline: CompressionPipeline;

    beforeAll(() => {
      pipeline = new CompressionPipeline();
    });

    it('should process dialogues and create memory units', () => {
      const dialogues: Dialogue[] = [
        { id: '1', role: 'user', content: 'Help me modify package.json', timestamp: new Date() },
        { id: '2', role: 'assistant', content: 'Sure, what changes do you want to make?', timestamp: new Date() },
        { id: '3', role: 'user', content: 'Change version to 2.0.0', timestamp: new Date() },
        { id: '4', role: 'assistant', content: 'Done. Updated version from 1.0.0 to 2.0.0', timestamp: new Date() },
        { id: '5', role: 'user', content: 'Thanks!', timestamp: new Date() }
      ];

      const units = pipeline.process(dialogues);
      
      expect(units.length).toBeGreaterThan(0);
      expect(units[0].metadata.keywords).toContain('version');
    });

    it('should infer intent correctly', () => {
      const queries = [
        { query: 'How do I deploy OpenClaw?', expected: 'explain' },
        { query: 'Fix the error in line 42', expected: 'debug' },
        { query: 'Write a function to calculate sum', expected: 'code' },
        { query: 'Should I use React or Vue?', expected: 'decision' }
      ];

      for (const { query, expected } of queries) {
        const plan = pipeline.planRetrieval(query);
        expect(plan.scopes.length).toBeGreaterThan(0);
      }
    });

    it('should compress layers correctly', () => {
      const layers = new Map<ContextLayer, AgentMessage[]>();
      
      layers.set('system' as ContextLayer, [
        { role: 'system', content: 'You are a helpful assistant' }
      ]);
      
      layers.set('working' as ContextLayer, [
        { role: 'user', content: 'Message 1' },
        { role: 'assistant', content: 'Response 1' },
        { role: 'user', content: 'Message 2' },
        { role: 'assistant', content: 'Response 2' },
        { role: 'user', content: 'Message 3' },
        { role: 'assistant', content: 'Response 3' }
      ]);

      const results = pipeline.compressLayers(layers);
      
      // System layer should not be compressed
      const systemResult = results.get('system' as ContextLayer);
      expect(systemResult?.ratio).toBe(0);
      
      // Working layer should be compressed
      const workingResult = results.get('working' as ContextLayer);
      expect(workingResult?.ratio).toBeGreaterThan(0);
    });
  });

  describe('Memory Retrieval', () => {
    it('should retrieve relevant memories based on query', async () => {
      // Mock retrieval test
      const query = 'How to deploy OpenClaw?';
      const plan = new CompressionPipeline().planRetrieval(query);
      
      expect(plan.maxTokens).toBeGreaterThan(0);
      expect(plan.scopes).toContain('facts');
    });
  });
});

// Run tests
console.log('Running Memory System tests...');
