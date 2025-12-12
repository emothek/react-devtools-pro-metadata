// Example: Vite + React + TypeScript
// examples/vite-typescript/vite.config.ts

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import reactMetadata from 'react-devtools-metadata/vite';

export default defineConfig({
  plugins: [
    react(),
    reactMetadata({
      // Enable performance tracking
      performance: true,
      
      // Include git information (slower, optional)
      git: false,
      
      // Use source maps
      sourceMaps: true,
      
      // Custom metadata
      customMetadata: (filepath) => ({
        team: filepath.includes('/features/') ? 'Features Team' : 'Core Team',
        lastModified: new Date().toISOString()
      }),
      
      // Debug mode
      debug: false
    })
  ]
});

// ============================================
// Example Component: src/App.tsx
// ============================================

import React, { useState } from 'react';

function App() {
  const [count, setCount] = useState(0);
  
  return (
    <div className="App">
      <h1>Vite + React</h1>
      <button onClick={() => setCount(count + 1)}>
        Count: {count}
      </button>
      <SlowComponent />
    </div>
  );
}

// This component will be tracked for performance
function SlowComponent() {
  // Simulate slow render
  const start = Date.now();
  while (Date.now() - start < 10) {}
  
  return <div>Slow Component (10ms render)</div>;
}

export default App;

// ============================================
// Accessing Metadata in Browser Console
// ============================================

/*
// Get all components
const components = window.__REACT_DEVTOOLS_METADATA__.getAllComponents();
console.table(components.map(c => ({
  name: c.componentName,
  file: c.filePath,
  renders: c.performance?.renderCount || 0,
  avgTime: c.performance?.averageRenderTime?.toFixed(2) + 'ms' || 'N/A'
})));

// Get specific component metadata
const App = window.App;
console.log(App.__devMetadata);

// Performance metrics
const perf = window.__REACT_DEVTOOLS_METADATA__.getPerformanceMetrics('SlowComponent');
console.log('SlowComponent performance:', perf);

// Listen to renders
window.__REACT_DEVTOOLS_METADATA__.onRender((info) => {
  console.log(`${info.componentName} rendered in ${info.renderTime.toFixed(2)}ms`);
});
*/
