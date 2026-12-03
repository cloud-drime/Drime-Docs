import {zip} from './zip.mjs';

export const SLIDE = {w: 1920, h: 1080};
const EMU = 6350;
const emu = px => Math.round(px * EMU);

const NS_A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const NS_P = 'http://schemas.openxmlformats.org/presentationml/2006/main';
const NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const NS_PKG = 'http://schemas.openxmlformats.org/package/2006/relationships';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const ROOT_NS = `xmlns:a="${NS_A}" xmlns:r="${NS_R}" xmlns:p="${NS_P}"`;

const escape = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const LAYOUTS = [
  {key: 'title', name: 'Title slide', type: 'title'},
  {key: 'body', name: 'Title and body', type: 'obj'},
  {key: 'section', name: 'Section header', type: 'secHead'},
  {key: 'two', name: 'Two columns', type: 'twoObj'},
  {key: 'titleOnly', name: 'Title only', type: 'titleOnly'},
  {key: 'oneColumn', name: 'One column text'},
  {key: 'mainPoint', name: 'Main point'},
  {key: 'sectionDescription', name: 'Section title and description'},
  {key: 'caption', name: 'Caption'},
  {key: 'bigNumber', name: 'Big number'},
  {key: 'blank', name: 'Blank', type: 'blank'},
];

const M = 120;
const CONTENT = SLIDE.w - 2 * M;
const HALF = SLIDE.w / 2;

function defaultFrames(align) {
  const centered = align === 'center';
  return {
    title: {
      title: centered ? [M + 80, 250, CONTENT - 160, 360] : [M, 300, 1500, 360],
      subtitle: centered ? [M + 200, 650, CONTENT - 400, 150] : [M, 690, 1300, 160],
    },
    body: {title: [M, 70, CONTENT, 170], body: [M, 290, CONTENT, 660]},
    section: {
      title: centered ? [M + 80, 280, CONTENT - 160, 340] : [M, 320, 1400, 340],
      body: centered ? [M + 200, 650, CONTENT - 400, 150] : [M, 690, 1200, 150],
    },
    two: {title: [M, 70, CONTENT, 170], left: [M, 290, 808, 660], right: [M + 872, 290, 808, 660]},
    titleOnly: {title: [M, 70, CONTENT, 170]},
    oneColumn: {title: [M, 100, 760, 320], body: [M, 460, 760, 500]},
    mainPoint: {title: centered ? [M + 80, 160, CONTENT - 160, 760] : [M, 160, 1500, 760]},
    sectionDescription: {
      panel: [0, 0, HALF, SLIDE.h],
      title: [M, 300, HALF - 2 * M, 320],
      subtitle: [M, 650, HALF - 2 * M, 200],
      body: [HALF + M, 160, HALF - 2 * M, 760],
    },
    caption: {body: [M, 890, CONTENT, 110]},
    bigNumber: {title: [M, 200, CONTENT, 440], body: [M, 680, 1300, 200]},
    footer: {date: [M, 1000, 420, 44], footer: [HALF - 400, 1000, 800, 44], number: [SLIDE.w - M - 240, 1000, 240, 44]},
  };
}

const DEFAULT_SIZES = {
  title: 60,
  subtitle: 24,
  heading: 40,
  section: 52,
  sectionBody: 24,
  body: [24, 20, 18, 18, 18],
  oneColumnTitle: 40,
  oneColumnBody: 22,
  mainPoint: 56,
  descriptionTitle: 44,
  description: 22,
  caption: 20,
  bigNumber: 160,
  bigNumberBody: 28,
  footer: 12,
};

function colour(spec) {
  if (spec == null) return '';
  const value = typeof spec === 'string' ? {c: spec} : spec;
  const mods = [];
  if (value.lumMod != null) mods.push(`<a:lumMod val="${value.lumMod * 1000}"/>`);
  if (value.lumOff != null) mods.push(`<a:lumOff val="${value.lumOff * 1000}"/>`);
  if (value.tint != null) mods.push(`<a:tint val="${value.tint * 1000}"/>`);
  if (value.shade != null) mods.push(`<a:shade val="${value.shade * 1000}"/>`);
  if (value.alpha != null) mods.push(`<a:alpha val="${value.alpha * 1000}"/>`);
  const inner = mods.join('');
  if (value.c.startsWith('#')) return `<a:srgbClr val="${value.c.slice(1).toUpperCase()}">${inner}</a:srgbClr>`;
  return `<a:schemeClr val="${value.c}">${inner}</a:schemeClr>`;
}

function stops(list) {
  return `<a:gsLst>${list.map(([pos, spec]) => `<a:gs pos="${Math.round(pos * 1000)}">${colour(spec)}</a:gs>`).join('')}</a:gsLst>`;
}

