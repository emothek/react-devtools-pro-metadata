/**
 * TypeScript definitions for react-devtools-metadata
 */

/**
 * Component metadata injected by the plugin
 */
export interface ComponentMetadata {
  /** Component function/class name */
  componentName: string;
  
  /** Display name (if set) */
  displayName?: string;
  
  /** File name only (e.g., "MyComponent.jsx") */
  fileName: string;
  
  /** Relative file path from project root (e.g., "src/components/MyComponent.jsx") */
  filePath: string;
  
  /** Absolute file path (e.g., "/Users/you/project/src/components/MyComponent.jsx") */
  absolutePath: string;
  
  /** Line number where component is defined (1-indexed) */
  lineNumber: number;
  
  /** Column number where component is defined (0-indexed) */
  columnNumber: number;
  
  /** Performance metrics (if enabled) */
  performance?: PerformanceMetrics;
  
  /** Runtime props (extracted from fiber) */
  props?: Record<string, any>;
  
  /** Git information (if enabled) */
  git?: GitInfo;
  
  /** Timestamp when metadata was generated */
  timestamp: number;
  
  /** Custom metadata (if provided) */
  custom?: Record<string, any>;
}

/**
 * Performance tracking metrics
 */
export interface PerformanceMetrics {
  /** Total number of times component has rendered */
  renderCount: number;
  
  /** Total time spent rendering (milliseconds) */
  totalRenderTime: number;
  
  /** Average render time (milliseconds) */
  averageRenderTime: number;
  
  /** Time of last render (milliseconds) */
  lastRenderTime: number;
  
  /** Number of renders that exceeded 16ms threshold */
  slowRenderWarnings: number;
  
  /** Timestamp of first render */
  firstRenderAt: number;
  
  /** Timestamp of last render */
  lastRenderAt: number;
  
  /** Minimum render time observed */
  minRenderTime: number;
  
  /** Maximum render time observed */
  maxRenderTime: number;
}

/**
 * Git blame information
 */
export interface GitInfo {
  /** Last commit hash */
  lastCommit: string;
  
  /** Author of last commit */
  lastAuthor: string;
  
  /** Email of last author */
  lastAuthorEmail?: string;
  
  /** Date of last modification */
  lastModified: string;
  
  /** Current branch */
  branch?: string;
  
  /** Commit message */
  commitMessage?: string;
}

/**
 * Render reason tracking (why component re-rendered)
 */
export interface RenderReason {
  /** Type of change that triggered render */
  type: 'props' | 'state' | 'context' | 'parent' | 'force' | 'hooks' | 'unknown';
  
  /** Specific props that changed (if type === 'props') */
  changedProps?: string[];
  
  /** Specific state changes (if type === 'state') */
  changedState?: string[];
  
  /** Hook indices that changed (if type === 'hooks') */
  changedHooks?: number[];
  
  /** Timestamp of render */
  timestamp: number;
  
  /** Render duration */
  duration: number;
}

/**
 * Complete component information including metadata and runtime data
 */
export interface ComponentInfo extends ComponentMetadata {
  /** React fiber node */
  fiber?: any;
  
  /** Parent component info */
  parent?: ComponentInfo;
  
  /** Child components */
  children?: ComponentInfo[];
  
  /** Render history */
  renderHistory?: RenderReason[];
}

/**
 * Plugin configuration options (shared across Babel/Vite/Webpack)
 */
export interface PluginOptions {
  /** Enable/disable plugin (default: NODE_ENV === 'development') */
  enabled?: boolean;
  
  /** Track performance metrics */
  performance?: boolean;
  
  /** Include git blame information (slower) */
  git?: boolean;
  
  /** Use source maps for original locations */
  sourceMaps?: boolean;
  
  /** Project root directory (default: process.cwd()) */
  projectRoot?: string;
  
  /** Enable debug logging */
  debug?: boolean;
  
  /** Custom metadata extractor function */
  customMetadata?: (filepath: string, state?: any) => Record<string, any>;
  
  /** Include patterns (Vite/Webpack only) */
  include?: RegExp | RegExp[];
  
  /** Exclude patterns (Vite/Webpack only) */
  exclude?: RegExp | RegExp[];
}

/**
 * Vite plugin specific options
 */
export interface VitePluginOptions extends PluginOptions {
  /** Vite-specific options */
  vite?: {
    /** Use Vite's module graph for better source tracking */
    useModuleGraph?: boolean;
  };
}

/**
 * Webpack loader specific options
 */
export interface WebpackLoaderOptions extends PluginOptions {
  /** Webpack-specific options */
  webpack?: {
    /** Use webpack's module resolution */
    useModuleResolution?: boolean;
  };
}

/**
 * Runtime API for accessing component metadata
 */
export interface RuntimeAPI {
  /**
   * Get metadata from a component function/class
   */
  getComponentMetadata(component: React.ComponentType): ComponentMetadata | null;
  
  /**
   * Get metadata from a React fiber node
   */
  getMetadataFromFiber(fiber: any): ComponentMetadata | null;
  
  /**
   * Extract safe, serializable props from fiber
   */
  extractSafeProps(props: any): Record<string, any>;
  
  /**
   * Track a render event (called automatically by runtime wrapper)
   */
  trackRender(componentName: string, renderTime: number): void;
  
  /**
   * Get performance metrics for a component
   */
  getPerformanceMetrics(componentName: string): PerformanceMetrics | null;
  
  /**
   * Get all tracked components
   */
  getAllComponents(): ComponentInfo[];
  
  /**
   * Clear performance tracking data
   */
  clearPerformanceData(): void;
  
  /**
   * Get render history for a component
   */
  getRenderHistory(componentName: string): RenderReason[];
  
  /**
   * Subscribe to render events
   */
  onRender(callback: (info: ComponentInfo) => void): () => void;
}

/**
 * Extend React component type to include our metadata
 */
declare module 'react' {
  interface FunctionComponent<P = {}> {
    __devMetadata?: ComponentMetadata;
  }
  
  interface ComponentClass<P = {}, S = {}> {
    __devMetadata?: ComponentMetadata;
  }
}

/**
 * Global window interface extensions
 */
declare global {
  interface Window {
    /** Runtime API exposed globally */
    __REACT_DEVTOOLS_METADATA__?: RuntimeAPI;
    
    /** Performance tracking map */
    __REACT_PERFORMANCE_MAP__?: Map<string, PerformanceMetrics>;
    
    /** Render history map */
    __REACT_RENDER_HISTORY__?: Map<string, RenderReason[]>;
  }
}

/**
 * Babel plugin export
 */
export function babelPlugin(babel: any, options?: PluginOptions): any;

/**
 * Vite plugin export
 */
export function vitePlugin(options?: VitePluginOptions): any;

/**
 * Webpack loader export
 */
export function webpackLoader(options?: WebpackLoaderOptions): any;

/**
 * Runtime API export
 */
export const runtime: RuntimeAPI;

export {};
