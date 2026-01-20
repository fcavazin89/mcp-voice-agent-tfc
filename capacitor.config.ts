import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
    appId: 'com.mcpagent.app',
    appName: 'MCP Voice Agent',
    webDir: 'dist',
    server: {
        androidScheme: 'https',
        cleartext: true,
        // Para desenvolvimento: permite conexão com servidor local
        allowNavigation: ['*']
    },
    plugins: {
        SplashScreen: {
            launchShowDuration: 2000,
            backgroundColor: '#000000',
            showSpinner: false
        }
    },
    android: {
        allowMixedContent: true // Permite HTTP em desenvolvimento
    }
};

export default config;
