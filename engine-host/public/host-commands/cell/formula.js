/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: spreadsheet formula
 * bar layout, formula catalogue, autocomplete, function wizard, named
 * ranges, watches, reference colours and error flags.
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
  var emit = host.emit;

  var api = host.api;
  var commands = host.commands;
  var post = host.post;
  var root = document.documentElement;
  var TYPE = Asc.c_oAscPopUpSelectorType;

  function px(value) {
    return Math.max(0, Math.round(Number(value) || 0)) + 'px';
  }

  function relayout() {
    api.asc_Resize && api.asc_Resize();
  }

  var relayoutQueued = false;

  function queueRelayout() {
    if (relayoutQueued) return;
    relayoutQueued = true;
    requestAnimationFrame(function () {
      relayoutQueued = false;
      relayout();
    });
  }

  var stripHeight = 0;

  function stripRow() {
    return parseFloat(getComputedStyle(root).getPropertyValue('--strip-row')) || 44;
  }

  commands.cellStrip = function (layout) {
    layout = layout || {};
    if (layout.start !== undefined) root.style.setProperty('--strip-start', px(layout.start));
    if (layout.end !== undefined) root.style.setProperty('--strip-end', px(layout.end));
    if (layout.row !== undefined) root.style.setProperty('--strip-row', px(layout.row));
    if (layout.height !== undefined) return commands.cellStripHeight(layout.height);
    relayout();
    return stripState();
  };

  commands.cellStripHeight = function (height) {
    var row = stripRow();
    var next = Math.max(row, Math.round(Number(height) || row));
    if (next !== stripHeight) {
      stripHeight = next;
      root.style.setProperty('--strip-height', next + 'px');
      root.classList.toggle('strip-expanded', next > row + 1);
      queueRelayout();
    }
    return stripState();
  };

  function stripState() {
    var strip = document.getElementById('formula-strip');
    return {expanded: root.classList.contains('strip-expanded'), height: strip ? strip.offsetHeight : 0};
  }

  commands.cellGoTo = function (reference) {
    var value = String(reference || '').trim();
    if (!value) return false;
    api.asc_findCell(value);
    return true;
  };

  var FORMULA_LANGS = ['en', 'be', 'bg', 'ca', 'zh', 'zh-tw', 'cs', 'da', 'nl', 'fi', 'fr', 'de', 'el', 'hu', 'hy', 'id', 'it', 'ja', 'ko', 'lv', 'lo', 'nb', 'pl', 'pt-br', 'pt', 'ro', 'ru', 'sr', 'sr-cyrl', 'sk', 'sl', 'sv', 'es', 'tr', 'uk', 'vi'];
  var FORMULA_FILES = '/web-apps/apps/spreadsheeteditor/main/resources/formula-lang/';
  var descriptions = {};
  var catalogue = null;
  var catalogueLang = 'en';
  var functionLang = 'en';

  function formulaLang(lang) {
    var value = String(lang || 'en').toLowerCase().replace('_', '-');
    if (FORMULA_LANGS.indexOf(value) < 0) value = value.split('-')[0];
    return FORMULA_LANGS.indexOf(value) < 0 ? 'en' : value;
  }

  function fetchJson(url) {
    return fetch(url)
      .then(function (response) {
        return response.ok ? response.json() : null;
      })
      .catch(function () {
        return null;
      });
  }

  function customArguments(custom, separator) {
    var list = (custom && custom.asc_getArg && custom.asc_getArg()) || [];
    return (
      '(' +
      list
        .map(function (item) {
          return item.asc_getIsOptional() ? '[' + item.asc_getName() + ']' : item.asc_getName();
        })
        .join(separator + ' ') +
      ')'
    );
  }

  function buildCatalogue() {
    var separator = api.asc_getFunctionArgumentSeparator();
    var functions = {};
    var groups = [];
    (api.asc_getFormulasInfo() || []).forEach(function (group) {
      var id = group.asc_getGroupName();
      var names = group.asc_getFormulasArray().map(function (formula) {
        var name = formula.asc_getName();
        var info = descriptions[name];
        var custom = info ? null : api.asc_getCustomFunctionInfo && api.asc_getCustomFunctionInfo(name);
        functions[name] = {
          name: name,
          locale: formula.asc_getLocaleName() || name,
          group: id,
          args: info ? info.a.replace(/[,;]/g, separator) : customArguments(custom, separator),
          description: info ? info.d : (custom && custom.asc_getDescription && custom.asc_getDescription()) || '',
          argDescriptions: info && info.ad ? info.ad.split('!') : [],
          custom: !info && !!custom,
        };
        return name;
      });
      if (names.length) groups.push({id: id, functions: names});
    });
    catalogue = {lang: catalogueLang, functionLang: functionLang, separator: separator, groups: groups, functions: functions};
    return catalogue;
  }

  function publishCatalogue() {
    emit('cell:formulas', buildCatalogue());
  }

  function loadDescriptions() {
    var config = host.config();
    catalogueLang = formulaLang(config && config.editorConfig && config.editorConfig.lang);
    var english = fetchJson(FORMULA_FILES + 'en_desc.json');
    var local = catalogueLang === 'en' ? Promise.resolve(null) : fetchJson(FORMULA_FILES + catalogueLang + '_desc.json');
    return Promise.all([english, local]).then(function (found) {
      descriptions = Object.assign({}, found[0] || {}, found[1] || {});
      publishCatalogue();
    });
  }

  commands.cellFormulaCatalogue = function () {
    return catalogue;
  };

  commands.cellFormulaLanguage = function (lang) {
    var next = lang ? formulaLang(lang) : 'en';
    if (next === functionLang) return next;
    functionLang = next;
    var apply = function (names) {
      api.asc_setLocalization(names || undefined, names ? next : 'en');
      if (!names) functionLang = 'en';
      publishCatalogue();
    };
    if (next === 'en') apply(null);
    else fetchJson(FORMULA_FILES + next + '.json').then(apply);
    return next;
  };

  api.asc_registerCallback('asc_onAddCustomFunction', function () {
    if (catalogue) publishCatalogue();
  });

  var complete = null;
  var argumentHelp = null;
  var hint = null;
  var sequence = 0;

  function anchor(offset) {
    var bar = document.getElementById('ce-scroll-content');
    if (bar && document.activeElement === bar) {
      var field = (document.getElementById('ce-cell-content') || bar).getBoundingClientRect();
      return {x: field.left, y: field.bottom + 4, top: field.top, bar: true};
    }
    var coord = api.asc_getActiveCellCoord();
    var area = document.getElementById('editor_sdk');
    if (!coord || !area) return null;
    var box = area.getBoundingClientRect();
    var top = box.top + Math.max(0, coord.asc_getY());
    return {
      x: box.left + coord.asc_getX() + (offset ? offset[0] : 0),
      y: top + coord.asc_getHeight() + (offset ? offset[1] : 0) + 2,
      top: top,
      bar: false,
    };
  }

  function rank(type) {
    return type === TYPE.TableThisRow ? 0 : type === TYPE.TableColumnName ? 1 : 2;
  }

  function sortItems(items) {
    return items.sort(function (a, b) {
      if (a.type === b.type && a.type === TYPE.TableColumnName) return 0;
      if (rank(a.type) !== rank(b.type)) return rank(a.type) - rank(b.type);
      var left = a.name.toLocaleUpperCase();
      var right = b.name.toLocaleUpperCase();
      return left < right ? -1 : left > right ? 1 : 0;
    });
  }

  function publishComplete() {
    emit('cell:formula-complete', complete);
  }

  function closeComplete() {
    if (!complete) return;
    complete = null;
    publishComplete();
  }

  function showComplete(list, offset) {
    var items = null;
    if (list && list.length) {
      items = sortItems(
        list.map(function (entry) {
          var name = entry.asc_getName(true);
          var type = entry.asc_getType();
          return {name: name, type: type, origin: type === TYPE.Func ? api.asc_getFormulaNameByLocale(name) : name};
        }),
      );
    } else if (argumentHelp && argumentHelp.length) {
      items = argumentHelp
        .filter(function (entry) {
          return entry && entry.length;
        })
        .map(function (entry) {
          return {name: String(entry[0]), label: entry[1] ? String(entry[1]) : '', type: TYPE.FuncConstant, origin: String(entry[0])};
        });
    }
    if (!items || !items.length) return closeComplete();
    complete = {seq: ++sequence, items: items, active: 0, anchor: anchor(offset)};
    publishComplete();
  }

  function pick(index) {
    var item = complete && complete.items[index];
    closeComplete();
    if (!item) return false;
    setTimeout(function () {
      api.asc_insertInCell(item.name, item.type, false);
    }, 0);
    return true;
  }

  commands.cellFormulaComplete = function (index) {
    return pick(Number(index) || 0);
  };

  api.asc_registerCallback('asc_onFormulaCompleteMenu', function (list, offset) {
    setTimeout(function () {
      showComplete(list, offset);
    }, 0);
  });

  api.asc_registerCallback('asc_onFormulaInfo', function (name, offset, info) {
    argumentHelp = info && info.asc_getActiveArgHelpList ? info.asc_getActiveArgHelpList() : null;
    if (!name) {
      if (hint) {
        hint = null;
        emit('cell:formula-hint', null);
      }
      return;
    }
    hint = {
      seq: ++sequence,
      name: name,
      locale: api.asc_getFormulaLocaleName(name) || name,
      min: info ? info.asc_getArgumentMin() : 0,
      max: info ? info.asc_getArgumentMax() : 0,
      types: (info && info.asc_getArgumentsType()) || null,
      active: (info && info.asc_getActiveArgPos()) || 0,
      count: (info && info.asc_getActiveArgsCount()) || 0,
      anchor: anchor(null),
    };
    emit('cell:formula-hint', hint);
  });

  api.asc_registerCallback('asc_onEditCell', function (state) {
    if (state !== Asc.c_oAscCellEditorState.editEnd) return;
    closeComplete();
    argumentHelp = null;
    if (hint) {
      hint = null;
      emit('cell:formula-hint', null);
    }
    var input = document.getElementById('ce-scroll-content');
    barCaret = null;
    if (input && document.activeElement === input) {
      input.blur();
      api.asc_enableKeyEvents(true);
    }
  });

  var barCaret = null;

  function formulaBar() {
    var bar = document.getElementById('ce-scroll-content');
    return bar && document.activeElement === bar ? bar : null;
  }

  function caretOffset(bar) {
    var selection = window.getSelection();
    if (!selection || !selection.rangeCount) return null;
    var range = selection.getRangeAt(0);
    if (!bar.contains(range.endContainer)) return null;
    var before = document.createRange();
    before.selectNodeContents(bar);
    before.setEnd(range.endContainer, range.endOffset);
    return before.toString().length;
  }

  function placeCaret(bar, offset) {
    var walker = document.createTreeWalker(bar, NodeFilter.SHOW_TEXT);
    var left = offset;
    var node = walker.nextNode();
    while (node) {
      if (left <= node.length) {
        var range = document.createRange();
        range.setStart(node, left);
        range.collapse(true);
        var selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        return;
      }
      left -= node.length;
      node = walker.nextNode();
    }
  }

  document.addEventListener('selectionchange', function () {
    var bar = formulaBar();
    var offset = bar && caretOffset(bar);
    if (bar && offset !== null) barCaret = {offset: offset, length: bar.textContent.length};
  });

  var barInput = document.getElementById('ce-scroll-content');

  var TOKENS = /"(?:[^"]|"")*"|(?<![\w.$])((?:'(?:[^']|'')+'|[A-Za-z_][\w.]*)!)?(\$?[A-Za-z]{1,3}\$?\d+(?::\$?[A-Za-z]{1,3}\$?\d+)?|\$?[A-Za-z]{1,3}:\$?[A-Za-z]{1,3}|\$?\d+:\$?\d+)(?![\w.(!])|(?<![\w.$!])[A-Za-z_\\][\w.]*(?![\w.(!])/g;
  var idleText = '';
  var definedNames = null;

  function sheetOf(prefix) {
    var name = prefix.slice(0, -1);
    return name.charAt(0) === "'" ? name.slice(1, -1).replace(/''/g, "'") : name;
  }

  function onActiveSheet(sheet) {
    return !sheet || sheet.toLowerCase() === String(api.asc_getWorksheetName(api.asc_getActiveWorksheetIndex())).toLowerCase();
  }

  function namedTargets() {
    if (definedNames) return definedNames;
    definedNames = {};
    list(api.asc_getDefinedNames(Asc.c_oAscGetDefinedNamesList.WorksheetWorkbook, true)).forEach(function (value) {
      definedNames[String(value.asc_getName(true)).toLowerCase()] = value.asc_getRef() || '';
    });
    return definedNames;
  }

  function referenceKey(token, prefix, reference) {
    if (reference) return onActiveSheet(prefix ? sheetOf(prefix) : '') ? reference.replace(/\$/g, '').toUpperCase() : null;
    var target = namedTargets()[token.toLowerCase()];
    if (!target) return null;
    var split = target.lastIndexOf('!');
    var sheet = split > 0 ? sheetOf(target.slice(0, split + 1)) : '';
    return onActiveSheet(sheet) ? target.slice(split + 1).replace(/\$/g, '').toUpperCase() : null;
  }

  function colourIdleBar() {
    var bar = document.getElementById('ce-scroll-content');
    if (!bar || editing || document.activeElement === bar) return;
    var text = bar.textContent;
    if (text.charAt(0) !== '=' || (text === idleText && bar.querySelector('span[data-ref]'))) return;
    idleText = text;
    var keys = {};
    var count = 0;
    Array.prototype.slice.call(bar.children).forEach(function (line) {
      var source = line.textContent;
      var fragment = document.createDocumentFragment();
      var cursor = 0;
      var coloured = false;
      var match;
      TOKENS.lastIndex = 0;
      while ((match = TOKENS.exec(source))) {
        if (match[0].charAt(0) === '"') continue;
        var key = referenceKey(match[0], match[1], match[2]);
        if (!key) continue;
        if (!(key in keys)) keys[key] = count++;
        fragment.appendChild(document.createTextNode(source.slice(cursor, match.index)));
        var span = document.createElement('span');
        span.setAttribute('data-ref', '');
        span.style.color = referenceColour(keys[key]);
        span.textContent = match[0];
        fragment.appendChild(span);
        cursor = match.index + match[0].length;
        coloured = true;
      }
      if (!coloured) return;
      fragment.appendChild(document.createTextNode(source.slice(cursor)));
      line.textContent = '';
      line.appendChild(fragment);
    });
  }

  api.asc_registerCallback('asc_onRefreshDefNameList', function () {
    definedNames = null;
  });

  new MutationObserver(function () {
    if (!editing) colourIdleBar();
    var bar = formulaBar();
    if (!bar || !barCaret || !barCaret.offset) return;
    var offset = caretOffset(bar);
    if (offset !== null && offset !== 0) return;
    var length = bar.textContent.length;
    var target = Math.max(0, Math.min(length, barCaret.offset + length - barCaret.length));
    placeCaret(bar, target);
    barCaret = {offset: target, length: length};
  }).observe(barInput, {childList: true, subtree: true, characterData: true});

  barInput.addEventListener('input', function (event) {
    if (!event.isTrusted || event.isComposing) return;
    barInput.dispatchEvent(new MouseEvent('mouseup', {bubbles: false}));
    if (window.PointerEvent) barInput.dispatchEvent(new PointerEvent('pointerup', {bubbles: false}));
  });

  window.addEventListener(
    'keydown',
    function (event) {
      if (event.key === 'F3' && event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey) {
        event.preventDefault();
        event.stopImmediatePropagation();
        post({type: 'shortcut', id: 'formula.function-dialog'});
        return;
      }
      if (!complete || event.isComposing) return;
      var handled = true;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        var count = complete.items.length;
        complete.active = (complete.active + (event.key === 'ArrowDown' ? 1 : count - 1)) % count;
        publishComplete();
      } else if (event.key === 'Tab' || (event.key === 'Enter' && !event.ctrlKey && !event.altKey && !event.metaKey)) {
        pick(complete.active);
      } else if (event.key === 'Escape') {
        closeComplete();
      } else {
        handled = false;
      }
      if (handled) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true,
  );

  function list(value) {
    return Array.isArray(value) ? value : [];
  }

  api.asc_registerCallback('asc_onSendFunctionWizardInfo', function (props) {
    closeComplete();
    if (!props) {
      emit('cell:formula-wizard', {seq: ++sequence, mode: 'pick'});
      return;
    }
    var name = props.asc_getName();
    var origin = api.asc_getFormulaNameByLocale(name);
    emit('cell:formula-wizard', {
      seq: ++sequence,
      mode: 'arguments',
      name: name,
      origin: origin,
      min: props.asc_getArgumentMin(),
      max: props.asc_getArgumentMax(),
      types: list(props.asc_getArgumentsType()),
      values: list(props.asc_getArgumentsValue()),
      results: list(props.asc_getArgumentsResult()),
      functionResult: props.asc_getFunctionResult(),
      formulaResult: props.asc_getFormulaResult(),
    });
  });

  commands.cellFormulaArguments = function (values, index, type, origin, end) {
    var args = list(values).map(function (value) {
      return value == null ? undefined : value;
    });
    var result = api.asc_insertArgumentsInFormula(args, index, type, origin, !!end);
    if (!result) return null;
    return {
      results: list(result.asc_getArgumentsResult()),
      values: list(result.asc_getArguments && result.asc_getArguments()),
      functionResult: result.asc_getFunctionResult(),
      formulaResult: result.asc_getFormulaResult(),
    };
  };

  commands.cellFormulaWizardRange = function (values, index) {
    var args = list(values).map(function (value) {
      return value == null ? undefined : value;
    });
    api.asc_insertArgumentsInFormula(args, index);
    return true;
  };

  api.asc_registerCallback('asc_onSelectionRangeChanged', function (name) {
    emit('cell:formula-range', {seq: ++sequence, name: String(name || '')});
  });

  commands.cellCheckRange = function (value, type) {
    var dialog = type == null ? Asc.c_oAscSelectionDialogType.Chart : type;
    return api.asc_checkDataRange(dialog, String(value || ''), false) !== Asc.c_oAscError.ID.DataRangeError;
  };

  commands.cellCurrentRange = function () {
    var sheet = api.asc_getEscapeSheetName(api.asc_getWorksheetName(api.asc_getActiveWorksheetIndex()));
    return sheet + '!' + api.asc_getActiveRangeStr(Asc.referenceType.A);
  };

  function plainName(value) {
    var lock = value.asc_getIsLock();
    return {
      name: value.asc_getName(true),
      scope: value.asc_getScope() == null ? null : value.asc_getScope(),
      ref: value.asc_getRef() || '',
      type: value.asc_getType() || 0,
      locked: lock !== null && lock !== undefined,
    };
  }

  function engineName(value) {
    return new Asc.asc_CDefName(
      value.name,
      value.ref,
      value.scope == null ? null : value.scope,
      value.type || Asc.c_oAscDefNameType.none,
      undefined,
      undefined,
      undefined,
      true,
    );
  }

  commands.cellDefinedNames = function (kind) {
    var lists = Asc.c_oAscGetDefinedNamesList;
    var scope = kind === 'sheet' ? lists.WorksheetWorkbook : lists.All;
    return list(api.asc_getDefinedNames(scope, kind === 'sheet')).map(plainName);
  };

  commands.cellDefaultName = function () {
    var value = api.asc_getDefaultDefinedName();
    return value ? plainName(value) : null;
  };

  commands.cellCheckName = function (name, scope) {
    var result = api.asc_checkDefinedName(String(name || ''), scope == null ? null : scope);
    return {ok: result.asc_getStatus() === true, reason: result.asc_getReason()};
  };

  commands.cellSaveName = function (value, previous) {
    if (previous) api.asc_editDefinedNames(engineName(previous), engineName(value));
    else api.asc_setDefinedNames(engineName(value));
    return true;
  };

  commands.cellDeleteName = function (value) {
    api.asc_delDefinedNames(engineName(value));
    return true;
  };

  api.asc_registerCallback('asc_onRefreshDefNameList', function () {
    emit('cell:formula-names', {seq: ++sequence});
  });

  api.asc_registerCallback('asc_onLockDefNameManager', function (state) {
    emit('cell:formula-names-locked', state === Asc.c_oAscDefinedNameReason.LockDefNameManager);
  });

  var watches = [];
  var readingWatches = false;

  function plainWatch(watch) {
    return {
      book: watch.asc_getWorkbook(),
      sheet: watch.asc_getSheet(),
      name: watch.asc_getName(),
      cell: watch.asc_getCell(),
      value: watch.asc_getValue(),
      formula: watch.asc_getFormula(),
    };
  }

  commands.cellWatches = function () {
    readingWatches = true;
    try {
      watches = list(api.asc_getCellWatches());
    } finally {
      readingWatches = false;
    }
    return watches.map(plainWatch);
  };

  commands.cellAddWatch = function (range) {
    api.asc_addCellWatches(String(range || ''));
    return commands.cellWatches();
  };

  commands.cellDeleteWatches = function (indexes, all) {
    if (all) api.asc_deleteCellWatches(undefined, true);
    else
      api.asc_deleteCellWatches(
        list(indexes)
          .map(function (index) {
            return watches[index];
          })
          .filter(Boolean),
      );
    return commands.cellWatches();
  };

  api.asc_registerCallback('asc_onUpdateCellWatches', function () {
    if (readingWatches) return;
    setTimeout(function () {
      emit('cell:formula-watches', commands.cellWatches());
    }, 0);
  });

  function publishView() {
    emit('cell:formula-view', {showFormulas: !!api.asc_getShowFormulas()});
  }

  api.asc_registerCallback('asc_onUpdateFormulasViewSettings', publishView);
  api.asc_registerCallback('asc_onActiveSheetChanged', publishView);

  commands.cellCalcSettings = function () {
    var settings = api.asc_GetCalcSettings();
    return {
      iterative: !!(settings && settings.asc_getIterativeCalc()),
      maxIterations: settings ? settings.asc_getMaxIterations() : 100,
      maxChange: settings ? settings.asc_getMaxChange() : 0.001,
      date1904: !!api.asc_getDate1904(),
    };
  };

  commands.cellSetCalcSettings = function (value) {
    var settings = api.asc_GetCalcSettings();
    if (settings) {
      settings.asc_setIterativeCalc(!!value.iterative);
      if (value.maxIterations) settings.asc_setMaxIterations(Number(value.maxIterations));
      if (value.maxChange) settings.asc_setMaxChange(Number(value.maxChange));
      api.asc_UpdateCalcSettings(settings);
    }
    if (value.date1904 !== undefined && !!value.date1904 !== !!api.asc_getDate1904()) api.asc_setDate1904(!!value.date1904);
    return commands.cellCalcSettings();
  };

  commands.cellReferenceStyle = function (r1c1) {
    api.asc_setR1C1Mode(!!r1c1);
    return !!r1c1;
  };

  var REFERENCE_COLOURS = ['#D93BC8', '#1597AB', '#B87A00', '#D6457F', '#6E9A00', '#718681'];
  var ENGINE_DEFAULTS = [
    [95, 140, 237],
    [235, 94, 96],
    [141, 97, 194],
    [45, 150, 57],
    [191, 76, 145],
    [227, 130, 34],
    [55, 127, 158],
  ];
  var referenceColours = REFERENCE_COLOURS;
  var enginePalette = null;
  var rangeStroke = {};
  var rangeFill = {};

  function referenceColour(index) {
    return referenceColours[index % referenceColours.length];
  }

  function rgbOf(value) {
    var n = parseInt(value.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function colourKeys(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    var keys = Object.keys(value);
    if (keys.length < 3) return null;
    for (var i = 0; i < 3; i++) if (typeof value[keys[i]] !== 'number') return null;
    return keys;
  }

  function sameColour(value, rgb) {
    var keys = colourKeys(value);
    return !!keys && value[keys[0]] === rgb[0] && value[keys[1]] === rgb[1] && value[keys[2]] === rgb[2];
  }

  function findEnginePalette() {
    if (enginePalette) return enginePalette;
    var space = window.AscCommonExcel || {};
    Object.keys(space).some(function (key) {
      var value = space[key];
      if (!Array.isArray(value) || value.length < 3) return false;
      var match = ENGINE_DEFAULTS.slice(0, 3).every(function (rgb, index) {
        return sameColour(value[index], rgb);
      });
      if (match) enginePalette = value;
      return match;
    });
    return enginePalette;
  }

  function paintRangeColours() {
    var palette = findEnginePalette();
    if (!palette) return false;
    if (palette.length > referenceColours.length) palette.length = referenceColours.length;
    palette.forEach(function (colour, index) {
      var keys = colourKeys(colour);
      var rgb = rgbOf(referenceColour(index));
      if (!keys) return;
      colour[keys[0]] = rgb[0];
      colour[keys[1]] = rgb[1];
      colour[keys[2]] = rgb[2];
    });
    return true;
  }

  function hexOf(rgb) {
    return (
      '#' +
      rgb
        .map(function (value) {
          return ('0' + value.toString(16)).slice(-2);
        })
        .join('')
    );
  }

  [REFERENCE_COLOURS, ENGINE_DEFAULTS.map(hexOf)].forEach(function (list) {
    list.forEach(function (colour, index) {
      rangeStroke[colour.toLowerCase()] = index;
      rangeFill[rgbOf(colour).join(',')] = index;
    });
  });

  function strokeRange(colour) {
    var index = rangeStroke[colour];
    return index === undefined ? null : referenceColour(index);
  }

  function rangeOf(colour) {
    var range = strokeRange(colour);
    if (range) return range;
    var match = /^rgba?\((\d+),(\d+),(\d+)(?:,([\d.]+))?\)$/.exec(colour);
    var index = match ? rangeFill[match[1] + ',' + match[2] + ',' + match[3]] : undefined;
    return index === undefined ? null : referenceColour(index);
  }

  function translucent(colour) {
    var match = /^rgba\(\d+,\d+,\d+,([\d.]+)\)$/.exec(colour);
    return !!match && Number(match[1]) < 1;
  }

  var proto = CanvasRenderingContext2D.prototype;
  var strokeStyleOf = Object.getOwnPropertyDescriptor(proto, 'strokeStyle');
  var fillStyleOf = Object.getOwnPropertyDescriptor(proto, 'fillStyle');
  var raw = {stroke: proto.stroke, fill: proto.fill, fillRect: proto.fillRect, clearRect: proto.clearRect, drawImage: proto.drawImage};
  var TRACE_ENGINE = '#4e80f5';
  var TRACE_COLOUR = '#3656EE';
  var POINTING = '#ee3525';
  var skipStripe = false;
  var rangeBoxes = [];
  var rangeBox = null;
  var overlayCleared = false;

  function normal(value) {
    return typeof value === 'string' ? value.replace(/\s+/g, '').toLowerCase() : '';
  }

  function scaleOf(canvas) {
    return canvas.clientWidth ? canvas.width / canvas.clientWidth : window.devicePixelRatio || 1;
  }

  function withColour(ctx, descriptor, colour, draw, args) {
    var previous = descriptor.get.call(ctx);
    descriptor.set.call(ctx, colour);
    try {
      return draw.apply(ctx, args);
    } finally {
      descriptor.set.call(ctx, previous);
    }
  }

  proto.fill = function () {
    var canvas = this.canvas;
    if (canvas && /^ws-canvas/.test(canvas.id) && normal(fillStyleOf.get.call(this)) === TRACE_ENGINE) return withColour(this, fillStyleOf, TRACE_COLOUR, raw.fill, arguments);
    return raw.fill.apply(this, arguments);
  };

  proto.stroke = function () {
    var canvas = this.canvas;
    if (!canvas || !/^ws-canvas/.test(canvas.id)) return raw.stroke.apply(this, arguments);
    var colour = normal(strokeStyleOf.get.call(this));
    if (colour === TRACE_ENGINE) return withColour(this, strokeStyleOf, TRACE_COLOUR, raw.stroke, arguments);
    if (canvas.id !== 'ws-canvas-overlay') return raw.stroke.apply(this, arguments);
    if (editing && colour === POINTING) {
      this.beginPath();
      return undefined;
    }
    var range = strokeRange(colour);
    if (range) {
      skipStripe = true;
      rangeBox = {colour: range, corners: []};
      rangeBoxes.push(rangeBox);
      var ratio = scaleOf(canvas);
      var dash = this.getLineDash();
      var previous = strokeStyleOf.get.call(this);
      strokeStyleOf.set.call(this, range);
      this.setLineDash([4 * ratio, 3 * ratio]);
      try {
        return raw.stroke.apply(this, arguments);
      } finally {
        this.setLineDash(dash);
        strokeStyleOf.set.call(this, previous);
      }
    }
    if (skipStripe) {
      skipStripe = false;
      if (colour === '#ffffff') {
        this.beginPath();
        return undefined;
      }
    }
    rangeBox = null;
    return raw.stroke.apply(this, arguments);
  };

  proto.clearRect = function () {
    var canvas = this.canvas;
    if (canvas && canvas.id === 'ws-canvas-overlay' && !overlayCleared) {
      overlayCleared = true;
      rangeBoxes = [];
      rangeBox = null;
      Promise.resolve().then(function () {
        overlayCleared = false;
        updateHandles();
      });
    }
    return raw.clearRect.apply(this, arguments);
  };

  proto.fillRect = function (x, y, w, h) {
    var canvas = this.canvas;
    if (canvas && canvas.id === 'ws-canvas') queueFlags();
    if (!canvas || canvas.id !== 'ws-canvas-overlay') return raw.fillRect.apply(this, arguments);
    var fill = normal(fillStyleOf.get.call(this));
    var range = rangeOf(fill);
    if (range && translucent(fill)) return undefined;
    var ratio = scaleOf(canvas);
    if (w === h && w > 0 && w <= 16 * ratio && rangeBox && (range || fill === '#ffffff')) {
      if (range) rangeBox.corners.push({x: (x + w / 2) / ratio, y: (y + h / 2) / ratio});
      return undefined;
    }
    rangeBox = null;
    return raw.fillRect.apply(this, arguments);
  };

  proto.drawImage = function () {
    if (this.canvas && this.canvas.id === 'ws-canvas') queueFlags();
    return raw.drawImage.apply(this, arguments);
  };

  var style = document.createElement('style');
  style.id = 'formula-look';
  style.textContent = [
    '#ce-scroll-content span[style*="color"]{background:color-mix(in srgb,currentColor 14%,transparent);border-radius:4px;box-shadow:0 0 0 1px color-mix(in srgb,currentColor 14%,transparent);}',
    '#formula-flags{position:absolute;overflow:hidden;pointer-events:none;z-index:4;}',
    '#formula-flags>i{position:absolute;width:0;height:0;border-style:solid;border-width:0 7px 7px 0;border-color:transparent #EF4444 transparent transparent;}',
    '#formula-handles{position:absolute;left:0;top:0;width:0;height:0;pointer-events:none;z-index:5;}',
    '#formula-handles>i{position:absolute;width:9px;height:9px;margin:-4.5px 0 0 -4.5px;box-sizing:border-box;border-radius:50%;border:2px solid currentColor;background:#fff;}',
  ].join('\n');
  document.head.appendChild(style);

  var pointer = null;
  var handles = null;
  var handlesKey = '';
  var HANDLE_REACH = 8;

  function handleLayer() {
    var area = document.getElementById('editor_sdk');
    if (!area) return null;
    if (!handles || handles.parentNode !== area) {
      handles = document.createElement('div');
      handles.id = 'formula-handles';
      area.appendChild(handles);
    }
    return handles;
  }

  function hoveredBox() {
    if (!pointer) return null;
    for (var i = rangeBoxes.length - 1; i >= 0; i--) {
      var corners = rangeBoxes[i].corners;
      if (!corners.length) continue;
      var xs = corners.map(function (corner) {
        return corner.x;
      });
      var ys = corners.map(function (corner) {
        return corner.y;
      });
      if (
        pointer.x >= Math.min.apply(null, xs) - HANDLE_REACH &&
        pointer.x <= Math.max.apply(null, xs) + HANDLE_REACH &&
        pointer.y >= Math.min.apply(null, ys) - HANDLE_REACH &&
        pointer.y <= Math.max.apply(null, ys) + HANDLE_REACH
      )
        return rangeBoxes[i];
    }
    return null;
  }

  commands.cellReferenceBoxes = function () {
    return rangeBoxes
      .filter(function (box) {
        return box.corners.length;
      })
      .map(function (box) {
        var xs = box.corners.map(function (corner) {
          return corner.x;
        });
        var ys = box.corners.map(function (corner) {
          return corner.y;
        });
        var left = Math.min.apply(null, xs);
        var top = Math.min.apply(null, ys);
        return {colour: box.colour, x: left, y: top, w: Math.max.apply(null, xs) - left, h: Math.max.apply(null, ys) - top};
      });
  };

  function updateHandles() {
    var box = hoveredBox();
    var key = box
      ? box.colour + box.corners.map(function (corner) {
          return Math.round(corner.x) + ',' + Math.round(corner.y);
        }).join(';')
      : '';
    if (key === handlesKey) return;
    handlesKey = key;
    var layer = handleLayer();
    if (!layer) return;
    layer.textContent = '';
    if (!box) return;
    layer.style.color = box.colour;
    box.corners.forEach(function (corner) {
      var dot = document.createElement('i');
      dot.style.left = corner.x + 'px';
      dot.style.top = corner.y + 'px';
      layer.appendChild(dot);
    });
  }

  var ERRORS = ['#NULL!', '#DIV/0!', '#VALUE!', '#REF!', '#NAME?', '#NUM!', '#N/A', '#GETTING_DATA', '#SPILL!', '#CALC!', '#BUSY!', '#FIELD!', '#BLOCKED!', '#CONNECT!', '#UNKNOWN!'];
  var FLAG_SIZE = 7;
  var view = {ws: null, coord: null};
  var flags = [];
  var flagKey = '';
  var flagsQueued = false;
  var editing = false;
  var layer = null;
  var hovered = null;

  function worksheetView() {
    var source = api.asc_getActiveCellCoord.toString();
    var owner = /this\.([\w$]+)\.([\w$]+)\(\)/.exec(source);
    var book = owner && api[owner[1]];
    var ws = book && typeof book[owner[2]] === 'function' ? book[owner[2]]() : null;
    if (!ws) return null;
    if (ws !== view.ws) {
      view.ws = ws;
      view.coord = null;
      var calls = source.match(/\.([\w$]+)\(\w+\)/g) || [];
      var active = calls.length ? calls[calls.length - 1].slice(1).split('(')[0] : null;
      if (active && typeof ws[active] === 'function') {
        var inner = ws[active].toString().match(/this\.([\w$]+)\(\w+,\w+\)/g) || [];
        var last = inner.length ? inner[inner.length - 1].slice(5).split('(')[0] : null;
        if (last && typeof ws[last] === 'function') view.coord = last;
      }
    }
    return view.coord ? ws : null;
  }

  function codesOf(value, depth) {
    if (!value || typeof value !== 'object' || depth > 2) return null;
    if ((Array.isArray(value) || ArrayBuffer.isView(value)) && value.length > 2 && value.length < 16 && value[0] === 35) {
      return String.fromCharCode.apply(null, Array.prototype.slice.call(value));
    }
    if (Array.isArray(value) || ArrayBuffer.isView(value)) return null;
    var keys = Object.keys(value);
    for (var i = 0; i < keys.length && i < 40; i++) {
      var found = codesOf(value[keys[i]], depth + 1);
      if (found) return found;
    }
    return null;
  }

  function columnName(col) {
    var name = '';
    for (var n = col + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
    return name;
  }

  function errorCells(ws) {
    var rows = ws.cache && ws.cache.rows;
    var found = {};
    if (!rows) return [];
    Object.keys(rows).forEach(function (r) {
      var row = rows[r];
      if (!row || typeof row !== 'object') return;
      Object.keys(row).forEach(function (part) {
        var cols = row[part];
        if (!cols || typeof cols !== 'object' || Array.isArray(cols)) return;
        Object.keys(cols).forEach(function (c) {
          if (!/^\d+$/.test(c) || found[r + ':' + c]) return;
          var text = codesOf(cols[c], 0);
          if (text && ERRORS.indexOf(text) >= 0) found[r + ':' + c] = {row: Number(r), col: Number(c), code: text};
        });
      });
    });
    return Object.keys(found).map(function (key) {
      return found[key];
    });
  }

  function ensureLayer() {
    var area = document.getElementById('editor_sdk');
    if (!area) return null;
    if (!layer || layer.parentNode !== area) {
      layer = document.createElement('div');
      layer.id = 'formula-flags';
      area.appendChild(layer);
    }
    return layer;
  }

  function headerSize() {
    var look = window.DocsLook;
    return {
      left: look && look.rowHeaderWidth ? look.rowHeaderWidth() : 0,
      top: look && look.headerHeight ? look.headerHeight() : 0,
    };
  }

  function refreshFlags() {
    var ws = worksheetView();
    var target = ensureLayer();
    if (!ws || !target) return;
    var header = headerSize();
    var area = target.parentNode;
    var next = [];
    errorCells(ws).forEach(function (cell) {
      var rect = ws[view.coord](cell.col, cell.row);
      if (!rect) return;
      var x = rect.asc_getX();
      var y = rect.asc_getY();
      var w = rect.asc_getWidth();
      var h = rect.asc_getHeight();
      if (x + w <= header.left || y + h <= header.top || x >= area.clientWidth || y >= area.clientHeight) return;
      next.push({row: cell.row, col: cell.col, code: cell.code, ref: columnName(cell.col) + (cell.row + 1), x: x, y: y, w: w, h: h});
    });
    flags = next;
    var key =
      header.left + ',' + header.top + ';' +
      next
        .map(function (flag) {
          return flag.ref + '@' + Math.round(flag.x + flag.w) + ',' + Math.round(flag.y);
        })
        .join(';');
    if (key === flagKey) return;
    flagKey = key;
    target.style.left = header.left + 'px';
    target.style.top = header.top + 'px';
    target.style.right = '0';
    target.style.bottom = '0';
    target.textContent = '';
    next.forEach(function (flag) {
      var mark = document.createElement('i');
      mark.style.left = Math.round(flag.x + flag.w - FLAG_SIZE - header.left) + 'px';
      mark.style.top = Math.round(flag.y - header.top + 1) + 'px';
      target.appendChild(mark);
    });
    if (hovered && !next.some(function (flag) {
      return flag.ref === hovered.ref;
    })) setHovered(null);
  }

  function queueFlags() {
    if (flagsQueued) return;
    flagsQueued = true;
    requestAnimationFrame(function () {
      flagsQueued = false;
      try {
        refreshFlags();
      } catch (e) {
        console.warn('Formula error flags', e);
      }
    });
  }

  function setHovered(flag) {
    if ((hovered && hovered.ref) === (flag && flag.ref)) return;
    hovered = flag;
    var area = document.getElementById('editor_sdk');
    var box = area ? area.getBoundingClientRect() : {left: 0, top: 0};
    emit(
      'cell:formula-error',
      flag ? {seq: ++sequence, code: flag.code, ref: flag.ref, rect: {x: box.left + flag.x, y: box.top + flag.y, w: flag.w, h: flag.h}} : null,
    );
  }

  commands.cellFormulaErrors = function () {
    refreshFlags();
    return flags.map(function (flag) {
      return {ref: flag.ref, code: flag.code, x: flag.x, y: flag.y, w: flag.w, h: flag.h};
    });
  };

  function onPointer(event) {
    var area = document.getElementById('editor_sdk');
    if (!area) return;
    var box = area.getBoundingClientRect();
    var x = event.clientX - box.left;
    var y = event.clientY - box.top;
    pointer = {x: x, y: y};
    updateHandles();
    if (editing || event.buttons) return setHovered(null);
    var header = headerSize();
    if (x < header.left || y < header.top) return setHovered(null);
    var hit = null;
    for (var i = 0; i < flags.length; i++) {
      var flag = flags[i];
      if (x >= flag.x && x < flag.x + flag.w && y >= flag.y && y < flag.y + flag.h) {
        hit = flag;
        break;
      }
    }
    setHovered(hit);
  }

  api.asc_registerCallback('asc_onDocumentContentReady', function () {
    paintRangeColours();
    loadDescriptions();
    publishView();
    var area = document.getElementById('editor_sdk');
    if (area) {
      area.addEventListener('mousemove', onPointer, {passive: true});
      area.addEventListener('mouseleave', function () {
        pointer = null;
        updateHandles();
        setHovered(null);
      });
      area.addEventListener('mousedown', function () {
        setHovered(null);
      }, true);
      area.addEventListener('wheel', function () {
        setHovered(null);
      }, {passive: true});
    }
    if (window.DocsLook && window.DocsLook.onOverlay) window.DocsLook.onOverlay(queueFlags);
    queueFlags();
  });

  api.asc_registerCallback('asc_onEditCell', function (state) {
    editing = state !== Asc.c_oAscCellEditorState.editEnd;
    if (editing) setHovered(null);
    queueFlags();
  });

  ['asc_onActiveSheetChanged', 'asc_onZoomChanged', 'asc_onSelectionChanged'].forEach(function (name) {
    api.asc_registerCallback(name, queueFlags);
  });
})();