function fill(spec) {
  if (spec == null || spec === 'none') return '<a:noFill/>';
  if (spec.linear) {
    return `<a:gradFill rotWithShape="1">${stops(spec.linear)}<a:lin ang="${Math.round((spec.angle ?? 90) * 60000)}" scaled="0"/></a:gradFill>`;
  }
  if (spec.radial) {
    const [cx, cy] = spec.center ?? [50, 50];
    const l = cx * 1000;
    const t = cy * 1000;
    return `<a:gradFill rotWithShape="1">${stops(spec.radial)}<a:path path="circle"><a:fillToRect l="${l}" t="${t}" r="${100000 - l}" b="${100000 - t}"/></a:path></a:gradFill>`;
  }
  return `<a:solidFill>${colour(spec)}</a:solidFill>`;
}

function line(spec) {
  if (!spec) return '<a:ln><a:noFill/></a:ln>';
  const dash = spec.dash ? `<a:prstDash val="${spec.dash}"/>` : '';
  return `<a:ln w="${emu(spec.w ?? 2)}" cap="${spec.cap ?? 'flat'}">${fill(spec.c)}${dash}</a:ln>`;
}

function xfrm(rect, extra = {}) {
  const [x, y, w, h] = rect;
  const attrs = [
    extra.rot ? `rot="${Math.round(extra.rot * 60000)}"` : '',
    extra.flipH ? 'flipH="1"' : '',
    extra.flipV ? 'flipV="1"' : '',
  ].filter(Boolean);
  return `<a:xfrm${attrs.length ? ' ' + attrs.join(' ') : ''}><a:off x="${emu(x)}" y="${emu(y)}"/><a:ext cx="${emu(w)}" cy="${emu(h)}"/></a:xfrm>`;
}

const overflows = shape => shape.x < 0 || shape.y < 0 || shape.x + shape.w > SLIDE.w || shape.y + shape.h > SLIDE.h;
const inside = ([x, y]) => x >= 0 && y >= 0 && x <= SLIDE.w && y <= SLIDE.h;

function clipPolygon(points) {
  const edges = [
    [p => p[0] >= 0, (a, b) => [0, a[1] + ((b[1] - a[1]) * (0 - a[0])) / (b[0] - a[0])]],
    [p => p[0] <= SLIDE.w, (a, b) => [SLIDE.w, a[1] + ((b[1] - a[1]) * (SLIDE.w - a[0])) / (b[0] - a[0])]],
    [p => p[1] >= 0, (a, b) => [a[0] + ((b[0] - a[0]) * (0 - a[1])) / (b[1] - a[1]), 0]],
    [p => p[1] <= SLIDE.h, (a, b) => [a[0] + ((b[0] - a[0]) * (SLIDE.h - a[1])) / (b[1] - a[1]), SLIDE.h]],
  ];
  return edges.reduce((list, [keep, cross]) => {
    const out = [];
    list.forEach((current, i) => {
      const previous = list[(i + list.length - 1) % list.length];
      if (keep(current)) {
        if (!keep(previous)) out.push(cross(previous, current));
        out.push(current);
      } else if (keep(previous)) {
        out.push(cross(previous, current));
      }
    });
    return out;
  }, points);
}

function clippedEllipse(shape) {
  const steps = 192;
  const points = Array.from({length: steps}, (_, i) => {
    const t = (i / steps) * 2 * Math.PI;
    return [shape.x + shape.w / 2 + (shape.w / 2) * Math.cos(t), shape.y + shape.h / 2 + (shape.h / 2) * Math.sin(t)];
  });
  const local = ([x, y]) => [(x - shape.x) * 10, (y - shape.y) * 10];
  const size = {w: Math.round(shape.w * 10), h: Math.round(shape.h * 10)};
  if (shape.fill && shape.fill !== 'none') {
    const polygon = clipPolygon(points).map(local);
    return {...size, d: [['M', ...polygon[0]], ...polygon.slice(1).map(p => ['L', ...p]), ['Z']]};
  }
  const edge = (from, to) => {
    let [a, b] = [0, 1];
    for (let k = 0; k < 24; k++) {
      const mid = (a + b) / 2;
      inside([from[0] + (to[0] - from[0]) * mid, from[1] + (to[1] - from[1]) * mid]) === inside(from) ? (a = mid) : (b = mid);
    }
    return [from[0] + (to[0] - from[0]) * b, from[1] + (to[1] - from[1]) * b];
  };
  const start = points.findIndex(p => !inside(p));
  const d = [];
  for (let i = 1; i <= steps; i++) {
    const previous = points[(start + i - 1) % steps];
    const point = points[(start + i) % steps];
    if (inside(point) && !inside(previous)) d.push(['M', ...local(edge(previous, point))], ['L', ...local(point)]);
    else if (inside(point)) d.push(['L', ...local(point)]);
    else if (inside(previous)) d.push(['L', ...local(edge(previous, point))]);
  }
  return {...size, d, stroke: true};
}

