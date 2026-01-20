<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# MCP Voice Agent

A sophisticated voice-controlled AI assistant that provides comprehensive system automation capabilities through voice commands. This project integrates Google's Gemini AI with advanced computer automation tools, now enhanced with Agent-S for GUI automation.

## Features

- 🗣️ Voice command recognition and processing
- 💻 System automation (PowerShell, applications, file operations)
- 🌐 Web browsing automation
- 📁 File and directory management
- ⌨️ Keyboard and mouse control
- 🪟 Window management
- ✅ Task management system
- 🤖 Enhanced GUI automation with Agent-S integration

## Agent-S Integration

This project now includes integration with Agent-S, an advanced computer use agent that provides sophisticated GUI automation capabilities:

- **Visual Understanding**: Agent-S can analyze screen content and interact with GUI elements
- **Complex Interactions**: Perform multi-step GUI operations based on visual understanding
- **Platform Support**: Works across Windows, macOS, and Linux
- **AI-Powered**: Uses multimodal large language models for decision making

### Agent-S Capabilities:
- Screen capture and analysis
- Visual element identification
- Context-aware GUI automation
- Multi-step interaction execution

## Setup

1. Install dependencies:
```bash
npm install
```

2. Install Python dependencies:
```bash
py -m pip install gui-agents pyautogui fastapi uvicorn anthropic openai pywin32 pywinauto scikit-learn tiktoken together toml websockets pytesseract backoff
```

3. Set up environment variables in `.env.local`:
```env
GEMINI_API_KEY=your-google-gemini-api-key
OPENAI_API_KEY=your-openai-api-key  # Required for Agent-S
AGENT_PROVIDER=openai
AGENT_MODEL=gpt-4o
SCREEN_WIDTH=1920
SCREEN_HEIGHT=1080
```

4. Run the development server:
```bash
npm run dev
```

This will start:
- The React frontend on `http://localhost:5173`
- The MCP server on `ws://localhost:9999`
- The Agent-S server on `ws://localhost:8000`

## Voice Commands

The agent supports various commands including:

### System Automation
- "Open Chrome and navigate to google.com" (via Agent-S)
- "Execute command dir" 
- "Open Notepad"
- "Create file test.txt with content Hello World"

### File Operations
- "List files in Desktop folder"
- "Read content of document.txt"
- "Edit file.txt and add new content"

### GUI Automation (Agent-S Enhanced)
- "Find the save button and click it" (via Agent-S)
- "Click the close button on the top right of the window" (via Agent-S)
- "Open browser and navigate to google.com" (via Agent-S)

### Task Management
- "Create task Learn React"
- "Complete task with ID abc123"
- "List all pending tasks"

## Architecture

- **Frontend**: React with TypeScript and Vite
- **AI**: Google Gemini with audio capabilities
- **Backend**: Node.js WebSocket server for system commands
- **Agent-S**: Python server for advanced GUI automation
- **GUI Automation**: pyautogui for direct screen interaction

## Configuration

- Adjust server IP and port through the settings modal in the UI
- Modify system instructions in `App.tsx`
- Add new tools by defining new `FunctionDeclaration` and implementing handlers

## Troubleshooting

- Ensure microphone permissions are granted
- Check that API keys are properly configured
- Verify that the MCP server (port 9999) is accessible
- For Agent-S issues, check that the Agent-S server (port 8000) is running

## Development

This project uses:
- React for the frontend
- Google GenAI for voice processing
- WebSocket communication for system commands
- Agent-S for advanced GUI automation
- TypeScript for type safety

## License

MIT