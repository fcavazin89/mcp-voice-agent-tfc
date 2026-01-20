import React, { useState, useEffect, useRef, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality, FunctionDeclaration, Type } from '@google/genai';
import { decode, createPcmBlob, decodeAudioData } from './utils/audioUtils';
import Visualizer from './components/Visualizer';
import { AgentStatus, LogEntry, Task } from './types';
import { MCPClient } from './utils/mcpClient';
import {
  MicrophoneIcon,
  StopIcon,
  CpuChipIcon,
  CommandLineIcon,
  CheckCircleIcon,
  ExclamationCircleIcon
} from '@heroicons/react/24/outline';

// --- Tools Definition ---
const taskManagerTool: FunctionDeclaration = {
  name: 'manageTask',
  description: 'Manage user tasks in the UI (create, complete, delete, list, start, update).',
  parameters: {
    type: Type.OBJECT,
    properties: {
      action: { 
        type: Type.STRING, 
        enum: ['create', 'complete', 'delete', 'list', 'start', 'update'], 
        description: 'The action to perform: create (new task), complete (mark done), delete (remove), list (show all tasks), start (mark as running/in progress), update (change title).' 
      },
      title: { type: Type.STRING, description: 'The title/description of the task (required for create, optional for update).' },
      id: { type: Type.STRING, description: 'The ID of the task (required for complete/delete/start/update).' },
      filter: { type: Type.STRING, enum: ['all', 'pending', 'running', 'completed', 'failed'], description: 'Filter for list action (default: all).' },
      priority: { type: Type.STRING, enum: ['alta', 'media', 'baixa'], description: 'Priority level for create action.' },
      category: { type: Type.STRING, description: 'Category for the task (e.g., educacao, desenvolvimento).' }
    },
    required: ['action']
  }
};

// MCP System Tools
const executeCommandTool: FunctionDeclaration = {
  name: 'executeCommand',
  description: 'Execute a PowerShell command on the system.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      command: { type: Type.STRING, description: 'The PowerShell command to execute.' }
    },
    required: ['command']
  }
};

const openApplicationTool: FunctionDeclaration = {
  name: 'openApplication',
  description: 'Open an application or program on the system.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      appName: { type: Type.STRING, description: 'Name of the application to open (e.g., notepad, calculator, chrome).' }
    },
    required: ['appName']
  }
};

const createFileTool: FunctionDeclaration = {
  name: 'createFile',
  description: 'Create a new file with specified content.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      filePath: { type: Type.STRING, description: 'Path where the file should be created.' },
      content: { type: Type.STRING, description: 'Content to write to the file.' }
    },
    required: ['filePath']
  }
};

const readFileTool: FunctionDeclaration = {
  name: 'readFile',
  description: 'Read the contents of a file.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      filePath: { type: Type.STRING, description: 'Path to the file to read.' }
    },
    required: ['filePath']
  }
};

const editFileTool: FunctionDeclaration = {
  name: 'editFile',
  description: 'Edit an existing file with new content.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      filePath: { type: Type.STRING, description: 'Path to the file to edit.' },
      content: { type: Type.STRING, description: 'New content for the file.' }
    },
    required: ['filePath', 'content']
  }
};

const listFilesTool: FunctionDeclaration = {
  name: 'listFiles',
  description: 'List files in a directory.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      directory: { type: Type.STRING, description: 'Directory path to list files from.' }
    },
    required: ['directory']
  }
};

const getSystemInfoTool: FunctionDeclaration = {
  name: 'getSystemInfo',
  description: 'Get system information (CPU, memory, OS, etc.).',
  parameters: {
    type: Type.OBJECT,
    properties: {}
  }
};

const searchWebTool: FunctionDeclaration = {
  name: 'searchWeb',
  description: 'Search the web for information.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      query: { type: Type.STRING, description: 'Search query.' }
    },
    required: ['query']
  }
};

const setReminderTool: FunctionDeclaration = {
  name: 'setReminder',
  description: 'Set a reminder with a delay.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      message: { type: Type.STRING, description: 'Reminder message.' },
      delaySeconds: { type: Type.NUMBER, description: 'Delay in seconds before reminder.' }
    },
    required: ['message', 'delaySeconds']
  }
};

const getWeatherTool: FunctionDeclaration = {
  name: 'getWeather',
  description: 'Get weather information for a city.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      city: { type: Type.STRING, description: 'City name.' }
    },
    required: ['city']
  }
};

// VSCode Tools
const openInVscodeTool: FunctionDeclaration = {
  name: 'openInVscode',
  description: 'Open a file or folder in Visual Studio Code.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      path: { type: Type.STRING, description: 'File or folder path to open.' },
      line: { type: Type.NUMBER, description: 'Optional line number to jump to.' }
    },
    required: ['path']
  }
};

const vscodeCommandTool: FunctionDeclaration = {
  name: 'vscodeCommand',
  description: 'Execute a VSCode command (e.g., format document, save file).',
  parameters: {
    type: Type.OBJECT,
    properties: {
      command: { type: Type.STRING, description: 'VSCode command to execute.' }
    },
    required: ['command']
  }
};

// Browser Tools
const openBrowserTool: FunctionDeclaration = {
  name: 'openBrowser',
  description: 'Open browser and navigate to a URL.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      url: { type: Type.STRING, description: 'URL to navigate to.' },
      headless: { type: Type.BOOLEAN, description: 'Run in headless mode (default: false).' }
    },
    required: ['url']
  }
};

const browserNavigateTool: FunctionDeclaration = {
  name: 'browserNavigate',
  description: 'Navigate to a different URL in the already-open browser.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      url: { type: Type.STRING, description: 'URL to navigate to.' }
    },
    required: ['url']
  }
};

const browserClickTool: FunctionDeclaration = {
  name: 'browserClick',
  description: 'Click an element on the current page.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      selector: { type: Type.STRING, description: 'CSS selector of element to click.' }
    },
    required: ['selector']
  }
};