function geometry(shape) {
  if (shape.g === 'ellipse' && overflows(shape)) return geometry({path: clippedEllipse(shape)});
  if (shape.path) {
    const {w, h, d} = shape.path;
    const commands = d
      .map(([op, ...p]) => {
        const pt = (x, y) => `<a:pt x="${Math.round(x)}" y="${Math.round(y)}"/>`;
        if (op === 'M') return `<a:moveTo>${pt(p[0], p[1])}</a:moveTo>`;
        if (op === 'L') return `<a:lnTo>${pt(p[0], p[1])}</a:lnTo>`;
        if (op === 'C') return `<a:cubicBezTo>${pt(p[0], p[1])}${pt(p[2], p[3])}${pt(p[4], p[5])}</a:cubicBezTo>`;
        return '<a:close/>';
      })
      .join('');
    const open = shape.path.stroke ? ' fill="none"' : '';
    return `<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/><a:pathLst><a:path w="${w}" h="${h}"${open}>${commands}</a:path></a:pathLst></a:custGeom>`;
  }
  const adjust = Object.entries(shape.adj ?? {})
    .map(([name, value]) => `<a:gd name="${name}" fmla="val ${Math.round(value)}"/>`)
    .join('');
  return `<a:prstGeom prst="${shape.g ?? 'rect'}"><a:avLst>${adjust}</a:avLst></a:prstGeom>`;
}

class Ids {
  constructor() {
    this.next = 2;
  }
  take() {
    return this.next++;
  }
}

function decoShape(shape, ids) {
  const id = ids.take();
  const kind = shape.line && !shape.g && !shape.path ? 'line' : null;
  const geom = kind === 'line' ? '<a:prstGeom prst="line"><a:avLst/></a:prstGeom>' : geometry(shape);
  const fillXml = kind === 'line' ? '<a:noFill/>' : fill(shape.fill);
  return (
    `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Decoration ${id}"/><p:cNvSpPr/><p:nvPr userDrawn="1"/></p:nvSpPr>` +
    `<p:spPr>${xfrm([shape.x, shape.y, shape.w, shape.h], shape)}${geom}${fillXml}${line(shape.line)}</p:spPr>` +
    `<p:txBody><a:bodyPr rtlCol="0" anchor="ctr"/><a:lstStyle/><a:p><a:endParaRPr lang="en-US"/></a:p></p:txBody></p:sp>`
  );
}

function runProps(style, tag = 'a:defRPr', extra = '') {
  const attrs = [];
  if (style.size) attrs.push(`sz="${Math.round(style.size * 100)}"`);
  if (style.bold != null) attrs.push(`b="${style.bold ? 1 : 0}"`);
  if (style.italic != null) attrs.push(`i="${style.italic ? 1 : 0}"`);
  if (style.caps) attrs.push('cap="all"');
  if (style.spacing != null) attrs.push(`spc="${Math.round(style.spacing * 100)}"`);
  attrs.push('kern="1200"');
  const color = style.color ? `<a:solidFill>${colour(style.color)}</a:solidFill>` : '';
  const font = style.font
    ? `<a:latin typeface="${escape(style.font === 'major' ? '+mj-lt' : style.font === 'minor' ? '+mn-lt' : style.font)}"/>` +
      `<a:ea typeface="${style.font === 'major' ? '+mj-ea' : '+mn-ea'}"/><a:cs typeface="${style.font === 'major' ? '+mj-cs' : '+mn-cs'}"/>`
    : '';
  return `<${tag} ${attrs.join(' ')}>${color}${font}${extra}</${tag}>`;
}

function paragraphProps(level, style) {
  const attrs = [];
  if (style.align) attrs.push(`algn="${style.align}"`);
  if (style.marL != null) attrs.push(`marL="${emu(style.marL)}"`);
  if (style.indent != null) attrs.push(`indent="${emu(style.indent)}"`);
  attrs.push('rtl="0"', 'eaLnBrk="1"', 'latinLnBrk="0"', 'hangingPunct="1"');
  const parts = [];
  if (style.lineSpacing) parts.push(`<a:lnSpc><a:spcPct val="${style.lineSpacing * 1000}"/></a:lnSpc>`);
  if (style.before != null) parts.push(`<a:spcBef><a:spcPts val="${style.before * 100}"/></a:spcBef>`);
  if (style.after != null) parts.push(`<a:spcAft><a:spcPts val="${style.after * 100}"/></a:spcAft>`);
  if (style.bullet) {
    parts.push(style.bullet.color ? `<a:buClr>${colour(style.bullet.color)}</a:buClr>` : '');
    parts.push(`<a:buSzPct val="${(style.bullet.size ?? 100) * 1000}"/><a:buFontTx/>`);
    parts.push(`<a:buChar char="${escape(style.bullet.char)}"/>`);
  } else if (style.bullet === false) {
    parts.push('<a:buNone/>');
  }
  return `<a:lvl${level}pPr ${attrs.join(' ')}>${parts.join('')}${runProps(style)}</a:lvl${level}pPr>`;
}

