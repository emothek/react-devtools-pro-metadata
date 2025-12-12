/**
 * WEBPACK / CREATE REACT APP SETUP
 * Zero manual imports needed!
 */

// ============================================
// Option 1: Create React App
// ============================================

// babel.config.js or .babelrc.js
module.exports = {
  presets: ['react-app'],
  env: {
    development: {
      plugins: [
        ['react-devtools-metadata/babel', {
          performance: true,
          debug: false,
          git: false
        }]
      ]
    }
  }
}

/**
 * That's it! The plugin automatically:
 * ✅ Injects metadata into components
 * ✅ Sets up window.__REACT_DEVTOOLS_METADATA__
 * ✅ Tracks performance
 * ✅ Exposes components to window
 */

// ============================================
// Option 2: Next.js
// ============================================

// next.config.js
module.exports = {
  webpack: (config, { dev, isServer }) => {
    if (dev && !isServer) {
      // Add babel plugin
      config.module.rules.push({
        test: /\.(jsx|tsx)$/,
        exclude: /node_modules/,
        use: {
          loader: 'babel-loader',
          options: {
            plugins: [
              ['react-devtools-metadata/babel', {
                performance: true
              }]
            ]
          }
        }
      });
    }
    return config;
  }
}

// ============================================
// Option 3: Custom Webpack
// ============================================

// webpack.config.js
module.exports = {
  module: {
    rules: [
      {
        test: /\.(js|jsx|ts|tsx)$/,
        exclude: /node_modules/,
        use: {
          loader: 'babel-loader',
          options: {
            presets: ['@babel/preset-react'],
            plugins: [
              ['react-devtools-metadata/babel', {
                performance: true,
                debug: false
              }]
            ]
          }
        }
      }
    ]
  }
}

/**
 * USAGE (Automatic - no code changes needed!):
 * 
 * // Browser console
 * console.log(window.App.__devMetadata)
 * const components = window.__REACT_DEVTOOLS_METADATA__.getAllComponents()
 * 
 * // Open in editor
 * const url = `vscode://file${window.App.__devMetadata.absolutePath}:${window.App.__devMetadata.lineNumber}`
 * window.open(url)
 */
