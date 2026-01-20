import { WebSocketServer } from 'ws';
import { exec } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import path from 'path';
import si from 'systeminformation';
import puppeteer from 'puppeteer';

const execAsync = promisify(exec);
const PORT = process.env.MCP_SERVER_PORT || 9999;

// Security: Blocked commands
const BLOCKED_COMMANDS = [
    'rm -rf', 'del /f', 'format', 'fdisk', 'mkfs',
    'shutdown', 'restart', 'reboot', 'taskkill /f',
    'reg delete', 'net user', 'netsh', 'sc delete'
];

// Security: Check if command is safe
function isSafeCommand(command) {
    const lowerCmd = command.toLowerCase();
    return !BLOCKED_COMMANDS.some(blocked => lowerCmd.includes(blocked));
}

// Browser Manager
class BrowserManager {
    constructor() {
        this.browser = null;
        this.page = null;
    }

    async ensureBrowser(headless = false) {
        if (!this.browser) {
            this.browser = await puppeteer.launch({
                headless,
                defaultViewport: { width: 1280, height: 720 },
                args: ['--no-sandbox']
            });
        }
        if (!this.page) {
            const pages = await this.browser.pages();
            this.page = pages.length > 0 ? pages[0] : await this.browser.newPage();
        }
        return this.page;
    }

    async close() {
        if (this.browser) {
            await this.browser.close();
            this.browser = null;
            this.page = null;
        }
    }

    isOpen() {
        return this.browser !== null;
    }
}

// MCP Server Class
class MCPServer {
    constructor() {
        this.wss = null;
        this.clients = new Set();
        this.reminders = [];
        this.browserManager = new BrowserManager();
        this.openedProcesses = []; // Rastreia processos abertos pelo MCP
    }

    start() {
        this.wss = new WebSocketServer({ 
            port: PORT,
            host: '0.0.0.0'
        });

        console.log(`🚀 MCP Server running on ws://localhost:${PORT}`);
        console.log('⚡ Ready to execute system tasks...\n');

        this.wss.on('connection', (ws) => {
            console.log('✅ Client connected');
            this.clients.add(ws);

            ws.on('message', async (data) => {
                let request = null;
                try {
                    request = JSON.parse(data.toString());
                    console.log(`📥 Received: ${request.tool} - ${JSON.stringify(request.args)}`);

                    const response = await this.handleToolCall(request, ws);

                    ws.send(JSON.stringify({
                        id: request.id,
                        success: true,
                        result: response
                    }));
                } catch (error) {
                    console.error('❌ Error:', error.message);
                    ws.send(JSON.stringify({
                        id: request?.id || 'unknown',
                        success: false,
                        error: error.message
                    }));
                }
            });

            ws.on('close', () => {
                console.log('🔌 Client disconnected');
                this.clients.delete(ws);
            });

            ws.on('error', (error) => {
                console.error('⚠️  WebSocket error:', error.message);
            });
        });
    }

    async handleToolCall(request, ws) {
        const { tool, args } = request;

        // Send progress update
        const sendProgress = (progress, message) => {
            ws.send(JSON.stringify({
                id: request.id,
                type: 'progress',
                progress,
                message
            }));
        };

        switch (tool) {
            case 'executeCommand':
                return await this.executeCommand(args.command, sendProgress);

            case 'openApplication':
                return await this.openApplication(args.appName, sendProgress);

            case 'createFile':
                return await this.createFile(args.filePath, args.content, sendProgress);

            case 'readFile':
                return await this.readFile(args.filePath, sendProgress);

            case 'editFile':
                return await this.editFile(args.filePath, args.content, sendProgress);

            case 'listFiles':
                return await this.listFiles(args.directory, sendProgress);

            case 'getSystemInfo':
                return await this.getSystemInfo(sendProgress);

            case 'searchWeb':
                return await this.searchWeb(args.query, sendProgress);

            case 'setReminder':
                return await this.setReminder(args.message, args.delaySeconds, sendProgress);

            case 'getWeather':
                return await this.getWeather(args.city, sendProgress);

            // VSCode Tools
            case 'openInVscode':
                return await this.openInVscode(args.path, args.line, sendProgress);

            case 'vscodeCommand':
                return await this.vscodeCommand(args.command, sendProgress);

            // Browser Tools
            case 'openBrowser':
                return await this.openBrowser(args.url, args.headless, sendProgress);

            case 'browserNavigate':
                return await this.browserNavigate(args.url, sendProgress);

            case 'browserClick':
                return await this.browserClick(args.selector, sendProgress);

            case 'browserType':
                return await this.browserType(args.selector, args.text, sendProgress);

            case 'browserScreenshot':
                return await this.browserScreenshot(args.filename, sendProgress);

            case 'browserGetText':
                return await this.browserGetText(args.selector, sendProgress);

            case 'browserClose':
                return await this.browserClose(sendProgress);

            // System Tools
            case 'copyToClipboard':
                return await this.copyToClipboard(args.text, sendProgress);

            case 'getClipboard':
                return await this.getClipboard(sendProgress);

            case 'showNotification':
                return await this.showNotification(args.title, args.message, sendProgress);

            case 'openUrl':
                return await this.openUrl(args.url, sendProgress);

            case 'searchGoogle':
                return await this.searchGoogle(args.query, sendProgress);

            case 'searchYoutube':
                return await this.searchYoutube(args.query, sendProgress);

            case 'runScript':
                return await this.runScript(args.script, args.language, sendProgress);

            case 'getRunningProcesses':
                return await this.getRunningProcesses(sendProgress);

            case 'killProcess':
                return await this.killProcess(args.processName, sendProgress);

            case 'setVolume':
                return await this.setVolume(args.level, sendProgress);

            case 'typeText':
                return await this.typeText(args.text, sendProgress);

            case 'pressKey':
                return await this.pressKey(args.key, sendProgress);

            case 'listOpenedByMcp':
                return await this.listOpenedByMcp(sendProgress);

            case 'closeOpenedByMcp':
                return await this.closeOpenedByMcp(args.id, sendProgress);

            case 'closeAllOpenedByMcp':
                return await this.closeAllOpenedByMcp(sendProgress);

            // Mouse & Keyboard Control
            case 'moveMouse':
                return await this.moveMouse(args.x, args.y, sendProgress);

            case 'clickMouse':
                return await this.clickMouse(args.button, args.x, args.y, sendProgress);

            case 'doubleClick':
                return await this.doubleClick(args.x, args.y, sendProgress);

            case 'rightClick':
                return await this.rightClick(args.x, args.y, sendProgress);

            case 'scrollMouse':
                return await this.scrollMouse(args.direction, args.amount, sendProgress);

            case 'dragMouse':
                return await this.dragMouse(args.fromX, args.fromY, args.toX, args.toY, sendProgress);

            case 'focusWindow':
                return await this.focusWindow(args.windowTitle, sendProgress);

            case 'getActiveWindow':
                return await this.getActiveWindow(sendProgress);

            case 'listWindows':
                return await this.listWindows(sendProgress);

            case 'minimizeWindow':
                return await this.minimizeWindow(args.windowTitle, sendProgress);

            case 'maximizeWindow':
                return await this.maximizeWindow(args.windowTitle, sendProgress);

            case 'getMousePosition':
                return await this.getMousePosition(sendProgress);

            case 'hotkey':
                return await this.hotkey(args.keys, sendProgress);

            // Agent-S Advanced GUI Tools
            case 'agentS':
                return await this.agentSCommand(args.command, args.params, sendProgress);

            case 'locateImage':
                return await this.locateImage(args.imagePath, sendProgress);

            case 'clickImage':
                return await this.clickImage(args.imagePath, sendProgress);

            default:
                throw new Error(`Unknown tool: ${tool}`);
        }
    }