function listStyle(levels) {
  return levels.map((style, i) => (style ? paragraphProps(i + 1, style) : '')).join('');
}

function bodyPr(anchor = 't', options = {}) {
  const inset = options.inset ?? 0;
  const autofit = options.autofit === false ? '' : '<a:normAutofit/>';
  return `<a:bodyPr vert="horz" lIns="${emu(inset)}" tIns="${emu(inset)}" rIns="${emu(inset)}" bIns="${emu(inset)}" rtlCol="0" anchor="${anchor}">${autofit}</a:bodyPr>`;
}

const PROMPTS = {
  ctrTitle: 'Click to add title',
  subTitle: 'Click to add subtitle',
  title: 'Click to add title',
  body: 'Click to add text',
  obj: 'Click to add text',
};

function placeholder(ph, ids) {
  const id = ids.take();
  const attrs = [];
  if (ph.type && ph.type !== 'obj') attrs.push(`type="${ph.type}"`);
  if (ph.sz) attrs.push(`sz="${ph.sz}"`);
  if (ph.idx != null) attrs.push(`idx="${ph.idx}"`);
  if (ph.prompt) attrs.push('hasCustomPrompt="1"');
  const name = ph.name ?? `${ph.type ?? 'Content'} ${id}`;
  const spPr = ph.rect ? `<p:spPr>${xfrm(ph.rect)}</p:spPr>` : '<p:spPr/>';
  const levels = ph.levels ? `<a:lstStyle>${listStyle(ph.levels)}</a:lstStyle>` : '<a:lstStyle/>';
  const body = ph.anchor || ph.inset != null ? bodyPr(ph.anchor, ph) : '<a:bodyPr/>';
  let paragraphs;
  if (ph.text != null) {
    paragraphs = []
      .concat(ph.text)
      .map(item => {
        const {text, level = 0} = typeof item === 'string' ? {text: item} : item;
        const lvl = level ? ` lvl="${level}"` : '';
        return `<a:p><a:pPr${lvl}/><a:r><a:rPr lang="en-US" dirty="0"/><a:t>${escape(text)}</a:t></a:r></a:p>`;
      })
      .join('');
  } else if (ph.type === 'sldNum') {
    paragraphs = '<a:p><a:fld id="{B6F15528-21DE-4FAA-801E-634DDDAF4B2B}" type="slidenum"><a:rPr lang="en-US"/><a:t>‹#›</a:t></a:fld><a:endParaRPr lang="en-US"/></a:p>';
  } else if (ph.empty) {
    paragraphs = '<a:p><a:endParaRPr lang="en-US" dirty="0"/></a:p>';
  } else {
    const prompt = ph.prompt ?? PROMPTS[ph.type ?? 'obj'] ?? '';
    paragraphs = prompt
      ? `<a:p><a:r><a:rPr lang="en-US"/><a:t>${escape(prompt)}</a:t></a:r></a:p>`
      : '<a:p><a:endParaRPr lang="en-US"/></a:p>';
  }
  return (
    `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${escape(name)}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr>` +
    `<p:nvPr><p:ph ${attrs.join(' ')}/></p:nvPr></p:nvSpPr>${spPr}` +
    `<p:txBody>${body}${levels}${paragraphs}</p:txBody></p:sp>`
  );
}

function spTree(content) {
  return (
    '<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>' +
    '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>' +
    content +
    '</p:spTree>'
  );
}

const background = spec => (spec ? `<p:bg><p:bgPr>${fill(spec)}<a:effectLst/></p:bgPr></p:bg>` : '');

const LIGHT_MAP = {bg1: 'lt1', tx1: 'dk1', bg2: 'lt2', tx2: 'dk2'};
const DARK_MAP = {bg1: 'dk1', tx1: 'lt1', bg2: 'dk2', tx2: 'lt2'};

function colourMap(dark) {
  const map = dark ? DARK_MAP : LIGHT_MAP;
  return (
    `bg1="${map.bg1}" tx1="${map.tx1}" bg2="${map.bg2}" tx2="${map.tx2}" accent1="accent1" accent2="accent2" accent3="accent3" ` +
    'accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"'
  );
}

