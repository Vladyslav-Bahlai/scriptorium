import { defineConfig } from 'vitest/config';
// Тест подтягивает исходники приложения (общий формат заметки) — их tsconfig из Expo здесь не нужен.
export default defineConfig({ esbuild: { tsconfigRaw: '{}' } });
