export interface LogEntry {
  timestamp: string;
  source: 'user' | 'system' | 'tool';
  message: string;
  type?: 'info' | 'success' | 'warning' | 'error';
}

export interface Task {
  id: string;
  title: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  createdAt: string;
  progress?: number; // 0-100
  output?: string; // Command output or result
  type: 'ui' | 'system'; // UI tasks vs system tasks
  priority?: 'alta' | 'media' | 'baixa'; // Task priority
  category?: string; // Task category (e.g., educacao, desenvolvimento)
}

export enum AgentStatus {
  DISCONNECTED = 'disconnected',
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
  LISTENING = 'listening',
  SPEAKING = 'speaking',
  PROCESSING = 'processing',
  ERROR = 'error'
}
