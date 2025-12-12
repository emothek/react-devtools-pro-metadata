/**
 * Shared utilities for all plugins
 */

const path = require('path');
const fs = require('fs');

/**
 * Check if a function/class is a React component
 */
function isReactComponent(node, path) {
  // Must start with uppercase (React convention)
  const name = getComponentName(node, path);
  if (!name || !/^[A-Z]/.test(name)) {
    return false;
  }
  
  // Check if returns JSX
  let returnsJSX = false;
  
  if (path && path.traverse) {
    path.traverse({
      ReturnStatement(returnPath) {
        const argument = returnPath.node.argument;
        if (argument && (
          argument.type === 'JSXElement' ||
          argument.type === 'JSXFragment'
        )) {
          returnsJSX = true;
          returnPath.stop();
        }
      }
    });
  }
  
  return returnsJSX;
}

/**
 * Get component name from various sources
 */
function getComponentName(node, path) {
  // Function declaration: function MyComponent() {}
  if (node.type === 'FunctionDeclaration' && node.id) {
    return node.id.name;
  }
  
  // Class declaration: class MyComponent extends React.Component {}
  if (node.type === 'ClassDeclaration' && node.id) {
    return node.id.name;
  }
  
  // Variable declarator: const MyComponent = () => {}
  if (path && path.parent && path.parent.type === 'VariableDeclarator') {
    if (path.parent.id && path.parent.id.name) {
      return path.parent.id.name;
    }
  }
  
  // Arrow function in variable: const MyComponent = () => {}
  if (node.type === 'ArrowFunctionExpression' && path) {
    const parent = path.parent;
    if (parent.type === 'VariableDeclarator' && parent.id) {
      return parent.id.name;
    }
  }
  
  return null;
}

/**
 * Check if class extends React.Component or Component
 */
function extendsReactComponent(node) {
  if (!node.superClass) return false;
  
  // class X extends Component
  if (node.superClass.type === 'Identifier' && 
      node.superClass.name === 'Component') {
    return true;
  }
  
  // class X extends React.Component
  if (node.superClass.type === 'MemberExpression' &&
      node.superClass.object.name === 'React' &&
      node.superClass.property.name === 'Component') {
    return true;
  }
  
  // class X extends PureComponent
  if (node.superClass.type === 'Identifier' && 
      node.superClass.name === 'PureComponent') {
    return true;
  }
  
  return false;
}

/**
 * Extract file metadata
 */
function extractFileMetadata(filepath, loc, options = {}) {
  const absolutePath = path.resolve(filepath);
  const projectRoot = options.projectRoot || process.cwd();
  const relativePath = path.relative(projectRoot, absolutePath);
  const fileName = path.basename(filepath);
  
  return {
    fileName,
    filePath: absolutePath,  // ← CHANGED: Use absolute path
    absolutePath,
    relativePath, // ← ADDED: Keep relative path for reference
    lineNumber: loc ? loc.start.line : 0,
    columnNumber: loc ? loc.start.column : 0,
    timestamp: Date.now()
  };
}

/**
 * Get git information for a file (optional, slower)
 */
async function getGitInfo(filepath) {
  try {
    const { execSync } = require('child_process');
    
    // Get last commit info
    const logOutput = execSync(
      `git log -1 --pretty=format:"%H|%an|%ae|%ai|%s" -- "${filepath}"`,
      { encoding: 'utf8', cwd: path.dirname(filepath) }
    ).trim();
    
    if (!logOutput) return null;
    
    const [hash, author, email, date, message] = logOutput.split('|');
    
    // Get current branch
    const branch = execSync('git rev-parse --abbrev-ref HEAD', {
      encoding: 'utf8',
      cwd: path.dirname(filepath)
    }).trim();
    
    return {
      lastCommit: hash.substring(0, 7),
      lastAuthor: author,
      lastAuthorEmail: email,
      lastModified: new Date(date).toISOString().split('T')[0],
      branch: branch,
      commitMessage: message
    };
  } catch (error) {
    // Git not available or file not in repo
    return null;
  }
}

/**
 * Read source map for a file
 */
