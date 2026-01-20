/**
 * Agent-S Client for MCP Voice Agent
 * Provides integration with Agent-S computer use capabilities
 */

export interface AgentSResponse {
  id: string;
  type: 'result' | 'screenshot' | 'error';
  result?: any;
  screenshot?: string; // Base64 encoded screenshot
  error?: string;
}

export interface AgentSCommand {
  id: string;
  type: 'execute' | 'screenshot';
  instruction?: string;
}

export class AgentSClient {
  private ws: WebSocket | null = null;
  private isConnected: boolean = false;
  private messageQueue: AgentSCommand[] = [];
  private url: string;
  private onMessageCallback: ((data: AgentSResponse) => void) | null = null;
  private onErrorCallback: ((error: Event) => void) | null = null;

  constructor(url: string = 'ws://localhost:8000/agent-s/ws') {
    this.url = url;
  }

  connect(
    onMessage: (data: AgentSResponse) => void,
    onError: (error: Event) => void
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(this.url);
        
        this.ws.onopen = () => {
          console.log('✅ Connected to Agent-S server');
          this.isConnected = true;
          
          // Process queued messages
          while (this.messageQueue.length > 0) {
            const message = this.messageQueue.shift();
            if (message) {
              this.sendCommand(message);
            }
          }
          
          resolve();
        };

        this.ws.onmessage = (event) => {
          try {
            const data: AgentSResponse = JSON.parse(event.data);
            if (this.onMessageCallback) {
              this.onMessageCallback(data);
            }
          } catch (error) {
            console.error('Error parsing Agent-S response:', error);
            if (this.onErrorCallback) {
              this.onErrorCallback(new Event('parse-error'));
            }
          }
        };

        this.ws.onclose = () => {
          console.log('❌ Disconnected from Agent-S server');
          this.isConnected = false;
        };

        this.ws.onerror = (error) => {
          console.error('Agent-S WebSocket error:', error);
          this.isConnected = false;
          if (this.onErrorCallback) {
            this.onErrorCallback(error);
          }
          reject(error);
        };

        this.onMessageCallback = onMessage;
        this.onErrorCallback = onError;
      } catch (error) {
        console.error('Failed to connect to Agent-S server:', error);
        reject(error);
      }
    });
  }

  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
      this.isConnected = false;
    }
  }

  sendCommand(command: AgentSCommand): void {
    if (!this.isConnected || !this.ws) {
      console.log('Agent-S not connected, queuing message:', command);
      this.messageQueue.push(command);
      return;
    }

    try {
      this.ws.send(JSON.stringify(command));
    } catch (error) {
      console.error('Error sending Agent-S command:', error);
      // Add to queue if sending fails
      this.messageQueue.push(command);
    }
  }

  async executeInstruction(instruction: string): Promise<AgentSResponse> {
    return new Promise((resolve, reject) => {
      const commandId = `cmd-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      const command: AgentSCommand = {
        id: commandId,
        type: 'execute',
        instruction
      };

      // Set up temporary callback for this specific command
      const tempCallback = (data: AgentSResponse) => {
        if (data.id === commandId) {
          resolve(data);
          // Remove this temporary callback
          this.onMessageCallback = null;
        }
      };

      this.onMessageCallback = tempCallback;

      this.sendCommand(command);
      
      // Set timeout for response
      setTimeout(() => {
        if (this.onMessageCallback === tempCallback) {
          reject(new Error('Agent-S command timeout'));
        }
      }, 30000); // 30 second timeout
    });
  }

  async captureScreenshot(): Promise<AgentSResponse> {
    return new Promise((resolve, reject) => {
      const commandId = `screenshot-${Date.now()}`;
      const command: AgentSCommand = {
        id: commandId,
        type: 'screenshot'
      };

      const tempCallback = (data: AgentSResponse) => {
        if (data.id === commandId) {
          resolve(data);
          this.onMessageCallback = null;
        }
      };

      this.onMessageCallback = tempCallback;

      this.sendCommand(command);
      
      setTimeout(() => {
        if (this.onMessageCallback === tempCallback) {
          reject(new Error('Screenshot timeout'));
        }
      }, 10000); // 10 second timeout
    });
  }

  getIsConnected(): boolean {
    return this.isConnected;
  }
}