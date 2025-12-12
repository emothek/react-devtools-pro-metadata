/**
 * CLEAN USER SETUP - Zero Configuration Required!
 * 
 * Users only need to add the plugin - that's it!
 */

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import reactMetadata from 'react-devtools-metadata/vite'

export default defineConfig({
  plugins: [
    react(),
    reactMetadata({
      // Optional: enable performance tracking (default: true)
      performance: true,
      
      // Optional: enable debug logging (default: false)
      debug: false,
      
      // Optional: include git info (default: false, slower)
      git: false
    })
  ]
})

/**
 * That's it! The plugin will automatically:
 * 
 * 1. ✅ Inject metadata into all React components
 * 2. ✅ Load runtime API at window.__REACT_DEVTOOLS_METADATA__
 * 3. ✅ Initialize performance tracking
 * 4. ✅ Expose components to window for debugging
 * 
 * NO IMPORTS NEEDED IN YOUR CODE!
 * NO MANUAL SETUP!
 * JUST ADD THE PLUGIN!
 */

/**
 * WHAT YOU GET (Automatic):
 * 
 * In browser console:
 * 
 * // Individual components
 * console.log(window.App.__devMetadata)
 * // {
 * //   componentName: "App",
 * //   absolutePath: "/Users/you/project/src/App.tsx",
 * //   lineNumber: 15,
 * //   performance: { ... }
 * // }
 * 
 * // All components
 * const components = window.__REACT_DEVTOOLS_METADATA__.getAllComponents()
 * console.table(components.map(c => ({
 *   name: c.componentName,
 *   file: c.filePath,
 *   path: c.absolutePath,
 *   line: c.lineNumber
 * })))
 * 
 * // Open in VS Code
 * const url = `vscode://file${window.App.__devMetadata.absolutePath}:${window.App.__devMetadata.lineNumber}`
 * window.open(url)
 */
