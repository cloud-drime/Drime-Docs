/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: the pageless layout of
 * the document editor and the pages the view hides (collapsed headings,
 * document tabs), without changing the document.
 *
 * This program is a free software product. You can redistribute it and/or
 * modify it under the terms of the GNU Affero General Public License (AGPL)
 * version 3 as published by the Free Software Foundation, together with the
 * additional terms provided in the LICENSE file. It is distributed WITHOUT
 * ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or
 * FITNESS FOR A PARTICULAR PURPOSE. See the NOTICE file.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
(function () {
  'use strict';

  var host = window.DocsBridge;
  if (!host) return;
  var api = host.api;
  var emit = host.emit;

  var PROPERTY = 'Page format';
  var PAGELESS = 'pageless';
  var PAGES = 'pages';
  var WIDTHS = {narrow: 1, medium: 1.3, wide: 1.6};
  var SIDE = 12.7;
  var TOP = 16;
  var BOTTOM = 16;
  var BREAK_LINE = 0x11;
  var TWIPS_PER_MM = 56.6929;
  var OFFSCREEN = -100000;
  var LAYOUT_EXPORTS = ['PDF', 'PDFA', 'XPS', 'DJVU', 'JPG', 'PNG', 'BMP', 'GIF', 'TIFF', 'TGA', 'PPM'];
  var WIDTH_KEY = 'docs.pageless.width';

  var K = null;
  var missing = [];
  var loaded = false;
  var state = {pageless: false, width: 'narrow', gap: null, layout: null};
  var plan = {hidden: [], after: new Set(), before: new Set()};
  var hiddenPages = new Set();
  var providers = {};
  var targetListeners = [];
  var settledListeners = [];
  var placeListeners = [];
  var printing = 0;
  var pending = null;

  function own(object, test) {
    return Object.keys(object).filter(function (name) {
      var value;
      try {
        value = object[name];
      } catch (e) {
        return false;
      }
      return test(value, name);
    });
  }

  function functions(object, test) {
    return own(object, function (value) {
      return typeof value === 'function' && test(String(value), value);
    });
  }

  function methods(proto, test) {
    var found = [];
    for (var level = proto; level && level !== Object.prototype; level = Object.getPrototypeOf(level)) {
      Object.getOwnPropertyNames(level).forEach(function (name) {
        if (found.indexOf(name) >= 0 || name === 'constructor') return;
        var value;
        try {
          value = level[name];
        } catch (e) {
          return;
        }
        if (typeof value === 'function' && test(String(value), value)) found.push(name);
      });
    }
    return found;
  }

  function ownMethods(proto, test) {
    return Object.getOwnPropertyNames(proto).filter(function (name) {
      var value;
      try {
        value = proto[name];
      } catch (e) {
        return false;
      }
      return name !== 'constructor' && typeof value === 'function' && test(String(value), value);
    });
  }

  function one(list, label) {
    if (list.length === 1) return list[0];
    missing.push(label);
    return null;
  }

  function source(fn) {
    return fn ? String(fn) : '';
  }

  function discover() {
    missing = [];
    var k = {};
    var logicName = /var [\w$]+=this\.([\w$]+)\(\)/.exec(source(api.asc_GetContentControlBoundingRect));
    var logic = logicName && typeof api[logicName[1]] === 'function' ? api[logicName[1]]() : null;
    if (!logic) return missing.push('document') && null;
    k.logic = logic;

    var layoutsKey = one(
      own(logic, function (value) {
        if (!value || typeof value !== 'object' || Object.getPrototypeOf(value) !== Object.prototype) return false;
        var list = Object.keys(value).map(function (name) {
          return value[name];
        });
        return (
          list.length === 2 &&
          list.filter(function (item) {
            return item && typeof item.Set === 'function' && item.Set.length === 7;
          }).length === 1
        );
      }),
      'layouts',
    );
    if (!layoutsKey) return null;
    var layouts = Object.keys(logic[layoutsKey]).map(function (name) {
      return logic[layoutsKey][name];
    });
    k.read = layouts.filter(function (item) {
      return typeof item.Set === 'function';
    })[0];
    k.print = layouts.filter(function (item) {
      return item !== k.read;
    })[0];
    k.layout = one(
      own(logic, function (value, name) {
        return name !== layoutsKey && value === k.print;
      }),
      'current layout',
    );
    k.Read = Object.getPrototypeOf(k.read).constructor;
    var readProto = Object.getPrototypeOf(k.read);
    k.indent = one(ownMethods(readProto, function (text) {
      return /Math\.max\([\w$]+,-2\)/.test(text);
    }), 'indent scale');
    k.scale = one(ownMethods(readProto, function (text) {
      return /Math\.min\(this\.[\w$]+\/[\w$]+,[\w$]+\)/.test(text);
    }), 'element scale');
    k.timeLimit = one(ownMethods(readProto, function (text) {
      return /^function\(\)\{return 100\}$/.test(text);
    }), 'time limit');
    k.pageFrame = one(ownMethods(readProto, function (text) {
      return /^function\(\)\{var ([\w$]+)=this\.[\w$]+\.[\w$]+\(0\);return\{[\w$]+:\1\./.test(text);
    }), 'page frame');
    k.columnFrame = one(ownMethods(readProto, function (text) {
      return /^function\([\w$]+,[\w$]+,[\w$]+\)\{[\w$]+=[\w$]+\.[\w$]+\([\w$]+\);return\{[^}]*,[\w$]+:0,[\w$]+:0\}\}$/.test(text);
    }), 'column frame');

    var FULL = /this\.([\w$]+)\(\{([\w$]+):\{([\w$]+):0,([\w$]+):0\},([\w$]+):\[\],([\w$]+):\[\],([\w$]+):\{([\w$]+):!0,([\w$]+):\{\}\},([\w$]+):\[\]\}\)/;
    var logicProto = Object.getPrototypeOf(logic);
    k.fromStart = one(methods(logicProto, function (text) {
      return FULL.test(text) && text.length < 300;
    }), 'layout from start');
    if (k.fromStart) {
      var full = FULL.exec(source(logic[k.fromStart]));
      k.recalc = full[1];
      k.data = {inline: full[2], pos: full[3], page: full[4], flow: full[5], hdrftr: full[6], drawings: full[7], all: full[8], map: full[9], tables: full[10]};
      k.allAtOnce = one(methods(logicProto, function (text) {
        return text.indexOf('for(this.' + k.recalc + '({') >= 0;
      }), 'synchronous layout');
    }

    var apiDoc = api.getJsApi().GetDocument();
    var apiParagraph = null;
    for (var at = 0, count = apiDoc.GetElementsCount(); at < count && !apiParagraph; at++) {
      var element = apiDoc.GetElement(at);
      if (element && element.GetClassType() === 'paragraph') apiParagraph = element;
    }
    if (!apiParagraph) return missing.push('paragraph') && null;
    var elementCount = apiDoc.GetElementsCount();
    Object.keys(apiParagraph).some(function (name) {
      var value = apiParagraph[name];
      if (!value || typeof value !== 'object' || value === apiParagraph) return false;
      var arrays = own(logic, function (list, key) {
        return Array.isArray(list) && list.indexOf(value) >= 0 && Array.isArray(value[key]);
      });
      if (arrays.length > 1) {
        arrays = arrays.filter(function (key) {
          return logic[key].length === elementCount;
        });
      }
      if (arrays.length !== 1) return false;
      k.content = arrays[0];
      k.apiParagraph = name;
      k.Paragraph = value.constructor;
      return true;
    });
    if (!k.content) return missing.push('content') && null;

    var paragraphProto = k.Paragraph.prototype;
    var LINES = /\(([\w$]+)=this\.([\w$]+)\[this\.([\w$]+)\[[\w$]+\]\.([\w$]+)\]\)&&\1\.([\w$]+)&/;
    k.recalcPage = one(ownMethods(paragraphProto, function (text) {
      return /this\.([\w$]+)\[this\.\1\.length-1\]\.[\w$]+=[\w$]+;return [\w$]+\}$/.test(text) && LINES.test(text);
    }), 'paragraph layout');
    if (k.recalcPage) {
      var lines = LINES.exec(source(paragraphProto[k.recalcPage]));
      k.lines = lines[2];
      k.paraPages = lines[3];
      k.endLine = lines[4];
      k.info = lines[5];
    }
    var COMPILED = /^function\(([\w$]+)\)\{[\w$]+\(this\);if\(!1===\1\)return this\.([\w$]+)\.([\w$]+);\1=\{\};\1\.([\w$]+)=this\.\2\.\3\.\4\.[\w$]+\(\);\1\.([\w$]+)=this\.\2\.\3\.\5\.[\w$]+\(\);return \1\}$/;
    k.compiled = one(ownMethods(paragraphProto, function (text) {
      return COMPILED.test(text);
    }), 'paragraph properties');
    if (k.compiled) k.paraPr = COMPILED.exec(source(paragraphProto[k.compiled]))[5];
    var apiParaProto = Object.getPrototypeOf(apiParagraph.GetParaPr());
    var breakBefore = /this\.([\w$]+)\.([\w$]+)=[\w$]+;/.exec(source(apiParaProto.SetPageBreakBefore));
    k.pageBreakBefore = breakBefore ? breakBefore[2] : null;
    if (!k.pageBreakBefore) missing.push('page break before');
    var outline = /\.([\w$]+);return"number"===typeof/.exec(source(Object.getPrototypeOf(apiParagraph).GetOutlineLvl));
    k.outline = outline ? outline[1] : null;
    if (!k.outline) missing.push('outline level');

    var wcKey = one(own(api, function (value) {
      return value && typeof value === 'object' && functions(value, function (text) {
        return text.indexOf('asc_onDocumentPlaceChanged') >= 0;
      }).length === 1;
    }), 'view');
    if (!wcKey) return null;
    var wc = api[wcKey];
    k.wc = wc;
    k.place = one(functions(wc, function (text) {
      return text.indexOf('asc_onDocumentPlaceChanged') >= 0;
    }), 'page placement');
    var SIZE = /[\w$]+<this\.([\w$]+)\.([\w$]+);[\w$]+\+\+\)\{var [\w$]+=this\.\1\.([\w$]+)\[[\w$]+\]\.([\w$]+),[\w$]+=this\.\1\.\3\[[\w$]+\]\.([\w$]+);/;
    var GAP = /([\w$]+)\.([\w$]+)\+=\1\.([\w$]+);\1\.\2\+=[\w$]+\}/;
    k.size = one(functions(wc, function (text) {
      return /\+=40/.test(text) && SIZE.test(text) && GAP.test(text);
    }), 'document size');
    if (!k.size) return null;
    var size = SIZE.exec(source(wc[k.size]));
    k.dd = wc[size[1]];
    k.ddKey = size[1];
    k.count = size[2];
    k.dpages = size[3];
    k.dwidth = size[4];
    k.dheight = size[5];
    k.gap = GAP.exec(source(wc[k.size]))[3];
    if (typeof wc[k.gap] !== 'number') missing.push('page gap');

    var dd = k.dd;
    k.pageDone = one(functions(dd, function (text) {
      return text.indexOf('asc_onDocumentChanged') >= 0;
    }), 'page done');
    var done = source(k.pageDone && dd[k.pageDone]);
    var copy = /var ([\w$]+)=this\.([\w$]+)\[([\w$]+)\];\1\.([\w$]+)=([\w$]+)\.([\w$]+);\1\.([\w$]+)=\5\.([\w$]+);/.exec(done);
    if (!copy || copy[2] !== k.dpages || copy[4] !== k.dwidth || copy[7] !== k.dheight) missing.push('page copy');
    else {
      k.lwidth = copy[6];
      k.lheight = copy[8];
      var rect = new RegExp('[\\w$]+\\(' + copy[1].replace(/\$/g, '\\$') + '\\.([\\w$]+),this\\.[\\w$]+\\);').exec(done);
      k.rect = rect ? rect[1] : null;
      if (!k.rect) missing.push('page rectangle');
    }
    var visible = /([\w$]+)>=this\.([\w$]+)&&\1<=this\.([\w$]+)&&/.exec(done);
    k.first = visible ? visible[2] : null;
    k.end = visible ? visible[3] : null;
    if (!k.first) missing.push('visible pages');
    var ended = /\)&&this\.([\w$]+)\(!1\);/.exec(done);
    k.endRecalc = ended ? ended[1] : null;
    if (!k.endRecalc) missing.push('layout end');
    k.startRecalc = one(
      own(dd, function (value, name) {
        return typeof value === 'function' && name !== k.endRecalc && value.length === 1 && String(value).indexOf('disableEditBeforeCalculate') >= 0;
      }),
      'layout start',
    );
    k.target = one(functions(dd, function (text, fn) {
      return fn.length === 3 && /^function\(([\w$]+),([\w$]+),([\w$]+)\)\{[^]*?\(\1,\2,\3\);if\(!window\.NATIVE_EDITOR_ENJINE\)/.test(text);
    }), 'caret');
    var painter = functions(wc, function (text) {
      return text.indexOf('"rgba(51,102,204,255)"') > 0;
    });
    var render = painter.length === 1 ? new RegExp('null\\s*==\\s*[\\w$]+\\.([\\w$]+)\\s*\\)?\\s*(?:&&|\\{)?\\s*this\\.' + k.ddKey.replace(/\$/g, '\\$') + '\\.([\\w$]+)\\(').exec(source(wc[painter[0]])) : null;
    k.render = render ? render[2] : null;
    if (!k.render) missing.push('page render');

    return missing.length ? null : k;
  }

  function pageShape(page) {
    var keys = Object.keys(page);
    if (keys[0] !== K.lwidth || keys[1] !== K.lheight) return false;
    var margins = page[keys[2]];
    if (!margins || typeof margins !== 'object') return false;
    var bottom = Object.keys(margins)[3];
    var sections = keys.filter(function (name) {
      var list = page[name];
      return Array.isArray(list) && list.length && list[0] && typeof list[0] === 'object';
    });
    for (var s = 0; s < sections.length; s++) {
      var section = page[sections[s]][0];
      var columnsKey = Object.keys(section).filter(function (name) {
        var list = section[name];
        if (!Array.isArray(list) || !list.length || !list[0] || typeof list[0] !== 'object') return false;
        var first = list[0][Object.keys(list[0])[0]];
        return !!first && typeof first === 'object' && bottom in first;
      })[0];
      if (columnsKey) {
        K.pos = keys[4];
        K.endPos = keys[5];
        K.sections = sections[s];
        K.columns = columnsKey;
        K.bounds = Object.keys(section[columnsKey][0])[0];
        K.bottom = bottom;
        K.lpages = own(K.logic, function (list) {
          return Array.isArray(list) && list.indexOf(page) >= 0;
        })[0];
        return !!K.lpages;
      }
    }
    return false;
  }

  var notes = null;

  function noteControllers() {
    if (notes) return notes;
    notes = own(K.logic, function (value) {
      if (!value || typeof value !== 'object' || Array.isArray(value) || value === K.logic) return false;
      var list = value[K.paraPages];
      if (!Array.isArray(list)) return false;
      var sample = list[0];
      return !sample || Array.isArray(sample[K.columns]);
    }).map(function (name) {
      return K.logic[name];
    });
    return notes;
  }

  function hasNotes(index) {
    return noteControllers().some(function (controller) {
      var page = controller[K.paraPages][index];
      var columns = page && page[K.columns];
      return (
        Array.isArray(columns) &&
        columns.some(function (column) {
          return Object.keys(column).some(function (name) {
            return Array.isArray(column[name]) && column[name].length > 0;
          });
        })
      );
    });
  }

  function trimmedHeight(page, index) {
    if (K.columns && hasNotes(index)) return page[K.lheight];
    return Math.max(1, Math.min(page[K.lheight], contentBottom(page)));
  }

  function contentBottom(page) {
    var bottom = 0;
    (page[K.sections] || []).forEach(function (section) {
      (section[K.columns] || []).forEach(function (column) {
        var value = column[K.bounds] && column[K.bounds][K.bottom];
        if (value > bottom) bottom = value;
      });
    });
    return bottom;
  }

  function logicPages() {
    return (K && K.lpages && K.logic[K.lpages]) || [];
  }

  function content() {
    return K ? K.logic[K.content] : [];
  }

  function hiddenElement(index) {
    for (var r = 0; r < plan.hidden.length; r++) {
      if (index >= plan.hidden[r][0] && index <= plan.hidden[r][1]) return true;
    }
    return false;
  }

  function pageHidden(page) {
    return !printing && plan.hidden.length > 0 && K.pos !== undefined && hiddenElement(page[K.pos]);
  }

  function replan() {
    var next = {hidden: [], after: new Set(), before: new Set()};
    if (!printing) {
      var elements = content();
      Object.keys(providers).forEach(function (name) {
        var result;
        try {
          result = providers[name]();
        } catch (e) {
          result = null;
        }
        if (!result) return;
        (result.hidden || []).forEach(function (range) {
          if (range[0] <= range[1]) next.hidden.push([range[0], range[1]]);
        });
        (result.after || []).forEach(function (index) {
          if (elements[index] instanceof K.Paragraph) next.after.add(elements[index]);
        });
        (result.before || []).forEach(function (index) {
          if (elements[index] instanceof K.Paragraph) next.before.add(elements[index]);
        });
      });
    }
    plan = next;
  }

  function classifyPages() {
    hiddenPages.clear();
    logicPages().forEach(function (page, index) {
      if (pageHidden(page)) hiddenPages.add(index);
    });
  }

  function section() {
    var final = api.getJsApi().GetDocument().GetFinalSection();
    return {
      width: final.GetPageWidth() / TWIPS_PER_MM,
      height: final.GetPageHeight() / TWIPS_PER_MM,
      left: final.GetPageMarginLeft() / TWIPS_PER_MM,
      right: final.GetPageMarginRight() / TWIPS_PER_MM,
    };
  }

  function topPadded(frame, page) {
    if (page === 0 && frame && typeof frame === 'object') {
      var y = Object.keys(frame)[1];
      if (typeof frame[y] === 'number') frame[y] += TOP;
    }
    return frame;
  }

  function pagelessLayout() {
    if (!state.layout) {
      var layout = new K.Read(K.logic);
      var pageFrame = layout[K.pageFrame];
      var columnFrame = layout[K.columnFrame];
      var limit = K.print[K.timeLimit];
      layout[K.indent] = function (value) {
        return value;
      };
      layout[K.scale] = function () {
        return 1;
      };
      layout[K.timeLimit] = function () {
        return typeof limit === 'function' ? limit.call(K.print) : 10;
      };
      layout[K.pageFrame] = function (page) {
        return topPadded(pageFrame.apply(this, arguments), page);
      };
      layout[K.columnFrame] = function (page) {
        return topPadded(columnFrame.apply(this, arguments), page);
      };
      state.layout = layout;
    }
    var page = section();
    var text = Math.max(40, page.width - page.left - page.right) * (WIDTHS[state.width] || 1);
    state.layout.Set(text + 2 * SIDE, page.height, 1, SIDE, 0, SIDE, 0);
    return state.layout;
  }

  function useLayout(pageless) {
    if (pageless) {
      K.logic[K.layout] = pagelessLayout();
      if (state.gap === null) state.gap = K.wc[K.gap];
      K.wc[K.gap] = 0;
    } else {
      K.logic[K.layout] = K.print;
      if (state.gap !== null) K.wc[K.gap] = state.gap;
      state.gap = null;
    }
  }

  function fromStart() {
    K.logic[K.fromStart](true);
  }

  function recalcFrom(index) {
    var pages = logicPages();
    var start = 0;
    for (var p = 0; p < pages.length; p++) {
      if (pages[p][K.pos] <= index && index <= pages[p][K.endPos]) {
        start = p;
        break;
      }
    }
    var data = {};
    var inline = {};
    inline[K.data.pos] = Math.max(0, index);
    inline[K.data.page] = start;
    var drawings = {};
    drawings[K.data.all] = false;
    drawings[K.data.map] = {};
    data[K.data.inline] = inline;
    data[K.data.flow] = [];
    data[K.data.hdrftr] = [];
    data[K.data.drawings] = drawings;
    data[K.data.tables] = [];
    K.logic[K.recalc](data);
  }

  function snapshot() {
    return {available: !!K, pageless: state.pageless, width: state.width};
  }

  function apply(pageless) {
    if (!K) return;
    state.pageless = !!pageless;
    useLayout(state.pageless);
    fromStart();
    emit('docs:pageless', snapshot());
  }

  function storedPageless() {
    try {
      return api.getJsApi().GetDocument().GetCustomProperties().Get(PROPERTY) === PAGELESS;
    } catch (e) {
      return false;
    }
  }

  function sync() {
    if (!K || printing) return;
    var stored = storedPageless();
    if (stored !== state.pageless) apply(stored);
  }

  function syncSoon() {
    if (pending) return;
    pending = setTimeout(function () {
      pending = null;
      sync();
    }, 0);
  }

  function rows() {
    var pages = K.dd[K.dpages];
    var count = K.dd[K.count];
    var list = [];
    for (var i = 0; i < count; i++) if (!hiddenPages.has(i)) list.push(i);
    return {pages: pages, count: count, list: list};
  }

  var swapped = false;

  function visibleOnly(run) {
    if (swapped || !hiddenPages.size || printing) return run();
    var dd = K.dd;
    var view = rows();
    dd[K.dpages] = view.list.map(function (index) {
      return view.pages[index];
    });
    dd[K.count] = view.list.length;
    swapped = true;
    var result;
    try {
      result = run();
    } finally {
      swapped = false;
      dd[K.dpages] = view.pages;
      dd[K.count] = view.count;
    }
    view.list.forEach(function (real) {
      var rect = view.pages[real] && view.pages[real][K.rect];
      if (rect) rect.pageIndex = real;
    });
    if (dd[K.first] >= 0 && view.list[dd[K.first]] !== undefined) dd[K.first] = view.list[dd[K.first]];
    if (dd[K.end] >= 0) dd[K.end] = view.list[dd[K.end]] !== undefined ? view.list[dd[K.end]] : view.list[view.list.length - 1];
    hiddenPages.forEach(function (index) {
      var rect = view.pages[index] && view.pages[index][K.rect];
      if (!rect) return;
      rect.left = OFFSCREEN;
      rect.right = OFFSCREEN + 1;
      rect.top = OFFSCREEN;
      rect.bottom = OFFSCREEN + 1;
    });
    return result;
  }

  function lastVisible() {
    for (var i = K.dd[K.count] - 1; i >= 0; i--) if (!hiddenPages.has(i)) return i;
    return -1;
  }

  function padLast() {
    if (!state.pageless || printing) return;
    var last = lastVisible();
    var pages = logicPages();
    var page = K.dd[K.dpages][last];
    if (!page || !pages[last]) return;
    var height = hasNotes(last) ? pages[last][K.lheight] : Math.min(pages[last][K.lheight], contentBottom(pages[last]) + BOTTOM);
    if (Math.abs(page[K.dheight] - height) < 0.01) return;
    page[K.dheight] = height;
    K.wc[K.size]();
  }

  function freeze() {
    var viewer = document.getElementById('id_viewer');
    if (!viewer || !viewer.parentNode || !viewer.width || !viewer.height) return function () {};
    var copy = document.createElement('canvas');
    copy.width = viewer.width;
    copy.height = viewer.height;
    copy.style.cssText = 'position:absolute;z-index:30;left:' + viewer.style.left + ';top:' + viewer.style.top + ';width:' + viewer.style.width + ';height:' + viewer.style.height + ';';
    var ctx = copy.getContext('2d');
    ctx.drawImage(viewer, 0, 0);
    var overlay = document.getElementById('id_viewer_overlay');
    if (overlay && overlay.width === viewer.width) ctx.drawImage(overlay, 0, 0);
    viewer.parentNode.appendChild(copy);
    return function () {
      if (copy.parentNode) copy.parentNode.removeChild(copy);
    };
  }

  function layoutSettled() {
    return new Promise(function (resolve) {
      settledListeners.push({once: true, run: resolve});
    });
  }

  function needsPrintLayout() {
    return state.pageless || plan.after.size > 0;
  }

  function restoreAfterPrint(release) {
    printing--;
    replan();
    useLayout(state.pageless);
    var settled = false;
    layoutSettled().then(function () {
      settled = true;
      release();
    });
    fromStart();
    setTimeout(function () {
      if (!settled) release();
    }, 4000);
  }

  function inPrintLayout(run) {
    if (!K || !needsPrintLayout()) return Promise.resolve(run());
    var release = freeze();
    printing++;
    plan = {hidden: [], after: new Set(), before: new Set()};
    hiddenPages.clear();
    useLayout(false);
    var settled = layoutSettled();
    fromStart();
    return settled.then(
      function () {
        try {
          return run();
        } finally {
          restoreAfterPrint(release);
        }
      },
      function (error) {
        restoreAfterPrint(release);
        throw error;
      },
    );
  }

  function inPrintLayoutNow(run) {
    if (!K || !needsPrintLayout() || !K.allAtOnce) return run();
    var release = freeze();
    printing++;
    plan = {hidden: [], after: new Set(), before: new Set()};
    hiddenPages.clear();
    useLayout(false);
    K.logic[K.allAtOnce]();
    try {
      return run();
    } finally {
      restoreAfterPrint(release);
    }
  }

  function exportType(options) {
    try {
      var type = options && typeof options.asc_getFileType === 'function' ? options.asc_getFileType() : null;
      if (type === null || type === undefined) return true;
      return LAYOUT_EXPORTS.some(function (name) {
        return window.Asc.c_oAscFileType[name] === type;
      });
    } catch (e) {
      return true;
    }
  }

  function wrapExports() {
    var downloadAs = api.asc_DownloadAs;
    api.asc_DownloadAs = function (options) {
      var self = this;
      var args = arguments;
      if (!K || !needsPrintLayout() || !exportType(options)) return downloadAs.apply(self, args);
      inPrintLayout(function () {
        return downloadAs.apply(self, args);
      }).catch(function () {});
      return true;
    };
    var print = api.asc_Print;
    api.asc_Print = function () {
      var self = this;
      var args = arguments;
      if (!K || !needsPrintLayout()) return print.apply(self, args);
      inPrintLayout(function () {
        return print.apply(self, args);
      }).catch(function () {});
      return true;
    };
    ['asc_AddTableOfContents', 'asc_UpdateTableOfContents', 'asc_SetTableOfContentsPr'].forEach(function (name) {
      var original = api[name];
      if (typeof original !== 'function') return;
      api[name] = function () {
        var self = this;
        var args = arguments;
        return inPrintLayoutNow(function () {
          return original.apply(self, args);
        });
      };
    });
  }

  function markBreak(paragraph) {
    var pages = paragraph[K.paraPages];
    var last = pages && pages[pages.length - 1];
    var line = last && paragraph[K.lines][last[K.endLine]];
    if (line) line[K.info] |= BREAK_LINE;
  }

  function forceBreakBefore(paragraph) {
    var pr = paragraph[K.compiled](false)[K.paraPr];
    if (!pr || pr[K.pageBreakBefore]) return null;
    pr[K.pageBreakBefore] = true;
    return function () {
      pr[K.pageBreakBefore] = false;
    };
  }

  function wrapParagraph() {
    var proto = K.Paragraph.prototype;
    var recalcPage = proto[K.recalcPage];
    proto[K.recalcPage] = function (page) {
      var undo = page === 0 && plan.before.size && plan.before.has(this) ? forceBreakBefore(this) : null;
      var result;
      try {
        result = recalcPage.apply(this, arguments);
      } finally {
        if (undo) undo();
      }
      if (plan.after.size && plan.after.has(this)) markBreak(this);
      return result;
    };
  }

  function wrapDrawing() {
    var dd = K.dd;
    var start = dd[K.startRecalc];
    dd[K.startRecalc] = function () {
      try {
        replan();
      } catch (e) {}
      return start.apply(this, arguments);
    };
    var pageDone = dd[K.pageDone];
    dd[K.pageDone] = function (index, page) {
      var result = pageDone.apply(this, arguments);
      try {
        if (K.pos === undefined && !pageShape(page)) return result;
        if (pageHidden(page)) hiddenPages.add(index);
        else hiddenPages.delete(index);
        if (state.pageless && !printing) {
          var drawn = this[K.dpages][index];
          if (drawn) drawn[K.dheight] = trimmedHeight(page, index);
        }
      } catch (e) {}
      return result;
    };
    var endRecalc = dd[K.endRecalc];
    dd[K.endRecalc] = function (full) {
      var result = endRecalc.apply(this, arguments);
      if (full) {
        try {
          var count = this[K.count];
          hiddenPages.forEach(function (index) {
            if (index >= count) hiddenPages.delete(index);
          });
          padLast();
        } catch (e) {}
        var listeners = settledListeners;
        settledListeners = listeners.filter(function (entry) {
          return !entry.once;
        });
        listeners.forEach(function (entry) {
          try {
            entry.run();
          } catch (e) {}
        });
      }
      return result;
    };
    var target = dd[K.target];
    dd[K.target] = function (x, y, page) {
      if (!printing && hiddenPages.has(page)) {
        for (var i = 0; i < targetListeners.length; i++) {
          var handled = false;
          try {
            handled = targetListeners[i](page) === true;
          } catch (e) {}
          if (handled) return undefined;
        }
      }
      return target.apply(this, arguments);
    };
    var render = dd[K.render];
    dd[K.render] = function (index) {
      if (!printing && hiddenPages.has(index)) return undefined;
      return render.apply(this, arguments);
    };
  }

  function wrapView() {
    var wc = K.wc;
    ['size', 'place'].forEach(function (name) {
      var original = wc[K[name]];
      wc[K[name]] = function () {
        var self = this;
        var args = arguments;
        var result = visibleOnly(function () {
          return original.apply(self, args);
        });
        if (name === 'place' && !swapped && placeListeners.length) {
          placeListeners.forEach(function (listener) {
            try {
              listener();
            } catch (e) {}
          });
        }
        return result;
      };
    });
  }

  function wrapSheet() {
    var viewer = document.getElementById('id_viewer');
    var ctx = viewer && viewer.getContext('2d');
    if (!ctx) return;
    var strokeRect = ctx.strokeRect;
    ctx.strokeRect = function (x, y, w, h) {
      if (!state.pageless || printing || !K) return strokeRect.apply(this, arguments);
      var sheet = sheetSpan(this.canvas, y, h);
      if (!sheet) return strokeRect.apply(this, arguments);
      this.save();
      this.beginPath();
      var reach = 64 * (window.devicePixelRatio || 1);
      this.rect(x - reach, sheet.first ? y - reach : y, w + 2 * reach, h + (sheet.first ? reach : 0) + (sheet.last ? reach : 0));
      this.clip();
      var result = strokeRect.call(this, x, sheet.top, w, sheet.bottom - sheet.top);
      this.restore();
      return result;
    };
  }

  function sheetSpan(canvas, y, h) {
    var dd = K.dd;
    var ratio = canvas.width / (canvas.clientWidth || canvas.width);
    var pages = dd[K.dpages];
    var count = dd[K.count];
    var first = -1;
    var last = -1;
    var current = -1;
    for (var i = 0; i < count; i++) {
      if (hiddenPages.has(i)) continue;
      if (first < 0) first = i;
      last = i;
      var rect = pages[i][K.rect];
      if (Math.abs(rect.top * ratio - y) < 3 * ratio && Math.abs((rect.bottom - rect.top) * ratio - h) < 3 * ratio) current = i;
    }
    if (current < 0) return null;
    var offset = y - pages[current][K.rect].top * ratio;
    return {
      top: pages[first][K.rect].top * ratio + offset,
      bottom: pages[last][K.rect].bottom * ratio + offset + (h - (pages[current][K.rect].bottom - pages[current][K.rect].top) * ratio),
      first: current === first,
      last: current === last,
    };
  }

  var attempts = 0;

  function install() {
    if (K || loaded) return;
    loaded = true;
    attempts++;
    try {
      var saved = localStorage.getItem(WIDTH_KEY);
      if (saved && Object.prototype.hasOwnProperty.call(WIDTHS, saved)) state.width = saved;
    } catch (e) {}
    try {
      K = discover();
    } catch (e) {
      K = null;
    }
    if (!K) {
      emit('docs:pageless', snapshot());
      if (attempts < 4) {
        loaded = false;
        setTimeout(install, 400 * attempts);
      }
      return;
    }
    try {
      wrapParagraph();
      wrapDrawing();
      wrapView();
      wrapExports();
      wrapSheet();
    } catch (e) {
      K = null;
      emit('docs:pageless', snapshot());
      return;
    }
    api.asc_registerCallback('asc_onApplyChanges', syncSoon);
    api.asc_registerCallback('asc_onCanUndo', syncSoon);
    api.asc_registerCallback('asc_onCanRedo', syncSoon);
    if (storedPageless()) apply(true);
    else emit('docs:pageless', snapshot());
    window.dispatchEvent(new Event('docs-pages-ready'));
  }

  api.asc_registerCallback('asc_onDocumentContentReady', install);

  host.commands.pagelessState = function () {
    return snapshot();
  };

  host.commands.pagelessSet = function (on) {
    if (!K) return Promise.resolve(snapshot());
    if (!!on === state.pageless && storedPageless() === !!on) return Promise.resolve(snapshot());
    return host
      .builder(
        function () {
          Api.GetDocument().GetCustomProperties().Add(Asc.scope.name, Asc.scope.value);
          return true;
        },
        {name: PROPERTY, value: on ? PAGELESS : PAGES},
        false,
      )
      .then(function () {
        sync();
        return snapshot();
      });
  };

  host.commands.pagelessWidth = function (width) {
    if (!Object.prototype.hasOwnProperty.call(WIDTHS, width)) return snapshot();
    if (width === state.width) return snapshot();
    state.width = width;
    try {
      localStorage.setItem(WIDTH_KEY, width);
    } catch (e) {}
    if (K && state.pageless && !printing) {
      useLayout(true);
      fromStart();
    }
    emit('docs:pageless', snapshot());
    return snapshot();
  };

  window.DocsPages = {
    available: function () {
      return !!K;
    },
    keys: function () {
      return K;
    },
    pageless: function () {
      return state.pageless;
    },
    content: content,
    logicPages: logicPages,
    hiddenPages: function () {
      return hiddenPages;
    },
    hiddenElement: hiddenElement,
    provide: function (name, provider) {
      if (provider) providers[name] = provider;
      else delete providers[name];
    },
    refresh: function (from) {
      if (!K) return;
      replan();
      if (typeof from === 'number') {
        recalcFrom(from);
        return;
      }
      classifyPages();
      K.wc[K.size]();
      if (state.pageless) padLast();
    },
    onTarget: function (listener) {
      targetListeners.push(listener);
    },
    onSettled: function (listener) {
      settledListeners.push({once: false, run: listener});
    },
    onPlace: function (listener) {
      placeListeners.push(listener);
    },
    pageOf: function (index) {
      var pages = logicPages();
      for (var p = 0; p < pages.length; p++) if (pages[p][K.pos] <= index && index <= pages[p][K.endPos]) return p;
      return -1;
    },
  };
})();
