// MCP Client - WebSocket communication with MCP Server
export class MCPClient {
    private ws: WebSocket | null = null;
    private requestId = 0;
    private pendingRequests = new Map<string, {
        resolve: (value: any) => void;
        reject: (error: any) => void;
        onProgress?: (progress: number, message: string) => void;
    }>();

    constructor(private url: string) { }

    connect(): Promise<void> {
        return new Promise((resolve, reject) => {
            this.ws = new WebSocket(this.url);

            this.ws.onopen = () => {
                console.log('✅ Connected to MCP Server');
                resolve();
            };

            this.ws.onerror = (error) => {
                console.error('❌ MCP Connection error:', error);
                reject(error);
            };

            this.ws.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);

                    if (data.type === 'progress') {
                        const pending = this.pendingRequests.get(data.id);
                        if (pending?.onProgress) {
                            pending.onProgress(data.progress, data.message);
                        }
                    } else {
                        const pending = this.pendingRequests.get(data.id);
                        if (pending) {
                            if (data.success) {
                                pending.resolve(data.result);
                            } else {
                                pending.reject(new Error(data.error));
                            }
                            this.pendingRequests.delete(data.id);
                        }
                    }
                } catch (error) {
                    console.error('Error parsing MCP message:', error);
                }
            };

            this.ws.onclose = () => {
                console.log('🔌 Disconnected from MCP Server');
            };
        });
    }

    disconnect(): void {
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
    }

    isConnected(): boolean {
        return this.ws?.readyState === WebSocket.OPEN;
    }

    async callTool(
        tool: string,
        args: Record<string, any>,
        onProgress?: (progress: number, message: string) => void
    ): Promise<any> {
        if (!this.isConnected()) {
            throw new Error('Not connected to MCP Server');
        }

        const id = `req_${++this.requestId}`;

        return new Promise((resolve, reject) => {
            this.pendingRequests.set(id, { resolve, reject, onProgress });

            const request = { id, tool, args };
            this.ws!.send(JSON.stringify(request));

            setTimeout(() => {
                if (this.pendingRequests.has(id)) {
                    this.pendingRequests.delete(id);
                    reject(new Error('Request timeout'));
                }
            }, 60000);
        });
    }
}

export default MCPClient;