const browserTypeTool: FunctionDeclaration = {
  name: 'browserType',
  description: 'Type text into an input field.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      selector: { type: Type.STRING, description: 'CSS selector of input field.' },
      text: { type: Type.STRING, description: 'Text to type.' }
    },
    required: ['selector', 'text']
  }
};

const browserScreenshotTool: FunctionDeclaration = {
  name: 'browserScreenshot',
  description: 'Take a screenshot of the current page.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      filename: { type: Type.STRING, description: 'Optional filename for the screenshot.' }
    }
  }
};

const browserGetTextTool: FunctionDeclaration = {
  name: 'browserGetText',
  description: 'Extract text from the page or a specific element.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      selector: { type: Type.STRING, description: 'Optional CSS selector. If not provided, gets all page text.' }
    }
  }
};

const browserCloseTool: FunctionDeclaration = {
  name: 'browserClose',
  description: 'Close the browser.',
  parameters: {
    type: Type.OBJECT,
    properties: {}
  }
};

// Additional System Tools
const copyToClipboardTool: FunctionDeclaration = {
  name: 'copyToClipboard',
  description: 'Copy text to the system clipboard.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      text: { type: Type.STRING, description: 'Text to copy to clipboard.' }
    },
    required: ['text']
  }
};

const getClipboardTool: FunctionDeclaration = {
  name: 'getClipboard',
  description: 'Get the current content of the system clipboard.',
  parameters: {
    type: Type.OBJECT,
    properties: {}
  }
};

const showNotificationTool: FunctionDeclaration = {
  name: 'showNotification',
  description: 'Show a Windows notification/toast message.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      title: { type: Type.STRING, description: 'Notification title.' },
      message: { type: Type.STRING, description: 'Notification message.' }
    },
    required: ['title', 'message']
  }
};

const openUrlTool: FunctionDeclaration = {
  name: 'openUrl',
  description: 'Open a URL in the default browser.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      url: { type: Type.STRING, description: 'URL to open.' }
    },
    required: ['url']
  }
};

const searchGoogleTool: FunctionDeclaration = {
  name: 'searchGoogle',
  description: 'Search Google for a query (opens in browser).',
  parameters: {
    type: Type.OBJECT,
    properties: {
      query: { type: Type.STRING, description: 'Search query.' }
    },
    required: ['query']
  }
};

const searchYoutubeTool: FunctionDeclaration = {
  name: 'searchYoutube',
  description: 'Search YouTube for videos (opens in browser).',
  parameters: {
    type: Type.OBJECT,
    properties: {
      query: { type: Type.STRING, description: 'Search query.' }
    },
    required: ['query']
  }
};

const runScriptTool: FunctionDeclaration = {
  name: 'runScript',
  description: 'Run a script in PowerShell, Python, or Node.js.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      script: { type: Type.STRING, description: 'Script code to execute.' },
      language: { type: Type.STRING, enum: ['powershell', 'python', 'node'], description: 'Script language (default: powershell).' }
    },
    required: ['script']
  }
};

const getRunningProcessesTool: FunctionDeclaration = {
  name: 'getRunningProcesses',
  description: 'Get a list of running processes on the system.',
  parameters: {
    type: Type.OBJECT,
    properties: {}
  }
};

const killProcessTool: FunctionDeclaration = {
  name: 'killProcess',
  description: 'Kill/terminate a running process by name.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      processName: { type: Type.STRING, description: 'Name of the process to kill.' }
    },
    required: ['processName']
  }
};

const setVolumeTool: FunctionDeclaration = {
  name: 'setVolume',
  description: 'Set the system volume level (0-100).',
  parameters: {
    type: Type.OBJECT,
    properties: {
      level: { type: Type.NUMBER, description: 'Volume level from 0 to 100.' }
    },
    required: ['level']
  }
};

const typeTextTool: FunctionDeclaration = {
  name: 'typeText',
  description: 'Type text as if using the keyboard (simulates typing).',
  parameters: {
    type: Type.OBJECT,
    properties: {
      text: { type: Type.STRING, description: 'Text to type.' }
    },
    required: ['text']
  }
};

const pressKeyTool: FunctionDeclaration = {
  name: 'pressKey',
  description: 'Press a keyboard key or shortcut (e.g., enter, ctrl+c, alt+tab, f5).',
  parameters: {
    type: Type.OBJECT,
    properties: {
      key: { type: Type.STRING, description: 'Key to press (e.g., enter, tab, escape, ctrl+s, alt+tab, f5).' }
    },
    required: ['key']
  }
};

// MCP Tracking Tools
const listOpenedByMcpTool: FunctionDeclaration = {
  name: 'listOpenedByMcp',
  description: 'List all apps and URLs that were opened by MCP voice commands.',
  parameters: {
    type: Type.OBJECT,
    properties: {}
  }
};

const closeOpenedByMcpTool: FunctionDeclaration = {
  name: 'closeOpenedByMcp',
  description: 'Close a specific app or URL that was opened by MCP, using its tracking ID.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      id: { type: Type.STRING, description: 'The tracking ID of the item to close (from listOpenedByMcp).' }
    },
    required: ['id']
  }
};

const closeAllOpenedByMcpTool: FunctionDeclaration = {
  name: 'closeAllOpenedByMcp',
  description: 'Close ALL apps and URLs that were opened by MCP voice commands.',
  parameters: {
    type: Type.OBJECT,
    properties: {}
  }
};

// Mouse & Keyboard Control Tools
const moveMouseTool: FunctionDeclaration = {
  name: 'moveMouse',
  description: 'Move the mouse cursor to specific screen coordinates.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      x: { type: Type.NUMBER, description: 'X coordinate on screen.' },
      y: { type: Type.NUMBER, description: 'Y coordinate on screen.' }
    },
    required: ['x', 'y']
  }
};

