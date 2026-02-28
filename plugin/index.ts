/**
 * OpenClaw Memory Plugin
 * Event-driven integration with OpenClaw Gateway
 */

import type { 
  OpenClawPluginApi, 
  EventHandler, 
  EventContext, 
  ToolResultEvent,
  Session
} from '../core/types.js';
import { MemoryWorker } from '../worker/index.js';
import { SQLiteStorage } from '../storage/sqlite.js';
import { CompressionPipeline } from '../core/compression.js';
import { DEFAULT_CONFIG } from '../core/config.js';

export class MemoryPlugin {
  private api: OpenClawPluginApi;
  private worker: MemoryWorker;
  private storage: SQLiteStorage;
  private pipeline: CompressionPipeline;

  constructor(api: OpenClawPluginApi) {
    this.api = api;
    this.worker = new MemoryWorker();
    this.storage = new SQLiteStorage();
    this.pipeline = new CompressionPipeline();
  }

  initialize(): void {
    // Register event handlers
    this.api.on('session_start', this.handleSessionStart.bind(this));
    this.api.on('before_agent_start', this.handleBeforeAgentStart.bind(this));
    this.api.on('tool_result_persist', this.handleToolResult.bind(this));
    this.api.on('agent_end', this.handleAgentEnd.bind(this));
    this.api.on('session_end', this.handleSessionEnd.bind(this));

    console.log('[MemoryPlugin] Initialized');
  }

  private async handleSessionStart(event: any, ctx: EventContext): Promise<void> {
    console.log(`[MemoryPlugin] Session started: ${ctx.sessionKey}`);
    
    const session: Session = {
      id: ctx.sessionKey,
      userId: ctx.userId,
      channelId: 'default',
      agentType: ctx.agentType,
      startTime: new Date(),
      status: 'active',
      workspaceDir: ctx.workspaceDir,
      metadata: {
        totalMessages: 0,
        totalToolCalls: 0,
        compressionRatio: 0,
        lastActivity: new Date()
      }
    };

    this.storage.createSession(session);

    // Initialize session in worker
    await fetch(`http://localhost:${DEFAULT_CONFIG.worker.port}/api/sessions/init`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: ctx.sessionKey,
        project: 'default',
        prompt: ''
      })
    });
  }

  private async handleBeforeAgentStart(event: any, ctx: EventContext): Promise<void> {
    console.log(`[MemoryPlugin] Before agent start: ${ctx.sessionKey}`);
    
    // Load context from memory
    const context = await fetch(`http://localhost:${DEFAULT_CONFIG.worker.port}/api/context/inject`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        project: 'default',
        userId: ctx.userId
      })
    }).then(r => r.text());

    // Write to MEMORY.md
    await this.syncMemoryToWorkspace(ctx.workspaceDir, context);
  }

  private async handleToolResult(event: ToolResultEvent, ctx: EventContext): Promise<void> {
    // Skip memory tools to prevent recursion
    if (event.toolName?.startsWith('memory_')) return;

    console.log(`[MemoryPlugin] Tool result: ${event.toolName}`);

    // Extract tool response text
    const toolResponse = this.extractToolResponse(event.result);
    
    // Truncate if too long
    const truncated = toolResponse.length > 1000 
      ? toolResponse.substring(0, 1000) + '...' 
      : toolResponse;

    // Fire-and-forget to worker
    fetch(`http://localhost:${DEFAULT_CONFIG.worker.port}/api/sessions/observations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: ctx.sessionKey,
        type: 'tool_result',
        content: truncated,
        metadata: {
          toolName: event.toolName,
          toolInput: event.params,
          timestamp: Date.now()
        }
      })
    }).catch(err => console.error('[MemoryPlugin] Worker error:', err));

    // Sync to workspace
    await this.syncMemoryToWorkspace(ctx.workspaceDir, `Tool: ${event.toolName}\n${truncated}`);
  }

  private async handleAgentEnd(event: any, ctx: EventContext): Promise<void> {
    console.log(`[MemoryPlugin] Agent ended: ${ctx.sessionKey}`);

    // Generate summary
    const summary = await fetch(`http://localhost:${DEFAULT_CONFIG.worker.port}/api/sessions/summarize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: ctx.sessionKey,
        messages: event.messages || []
      })
    }).then(r => r.json());

    // Save summary
    this.storage.saveSummary({
      sessionId: ctx.sessionKey,
      content: summary.summary,
      keyFacts: [],
      decisions: [],
      createdAt: new Date(),
      provenanceId: `prov_summary_${ctx.sessionKey}`
    });
  }

  private async handleSessionEnd(event: any, ctx: EventContext): Promise<void> {
    console.log(`[MemoryPlugin] Session ended: ${ctx.sessionKey}`);
    
    this.storage.updateSession(ctx.sessionKey, {
      endTime: new Date(),
      status: 'ended'
    });
  }

  private extractToolResponse(result: unknown): string {
    if (typeof result === 'string') return result;
    if (typeof result === 'object' && result !== null) {
      return JSON.stringify(result);
    }
    return String(result);
  }

  private async syncMemoryToWorkspace(workspaceDir: string, content: string): Promise<void> {
    // In production: write to MEMORY.md file
    console.log(`[MemoryPlugin] Syncing to workspace: ${workspaceDir}`);
    console.log(`Content: ${content.substring(0, 100)}...`);
  }
}

// Plugin entry point
export default function memoryPlugin(api: OpenClawPluginApi): void {
  const plugin = new MemoryPlugin(api);
  plugin.initialize();
}