    // Tool Implementations
    async executeCommand(command, sendProgress) {
        if (!isSafeCommand(command)) {
            throw new Error('⛔ Comando bloqueado por segurança');
        }

        sendProgress(10, 'Verificando segurança...');
        sendProgress(30, 'Executando comando...');

        try {
            const { stdout, stderr } = await execAsync(command, {
                shell: 'powershell.exe',
                timeout: 30000
            });

            sendProgress(100, 'Comando executado');
            return {
                output: stdout || stderr || 'Comando executado com sucesso',
                success: true
            };
        } catch (error) {
            throw new Error(`Erro ao executar: ${error.message}`);
        }
    }

    async openApplication(appName, sendProgress) {
        sendProgress(20, 'Procurando aplicativo...');

        const appMap = {
            'notepad': 'notepad.exe',
            'bloco de notas': 'notepad.exe',
            'calculator': 'calc.exe',
            'calculadora': 'calc.exe',
            'chrome': 'chrome.exe',
            'google chrome': 'chrome.exe',
            'edge': 'msedge.exe',
            'microsoft edge': 'msedge.exe',
            'explorer': 'explorer.exe',
            'explorador': 'explorer.exe',
            'paint': 'mspaint.exe',
            'cmd': 'cmd.exe',
            'terminal': 'wt.exe',
            'windows terminal': 'wt.exe',
            'powershell': 'powershell.exe',
            'vscode': 'code',
            'visual studio code': 'code',
            'code': 'code',
            'kiro': `${process.env.LOCALAPPDATA}\\Programs\\Kiro\\Kiro.exe`,
            'spotify': 'spotify.exe',
            'discord': 'discord.exe',
            'slack': 'slack.exe',
            'teams': 'ms-teams.exe',
            'outlook': 'outlook.exe',
            'word': 'winword.exe',
            'excel': 'excel.exe',
            'powerpoint': 'powerpnt.exe',
            'firefox': 'firefox.exe',
            'brave': 'brave.exe',
            'obs': 'obs64.exe',
            'obs studio': 'obs64.exe',
            'steam': 'steam.exe',
            'task manager': 'taskmgr.exe',
            'gerenciador de tarefas': 'taskmgr.exe',
            'settings': 'ms-settings:',
            'configurações': 'ms-settings:',
            'control panel': 'control.exe',
            'painel de controle': 'control.exe',
            'deezer': 'deezer.exe',
            'youtube': 'https://www.youtube.com',
            'github': 'https://github.com',
            'gmail': 'https://mail.google.com',
            'whatsapp': 'https://web.whatsapp.com',
            'twitter': 'https://twitter.com',
            'x': 'https://x.com',
            'linkedin': 'https://linkedin.com',
            'netflix': 'https://netflix.com',
            'amazon': 'https://amazon.com.br',
            'github desktop': 'GitHubDesktop.exe',
            'postman': 'Postman.exe',
            'figma': 'Figma.exe',
            'notion': 'Notion.exe',
            'telegram': 'Telegram.exe',
            'zoom': 'Zoom.exe',
            'antigravity': `${process.env.APPDATA}\\Microsoft\\Windows\\Start Menu\\Programs\\Antigravity\\Antigravity.lnk`,
            'anti gravity': `${process.env.APPDATA}\\Microsoft\\Windows\\Start Menu\\Programs\\Antigravity\\Antigravity.lnk`
        };

        const appLower = appName.toLowerCase();
        const executable = appMap[appLower] || appName;

        sendProgress(60, 'Abrindo aplicativo...');

        try {
            // Se for URL, abre no navegador padrão
            if (executable.startsWith('http://') || executable.startsWith('https://')) {
                await execAsync(`Start-Process "${executable}"`, { shell: 'powershell.exe' });
            } else if (executable.startsWith('ms-')) {
                // Windows Settings URIs
                await execAsync(`Start-Process "${executable}"`, { shell: 'powershell.exe' });
            } else {
                // Tenta abrir diretamente primeiro
                try {
                    await execAsync(`Start-Process ${executable}`, { shell: 'powershell.exe' });
                } catch {
                    // Se falhar, busca no menu iniciar e locais comuns
                    sendProgress(70, 'Buscando em locais comuns...');
                    const searchScript = `
                        $app = "${executable.replace(/\.exe$/i, '')}"
                        $locations = @(
                            "$env:APPDATA\\Microsoft\\Windows\\Start Menu\\Programs",
                            "$env:ProgramData\\Microsoft\\Windows\\Start Menu\\Programs",
                            "$env:LOCALAPPDATA\\Programs",
                            "$env:ProgramFiles",
                            "${process.env.ProgramFiles || 'C:\\Program Files'}",
                            "${process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)'}",
                            "$env:USERPROFILE\\Desktop"
                        )
                        foreach ($loc in $locations) {
                            $found = Get-ChildItem -Path $loc -Recurse -Filter "*$app*" -Include *.exe,*.lnk -ErrorAction SilentlyContinue | Select-Object -First 1
                            if ($found) {
                                Start-Process $found.FullName
                                Write-Output "Found: $($found.FullName)"
                                exit 0
                            }
                        }
                        throw "App not found"
                    `;
                    await execAsync(searchScript, { shell: 'powershell.exe', timeout: 15000 });
                }
            }
            // Rastreia o processo/app aberto
            const openedItem = {
                id: Date.now().toString(),
                name: appName,
                executable: executable,
                type: executable.startsWith('http') ? 'url' : 'app',
                openedAt: new Date().toISOString()
            };
            this.openedProcesses.push(openedItem);

            sendProgress(100, 'Aplicativo aberto');
            return { 
                message: `${appName} aberto com sucesso`, 
                success: true,
                trackingId: openedItem.id
            };
        } catch (error) {
            throw new Error(`Não foi possível abrir ${appName}: ${error.message}`);
        }
    }

