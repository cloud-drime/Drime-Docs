const {join} = require('node:path');

module.exports = {
  presets: [require('@drime-docs/editor/tailwind-preset')],
  content: ['../editor/src/**/*.{ts,tsx}', '../icons/src/**/*.{ts,tsx}', '*.tsx'].map(glob => join(__dirname, glob).replaceAll('\\', '/')),
};
