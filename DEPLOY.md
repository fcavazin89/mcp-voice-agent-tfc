# 🚀 Guia de Deploy - MCP Voice Agent

## 📦 Opção 1: Deploy no Google OPAL (Recomendado)

### Passo 1: Fazer Build da Aplicação

```bash
npm run build
```

Isso criará uma pasta `dist/` com todos os arquivos do frontend.

### Passo 2: Acessar Google OPAL

1. Acesse: <https://opal.google/landing/>
2. Faça login com sua conta Google
3. Clique em **"Create new app"** ou **"New Project"**

### Passo 3: Configurar no OPAL

**Opção A: Upload de Arquivos**

Se o OPAL permitir upload de arquivos estáticos:

1. Faça upload da pasta `dist/` completa
2. Configure como "Static Web App" ou "React App"
3. Aponte o entry point para `index.html`

**Opção B: Integração com GitHub** (Mais fácil)

1. Crie um repositório no GitHub
2. Faça push do código:

   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/SEU_USUARIO/mcp-voice-agent.git
   git push -u origin main
   ```

3. No Google OPAL, conecte com seu repositório GitHub
4. Configure:
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **Install Command:** `npm install`

### Passo 4: Configurar Variáveis de Ambiente

No painel do Google OPAL, adicione as variáveis:

```
GEMINI_API_KEY=sua_chave_api_aqui
MCP_SERVER_URL=  (deixe vazio por enquanto)
```

### Passo 5: Deploy

1. Clique em **"Deploy"** ou **"Publish"**
2. Aguarde o build completar
3. Você receberá uma URL tipo: `https://seu-app.opal.google/`

---

## 🌐 Configurar Servidor MCP Remoto

### Opção A: Ngrok (Temporário)

Quando quiser usar comandos de sistema remotamente:

```bash
# Instale ngrok globalmente
npm install -g ngrok

# Execute o servidor MCP local
npm run dev:server

# Em outro terminal, crie o túnel
ngrok http 8080
```

Você receberá uma URL tipo: `https://abc123.ngrok.io`

**No app (já deployado):**

1. Abra o DevTools do navegador (F12)
2. No Console, execute:

   ```javascript
   localStorage.setItem('mcp-server-url', 'wss://abc123.ngrok.io');
   ```

3. Recarregue a página

### Opção B: Sem Servidor MCP (Apenas UI)

Se não precisar de comandos de sistema:

- O app funciona normalmente para criar/gerenciar tarefas
- Apenas ferramentas de sistema ficam desabilitadas

---

## 📱 PWA - Instalação no Desktop/Mobile

### Desktop (Chrome/Edge)

1. Acesse sua URL do OPAL: `https://seu-app.opal.google/`
2. Clique no ícone ➕ na barra de endereço
3. Clique em "Instalar"
4. Pronto! App instalado como se fosse nativo

### Mobile (Android/iOS)

1. Abra a URL no Chrome/Safari mobile
2. No menu (⋮), clique em **"Adicionar à tela inicial"**
3. Confirme
4. Ícone do app aparece na tela inicial

---

## 🤖 APK Android (Opcional)

Se quiser gerar um APK instalável:

### Passo 1: Inicializar Capacitor

```bash
npx cap init
```

Quando perguntar:

- **App name:** MCP Voice Agent
- **App ID:** com.mcpagent.app
- **Web directory:** dist

### Passo 2: Adicionar Plataforma Android

```bash
npx cap add android
```

### Passo 3: Build e Sincronizar

```bash
npm run build:android
```

### Passo 4: Abrir no Android Studio

```bash
npx cap open android
```

### Passo 5: Gerar APK

1. No Android Studio, conecte um dispositivo ou inicie um emulador
2. Clique em "Run" para instalar diretamente, OU
3. **Build > Build Bundle(s) / APK(s) > Build APK(s)**
4. O APK estará em: `android/app/build/outputs/apk/debug/app-debug.apk`

### Passo 6: Instalar no Smartphone

1. Copie o APK para o celular
2. Habilite "Fontes desconhecidas" nas configurações
3. Toque no APK para instalar

---

## 🔧 Configuração Avançada

### Configurar URL do Servidor MCP Manualmente

Abra o DevTools (F12) e execute no Console:

```javascript
// Configurar servidor local (em casa)
localStorage.setItem('mcp-server-url', 'ws://192.168.1.5:8080');

// Configurar Ngrok (remoto)
localStorage.setItem('mcp-server-url', 'wss://abc123.ngrok.io');

// Remover configuração (usar padrão)
localStorage.removeItem('mcp-server-url');
```

### Descobrir seu IP Local (Windows)

```bash
ipconfig
```

Procure por "Endereço IPv4" (ex: `192.168.1.5`)

---

## ✅ Checklist de Deploy

- [ ] Build executado com sucesso (`npm run build`)
- [ ] Deploy no Google OPAL concluído
- [ ] Variável GEMINI_API_KEY configurada
- [ ] App acessível pela URL pública
- [ ] PWA instalado e testado no desktop
- [ ] (Opcional) Servidor MCP configurado com Ngrok
- [ ] (Opcional) APK Android gerado e instalado

---

## 🆘 Troubleshooting

### "API_KEY not found"

- Verifique se configurou `GEMINI_API_KEY` nas variáveis de ambiente do OPAL

### "MCP Server não detectado"

- Normal se não configurou o servidor MCP
- App funciona normalmente sem comandos de sistema
- Configure Ngrok se precisar de comandos remotos

### PWA não aparece para instalar

- Certifique-se que está em HTTPS (Google OPAL já fornece)
- Recarregue a página (Ctrl+Shift+R)
- Verifique se o navegador suporta PWA (Chrome, Edge, Safari)

### Build falha

- Execute: `npm install`
- Verifique se todas as dependências foram instaladas
- Execute: `npm run dev` para testar localmente primeiro

---

## 📞 Contato

Dúvidas? Abra uma issue no repositório ou consulte a documentação do Google OPAL.
