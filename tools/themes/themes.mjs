import {readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));

function editorPalette() {
  const sandbox = {window: {}};
  vm.runInNewContext(readFileSync(join(here, '../../engine-host/public/palette.js'), 'utf8'), sandbox);
  return sandbox.window.DocsPalette;
}

const P = editorPalette();
const [GREEN, VIOLET, RASPBERRY, BLUE, ORANGE, TEAL] = P.accents;

const rect = (x, y, w, h, fill, more = {}) => ({g: 'rect', x, y, w, h, fill, ...more});
const pill = (x, y, w, h, fill, more = {}) => ({g: 'roundRect', x, y, w, h, fill, adj: {adj: 50000}, ...more});
const circle = (x, y, d, fill, more = {}) => ({g: 'ellipse', x, y, w: d, h: d, fill, ...more});
const ring = (x, y, d, c, w = 2) => ({g: 'ellipse', x, y, w: d, h: d, fill: 'none', line: {c, w}});
const rule = (x, y, w, c, weight = 2) => ({x, y, w, h: 0, line: {c, w: weight}});
const tri = (x, y, w, h, fill, more = {}) => ({g: 'triangle', x, y, w, h, fill, ...more});
const corner = (x, y, w, h, fill, more = {}) => ({g: 'rtTriangle', x, y, w, h, fill, ...more});
const a = (c, alpha) => ({c, alpha});

function orb(cx, cy, r, c, alpha) {
  const side = r * 2 / 0.95;
  return {g: 'rect', x: cx - side / 2, y: cy - side / 2, w: side, h: side, fill: {radial: [[0, a(c, alpha)], [67, a(c, 0)], [100, a(c, 0)]]}};
}

function wave(x, y, w, h, fill, phase = 0) {
  const k = phase;
  return {
    x, y, w, h, fill,
    path: {
      w: 1000,
      h: 1000,
      d: [
        ['M', 0, 380 + k * 120],
        ['C', 220, 120 - k * 60, 470, 760 - k * 80, 720, 380 + k * 40],
        ['C', 840, 200, 930, 210 + k * 60, 1000, 300],
        ['L', 1000, 1000],
        ['L', 0, 1000],
        ['Z'],
      ],
    },
  };
}

const only = (keys, spec) => Object.fromEntries(keys.map(key => [key, spec]));

const ACCENT_PILL_LAYOUTS = {
  title: {frames: {subtitle: [120, 724, 1300, 150]}, deco: [pill(120, 682, 72, 14, 'accent1')]},
  section: {background: 'bg2', frames: {body: [120, 724, 1200, 150]}, deco: [pill(120, 682, 72, 14, 'accent1')]},
  sectionDescription: {frames: {subtitle: [120, 676, 720, 200]}, deco: f => [rect(...f.panel, 'bg2'), pill(120, 638, 72, 14, 'accent1')]},
};

const EMBER_GLOW = {linear: [[0, 'accent3'], [55, 'accent1'], [100, 'accent2']], angle: 35};
const EMBER_FEATURE = {
  hideMaster: true,
  invert: true,
  background: EMBER_GLOW,
  style: {numberColor: 'tx1'},
  deco: [circle(1460, -260, 760, a('#FFFFFF', 10)), circle(1620, 640, 520, a('#FFFFFF', 8))],
};

