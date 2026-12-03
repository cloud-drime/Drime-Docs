const plugin = require('tailwindcss/plugin');

const STEPS = [
  1, 2, 3, 4, 5, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 42, 44, 46, 48, 50, 52, 54, 56,
  60, 64, 68, 70, 76, 80, 82, 84, 86, 90, 92, 96, 100, 110, 112, 120, 124, 128, 132, 140, 144, 150, 160, 172, 176, 180,
  184, 192, 194, 200, 204, 208, 220, 224, 240, 256, 264, 280, 288, 320, 350, 375, 384, 400, 440, 450, 500, 512, 580,
  620, 640, 680, 720, 780, 850, 950, 1280,
];

const spacing = {
  px: '1px',
  0: '0px',
  ...Object.fromEntries(STEPS.map(step => [step, `${step / 16}rem`])),
};

const token = name => `rgb(var(--docs-${name}) / <alpha-value>)`;
const ink = opacity => `rgb(var(--docs-fg-base) / var(--docs-${opacity}-opacity))`;

const colors = {
  transparent: 'transparent',
  inherit: 'inherit',
  current: 'currentColor',
  white: 'rgb(255 255 255 / <alpha-value>)',
  black: 'rgb(0 0 0 / <alpha-value>)',
  toast: 'rgb(50 50 50)',
  hover: ink('hover'),
  selected: ink('selected'),
  focus: ink('focus'),
  divider: ink('divider'),
  'disabled-bg': ink('disabled-bg'),
  'disabled-fg': ink('disabled-fg'),
  'text-main': ink('text-main'),
  'text-muted': ink('text-muted'),
  primary: token('primary'),
  'primary-light': token('primary-light'),
  'primary-dark': token('primary-dark'),
  'on-primary': token('on-primary'),
  'fg-base': token('fg-base'),
  background: token('background'),
  'background-alt': token('background-alt'),
  chip: token('chip'),
  paper: token('paper'),
  'viewer-canvas': token('canvas'),
  'danger-lighter': '#fbd5dd',
  danger: 'rgb(237 55 87 / <alpha-value>)',
  'danger-darker': '#b3203d',
  'positive-lighter': '#bbf7d0',
  positive: '#22c55e',
  'positive-darker': '#166534',
  warning: '#f3a432',
};

module.exports = {
  darkMode: 'class',
  theme: {
    spacing,
    colors,
    borderColor: theme => ({...theme('colors'), DEFAULT: theme('colors.divider')}),
    textColor: theme => ({
      ...theme('colors'),
      main: theme('colors.text-main'),
      muted: theme('colors.text-muted'),
      disabled: theme('colors.disabled-fg'),
      DEFAULT: theme('colors.text-main'),
    }),
    backgroundColor: theme => ({
      ...theme('colors'),
      DEFAULT: token('background'),
      alt: token('background-alt'),
      disabled: theme('colors.disabled-bg'),
    }),
    ringColor: theme => ({...theme('colors'), DEFAULT: token('primary')}),
    ringWidth: {0: '0px', 1: '1px', 2: '2px', 4: '4px', 8: '8px', DEFAULT: '4px'},
    extend: {
      minWidth: theme => theme('spacing'),
      maxWidth: theme => theme('spacing'),
      minHeight: theme => theme('spacing'),
      maxHeight: theme => theme('spacing'),
      opacity: {2: '2%', 4: '4%', 6: '6%', 8: '8%', 12: '12%', 15: '15%', 26: '26%', 87: '87%'},
      zIndex: {toast: 60000, tooltip: 55000, popover: 45000, modal: 35000, chrome: 40},
      transitionProperty: {
        size: 'width, height',
        'transform-opacity': 'transform, opacity',
        button: 'background-color, box-shadow, border-color, color',
      },
    },
  },
  plugins: [
    plugin(({addUtilities}) => {
      addUtilities({
        '.icon-2xs': {'font-size': '0.75rem'},
        '.icon-xs': {'font-size': '1rem'},
        '.icon-sm': {'font-size': '1.25rem'},
        '.icon-md': {'font-size': '1.5rem'},
        '.icon-lg': {'font-size': '2.1875rem'},
        '.icon-xl': {'font-size': '2.6875rem'},
      });
    }),
  ],
};
