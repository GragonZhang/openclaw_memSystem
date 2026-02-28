/**
 * Memory Worker Service
 * HTTP service for AI compression and memory operations
 * Port: 37777
 */

import { serve, type Server } from 'bun';
import { loadConfig } from '../core/config.js';
import type { CompressionRequest, CompressionResponse, WorkerConfig } from '../core/types.js';

export class MemoryWorker {
  private server: Server | null = null;
  private config: WorkerConfig;

  constructor() {
    this.config = loadConfig().worker;
  }

  start(): void {
    this.server = serve({
      port: this.config.port,
      hostname: this.config.host,
      routes: {
        '/health': () => new Response(JSON.stringify({ status: 'ok', timestamp: Date.now() }), {
          headers: { 'Content-Type': 'application/json' }
        }),

        '/api/sessions/init': async (req) => {
          try {
            const body = await req.json();
            console.log(`[Worker] Initializing session: ${body.sessionId}`);
            return Response.json({ success: true, sessionId: body.sessionId });
          } catch (error) {
            return Response.json({ success: false, error: String(error) }, { status: 400 });
          }
        },

        '/api/sessions/observations': async (req) => {
          try {
            const body = await req.json() as CompressionRequest;
            const result = await this.compressObservation(body);
            return Response.json(result);
          } catch (error) {
            return Response.json({ 
              success: false, 
              error: String(error) 
            } as CompressionResponse, { status: 500 });
          }
        },

        '/api/sessions/summarize': async (req) => {
          try {
            const body = await req.json();
            const summary = await this.generateSummary(body.messages);
            return Response.json({ success: true, summary });
          } catch (error) {
            return Response.json({ success: false, error: String(error) }, { status: 500 });
          }
        },

        '/api/context/inject': async (req) => {
          try {
            const { project, userId } = await req.json();
            const context = await this.buildContext(project, userId);
            return new Response(context);
          } catch (error) {
            return Response.json({ success: false, error: String(error) }, { status: 500 });
          }
        }
      },
      fetch(req) {
        return new Response('Not Found', { status: 404 });
      }
    });

    console.log(`[Worker] Memory Worker running on http://${this.config.host}:${this.config.port}`);
  }

  private async compressObservation(request: CompressionRequest): Promise<CompressionResponse> {
    console.log(`[Worker] Compressing observation for session: ${request.sessionId}`);
    
    // Simulate AI compression (in production, call LLM API)
    const compressed = this.simulateCompression(request.content);
    
    return {
      success: true,
      compressed: compressed.summary,
      facts: compressed.facts,
      concepts: compressed.concepts,
      summary: compressed.summary
    };
  }

  private simulateCompression(content: string): { facts: string[]; concepts: string[]; summary: string } {
    // Simple extraction for demo purposes
    const facts: string[] = [];
    const concepts: string[] = [];
    
    // Extract file modifications
    if (content.includes('package.json')) {
      facts.push('Modified package.json');
      concepts.push('package.json', 'npm', 'configuration');
    }
    
    // Extract version changes
    const versionMatch = content.match(/version.*?(\d+\.\d+\.\d+)/);
    if (versionMatch) {
      facts.push(`Version changed to ${versionMatch[1]}`);
    }
    
    return {
      facts: facts.length > 0 ? facts : ['Action performed'],
      concepts: concepts.length > 0 ? concepts : ['general'],
      summary: content.length > 100 ? content.substring(0, 100) + '...' : content
    };
  }

  private async generateSummary(messages: any[]): Promise<string> {
    // In production: call LLM to generate summary
    const toolCalls = messages.filter(m => m.role === 'tool').length;
    const userMsgs = messages.filter(m => m.role === 'user').length;
    
    return `Session summary: ${userMsgs} user messages, ${toolCalls} tool calls. ` +
           `Key activities include code modifications and configuration updates.`;
  }

  private async buildContext(project: string, userId: string): Promise<string> {
    // In production: retrieve relevant memories from storage
    return `[Context for project: ${project}, user: ${userId}]\n\n` +
           `Relevant memories:\n` +
           `- Previous deployment configurations\n` +
           `- User preferences for ${project}\n` +
           `- Common patterns and best practices`;
  }

  stop(): void {
    if (this.server) {
      this.server.stop();
      console.log('[Worker] Memory Worker stopped');
    }
  }
}

// Start if run directly
if (import.meta.main) {
  const worker = new MemoryWorker();
  worker.start();
  
  process.on('SIGINT', () => {
    worker.stop();
    process.exit(0);
  });
}

declare const process: { on(event: string, handler: () => void): void; exit(code: number): void };