    // Listar apps/URLs abertos pelo MCP
    async listOpenedByMcp(sendProgress) {
        sendProgress(50, 'Listando...');
        
        const list = this.openedProcesses.map(p => ({
            id: p.id,
            name: p.name,
            type: p.type,
            openedAt: p.openedAt
        }));

        sendProgress(100, 'Lista pronta');
        return { 
            opened: list, 
            count: list.length,
            message: list.length > 0 
                ? `${list.length} item(s) aberto(s): ${list.map(l => l.name).join(', ')}`
                : 'Nenhum item aberto pelo MCP',
            success: true 
        };
    }

    // Fechar um app específico aberto pelo MCP
    async closeOpenedByMcp(id, sendProgress) {
        sendProgress(30, 'Procurando item...');

        const item = this.openedProcesses.find(p => p.id === id);
        if (!item) {
            throw new Error('Item não encontrado na lista de abertos');
        }

        sendProgress(60, 'Fechando...');

        try {
            if (item.type === 'url') {
                // Para URLs, tenta fechar a aba do navegador (limitado)
                // Melhor abordagem: usar o browserManager se estiver usando puppeteer
                if (this.browserManager.isOpen()) {
                    await this.browserManager.close();
                }
            } else {
                // Para apps, tenta encerrar o processo
                const processName = path.basename(item.executable).replace(/\.(exe|lnk)$/i, '');
                await execAsync(`Stop-Process -Name "${processName}" -Force -ErrorAction SilentlyContinue`, { shell: 'powershell.exe' });
            }

            // Remove da lista
            this.openedProcesses = this.openedProcesses.filter(p => p.id !== id);

            sendProgress(100, 'Fechado');
            return { message: `${item.name} fechado`, success: true };
        } catch (error) {
            // Remove da lista mesmo se falhar (pode já ter sido fechado manualmente)
            this.openedProcesses = this.openedProcesses.filter(p => p.id !== id);
            return { message: `${item.name} removido da lista (pode já estar fechado)`, success: true };
        }
    }

    // Fechar todos os apps abertos pelo MCP
    async closeAllOpenedByMcp(sendProgress) {
        sendProgress(20, 'Fechando todos...');

        const total = this.openedProcesses.length;
        if (total === 0) {
            return { message: 'Nenhum item para fechar', success: true };
        }

        let closed = 0;
        for (const item of [...this.openedProcesses]) {
            try {
                if (item.type === 'app') {
                    const processName = path.basename(item.executable).replace(/\.(exe|lnk)$/i, '');
                    await execAsync(`Stop-Process -Name "${processName}" -Force -ErrorAction SilentlyContinue`, { shell: 'powershell.exe' });
                }
                closed++;
                sendProgress(20 + (closed / total) * 70, `Fechando ${item.name}...`);
            } catch {
                // Ignora erros
            }
        }

        // Fecha browser se estiver aberto
        if (this.browserManager.isOpen()) {
            await this.browserManager.close();
        }

        // Limpa a lista
        this.openedProcesses = [];

        sendProgress(100, 'Todos fechados');
        return { message: `${closed} de ${total} item(s) fechado(s)`, success: true };
    }

    async createFile(filePath, content, sendProgress) {
        sendProgress(20, 'Criando arquivo...');

        try {
            // Expandir caminhos especiais
            const expandedPath = filePath
                .replace('~', process.env.USERPROFILE)
                .replace('desktop', path.join(process.env.USERPROFILE, 'Desktop'))
                .replace('área de trabalho', path.join(process.env.USERPROFILE, 'Desktop'));

            const fullPath = path.isAbsolute(expandedPath) ? expandedPath : path.join(process.cwd(), expandedPath);

            sendProgress(50, 'Escrevendo conteúdo...');
            await fs.writeFile(fullPath, content || '', 'utf-8');

            sendProgress(100, 'Arquivo criado');
            return {
                message: `Arquivo criado: ${fullPath}`,
                path: fullPath,
                success: true
            };
        } catch (error) {
            throw new Error(`Erro ao criar arquivo: ${error.message}`);
        }
    }

    async readFile(filePath, sendProgress) {
        sendProgress(30, 'Lendo arquivo...');

        try {
            const content = await fs.readFile(filePath, 'utf-8');
            sendProgress(100, 'Arquivo lido');
            return {
                content,
                success: true
            };
        } catch (error) {
            throw new Error(`Erro ao ler arquivo: ${error.message}`);
        }
    }

    async editFile(filePath, content, sendProgress) {
        sendProgress(30, 'Editando arquivo...');

        try {
            await fs.writeFile(filePath, content, 'utf-8');
            sendProgress(100, 'Arquivo editado');
            return {
                message: `Arquivo editado: ${filePath}`,
                success: true
            };
        } catch (error) {
            throw new Error(`Erro ao editar arquivo: ${error.message}`);
        }
    }

