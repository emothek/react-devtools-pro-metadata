// rollup.config.js
import babel from '@rollup/plugin-babel';
import resolve from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';

const external = [
  '@babel/core',
  '@babel/types',
  '@babel/template',
  '@babel/traverse',
  'magic-string',
  'source-map',
  'path',
  'fs'
];

export default [
  // Main entry (Babel plugin)
  {
    input: 'src/index.js',
    output: [
      {
        file: 'dist/index.js',
        format: 'cjs',
        exports: 'auto'
      },
      {
        file: 'dist/index.mjs',
        format: 'es'
      }
    ],
    external,
    plugins: [
      resolve(),
      commonjs(),
      babel({
        babelHelpers: 'bundled',
        exclude: 'node_modules/**'
      })
    ]
  },
  
  // Babel plugin
  {
    input: 'src/babel-plugin.js',
    output: [
      {
        file: 'dist/babel-plugin.js',
        format: 'cjs',
        exports: 'auto'
      },
      {
        file: 'dist/babel-plugin.mjs',
        format: 'es'
      }
    ],
    external,
    plugins: [resolve(), commonjs()]
  },
  
  // Vite plugin
  {
    input: 'src/vite-plugin.js',
    output: [
      {
        file: 'dist/vite-plugin.js',
        format: 'cjs',
        exports: 'auto'
      },
      {
        file: 'dist/vite-plugin.mjs',
        format: 'es'
      }
    ],
    external,
    plugins: [resolve(), commonjs()]
  },
  
  // Runtime API
  {
    input: 'src/runtime.js',
    output: [
      {
        file: 'dist/runtime.js',
        format: 'cjs',
        exports: 'auto'
      },
      {
        file: 'dist/runtime.mjs',
        format: 'es'
      },
      {
        file: 'dist/runtime.browser.js',
        format: 'iife',
        name: 'ReactDevToolsMetadata'
      }
    ],
    plugins: [resolve(), commonjs()]
  }
];
