/**
 * Runtime API for accessing component metadata
 * This runs in the browser and is used by browser extensions
 */

(function(global) {
  'use strict';
  
  // Initialize global storage
  if (!global.__REACT_PERFORMANCE_MAP__) {
    global.__REACT_PERFORMANCE_MAP__ = new Map();
  }
  
  if (!global.__REACT_RENDER_HISTORY__) {
    global.__REACT_RENDER_HISTORY__ = new Map();
  }
  
  // Event listeners for render events
  const renderListeners = new Set();
  
  /**
   * Get metadata from a component function/class
   */
  function getComponentMetadata(component) {
    if (!component) return null;
    
    // Check function component
    if (typeof component === 'function' && component.__devMetadata) {
      return component.__devMetadata;
    }
    
    // Check class component
    if (component.constructor && component.constructor.__devMetadata) {
      return component.constructor.__devMetadata;
    }
    
    return null;
  }
  
  /**
   * Get metadata from React fiber node
   */
  function getMetadataFromFiber(fiber) {
    if (!fiber || !fiber.type) return null;
    
    const component = fiber.type;
    return getComponentMetadata(component);
  }
  
  /**
   * Extract safe, serializable props from fiber
   */
  function extractSafeProps(props) {
    if (!props || typeof props !== 'object') {
      return {};
    }
    
    const safeProps = {};
    const maxProps = 20; // Limit number of props
    let count = 0;
    
    for (const [key, value] of Object.entries(props)) {
      if (count >= maxProps) break;
      
      // Skip internal React props
      if (key.startsWith('__') || key === 'children' || key === 'ref') {
        continue;
      }
      
      try {
        // Serialize value based on type
        if (typeof value === 'function') {
          safeProps[key] = '[Function]';
        } else if (typeof value === 'object' && value !== null) {
          if (Array.isArray(value)) {
            safeProps[key] = `[Array(${value.length})]`;
          } else if (React.isValidElement(value)) {
            safeProps[key] = '[React Element]';
          } else {
            const keys = Object.keys(value);
            if (keys.length === 0) {
              safeProps[key] = '{}';
            } else if (keys.length <= 3) {
              safeProps[key] = `{${keys.join(', ')}}`;
            } else {
              safeProps[key] = `{${keys.slice(0, 3).join(', ')}, +${keys.length - 3} more}`;
            }
          }
        } else if (typeof value === 'string') {
          safeProps[key] = value.length > 100 
            ? value.substring(0, 100) + '...' 
            : value;
        } else if (typeof value === 'number' || typeof value === 'boolean') {
          safeProps[key] = value;
        } else if (value === null) {
          safeProps[key] = null;
        } else if (value === undefined) {
          safeProps[key] = undefined;
        } else {
          safeProps[key] = String(value).substring(0, 50);
        }
        
        count++;
      } catch (error) {
        safeProps[key] = '[Unserializable]';
        count++;
      }
    }
    
    return safeProps;
  }
  
  /**
   * Track a render event (called by performance wrapper)
   */
  function trackRender(componentName, renderTime) {
    const perf = global.__REACT_PERFORMANCE_MAP__.get(componentName);
    
    if (!perf) {
      // Initialize performance tracking
      const initialPerf = {
        renderCount: 1,
        totalRenderTime: renderTime,
        averageRenderTime: renderTime,
        lastRenderTime: renderTime,
        slowRenderWarnings: renderTime > 16 ? 1 : 0,
        firstRenderAt: Date.now(),
        lastRenderAt: Date.now(),
        minRenderTime: renderTime,
        maxRenderTime: renderTime
      };
      
      global.__REACT_PERFORMANCE_MAP__.set(componentName, initialPerf);
      return;
    }
    
    // Update performance tracking
    perf.renderCount++;
    perf.totalRenderTime += renderTime;
    perf.averageRenderTime = perf.totalRenderTime / perf.renderCount;
    perf.lastRenderTime = renderTime;
    perf.lastRenderAt = Date.now();
    
    if (renderTime < perf.minRenderTime) {
      perf.minRenderTime = renderTime;
    }
    
    if (renderTime > perf.maxRenderTime) {
      perf.maxRenderTime = renderTime;
    }
    
    if (renderTime > 16) {
      perf.slowRenderWarnings++;
    }
    
    global.__REACT_PERFORMANCE_MAP__.set(componentName, perf);
    
    // Notify listeners
    notifyRenderListeners({
      componentName,
      renderTime,
      performance: perf
    });
  }
  
  /**
   * Get performance metrics for a component
   */
  function getPerformanceMetrics(componentName) {
    return global.__REACT_PERFORMANCE_MAP__.get(componentName) || null;
  }
  
  /**
   * Get all tracked components with metadata
   */
  function getAllComponents() {
    const components = [];
    
    // Find root element
    const root = document.getElementById('root') || 
                 document.getElementById('app') || 
                 document.querySelector('[data-reactroot]');
    
    if (!root) {
      return components;
    }
    
    // Find fiber key
    const fiberKey = Object.keys(root).find(key =>
      key.startsWith('__reactFiber') ||
      key.startsWith('__reactContainer') ||
      key.startsWith('__reactInternalInstance')
    );
    
    if (!fiberKey) {
      return components;
    }
    
    const rootFiber = root[fiberKey];
    
    // Get starting point (handle different React versions)
    // React 18: rootFiber.current.child
    // React 17: rootFiber.child
    let fiber = rootFiber.current || rootFiber.child || rootFiber;
    
    // Handle container structure - if we land on the FiberRoot, get its child
    if (fiber && !fiber.child && fiber.stateNode) {
      fiber = fiber.child || fiber.stateNode?.current;
    }
    
    // Traverse and collect components
    traverseFiber(fiber, (f) => {
      const metadata = getMetadataFromFiber(f);
      if (metadata) {
        const componentName = metadata.componentName;
        const perf = getPerformanceMetrics(componentName);
        
        components.push({
          ...metadata,
          performance: perf || metadata.performance,
          props: extractSafeProps(f.memoizedProps),
          fiber: f
        });
      }
    });
    
    return components;
  }
  
  /**
   * Clear all performance tracking data
   */
  function clearPerformanceData() {
    global.__REACT_PERFORMANCE_MAP__.clear();
    global.__REACT_RENDER_HISTORY__.clear();
  }
  
  /**
   * Get render history for a component
   */
  function getRenderHistory(componentName) {
    return global.__REACT_RENDER_HISTORY__.get(componentName) || [];
  }
  
  /**
   * Subscribe to render events
   */
  function onRender(callback) {
    renderListeners.add(callback);
    
    // Return unsubscribe function
    return () => {
      renderListeners.delete(callback);
    };
  }
  
  /**
   * Notify all render listeners
   */
  function notifyRenderListeners(info) {
    renderListeners.forEach(listener => {
      try {
        listener(info);
      } catch (error) {
        console.error('[react-devtools-metadata] Listener error:', error);
      }
    });
  }
  
  /**
   * Find React root in the DOM
   */
  function findReactRoot() {
    const roots = [
      document.getElementById('root'),
      document.getElementById('app'),
      document.querySelector('[data-reactroot]')
    ].filter(Boolean);
    
    for (const element of roots) {
      const fiberKey = Object.keys(element).find(key =>
        key.startsWith('__reactContainer') ||
        key.startsWith('__reactFiber')
      );
      
      if (fiberKey) {
        return element[fiberKey];
      }
    }
    
    return null;
  }
  
  /**
   * Traverse React fiber tree
   */
  function traverseFiber(fiber, callback) {
    if (!fiber) return;
    
    try {
      // Only process function components (those with metadata)
      if (fiber.type && typeof fiber.type === 'function' && fiber.type.__devMetadata) {
        callback(fiber);
      }
      
      // Traverse children
      let child = fiber.child;
      while (child) {
        traverseFiber(child, callback);
        child = child.sibling;
      }
    } catch (error) {
      // Ignore traversal errors silently
    }
  }
  
  /**
   * Get component info from element
   */
  function getComponentInfoFromElement(element) {
    if (!element) return null;
    
    // Find fiber from element
    const fiberKey = Object.keys(element).find(key =>
      key.startsWith('__reactFiber') ||
      key.startsWith('__reactInternalInstance')
    );
    
    if (!fiberKey) return null;
    
    const fiber = element[fiberKey];
    const metadata = getMetadataFromFiber(fiber);
    
    if (!metadata) return null;
    
    return {
      ...metadata,
      props: extractSafeProps(fiber.memoizedProps),
      performance: getPerformanceMetrics(metadata.componentName),
      fiber: fiber
    };
  }
  
  /**
   * Get component hierarchy from element (parent chain)
   */
  function getComponentHierarchy(element) {
    const info = getComponentInfoFromElement(element);
    if (!info) return [];
    
    const hierarchy = [];
    let currentFiber = info.fiber;
    
    while (currentFiber && hierarchy.length < 20) {
      const metadata = getMetadataFromFiber(currentFiber);
      
      if (metadata) {
        hierarchy.push({
          ...metadata,
          props: extractSafeProps(currentFiber.memoizedProps),
          performance: getPerformanceMetrics(metadata.componentName)
        });
      }
      
      currentFiber = currentFiber.return;
    }
    
    return hierarchy;
  }
  
  // Create runtime API object
  const runtime = {
    getComponentMetadata,
    getMetadataFromFiber,
    extractSafeProps,
    trackRender,
    getPerformanceMetrics,
    getAllComponents,
    clearPerformanceData,
    getRenderHistory,
    onRender,
    getComponentInfoFromElement,
    getComponentHierarchy,
    
    // Expose internal maps for debugging
    __performanceMap: global.__REACT_PERFORMANCE_MAP__,
    __renderHistory: global.__REACT_RENDER_HISTORY__
  };
        
  // Expose globally
  global.__REACT_DEVTOOLS_METADATA__ = runtime;

  // Log initialization
  console.log('[react-devtools-metadata] Runtime API initialized');
  if (typeof window !== 'undefined') {
    console.log('Access via: window.__REACT_DEVTOOLS_METADATA__');
  }

  // Log initialization
  console.log('[react-devtools-metadata] Runtime API initialized');
  if (typeof window !== 'undefined') {
    console.log('Access via: window.__REACT_DEVTOOLS_METADATA__');
  }


  // Log initialization
  if (typeof process !== 'undefined' && process.env && process.env.NODE_ENV === 'development') {
    console.log('[react-devtools-metadata] Runtime API initialized');
    console.log('Access via: window.__REACT_DEVTOOLS_METADATA__');
  } else if (typeof window !== 'undefined') {
    // Browser environment - always log in dev mode
    console.log('[react-devtools-metadata] Runtime API initialized');
    console.log('Access via: window.__REACT_DEVTOOLS_METADATA__');
  }
  
})(typeof window !== 'undefined' ? window : global);