    async listFiles(directory, sendProgress) {
        sendProgress(30, 'Listando arquivos...');

        try {
            const files = await fs.readdir(directory);
            sendProgress(100, 'Listagem completa');
            return {
                files,
                count: files.length,
                success: true
            };
        } catch (error) {
            throw new Error(`Erro ao listar arquivos: ${error.message}`);
        }
    }

    async getSystemInfo(sendProgress) {
        sendProgress(20, 'Coletando informações do sistema...');

        try {
            const [cpu, mem, osInfo, time] = await Promise.all([
                si.cpu(),
                si.mem(),
                si.osInfo(),
                si.time()
            ]);

            sendProgress(80, 'Processando dados...');

            const info = {
                cpu: {
                    manufacturer: cpu.manufacturer,
                    brand: cpu.brand,
                    speed: `${cpu.speed} GHz`,
                    cores: cpu.cores
                },
                memory: {
                    total: `${(mem.total / 1024 / 1024 / 1024).toFixed(2)} GB`,
                    used: `${(mem.used / 1024 / 1024 / 1024).toFixed(2)} GB`,
                    free: `${(mem.free / 1024 / 1024 / 1024).toFixed(2)} GB`,
                    usage: `${((mem.used / mem.total) * 100).toFixed(1)}%`
                },
                os: {
                    platform: osInfo.platform,
                    distro: osInfo.distro,
                    release: osInfo.release,
                    arch: osInfo.arch,
                    uptime: `${Math.floor(time.uptime / 3600)} horas`
                }
            };

            sendProgress(100, 'Informações coletadas');
            return { info, success: true };
        } catch (error) {
            throw new Error(`Erro ao obter informações: ${error.message}`);
        }
    }

    async searchWeb(query, sendProgress) {
        sendProgress(30, 'Buscando na web...');

        // Simulação de busca - em produção, usar API real
        const result = `Resultados para "${query}": Simulação de busca web. Em produção, integrar com Google Search API ou similar.`;

        sendProgress(100, 'Busca concluída');
        return {
            result,
            query,
            success: true
        };
    }

    async setReminder(message, delaySeconds, sendProgress) {
        sendProgress(50, 'Configurando lembrete...');

        const reminder = {
            id: Date.now().toString(),
            message,
            timestamp: new Date(Date.now() + delaySeconds * 1000).toISOString()
        };

        // Configurar timeout
        setTimeout(() => {
            console.log(`🔔 LEMBRETE: ${message}`);
            // Em produção, enviar notificação do sistema
        }, delaySeconds * 1000);

        this.reminders.push(reminder);
        sendProgress(100, 'Lembrete configurado');

        return {
            message: `Lembrete configurado para ${delaySeconds} segundos`,
            reminder,
            success: true
        };
    }

    async getWeather(city, sendProgress) {
        sendProgress(30, 'Consultando previsão...');

        // Simulação - em produção, usar API de clima
        const weather = {
            city,
            temperature: '25°C',
            condition: 'Parcialmente nublado',
            humidity: '65%',
            message: 'Simulação de previsão do tempo. Em produção, integrar com OpenWeather API ou similar.'
        };

        sendProgress(100, 'Previsão obtida');
        return { weather, success: true };
    }

    // VSCode Tools
    async openInVscode(filePath, line, sendProgress) {
        sendProgress(30, 'Abrindo no VSCode...');

        try {
            const command = line
                ? `code -g "${filePath}:${line}"`
                : `code "${filePath}"`;

            await execAsync(command, { shell: 'powershell.exe' });

            sendProgress(100, 'Aberto no VSCode');
            return {
                message: `Arquivo aberto no VSCode${line ? ` na linha ${line}` : ''}`,
                path: filePath,
                success: true
            };
        } catch (error) {
            throw new Error(`Erro ao abrir VSCode: ${error.message}`);
        }
    }

    async vscodeCommand(command, sendProgress) {
        sendProgress(30, 'Executando comando VSCode...');

        try {
            // Commands like: workbench.action.files.save, editor.action.formatDocument
            await execAsync(`code --command ${command}`, { shell: 'powershell.exe' });

            sendProgress(100, 'Comando executado');
            return {
                message: `Comando ${command} executado`,
                success: true
            };
        } catch (error) {
            throw new Error(`Erro ao executar comando: ${error.message}`);
        }
    }

    // Browser Tools
    async openBrowser(url, headless = false, sendProgress) {
        sendProgress(20, 'Iniciando browser...');

        try {
            const page = await this.browserManager.ensureBrowser(headless);

            sendProgress(50, 'Navegando...');
            await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });

