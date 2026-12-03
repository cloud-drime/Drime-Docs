/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: default colours of
 * documents and spreadsheets.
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

  var palette = window.DocsPalette;
  if (!palette || !window.Asc) return;

  var STOCK_ACCENTS = [
    '4F81BD C0504D 9BBB59 8064A2 4BACC6 F79646',
    '5B9BD5 ED7D31 A5A5A5 FFC000 4472C4 70AD47',
    '4472C4 ED7D31 A5A5A5 FFC000 5B9BD5 70AD47',
    '156082 E97132 196B24 0F9ED5 A02B93 4EA72E',
  ];
  var STOCK_STYLE_COLOURS = {accent1: true, accent2: true, tx2: true};
  var STOCK_LITERALS = '365F91 4F81BD 243F60 17365D 1F497D 2F5496 1F3763 2E74B5 1F4D78 1F4E79 4472C4 44546A 0F4761 156082 0E2841 C0504D 5B9BD5'.split(' ');
  var CHART_COLOURS_ID = 10;
  var HAIRLINE_MM = 0.5 * 25.4 / 72;

  var SCHEME_SLOTS = [
    [0, palette.accents[0]], [1, palette.accents[1]], [2, palette.accents[2]],
    [3, palette.accents[3]], [4, palette.accents[4]], [5, palette.accents[5]],
    [8, '#000000'], [9, palette.dark2], [10, palette.visited], [11, palette.link], [12, '#FFFFFF'], [13, palette.light2],
  ];
  var SMART_ART_WINDOW_MS = 15000;

  var engine = null;
  var pending = null;
  var schemeGetter;
  var paletteSchemeIndex = -1;
  var paletteColours = null;
  var smartArtPending = 0;
  var adoptedHere = false;
  var reportedPalette = null;
  var colourCache;

  function channels(hex) {
    var value = parseInt(String(hex).replace('#', ''), 16);
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  }

  function hexOf(rgb) {
    return rgb.map(function (v) {
      return (v < 16 ? '0' : '') + v.toString(16);
    }).join('').toUpperCase();
  }

  function mix(rgb, toward, amount) {
    return rgb.map(function (v, i) {
      return Math.round(v + (toward[i] - v) * amount);
    });
  }

  function sourceOf(fn) {
    try {
      return Function.prototype.toString.call(fn);
    } catch (e) {
      return '';
    }
  }

  function read(object, key) {
    try {
      return object[key];
    } catch (e) {
      return undefined;
    }
  }

  function wrapEverywhere(proto, name, make) {
    var original = proto && proto[name];
    if (typeof original !== 'function' || original.docsDefaults) return;
    var wrapped = make(original);
    wrapped.docsDefaults = true;
    Object.getOwnPropertyNames(proto).forEach(function (key) {
      var own = Object.getOwnPropertyDescriptor(proto, key);
      if (own && own.value === original && own.writable) proto[key] = wrapped;
    });
  }

  function builder(api) {
    return api && typeof api.getJsApi === 'function' ? api.getJsApi() : null;
  }

  function schemeColours(api) {
    if (schemeGetter === undefined) {
      var match = /this\.([\w$]+)\(\)/.exec(sourceOf(api.asc_GetCurrentColorSchemeName));
      schemeGetter = match ? match[1] : null;
    }
    var scheme = schemeGetter && typeof api[schemeGetter] === 'function' ? api[schemeGetter]() : null;
    return scheme ? valuesOf(scheme).filter(function (value) {
      return Array.isArray(value) && value.length >= 14;
    })[0] || null : null;
  }

  function themeAccents(api) {
    try {
      var colours = schemeColours(api);
      if (colours) {
        return colours.slice(0, 6).map(function (entry) {
          return hexOf(valuesOf(entry.color.RGBA).slice(0, 3));
        });
      }
    } catch (e) {
    }
    var jsApi = builder(api);
    if (jsApi && typeof jsApi.ThemeColor === 'function') {
      try {
        return [1, 2, 3, 4, 5, 6].map(function (n) {
          return jsApi.ThemeColor('accent' + n).GetHex().slice(1).toUpperCase();
        });
      } catch (e) {
      }
    }
    return null;
  }

  function stockTheme(api) {
    var accents = themeAccents(api);
    return !!accents && STOCK_ACCENTS.indexOf(accents.join(' ')) >= 0;
  }

  function paletteTheme(api) {
    var accents = themeAccents(api);
    return !!accents && accents.join(' ') === palette.accents.join(' ').replace(/#/g, '').toUpperCase();
  }

  function defaultsApply(api) {
    return stockTheme(api) || paletteTheme(api);
  }

  function inOneAction(api, body) {
    var bridge = window.DocsBridge;
    if (pending || (bridge && (bridge.pendingAction || bridge.pendingLink)) || typeof api.native_callCommand !== 'function') {
      return body();
    }
    pending = body;
    try {
      return api.native_callCommand('function(){return DocsDefaults.run();}', '{}');
    } finally {
      pending = null;
    }
  }

  window.DocsDefaults = {
    run: function () {
      return pending ? pending() : undefined;
    },
  };

  function styleColour(name) {
    return palette.styles[String(name).replace(/ Char$/, '')];
  }

  function isStockColour(color) {
    if (!color || color.IsAutoColor()) return false;
    if (color.IsThemeColor()) return !!STOCK_STYLE_COLOURS[color.GetThemeName()];
    return STOCK_LITERALS.indexOf(color.GetHex().slice(1).toUpperCase()) >= 0;
  }

  function hasStockColour(style) {
    return isStockColour(style.GetTextPr().GetColor());
  }

  function recolourBorders(style, rgb) {
    var para;
    try {
      para = style.GetParaPr();
    } catch (e) {
      return;
    }
    if (!para || typeof para.GetTopBorder !== 'function') return;
    ['Top', 'Bottom', 'Left', 'Right'].forEach(function (side) {
      var border = para['Get' + side + 'Border']();
      if (!border || border.Type === 'none' || !isStockColour(border.Color)) return;
      para['Set' + side + 'Border'](border.Type, border.Size, border.Space, rgb[0], rgb[1], rgb[2]);
    });
  }

  function stockStyles(api, name) {
    if (!styleColour(name) || !stockTheme(api)) return [];
    var document = builder(api).GetDocument();
    return [name, name + ' Char'].filter(function (styleName) {
      var style = document.GetStyle(styleName);
      return !!style && hasStockColour(style);
    });
  }

  function recolourStyles(api, names) {
    var document = builder(api).GetDocument();
    names.forEach(function (name) {
      var rgb = channels(styleColour(name));
      var style = document.GetStyle(name);
      style.GetTextPr().SetColor(rgb[0], rgb[1], rgb[2], false);
      recolourBorders(style, rgb);
    });
  }

  function tableGridIsStock(api) {
    var grid = builder(api).GetDocument().GetStyle('Table Grid');
    if (!grid) return false;
    var json = grid.ToJSON();
    var top = (((typeof json === 'string' ? JSON.parse(json) : json).tblPr || {}).tblBorders || {}).top;
    if (!top || top.value === 'none' || top.value === 0) return false;
    var color = top.color || {};
    return !!color.auto || (!color.r && !color.g && !color.b);
  }

  function lightenNewTable(api) {
    var rgb = channels(palette.tableBorder);
    var borders = new Asc.CBorders();
    ['put_Left', 'put_Top', 'put_Right', 'put_Bottom', 'put_InsideH', 'put_InsideV'].forEach(function (side) {
      var border = new Asc.asc_CTextBorder();
      border.put_Value(1);
      border.put_Size(HAIRLINE_MM);
      border.put_Space(0);
      border.put_Color(new Asc.asc_CColor(rgb[0], rgb[1], rgb[2]));
      borders[side](border);
    });
    var props = new Asc.CTableProp();
    props.put_TableBorders(borders);
    api.tblApply(props);
  }

  function registerPaletteScheme() {
    if (paletteSchemeIndex >= 0) return paletteSchemeIndex;
    var common = window.AscCommon || {};
    var list = Object.keys(common).map(function (key) {
      return read(common, key);
    }).filter(function (value) {
      return Array.isArray(value) && value.length >= 10 && value[0] && typeof value[0] === 'object' && typeof value[0].name === 'string' &&
        valuesOf(value[0]).some(function (field) {
          return Array.isArray(field) && field.length === 12;
        });
    })[0];
    if (!list) return -1;
    var sample = list[0];
    var proto = Object.getPrototypeOf(sample);
    var put = Object.getOwnPropertyNames(proto).filter(function (name) {
      var source = sourceOf(proto[name]).replace(/\s+/g, '');
      return typeof proto[name] === 'function' && source.indexOf('.push(') >= 0 && source.indexOf('+=') >= 0;
    });
    var Colour = valuesOf(sample).filter(Array.isArray)[0][0].constructor;
    if (put.length !== 1) return -1;
    var scheme = new sample.constructor();
    scheme.name = 'Drime';
    ['#000000', '#FFFFFF', palette.dark2, palette.light2].concat(palette.accents, [palette.link, palette.visited]).forEach(function (hex) {
      var rgb = channels(hex);
      scheme[put[0]](new Colour(rgb[0], rgb[1], rgb[2]));
    });
    list.push(scheme);
    paletteSchemeIndex = list.length - 1;
    return paletteSchemeIndex;
  }

  function withPaletteScheme(api, run) {
    var colours = null;
    var saved = null;
    try {
      colours = stockTheme(api) ? schemeColours(api) : null;
      if (colours) {
        paletteColours = paletteColours || SCHEME_SLOTS.map(function (slot) {
          return [slot[0], uniColor(api, slot[1])];
        });
        saved = colours.slice();
        paletteColours.forEach(function (slot) {
          colours[slot[0]] = slot[1];
        });
        rebuildThemeColours(api);
      }
    } catch (e) {
      if (saved) restoreColours(api, colours, saved);
      saved = null;
    }
    try {
      return run();
    } finally {
      if (saved) restoreColours(api, colours, saved);
    }
  }

  function restoreColours(api, colours, saved) {
    saved.forEach(function (entry, index) {
      colours[index] = entry;
    });
    try {
      rebuildThemeColours(api);
    } catch (e) {
    }
  }

  function isWordApi(api) {
    return !!window.Asc.asc_docs_api && api instanceof window.Asc.asc_docs_api;
  }

  function adoptPalette(api) {
    var index = registerPaletteScheme();
    if (index < 0 || typeof api.asc_ChangeColorSchemeByIdx !== 'function') return;
    var word = isWordApi(api);
    var names = word ? Object.keys(palette.styles).reduce(function (all, name) {
      return all.concat(stockStyles(api, name));
    }, []) : [];
    api.asc_ChangeColorSchemeByIdx(index);
    if (names.length) recolourStyles(api, names);
    if (!word) {
      adoptedHere = true;
      reportPalette(api);
    }
  }

  function reportPalette(api) {
    if (!adoptedHere || !window.DocsBridge) return;
    var adopted = paletteTheme(api);
    if (adopted === reportedPalette) return;
    reportedPalette = adopted;
    window.DocsBridge.post({type: 'events', events: [{name: 'docs:palette', args: [adopted]}]});
  }

  function themeColourCache() {
    if (colourCache !== undefined) return colourCache;
    colourCache = null;
    var namespace = window.AscCommonExcel || {};
    var found = Object.keys(namespace).map(function (key) {
      var value = read(namespace, key);
      if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
      if (valuesOf(value).filter(function (field) {
        return Array.isArray(field) && field.length === 12;
      }).length !== 1) return null;
      var proto = Object.getPrototypeOf(value);
      var rebuild = Object.getOwnPropertyNames(proto).filter(function (name) {
        var source = sourceOf(read(proto, name));
        return typeof proto[name] === 'function' && /for\(\w+ in \w+\)/.test(source) && source.indexOf('.length') >= 0 && source.length < 300;
      });
      return rebuild.length === 1 ? {cache: value, rebuild: rebuild[0]} : null;
    }).filter(Boolean);
    colourCache = found.length === 1 ? found[0] : null;
    return colourCache;
  }

  function rebuildThemeColours(api) {
    var found = isWordApi(api) ? null : themeColourCache();
    if (found) found.cache[found.rebuild]();
  }

  function themedApply(proto, name, fromGallery) {
    wrapEverywhere(proto, name, function (original) {
      return function () {
        var api = this;
        var args = arguments;
        var adopt = false;
        try {
          adopt = fromGallery(api, args) && stockTheme(api);
        } catch (e) {
        }
        if (!adopt) return original.apply(api, args);
        return inOneAction(api, function () {
          adoptPalette(api);
          return original.apply(api, args);
        });
      };
    });
  }

  function chartSettings(props) {
    if (!props) return null;
    if (typeof props.get_ChartProperties === 'function') return props.get_ChartProperties();
    return typeof props.asc_getChartProperties === 'function' ? props.asc_getChartProperties() : null;
  }

  var focusedChartStyle = null;

  function onFocusObject(objects) {
    var styles = (objects || []).map(function (item) {
      var chart = chartSettings(typeof item.get_ObjectValue === 'function' ? item.get_ObjectValue() : item.asc_getObjectValue());
      return chart && typeof chart.getStyle === 'function' ? chart.getStyle() : null;
    }).filter(function (style) {
      return style !== null && style !== undefined;
    });
    focusedChartStyle = styles.length ? styles[0] : null;
  }

  function changesChartStyle(api, args) {
    var chart = chartSettings(args[0]);
    var style = chart && typeof chart.getStyle === 'function' ? chart.getStyle() : null;
    return style !== null && style !== undefined && style !== focusedChartStyle;
  }

  function always() {
    return true;
  }

  var WORD_GALLERY_APPLIES = {
    tblApply: function (api, args) {
      return !!args[0] && typeof args[0].get_TableStyle === 'function' && !!args[0].get_TableStyle();
    },
    AddTextArt: always,
    ImgApply: changesChartStyle,
  };

  var CELL_GALLERY_APPLIES = {
    asc_setCellStyle: function (api, args) {
      return !!args[0] && args[0] !== 'Normal';
    },
    asc_addAutoFilter: function (api, args) {
      return !!args[0];
    },
    asc_changeAutoFilter: function (api, args) {
      return !!window.Asc.c_oAscChangeFilterOptions && args[1] === window.Asc.c_oAscChangeFilterOptions.style && !!args[2];
    },
    asc_addTextArt: always,
    asc_setGraphicObjectProps: changesChartStyle,
  };

  var WORD_PREVIEW_ENTRIES = [
    'asc_generateTableStylesPreviews', 'asc_getTableStylesPreviews', 'asc_getTextArtPreviews', 'asc_generateSmartArtPreviews',
    'asc_getChartPreviews', 'asc_generateChartPreviews',
  ];

  var CELL_PREVIEW_ENTRIES = ['asc_getTablePictures', 'asc_getTextArtPreviews', 'asc_getChartPreviews', 'asc_generateChartPreviews'];

  var previewGenerators = new WeakSet();
  var timerPrototypes = [];
  var capturingGenerators = false;

  function markPreviewGenerators(api) {
    Object.keys(api).forEach(function (key) {
      var value = read(api, key);
      if (!value || typeof value !== 'object' || previewGenerators.has(value)) return;
      if (!timerPrototypes.some(function (proto) {
        return proto.isPrototypeOf(value);
      })) return;
      var proto = Object.getPrototypeOf(value);
      if (Object.getOwnPropertyNames(proto).some(function (name) {
        return /"asc_on\w*Previews?"/.test(sourceOf(read(proto, name)));
      })) previewGenerators.add(value);
    });
  }

  var opened = false;
  var deferredPreview = null;

  function untilOpened(run) {
    return function () {
      if (opened || !engine) return run.apply(this, arguments);
      var api = this;
      var args = arguments;
      deferredPreview = function () {
        run.apply(api, args);
      };
    };
  }

  function onOpened() {
    opened = true;
    var run = deferredPreview;
    deferredPreview = null;
    if (!run) return;
    if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(run, {timeout: 1500});
    else setTimeout(run, 200);
  }

  function previewEntry(proto, name, deferred) {
    wrapEverywhere(proto, name, function (original) {
      var preview = function () {
        var api = this;
        var args = arguments;
        var outer = capturingGenerators;
        capturingGenerators = true;
        try {
          markPreviewGenerators(api);
        } catch (e) {
        }
        try {
          return withPaletteScheme(api, function () {
            return original.apply(api, args);
          });
        } finally {
          capturingGenerators = outer;
          try {
            markPreviewGenerators(api);
          } catch (e) {
          }
        }
      };
      return deferred ? untilOpened(preview) : preview;
    });
  }

  function patchGalleries(proto, applies, previews) {
    Object.keys(applies).forEach(function (name) {
      themedApply(proto, name, applies[name]);
    });
    previews.forEach(function (name) {
      previewEntry(proto, name);
    });
  }

  function patchCellGalleries(proto) {
    patchGalleries(proto, CELL_GALLERY_APPLIES, CELL_PREVIEW_ENTRIES);
    Object.getOwnPropertyNames(proto).filter(function (name) {
      var own = Object.getOwnPropertyDescriptor(proto, name);
      return own && typeof own.value === 'function' && sourceOf(own.value).indexOf('.trigger("asc_onInitEditorStyles"') >= 0;
    }).forEach(function (name) {
      previewEntry(proto, name, true);
    });
    wrapEverywhere(proto, 'asc_getGraphicObjectProps', function (original) {
      return function () {
        var objects = original.apply(this, arguments);
        try {
          onFocusObject(objects);
        } catch (e) {
        }
        return objects;
      };
    });
  }

  function patchWordGalleries(proto) {
    patchGalleries(proto, WORD_GALLERY_APPLIES, WORD_PREVIEW_ENTRIES);
    wrapEverywhere(proto, 'asc_createSmartArt', function (original) {
      return function () {
        smartArtPending = Date.now();
        return original.apply(this, arguments);
      };
    });
    wrapEverywhere(proto, 'asc_SetSilentMode', function (original) {
      return function (on) {
        if (on === true && smartArtPending && Date.now() - smartArtPending < SMART_ART_WINDOW_MS) {
          smartArtPending = 0;
          try {
            if (stockTheme(this)) adoptPalette(this);
          } catch (e) {
          }
        }
        return original.apply(this, arguments);
      };
    });
  }

  function patchPreviewTimers() {
    var common = window.AscCommon || {};
    Object.keys(common).forEach(function (key) {
      var Base = read(common, key);
      var proto = typeof Base === 'function' && Base.prototype;
      if (!proto || timerPrototypes.indexOf(proto) >= 0) return;
      var names = Object.getOwnPropertyNames(proto);
      var ticking = names.some(function (name) {
        var source = sourceOf(read(proto, name));
        return source.indexOf('performance.now()') >= 0 && source.indexOf('setTimeout') >= 0;
      });
      if (!ticking) return;
      timerPrototypes.push(proto);
      names.forEach(function (name) {
        var original = read(proto, name);
        var source = sourceOf(original).replace(/\s+/g, '');
        var starts = source.indexOf('.apply(this,arguments)') >= 0;
        if (typeof original !== 'function' || original.docsDefaults || name === 'constructor') return;
        if (!starts && source.indexOf('performance.now()') < 0) return;
        proto[name] = function () {
          if (starts && capturingGenerators) previewGenerators.add(this);
          if (!engine || !previewGenerators.has(this)) return original.apply(this, arguments);
          var self = this;
          var args = arguments;
          return withPaletteScheme(engine, function () {
            return original.apply(self, args);
          });
        };
        proto[name].docsDefaults = true;
      });
    });
  }

  function patchWordApi(proto) {
    wrapEverywhere(proto, 'put_Style', function (original) {
      return function (name) {
        var api = this;
        var args = arguments;
        var names = [];
        try {
          names = stockStyles(api, name);
        } catch (e) {
        }
        if (!names.length) return original.apply(api, args);
        return inOneAction(api, function () {
          recolourStyles(api, names);
          return original.apply(api, args);
        });
      };
    });

    wrapEverywhere(proto, 'put_Table', function (original) {
      return function (columns, rows, styleId) {
        var api = this;
        var args = arguments;
        var lighten = false;
        var adopt = false;
        try {
          adopt = !!styleId && stockTheme(api);
          lighten = !styleId && tableGridIsStock(api);
        } catch (e) {
        }
        if (!lighten && !adopt) return original.apply(api, args);
        return inOneAction(api, function () {
          if (adopt) adoptPalette(api);
          var result = original.apply(api, args);
          if (lighten) lightenNewTable(api);
          return result;
        });
      };
    });
  }

  var tints = new Map();

  function recolourPixels(image, target) {
    var canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    if (!canvas.width || !canvas.height) return null;
    var context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);
    var pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    var data = pixels.data;
    var to = channels(target);
    var i;
    if (data[3] === 0) {
      for (i = 0; i < data.length; i += 4) {
        if (data[i + 3]) {
          data[i] = to[0];
          data[i + 1] = to[1];
          data[i + 2] = to[2];
        }
      }
    } else {
      var paper = [data[0], data[1], data[2]];
      var far = 0;
      var ink = -1;
      for (i = 0; i < data.length; i += 4) {
        var d = Math.pow(data[i] - paper[0], 2) + Math.pow(data[i + 1] - paper[1], 2) + Math.pow(data[i + 2] - paper[2], 2);
        if (d > far) {
          far = d;
          ink = i;
        }
      }
      if (ink < 0 || far < 400) return null;
      var dir = [data[ink] - paper[0], data[ink + 1] - paper[1], data[ink + 2] - paper[2]];
      for (i = 0; i < data.length; i += 4) {
        var amount = ((data[i] - paper[0]) * dir[0] + (data[i + 1] - paper[1]) * dir[1] + (data[i + 2] - paper[2]) * dir[2]) / far;
        if (amount <= 0.02) continue;
        amount = Math.min(1, amount);
        data[i] = Math.round(paper[0] + (to[0] - paper[0]) * amount);
        data[i + 1] = Math.round(paper[1] + (to[1] - paper[1]) * amount);
        data[i + 2] = Math.round(paper[2] + (to[2] - paper[2]) * amount);
      }
    }
    context.putImageData(pixels, 0, 0);
    return canvas.toDataURL('image/png');
  }

  function tint(source, target) {
    var key = target + source;
    if (tints.has(key)) return tints.get(key);
    var job = new Promise(function (resolve) {
      var image = new Image();
      image.onload = function () {
        try {
          resolve(recolourPixels(image, target) || source);
        } catch (e) {
          resolve(source);
        }
      };
      image.onerror = function () {
        resolve(source);
      };
      image.src = source;
    });
    if (tints.size > 200) tints.clear();
    tints.set(key, job);
    return job;
  }

  var previewJobs = new WeakMap();

  function stylePreviews(api, painter) {
    var styles = painter && typeof painter.get_MergedStyles === 'function' ? painter.get_MergedStyles() : null;
    if (!styles || !styles.length) return null;
    if (previewJobs.has(styles)) return previewJobs.get(styles);
    var job = null;
    try {
      if (stockTheme(api)) {
        var document = builder(api).GetDocument();
        var tasks = [];
        styles.forEach(function (image) {
          var name = image.get_Name();
          var target = styleColour(name);
          var style = target && document.GetStyle(name);
          if (!style || !hasStockColour(style)) return;
          tasks.push(tint(image.asc_getImage(), target).then(function (url) {
            image.asc_getImage = function () {
              return url;
            };
          }));
        });
        if (tasks.length) {
          job = Promise.race([
            Promise.all(tasks),
            new Promise(function (resolve) {
              setTimeout(resolve, 1500);
            }),
          ]);
        }
      }
    } catch (e) {
      job = null;
    }
    previewJobs.set(styles, job);
    return job;
  }

  var PREVIEW_EVENTS = {asc_onInitEditorStyles: stylePreviews};

  function patchCallbacks(proto) {
    var register = proto.asc_registerCallback;
    var unregister = proto.asc_unregisterCallback;
    if (typeof register !== 'function' || register.docsDefaults) return;
    var wrappers = new WeakMap();
    proto.asc_registerCallback = function (name, callback) {
      var args = Array.prototype.slice.call(arguments);
      var prepare = PREVIEW_EVENTS[name];
      if (prepare && typeof callback === 'function') {
        var api = this;
        args[1] = wrappers.get(callback);
        if (!args[1]) {
          args[1] = function () {
            var self = this;
            var values = arguments;
            var job = prepare(api, values[0]);
            if (!job) return callback.apply(self, values);
            job.then(function () {
              callback.apply(self, values);
            });
          };
          wrappers.set(callback, args[1]);
        }
      }
      return register.apply(this, args);
    };
    proto.asc_registerCallback.docsDefaults = true;
    if (typeof unregister === 'function') {
      proto.asc_unregisterCallback = function (name, callback) {
        var args = Array.prototype.slice.call(arguments);
        args[1] = (callback && wrappers.get(callback)) || callback;
        return unregister.apply(this, args);
      };
    }
  }

  function valuesOf(object) {
    return Object.keys(object).map(function (key) {
      return read(object, key);
    });
  }

  function isSentinel(value) {
    if (!value || typeof value !== 'object') return false;
    var keys = Object.keys(value);
    return keys.length === 3 && value[keys[0]] === 1 && value[keys[1]] === 2 && value[keys[2]] === 3;
  }

  function defaultStyleLayout(list) {
    var heading = list.filter(function (item) {
      return item && typeof item === 'object' && valuesOf(item).indexOf('Heading 1') >= 0;
    })[0];
    if (!heading) return null;
    var layout = {};
    Object.keys(heading).forEach(function (key) {
      var value = heading[key];
      if (value === 'Heading 1') layout.name = key;
      if (value && typeof value === 'object' && valuesOf(value).some(isSentinel)) layout.text = key;
    });
    if (!layout.name || !layout.text) return null;
    var text = heading[layout.text];
    var empty = Object.keys(text).filter(function (key) {
      if (isSentinel(text[key])) layout.color = key;
      return text[key] === undefined;
    });
    if (!layout.color || empty.length !== 1) return null;
    layout.unifill = empty[0];
    layout.rgb = Object.keys(text[layout.color]);
    return layout;
  }

  function colourObject(layout, rgb) {
    var out = {};
    layout.rgb.forEach(function (key, i) {
      out[key] = rgb[i];
    });
    return out;
  }

  function isNeutral(layout, color) {
    var values = layout.rgb.map(function (key) {
      return color[key];
    });
    return values[0] === values[1] && values[1] === values[2];
  }

  function patchDefaultStyles() {
    var word = window.AscWord;
    if (!word || typeof word.setDefaultHeadingColor !== 'function') return;
    var ink = channels(palette.styles['Heading 1']);
    var list = null;
    try {
      word.setDefaultHeadingColor(1, 2, 3);
      list = Object.keys(word).map(function (key) {
        return read(word, key);
      }).filter(function (value) {
        return Array.isArray(value) && value.some(function (item) {
          return item && typeof item === 'object' && valuesOf(item).indexOf('Heading 1') >= 0;
        });
      })[0];
      var layout = list && defaultStyleLayout(list);
      if (!layout) throw new Error('default styles');
      list.forEach(function (item) {
        var text = item[layout.text];
        var color = text && text[layout.color];
        var target = styleColour(item[layout.name]);
        if (!color || typeof color !== 'object') return;
        if (!isSentinel(color) && (!target || isNeutral(layout, color))) return;
        text[layout.color] = colourObject(layout, channels(target || palette.ink));
        text[layout.unifill] = undefined;
      });
    } catch (e) {
      word.setDefaultHeadingColor(ink[0], ink[1], ink[2]);
    }
  }

  function prototypeMethod(space, test) {
    var found = null;
    Object.keys(space).some(function (key) {
      var fn = read(space, key);
      var proto = typeof fn === 'function' && fn.prototype;
      if (!proto) return false;
      Object.getOwnPropertyNames(proto).some(function (name) {
        var own = Object.getOwnPropertyDescriptor(proto, name);
        if (own && typeof own.value === 'function' && test(sourceOf(own.value))) found = {proto: proto, name: name};
        return found;
      });
      return found;
    });
    return found;
  }

  function namespaceFunction(space, test) {
    return Object.keys(space).filter(function (key) {
      var fn = read(space, key);
      return typeof fn === 'function' && test(sourceOf(fn));
    })[0];
  }

  function uniColor(api, hex) {
    var rgb = channels(hex);
    var wrapper = builder(api).CreateRGBColor(rgb[0], rgb[1], rgb[2]);
    return valuesOf(wrapper).filter(function (value) {
      return value && typeof value === 'object';
    })[0];
  }

  function chartColour(index) {
    var base = channels(palette.chart[index % palette.chart.length]);
    var round = Math.floor(index / palette.chart.length) % 4;
    if (round === 1) return hexOf(mix(base, [0, 0, 0], 0.35));
    if (round === 2) return hexOf(mix(base, [255, 255, 255], 0.4));
    if (round === 3) return hexOf(mix(base, [0, 0, 0], 0.6));
    return hexOf(base);
  }

  function patchChartColours() {
    var found = prototypeMethod(window.AscFormat, function (source) {
      return source.indexOf('"acrossLinearReversed"===') >= 0 && source.indexOf('"cycle"') >= 0;
    });
    if (!found) return;
    var original = found.proto[found.name];
    found.proto[found.name] = function (count) {
      var colors = original.apply(this, arguments);
      try {
        if (this.id !== CHART_COLOURS_ID || !engine || !Array.isArray(colors) || !stockTheme(engine)) return colors;
        var Kind = colors[0] && colors[0].constructor;
        var out = colors.map(function (color, index) {
          return uniColor(engine, chartColour(index));
        });
        return out.every(function (color) {
          return color && color.constructor === Kind;
        }) ? out : colors;
      } catch (e) {
        return colors;
      }
    };
  }

  function patchShapeStyle() {
    var format = window.AscFormat;
    var key = namespaceFunction(format, function (source) {
      return source.indexOf('"shade"') >= 0 && source.indexOf('15:12') >= 0;
    });
    var lines = Object.keys(format).map(function (name) {
      return read(format, name);
    }).filter(function (value) {
      return value && typeof value === 'object' && value.bracePair === true && value.line === true;
    })[0];
    if (!key || !lines) return;
    var original = format[key];
    var setters = null;
    format[key] = function (preset) {
      var style = original.apply(this, arguments);
      try {
        if (!engine || !defaultsApply(engine)) return style;
        var fields = Object.keys(style).filter(function (field) {
          var value = style[field];
          return value && typeof value === 'object' && typeof value.setColor === 'function';
        });
        setters = setters || recordingSetters(Object.getPrototypeOf(style), fields);
        if (fields.length !== 4 || !setters) return style;
        var line = typeof preset === 'string' && lines[preset] === true;
        [line ? palette.line : palette.shape.line, palette.shape.fill, palette.shape.fill].forEach(function (hex, i) {
          var ref = style[fields[i]];
          ref.setColor(uniColor(engine, hex));
          style[setters[i]](ref);
        });
      } catch (e) {
      }
      return style;
    };
  }

  function recordingSetters(proto, fields) {
    var names = fields.slice(0, 3).map(function (field) {
      return Object.getOwnPropertyNames(proto).filter(function (name) {
        var own = Object.getOwnPropertyDescriptor(proto, name);
        var source = own && typeof own.value === 'function' ? sourceOf(own.value).replace(/\s+/g, '') : '';
        return source.length < 200 && source.indexOf('History') >= 0 && source.indexOf(';this.' + field + '=') >= 0;
      });
    });
    return names.every(function (found) {
      return found.length === 1;
    }) ? names.map(function (found) {
      return found[0];
    }) : null;
  }

  function decimal(hex) {
    return parseInt(String(hex).replace('#', ''), 16);
  }

  var cellPresetsDone = false;

  function recolourCellPresets(api) {
    var conditional = palette.conditional;
    var presets = conditional && typeof api.asc_getCFPresets === 'function' ? api.asc_getCFPresets() : null;
    var kinds = window.Asc.c_oAscCFRuleTypeSettings;
    if (!presets || !kinds || cellPresetsDone) return;
    var bars = presets[kinds.dataBar];
    var negative = decimal(conditional.negative);
    (bars || []).forEach(function (bar, index) {
      var color = decimal(conditional.bars[index % conditional.bars.length]);
      if (bar[1] !== null && bar[1] !== undefined) bar[1] = color;
      bar[2] = color;
      if (bar[4] !== null && bar[4] !== undefined) bar[4] = negative;
      bar[5] = negative;
    });
    var scale = conditional.scale;
    var stock = {16279915: scale.low, 16771972: scale.mid, 6536827: scale.high, 16579839: scale.blank, 5933766: scale.cool, 16773020: scale.mid};
    (presets[kinds.colorScale] || []).forEach(function (points) {
      points.forEach(function (point) {
        if (stock[point[2]]) point[2] = decimal(stock[point[2]]);
      });
    });
    var formats = presets[kinds.format];
    if (formats) {
      conditional.highlight.forEach(function (preset, index) {
        formats[index] = preset.map(function (value) {
          return value || undefined;
        });
      });
    }
    cellPresetsDone = true;
  }

  function attach() {
    if (engine) return;
    engine = (window.DocsBridge && window.DocsBridge.api) || null;
    if (!engine) return;
    if (isWordApi(engine)) {
      engine.asc_registerCallback('asc_onFocusObject', onFocusObject);
    } else {
      engine.asc_registerCallback('asc_onDocumentContentReady', onOpened);
      ['asc_onCanUndoChanged', 'asc_onCanRedoChanged'].forEach(function (name) {
        engine.asc_registerCallback(name, function () {
          reportPalette(engine);
        });
      });
    }
    recolourCellPresets(engine);
  }

  function onEngineLoaded() {
    [patchDefaultStyles, patchChartColours, patchShapeStyle, patchPreviewTimers, patchApis, attach].forEach(function (step) {
      try {
        step();
      } catch (e) {
      }
    });
  }

  function patchApis() {
    [window.Asc.asc_docs_api, window.Asc.spreadsheet_api].forEach(function (Api) {
      if (!Api || !Api.prototype) return;
      patchCallbacks(Api.prototype);
      if (Api !== window.Asc.asc_docs_api) return patchCellGalleries(Api.prototype);
      if (/\/apps\/slide\//.test(location.pathname)) return;
      patchWordApi(Api.prototype);
      patchWordGalleries(Api.prototype);
    });
  }

  try {
    patchApis();
  } catch (e) {
  }

  var appendToHead = document.head.appendChild;
  document.head.appendChild = function (node) {
    if (node && node.tagName === 'SCRIPT' && /\/sdk-all\.js(\?|$)/.test(node.src || '') && typeof node.onload === 'function') {
      document.head.appendChild = appendToHead;
      var start = node.onload;
      node.onload = function () {
        onEngineLoaded();
        return start.apply(this, arguments);
      };
    }
    return appendToHead.apply(this, arguments);
  };
})();
