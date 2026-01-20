# 🎯 Prompt para Google OPAL - MCP Voice Agent

## Prompt de Criação no Google OPAL

Copie e cole este prompt no Google OPAL quando criar o app:

---

**Nome do App:** MCP Voice Agent

**Descrição:**

Crie um agente de voz AI avançado (Master Control Program) que permite controle por voz de sistemas e gerenciamento de tarefas. O aplicativo deve:

### Funcionalidades Principais

1. **Interface de Voz com IA**
   - Integração com Google Gemini Live API para comunicação por voz
   - Visualizador de áudio em tempo real
   - Detecção de fala e resposta por voz

2. **Gerenciamento de Tarefas (TODO)**
   - Criar, marcar como concluído e deletar tarefas por comando de voz
   - Organizar tarefas em 4 categorias visuais:
     - A Fazer (amarelo)
     - Em Desenvolvimento (azul pulsante)
     - Feito (verde, riscado)
     - Falhou (vermelho)
   - Persistência automática no localStorage
   - Contadores por categoria

3. **Integração com Servidor MCP (Opcional)**
   - Conectar via WebSocket ao servidor MCP local
   - Suporte para URL dinâmica (configurável via localStorage)
   - Executar comandos de sistema quando conectado
   - Modo offline/fallback quando desconectado

4. **Design UI**
   - Tema escuro futurista (#000000)
   - Cores: Azul elétrico (#3B82F6), verde, amarelo, vermelho
   - Fonte: Inter e Space Mono (monospace)
   - Ícones: Heroicons
   - Layout responsivo (desktop e mobile)
   - Componentes:
     - Header com status de conexão
     - Visualizador de áudio circular
     - Painel de tarefas TODO organizado
     - Logs do sistema em tempo real

5. **PWA Features**
   - Instalável como app nativo
   - Ícones 192x192 e 512x512
   - Tema preto (#000000)
   - Service worker para cache offline

### Tecnologias

- **Frontend:** React 19 + TypeScript + Vite
- **Estilo:** TailwindCSS
- **IA:** Google Gemini Live API (native audio)
- **Comunicação:** WebSocket (para MCP server)
- **Storage:** localStorage para persistência
- **PWA:** vite-plugin-pwa

### Variáveis de Ambiente Necessárias

```
GEMINI_API_KEY=sua_chave_api_do_gemini
MCP_SERVER_URL= (opcional, padrão: ws://localhost:8080)
```

### Estrutura de Dados

**Task:**

```typescript
{
  id: string,
  title: string,
  status: 'pending' | 'running' | 'completed' | 'failed',
  type: 'ui' | 'system',
  progress?: number,
  output?: string,
  createdAt: string
}
```

**Log Entry:**

```typescript
{
  timestamp: string,
  message: string,
  source: 'system' | 'tool' | 'user',
  type: 'info' | 'success' | 'warning' | 'error'
}
```

### Voice Commands Esperados

- "Crie uma tarefa de [descrição]"
- "Marque a tarefa [ID] como concluída"
- "Delete a tarefa [ID]"
- "Abra o [aplicativo]" (se MCP conectado)
- "Execute o comando [comando]" (se MCP conectado)
- "Crie um arquivo [caminho] com conteúdo [conteúdo]" (se MCP conectado)

### Comportamento

1. Ao iniciar, tentar conectar ao servidor MCP
2. Se falhar, exibir warning mas continuar funcionando (modo UI apenas)
3. Todas as tarefas são salvas automaticamente no localStorage
4. Ao recarregar, restaurar tarefas do localStorage
5. UI deve ser fluida e responsiva
6. Animações suaves (pulso para tarefas em execução)
7. Auto-scroll nos logs

### Componentes Principais

1. **App.tsx** - Componente principal
2. **Visualizer.tsx** - Visualizador de áudio
3. **mcpClient.ts** - Cliente WebSocket para MCP
4. **audioUtils.ts** - Utilitários de áudio
5. **types.ts** - Definições TypeScript

### Build Configuration

- Output directory: `dist`
- Build command: `npm run build`
- Dev server: porta 3000
- Preview: porta 4173

---

## 📋 Checklist de Configuração no OPAL

- [ ] Cole o prompt acima na criação do app
- [ ] Configure `GEMINI_API_KEY` nas variáveis de ambiente
- [ ] Deixe `MCP_SERVER_URL` vazio (será configurado depois)
- [ ] Escolha deploy automático (se GitHub) ou manual (upload dist/)
- [ ] Ative PWA features
- [ ] Configure domínio customizado (opcional)

---

## 🔧 Configuração Pós-Deploy

Depois que o app estiver no ar:

1. **Configurar URL do Servidor MCP** (se usar):

   ```javascript
   // Abra DevTools (F12) no app deployado
   localStorage.setItem('mcp-server-url', 'wss://SEU_NGROK_URL');
   location.reload();
   ```

2. **Instalar como PWA:**
   - Desktop: Clique no ícone + na barra
   - Mobile: Menu > "Adicionar à tela inicial"

3. **Testar Funcionalidades:**
   - Criar tarefas por voz
   - Verificar persistência (recarregar página)
   - Testar conexão MCP (se configurado)

---

## 💡 Dicas para o OPAL

- Enfatize que é uma **Progressive Web App (PWA)**
- Mencione que funciona **offline** para tarefas
- Destaque a **integração opcional** com servidor MCP
- Explique que usa **Gemini Live API** para voz
- Peça para preservar a **estrutura de pastas** existente

---

## 📁 Estrutura de Arquivos para Upload

Se fizer upload manual do build:

```
dist/
├── index.html
├── assets/
│   ├── index-[hash].js
│   ├── index-[hash].css
│   └── ...
├── icon-192.png
├── icon-512.png
├── manifest.webmanifest
└── sw.js (service worker)
```

Faça upload de **toda a pasta dist/** mantendo a estrutura.
