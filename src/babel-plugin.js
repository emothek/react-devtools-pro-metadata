/**
 * Babel plugin for injecting React component metadata
 * 
 * Usage:
 * {
 *   plugins: [
 *     ['react-devtools-metadata/babel', {
 *       performance: true,
 *       git: false,
 *       sourceMaps: true
 *     }]
 *   ]
 * }
 */

const t = require('@babel/types');
const template = require('@babel/template').default;
const {
  isReactComponent,
  getComponentName,
  extendsReactComponent,
  createMetadata,
  generateMetadataInjection,
  shouldProcessFile,
  debug
} = require('./utils');

module.exports = function reactDevtoolsMetadataBabelPlugin(babel) {
  return {
    name: 'react-devtools-metadata',
    
    pre(state) {
      // Check if plugin should be enabled
      const options = this.opts || {};
      const enabled = options.enabled !== undefined 
        ? options.enabled 
        : process.env.NODE_ENV === 'development';
      
      if (!enabled) {
        this.skipFile = true;
        return;
      }
      
      // Check if this file should be processed
      const filename = state.opts.filename;
      if (!shouldProcessFile(filename, options)) {
        this.skipFile = true;
        return;
      }
      
      debug(`Processing file: ${filename}`, options);
      
      // Initialize performance tracking map
      if (options.performance && typeof global !== 'undefined') {
        if (!global.__REACT_PERFORMANCE_MAP__) {
          global.__REACT_PERFORMANCE_MAP__ = new Map();
        }
      }
      
      this.processedComponents = new Set();
    },
    
    visitor: {
      // Handle function components
      'FunctionDeclaration|FunctionExpression|ArrowFunctionExpression'(path, state) {
        if (this.skipFile) return;
        
        const node = path.node;
        const options = this.opts || {};
        
        // Check if this is a React component
        if (!isReactComponent(node, path)) {
          return;
        }
        
        // Get component name
        const componentName = getComponentName(node, path);
        if (!componentName) return;
        
        // Avoid processing the same component twice
        if (this.processedComponents.has(componentName)) {
          return;
        }
        this.processedComponents.add(componentName);
        
        debug(`Found function component: ${componentName}`, options);
        
        // Create metadata
        createMetadata(
          componentName,
          state.file.opts.filename,
          node.loc,
          options
        ).then(metadata => {
          // Inject metadata after component
          injectFunctionMetadata(path, componentName, metadata, options);
        }).catch(err => {
          console.error('[react-devtools-metadata] Error creating metadata:', err);
        });
      },
      
      // Handle class components
      ClassDeclaration(path, state) {
        if (this.skipFile) return;
        
        const node = path.node;
        const options = this.opts || {};
        
        // Check if extends React.Component
        if (!extendsReactComponent(node)) {
          return;
        }
        
        const componentName = node.id.name;
        
        // Avoid processing the same component twice
        if (this.processedComponents.has(componentName)) {
          return;
        }
        this.processedComponents.add(componentName);
        
        debug(`Found class component: ${componentName}`, options);
        
        // Create metadata
        createMetadata(
          componentName,
          state.file.opts.filename,
          node.loc,
          options
        ).then(metadata => {
          // Inject metadata into class
          injectClassMetadata(path, componentName, metadata, options);
        }).catch(err => {
          console.error('[react-devtools-metadata] Error creating metadata:', err);
        });
      }
    }
  };
};

/**
 * Inject metadata for function component
 */
function injectFunctionMetadata(path, componentName, metadata, options) {
  const injectionCode = generateMetadataInjection(
    componentName, 
    metadata, 
    options.performance
  );
  
  try {
    const ast = template.ast(injectionCode);
    
    // Insert after function declaration
    if (t.isFunctionDeclaration(path.node)) {
      path.insertAfter(ast);
    } else {
      // For arrow functions and expressions, find parent declaration
      const parent = path.findParent(p => 
        t.isVariableDeclaration(p) || t.isExportDeclaration(p)
      );
      
      if (parent) {
        parent.insertAfter(ast);
      }
    }
    
    debug(`Injected metadata for ${componentName}`, options);
  } catch (error) {
    console.error(`[react-devtools-metadata] Failed to inject metadata for ${componentName}:`, error);
  }
}

/**
 * Inject metadata for class component
 */
function injectClassMetadata(path, componentName, metadata, options) {
  try {
    // Add as static property
    const staticProperty = t.classProperty(
      t.identifier('__devMetadata'),
      t.valueToNode(metadata),
      null,
      null,
      false,
      true // static
    );
    
    path.node.body.body.unshift(staticProperty);
    
    // Add performance wrapper if enabled
    if (options.performance) {
      addPerformanceWrapper(path, componentName, metadata);
    }
    
    debug(`Injected metadata for class ${componentName}`, options);
  } catch (error) {
    console.error(`[react-devtools-metadata] Failed to inject metadata for class ${componentName}:`, error);
  }
}

/**
 * Add performance tracking wrapper for class component
 */
function addPerformanceWrapper(path, componentName, metadata) {
  // Find render method
  const renderMethod = path.node.body.body.find(
    member => t.isClassMethod(member) && 
              member.key.name === 'render'
  );
  
  if (!renderMethod) return;
  
  // Wrap render method with performance tracking
  const originalRender = renderMethod.body;
  
  const wrappedRender = template.statement(`
    const __startTime = performance.now();
    const __result = (() => ORIGINAL_RENDER)();
    const __endTime = performance.now();
    
    if (typeof window !== 'undefined' && window.__REACT_PERFORMANCE_MAP__) {
      const __renderTime = __endTime - __startTime;
      const __perf = window.__REACT_PERFORMANCE_MAP__.get('${componentName}') || this.constructor.__devMetadata.performance;
      
      if (__perf) {
        __perf.renderCount++;
        __perf.totalRenderTime += __renderTime;
        __perf.averageRenderTime = __perf.totalRenderTime / __perf.renderCount;
        __perf.lastRenderTime = __renderTime;
        __perf.lastRenderAt = Date.now();
        if (__perf.firstRenderAt === 0) __perf.firstRenderAt = Date.now();
        if (__renderTime < __perf.minRenderTime) __perf.minRenderTime = __renderTime;
        if (__renderTime > __perf.maxRenderTime) __perf.maxRenderTime = __renderTime;
        if (__renderTime > 16) __perf.slowRenderWarnings++;
        window.__REACT_PERFORMANCE_MAP__.set('${componentName}', __perf);
      }
    }
    
    return __result;
  `)({ ORIGINAL_RENDER: originalRender });
  
  renderMethod.body = t.blockStatement([wrappedRender]);
}
