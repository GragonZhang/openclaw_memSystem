/**
 * SQLite Storage Layer
 * Hot storage for observations, summaries, and metadata
 */

/// <reference lib="es2020" />

declare const Buffer: { from(data: ArrayBuffer): Uint8Array };

interface DatabaseConstructor {
  new(path: string): DatabaseInstance;
}

interface DatabaseInstance {
  exec(sql: string): void;
  prepare(sql: string): Statement;
  close(): void;
}

interface Statement {
  run(...params: any[]): { changes: number };
  get(...params: any[]): any;
  all(...params: any[]): any[];
}

declare const Database: DatabaseConstructor;

import type { Observation, SessionSummary, Session, SearchFilters } from '../core/types.js';

export class SQLiteStorage {
  private db: DatabaseInstance;

  constructor(dbPath: string = './data/memory.db') {
    this.db = new Database(dbPath);
    this.initSchema();
  }

  private initSchema(): void {
    // Sessions table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        channel_id TEXT NOT NULL,
        project_id TEXT,
        agent_type TEXT NOT NULL,
        start_time INTEGER NOT NULL,
        end_time INTEGER,
        status TEXT DEFAULT 'active',
        workspace_dir TEXT NOT NULL,
        total_messages INTEGER DEFAULT 0,
        total_tool_calls INTEGER DEFAULT 0,
        compression_ratio REAL DEFAULT 0,
        last_activity INTEGER,
        created_at INTEGER DEFAULT (unixepoch())
      );
      CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
      CREATE INDEX IF NOT EXISTS idx_sessions_status ON sessions(status);
      CREATE INDEX IF NOT EXISTS idx_sessions_time ON sessions(start_time);
    `);

    // Observations table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS observations (
        id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL,
        type TEXT NOT NULL,
        content TEXT NOT NULL,
        summary TEXT,
        facts TEXT, -- JSON array
        concepts TEXT, -- JSON array
        embedding BLOB, -- Binary embedding data
        timestamp INTEGER NOT NULL,
        provenance_id TEXT NOT NULL,
        confidence REAL DEFAULT 0.5,
        tool_name TEXT,
        tool_input TEXT, -- JSON
        file_path TEXT,
        importance REAL DEFAULT 0.5,
        created_at INTEGER DEFAULT (unixepoch()),
        FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_obs_session ON observations(session_id);
      CREATE INDEX IF NOT EXISTS idx_obs_type ON observations(type);
      CREATE INDEX IF NOT EXISTS idx_obs_time ON observations(timestamp);
      CREATE INDEX IF NOT EXISTS idx_obs_prov ON observations(provenance_id);
    `);

    // Session summaries table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS session_summaries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id TEXT NOT NULL UNIQUE,
        content TEXT NOT NULL,
        key_facts TEXT, -- JSON array
        decisions TEXT, -- JSON array
        created_at INTEGER DEFAULT (unixepoch()),
        provenance_id TEXT NOT NULL,
        FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_sum_session ON session_summaries(session_id);
    `);

    // User preferences table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS user_preferences (
        user_id TEXT PRIMARY KEY,
        language TEXT DEFAULT 'zh',
        code_style TEXT,
        detail_level TEXT DEFAULT 'detailed',
        preferences TEXT, -- JSON object for extensibility
        updated_at INTEGER DEFAULT (unixepoch())
      );
    `);

    // Agent learnings table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS agent_learnings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        agent_type TEXT NOT NULL,
        skill_id TEXT NOT NULL,
        success_rate REAL DEFAULT 0,
        common_patterns TEXT, -- JSON array
        last_updated INTEGER DEFAULT (unixepoch()),
        UNIQUE(agent_type, skill_id)
      );
      CREATE INDEX IF NOT EXISTS idx_learn_agent ON agent_learnings(agent_type);
    `);

    // Terminology usage tracking
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS term_usage (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        term_id TEXT NOT NULL,
        session_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        used_at INTEGER DEFAULT (unixepoch()),
        context TEXT,
        FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_term_usage_term ON term_usage(term_id);
      CREATE INDEX IF NOT EXISTS idx_term_usage_user ON term_usage(user_id);
    `);
  }

  // Session operations
  createSession(session: Omit<Session, 'metadata'>): void {
    const stmt = this.db.prepare(`
      INSERT INTO sessions (id, user_id, channel_id, project_id, agent_type, 
        start_time, status, workspace_dir)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      session.id,
      session.userId,
      session.channelId,
      session.projectId || null,
      session.agentType,
      Math.floor(session.startTime.getTime() / 1000),
      session.status,
      session.workspaceDir
    );
  }

  getSession(id: string): Session | undefined {
    const row = this.db.prepare('SELECT * FROM sessions WHERE id = ?').get(id) as any;
    if (!row) return undefined;
    return this.rowToSession(row);
  }

  updateSession(id: string, updates: Partial<Session>): void {
    const fields: string[] = [];
    const values: any[] = [];

    if (updates.endTime) {
      fields.push('end_time = ?');
      values.push(Math.floor(updates.endTime.getTime() / 1000));
    }
    if (updates.status) {
      fields.push('status = ?');
      values.push(updates.status);
    }

    if (fields.length > 0) {
      const stmt = this.db.prepare(`UPDATE sessions SET ${fields.join(', ')} WHERE id = ?`);
      stmt.run(...values, id);
    }
  }

  // Observation operations
  saveObservation(obs: Observation): void {
    const stmt = this.db.prepare(`
      INSERT INTO observations (id, session_id, type, content, summary, 
        facts, concepts, embedding, timestamp, provenance_id, confidence,
        tool_name, tool_input, file_path, importance)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      obs.id,
      obs.sessionId,
      obs.type,
      obs.content,
      obs.summary || null,
      JSON.stringify(obs.facts),
      JSON.stringify(obs.concepts),
      obs.embedding ? Buffer.from(new Float32Array(obs.embedding).buffer) : null,
      Math.floor(obs.timestamp.getTime() / 1000),
      obs.provenanceId,
      obs.confidence,
      obs.metadata.toolName || null,
      obs.metadata.toolInput ? JSON.stringify(obs.metadata.toolInput) : null,
      obs.metadata.filePath || null,
      obs.metadata.importance
    );
  }

  getObservationsBySession(sessionId: string, limit: number = 100): Observation[] {
    const rows = this.db.prepare(
      'SELECT * FROM observations WHERE session_id = ? ORDER BY timestamp DESC LIMIT ?'
    ).all(sessionId, limit) as any[];
    return rows.map(r => this.rowToObservation(r));
  }

  searchObservations(filters: SearchFilters, limit: number = 20): Observation[] {
    let query = 'SELECT * FROM observations WHERE 1=1';
    const params: any[] = [];

    if (filters.userId) {
      query += ' AND session_id IN (SELECT id FROM sessions WHERE user_id = ?)';
      params.push(filters.userId);
    }
    if (filters.startTime) {
      query += ' AND timestamp >= ?';
      params.push(Math.floor(filters.startTime.getTime() / 1000));
    }
    if (filters.endTime) {
      query += ' AND timestamp <= ?';
      params.push(Math.floor(filters.endTime.getTime() / 1000));
    }
    if (filters.types && filters.types.length > 0) {
      query += ` AND type IN (${filters.types.map(() => '?').join(',')})`;
      params.push(...filters.types);
    }

    query += ' ORDER BY timestamp DESC LIMIT ?';
    params.push(limit);

    const rows = this.db.prepare(query).all(...params) as any[];
    return rows.map(r => this.rowToObservation(r));
  }

  // Summary operations
  saveSummary(summary: SessionSummary): void {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO session_summaries 
      (session_id, content, key_facts, decisions, provenance_id)
      VALUES (?, ?, ?, ?, ?)
    `);
    stmt.run(
      summary.sessionId,
      summary.content,
      JSON.stringify(summary.keyFacts),
      JSON.stringify(summary.decisions),
      summary.provenanceId
    );
  }

  getSummary(sessionId: string): SessionSummary | undefined {
    const row = this.db.prepare('SELECT * FROM session_summaries WHERE session_id = ?').get(sessionId) as any;
    if (!row) return undefined;
    return {
      sessionId: row.session_id,
      content: row.content,
      keyFacts: JSON.parse(row.key_facts || '[]'),
      decisions: JSON.parse(row.decisions || '[]'),
      createdAt: new Date(row.created_at * 1000),
      provenanceId: row.provenance_id
    };
  }

  // Cleanup operations
  deleteOldObservations(beforeDate: Date): number {
    const stmt = this.db.prepare('DELETE FROM observations WHERE timestamp < ?');
    const result = stmt.run(Math.floor(beforeDate.getTime() / 1000));
    return result.changes;
  }

  close(): void {
    this.db.close();
  }

  // Helpers
  private rowToSession(row: any): Session {
    return {
      id: row.id,
      userId: row.user_id,
      channelId: row.channel_id,
      projectId: row.project_id,
      agentType: row.agent_type,
      startTime: new Date(row.start_time * 1000),
      endTime: row.end_time ? new Date(row.end_time * 1000) : undefined,
      status: row.status,
      workspaceDir: row.workspace_dir,
      metadata: {
        totalMessages: row.total_messages,
        totalToolCalls: row.total_tool_calls,
        compressionRatio: row.compression_ratio,
        lastActivity: new Date(row.last_activity * 1000)
      }
    };
  }

  private rowToObservation(row: any): Observation {
    return {
      id: row.id,
      sessionId: row.session_id,
      type: row.type,
      content: row.content,
      summary: row.summary,
      facts: JSON.parse(row.facts || '[]'),
      concepts: JSON.parse(row.concepts || '[]'),
      embedding: row.embedding ? Array.from(new Float32Array(row.embedding.buffer)) : undefined,
      timestamp: new Date(row.timestamp * 1000),
      provenanceId: row.provenance_id,
      confidence: row.confidence,
      metadata: {
        toolName: row.tool_name,
        toolInput: row.tool_input ? JSON.parse(row.tool_input) : undefined,
        filePath: row.file_path,
        importance: row.importance
      }
    };
  }
}
