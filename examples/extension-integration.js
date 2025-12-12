/**
 * Browser Extension Integration Example
 * How to use react-devtools-metadata in your Chrome extension
 */

// ============================================
// Step 1: User installs the devDependency
// ============================================

/*
npm install --save-dev react-devtools-metadata

// vite.config.js
import reactMetadata from 'react-devtools-metadata/vite';

export default defineConfig({
  plugins: [
    react(),
    reactMetadata({ performance: true })
  ]
});
*/

// ============================================
// Step 2: Extension's injected.js reads metadata
// ============================================

/**
 * Extract complete component information from fiber
 * Now with automatic metadata from our library!
 */
function extractComponentInfoFromFiber(fiber) {
  if (!fiber || !fiber.type) return null;
  
  const component = fiber.type;
  const componentName = component.name || 
                       component.displayName || 
                       'Anonymous';
  
  // ✅ NEW: Get metadata from our library
  const metadata = component.__devMetadata;
  
  if (metadata) {
    console.log('✅ Got metadata from react-devtools-metadata!', metadata);
    
    return {
      // Component identification
      componentName: metadata.componentName,
      displayName: metadata.displayName,
      
      // File location (ABSOLUTE PATHS!)
      fileName: metadata.fileName,
      filePath: metadata.filePath,
      absolutePath: metadata.absolutePath,
      lineNumber: metadata.lineNumber,
      columnNumber: metadata.columnNumber,
      
      // Performance metrics (if enabled)
      performance: metadata.performance,
      
      // Runtime props
      props: extractSafeProps(fiber.memoizedProps),
      
      // Git info (if enabled)
      git: metadata.git,
      
      // Timestamp
      timestamp: metadata.timestamp
    };
  }
  
  // ⚠️ FALLBACK: Use React's built-in _debugSource
  console.log('⚠️ No metadata found, using React _debugSource fallback');
  
  return {
    componentName: componentName,
    fileName: fiber._debugSource?.fileName || 'Unknown',
    lineNumber: fiber._debugSource?.lineNumber || 0,
    columnNumber: fiber._debugSource?.columnNumber || 0,
    props: extractSafeProps(fiber.memoizedProps),
    performance: null
  };
}

/**
 * Get performance metrics for component
 */
function getComponentPerformance(componentName) {
  if (typeof window === 'undefined') return null;
  
  // Access the runtime API
  const api = window.__REACT_DEVTOOLS_METADATA__;
  if (!api) return null;
  
  return api.getPerformanceMetrics(componentName);
}

/**
 * Get all components with metadata
 */
function getAllTrackedComponents() {
  if (typeof window === 'undefined') return [];
  
  const api = window.__REACT_DEVTOOLS_METADATA__;
  if (!api) return [];
  
  return api.getAllComponents();
}

/**
 * Open file in editor with absolute path
 */
function openFileInEditor(componentInfo) {
  if (!componentInfo.absolutePath) {
    console.error('No absolute path available');
    return;
  }
  
  const { absolutePath, lineNumber, columnNumber } = componentInfo;
  
  // No need for project root configuration!
  // We already have absolute path from metadata
  const editorUrl = `vscode://file${absolutePath}:${lineNumber}:${columnNumber}`;
  
  console.log('🚀 Opening in editor:', editorUrl);
  
  // Send message to background script
  chrome.runtime.sendMessage({
    type: 'OPEN_FILE',
    url: editorUrl
  });
}

// ============================================
// Step 3: Background script opens file
// ============================================

// background.js
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'OPEN_FILE') {
    // Just open the URL - it's already absolute!
    chrome.tabs.create({ 
      url: message.url,
      active: false 
    }, (tab) => {
      // Close tab after protocol handler takes over
      setTimeout(() => {
        chrome.tabs.remove(tab.id).catch(() => {});
      }, 100);
    });
    
    sendResponse({ success: true });
  }
});

// ============================================
// Step 4: Display component information
// ============================================

