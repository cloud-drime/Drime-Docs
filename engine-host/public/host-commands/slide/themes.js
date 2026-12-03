/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: the editor's
 * presentation themes in place of the stock ones.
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
  var commands = host.commands;
  var post = host.post;

  var script = document.currentScript;
  var themesUrl = new URL('../../themes/', script ? script.src : location.href);

  function relativeTo(target) {
    var from = location.pathname.split('/').slice(0, -1);
    var to = target.pathname.split('/');
    var common = 0;
    while (common < from.length && common < to.length - 1 && from[common] === to[common]) common++;
    return new Array(from.length - common + 1).join('../') + to.slice(common).join('/');
  }

  var manifest = Array.isArray(window.DocsThemes) ? window.DocsThemes : null;
  var ready = false;
  var documentThemes = [];
  var currentIndex = 0;
  var deckScope = false;

  Object.defineProperty(window, 'DocsThemes', {
    configurable: true,
    get: function () {
      return manifest;
    },
    set: function (value) {
      manifest = Array.isArray(value) ? value : null;
      publishList();
      publishCurrent();
    },
  });

  api.SetThemesPath(relativeTo(themesUrl));

  function themeList() {
    return (manifest || []).map(function (entry) {
      return {
        id: entry.id,
        name: entry.name,
        index: entry.index,
        dark: entry.dark,
        fonts: entry.fonts,
        colors: entry.colors,
        thumbnail: new URL(entry.thumbnail, themesUrl).href,
      };
    });
  }

  function find(predicate) {
    var list = manifest || [];
    for (var i = 0; i < list.length; i++) {
      if (predicate(list[i])) return list[i];
    }
    return null;
  }

  function currentTheme() {
    var info = currentIndex < 0 ? documentThemes[-currentIndex - 1] : null;
    var name = info && typeof info.get_Name === 'function' ? info.get_Name() : null;
    var entry = name
      ? find(function (theme) {
          return theme.name === name;
        })
      : null;
    return {id: entry ? entry.id : null, name: name, index: entry ? entry.index : -1};
  }

  function publish(name, value) {
    post({type: 'events', events: [{name: name, args: [value]}]});
  }

  function publishList() {
    if (ready && manifest) publish('slide:themes', themeList());
  }

  var published = '';

  function publishCurrent() {
    if (!ready || !documentThemes.length) return;
    var value = currentTheme();
    var key = JSON.stringify(value);
    if (key === published) return;
    published = key;
    publish('slide:theme', value);
  }

  function documentThemeList() {
    var builder = api.getJsApi && api.getJsApi();
    var presentation = builder && builder.GetPresentation();
    var firstSlide = {};
    for (var s = 0, count = presentation ? presentation.GetSlidesCount() : 0; s < count; s++) {
      var id = presentation.GetSlideByIndex(s).GetLayout().GetMaster().GetInternalId();
      if (!(id in firstSlide)) firstSlide[id] = s;
    }
    return documentThemes.map(function (info, i) {
      var master = presentation && presentation.GetMaster(i);
      var slide = master ? firstSlide[master.GetInternalId()] : undefined;
      return {index: info.get_Index(), name: info.get_Name(), slide: slide === undefined ? null : slide};
    });
  }

  api.asc_registerCallback('asc_onInitEditorStyles', function (lists) {
    documentThemes = (lists && lists[1]) || [];
    if (ready) publish('slide:document-themes', documentThemeList());
    publishCurrent();
  });

  api.asc_registerCallback('asc_onUpdateThemeIndex', function (index) {
    currentIndex = index;
    publishCurrent();
  });

  api.asc_registerCallback('asc_onDocumentContentReady', function () {
    ready = true;
    publishList();
    if (documentThemes.length) publish('slide:document-themes', documentThemeList());
    publishCurrent();
  });

  var proto = Object.getPrototypeOf(api);
  var endLoadTheme = proto.EndLoadTheme;
  if (typeof endLoadTheme === 'function') {
    var applyLoadedTheme = function () {
      if (!deckScope) return endLoadTheme.apply(this, arguments);
      deckScope = false;
      var page = api.getCurrentPage();
      api.SelectAllSlides();
      try {
        return endLoadTheme.apply(this, arguments);
      } finally {
        api.goToPage(page);
      }
    };
    Object.getOwnPropertyNames(proto).forEach(function (key) {
      var value;
      try {
        value = proto[key];
      } catch (e) {
        return;
      }
      if (value === endLoadTheme) api[key] = applyLoadedTheme;
    });
  }

  commands.slideThemes = function () {
    return {themes: themeList(), current: currentTheme()};
  };

  commands.slideCurrentTheme = currentTheme;

  function change(index, scope) {
    deckScope = scope !== 'selection';
    var started = api.ChangeTheme(index, true);
    if (!started) deckScope = false;
    return !!started;
  }

  commands.slideApplyTheme = function (id, scope) {
    var entry = find(function (theme) {
      return theme.id === id;
    });
    if (!entry) throw new Error('Unknown theme ' + id);
    return change(entry.index, scope);
  };

  commands.slideDocumentThemes = documentThemeList;

  commands.slideApplyDocumentTheme = function (index, scope) {
    if (!(index < 0 && -index <= documentThemes.length)) throw new Error('Unknown document theme ' + index);
    return change(index, scope);
  };

  var imported = {};
  var importedCount = 0;

  function answerImports() {
    var open = XMLHttpRequest.prototype.open;
    if (open.themeImports) return;
    var patched = function (method, url) {
      var match = /\/theme(\d+)\/theme\.bin(?:[?#]|$)/.exec(String(url));
      var blob = match && imported[Number(match[1]) - 1];
      if (blob) arguments[1] = blob;
      return open.apply(this, arguments);
    };
    patched.themeImports = true;
    XMLHttpRequest.prototype.open = patched;
  }

  function importBinary(binary, scope) {
    var index = (manifest || []).length + importedCount++;
    imported[index] = URL.createObjectURL(new Blob([binary], {type: 'application/octet-stream'}));
    answerImports();
    return change(index, scope);
  }

  commands.slideImportTheme = function (binary, scope) {
    if (typeof binary !== 'string' || binary.indexOf('PPTY;') !== 0) throw new Error('Not a presentation');
    return importBinary(binary, scope);
  };

  var CRC_TABLE = (function () {
    var table = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    var crc = 0xffffffff;
    for (var i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
  }

  function inflate(bytes) {
    var stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Response(stream).arrayBuffer().then(function (buffer) {
      return new Uint8Array(buffer);
    });
  }

  function readZip(bytes) {
    var view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    var end = bytes.length - 22;
    while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) return Promise.reject(new Error('Not a zip package'));
    var count = view.getUint16(end + 10, true);
    var at = view.getUint32(end + 16, true);
    var entries = [];
    for (var i = 0; i < count; i++) {
      var method = view.getUint16(at + 10, true);
      var packed = view.getUint32(at + 20, true);
      var nameLength = view.getUint16(at + 28, true);
      var offset = view.getUint32(at + 42, true);
      var name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength));
      var start = offset + 30 + view.getUint16(offset + 26, true) + view.getUint16(offset + 28, true);
      entries.push({name: name, method: method, data: bytes.subarray(start, start + packed)});
      at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    }
    return Promise.all(
      entries.map(function (entry) {
        return (entry.method === 8 ? inflate(entry.data) : Promise.resolve(entry.data)).then(function (data) {
          return {name: entry.name, data: data};
        });
      }),
    );
  }

  function writeZip(files) {
    var parts = [];
    var directory = [];
    var offset = 0;
    files.forEach(function (file) {
      var name = new TextEncoder().encode(file.name);
      var crc = crc32(file.data);
      var local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true);
      local.setUint16(4, 20, true);
      local.setUint16(6, 0x0800, true);
      local.setUint32(14, crc, true);
      local.setUint32(18, file.data.length, true);
      local.setUint32(22, file.data.length, true);
      local.setUint16(26, name.length, true);
      parts.push(new Uint8Array(local.buffer), name, file.data);
      var central = new DataView(new ArrayBuffer(46));
      central.setUint32(0, 0x02014b50, true);
      central.setUint16(4, 20, true);
      central.setUint16(6, 20, true);
      central.setUint16(8, 0x0800, true);
      central.setUint32(16, crc, true);
      central.setUint32(20, file.data.length, true);
      central.setUint32(24, file.data.length, true);
      central.setUint16(28, name.length, true);
      central.setUint32(42, offset, true);
      directory.push(new Uint8Array(central.buffer), name);
      offset += 30 + name.length + file.data.length;
    });
    var size = directory.reduce(function (total, part) {
      return total + part.length;
    }, 0);
    var end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, size, true);
    end.setUint32(16, offset, true);
    return new Blob(parts.concat(directory, [new Uint8Array(end.buffer)])).arrayBuffer().then(function (buffer) {
      return new Uint8Array(buffer);
    });
  }

  var PRESENTATION_MAIN = 'application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml';

  function themeFileToPresentation(bytes) {
    return readZip(bytes).then(function (files) {
      var text = function (data) {
        return new TextDecoder().decode(data);
      };
      var byName = {};
      files.forEach(function (file) {
        byName[file.name] = file;
      });
      if (!byName['theme/presentation.xml']) throw new Error('No slide master in this theme');
      var out = [];
      files.forEach(function (file) {
        if (file.name === '[Content_Types].xml' || file.name === '_rels/.rels' || /themeManager/.test(file.name)) return;
        if (file.name.indexOf('theme/') === 0) out.push({name: 'ppt/' + file.name.slice(6), data: file.data});
        else if (file.name.indexOf('docProps/') === 0) out.push(file);
      });
      var types = text(byName['[Content_Types].xml'].data)
        .replace(/<Override [^>]*themeManager[^>]*\/>/g, '')
        .replace(/PartName="\/theme\//g, 'PartName="/ppt/')
        .replace(/(<Override [^>]*PartName="\/ppt\/presentation\.xml"[^>]*ContentType=")[^"]*"/, '$1' + PRESENTATION_MAIN + '"')
        .replace(/(<Override [^>]*ContentType=")[^"]*("[^>]*PartName="\/ppt\/presentation\.xml")/, '$1' + PRESENTATION_MAIN + '$2');
      if (types.indexOf('/ppt/presentation.xml') < 0) {
        types = types.replace('</Types>', '<Override PartName="/ppt/presentation.xml" ContentType="' + PRESENTATION_MAIN + '"/></Types>');
      }
      var rels =
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>' +
        '</Relationships>';
      out.unshift({name: '_rels/.rels', data: new TextEncoder().encode(rels)});
      out.unshift({name: '[Content_Types].xml', data: new TextEncoder().encode(types)});
      return writeZip(out);
    });
  }

  var converter = null;

  function findConverter() {
    if (converter) return converter;
    var names = {};
    for (var p = Object.getPrototypeOf(api); p && p !== Object.prototype; p = Object.getPrototypeOf(p)) {
      Object.getOwnPropertyNames(p).forEach(function (name) {
        names[name] = true;
      });
    }
    Object.keys(names).some(function (name) {
      var fn;
      try {
        fn = api[name];
      } catch (e) {
        return false;
      }
      if (typeof fn !== 'function' || fn.length !== 2) return false;
      var source = String(fn);
      if (source.indexOf('output.bin') < 0) return false;
      var folded = /=\s*Asc\.([\w$]+)\.([\w$]+)/.exec(source);
      var table = folded && window.Asc[folded[1]];
      if (!table || table[folded[2]] !== Asc.c_oAscFileType.CANVAS_WORD) return false;
      converter = {fn: fn, table: table, key: folded[2]};
      return true;
    });
    return converter;
  }

  function convertToBinary(bytes, format) {
    var found = findConverter();
    if (!found) return Promise.reject(new Error('No converter'));
    return new Promise(function (resolve, reject) {
      var before = {};
      Object.keys(api).forEach(function (key) {
        before[key] = api[key];
      });
      var word = found.table[found.key];
      var state = null;
      var settle = function (url) {
        if (state && api[state]) api[state] = null;
        if (url) resolve(url);
        else reject(new Error('The file could not be converted'));
      };
      found.table[found.key] = Asc.c_oAscFileType.CANVAS_PRESENTATION;
      try {
        found.fn.call(api, {data: bytes, format: format}, settle);
      } finally {
        found.table[found.key] = word;
      }
      Object.keys(api).some(function (key) {
        if (before[key] == null && api[key] && typeof api[key] === 'object') {
          state = key;
          return true;
        }
        return false;
      });
      if (!state) reject(new Error('The conversion did not start'));
    }).then(function (url) {
      return fetch(url).then(function (response) {
        if (!response.ok) throw new Error('The converted file could not be read');
        return response.arrayBuffer();
      });
    });
  }

  function importFile(name, buffer, scope) {
    var format = String(name).split('.').pop().toLowerCase();
    return Promise.resolve()
      .then(function () {
        var bytes = new Uint8Array(buffer);
        return format === 'thmx' ? themeFileToPresentation(bytes) : bytes;
      })
      .then(function (data) {
        return convertToBinary(data, format === 'thmx' ? 'pptx' : format);
      })
      .then(function (binary) {
        if (!importBinary(binary, scope)) throw new Error('The theme could not be applied');
      });
  }

  var parentOrigin = new URLSearchParams(location.search).get('parentOrigin') || '';

  window.addEventListener('message', function (event) {
    var message = event.data;
    if (event.source !== window.parent || event.origin !== parentOrigin) return;
    if (!message || message.protocol !== 'drime-docs/1' || message.type !== 'theme-upload') return;
    importFile(message.name, message.buffer, message.scope).then(
      function () {
        post({type: 'theme-upload-done', id: message.id});
      },
      function (error) {
        post({type: 'theme-upload-done', id: message.id, error: String((error && error.message) || error)});
      },
    );
  });
})();
