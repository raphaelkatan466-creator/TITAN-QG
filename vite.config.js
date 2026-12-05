import { defineConfig } from 'vite';

export default defineConfig({
  // GitHub Pages project sites are hosted below /<repository-name>/.
  base: '/TITAN-QG/',
  server: {
    host: '0.0.0.0',
    port: 5173
  },
  preview: {
    host: '0.0.0.0'
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'firebase-firestore',
              test: /node_modules[\\/](?:firebase[\\/]firestore|@firebase[\\/]firestore)(?:[\\/]|$)/,
              priority: 30,
              minSize: 12000
            },
            {
              name: 'firebase-auth',
              test: /node_modules[\\/](?:firebase[\\/]auth|@firebase[\\/]auth)(?:[\\/]|$)/,
              priority: 30,
              minSize: 12000
            },
            {
              name: 'firebase-vendor',
              test: /node_modules[\\/](?:firebase|@firebase)[\\/]/,
              priority: 10,
              minSize: 12000,
              maxSize: 220000
            }
          ]
        }
      }
    }
  }
});