async function getSourceMapLocation(filepath, line, column) {
  try {
    const mapPath = filepath + '.map';
    if (!fs.existsSync(mapPath)) {
      return null;
    }
    
    const { SourceMapConsumer } = require('source-map');
    const rawMap = JSON.parse(fs.readFileSync(mapPath, 'utf8'));
    const consumer = await new SourceMapConsumer(rawMap);
    
    const original = consumer.originalPositionFor({ line, column });
    consumer.destroy();
    
    if (original.source) {
      return {
        source: original.source,
        line: original.line,
        column: original.column,
        name: original.name
      };
    }
    
    return null;
  } catch (error) {
    return null;
  }
}

/**
 * Create metadata object with all information
 */
async function createMetadata(componentName, filepath, loc, options = {}) {
  const fileMetadata = extractFileMetadata(filepath, loc, options);
  
  const metadata = {
    componentName,
    displayName: componentName,
    ...fileMetadata
  };
  
  // Add git info if requested
  if (options.git) {
    const gitInfo = await getGitInfo(filepath);
    if (gitInfo) {
      metadata.git = gitInfo;
    }
  }
  
  // Add source map info if requested
  if (options.sourceMaps && loc) {
    const sourceMap = await getSourceMapLocation(
      filepath,
      loc.start.line,
      loc.start.column
    );
    if (sourceMap) {
      metadata.sourceMap = sourceMap;
    }
  }
  
  // Add custom metadata if provided
  if (options.customMetadata && typeof options.customMetadata === 'function') {
    const custom = await options.customMetadata(filepath);
    if (custom) {
      metadata.custom = custom;
    }
  }
  
  // Add performance tracking structure if enabled
  if (options.performance) {
    metadata.performance = {
      renderCount: 0,
      totalRenderTime: 0,
      averageRenderTime: 0,
      lastRenderTime: 0,
      slowRenderWarnings: 0,
      firstRenderAt: 0,
      lastRenderAt: 0,
      minRenderTime: Infinity,
      maxRenderTime: 0
    };
  }
  
  return metadata;
}

/**
 * Generate metadata injection code
 */
function generateMetadataInjection(componentName, metadata, runtime = false) {
  const metadataJSON = JSON.stringify(metadata, null, 2);
  
  if (runtime) {
    // Include performance tracking wrapper
    return `
${componentName}.__devMetadata = ${metadataJSON};

// Wrap component for performance tracking
if (process.env.NODE_ENV === 'development') {
  const __originalComponent = ${componentName};
  ${componentName} = function(...args) {
    const __startTime = performance.now();
    const __result = __originalComponent.apply(this, args);
    const __endTime = performance.now();
    
    if (typeof window !== 'undefined' && window.__REACT_PERFORMANCE_MAP__) {
      const __perf = window.__REACT_PERFORMANCE_MAP__.get('${componentName}') || ${componentName}.__devMetadata.performance;
      if (__perf) {
        const __renderTime = __endTime - __startTime;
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
  };
  
  // Copy metadata to wrapper
  ${componentName}.__devMetadata = __originalComponent.__devMetadata;
  ${componentName}.displayName = '${componentName}';
}
    `.trim();
  } else {
    // Simple metadata injection
    return `${componentName}.__devMetadata = ${metadataJSON};`;
  }
}

/**
 * Should process this file?
 */
function shouldProcessFile(filepath, options = {}) {
  const { include = /\.(jsx|tsx)$/, exclude = /node_modules/ } = options;
  
  // Check exclude patterns
  if (exclude) {
    const excludePatterns = Array.isArray(exclude) ? exclude : [exclude];
    if (excludePatterns.some(pattern => pattern.test(filepath))) {
      return false;
    }
  }
  
  // Check include patterns
  if (include) {
    const includePatterns = Array.isArray(include) ? include : [include];
    if (!includePatterns.some(pattern => pattern.test(filepath))) {
      return false;
    }
  }
  
  return true;
}

/**
 * Log debug message
 */
function debug(message, options = {}) {
  if (options.debug) {
    console.log('[react-devtools-metadata]', message);
  }
}

module.exports = {
  isReactComponent,
  getComponentName,
  extendsReactComponent,
  extractFileMetadata,
  getGitInfo,
  getSourceMapLocation,
  createMetadata,
  generateMetadataInjection,
  shouldProcessFile,
  debug
};