export function themeXml(theme) {
  const c = theme.colors;
  const slot = (name, value) => `<a:${name}><a:srgbClr val="${value.slice(1).toUpperCase()}"/></a:${name}>`;
  const font = family => `<a:latin typeface="${escape(family)}"/><a:ea typeface=""/><a:cs typeface=""/>`;
  const lineStyle = w => `<a:ln w="${w}" cap="flat" cmpd="sng" algn="ctr"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:prstDash val="solid"/><a:miter lim="800000"/></a:ln>`;
  return (
    HEAD +
    `<a:theme xmlns:a="${NS_A}" name="${escape(theme.name)}"><a:themeElements>` +
    `<a:clrScheme name="${escape(theme.name)}">` +
    ['dk1', 'lt1', 'dk2', 'lt2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink']
      .map(name => slot(name, c[name]))
      .join('') +
    '</a:clrScheme>' +
    `<a:fontScheme name="${escape(theme.name)}"><a:majorFont>${font(theme.fonts.major)}</a:majorFont><a:minorFont>${font(theme.fonts.minor)}</a:minorFont></a:fontScheme>` +
    `<a:fmtScheme name="${escape(theme.name)}">` +
    '<a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill>' +
    '<a:gradFill rotWithShape="1"><a:gsLst><a:gs pos="0"><a:schemeClr val="phClr"><a:tint val="80000"/></a:schemeClr></a:gs><a:gs pos="100000"><a:schemeClr val="phClr"/></a:gs></a:gsLst><a:lin ang="5400000" scaled="0"/></a:gradFill>' +
    '<a:solidFill><a:schemeClr val="phClr"><a:shade val="90000"/></a:schemeClr></a:solidFill></a:fillStyleLst>' +
    `<a:lnStyleLst>${lineStyle(9525)}${lineStyle(12700)}${lineStyle(19050)}</a:lnStyleLst>` +
    '<a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>' +
    '<a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"><a:tint val="95000"/></a:schemeClr></a:solidFill>' +
    '<a:gradFill rotWithShape="1"><a:gsLst><a:gs pos="0"><a:schemeClr val="phClr"><a:tint val="95000"/></a:schemeClr></a:gs><a:gs pos="100000"><a:schemeClr val="phClr"><a:shade val="95000"/></a:schemeClr></a:gs></a:gsLst><a:lin ang="5400000" scaled="0"/></a:gradFill></a:bgFillStyleLst>' +
    '</a:fmtScheme></a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>'
  );
}

function resolveType(theme) {
  const t = theme.type ?? {};
  const sizes = {...DEFAULT_SIZES, ...(t.sizes ?? {})};
  const title = {font: 'major', color: 'tx1', bold: false, lineSpacing: 92, ...(t.title ?? {})};
  const body = {font: 'minor', color: 'tx1', lineSpacing: 120, ...(t.body ?? {})};
  const muted = t.muted ?? 'tx2';
  const bullet = t.bullet === false ? false : {char: '•', color: 'accent1', ...(t.bullet ?? {})};
  const accent = t.accent ?? 'accent1';
  return {sizes, title, body, muted, bullet, accent};
}

function bodyLevels(type, base = {}) {
  const {sizes, body, bullet} = type;
  const indents = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  return indents.map(i => {
    const size = sizes.body[Math.min(i, sizes.body.length - 1)];
    const step = 40;
    const hang = bullet ? 36 : 0;
    const levelBullet = bullet ? {...bullet, char: i === 0 ? bullet.char : i === 1 ? '–' : '·'} : false;
    return {
      ...body,
      size,
      marL: (bullet ? hang : 0) + i * step,
      indent: bullet ? -hang : 0,
      before: i === 0 ? 12 : 6,
      bullet: levelBullet,
      ...base,
    };
  });
}

function masterXml(theme) {
  const type = resolveType(theme);
  const frames = defaultFrames(theme.align);
  const ids = new Ids();
  const deco = (theme.master?.deco ?? []).map(shape => decoShape(shape, ids)).join('');
  const footer = frames.footer;
  const small = {size: type.sizes.footer, color: type.muted, font: 'minor'};
  const content =
    deco +
    placeholder({type: 'title', rect: frames.body.title, anchor: 'b', name: 'Title'}, ids) +
    placeholder({type: 'body', idx: 1, rect: frames.body.body, anchor: 't', name: 'Text', prompt: 'Click to add text'}, ids) +
    placeholder({type: 'dt', sz: 'half', idx: 2, rect: footer.date, anchor: 'ctr', name: 'Date', levels: [{...small, align: 'l'}], empty: true}, ids) +
    placeholder({type: 'ftr', sz: 'quarter', idx: 3, rect: footer.footer, anchor: 'ctr', name: 'Footer', levels: [{...small, align: 'ctr'}], empty: true}, ids) +
    placeholder({type: 'sldNum', sz: 'quarter', idx: 4, rect: footer.number, anchor: 'ctr', name: 'Slide number', levels: [{...small, align: 'r'}]}, ids);
  const titleStyle = listStyle([
    {...type.title, size: type.sizes.heading, align: 'l', before: 0, bullet: false},
    ...Array(8).fill({...type.title, size: type.sizes.heading, align: 'l'}),
  ]);
  const bodyStyle = listStyle(bodyLevels(type));
  const other = listStyle(
    Array.from({length: 9}, (_, i) => ({font: 'minor', color: 'tx1', size: 18, marL: i * 36, align: 'l'})),
  );
  const layoutIds = LAYOUTS.map((_, i) => `<p:sldLayoutId id="${2147483649 + i}" r:id="rId${i + 1}"/>`).join('');
  return (
    HEAD +
    `<p:sldMaster ${ROOT_NS}><p:cSld>${background(theme.background)}${spTree(content)}</p:cSld>` +
    `<p:clrMap ${colourMap(theme.dark)}/>` +
    `<p:sldLayoutIdLst>${layoutIds}</p:sldLayoutIdLst>` +
    `<p:txStyles><p:titleStyle>${titleStyle}</p:titleStyle><p:bodyStyle>${bodyStyle}</p:bodyStyle><p:otherStyle><a:defPPr><a:defRPr lang="en-US"/></a:defPPr>${other}</p:otherStyle></p:txStyles>` +
    '</p:sldMaster>'
  );
}

