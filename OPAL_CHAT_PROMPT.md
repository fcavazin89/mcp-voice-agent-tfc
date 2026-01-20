# 🤖 PROMPT PARA CHAT DO GOOGLE OPAL

## Copie e cole este prompt no chat do Google OPAL

---

Crie um aplicativo web chamado "MCP Voice Agent" - um agente de voz AI avançado (Master Control Program) para controle por voz e gerenciamento de tarefas.

## DESIGN E INTERFACE

**Tema:** Futurista dark theme

- Background: preto sólido (#000000)
- Cores primárias: azul elétrico (#3B82F6), ciano
- Cores de status: verde (#10B981), amarelo (#EAB308), vermelho (#EF4444)
- Fontes: Inter (sans-serif) e Space Mono (monospace)
- Layout responsivo para desktop e mobile

**Estrutura da página:**

1. HEADER (topo):
   - Logo com ícone de CPU chip azul
   - Título: "MCP CORE v2.5" em fonte monospace
   - Subtítulo: "Master Control Program"
   - Indicador de status com bolinha (verde quando conectado, vermelha quando desconectado)
   - Status em texto (ex: "CONNECTED", "DISCONNECTED", "SPEAKING")

2. COLUNA ESQUERDA (ocupando 1/3 da tela):

   A) Card de Visualizador e Controles:
   - Background: #0a0a0a com borda cinza escuro
   - Visualizador de áudio circular (300x300px) no centro
     - Quando desconectado: círculo azul estático
     - Quando falando: ondas sonoras animadas em azul
     - Efeito de gradiente radial azul transparente
   - Botões centralizados abaixo:
     - Quando desconectado: Botão azul "ATIVAR AGENTE" com ícone de microfone
     - Quando conectado: Botão vermelho "DESCONECTAR" com ícone de stop
   - Texto pequeno abaixo: status da conexão

   B) Card de TODO List:
   - Header: "TODO LIST" com ícone de check e contador total
   - Dividido em 4 seções (mostrar apenas se houver tarefas):

     "A FAZER" (amarelo):
     - Header com bolinha amarela e contador
     - Cards com borda amarelo/30% e fundo amarelo/10%
     - Título da tarefa
     - Badge "PENDENTE" em amarelo
     - ID da tarefa em fonte mono

     "EM DESENVOLVIMENTO" (azul pulsante):
     - Header com bolinha azul animada e contador
     - Cards com borda azul/50% e fundo azul/20%
     - Brilho/sombra azul ao redor (glow effect)
     - Barra de progresso se houver
     - Badge "EXECUTANDO" azul pulsante
     - Porcentagem e mensagem de progresso

     "FEITO" (verde):
     - Header com ícone de check verde e contador
     - Cards com borda verde/30% e fundo verde/10%
     - Texto riscado e opacidade 60%
     - Badge "CONCLUÍDO" verde

     "FALHOU" (vermelho):
     - Header com ícone de exclamação vermelho e contador
     - Cards com borda vermelho/30% e fundo vermelho/10%
     - Mensagem de erro em fundo vermelho escuro
     - Badge "FALHOU" vermelho

   - Se não houver tarefas: ícone grande de check cinza e texto "Nenhuma tarefa pendente"

3. COLUNA DIREITA (ocupando 2/3 da tela):

   Card de System Logs:
   - Header: "SYSTEM LOGS" com ícone de terminal
   - Três bolinhas coloridas (vermelho, amarelo, verde)
   - Fundo preto/50% com scroll
   - Cada log mostra:
     - Timestamp entre colchetes em cinza
     - Badge da fonte: SYSTEM (azul), TOOL (roxo), USER (cinza)
     - Mensagem colorida por tipo:
       - Info: cinza claro
       - Success: verde
       - Warning: amarelo
       - Error: vermelho
   - Auto-scroll para o último log
   - Se vazio: "System initialized. Waiting for events..."

## FUNCIONALIDADES

1. **Gerenciamento de Tarefas:**
   - Criar tarefas (adiciona em "A FAZER")
   - Marcar como concluída (move para "FEITO")
   - Deletar tarefas
   - Tarefas de sistema mostram progresso (0-100%)
   - IMPORTANTE: Salvar TUDO no localStorage automaticamente
   - IMPORTANTE: Carregar tarefas do localStorage ao abrir

2. **Integração com Gemini Live API:**
   - Capturar áudio do microfone
   - Enviar para Gemini Live API (modelo: gemini-2.5-flash-native-audio-preview-09-2025)
   - Voice: "Kore"
   - Receber e tocar resposta de áudio
   - Status muda para "SPEAKING" quando IA fala
   - Visualizador anima com ondas sonoras

3. **Conexão WebSocket MCP (Opcional):**
   - Ao conectar, tentar ws://localhost:8080 (ou URL salva no localStorage)
   - Se falhar: warning nos logs mas continua funcionando
   - Se conectar: success nos logs
   - Permite executar comandos de sistema via ferramentas

4. **Tools/Ferramentas para Gemini:**

   manageTask:
   - action: 'create' | 'complete' | 'delete'
   - title: string (para create)
   - id: string (para complete/delete)

   executeCommand, openApplication, createFile, readFile, editFile, listFiles, getSystemInfo, searchWeb, setReminder, getWeather
   - Cada uma precisa de parâmetros específicos
   - Quando executadas, criar tarefa de sistema com progresso
   - Atualizar progresso em tempo real
   - Marcar como completed ou failed ao terminar

5. **System Instructions para Gemini:**
   "Você é um Agente de Controle Mestre (MCP) avançado com acesso total ao sistema.

   CAPACIDADES:
   - Executar comandos do sistema
   - Abrir aplicativos e programas
   - Criar, ler e editar arquivos
   - Buscar informações na web
   - Gerenciar lembretes
   - Obter informações do sistema

   Você fala português do Brasil. Seja conciso, eficiente e útil.

   IMPORTANTE: Quando o usuário pedir para realizar uma ação no sistema, use as ferramentas apropriadas.
   - Para abrir apps: use 'openApplication'
   - Para criar arquivos: use 'createFile'
   - Para executar comandos: use 'executeCommand'
   - Para tarefas UI: use 'manageTask'

   Sempre confirme quando uma ação for executada com sucesso."

## DADOS E PERSISTÊNCIA

**Task (TypeScript):**

```typescript
{
  id: string,           // ID único
  title: string,        // Descrição da tarefa
  status: 'pending' | 'running' | 'completed' | 'failed',
  type: 'ui' | 'system',
  progress?: number,    // 0-100 para tarefas do sistema
  output?: string,      // Mensagem de progresso ou erro
  createdAt: string     // ISO timestamp
}
```

**Salvar no localStorage:**

- Chave: 'mcp-tasks'
- Valor: JSON.stringify(array de tasks)
- Salvar automaticamente quando tasks mudarem
- Carregar ao inicializar app

**Configuração dinâmica:**

- Chave: 'mcp-server-url'
- Permite override da URL do servidor MCP

## ANIMAÇÕES E EFEITOS

- Transições suaves (transition-all)
- Tarefas "running" com brilho azul pulsante
- Hover states em cards e botões
- Auto-scroll suave nos logs
- Botão "ATIVAR AGENTE" com sombra azul brilhante
- Status "CONNECTED" com bolinha animada (pulse)

## TECNOLOGIAS REQUERIDAS

- React com hooks (useState, useEffect, useRef, useCallback)
- TypeScript
- Google Gemini Live API (@google/genai v1.30.0)
- WebSocket para MCP (opcional, graceful fallback)
- localStorage para persistência
- AudioContext para processamento de áudio
- Heroicons para ícones
- TailwindCSS para estilo

## PWA CONFIGURATION

- Nome: "MCP Voice Agent"
- Short name: "MCP Agent"
- Theme color: #000000
- Background: #000000
- Display: standalone
- Ícones: 192x192 e 512x512
- Service worker para cache

## VARIÁVEIS DE AMBIENTE

- GEMINI_API_KEY (obrigatório)
- MCP_SERVER_URL (opcional, padrão: ws://localhost:8080)

## COMPORTAMENTO ESPERADO

1. Usuário clica "ATIVAR AGENTE"
2. Solicita permissão de microfone
3. Tenta conectar ao MCP server
4. Conecta ao Gemini
5. Status vira "CONNECTED"
6. Usuário fala comando (ex: "crie uma tarefa de estudar Python")
7. Visualizador anima (ondas sonoras)
8. Gemini processa e chama tool 'manageTask'
9. Tarefa aparece em "A FAZER"
10. Status vira "SPEAKING"
11. Gemini responde em áudio
12. Status volta para "CONNECTED"
13. Tarefa é salva no localStorage
14. Se recarregar, tarefa permanece

---

Construa este aplicativo completo, funcional e visualmente impactante. Priorize a estética futurista, animações suaves e experiência de usuário premium.
