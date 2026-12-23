import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { design, DESIGNS } from './site.config.ts'

/**
 * Puts the design chosen in site.config.ts on the home page.
 * The root index.html keeps the title, description and link previews; the design brings its own body and styles.
 */
function homePage(): Plugin {
  const pick = process.env.DESIGN ?? design
  if (!(DESIGNS as readonly string[]).includes(pick)) throw new Error(`Unknown design "${pick}". Pick one of: ${DESIGNS.join(', ')}`)
  return {
    name: 'home-page',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        if (pick === 'classic' || ctx.path !== '/index.html') return html
        const page = readFileSync(new URL(`./designs/${pick}/index.html`, import.meta.url), 'utf8')
          .replaceAll('"./', `"/designs/${pick}/`)
          .replaceAll('"../shared/', '"/designs/shared/')
        const body = page.match(/<body[\s\S]*<\/body>/)![0]
        const head = page.match(/<link [^>]*rel="(?:preconnect|stylesheet)"[^>]*>|<meta name="(?:viewport|theme-color)"[^>]*>/g)!.join('\n  ')
        return html
          .replace(/\s*<meta name="(?:viewport|theme-color)"[^>]*>/g, '')
          .replace('</head>', () => `  ${head}\n</head>`)
          .replace(/<body>[\s\S]*<\/body>/, () => body)
      },
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    homePage(),
    tailwindcss(),
    react()
  ],
  base: "/"
})
