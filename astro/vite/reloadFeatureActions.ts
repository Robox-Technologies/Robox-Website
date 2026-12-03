import type { Plugin } from 'vite'

// Astro's own id for the module that imports `src/actions/index.ts`
// (`astro/dist/actions/consts.js`). Not exported publicly.
const ACTIONS_ENTRY = '\0virtual:astro:actions/entrypoint'

/**
 * Makes edits to Action code show up in `astro dev` without a restart.
 *
 * Astro caches the loaded actions and only clears that cache when a file under
 * `src/actions/` changes. Ours live with their features
 * (`src/features/<name>/actions/`) and lean on other server modules, so an edit
 * to any of them left the dev server running the old handler until restarted.
 *
 * This sends Astro the same signal it sends for `src/actions/`, for any changed
 * file the server has loaded. Dropping the cache is cheap: the actions are
 * re-imported on the next call, through Vite's already-invalidated graph.
 */
export function reloadFeatureActions(): Plugin {
    return {
        name: 'robox:reload-feature-actions',
        apply: 'serve',
        configureServer(server) {
            server.watcher.on('change', (path) => {
                for (const environment of Object.values(server.environments)) {
                    if (environment.name === 'client') continue
                    const graph = environment.moduleGraph
                    if (!graph.getModulesByFile(path)?.size) continue
                    const entry = graph.getModuleById(ACTIONS_ENTRY)
                    if (!entry) continue
                    graph.invalidateModule(entry)
                    environment.hot.send('astro:actions-updated', {})
                }
            })
        },
    }
}
