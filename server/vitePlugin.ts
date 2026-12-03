import type { Plugin, ViteDevServer } from 'vite'
import { handleAnalysis, type AiConfig } from './ai.ts'
import { ANALYSIS_ENDPOINT } from '../src/utils/dayAnalysis.ts'

export function dayAnalysisPlugin(config: AiConfig): Plugin {
  const install = (server: Pick<ViteDevServer, 'middlewares'>) => {
    server.middlewares.use((req, res, next) => {
      if (req.url?.split('?')[0] !== ANALYSIS_ENDPOINT) return next()
      void handleAnalysis(req, res, config)
    })
  }
  return { name: 'tripper-day-analysis', configureServer: install, configurePreviewServer: install }
}
