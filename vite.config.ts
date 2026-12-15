import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Flag ON build only: marks index.html so the /technique/* edge function knows the library is live in this build.
const techniqueMarker = (on: boolean) => ({
  name: 'bjj-technique-marker',
  transformIndexHtml: (html: string) => (on ? html.replace('</head>', '  <meta name="romrx-bjj-technique-library" content="on" />\n  </head>') : html),
})

export default defineConfig({
  plugins: [react(), techniqueMarker(process.env.VITE_BJJ_TECHNIQUE_LIBRARY === 'on')],
  server: { port: 3000 },
})
