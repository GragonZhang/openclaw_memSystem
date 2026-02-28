/**
 * OpenClaw Memory System - Core Types
 * Based on MEMORY_SYSTEM_DESIGN.md v3.2
 */

// ============================================================================
// Session & Context Types
// ============================================================================

export interface Session {
  id: string;
  userId: string;
  channelId: string;
  projectId?: string;
  agentType: string;
  startTime: Date;
  endTime?: Date;
  status: 'active' | 'paused' | 'ended';
  workspaceDir: string;
  metadata: SessionMetadata;
}

export interface SessionMetadata {
  totalMessages: number;
  totalToolCalls: number;
  compressionRatio: number;
  lastActivity: Date;
}

// ============================================================================
// Memory Types (Three-Layer Architecture)
// ============================================================================

export interface Observation {
  id: string;
  sessionId: string;
  type: 'tool_result' | 'user_message' | 'agent_message' | 'decision';
  content: string;
  summary?: string;
  facts: string[];
  concepts: string[];
  embedding?: number[];
  timestamp: Date;
  provenanceId: string;
  confidence: number;
  metadata: ObservationMetadata;
}

export interface ObservationMetadata {
  toolName?: string;
  toolInput?: Record<string, unknown>;
  filePath?: string;
  importance: number;
}

export interface SessionSummary {
  sessionId: string;
  content: string;
  keyFacts: string[];
  decisions: string[];
  createdAt: Date;
  provenanceId: string;
}

// ============================================================================
// Layered Compression Types
// ============================================================================

export enum ContextLayer {
  SYSTEM = 'system',
  PROJECT = 'project',
  TASK = 'task',
  WORKING = 'working'
}

export interface LayerConfig {
  budget: number;           // Token budget ratio (0-1)
  compressionRatio: number; // Target compression ratio (0-1)
  priority: Priority;
}

export enum Priority {
  P0_CRITICAL = 0,
  P1_HIGH = 1,
  P2_MEDIUM = 2,
  P3_LOW = 3
}

export interface LayerContent {
  layer: ContextLayer;
  tokens: number;
  content: string;
  messages: AgentMessage[];
}

export interface CompressionResult {
  layer: ContextLayer;
  originalTokens: number;
  compressedTokens: number;
  ratio: number;
  strategy: string;
}

export interface AgentMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  name?: string;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
}

export interface ToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
}

// ============================================================================
// Three-Stage Pipeline Types (SimpleMem-inspired)
// ============================================================================

export interface MemoryUnit {
  id: string;
  dialogues: Dialogue[];
  embedding: number[];
  density: number;
  timestamp: Date;
  metadata: MemoryUnitMetadata;
}

export interface Dialogue {
  id: string;
  role: string;
  content: string;
  timestamp: Date;
}

export interface MemoryUnitMetadata {
  keywords: string[];
  entities: string[];
  topics: string[];
}

export interface RetrievalIntent {
  type: 'code' | 'debug' | 'explain' | 'decision' | 'general';
  confidence: number;
}

export interface RetrievalPlan {
  scopes: string[];
  recency: 'recent' | 'all';
  maxTokens: number;
  minRelevance: number;
}

// ============================================================================
// Provenance Types (PROV-O aligned)
// ============================================================================

export interface ProvenanceRecord {
  id: string;
  entityType: 'observation' | 'summary' | 'term';
  entityId: string;
  wasDerivedFrom: ProvenanceSource[];
  wasGeneratedBy: ProvenanceActivity;
  wasAttributedTo: string;
  used: string[];
  timestamp: Date;
}

export interface ProvenanceSource {
  type: 'session' | 'reference' | 'observation';
  id: string;
  quote?: string;
}

export interface ProvenanceActivity {
  type: string;
  agent: string;
  timestamp: Date;
  parameters: Record<string, unknown>;
}

// ============================================================================
// Knowledge Ownership Types
// ============================================================================

export type KnowledgeScope = 'user' | 'agent' | 'global';

export interface KnowledgeAccess {
  scope: KnowledgeScope;
  owner: string;
  readableBy: string[];
  writableBy: string[];
}

