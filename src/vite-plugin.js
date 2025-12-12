/**
 * Vite plugin for injecting React component metadata
 * 
 * Usage:
 * import reactMetadata from 'react-devtools-metadata/vite';
 * 
 * export default defineConfig({
 *   plugins: [
 *     react(),
 *     reactMetadata({
 *       performance: true,
 *       git: false
 *     })
 *   ]
 * });
 */

const path = require('path');
const fs = require('fs');
const { fileURLToPath } = require('url');

/**
 * Vite plugin factory
 */
function reactDevtoolsMetadataVitePlugin(options = {}) {
  const {
    enabled = process.env.NODE_ENV === 'development',
    performance = true,
    git = false,
    include = /\.(jsx|tsx)$/,
    exclude = /node_modules/,
    debug: debugMode = false
  } = options;
  
  let runtimeCode = '';
  
  return {
    name: 'react-devtools-metadata',
    enforce: 'post', // Run after React plugin
    
    // Load runtime code
    buildStart() {
      if (enabled) {
        // Get __dirname equivalent for ES modules
        const currentFile = typeof __filename !== 'undefined' 
          ? __filename 
          : fileURLToPath(import.meta.url || 'file://' + __filename);
        const currentDir = path.dirname(currentFile);
        const runtimePath = path.join(currentDir, 'runtime.js');
        
        try {
          runtimeCode = fs.readFileSync(runtimePath, 'utf-8');
        } catch (error) {
          console.warn('[react-devtools-metadata] Could not load runtime.js, using inline runtime');
          runtimeCode = getInlineRuntime();
        }
      }
    },
    
    transform(code, id) {
      // Skip if not enabled
      if (!enabled) return null;
      
      // Skip non-React files
      if (!include.test(id)) return null;
      if (exclude.test(id)) return null;
      
      if (debugMode) {
        console.log('🔍 Processing:', id);
      }
      
      try {
        return transformCode(code, id, options, debugMode);
      } catch (error) {
        console.error('[react-devtools-metadata] Transform error:', error);
        return null;
      }
    },
    
//     transformIndexHtml(html) {
//       if (!enabled) return html;
      
//       // Inject runtime script and initialization
//       return {
//         html,
//         tags: [
//           {
//             tag: 'script',
//             injectTo: 'head-prepend',
//             children: `
// // React DevTools Metadata - Auto-injected runtime
// (function() {
//   'use strict';
  
//   // Initialize global storage
//   if (typeof window !== 'undefined') {
//     window.__REACT_PERFORMANCE_MAP__ = new Map();
//     window.__REACT_RENDER_HISTORY__ = new Map();
//   }
  
//   ${runtimeCode}
  
//   console.log('[react-devtools-metadata] Runtime initialized');
// })();
//             `
//           }
//         ]
//       };
//     }

    transformIndexHtml(html) {
      if (!enabled) return html;
      
      // Inject runtime script and initialization
      return {
        html,
        tags: [
          {
            tag: 'script',
            injectTo: 'head-prepend',
            children: `
    // React DevTools Metadata - Auto-injected runtime
    (function() {
      'use strict';
      
      // Define process.env for browser if not present
      if (typeof process === 'undefined') {
        window.process = { 
          env: { 
            NODE_ENV: '${process.env.NODE_ENV || 'development'}' 
          } 
        };
      }
      
      // Initialize global storage
      if (typeof window !== 'undefined') {
        window.__REACT_PERFORMANCE_MAP__ = new Map();
        window.__REACT_RENDER_HISTORY__ = new Map();
      }
      
      ${runtimeCode}
      
    })();
            `
          }
        ]
      };
    }


  };
}

/**
 * Transform code to inject metadata
 */