export const THEMES = [
  {
    id: 'drime-light',
    name: 'Drime Light',
    dark: false,
    colors: {
      dk1: P.ink, lt1: P.paper, dk2: P.muted, lt2: '#F5F5F5',
      accent1: GREEN, accent2: VIOLET, accent3: RASPBERRY, accent4: BLUE, accent5: ORANGE, accent6: TEAL,
      hlink: P.link, folHlink: P.visited,
    },
    fonts: {major: 'Inter', minor: 'Inter'},
    type: {title: {bold: true, spacing: -0.5}},
    background: 'bg1',
    layouts: ACCENT_PILL_LAYOUTS,
  },
  {
    id: 'drime-dark',
    name: 'Drime Dark',
    dark: true,
    colors: {
      dk1: '#111111', lt1: P.paper, dk2: '#1F1F1F', lt2: '#A3A3A3',
      accent1: GREEN, accent2: '#B794F4', accent3: '#E0527F', accent4: '#5B7BFF', accent5: '#F08A2C', accent6: '#3BB9D6',
      hlink: '#60A5FA', folHlink: '#93C5FD',
    },
    fonts: {major: 'Inter', minor: 'Inter'},
    type: {title: {bold: true, spacing: -0.5}},
    background: 'bg1',
    layouts: ACCENT_PILL_LAYOUTS,
  },
  {
    id: 'halo',
    name: 'Halo',
    dark: false,
    colors: {
      dk1: '#1D1B2C', lt1: '#FFFFFF', dk2: '#5F5B73', lt2: '#F3F0FA',
      accent1: '#7C5CFF', accent2: '#FF7A59', accent3: '#19B8A6', accent4: '#F5A524', accent5: '#3D7BFA', accent6: '#E5487D',
      hlink: '#5B3FE0', folHlink: '#7C5CFF',
    },
    fonts: {major: 'Open Sans Light', minor: 'Open Sans'},
    type: {title: {spacing: -1}, sizes: {title: 66, section: 54, mainPoint: 60}},
    align: 'center',
    background: {linear: [[0, '#F4EFFF'], [55, '#FFF6F1'], [100, '#FFFFFF']], angle: 45},
    master: {
      deco: [orb(1480, 400, 390, 'accent1', 36), orb(420, 700, 360, 'accent2', 32)],
    },
    layouts: {
      sectionDescription: {deco: f => [rect(...f.panel, a('bg1', 70))]},
    },
  },
  {
    id: 'gazette',
    name: 'Gazette',
    dark: false,
    colors: {
      dk1: '#1B1A17', lt1: '#F6F2EA', dk2: '#6B655B', lt2: '#EAE3D6',
      accent1: '#C2412D', accent2: '#1F3A5F', accent3: '#C99A2E', accent4: '#4F6D52', accent5: '#7B5E8C', accent6: '#8A8174',
      hlink: '#1F3A5F', folHlink: '#7B5E8C',
    },
    fonts: {major: 'Caladea', minor: 'Carlito'},
    type: {title: {spacing: -0.5, lineSpacing: 95}, sizes: {title: 68, section: 54}, bullet: {char: '■', color: 'accent1', size: 60}},
    align: 'center',
    background: 'bg1',
    layouts: {
      title: {
        frames: {title: [200, 250, 1520, 380], subtitle: [300, 700, 1320, 120]},
        style: {subtitle: {caps: true, spacing: 3, size: 18, color: 'tx1'}},
        deco: [
          rule(120, 150, 1680, 'tx1', 3), rule(120, 162, 1680, 'tx1', 1),
          rule(120, 918, 1680, 'tx1', 1), rule(120, 930, 1680, 'tx1', 3),
          rect(948, 660, 24, 24, 'accent1'),
        ],
      },
      section: {
        frames: {title: [200, 260, 1520, 360], body: [300, 700, 1320, 140]},
        deco: [rect(920, 652, 80, 6, 'accent1')],
      },
      mainPoint: {deco: [rule(880, 150, 160, 'accent1', 6)]},
      ...only(['body', 'two', 'titleOnly'], {deco: [rule(120, 262, 1680, 'tx1', 1)]}),
      sectionDescription: {deco: f => [rect(...f.panel, 'bg2'), rect(120, 240, 24, 24, 'accent1')]},
    },
  },
  {
    id: 'signal',
    name: 'Signal',
    dark: true,
    colors: {
      dk1: '#2638E8', lt1: '#FFFFFF', dk2: '#1B2BC8', lt2: '#C9D0FF',
      accent1: '#FFD43B', accent2: '#FF6B6B', accent3: '#4ADE80', accent4: '#FFFFFF', accent5: '#0A0F3D', accent6: '#A5B4FC',
      hlink: '#FFD43B', folHlink: '#FDE68A',
    },
    fonts: {major: 'Liberation Sans Narrow', minor: 'Liberation Sans'},
    type: {title: {bold: true, caps: true, lineSpacing: 88}, sizes: {title: 88, heading: 40, section: 72, mainPoint: 64}, bullet: {color: 'tx1'}},
    background: 'bg1',
    master: {deco: [circle(1772, 92, 28, 'tx1')]},
    layouts: {
      title: {
        hideMaster: true,
        frames: {title: [120, 250, 1500, 460], subtitle: [120, 760, 1200, 140]},
        deco: [rect(120, 196, 120, 14, 'tx1'), ring(1420, 520, 820, a('tx1', 40), 3), circle(1740, 120, 60, 'tx1')],
      },
      section: {background: 'bg2', deco: [rect(120, 268, 120, 14, 'tx1')]},
      bigNumber: {style: {numberColor: 'tx1'}},
      sectionDescription: {deco: f => [rect(...f.panel, 'bg2')]},
    },
  },
  {
    id: 'nightfall',
    name: 'Nightfall',
    dark: true,
    colors: {
      dk1: '#0A0E24', lt1: '#FFFFFF', dk2: '#161B3D', lt2: '#A9AFD6',
      accent1: '#8B7BFF', accent2: '#2BD4FF', accent3: '#FF6FB5', accent4: '#FFC857', accent5: '#4ADE80', accent6: '#FF8A4C',
      hlink: '#8EC5FF', folHlink: '#B9A8FF',
    },
    fonts: {major: 'Open Sans Semibold', minor: 'Open Sans'},
    type: {title: {spacing: -0.5}, sizes: {title: 64}},
    background: {linear: [[0, '#0A0E24'], [60, '#191444'], [100, '#2C1756']], angle: 45},
    master: {
      deco: [orb(1560, 330, 330, 'accent1', 60), orb(250, 860, 200, 'accent2', 36)],
    },
    layouts: {
      sectionDescription: {deco: f => [rect(...f.panel, a('bg2', 70))]},
    },
  },
  {
    id: 'atelier',
    name: 'Atelier',
    dark: false,
    colors: {
      dk1: '#2A231E', lt1: '#F1E9DD', dk2: '#7A6A5C', lt2: '#E6DACA',
      accent1: '#C1593A', accent2: '#6F8466', accent3: '#D9A441', accent4: '#4E6283', accent5: '#9C6B8E', accent6: '#8C7A68',
      hlink: '#9C4A2E', folHlink: '#6F8466',
    },
    fonts: {major: 'Liberation Serif', minor: 'Open Sans'},
    type: {title: {spacing: -0.5, lineSpacing: 95}, sizes: {title: 72, section: 60, heading: 44}},
    background: 'bg1',
    layouts: {
      title: {
        frames: {title: [120, 260, 1080, 420], subtitle: [120, 710, 980, 160]},
        deco: [
          {g: 'round2SameRect', x: 1330, y: 300, w: 470, h: 780, fill: 'accent1', adj: {adj1: 50000, adj2: 0}},
          circle(1230, 200, 180, 'accent3'),
          rule(1330, 1079, 470, 'accent1', 2),
        ],
      },
      section: {
        frames: {title: [120, 300, 1180, 360]},
        deco: [{g: 'round2SameRect', x: 1440, y: 440, w: 360, h: 640, fill: 'accent2', adj: {adj1: 50000, adj2: 0}}],
      },
      sectionDescription: {deco: f => [rect(...f.panel, 'bg2'), {g: 'round2SameRect', x: 120, y: 120, w: 90, h: 140, fill: 'accent1', adj: {adj1: 50000, adj2: 0}}]},
      ...only(['body', 'two', 'titleOnly'], {deco: [rect(120, 262, 64, 4, 'accent1')]}),
    },
  },
  {
    id: 'playground',
    name: 'Playground',
    dark: false,
    colors: {
      dk1: '#1D1D1B', lt1: '#FBF7EF', dk2: '#5E5A52', lt2: '#F1EADB',
      accent1: '#E9483A', accent2: '#2F5BDE', accent3: '#F4B32A', accent4: '#1D1D1B', accent5: '#2FA36B', accent6: '#F08BB0',
      hlink: '#2F5BDE', folHlink: '#6E4BD8',
    },
    fonts: {major: 'Open Sans Extrabold', minor: 'Open Sans'},
    type: {title: {spacing: -1, lineSpacing: 90}, sizes: {title: 72}},
    background: 'bg1',
    master: {deco: [circle(1772, 80, 34, 'accent1'), rect(1722, 80, 34, 34, 'accent2'), tri(1672, 80, 36, 34, 'accent3')]},
    layouts: {
      title: {
        hideMaster: true,
        frames: {title: [120, 300, 1060, 380], subtitle: [120, 720, 980, 160]},
        deco: [
          circle(1460, -300, 760, 'accent1'),
          circle(1300, 600, 300, 'accent2'),
          circle(1640, 780, 520, 'accent3'),
          tri(1260, 210, 140, 122, 'tx1'),
          circle(1680, 520, 56, 'tx1'),
        ],
      },
      section: {
        hideMaster: true,
        background: 'accent2',
        invert: true,
        deco: [circle(1500, 640, 720, 'accent3'), circle(1380, 520, 160, 'accent1')],
        frames: {title: [120, 300, 1240, 360]},
      },
      sectionDescription: {deco: f => [rect(...f.panel, 'bg2')]},
    },
  },
  {
    id: 'citrus',
    name: 'Citrus',
    dark: false,
    colors: {
      dk1: '#121212', lt1: '#FFD43B', dk2: '#4A3F12', lt2: '#FFFFFF',
      accent1: '#121212', accent2: '#FF5A36', accent3: '#2B59C3', accent4: '#13A35B', accent5: '#8E44AD', accent6: '#FFFFFF',
      hlink: '#2B59C3', folHlink: '#8E44AD',
    },
    fonts: {major: 'Open Sans Extrabold', minor: 'Open Sans'},
    type: {title: {spacing: -1.5, lineSpacing: 88}, sizes: {title: 80, section: 64}, bullet: {color: 'tx1'}},
    background: 'bg1',
    master: {deco: [rect(120, 52, 56, 10, 'tx1')]},
    layouts: {
      title: {
        hideMaster: true,
        frames: {title: [120, 220, 1640, 440], subtitle: [120, 740, 1300, 140]},
        deco: [rect(120, 686, 240, 20, 'tx1')],
      },
      section: {hideMaster: true, background: 'bg1', invert: true, deco: [rect(120, 686, 240, 20, 'tx1')], frames: {body: [120, 740, 1200, 150]}},
      bigNumber: {style: {numberColor: 'tx1'}},
      sectionDescription: {
        hideMaster: true,
        deco: f => [rect(...f.panel, 'tx1')],
        style: {title: {color: 'bg1'}, subtitle: {color: a('bg1', 80)}},
      },
    },
  },
  {
    id: 'moss',
    name: 'Moss',
    dark: true,
    colors: {
      dk1: '#18251F', lt1: '#F2ECDF', dk2: '#22332B', lt2: '#B9C6B6',
      accent1: '#A7C796', accent2: '#E5B567', accent3: '#D98C6A', accent4: '#8CB7C7', accent5: '#C9A8D6', accent6: '#F2ECDF',
      hlink: '#E5B567', folHlink: '#A7C796',
    },
    fonts: {major: 'Caladea', minor: 'Open Sans'},
    type: {title: {lineSpacing: 95}, sizes: {title: 68, section: 56}},
    background: 'bg1',
    master: {deco: [ring(1540, -420, 720, a('tx1', 22), 2)]},
    layouts: {
      title: {
        hideMaster: true,
        frames: {title: [120, 280, 1180, 400]},
        deco: [ring(1180, 140, 900, a('tx1', 24), 2), ring(1330, 290, 600, a('accent1', 60), 2), circle(1590, 550, 80, 'accent2')],
      },
      section: {background: 'bg2'},
      sectionDescription: {deco: f => [rect(...f.panel, 'bg2'), circle(120, 200, 40, 'accent2')]},
    },
  },
  {
    id: 'shards',
    name: 'Shards',
    dark: false,
    colors: {
      dk1: '#1E1E2A', lt1: '#FFFFFF', dk2: '#63637A', lt2: '#F3F3F8',
      accent1: '#5B45E8', accent2: '#00A99D', accent3: '#FF4D7E', accent4: '#FFB020', accent5: '#1E88E5', accent6: '#2E2E3A',
      hlink: '#5B45E8', folHlink: '#8C7BF0',
    },
    fonts: {major: 'Carlito', minor: 'Carlito'},
    type: {title: {bold: true, spacing: -0.5}, sizes: {title: 68}},
    background: 'bg1',
    master: {
      deco: [corner(1760, 960, 160, 120, 'accent1', {flipH: true}), corner(1840, 880, 80, 200, a('accent2', 85), {flipH: true})],
    },
    layouts: {
      title: {
        hideMaster: true,
        frames: {title: [120, 280, 1180, 400]},
        deco: [
          corner(1160, 520, 760, 560, 'accent1', {flipH: true}),
          corner(1540, 160, 380, 920, a('accent2', 88), {flipH: true}),
          tri(1300, 760, 360, 320, a('accent3', 92)),
          corner(1700, 0, 220, 380, 'accent4', {flipH: true, flipV: true}),
        ],
      },
      section: {
        hideMaster: true,
        background: 'accent1',
        invert: true,
        deco: [corner(1380, 600, 540, 480, a('bg1', 18), {flipH: true}), corner(1680, 300, 240, 780, a('accent3', 90), {flipH: true})],
      },
      sectionDescription: {hideMaster: true, deco: f => [rect(...f.panel, 'bg2'), corner(0, 880, 200, 200, 'accent1')]},
    },
  },
  {
    id: 'monolith',
    name: 'Monolith',
    dark: true,
    colors: {
      dk1: '#151515', lt1: '#F4F4F2', dk2: '#202020', lt2: '#8E8E8A',
      accent1: '#C8F23C', accent2: '#7DD3FC', accent3: '#F472B6', accent4: '#FBBF24', accent5: '#A78BFA', accent6: '#F4F4F2',
      hlink: '#C8F23C', folHlink: '#A3C93A',
    },
    fonts: {major: 'Open Sans Extrabold', minor: 'Open Sans'},
    type: {title: {caps: true, spacing: -0.5, lineSpacing: 88}, sizes: {title: 76, heading: 38, section: 60, bigNumber: 200, mainPoint: 52}},
    background: 'bg1',
    master: {deco: [rect(120, 1016, 14, 14, 'accent1')]},
    layouts: {
      title: {
        hideMaster: true,
        frames: {title: [120, 240, 1600, 440], subtitle: [160, 720, 1200, 160]},
        deco: [rect(120, 728, 8, 96, 'accent1'), rect(1772, 120, 28, 28, 'accent1')],
      },
      section: {deco: [rect(120, 260, 28, 28, 'accent1')]},
      sectionDescription: {deco: f => [rect(...f.panel, 'bg2'), rect(120, 220, 28, 28, 'accent1')]},
    },
  },
  {
    id: 'lagoon',
    name: 'Lagoon',
    dark: true,
    colors: {
      dk1: '#0B4F55', lt1: '#FFFFFF', dk2: '#0E5F66', lt2: '#B5E3E0',
      accent1: '#5EE6D0', accent2: '#FFD166', accent3: '#FF8C69', accent4: '#9BD8FF', accent5: '#C7B8FF', accent6: '#FFFFFF',
      hlink: '#9BD8FF', folHlink: '#C7B8FF',
    },
    fonts: {major: 'Carlito', minor: 'Carlito'},
    type: {title: {bold: true}, sizes: {title: 72}},
    background: {linear: [[0, '#0F6A72'], [100, '#0B4F55']], angle: 90},
    master: {deco: [wave(0, 960, 1920, 120, a('accent1', 16))]},
    layouts: {
      title: {
        hideMaster: true,
        frames: {title: [120, 220, 1500, 400], subtitle: [120, 650, 1200, 140]},
        deco: [wave(0, 760, 1920, 320, a('accent1', 28)), wave(0, 860, 1920, 220, a('tx1', 14), 1), circle(1660, 180, 120, a('accent2', 90))],
      },
      section: {deco: [wave(0, 840, 1920, 240, a('accent1', 24), 1)], hideMaster: true},
      sectionDescription: {deco: f => [rect(...f.panel, a('bg2', 80))]},
    },
  },
  {
    id: 'split',
    name: 'Split',
    dark: false,
    colors: {
      dk1: '#1F1A24', lt1: '#FFFFFF', dk2: '#6A6370', lt2: '#F4F1F6',
      accent1: '#3D2352', accent2: '#F2735A', accent3: '#F7B538', accent4: '#3FA796', accent5: '#5876D8', accent6: '#B65B9E',
      hlink: '#5876D8', folHlink: '#B65B9E',
    },
    fonts: {major: 'DejaVu Serif Condensed', minor: 'Open Sans'},
    type: {title: {bold: true, spacing: -0.5, lineSpacing: 95}, sizes: {title: 60, heading: 36}},
    background: 'bg1',
    master: {deco: [rect(0, 0, 24, 1080, 'accent1')]},
    layouts: {
      title: {
        hideMaster: true,
        frames: {title: [120, 240, 640, 460], subtitle: [120, 740, 640, 200]},
        style: {title: {color: 'bg1'}, subtitle: {color: a('bg1', 75)}},
        deco: [rect(0, 0, 880, 1080, 'accent1'), circle(1180, 300, 480, 'accent2'), circle(1560, 640, 200, 'accent3')],
      },
      section: {hideMaster: true, background: 'accent1', invert: true, deco: [circle(1520, 680, 300, 'accent2')]},
      sectionDescription: {hideMaster: true, deco: f => [rect(...f.panel, 'accent1')], style: {title: {color: 'bg1'}, subtitle: {color: a('bg1', 75)}}},
    },
  },
  {
    id: 'ember',
    name: 'Ember',
    dark: false,
    colors: {
      dk1: '#2B1A14', lt1: '#FFFFFF', dk2: '#7D5F55', lt2: '#FFF3EC',
      accent1: '#FF5A36', accent2: '#FF9F1C', accent3: '#E83F6F', accent4: '#2EC4B6', accent5: '#3A86FF', accent6: '#8338EC',
      hlink: '#E8462A', folHlink: '#B23A86',
    },
    fonts: {major: 'Open Sans Extrabold', minor: 'Open Sans'},
    type: {title: {spacing: -1, lineSpacing: 90}, sizes: {title: 72, section: 60}},
    background: 'bg1',
    master: {deco: [rect(0, 0, 1920, 12, {linear: [[0, 'accent3'], [50, 'accent1'], [100, 'accent2']], angle: 0})]},
    layouts: {
      ...only(['title', 'section', 'mainPoint', 'bigNumber'], EMBER_FEATURE),
      sectionDescription: {
        hideMaster: true,
        deco: f => [rect(...f.panel, EMBER_GLOW)],
        style: {title: {color: 'bg1'}, subtitle: {color: a('bg1', 85)}},
      },
    },
  },
  {
    id: 'schematic',
    name: 'Schematic',
    dark: true,
    colors: {
      dk1: '#0D2440', lt1: '#EAF2FB', dk2: '#12304F', lt2: '#8FB0D1',
      accent1: '#4FD1FF', accent2: '#FFCB47', accent3: '#FF7A90', accent4: '#7CE38B', accent5: '#B69CFF', accent6: '#EAF2FB',
      hlink: '#4FD1FF', folHlink: '#B69CFF',
    },
    fonts: {major: 'DejaVu Sans Mono', minor: 'Open Sans'},
    type: {title: {bold: true, spacing: -1, lineSpacing: 95}, sizes: {title: 56, heading: 36, section: 48, mainPoint: 46, bigNumber: 140, body: [22, 20, 18, 18, 18]}, bullet: {char: '›'}},
    background: 'bg1',
    master: {
      deco: [
        ...Array.from({length: 11}, (_, i) => rule(48 + (i + 1) * 152, 48, 0, a('tx2', 12), 1)).map(s => ({...s, w: 0, h: 984})),
        ...Array.from({length: 5}, (_, i) => rule(48, 48 + (i + 1) * 164, 1824, a('tx2', 12), 1)),
        {g: 'rect', x: 48, y: 48, w: 1824, h: 984, fill: 'none', line: {c: a('tx2', 45), w: 1.5}},
        rect(44, 44, 9, 9, 'accent1'), rect(1867, 44, 9, 9, 'accent1'), rect(44, 1027, 9, 9, 'accent1'), rect(1867, 1027, 9, 9, 'accent1'),
      ],
    },
    layouts: {
      sectionDescription: {deco: f => [rect(...f.panel, a('bg2', 85))]},
    },
  },
];
