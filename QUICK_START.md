# Quick Start - Google OPAL Deploy

## 🚀 Passo a Passo Rápido

### 1. Fazer Build Local

```bash
npm run build
```

Isso cria a pasta `dist/` com o app pronto.

### 2. Acessar Google OPAL

1. Vá para: **<https://opal.google/landing/>**
2. Faça login com sua conta Google
3. Clique em **"Create"** ou **"New Project"**

### 3. Configurar o Projeto

**Opção A - Upload Manual (Mais Simples)**

1. Escolha: "Static Website" ou "Single Page App"
2. Faça upload da pasta `dist/` completa
3. Defina:
   - Entry point: `index.html`
   - Assets folder: `assets/`

**Opção B - GitHub (Automatizado)**

1. Crie repositório no GitHub
2. Push o código:

   ```bash
   git init
   git add .
   git commit -m "MCP Voice Agent"
   git remote add origin https://github.com/SEU_USER/mcp-agent.git
   git push -u origin main
   ```

3. No OPAL, conecte com GitHub
4. Configure:
   - **Build command:** `npm run build`
   - **Output directory:** `dist`
   - **Install command:** `npm install`

### 4. Configurar Variáveis de Ambiente

No painel do OPAL, adicione:

```
GEMINI_API_KEY=sua_chave_google_gemini_aqui
```

> **Importante:** Não configure `MCP_SERVER_URL` ainda (configuraremos depois no navegador)

### 5. Deploy

Clique em **"Deploy"** ou **"Publish"**

Aguarde 2-5 minutos e você receberá uma URL:

```
https://seu-app-123.opal.google/
```

### 6. Testar o App

1. Acesse a URL gerada
2. O app deve carregar normalmente
3. Você verá: **"⚠️ MCP Server não detectado"** - isso é normal!
4. Crie uma tarefa por voz para testar

### 7. (Opcional) Configurar Servidor MCP

**Apenas se quiser usar comandos de sistema:**

No seu PC:

```bash
npm run dev:server
ngrok http 8080
```

Copie a URL do Ngrok (ex: `https://abc123.ngrok.io`)

No navegador do app deployado (F12 > Console):

```javascript
localStorage.setItem('mcp-server-url', 'wss://abc123.ngrok.io');
location.reload();
```

Pronto! Agora terá acesso aos comandos de sistema.

---

## ✅ Checklist de Deploy

- [ ] `npm run build` executado com sucesso
- [ ] Pasta `dist/` criada
- [ ] Conta Google OPAL criada
- [ ] Projeto criado no OPAL
- [ ] `GEMINI_API_KEY` configurada
- [ ] Deploy concluído
- [ ] URL do app funcionando
- [ ] PWA instalado no desktop/mobile
- [ ] (Opcional) Ngrok configurado para comandos remotos

---

## 🆘 Problemas Comuns

**"API_KEY not found"**
→ Configure `GEMINI_API_KEY` nas variáveis de ambiente do OPAL

**"Failed to load module"**
→ Certifique-se de fazer upload da pasta `dist/` COMPLETA

**"Cannot connect to MCP"**
→ Normal! O app funciona sem MCP. Configure Ngrok se precisar.

**PWA não oferece instalação**
→ Certifique-se que está em HTTPS (OPAL já fornece)

---

## 📞 Pronto

Seu MCP Voice Agent está no ar! 🎉

Acesse de qualquer lugar, instale como PWA, e use suas tarefas com persistência garantida.