export interface UserMemory {
  userId: string;
  preferences: UserPreferences;
  history: SessionReference[];
  projects: ProjectReference[];
}

export interface UserPreferences {
  language: string;
  codeStyle: string;
  detailLevel: 'concise' | 'detailed' | 'verbose';
  [key: string]: unknown;
}

export interface AgentMemory {
  agentType: string;
  skillLearnings: SkillLearning[];
  toolPatterns: ToolPattern[];
  errorStrategies: ErrorStrategy[];
}

export interface SkillLearning {
  skillId: string;
  successRate: number;
  commonPatterns: string[];
  lastUpdated: Date;
}

export interface ToolPattern {
  toolName: string;
  parameterPreferences: Record<string, unknown>;
  usageFrequency: number;
}

export interface ErrorStrategy {
  errorPattern: string;
  fixStrategy: string;
  successRate: number;
}

// ============================================================================
// Terminology Types (SKOS-aligned)
// ============================================================================

export interface TerminologyLibrary {
  id: string;
  domain: string;
  version: string;
  createdBy: string;
  terms: Term[];
}

export interface Term {
  id: string;
  prefLabel: Record<string, string>;  // lang -> label
  altLabel: Record<string, string[]>;
  definition: Record<string, string>;
  source?: string;
  status: 'active' | 'deprecated' | 'draft';
  broader?: string[];
  narrower?: string[];
  related?: string[];
  exactMatch?: string[];
  createdAt: Date;
  updatedAt: Date;
  provenanceId: string;
}

// ============================================================================
// Storage Types
// ============================================================================

export interface StorageConfig {
  sqlite: SQLiteConfig;
  vectorStore: VectorStoreConfig;
  graphStore?: GraphStoreConfig;
}

export interface SQLiteConfig {
  path: string;
}

export interface VectorStoreConfig {
  provider: 'chroma' | 'faiss' | 'qdrant';
  dimension: number;
  collectionName: string;
}

export interface GraphStoreConfig {
  provider: 'neo4j' | 'memgraph';
  url: string;
  username: string;
  password: string;
}

// ============================================================================
// Worker Service Types
// ============================================================================

export interface WorkerConfig {
  port: number;
  host: string;
  maxRetries: number;
  timeout: number;
  llm: LLMConfig;
}

export interface LLMConfig {
  provider: 'openai' | 'anthropic';
  model: string;
  apiKey: string;
  temperature: number;
}

export interface CompressionRequest {
  sessionId: string;
  type: 'observation' | 'summary';
  content: string;
  metadata: Record<string, unknown>;
}

export interface CompressionResponse {
  success: boolean;
  compressed: string;
  facts: string[];
  concepts: string[];
  summary: string;
  error?: string;
}

// ============================================================================
// Plugin Event Types (OpenClaw Integration)
// ============================================================================

export interface OpenClawPluginApi {
  on: (event: OpenClawEvent, handler: EventHandler) => void;
  emit: (event: string, data: unknown) => void;
}

export type OpenClawEvent = 
  | 'session_start'
  | 'before_agent_start'
  | 'tool_result_persist'
  | 'agent_end'
  | 'after_compaction'
  | 'session_end';

export type EventHandler = (event: EventPayload, context: EventContext) => void | Promise<void>;

export interface EventPayload {
  type: string;
  timestamp: number;
  data: unknown;
}

export interface EventContext {
  sessionKey: string;
  workspaceDir: string;
  userId: string;
  agentType: string;
}

export interface ToolResultEvent {
  toolName: string;
  params?: Record<string, unknown>;
  result: unknown;
  message?: AgentMessage;
}

// ============================================================================
// Utility Types
// ============================================================================

export interface SessionReference {
  sessionId: string;
  startTime: Date;
  summary: string;
}

export interface ProjectReference {
  projectId: string;
  name: string;
  lastAccessed: Date;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface SearchFilters {
  userId?: string;
  agentType?: string;
  projectId?: string;
  startTime?: Date;
  endTime?: Date;
  types?: string[];
}
