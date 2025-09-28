import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig(({ mode }) => {
  const isProduction = mode === 'production';
  
  return {
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      minify: isProduction ? 'terser' : false,
      sourcemap: !isProduction,
      target: 'es2022',
      rollupOptions: {
        input: {
          background: resolve(__dirname, 'src/background.ts'),
          content: resolve(__dirname, 'src/content.ts'),
          popup: resolve(__dirname, 'src/popup/popup.ts'),
        },
        output: {
          entryFileNames: '[name].js',
          chunkFileNames: '[name].js',
          assetFileNames: '[name].[ext]',
          // Optimize for extension environment
          format: 'es',
          generatedCode: {
            constBindings: true,
            objectShorthand: true,
          },
        },
        // Tree shaking optimization
        treeshake: {
          moduleSideEffects: false,
          propertyReadSideEffects: false,
          unknownGlobalSideEffects: false,
        },
        // External dependencies (none for extension)
        external: [],
      },
      // Terser options for production
      terserOptions: isProduction ? {
        compress: {
          drop_console: true,
          drop_debugger: true,
          pure_funcs: ['console.log', 'console.debug'],
          passes: 2,
        },
        mangle: {
          properties: {
            regex: /^_/,
          },
        },
        format: {
          comments: false,
        },
      } : undefined,
      // Chunk size warnings
      chunkSizeWarningLimit: 500,
    },
    define: {
      'process.env.NODE_ENV': JSON.stringify(mode),
      'process.env.BUILD_TIME': JSON.stringify(new Date().toISOString()),
      'process.env.VERSION': JSON.stringify(process.env.npm_package_version || '1.0.0'),
    },
    // Optimization
    optimizeDeps: {
      include: [],
      exclude: ['chrome'],
    },
    // Development server (not used for extension but good to have)
    server: {
      port: 3000,
      strictPort: true,
    },
    // CSS optimization
    css: {
      devSourcemap: !isProduction,
      postcss: {
        plugins: [],
      },
    },
  };
});