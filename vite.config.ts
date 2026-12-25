import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {defineConfig, loadEnv} from 'vite';
import {weglotPlugin} from '@weglot/translate-react/vite';
import {VitePWA} from 'vite-plugin-pwa';

const configDir = path.dirname(fileURLToPath(import.meta.url));

async function canUseWeglot(apiKey: string): Promise<boolean> {
  const settingsUrl =
    process.env.WEGLOT_SETTINGS_URL || 'https://api.weglot.com/project-settings';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(
      `${settingsUrl}?api_key=${encodeURIComponent(apiKey)}`,
      {
        headers: {
          Accept: 'application/json',
          Authorization: `Key ${apiKey}`,
        },
        signal: controller.signal,
      },
    );
    if (!res.ok) {
      console.warn(
        `[Weglot] Disabled for this run: project settings returned HTTP ${res.status}.`,
      );
      return false;
    }
    const data = (await res.json()) as {product?: string};
    if (data.product !== '2.0') {
      console.warn(
        '[Weglot] Disabled for this run: unsupported Weglot project version.',
      );
      return false;
    }
    return true;
  } catch (err) {
    console.warn(
      `[Weglot] Disabled for this run: ${err instanceof Error ? err.message : String(err)}`,
    );
    return false;
  } finally {
    clearTimeout(timer);
  }
}

function weglotVirtualFallbackPlugin() {
  const VIRTUAL_CONFIG_ID = '\0virtual:weglot-config';
  const VIRTUAL_CLIENT_ID = '\0virtual:locale-resolver.client';
  const VIRTUAL_SERVER_ID = '\0virtual:locale-resolver.server';
  return {
    name: 'weglot-virtual-fallback',
    enforce: 'pre' as const,
    resolveId(id: string) {
      if (id === '@weglot/translate-react/virtual/config') {
        return VIRTUAL_CONFIG_ID;
      }
      if (id === '@weglot/translate-react/virtual/locale/client') {
        return VIRTUAL_CLIENT_ID;
      }
      if (id === '@weglot/translate-react/virtual/locale/server') {
        return VIRTUAL_SERVER_ID;
      }
      return null;
    },
    load(id: string) {
      if (id === VIRTUAL_CONFIG_ID) {
        return [
          'export const serverUrl = undefined;',
          'export const cacheDir = "";',
          'export const sourceLocale = "fa";',
          'export const apiLocales = {};',
          'export const translationEngine = 3;',
          'export const apiBaseUrl = "https://api.weglot.com";',
        ].join('\n');
      }
      if (id === VIRTUAL_CLIENT_ID) {
        return 'export function getClientLocale() { return "fa"; }\nexport function persistLocale() {}';
      }
      if (id === VIRTUAL_SERVER_ID) {
        return 'export async function getServerLocale() { return "fa"; }';
      }
      return null;
    },
  };
}

export default defineConfig(async ({mode}) => {
  const WEGLOT_API_KEY = loadEnv(mode, '.', '').WEGLOT_API_KEY;
  const useWeglot =
    Boolean(WEGLOT_API_KEY) &&
    mode !== 'test' &&
    (await canUseWeglot(WEGLOT_API_KEY));
  return {
    plugins: [
      useWeglot
        ? weglotPlugin({apiKey: WEGLOT_API_KEY, sourceRoot: 'src'})
        : weglotVirtualFallbackPlugin(),
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png'],
        manifest: {
          id: '/',
          name: 'آگاهیم - سامانه مدیریت تعهدات مالیاتی',
          short_name: 'آگاهیم',
          description: 'وب‌سایت و اپلیکیشن مدیریت پرونده‌ها، اوراق و تعهدات مالیاتی کسب‌وکارهای حقیقی و حقوقی.',
          theme_color: '#1E3B2F',
          background_color: '#F4EAD5',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          dir: 'rtl',
          lang: 'fa',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,jpg,woff,woff2}'],
          globIgnores: [
            'assets/aistudio/image_*',
            'assets/aistudio/pattern-*',
            'src/assets/images/*',
          ],
        },
        devOptions: {
          enabled: false,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build' as const,
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(configDir, 'dist');
          const srcAssets = path.resolve(configDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(configDir, '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
