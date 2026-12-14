import '@datadog/druids/styles.css';

import { DruidsEnvironmentWithThemeInput } from '@datadog/apps-frontend/druids/react';
import { DatadogAppProvider } from '@datadog/apps-frontend/embedding/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import App from './App';

const queryClient = new QueryClient();
// First paint only: once Datadog sends its theme input, DRUIDS follows Datadog's light/dark setting.
// On the laptop there is no Datadog input, so use the OS setting (or ?theme=light / ?theme=dark to test).
const forced = new URLSearchParams(window.location.search).get('theme');
const osTheme = forced === 'light' || forced === 'dark' ? forced
    : window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
const appRoot = document.getElementById('app');
if (appRoot) {
    createRoot(appRoot).render(
        <StrictMode>
            <DatadogAppProvider>
                <QueryClientProvider client={queryClient}>
                    <DruidsEnvironmentWithThemeInput
                        backgroundColor="standard"
                        defaultThemePreference={osTheme}
                    >
                        <App />
                    </DruidsEnvironmentWithThemeInput>
                </QueryClientProvider>
            </DatadogAppProvider>
        </StrictMode>,
    );
} else {
    console.error('Missing #app div for createRoot.');
}