function displayComponentInfo(fiber) {
  const info = extractComponentInfoFromFiber(fiber);
  
  if (!info) {
    console.log('❌ No component info available');
    return;
  }
  
  console.log('📦 Component Information:');
  console.log('  Name:', info.componentName);
  console.log('  File:', info.absolutePath);
  console.log('  Line:', info.lineNumber);
  console.log('  Column:', info.columnNumber);
  
  if (info.performance) {
    console.log('\n⚡ Performance:');
    console.log('  Renders:', info.performance.renderCount);
    console.log('  Avg Time:', info.performance.averageRenderTime.toFixed(2) + 'ms');
    console.log('  Last Time:', info.performance.lastRenderTime.toFixed(2) + 'ms');
    console.log('  Slow Renders:', info.performance.slowRenderWarnings);
  }
  
  if (info.props && Object.keys(info.props).length > 0) {
    console.log('\n🎛️ Props:');
    console.table(info.props);
  }
  
  if (info.git) {
    console.log('\n📝 Git Info:');
    console.log('  Last Commit:', info.git.lastCommit);
    console.log('  Author:', info.git.lastAuthor);
    console.log('  Modified:', info.git.lastModified);
  }
}

// ============================================
// Step 5: Performance Dashboard Component
// ============================================

function createPerformanceDashboard() {
  const components = getAllTrackedComponents();
  
  // Sort by render count
  const sorted = components.sort((a, b) => 
    (b.performance?.renderCount || 0) - (a.performance?.renderCount || 0)
  );
  
  console.log('\n📊 Performance Dashboard:');
  console.table(sorted.map(c => ({
    Component: c.componentName,
    File: c.filePath,
    Renders: c.performance?.renderCount || 0,
    'Avg Time': c.performance?.averageRenderTime?.toFixed(2) + 'ms' || 'N/A',
    'Max Time': c.performance?.maxRenderTime?.toFixed(2) + 'ms' || 'N/A',
    'Slow Warns': c.performance?.slowRenderWarnings || 0
  })));
  
  // Find slow components
  const slowComponents = sorted.filter(c => 
    c.performance && c.performance.slowRenderWarnings > 0
  );
  
  if (slowComponents.length > 0) {
    console.warn('\n⚠️ Components with slow renders (>16ms):');
    slowComponents.forEach(c => {
      console.warn(`  ${c.componentName}: ${c.performance.slowRenderWarnings} slow renders`);
    });
  }
}

// ============================================
// Step 6: Real-time Performance Monitoring
// ============================================

function startPerformanceMonitoring() {
  if (typeof window === 'undefined') return;
  
  const api = window.__REACT_DEVTOOLS_METADATA__;
  if (!api) {
    console.error('Runtime API not available');
    return;
  }
  
  // Listen to all renders
  const unsubscribe = api.onRender((info) => {
    const { componentName, renderTime, performance } = info;
    
    // Log slow renders
    if (renderTime > 16) {
      console.warn(
        `⚠️ Slow render: ${componentName} took ${renderTime.toFixed(2)}ms`,
        `(${performance.slowRenderWarnings} total slow renders)`
      );
    }
    
    // Log excessive re-renders
    if (performance.renderCount > 50) {
      console.warn(
        `⚠️ Excessive re-renders: ${componentName} has rendered ${performance.renderCount} times`
      );
    }
  });
  
  // Return cleanup function
  return unsubscribe;
}

// ============================================
// Example Usage
// ============================================

// In your extension's content script:
/*
// 1. Extract component info from clicked element
document.addEventListener('click', (event) => {
  if (!event.shiftKey) return;
  
  const element = event.target;
  const fiber = findReactFiber(element);
  
  if (fiber) {
    const info = extractComponentInfoFromFiber(fiber);
    displayComponentInfo(fiber);
    
    // Double-click to open in editor
    if (event.detail === 2) {
      openFileInEditor(info);
    }
  }
});

// 2. Show performance dashboard
console.log('Creating performance dashboard...');
createPerformanceDashboard();

// 3. Start monitoring
console.log('Starting performance monitoring...');
const stopMonitoring = startPerformanceMonitoring();

// Stop monitoring after 1 minute
setTimeout(() => {
  stopMonitoring();
  console.log('Performance monitoring stopped');
  createPerformanceDashboard(); // Show final results
}, 60000);
*/

// ============================================
// Benefits Over Manual Implementation
// ============================================

/*
✅ ABSOLUTE PATHS - No project root configuration needed
✅ PERFORMANCE TRACKING - Automatic render time tracking
✅ LINE & COLUMN - Exact source locations
✅ PROPS INCLUDED - Runtime props inspection
✅ GIT INFO - Optional git blame information
✅ ZERO CONFIG - Just install and use
✅ TYPE SAFE - Full TypeScript support
✅ MULTIPLE BUNDLERS - Works with Vite, Webpack, Babel
✅ PRODUCTION SAFE - Automatically disabled in production
*/