function transformCode(code, filepath, options, debugMode) {
  const fileName = path.basename(filepath);
  const absolutePath = path.resolve(filepath);  // Get absolute path
  const relativePath = path.relative(process.cwd(), filepath);
  
  // DEBUG: Log the paths
  console.log('\n🔍 [Metadata Plugin] Processing file:');
  console.log('  Original filepath:', filepath);
  console.log('  Resolved absolute:', absolutePath);
  console.log('  Relative to cwd:', relativePath);
  console.log('  Current working dir:', process.cwd());
  console.log('  File name:', fileName);
  
  // Find React components (simple regex)
  const functionPattern = /(?:export\s+(?:default\s+)?)?(?:function|const)\s+([A-Z][a-zA-Z0-9]*)\s*[=\(]/g;
  
  let modified = code;
  const injections = [];
  let match;
  
  while ((match = functionPattern.exec(code)) !== null) {
    const componentName = match[1];
    const lineNumber = code.substring(0, match.index).split('\n').length;
    
    // Create metadata with ABSOLUTE PATH
    // 0772856922 mm antar -> dimanche -> 
    const metadata = {
      componentName: componentName,
      fileName: fileName,
      filePath: absolutePath,  // ← This should be absolute
      absolutePath: absolutePath,
      relativePath: relativePath,
      lineNumber: lineNumber,
      columnNumber: 0,
      timestamp: Date.now(),
      performance: {
        renderCount: 0,
        totalRenderTime: 0,
        averageRenderTime: 0,
        lastRenderTime: 0,
        slowRenderWarnings: 0,
        firstRenderAt: 0,
        lastRenderAt: 0,
        minRenderTime: Infinity,
        maxRenderTime: 0
      }
    };
    
    // DEBUG: Log the metadata being injected
    console.log(`\n✅ Found component: ${componentName}`);
    console.log('  Metadata filePath:', metadata.filePath);
    console.log('  Metadata absolutePath:', metadata.absolutePath);
    console.log('  Line number:', lineNumber);
    
    if (debugMode) {
      console.log('  Full metadata:', JSON.stringify(metadata, null, 2));
    }
    
    // Create injection code
    injections.push(`
// React DevTools Metadata for ${componentName}
if (typeof ${componentName} !== 'undefined') {
  ${componentName}.__devMetadata = ${JSON.stringify(metadata, null, 2)};
  
  // DEBUG: Log what was injected (only in dev)
  console.log('[Metadata] Injected for ${componentName}:', ${componentName}.__devMetadata);
  
  // Expose to window for debugging
  if (typeof window !== 'undefined') {
    window['${componentName}'] = ${componentName};
  }
}
    `);
  }
  
  if (injections.length > 0) {
    modified = code + '\n' + injections.join('\n');
    
    console.log(`\n📦 Transformed file with ${injections.length} component(s)\n`);
    
    return {
      code: modified,
      map: null
    };
  }
  
  return null;
} 

/**
 * Inline runtime fallback if runtime.js can't be loaded
 */
// function getInlineRuntime() {
//   return `
//     // Minimal inline runtime
//     (function(global) {
//       'use strict';
      
//       if (!global.__REACT_PERFORMANCE_MAP__) {
//         global.__REACT_PERFORMANCE_MAP__ = new Map();
//       }
      
//       if (!global.__REACT_RENDER_HISTORY__) {
//         global.__REACT_RENDER_HISTORY__ = new Map();
//       }
      
//       function getAllComponents() {
//         const components = [];
        
//         const root = document.getElementById('root') || document.getElementById('app');
//         if (!root) return components;
        
//         const fiberKey = Object.keys(root).find(k => 
//           k.startsWith('__reactFiber') || 
//           k.startsWith('__reactContainer') ||
//           k.startsWith('__reactInternalInstance')
//         );
        
//         if (!fiberKey) return components;
        
//         const rootFiber = root[fiberKey];
//         let fiber = rootFiber.current || rootFiber.child || rootFiber;
        
//         // Handle container structure
//         if (fiber && !fiber.child && fiber.stateNode) {
//           fiber = fiber.child || fiber.stateNode?.current;
//         }
        
//         traverseFiber(fiber, (f) => {
//           if (f.type && typeof f.type === 'function' && f.type.__devMetadata) {
//             components.push({
//               ...f.type.__devMetadata,
//               props: extractSafeProps(f.memoizedProps),
//               fiber: f
//             });
//           }
//         });
        
//         return components;
//       }
      
//       function traverseFiber(fiber, callback) {
//         if (!fiber) return;
//         try {
//           if (fiber.type && typeof fiber.type === 'function' && fiber.type.__devMetadata) {
//             callback(fiber);
//           }
//           let child = fiber.child;
//           while (child) {
//             traverseFiber(child, callback);
//             child = child.sibling;
//           }
//         } catch (error) {}
//       }
      
//       function extractSafeProps(props) {
//         if (!props) return {};
//         const safe = {};
//         for (const [key, value] of Object.entries(props)) {
//           if (key.startsWith('__') || key === 'children' || key === 'ref') continue;
//           if (typeof value === 'function') {
//             safe[key] = '[Function]';
//           } else if (typeof value === 'object' && value !== null) {
//             safe[key] = Array.isArray(value) ? \`[Array(\${value.length})]\` : '[Object]';
//           } else if (typeof value === 'string') {
//             safe[key] = value.length > 50 ? value.substring(0, 50) + '...' : value;
//           } else {
//             safe[key] = value;
//           }
//         }
//         return safe;
//       }
      
//       global.__REACT_DEVTOOLS_METADATA__ = {
//         getAllComponents,
//         extractSafeProps,
//         getComponentMetadata: (component) => component?.__devMetadata || null,
//         getMetadataFromFiber: (fiber) => fiber?.type?.__devMetadata || null
//       };
      
//     })(typeof window !== 'undefined' ? window : global);
//   `;
// }

/**
 * Inline runtime fallback if runtime.js can't be loaded
 */
function getInlineRuntime() {
  return `
    // Minimal inline runtime
    (function(global) {
      'use strict';
      
      if (!global.__REACT_PERFORMANCE_MAP__) {
        global.__REACT_PERFORMANCE_MAP__ = new Map();
      }
      
      if (!global.__REACT_RENDER_HISTORY__) {
        global.__REACT_RENDER_HISTORY__ = new Map();
      }
      
      function getAllComponents() {
        const components = [];
        
        const root = document.getElementById('root') || document.getElementById('app');
        if (!root) return components;
        
        const fiberKey = Object.keys(root).find(k => 
          k.startsWith('__reactFiber') || 
          k.startsWith('__reactContainer') ||
          k.startsWith('__reactInternalInstance')
        );
        
        if (!fiberKey) return components;
        
        const rootFiber = root[fiberKey];
        let fiber = rootFiber.current || rootFiber.child || rootFiber;
        
        // Handle container structure
        if (fiber && !fiber.child && fiber.stateNode) {
          fiber = fiber.child || fiber.stateNode?.current;
        }
        
        traverseFiber(fiber, (f) => {
          if (f.type && typeof f.type === 'function' && f.type.__devMetadata) {
            components.push({
              ...f.type.__devMetadata,
              props: extractSafeProps(f.memoizedProps),
              fiber: f
            });
          }
        });
        
        return components;
      }
      
      function traverseFiber(fiber, callback) {
        if (!fiber) return;
        try {
          if (fiber.type && typeof fiber.type === 'function' && fiber.type.__devMetadata) {
            callback(fiber);
          }
          let child = fiber.child;
          while (child) {
            traverseFiber(child, callback);
            child = child.sibling;
          }
        } catch (error) {}
      }
      
      function extractSafeProps(props) {
        if (!props) return {};
        const safe = {};
        for (const [key, value] of Object.entries(props)) {
          if (key.startsWith('__') || key === 'children' || key === 'ref') continue;
          if (typeof value === 'function') {
            safe[key] = '[Function]';
          } else if (typeof value === 'object' && value !== null) {
            safe[key] = Array.isArray(value) ? '[Array(' + value.length + ')]' : '[Object]';
          } else if (typeof value === 'string') {
            safe[key] = value.length > 50 ? value.substring(0, 50) + '...' : value;
          } else {
            safe[key] = value;
          }
        }
        return safe;
      }
      
      global.__REACT_DEVTOOLS_METADATA__ = {
        getAllComponents: getAllComponents,
        extractSafeProps: extractSafeProps,
        getComponentMetadata: function(component) { return component?.__devMetadata || null; },
        getMetadataFromFiber: function(fiber) { return fiber?.type?.__devMetadata || null; }
      };
      
    })(typeof window !== 'undefined' ? window : global);
  `;
}

module.exports = reactDevtoolsMetadataVitePlugin;