const clickMouseTool: FunctionDeclaration = {
  name: 'clickMouse',
  description: 'Click the mouse at current position or specified coordinates.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      button: { type: Type.STRING, enum: ['left', 'right', 'middle'], description: 'Mouse button (default: left).' },
      x: { type: Type.NUMBER, description: 'Optional X coordinate.' },
      y: { type: Type.NUMBER, description: 'Optional Y coordinate.' }
    }
  }
};

const doubleClickTool: FunctionDeclaration = {
  name: 'doubleClick',
  description: 'Double-click at current position or specified coordinates.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      x: { type: Type.NUMBER, description: 'Optional X coordinate.' },
      y: { type: Type.NUMBER, description: 'Optional Y coordinate.' }
    }
  }
};

const scrollMouseTool: FunctionDeclaration = {
  name: 'scrollMouse',
  description: 'Scroll the mouse wheel up or down.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      direction: { type: Type.STRING, enum: ['up', 'down'], description: 'Scroll direction.' },
      amount: { type: Type.NUMBER, description: 'Scroll amount (default: 3).' }
    },
    required: ['direction']
  }
};

const dragMouseTool: FunctionDeclaration = {
  name: 'dragMouse',
  description: 'Drag from one position to another (click and hold, move, release).',
  parameters: {
    type: Type.OBJECT,
    properties: {
      fromX: { type: Type.NUMBER, description: 'Starting X coordinate.' },
      fromY: { type: Type.NUMBER, description: 'Starting Y coordinate.' },
      toX: { type: Type.NUMBER, description: 'Ending X coordinate.' },
      toY: { type: Type.NUMBER, description: 'Ending Y coordinate.' }
    },
    required: ['fromX', 'fromY', 'toX', 'toY']
  }
};

const focusWindowTool: FunctionDeclaration = {
  name: 'focusWindow',
  description: 'Bring a window to the foreground and activate it by its title.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      windowTitle: { type: Type.STRING, description: 'Part of the window title to search for.' }
    },
    required: ['windowTitle']
  }
};

const getActiveWindowTool: FunctionDeclaration = {
  name: 'getActiveWindow',
  description: 'Get the title of the currently active/focused window.',
  parameters: {
    type: Type.OBJECT,
    properties: {}
  }
};

const listWindowsTool: FunctionDeclaration = {
  name: 'listWindows',
  description: 'List all open windows with their titles.',
  parameters: {
    type: Type.OBJECT,
    properties: {}
  }
};

const minimizeWindowTool: FunctionDeclaration = {
  name: 'minimizeWindow',
  description: 'Minimize a window by its title.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      windowTitle: { type: Type.STRING, description: 'Part of the window title.' }
    },
    required: ['windowTitle']
  }
};

const maximizeWindowTool: FunctionDeclaration = {
  name: 'maximizeWindow',
  description: 'Maximize a window by its title.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      windowTitle: { type: Type.STRING, description: 'Part of the window title.' }
    },
    required: ['windowTitle']
  }
};

const getMousePositionTool: FunctionDeclaration = {
  name: 'getMousePosition',
  description: 'Get the current mouse cursor position on screen.',
  parameters: {
    type: Type.OBJECT,
    properties: {}
  }
};

const hotkeyTool: FunctionDeclaration = {
  name: 'hotkey',
  description: 'Execute a keyboard hotkey/shortcut (e.g., ctrl+alt+delete, win+d, ctrl+shift+esc).',
  parameters: {
    type: Type.OBJECT,
    properties: {
      keys: { type: Type.STRING, description: 'Keys separated by + (e.g., "ctrl+shift+esc", "alt+f4", "win+d").' }
    },
    required: ['keys']
  }
};

// Agent-S GUI Automation Tools
const agentSGuiAutomationTool: FunctionDeclaration = {
  name: 'agentSGuiAutomation',
  description: 'Use advanced AI agent to perform complex GUI automation tasks. Capable of understanding screen content and performing multi-step interactions.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      instruction: { type: Type.STRING, description: 'Detailed instruction for the GUI automation task (e.g., "Open Chrome and navigate to google.com", "Find the save button and click it", "Click the close button on the top right of the window").' }
    },
    required: ['instruction']
  }
};


