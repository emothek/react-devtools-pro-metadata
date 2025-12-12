/**
 * React DevTools Metadata
 * Main entry point
 */

// Export Babel plugin
exports.babel = require('./babel-plugin');
exports.babelPlugin = require('./babel-plugin');

// Export Vite plugin
exports.vite = require('./vite-plugin');
exports.vitePlugin = require('./vite-plugin');

// Export runtime API
exports.runtime = require('./runtime');

// Export utilities
exports.utils = require('./utils');

// Default export is Babel plugin
module.exports = require('./babel-plugin');
module.exports.babel = require('./babel-plugin');
module.exports.vite = require('./vite-plugin');
module.exports.runtime = require('./runtime');