function layoutPlaceholders(key, theme) {
  const type = resolveType(theme);
  const base = defaultFrames(theme.align);
  const custom = theme.layouts?.[key]?.frames ?? {};
  const f = {...base[key], ...custom};
  const {sizes, title, muted, accent} = type;
  const centered = theme.align === 'center';
  const titleAlign = centered ? 'ctr' : 'l';
  const own = theme.layouts?.[key]?.style ?? {};
  const t = (extra = {}) => [{...title, bullet: false, marL: 0, indent: 0, ...extra, ...(own.title ?? {})}];
  const sub = (extra = {}) => [{font: 'minor', color: muted, bullet: false, lineSpacing: 120, before: 0, marL: 0, indent: 0, ...extra, ...(own.subtitle ?? {})}];
  const bodyNoBullet = (size, extra = {}) => [{font: 'minor', color: 'tx1', bullet: false, lineSpacing: 125, before: 0, size, marL: 0, indent: 0, ...extra, ...(own.body ?? {})}];
  const list = [];
  const add = ph => list.push(ph);
  switch (key) {
    case 'title':
      add({type: 'ctrTitle', rect: f.title, anchor: 'b', levels: t({size: sizes.title, align: own.titleAlign ?? titleAlign})});
      add({type: 'subTitle', idx: 1, rect: f.subtitle, anchor: 't', levels: sub({size: sizes.subtitle, align: own.titleAlign ?? titleAlign})});
      break;
    case 'body':
      add({type: 'title', rect: f.title, anchor: 'b'});
      add({idx: 1, rect: f.body, anchor: 't'});
      break;
    case 'section':
      add({type: 'title', rect: f.title, anchor: 'b', levels: t({size: sizes.section, align: own.titleAlign ?? titleAlign})});
      add({type: 'body', idx: 1, rect: f.body, anchor: 't', levels: sub({size: sizes.sectionBody, align: own.titleAlign ?? titleAlign})});
      break;
    case 'two':
      add({type: 'title', rect: f.title, anchor: 'b'});
      add({sz: 'half', idx: 1, rect: f.left, anchor: 't'});
      add({sz: 'half', idx: 2, rect: f.right, anchor: 't'});
      break;
    case 'titleOnly':
      add({type: 'title', rect: f.title, anchor: 'b'});
      break;
    case 'oneColumn':
      add({type: 'title', rect: f.title, anchor: 'b', levels: t({size: sizes.oneColumnTitle, align: 'l'})});
      add({type: 'body', idx: 1, rect: f.body, anchor: 't', levels: bodyLevels(type, {size: sizes.oneColumnBody})});
      break;
    case 'mainPoint':
      add({type: 'title', rect: f.title, anchor: 'ctr', levels: t({size: sizes.mainPoint, align: own.titleAlign ?? titleAlign, lineSpacing: 100})});
      break;
    case 'sectionDescription':
      add({type: 'title', rect: f.title, anchor: 'b', levels: t({size: sizes.descriptionTitle, align: 'l'})});
      add({type: 'body', idx: 1, rect: f.subtitle, anchor: 't', levels: sub({size: sizes.description, align: 'l'}), prompt: 'Click to add text'});
      add({type: 'body', idx: 2, rect: f.body, anchor: 'ctr', levels: bodyNoBullet(sizes.body[0]), prompt: 'Click to add text'});
      break;
    case 'caption':
      add({type: 'body', sz: 'half', idx: 1, rect: f.body, anchor: 't', levels: bodyNoBullet(sizes.caption), prompt: 'Click to add caption'});
      break;
    case 'bigNumber':
      add({
        type: 'title',
        rect: f.title,
        anchor: 'b',
        levels: t({size: sizes.bigNumber, color: own.numberColor ?? accent, lineSpacing: 85, align: own.titleAlign ?? titleAlign}),
        prompt: 'xx%',
      });
      add({type: 'body', idx: 1, rect: f.body, anchor: 't', levels: sub({size: sizes.bigNumberBody, align: own.titleAlign ?? titleAlign}), prompt: 'Click to add text'});
      break;
  }
  return {list, frames: f};
}