            sendProgress(100, 'Página carregada');
            return {
                message: `Navegado para ${url}`,
                url: page.url(),
                title: await page.title(),
                success: true
            };
        } catch (error) {
            throw new Error(`Erro ao abrir browser: ${error.message}`);
        }
    }

    async browserNavigate(url, sendProgress) {
        sendProgress(30, 'Navegando...');

        try {
            if (!this.browserManager.isOpen()) {
                throw new Error('Browser não está aberto. Use openBrowser primeiro.');
            }

            const page = await this.browserManager.ensureBrowser();
            await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });

            sendProgress(100, 'Navegação concluída');
            return {
                message: `Navegado para ${url}`,
                url: page.url(),
                title: await page.title(),
                success: true
            };
        } catch (error) {
            throw new Error(`Erro na navegação: ${error.message}`);
        }
    }

    async browserClick(selector, sendProgress) {
        sendProgress(30, 'Procurando elemento...');

        try {
            if (!this.browserManager.isOpen()) {
                throw new Error('Browser não está aberto.');
            }

            const page = await this.browserManager.ensureBrowser();
            await page.waitForSelector(selector, { timeout: 10000 });

            sendProgress(70, 'Clicando...');
            await page.click(selector);

            sendProgress(100, 'Clique executado');
            return {
                message: `Clicado em ${selector}`,
                success: true
            };
        } catch (error) {
            throw new Error(`Erro ao clicar: ${error.message}`);
        }
    }

    async browserType(selector, text, sendProgress) {
        sendProgress(30, 'Procurando campo...');

        try {
            if (!this.browserManager.isOpen()) {
                throw new Error('Browser não está aberto.');
            }

            const page = await this.browserManager.ensureBrowser();
            await page.waitForSelector(selector, { timeout: 10000 });

            sendProgress(60, 'Digitando...');
            await page.type(selector, text);

            sendProgress(100, 'Texto digitado');
            return {
                message: `Texto digitado em ${selector}`,
                success: true
            };
        } catch (error) {
            throw new Error(`Erro ao digitar: ${error.message}`);
        }
    }

    async browserScreenshot(filename, sendProgress) {
        sendProgress(30, 'Capturando screenshot...');

        try {
            if (!this.browserManager.isOpen()) {
                throw new Error('Browser não está aberto.');
            }

            const page = await this.browserManager.ensureBrowser();

            // Save to Desktop/mcp-screenshots
            const desktopPath = path.join(process.env.USERPROFILE, 'Desktop', 'mcp-screenshots');
            await fs.mkdir(desktopPath, { recursive: true });

            const screenshotName = filename || `screenshot-${Date.now()}.png`;
            const screenshotPath = path.join(desktopPath, screenshotName);

            sendProgress(70, 'Salvando imagem...');
            await page.screenshot({ path: screenshotPath, fullPage: true });

            sendProgress(100, 'Screenshot salvo');
            return {
                message: `Screenshot salvo em ${screenshotPath}`,
                path: screenshotPath,
                success: true
            };
        } catch (error) {
            throw new Error(`Erro ao capturar screenshot: ${error.message}`);
        }
    }

    async browserGetText(selector, sendProgress) {
        sendProgress(30, 'Extraindo texto...');

        try {
            if (!this.browserManager.isOpen()) {
                throw new Error('Browser não está aberto.');
            }

            const page = await this.browserManager.ensureBrowser();

            let text;
            if (selector) {
                await page.waitForSelector(selector, { timeout: 10000 });
                text = await page.$eval(selector, el => el.textContent);
            } else {
                text = await page.evaluate(() => document.body.innerText);
            }

            sendProgress(100, 'Texto extraído');
            return {
                text: text.trim(),
                success: true
            };
        } catch (error) {
            throw new Error(`Erro ao extrair texto: ${error.message}`);
        }
    }

    async browserClose(sendProgress) {
        sendProgress(50, 'Fechando browser...');

        try {
            await this.browserManager.close();

            sendProgress(100, 'Browser fechado');
            return {
                message: 'Browser fechado com sucesso',
                success: true
            };
        } catch (error) {
            throw new Error(`Erro ao fechar browser: ${error.message}`);
        }
    }

    // System Tools
    async copyToClipboard(text, sendProgress) {
        sendProgress(30, 'Copiando para área de transferência...');

        try {
            // Escape special characters for PowerShell
            const escapedText = text.replace(/'/g, "''");
            await execAsync(`Set-Clipboard -Value '${escapedText}'`, { shell: 'powershell.exe' });

            sendProgress(100, 'Copiado');
            return { message: 'Texto copiado para área de transferência', success: true };
        } catch (error) {
            throw new Error(`Erro ao copiar: ${error.message}`);
        }
    }

    async getClipboard(sendProgress) {
        sendProgress(30, 'Lendo área de transferência...');

        try {
            const { stdout } = await execAsync('Get-Clipboard', { shell: 'powershell.exe' });

            sendProgress(100, 'Lido');
            return { content: stdout.trim(), success: true };
        } catch (error) {
            throw new Error(`Erro ao ler clipboard: ${error.message}`);
        }
    }

    async showNotification(title, message, sendProgress) {
        sendProgress(30, 'Enviando notificação...');

        try {
            const script = `
                [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null
                [Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null
                $template = @"
                <toast>
                    <visual>
                        <binding template="ToastText02">
                            <text id="1">${title}</text>
                            <text id="2">${message}</text>
                        </binding>
                    </visual>
                </toast>
"@
                $xml = New-Object Windows.Data.Xml.Dom.XmlDocument
                $xml.LoadXml($template)
                $toast = [Windows.UI.Notifications.ToastNotification]::new($xml)
                [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier("MCP Voice Agent").Show($toast)
            `;

            await execAsync(script, { shell: 'powershell.exe' });

            sendProgress(100, 'Notificação enviada');
            return { message: 'Notificação exibida', success: true };
        } catch (error) {
            // Fallback: usar msg.exe
            try {
                await execAsync(`msg * "${message}"`, { shell: 'powershell.exe' });
                sendProgress(100, 'Notificação enviada');
                return { message: 'Notificação exibida (fallback)', success: true };
            } catch {
                throw new Error(`Erro ao mostrar notificação: ${error.message}`);
            }
        }
    }

    async openUrl(url, sendProgress) {
        sendProgress(30, 'Abrindo URL...');

        try {
            await execAsync(`Start-Process "${url}"`, { shell: 'powershell.exe' });

            sendProgress(100, 'URL aberta');
            return { message: `Aberto: ${url}`, url, success: true };
        } catch (error) {
            throw new Error(`Erro ao abrir URL: ${error.message}`);
        }
    }

    async searchGoogle(query, sendProgress) {
        sendProgress(30, 'Abrindo busca no Google...');

        try {
            const encodedQuery = encodeURIComponent(query);
            const url = `https://www.google.com/search?q=${encodedQuery}`;
            await execAsync(`Start-Process "${url}"`, { shell: 'powershell.exe' });

            sendProgress(100, 'Busca aberta');
            return { message: `Buscando: ${query}`, url, success: true };
        } catch (error) {
            throw new Error(`Erro ao buscar: ${error.message}`);
        }
    }

    async searchYoutube(query, sendProgress) {
        sendProgress(30, 'Abrindo busca no YouTube...');

        try {
            const encodedQuery = encodeURIComponent(query);
            const url = `https://www.youtube.com/results?search_query=${encodedQuery}`;
            await execAsync(`Start-Process "${url}"`, { shell: 'powershell.exe' });

            sendProgress(100, 'Busca aberta');
            return { message: `Buscando no YouTube: ${query}`, url, success: true };
        } catch (error) {
            throw new Error(`Erro ao buscar: ${error.message}`);
        }
    }

    async runScript(script, language = 'powershell', sendProgress) {
        sendProgress(20, 'Executando script...');

        if (!isSafeCommand(script)) {
            throw new Error('⛔ Script bloqueado por segurança');
        }

        try {
            let result;
            if (language === 'python') {
                result = await execAsync(`python -c "${script.replace(/"/g, '\\"')}"`, { shell: 'powershell.exe', timeout: 30000 });
            } else if (language === 'node' || language === 'javascript') {
                result = await execAsync(`node -e "${script.replace(/"/g, '\\"')}"`, { shell: 'powershell.exe', timeout: 30000 });
            } else {
                result = await execAsync(script, { shell: 'powershell.exe', timeout: 30000 });
            }

            sendProgress(100, 'Script executado');
            return { output: result.stdout || result.stderr || 'Executado', success: true };
        } catch (error) {
            throw new Error(`Erro ao executar script: ${error.message}`);
        }
    }

    async getRunningProcesses(sendProgress) {
        sendProgress(30, 'Listando processos...');

        try {
            const { stdout } = await execAsync(
                'Get-Process | Select-Object -First 20 Name, Id, CPU, WorkingSet | ConvertTo-Json',
                { shell: 'powershell.exe' }
            );

            sendProgress(100, 'Processos listados');
            return { processes: JSON.parse(stdout), success: true };
        } catch (error) {
            throw new Error(`Erro ao listar processos: ${error.message}`);
        }
    }

    async killProcess(processName, sendProgress) {
        sendProgress(30, 'Encerrando processo...');

        // Security check
        const blockedProcesses = ['system', 'csrss', 'wininit', 'services', 'lsass', 'smss'];
        if (blockedProcesses.includes(processName.toLowerCase())) {
            throw new Error('⛔ Processo do sistema protegido');
        }

        // Mapa de nomes comuns para nomes de processo reais
        const processMap = {
            'vscode': 'Code',
            'visual studio code': 'Code',
            'code': 'Code',
            'chrome': 'chrome',
            'google chrome': 'chrome',
            'edge': 'msedge',
            'firefox': 'firefox',
            'notepad': 'notepad',
            'explorer': 'explorer',
            'spotify': 'Spotify',
            'discord': 'Discord',
            'slack': 'slack',
            'teams': 'Teams',
            'outlook': 'OUTLOOK',
            'word': 'WINWORD',
            'excel': 'EXCEL',
            'kiro': 'Kiro'
        };

        // Remove .exe se presente e busca no mapa
        const cleanName = processName.replace(/\.exe$/i, '').toLowerCase();
        const actualProcess = processMap[cleanName] || processName.replace(/\.exe$/i, '');

        try {
            await execAsync(`Stop-Process -Name "${actualProcess}" -Force -ErrorAction Stop`, { shell: 'powershell.exe' });

            sendProgress(100, 'Processo encerrado');
            return { message: `Processo ${actualProcess} encerrado`, success: true };
        } catch (error) {
            throw new Error(`Erro ao encerrar processo: ${error.message}`);
        }
    }

    async setVolume(level, sendProgress) {
        sendProgress(30, 'Ajustando volume...');

        try {
            const volumeLevel = Math.max(0, Math.min(100, parseInt(level)));
            const script = `
                $obj = New-Object -ComObject WScript.Shell
                1..50 | ForEach-Object { $obj.SendKeys([char]174) }
                1..${Math.floor(volumeLevel / 2)} | ForEach-Object { $obj.SendKeys([char]175) }
            `;
            await execAsync(script, { shell: 'powershell.exe' });

            sendProgress(100, 'Volume ajustado');
            return { message: `Volume ajustado para ~${volumeLevel}%`, success: true };
        } catch (error) {
            throw new Error(`Erro ao ajustar volume: ${error.message}`);
        }
    }

    async typeText(text, sendProgress) {
        sendProgress(30, 'Digitando texto...');

        try {
            // Escapa aspas para Python
            const escapedText = text.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
            await this.runPyAutoGui(`pyautogui.write('${escapedText}', interval=0.02)`, sendProgress);
            sendProgress(100, 'Texto digitado');
            return { message: 'Texto digitado', success: true };
        } catch (error) {
            throw new Error(`Erro ao digitar: ${error.message}`);
        }
    }

    async pressKey(key, sendProgress) {
        sendProgress(30, 'Pressionando tecla...');

        try {
            // Mapeia teclas para pyautogui
            const keyMap = {
                'enter': 'enter', 'return': 'enter',
                'tab': 'tab',
                'escape': 'escape', 'esc': 'escape',
                'space': 'space',
                'backspace': 'backspace',
                'delete': 'delete', 'del': 'delete',
                'up': 'up', 'down': 'down', 'left': 'left', 'right': 'right',
                'home': 'home', 'end': 'end',
                'pageup': 'pageup', 'pagedown': 'pagedown',
                'f1': 'f1', 'f2': 'f2', 'f3': 'f3', 'f4': 'f4',
                'f5': 'f5', 'f6': 'f6', 'f7': 'f7', 'f8': 'f8',
                'f9': 'f9', 'f10': 'f10', 'f11': 'f11', 'f12': 'f12'
            };

            const lowerKey = key.toLowerCase();
            
            // Verifica se é uma combinação de teclas (ctrl+c, alt+tab, etc)
            if (lowerKey.includes('+')) {
                const keys = lowerKey.split('+').map(k => k.trim());
                const pyKeys = keys.map(k => keyMap[k] || k).join("', '");
                await this.runPyAutoGui(`pyautogui.hotkey('${pyKeys}')`, sendProgress);
            } else {
                const pyKey = keyMap[lowerKey] || lowerKey;
                await this.runPyAutoGui(`pyautogui.press('${pyKey}')`, sendProgress);
            }

            sendProgress(100, 'Tecla pressionada');
            return { message: `Tecla ${key} pressionada`, success: true };
        } catch (error) {
            throw new Error(`Erro ao pressionar tecla: ${error.message}`);
        }
    }

    // ========== MOUSE & KEYBOARD CONTROL (PyAutoGUI) ==========

    // Usando pyautogui para controle de mouse/teclado (mais confiável)
    async runPyAutoGui(code, sendProgress) {
        try {
            const escapedCode = code.replace(/"/g, '\\"').replace(/\n/g, '; ');
            const { stdout } = await execAsync(
                `python -c "import pyautogui; pyautogui.FAILSAFE=False; ${escapedCode}"`,
                { shell: 'powershell.exe', timeout: 10000 }
            );
            return stdout.trim();
        } catch (error) {
            throw new Error(`PyAutoGUI error: ${error.message}`);
        }
    }

    async moveMouse(x, y, sendProgress) {
        sendProgress(30, 'Movendo mouse...');

        try {
            await this.runPyAutoGui(`pyautogui.moveTo(${x}, ${y}, duration=0.3)`, sendProgress);
            sendProgress(100, 'Mouse movido');
            return { message: `Mouse movido para (${x}, ${y})`, success: true };
        } catch (error) {
            throw new Error(`Erro ao mover mouse: ${error.message}`);
        }
    }

    async clickMouse(button = 'left', x, y, sendProgress) {
        sendProgress(30, 'Clicando...');

        try {
            let code;
            if (x !== undefined && y !== undefined) {
                code = `pyautogui.click(${x}, ${y}, button='${button}')`;
            } else {
                code = `pyautogui.click(button='${button}')`;
            }
            await this.runPyAutoGui(code, sendProgress);
            sendProgress(100, 'Clique executado');
            return { message: `Clique ${button} executado${x !== undefined ? ` em (${x}, ${y})` : ''}`, success: true };
        } catch (error) {
            throw new Error(`Erro ao clicar: ${error.message}`);
        }
    }

    async doubleClick(x, y, sendProgress) {
        sendProgress(30, 'Duplo clique...');

        try {
            let code;
            if (x !== undefined && y !== undefined) {
                code = `pyautogui.doubleClick(${x}, ${y})`;
            } else {
                code = `pyautogui.doubleClick()`;
            }
            await this.runPyAutoGui(code, sendProgress);
            sendProgress(100, 'Duplo clique executado');
            return { message: `Duplo clique executado${x !== undefined ? ` em (${x}, ${y})` : ''}`, success: true };
        } catch (error) {
            throw new Error(`Erro no duplo clique: ${error.message}`);
        }
    }

    async rightClick(x, y, sendProgress) {
        return await this.clickMouse('right', x, y, sendProgress);
    }

    async scrollMouse(direction = 'down', amount = 3, sendProgress) {
        sendProgress(30, 'Scrollando...');

        try {
            const scrollAmount = direction === 'up' ? amount : -amount;
            await this.runPyAutoGui(`pyautogui.scroll(${scrollAmount})`, sendProgress);
            sendProgress(100, 'Scroll executado');
            return { message: `Scroll ${direction} executado`, success: true };
        } catch (error) {
            throw new Error(`Erro ao scrollar: ${error.message}`);
        }
    }

    async dragMouse(fromX, fromY, toX, toY, sendProgress) {
        sendProgress(20, 'Iniciando drag...');

        try {
            await this.runPyAutoGui(
                `pyautogui.moveTo(${fromX}, ${fromY}); pyautogui.drag(${toX - fromX}, ${toY - fromY}, duration=0.5)`,
                sendProgress
            );
            sendProgress(100, 'Drag concluído');
            return { message: `Drag de (${fromX}, ${fromY}) para (${toX}, ${toY})`, success: true };
        } catch (error) {
            throw new Error(`Erro no drag: ${error.message}`);
        }
    }

    async focusWindow(windowTitle, sendProgress) {
        sendProgress(30, 'Focando janela...');

        try {
            const script = `
                Add-Type @"
                using System;
                using System.Runtime.InteropServices;
                public class WindowFocus {
                    [DllImport("user32.dll")]
                    public static extern bool SetForegroundWindow(IntPtr hWnd);
                    [DllImport("user32.dll")]
                    public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
                }
"@
                $process = Get-Process | Where-Object { $_.MainWindowTitle -like "*${windowTitle}*" } | Select-Object -First 1
                if ($process) {
                    [WindowFocus]::ShowWindow($process.MainWindowHandle, 9)
                    [WindowFocus]::SetForegroundWindow($process.MainWindowHandle)
                    Write-Output "Focused: $($process.MainWindowTitle)"
                } else {
                    throw "Window not found"
                }
            `;
            const { stdout } = await execAsync(script, { shell: 'powershell.exe' });

            sendProgress(100, 'Janela focada');
            return { message: `Janela "${windowTitle}" ativada`, output: stdout.trim(), success: true };
        } catch (error) {
            throw new Error(`Erro ao focar janela: ${error.message}`);
        }
    }

    async getActiveWindow(sendProgress) {
        sendProgress(30, 'Obtendo janela ativa...');

        try {
            const script = `
                Add-Type @"
                using System;
                using System.Runtime.InteropServices;
                using System.Text;
                public class ActiveWindow {
                    [DllImport("user32.dll")]
                    public static extern IntPtr GetForegroundWindow();
                    [DllImport("user32.dll")]
                    public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);
                }
"@
                $hwnd = [ActiveWindow]::GetForegroundWindow()
                $sb = New-Object System.Text.StringBuilder 256
                [ActiveWindow]::GetWindowText($hwnd, $sb, 256) | Out-Null
                Write-Output $sb.ToString()
            `;
            const { stdout } = await execAsync(script, { shell: 'powershell.exe' });

            sendProgress(100, 'Obtido');
            return { activeWindow: stdout.trim(), success: true };
        } catch (error) {
            throw new Error(`Erro ao obter janela ativa: ${error.message}`);
        }
    }

    async listWindows(sendProgress) {
        sendProgress(30, 'Listando janelas...');

        try {
            const { stdout } = await execAsync(
                `Get-Process | Where-Object { $_.MainWindowTitle -ne '' } | Select-Object ProcessName, MainWindowTitle, Id | ConvertTo-Json`,
                { shell: 'powershell.exe' }
            );

            const windows = JSON.parse(stdout || '[]');
            sendProgress(100, 'Janelas listadas');
            return { 
                windows: Array.isArray(windows) ? windows : [windows],
                count: Array.isArray(windows) ? windows.length : 1,
                success: true 
            };
        } catch (error) {
            throw new Error(`Erro ao listar janelas: ${error.message}`);
        }
    }

    async minimizeWindow(windowTitle, sendProgress) {
        sendProgress(30, 'Minimizando...');

        try {
            const script = `
                Add-Type @"
                using System;
                using System.Runtime.InteropServices;
                public class WindowMin {
                    [DllImport("user32.dll")]
                    public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
                }
"@
                $process = Get-Process | Where-Object { $_.MainWindowTitle -like "*${windowTitle}*" } | Select-Object -First 1
                if ($process) {
                    [WindowMin]::ShowWindow($process.MainWindowHandle, 6)
                } else {
                    throw "Window not found"
                }
            `;
            await execAsync(script, { shell: 'powershell.exe' });

            sendProgress(100, 'Minimizado');
            return { message: `Janela "${windowTitle}" minimizada`, success: true };
        } catch (error) {
            throw new Error(`Erro ao minimizar: ${error.message}`);
        }
    }

    async maximizeWindow(windowTitle, sendProgress) {
        sendProgress(30, 'Maximizando...');

        try {
            const script = `
                Add-Type @"
                using System;
                using System.Runtime.InteropServices;
                public class WindowMax {
                    [DllImport("user32.dll")]
                    public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
                }
"@
                $process = Get-Process | Where-Object { $_.MainWindowTitle -like "*${windowTitle}*" } | Select-Object -First 1
                if ($process) {
                    [WindowMax]::ShowWindow($process.MainWindowHandle, 3)
                } else {
                    throw "Window not found"
                }
            `;
            await execAsync(script, { shell: 'powershell.exe' });

            sendProgress(100, 'Maximizado');
            return { message: `Janela "${windowTitle}" maximizada`, success: true };
        } catch (error) {
            throw new Error(`Erro ao maximizar: ${error.message}`);
        }
    }

    async getMousePosition(sendProgress) {
        sendProgress(30, 'Obtendo posição...');

        try {
            const script = `
                Add-Type -AssemblyName System.Windows.Forms
                $pos = [System.Windows.Forms.Cursor]::Position
                Write-Output "$($pos.X),$($pos.Y)"
            `;
            const { stdout } = await execAsync(script, { shell: 'powershell.exe' });
            const [x, y] = stdout.trim().split(',').map(Number);

            sendProgress(100, 'Posição obtida');
            return { x, y, message: `Mouse em (${x}, ${y})`, success: true };
        } catch (error) {
            throw new Error(`Erro ao obter posição: ${error.message}`);
        }
    }

    async hotkey(keys, sendProgress) {
        sendProgress(30, 'Executando hotkey...');

        try {
            // Converte array de teclas para formato SendKeys
            // Ex: ['ctrl', 'shift', 'esc'] -> '^+{ESC}'
            const keyMap = {
                'ctrl': '^', 'control': '^',
                'alt': '%',
                'shift': '+',
                'win': '^{ESC}', 'windows': '^{ESC}',
                'enter': '{ENTER}', 'return': '{ENTER}',
                'tab': '{TAB}',
                'escape': '{ESC}', 'esc': '{ESC}',
                'space': ' ',
                'backspace': '{BACKSPACE}', 'back': '{BACKSPACE}',
                'delete': '{DELETE}', 'del': '{DELETE}',
                'home': '{HOME}',
                'end': '{END}',
                'pageup': '{PGUP}', 'pgup': '{PGUP}',
                'pagedown': '{PGDN}', 'pgdn': '{PGDN}',
                'up': '{UP}', 'down': '{DOWN}', 'left': '{LEFT}', 'right': '{RIGHT}',
                'f1': '{F1}', 'f2': '{F2}', 'f3': '{F3}', 'f4': '{F4}',
                'f5': '{F5}', 'f6': '{F6}', 'f7': '{F7}', 'f8': '{F8}',
                'f9': '{F9}', 'f10': '{F10}', 'f11': '{F11}', 'f12': '{F12}',
                'printscreen': '{PRTSC}', 'prtsc': '{PRTSC}',
                'insert': '{INSERT}', 'ins': '{INSERT}'
            };

            let sendKeysStr = '';
            const keyArray = Array.isArray(keys) ? keys : keys.split('+').map(k => k.trim());
            
            for (const key of keyArray) {
                const lowerKey = key.toLowerCase();
                sendKeysStr += keyMap[lowerKey] || key;
            }

            const script = `
                Add-Type -AssemblyName System.Windows.Forms
                [System.Windows.Forms.SendKeys]::SendWait('${sendKeysStr}')
            `;
            await execAsync(script, { shell: 'powershell.exe' });

            sendProgress(100, 'Hotkey executada');
            return { message: `Hotkey ${keyArray.join('+')} executada`, success: true };
        } catch (error) {
            throw new Error(`Erro na hotkey: ${error.message}`);
        }
    }

    // ========== AGENT-S INTEGRATION ==========

    async agentSCommand(command, params = {}, sendProgress) {
        sendProgress(20, `Executando Agent-S: ${command}...`);

        try {
            const paramsJson = JSON.stringify(params).replace(/"/g, '\\"');
            const { stdout } = await execAsync(
                `python agent_s_bridge.py ${command} "${paramsJson}"`,
                { shell: 'powershell.exe', cwd: __dirname, timeout: 30000 }
            );

            sendProgress(100, 'Comando executado');
            return JSON.parse(stdout.trim());
        } catch (error) {
            throw new Error(`Erro Agent-S: ${error.message}`);
        }
    }

    async locateImage(imagePath, sendProgress) {
        sendProgress(30, 'Procurando imagem na tela...');

        try {
            const result = await this.agentSCommand('locate', { image: imagePath }, () => {});
            sendProgress(100, result.found ? 'Imagem encontrada' : 'Imagem não encontrada');
            return result;
        } catch (error) {
            throw new Error(`Erro ao localizar imagem: ${error.message}`);
        }
    }

    async clickImage(imagePath, sendProgress) {
        sendProgress(30, 'Procurando e clicando na imagem...');

        try {
            const result = await this.agentSCommand('click_image', { image: imagePath }, () => {});
            sendProgress(100, result.success ? 'Clicado na imagem' : 'Imagem não encontrada');
            return result;
        } catch (error) {
            throw new Error(`Erro ao clicar na imagem: ${error.message}`);
        }
    }
}

// Start Server
const server = new MCPServer();
server.start();

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\n🛑 Shutting down MCP Server...');
    process.exit(0);
});