const App: React.FC = () => {
  // --- State ---
  const [status, setStatus] = useState<AgentStatus>(AgentStatus.DISCONNECTED);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [tasks, setTasks] = useState<Task[]>(() => {
    // Load tasks from localStorage on init
    const savedTasks = localStorage.getItem('mcp-tasks');
    console.log('📂 Carregando tarefas do localStorage:', savedTasks ? `${JSON.parse(savedTasks).length} tarefas` : 'nenhuma tarefa');
    return savedTasks ? JSON.parse(savedTasks) : [];
  });
  const [mcpConnected, setMcpConnected] = useState<boolean>(false);
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [serverIp, setServerIp] = useState<string>(() => {
    return localStorage.getItem('mcp-server-ip') || 'localhost';
  });
  const [serverPort, setServerPort] = useState<string>(() => {
    return localStorage.getItem('mcp-server-port') || '9999';
  });

  // --- Refs for Audio & Session ---
  const audioContextRef = useRef<AudioContext | null>(null);
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const mcpClientRef = useRef<MCPClient | null>(null);

  // --- Helpers ---
  const addLog = useCallback((message: string, source: LogEntry['source'] = 'system', type: LogEntry['type'] = 'info') => {
    setLogs(prev => [...prev, { timestamp: new Date().toLocaleTimeString(), message, source, type }].slice(-50)); // Keep last 50
  }, []);

  const executeTaskAction = useCallback((
    action: string, 
    title?: string, 
    id?: string, 
    filter?: string,
    priority?: string,
    category?: string
  ): string => {
    if (action === 'create' && title) {
      const newTask: Task = {
        id: Math.random().toString(36).substr(2, 9),
        title,
        status: 'pending',
        createdAt: new Date().toISOString(),
        type: 'ui',
        priority: (priority as Task['priority']) || 'media',
        category: category || 'geral'
      };
      setTasks(prev => [...prev, newTask]);
      return `Tarefa criada com ID ${newTask.id}: "${title}"${priority ? `, prioridade ${priority}` : ''}${category ? `, categoria ${category}` : ''}`;
    } else if (action === 'complete' && id) {
      const task = tasks.find(t => t.id === id);
      if (!task) return `Tarefa com ID ${id} não encontrada.`;
      setTasks(prev => prev.map(t => t.id === id ? { ...t, status: 'completed' } : t));
      return `Tarefa "${task.title}" marcada como concluída.`;
    } else if (action === 'delete' && id) {
      const task = tasks.find(t => t.id === id);
      if (!task) return `Tarefa com ID ${id} não encontrada.`;
      setTasks(prev => prev.filter(t => t.id !== id));
      return `Tarefa "${task.title}" removida.`;
    } else if (action === 'start' && id) {
      const task = tasks.find(t => t.id === id);
      if (!task) return `Tarefa com ID ${id} não encontrada.`;
      setTasks(prev => prev.map(t => t.id === id ? { ...t, status: 'running', progress: 0 } : t));
      return `Tarefa "${task.title}" iniciada e marcada como em desenvolvimento.`;
    } else if (action === 'update' && id) {
      const task = tasks.find(t => t.id === id);
      if (!task) return `Tarefa com ID ${id} não encontrada.`;
      setTasks(prev => prev.map(t => t.id === id ? { 
        ...t, 
        title: title || t.title,
        priority: priority || t.priority,
        category: category || t.category
      } : t));
      return `Tarefa "${task.title}" atualizada.`;
    } else if (action === 'list') {
      const filterStatus = filter || 'all';
      let filteredTasks = tasks;
      
      if (filterStatus !== 'all') {
        filteredTasks = tasks.filter(t => t.status === filterStatus);
      }
      
      if (filteredTasks.length === 0) {
        return filterStatus === 'all' 
          ? 'Não há tarefas cadastradas.' 
          : `Não há tarefas com status "${filterStatus}".`;
      }
      
      const taskList = filteredTasks.map((t, i) => 
        `${i + 1}. ${t.title} (ID: ${t.id}, Status: ${t.status}${t.priority ? `, Prioridade: ${t.priority}` : ''})`
      ).join('; ');
      
      return `${filterStatus === 'all' ? 'Todas as' : `Tarefas ${filterStatus}:`} ${filteredTasks.length} tarefa(s): ${taskList}`;
    }
    return 'Ação inválida ou parâmetros ausentes. Ações disponíveis: create, complete, delete, list, start, update.';
  }, [tasks]);

  // --- Gemini Live Connection ---
  const connect = async () => {
    if (!process.env.API_KEY) {
      addLog('API_KEY not found in environment.', 'system', 'error');
      return;
    }

    try {
      setStatus(AgentStatus.CONNECTING);
      addLog('Inicializando conexão segura com MCP...', 'system', 'info');

      // 0. Connect to MCP Server
      try {
        // Build URL from settings
        const mcpUrl = `ws://${serverIp}:${serverPort}`;

        addLog(`Tentando conectar ao MCP: ${mcpUrl}`, 'system', 'info');
        const mcpClient = new MCPClient(mcpUrl);
        await mcpClient.connect();
        mcpClientRef.current = mcpClient;
        setMcpConnected(true);
        addLog('✅ Conectado ao servidor MCP', 'system', 'success');
      } catch (error) {
        addLog('⚠️  MCP Server não detectado. Ferramentas de sistema desabilitadas.', 'system', 'warning');
        setMcpConnected(false);
      }

      // 1. Setup Audio Contexts
      const outputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });

      audioContextRef.current = outputCtx;
      inputAudioContextRef.current = inputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      // 2. Setup Input Stream
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Microfone não disponível. Acesse via https://localhost:3000 ou permita o acesso ao microfone.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      // Setup Analyser for visualization
      const analyser = inputCtx.createAnalyser();
      analyser.fftSize = 256;
      analyserRef.current = analyser;

      const source = inputCtx.createMediaStreamSource(stream);
      const scriptProcessor = inputCtx.createScriptProcessor(4096, 1, 1);

      source.connect(analyser);
      analyser.connect(scriptProcessor);
      scriptProcessor.connect(inputCtx.destination);

      // 3. Initialize GenAI Client
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

      // 4. Define Session Config
      const config = {
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
          },
          systemInstruction: `Você é um Agente de Controle Mestre (MCP) avançado com acesso TOTAL ao sistema Windows.
            
            CAPACIDADES COMPLETAS:
            
            🖥️ SISTEMA:
            - Executar comandos PowerShell (executeCommand)
            - Abrir qualquer aplicativo: Chrome, VSCode, Kiro, Terminal, Spotify, Discord, etc (openApplication)
            - Ver processos rodando (getRunningProcesses)
            - Encerrar processos (killProcess)
            - Ajustar volume do sistema (setVolume)
            - Informações do sistema: CPU, RAM, etc (getSystemInfo)
            
            📁 ARQUIVOS:
            - Criar arquivos (createFile)
            - Ler arquivos (readFile)
            - Editar arquivos (editFile)
            - Listar diretórios (listFiles)
            
            🌐 BROWSER & WEB:
            - Abrir URLs no navegador padrão (openUrl)
            - Buscar no Google (searchGoogle)
            - Buscar no YouTube (searchYoutube)
            - Automação com Puppeteer: navegar, clicar, preencher, screenshot (openBrowser, browserClick, browserType, browserScreenshot)
            
            💻 IDE & CÓDIGO:
            - Abrir arquivos no VSCode/Kiro (openInVscode)
            - Executar comandos do VSCode (vscodeCommand)
            - Executar scripts Python, Node.js, PowerShell (runScript)
            
            ⌨️ CONTROLE DE TECLADO:
            - Digitar texto automaticamente (typeText)
            - Pressionar teclas e atalhos: Enter, Tab, Ctrl+C, Alt+Tab, F5, etc (pressKey)
            - Executar hotkeys complexas: Ctrl+Shift+Esc, Win+D, Alt+F4 (hotkey)
            
            🖱️ CONTROLE DE MOUSE:
            - Mover mouse para coordenadas (moveMouse)
            - Clicar: esquerdo, direito, meio (clickMouse)
            - Duplo clique (doubleClick)
            - Scroll para cima/baixo (scrollMouse)
            - Arrastar e soltar (dragMouse)
            - Obter posição atual do mouse (getMousePosition)
            
            🪟 CONTROLE DE JANELAS:
            - Focar/ativar janela por título (focusWindow)
            - Listar todas as janelas abertas (listWindows)
            - Obter janela ativa (getActiveWindow)
            - Minimizar janela (minimizeWindow)
            - Maximizar janela (maximizeWindow)
            
            📋 CLIPBOARD & NOTIFICAÇÕES:
            - Copiar para área de transferência (copyToClipboard)
            - Ler área de transferência (getClipboard)
            - Mostrar notificações Windows (showNotification)
            
            ✅ TAREFAS:
            - Criar, completar, deletar, listar tarefas (manageTask)
            - Lembretes com timer (setReminder)
            
            Você fala português do Brasil. Seja direto e execute as ações imediatamente.
            
            EXEMPLOS DE COMANDOS:
            - "Abre o Chrome" → openApplication('chrome')
            - "Busca no Google sobre React" → searchGoogle('React')
            - "Abre o YouTube e busca música lofi" → searchYoutube('música lofi')
            - "Abre o VSCode nessa pasta" → openInVscode('.')
            - "Copia isso pro clipboard" → copyToClipboard(texto)
            - "Pressiona Ctrl+S" → pressKey('ctrl+s')
            - "Aumenta o volume pra 80" → setVolume(80)
            - "Mostra uma notificação" → showNotification(titulo, mensagem)
            - "Abre o terminal" → openApplication('terminal')
            - "Lista os processos" → getRunningProcesses()
            - "O que você abriu?" → listOpenedByMcp()
            - "Fecha tudo que você abriu" → closeAllOpenedByMcp()
            - "Fecha o que você abriu" → closeAllOpenedByMcp()
            
            IMPORTANTE: Quando o usuário pedir para fechar algo que você abriu, use closeAllOpenedByMcp() ou closeOpenedByMcp().

            🤖 AGENT-S GUI AUTOMATION:
            - Automatizar tarefas complexas de interface gráfica (agentSGuiAutomation)
            - Interagir com elementos da tela usando AI avançado
            - Entender o conteúdo visual da tela e tomar decisões
            - Executar tarefas multi-etapas que requerem compreensão visual

            EXEMPLOS DE COMANDOS AGENT-S:
            - "Encontre o botão de fechar na janela do Chrome" → agentSGuiAutomation('Find the close button on the Chrome window and click it')
            - "Abra o navegador e vá para o Google" → agentSGuiAutomation('Open the browser and navigate to google.com')
            - "Descubra como salvar esse documento" → agentSGuiAutomation('Find how to save this document')

            Sempre confirme quando uma ação for executada com sucesso.`,
          tools: [{
            functionDeclarations: [
              taskManagerTool,
              executeCommandTool,
              openApplicationTool,
              createFileTool,
              readFileTool,
              editFileTool,
              listFilesTool,
              getSystemInfoTool,
              searchWebTool,
              setReminderTool,
              getWeatherTool,
              // VSCode Tools
              openInVscodeTool,
              vscodeCommandTool,
              // Browser Tools
              openBrowserTool,
              browserNavigateTool,
              browserClickTool,
              browserTypeTool,
              browserScreenshotTool,
              browserGetTextTool,
              browserCloseTool,
              // System Tools
              copyToClipboardTool,
              getClipboardTool,
              showNotificationTool,
              openUrlTool,
              searchGoogleTool,
              searchYoutubeTool,
              runScriptTool,
              getRunningProcessesTool,
              killProcessTool,
              setVolumeTool,
              typeTextTool,
              pressKeyTool,
              // MCP Tracking Tools
              listOpenedByMcpTool,
              closeOpenedByMcpTool,
              closeAllOpenedByMcpTool,
              // Mouse & Keyboard Control
              moveMouseTool,
              clickMouseTool,
              doubleClickTool,
              scrollMouseTool,
              dragMouseTool,
              focusWindowTool,
              getActiveWindowTool,
              listWindowsTool,
              minimizeWindowTool,
              maximizeWindowTool,
              getMousePositionTool,
              hotkeyTool,
              // Agent-S Tools
              agentSGuiAutomationTool
            ]
          }],
        }
      };

      // 5. Connect Session
      const sessionPromise = ai.live.connect({
        ...config,
        callbacks: {
          onopen: () => {
            setStatus(AgentStatus.CONNECTED);
            addLog('Conexão estabelecida. Aguardando comando de voz.', 'system', 'success');

            // Start processing audio input
            scriptProcessor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const pcmBlob = createPcmBlob(inputData);

              if (sessionPromiseRef.current) {
                sessionPromiseRef.current.then(session => {
                  session.sendRealtimeInput({ media: pcmBlob });
                });
              }
            };
          },
          onmessage: async (message: LiveServerMessage) => {
            // Handle Audio Output
            const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (base64Audio) {
              setStatus(AgentStatus.SPEAKING);
              if (audioContextRef.current) {
                const ctx = audioContextRef.current;
                nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);

                const audioBuffer = await decodeAudioData(
                  decode(base64Audio),
                  ctx,
                  24000,
                  1
                );

                const source = ctx.createBufferSource();
                source.buffer = audioBuffer;
                source.connect(ctx.destination);

                source.addEventListener('ended', () => {
                  sourcesRef.current.delete(source);
                  // Check if other sources are playing, if not set status back to connected/listening
                  if (sourcesRef.current.size === 0) {
                    setStatus(AgentStatus.CONNECTED);
                  }
                });

                source.start(nextStartTimeRef.current);
                sourcesRef.current.add(source);
                nextStartTimeRef.current += audioBuffer.duration;
              }
            }

            // Handle Function Calls
            if (message.toolCall) {
              addLog('Recebendo solicitação de ferramenta...', 'system', 'warning');
              for (const fc of message.toolCall.functionCalls) {
                addLog(`Executando: ${fc.name}`, 'tool', 'info');

                let result = { result: 'ok' };

                // UI Task Management
                if (fc.name === 'manageTask') {
                  const response = executeTaskAction(
                    fc.args.action as string,
                    fc.args.title as string,
                    fc.args.id as string,
                    fc.args.filter as string,
                    fc.args.priority as string,
                    fc.args.category as string
                  );
                  result = { result: response };
                  addLog(`Resultado: ${response}`, 'tool', 'success');
                }
                // MCP System Tools
                else if (mcpClientRef.current) {
                  // Create system task for visual feedback
                  const taskId = Math.random().toString(36).substr(2, 9);
                  const systemTask: Task = {
                    id: taskId,
                    title: `${fc.name}: ${JSON.stringify(fc.args).substring(0, 50)}...`,
                    status: 'running',
                    progress: 0,
                    createdAt: new Date().toISOString(),
                    type: 'system'
                  };
                  setTasks(prev => [...prev, systemTask]);

                  try {
                    const mcpResult = await mcpClientRef.current.callTool(
                      fc.name,
                      fc.args,
                      (progress: number, message: string) => {
                        // Update task progress
                        setTasks(prev => prev.map(t =>
                          t.id === taskId ? { ...t, progress, output: message } : t
                        ));
                      }
                    );

                    // Mark task as completed
                    setTasks(prev => prev.map(t =>
                      t.id === taskId ? {
                        ...t,
                        status: 'completed',
                        progress: 100,
                        output: JSON.stringify(mcpResult)
                      } : t
                    ));

                    result = { result: mcpResult };
                    addLog(`✅ ${fc.name} executado com sucesso`, 'tool', 'success');
                  } catch (error: any) {
                    // Mark task as failed
                    const errorMessage = error?.message || String(error) || 'Unknown error';
                    setTasks(prev => prev.map(t =>
                      t.id === taskId ? {
                        ...t,
                        status: 'failed',
                        output: errorMessage
                      } : t
                    ));

                    result = { result: `Error: ${errorMessage}` };
                    addLog(`❌ Erro: ${errorMessage}`, 'tool', 'error');
                  }
                } else {
                  result = { result: 'Error: MCP Server não conectado' };
                  addLog('⚠️  MCP Server não disponível', 'tool', 'warning');
                }

                if (sessionPromiseRef.current) {
                  sessionPromiseRef.current.then(session => {
                    session.sendToolResponse({
                      functionResponses: {
                        id: fc.id,
                        name: fc.name,
                        response: result
                      }
                    });
                  });
                }
              }
            }

            // Handle Interruptions
            if (message.serverContent?.interrupted) {
              addLog('Interrupção detectada.', 'system', 'warning');
              sourcesRef.current.forEach(src => src.stop());
              sourcesRef.current.clear();
              if (audioContextRef.current) nextStartTimeRef.current = audioContextRef.current.currentTime;
              setStatus(AgentStatus.CONNECTED);
            }
          },
          onclose: () => {
            setStatus(AgentStatus.DISCONNECTED);
            addLog('Conexão encerrada.', 'system', 'warning');
          },
          onerror: (err) => {
            console.error(err);
            setStatus(AgentStatus.ERROR);
            addLog(`Erro: ${err instanceof Error ? err.message : 'Unknown error'}`, 'system', 'error');
          }
        }
      });

      sessionPromiseRef.current = sessionPromise;

    } catch (error: any) {
      console.error('Failed to connect', error);
      setStatus(AgentStatus.ERROR);
      const errorMsg = error?.message || error?.toString() || 'Erro desconhecido';
      addLog(`Falha crítica: ${errorMsg}`, 'system', 'error');
    }
  };

  const disconnect = () => {
    if (sessionPromiseRef.current) {
      sessionPromiseRef.current.then(session => session.close()); // Close Gemini session
      sessionPromiseRef.current = null;
    }

    // Stop tracks
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
    }

    // Close contexts
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    if (inputAudioContextRef.current) {
      inputAudioContextRef.current.close();
      inputAudioContextRef.current = null;
    }

    setStatus(AgentStatus.DISCONNECTED);
    addLog('Desconectado manualmente.', 'system', 'info');
  };

  // Save tasks to localStorage whenever they change
  useEffect(() => {
    console.log('💾 Salvando tarefas no localStorage:', tasks.length, 'tarefas');
    localStorage.setItem('mcp-tasks', JSON.stringify(tasks));
  }, [tasks]);

  // Auto-scroll logs
  const logsEndRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  return (
    <div className="min-h-screen bg-black text-gray-200 flex flex-col items-center p-4 selection:bg-blue-500 selection:text-white">

      {/* Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="bg-gray-900 border border-gray-700 rounded-xl p-6 w-full max-w-md">
            <h2 className="text-xl font-bold text-white mb-4">⚙️ Configurações do Servidor</h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-gray-400 mb-1">IP do Servidor</label>
                <input
                  type="text"
                  value={serverIp}
                  onChange={(e) => setServerIp(e.target.value)}
                  placeholder="192.168.1.100"
                  className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white"
                />
              </div>
              
              <div>
                <label className="block text-sm text-gray-400 mb-1">Porta</label>
                <input
                  type="text"
                  value={serverPort}
                  onChange={(e) => setServerPort(e.target.value)}
                  placeholder="9999"
                  className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white"
                />
              </div>
              
              <div className="bg-gray-800 rounded-lg p-3 text-xs text-gray-400">
                <p>📱 Para conectar do celular:</p>
                <p className="mt-1">1. Certifique-se que PC e celular estão na mesma rede WiFi</p>
                <p>2. Use o IP do seu PC (ex: 192.168.x.x)</p>
                <p>3. Porta padrão: 9999</p>
              </div>
            </div>
            
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => {
                  localStorage.setItem('mcp-server-ip', serverIp);
                  localStorage.setItem('mcp-server-port', serverPort);
                  setShowSettings(false);
                }}
                className="flex-1 bg-blue-600 hover:bg-blue-500 text-white py-2 rounded-lg font-semibold"
              >
                Salvar
              </button>
              <button
                onClick={() => setShowSettings(false)}
                className="flex-1 bg-gray-700 hover:bg-gray-600 text-white py-2 rounded-lg"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="w-full max-w-5xl flex justify-between items-center mb-8 border-b border-gray-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-900/30 rounded-lg border border-blue-500/30">
            <CpuChipIcon className="w-8 h-8 text-blue-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight font-mono text-white">MCP CORE <span className="text-xs text-blue-500 align-top">v2.5</span></h1>
            <p className="text-xs text-gray-500 uppercase tracking-widest">Master Control Program</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <button
            onClick={() => setShowSettings(true)}
            className="p-2 bg-gray-800 hover:bg-gray-700 rounded-lg border border-gray-700 transition-colors"
            title="Configurações"
          >
            <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </button>
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${mcpConnected ? 'bg-green-500' : 'bg-yellow-500'} ${status === AgentStatus.CONNECTED || status === AgentStatus.SPEAKING ? 'animate-pulse' : ''}`} />
            <span className="text-xs font-mono uppercase text-gray-400">{mcpConnected ? 'MCP OK' : 'MCP OFF'}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${status === AgentStatus.CONNECTED || status === AgentStatus.SPEAKING ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`} />
            <span className="text-xs font-mono uppercase text-gray-400">{status}</span>
          </div>
        </div>
      </header>

      {/* Main Grid */}
      <main className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1">

        {/* Left Column: Visualizer & Controls */}
        <section className="lg:col-span-4 flex flex-col gap-6">
          <div className="bg-[#0a0a0a] border border-gray-800 rounded-xl p-6 flex flex-col items-center gap-6 shadow-2xl relative overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-b from-blue-500/5 to-transparent pointer-events-none" />

            {/* Visualizer Container */}
            <div className="w-full flex justify-center py-4">
              <Visualizer status={status} analyser={analyserRef.current || undefined} />
            </div>

            {/* Controls */}
            <div className="flex gap-4 w-full justify-center z-10">
              {status === AgentStatus.DISCONNECTED || status === AgentStatus.ERROR ? (
                <button
                  onClick={connect}
                  className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-6 py-3 rounded-full font-semibold transition-all shadow-[0_0_20px_rgba(37,99,235,0.3)] hover:shadow-[0_0_30px_rgba(37,99,235,0.5)]"
                >
                  <MicrophoneIcon className="w-5 h-5" />
                  ATIVAR AGENTE
                </button>
              ) : (
                <button
                  onClick={disconnect}
                  className="flex items-center gap-2 bg-red-900/50 hover:bg-red-800 text-red-200 border border-red-800 px-6 py-3 rounded-full font-semibold transition-all"
                >
                  <StopIcon className="w-5 h-5" />
                  DESCONECTAR
                </button>
              )}
            </div>

            <div className="text-xs text-center text-gray-500 font-mono">
              {status === AgentStatus.DISCONNECTED ? 'AGUARDANDO ENTRADA...' : 'CANAL DE VOZ SEGURO ATIVO'}
            </div>
          </div>

          {/* TODO List */}
          <div className="bg-[#0a0a0a] border border-gray-800 rounded-xl p-0 overflow-hidden flex-1 flex flex-col min-h-[300px]">
            <div className="p-4 border-b border-gray-800 bg-gray-900/50 flex justify-between items-center">
              <h3 className="font-mono text-sm font-bold text-gray-300 flex items-center gap-2">
                <CheckCircleIcon className="w-4 h-4 text-green-500" />
                TODO LIST
              </h3>
              <span className="text-xs bg-gray-800 px-2 py-0.5 rounded text-gray-400">{tasks.length}</span>
            </div>
            <div className="p-4 flex-1 overflow-y-auto space-y-4">
              {tasks.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-gray-600 space-y-2 opacity-50">
                  <CheckCircleIcon className="w-12 h-12" />
                  <p className="text-sm">Nenhuma tarefa pendente</p>
                </div>
              ) : (
                <>
                  {/* A FAZER */}
                  {tasks.filter(t => t.status === 'pending').length > 0 && (
                    <div>
                      <h4 className="text-xs font-bold text-gray-400 mb-2 flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-yellow-500"></div>
                        A FAZER ({tasks.filter(t => t.status === 'pending').length})
                      </h4>
                      <div className="space-y-2">
                        {tasks.filter(t => t.status === 'pending').map(task => (
                          <div key={task.id} className="p-3 rounded-lg border border-yellow-900/30 bg-yellow-900/10 transition-all">
                            <div className="flex justify-between items-start mb-1">
                              <span className="text-sm font-medium text-gray-200">{task.title}</span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded uppercase bg-yellow-900 text-yellow-400">pendente</span>
                            </div>
                            <div className="text-[10px] text-gray-500 font-mono flex justify-between items-center mt-1">
                              <span>ID: {task.id}</span>
                              {task.type && <span className="text-[9px] px-1 py-0.5 bg-gray-700 rounded">{task.type}</span>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* EM DESENVOLVIMENTO */}
                  {tasks.filter(t => t.status === 'running').length > 0 && (
                    <div>
                      <h4 className="text-xs font-bold text-gray-400 mb-2 flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></div>
                        EM DESENVOLVIMENTO ({tasks.filter(t => t.status === 'running').length})
                      </h4>
                      <div className="space-y-2">
                        {tasks.filter(t => t.status === 'running').map(task => (
                          <div key={task.id} className="p-3 rounded-lg border border-blue-900/50 bg-blue-900/20 shadow-[0_0_10px_rgba(59,130,246,0.3)] transition-all">
                            <div className="flex justify-between items-start mb-1">
                              <span className="text-sm font-medium text-gray-200">{task.title}</span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded uppercase bg-blue-900 text-blue-400 animate-pulse">executando</span>
                            </div>
                            {task.progress !== undefined && (
                              <div className="my-2">
                                <div className="w-full bg-gray-700 rounded-full h-1.5">
                                  <div
                                    className="bg-blue-500 h-1.5 rounded-full transition-all duration-300"
                                    style={{ width: `${task.progress}%` }}
                                  />
                                </div>
                                <div className="text-[9px] text-blue-400 mt-1">{task.progress}% - {task.output || 'Processando...'}</div>
                              </div>
                            )}
                            <div className="text-[10px] text-gray-500 font-mono flex justify-between items-center mt-1">
                              <span>ID: {task.id}</span>
                              {task.type && <span className="text-[9px] px-1 py-0.5 bg-gray-700 rounded">{task.type}</span>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* FEITO */}
                  {tasks.filter(t => t.status === 'completed').length > 0 && (
                    <div>
                      <h4 className="text-xs font-bold text-gray-400 mb-2 flex items-center gap-2">
                        <CheckCircleIcon className="w-3 h-3 text-green-500" />
                        FEITO ({tasks.filter(t => t.status === 'completed').length})
                      </h4>
                      <div className="space-y-2">
                        {tasks.filter(t => t.status === 'completed').map(task => (
                          <div key={task.id} className="p-3 rounded-lg border border-green-900/30 bg-green-900/10 opacity-60 transition-all">
                            <div className="flex justify-between items-start mb-1">
                              <span className="text-sm font-medium line-through text-gray-500">{task.title}</span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded uppercase bg-green-900 text-green-400">concluído</span>
                            </div>
                            <div className="text-[10px] text-gray-500 font-mono flex justify-between items-center mt-1">
                              <span>ID: {task.id}</span>
                              {task.type && <span className="text-[9px] px-1 py-0.5 bg-gray-700 rounded">{task.type}</span>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* FALHOU */}
                  {tasks.filter(t => t.status === 'failed').length > 0 && (
                    <div>
                      <h4 className="text-xs font-bold text-gray-400 mb-2 flex items-center gap-2">
                        <ExclamationCircleIcon className="w-3 h-3 text-red-500" />
                        FALHOU ({tasks.filter(t => t.status === 'failed').length})
                      </h4>
                      <div className="space-y-2">
                        {tasks.filter(t => t.status === 'failed').map(task => (
                          <div key={task.id} className="p-3 rounded-lg border border-red-900/30 bg-red-900/10 transition-all">
                            <div className="flex justify-between items-start mb-1">
                              <span className="text-sm font-medium text-gray-200">{task.title}</span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded uppercase bg-red-900 text-red-400">falhou</span>
                            </div>
                            {task.output && (
                              <div className="mt-2 text-[9px] text-red-400 font-mono bg-red-950/30 p-2 rounded">
                                ❌ {task.output}
                              </div>
                            )}
                            <div className="text-[10px] text-gray-500 font-mono flex justify-between items-center mt-1">
                              <span>ID: {task.id}</span>
                              {task.type && <span className="text-[9px] px-1 py-0.5 bg-gray-700 rounded">{task.type}</span>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </section>

        {/* Right Column: System Logs */}
        <section className="lg:col-span-8 flex flex-col bg-[#0a0a0a] border border-gray-800 rounded-xl overflow-hidden shadow-2xl min-h-[500px]">
          <div className="p-4 border-b border-gray-800 bg-gray-900/50 flex justify-between items-center">
            <h3 className="font-mono text-sm font-bold text-gray-300 flex items-center gap-2">
              <CommandLineIcon className="w-4 h-4 text-orange-500" />
              SYSTEM LOGS
            </h3>
            <div className="flex gap-2">
              <div className="w-2 h-2 rounded-full bg-red-500" />
              <div className="w-2 h-2 rounded-full bg-yellow-500" />
              <div className="w-2 h-2 rounded-full bg-green-500" />
            </div>
          </div>

          <div className="flex-1 p-4 overflow-y-auto font-mono text-sm space-y-2 bg-black/50">
            {logs.length === 0 && (
              <div className="text-gray-600 italic text-center mt-20">System initialized. Waiting for events...</div>
            )}
            {logs.map((log, i) => (
              <div key={i} className="flex gap-3 hover:bg-white/5 p-1 rounded">
                <span className="text-gray-600 shrink-0">[{log.timestamp}]</span>
                <span className={`uppercase font-bold text-xs py-0.5 px-2 rounded h-fit shrink-0 ${log.source === 'system' ? 'bg-blue-900/30 text-blue-400' :
                  log.source === 'tool' ? 'bg-purple-900/30 text-purple-400' :
                    'bg-gray-800 text-gray-300'
                  }`}>
                  {log.source}
                </span>
                <span className={`break-words ${log.type === 'error' ? 'text-red-400' :
                  log.type === 'warning' ? 'text-yellow-400' :
                    log.type === 'success' ? 'text-green-400' :
                      'text-gray-300'
                  }`}>
                  {log.message}
                </span>
              </div>
            ))}
            <div ref={logsEndRef} />
          </div>
        </section>

      </main>

    </div>
  );
};

export default App;