function footerPlaceholders(ids) {
  return (
    placeholder({type: 'dt', sz: 'half', idx: 10, name: 'Date', empty: true}, ids) +
    placeholder({type: 'ftr', sz: 'quarter', idx: 11, name: 'Footer', empty: true}, ids) +
    placeholder({type: 'sldNum', sz: 'quarter', idx: 12, name: 'Slide number', empty: true}, ids)
  );
}

function layoutXml(layout, theme) {
  const spec = theme.layouts?.[layout.key] ?? {};
  const ids = new Ids();
  const {list, frames} = layoutPlaceholders(layout.key, theme);
  const deco = (typeof spec.deco === 'function' ? spec.deco(frames) : spec.deco ?? []).map(shape => decoShape(shape, ids)).join('');
  const phs = list.map(ph => placeholder(ph, ids)).join('');
  const attrs = [`preserve="1"`, `userDrawn="1"`, `matchingName="${escape(layout.name)}"`];
  if (layout.type) attrs.push(`type="${layout.type}"`);
  if (spec.hideMaster) attrs.push('showMasterSp="0"');
  const invert = spec.invert != null ? spec.invert : false;
  const mapping = invert
    ? `<p:clrMapOvr><a:overrideClrMapping ${colourMap(!theme.dark)}/></p:clrMapOvr>`
    : '<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>';
  return (
    HEAD +
    `<p:sldLayout ${ROOT_NS} ${attrs.join(' ')}><p:cSld name="${escape(layout.name)}">${background(spec.background)}` +
    `${spTree(deco + phs + footerPlaceholders(ids))}</p:cSld>${mapping}</p:sldLayout>`
  );
}

const PH_FOR_SLIDE = {
  title: [{type: 'ctrTitle', key: 'title'}, {type: 'subTitle', idx: 1, key: 'subtitle'}],
  body: [{type: 'title', key: 'title'}, {idx: 1, key: 'body'}],
  section: [{type: 'title', key: 'title'}, {type: 'body', idx: 1, key: 'body'}],
  two: [{type: 'title', key: 'title'}, {sz: 'half', idx: 1, key: 'left'}, {sz: 'half', idx: 2, key: 'right'}],
  titleOnly: [{type: 'title', key: 'title'}],
  oneColumn: [{type: 'title', key: 'title'}, {type: 'body', idx: 1, key: 'body'}],
  mainPoint: [{type: 'title', key: 'title'}],
  sectionDescription: [{type: 'title', key: 'title'}, {type: 'body', idx: 1, key: 'subtitle'}, {type: 'body', idx: 2, key: 'body'}],
  caption: [{type: 'body', sz: 'half', idx: 1, key: 'body'}],
  bigNumber: [{type: 'title', key: 'title'}, {type: 'body', idx: 1, key: 'body'}],
  blank: [],
};

function slideXml(slide) {
  const ids = new Ids();
  const shapes = PH_FOR_SLIDE[slide.layout]
    .map(ph => {
      const text = slide.content?.[ph.key];
      return placeholder({...ph, name: ph.key, text: text == null ? undefined : text, empty: text == null}, ids);
    })
    .join('');
  return HEAD + `<p:sld ${ROOT_NS}><p:cSld>${spTree(shapes)}</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
}

function rels(list) {
  return (
    HEAD +
    `<Relationships xmlns="${NS_PKG}">` +
    list.map(([id, type, target]) => `<Relationship Id="${id}" Type="${type.includes('/') ? type : `${REL}/${type}`}" Target="${target}"/>`).join('') +
    '</Relationships>'
  );
}

function presentationXml(slideCount) {
  const slides = Array.from({length: slideCount}, (_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`).join('');
  const levels = Array.from(
    {length: 9},
    (_, i) =>
      `<a:lvl${i + 1}pPr marL="${emu(i * 36)}" algn="l" defTabSz="914400" rtl="0" eaLnBrk="1" latinLnBrk="0" hangingPunct="1"><a:defRPr sz="1800" kern="1200"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="+mn-lt"/><a:ea typeface="+mn-ea"/><a:cs typeface="+mn-cs"/></a:defRPr></a:lvl${i + 1}pPr>`,
  ).join('');
  return (
    HEAD +
    `<p:presentation ${ROOT_NS} saveSubsetFonts="1">` +
    '<p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>' +
    (slides ? `<p:sldIdLst>${slides}</p:sldIdLst>` : '') +
    '<p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/>' +
    `<p:defaultTextStyle><a:defPPr><a:defRPr lang="en-US"/></a:defPPr>${levels}</p:defaultTextStyle>` +
    '</p:presentation>'
  );
}

const CT = 'application/vnd.openxmlformats-officedocument';

function contentTypes(slideCount) {
  const overrides = [
    ['/ppt/presentation.xml', `${CT}.presentationml.presentation.main+xml`],
    ['/ppt/slideMasters/slideMaster1.xml', `${CT}.presentationml.slideMaster+xml`],
    ...LAYOUTS.map((_, i) => [`/ppt/slideLayouts/slideLayout${i + 1}.xml`, `${CT}.presentationml.slideLayout+xml`]),
    ...Array.from({length: slideCount}, (_, i) => [`/ppt/slides/slide${i + 1}.xml`, `${CT}.presentationml.slide+xml`]),
    ['/ppt/theme/theme1.xml', `${CT}.theme+xml`],
    ['/ppt/presProps.xml', `${CT}.presentationml.presProps+xml`],
    ['/ppt/viewProps.xml', `${CT}.presentationml.viewProps+xml`],
    ['/ppt/tableStyles.xml', `${CT}.presentationml.tableStyles+xml`],
    ['/docProps/core.xml', 'application/vnd.openxmlformats-package.core-properties+xml'],
    ['/docProps/app.xml', `${CT}.extended-properties+xml`],
  ];
  return (
    HEAD +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    overrides.map(([part, type]) => `<Override PartName="${part}" ContentType="${type}"/>`).join('') +
    '</Types>'
  );
}

export function buildPptx(theme, slides = []) {
  const files = [];
  files.push(['[Content_Types].xml', contentTypes(slides.length)]);
  files.push([
    '_rels/.rels',
    rels([
      ['rId1', 'officeDocument', 'ppt/presentation.xml'],
      ['rId2', 'http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties', 'docProps/core.xml'],
      ['rId3', 'extended-properties', 'docProps/app.xml'],
    ]),
  ]);
  files.push([
    'docProps/app.xml',
    HEAD +
      '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Drime Docs</Application>' +
      `<Slides>${slides.length}</Slides><PresentationFormat>On-screen Show (16:9)</PresentationFormat></Properties>`,
  ]);
  files.push([
    'docProps/core.xml',
    HEAD +
      '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/">' +
      `<dc:title>${escape(slides.length ? '' : theme.name)}</dc:title></cp:coreProperties>`,
  ]);
  files.push(['ppt/presentation.xml', presentationXml(slides.length)]);
  const count = slides.length;
  files.push([
    'ppt/_rels/presentation.xml.rels',
    rels([
      ['rId1', 'slideMaster', 'slideMasters/slideMaster1.xml'],
      ...slides.map((_, i) => [`rId${i + 2}`, 'slide', `slides/slide${i + 1}.xml`]),
      [`rId${count + 2}`, 'presProps', 'presProps.xml'],
      [`rId${count + 3}`, 'viewProps', 'viewProps.xml'],
      [`rId${count + 4}`, 'theme', 'theme/theme1.xml'],
      [`rId${count + 5}`, 'tableStyles', 'tableStyles.xml'],
    ]),
  ]);
  files.push(['ppt/presProps.xml', HEAD + `<p:presentationPr ${ROOT_NS}/>`]);
  files.push([
    'ppt/viewProps.xml',
    HEAD + `<p:viewPr ${ROOT_NS}><p:normalViewPr><p:restoredLeft sz="15620"/><p:restoredTop sz="94660"/></p:normalViewPr><p:gridSpacing cx="76200" cy="76200"/></p:viewPr>`,
  ]);
  files.push([
    'ppt/tableStyles.xml',
    HEAD + `<a:tblStyleLst xmlns:a="${NS_A}" def="{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}"/>`,
  ]);
  files.push(['ppt/theme/theme1.xml', themeXml(theme)]);
  files.push(['ppt/slideMasters/slideMaster1.xml', masterXml(theme)]);
  files.push([
    'ppt/slideMasters/_rels/slideMaster1.xml.rels',
    rels([
      ...LAYOUTS.map((_, i) => [`rId${i + 1}`, 'slideLayout', `../slideLayouts/slideLayout${i + 1}.xml`]),
      [`rId${LAYOUTS.length + 1}`, 'theme', '../theme/theme1.xml'],
    ]),
  ]);
  LAYOUTS.forEach((layout, i) => {
    files.push([`ppt/slideLayouts/slideLayout${i + 1}.xml`, layoutXml(layout, theme)]);
    files.push([`ppt/slideLayouts/_rels/slideLayout${i + 1}.xml.rels`, rels([['rId1', 'slideMaster', '../slideMasters/slideMaster1.xml']])]);
  });
  slides.forEach((slide, i) => {
    const layoutIndex = LAYOUTS.findIndex(l => l.key === slide.layout) + 1;
    files.push([`ppt/slides/slide${i + 1}.xml`, slideXml(slide)]);
    files.push([`ppt/slides/_rels/slide${i + 1}.xml.rels`, rels([['rId1', 'slideLayout', `../slideLayouts/slideLayout${layoutIndex}.xml`]])]);
  });
  return zip(files);
}
