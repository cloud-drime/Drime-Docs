/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: find with regular
 * expressions, replace or format every match, and automatic formatting rules
 * stored in the document and applied while the person types.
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

  var NAMESPACE = 'urn:docs-auto-format:1';
  var IDLE_MS = 900;
  var MAX_LITERALS = 400;
  var MAX_LISTED = 300;
  var CONTEXT = 40;
  var WORD_CHAR = /[\p{L}\p{N}_]/u;
  var FLAGS = ['bold', 'italic', 'underline', 'strikeout'];

  var NAMED_HIGHLIGHTS = {
    '000000': 'black',
    '0000FF': 'blue',
    '00FFFF': 'cyan',
    '00008B': 'darkBlue',
    '008B8B': 'darkCyan',
    'A9A9A9': 'darkGray',
    '006400': 'darkGreen',
    '800080': 'darkMagenta',
    '8B0000': 'darkRed',
    '808000': 'darkYellow',
    '00FF00': 'green',
    'D3D3D3': 'lightGray',
    'FF00FF': 'magenta',
    'FF0000': 'red',
    'FFFFFF': 'white',
    'FFFF00': 'yellow',
  };

  function attempt(fn, fallback) {
    try {
      return fn();
    } catch (error) {
      return fallback;
    }
  }

  function builder() {
    return api.getJsApi();
  }

  function cleanHex(value) {
    var hex = String(value || '').replace('#', '').toUpperCase();
    return /^[0-9A-F]{6}$/.test(hex) ? hex : null;
  }

  function cleanFormat(format) {
    var out = {};
    if (!format) return out;
    FLAGS.forEach(function (flag) {
      if (typeof format[flag] === 'boolean') out[flag] = format[flag];
    });
    var color = cleanHex(format.color);
    if (color) out.color = color;
    if (format.highlight === 'none') out.highlight = 'none';
    else if (cleanHex(format.highlight)) out.highlight = cleanHex(format.highlight);
    return out;
  }

  function hasFormat(format) {
    return Object.keys(format).length > 0;
  }

  function colorHex(color) {
    if (!color || attempt(function () {
      return color.IsAutoColor();
    }, false)) return null;
    return cleanHex(attempt(function () {
      return color.GetHex();
    }, null));
  }

  function shadeHex(textPr) {
    var shade = attempt(function () {
      return textPr.GetShd();
    }, null);
    var type = shade && attempt(function () {
      return shade.GetType();
    }, null);
    return type === 'clear' ? colorHex(attempt(function () {
      return shade.GetColor();
    }, null)) : null;
  }

  function highlightName(textPr) {
    var name = attempt(function () {
      return textPr.GetHighlight();
    }, null);
    return name && name !== 'none' ? name : null;
  }

  function satisfied(range, format) {
    var textPr = attempt(function () {
      return range.GetTextPr();
    }, null);
    if (!textPr) return false;
    for (var i = 0; i < FLAGS.length; i++) {
      var flag = FLAGS[i];
      if (format[flag] === undefined) continue;
      var getter = 'Get' + flag.charAt(0).toUpperCase() + flag.slice(1);
      if (!!attempt(function () {
        return textPr[getter]();
      }, null) !== format[flag]) return false;
    }
    if (format.color && colorHex(attempt(function () {
      return textPr.GetColor();
    }, null)) !== format.color) return false;
    if (format.highlight) {
      var name = highlightName(textPr);
      var shade = shadeHex(textPr);
      if (format.highlight === 'none') return !name && !shade;
      if (NAMED_HIGHLIGHTS[format.highlight]) return name === NAMED_HIGHLIGHTS[format.highlight];
      return !name && shade === format.highlight;
    }
    return true;
  }

  function textPrFor(Api, format, range) {
    var props = Api.CreateTextPr();
    if (format.bold !== undefined) props.SetBold(format.bold);
    if (format.italic !== undefined) props.SetItalic(format.italic);
    if (format.underline !== undefined) props.SetUnderline(format.underline);
    if (format.strikeout !== undefined) props.SetStrikeout(format.strikeout);
    if (format.color) {
      var rgb = parseInt(format.color, 16);
      props.SetColor(rgb >> 16, (rgb >> 8) & 255, rgb & 255);
    }
    if (format.highlight) {
      var shaded = !!shadeHex(attempt(function () {
        return range.GetTextPr();
      }, null));
      if (format.highlight === 'none' || NAMED_HIGHLIGHTS[format.highlight]) {
        props.SetHighlight(format.highlight === 'none' ? 'none' : NAMED_HIGHLIGHTS[format.highlight]);
        if (shaded) props.SetShd('clear', Api.AutoColor());
      } else {
        var shade = parseInt(format.highlight, 16);
        props.SetHighlight('none');
        props.SetShd('clear', shade >> 16, (shade >> 8) & 255, shade & 255);
      }
    }
    return props;
  }

  function applyFormat(Api, range, format) {
    if (satisfied(range, format)) return false;
    return !!range.SetTextPr(textPrFor(Api, format, range));
  }

  function paragraphText(paragraph) {
    return String(attempt(function () {
      return paragraph.GetText({Numbering: false, Math: false});
    }, '') || '').replace(/[\r\n]+$/, '');
  }

  function paragraphId(paragraph) {
    return attempt(function () {
      return paragraph.GetInternalId();
    }, null);
  }

  function isWordChar(text, index) {
    return index >= 0 && index < text.length && WORD_CHAR.test(text.charAt(index));
  }

  function wholeWordAt(text, start, end) {
    return !isWordChar(text, start - 1) && !isWordChar(text, end);
  }

  function occurrences(text, needle, matchCase) {
    var hay = matchCase ? text : text.toLowerCase();
    var pattern = matchCase ? needle : needle.toLowerCase();
    if (!pattern || hay.length !== text.length || pattern.length !== needle.length) return null;
    var found = [];
    for (var at = hay.indexOf(pattern); at >= 0; at = hay.indexOf(pattern, at + pattern.length)) found.push(at);
    return found;
  }

  function compile(query) {
    if (!query.regex) return null;
    return new RegExp(query.text, 'gu' + (query.matchCase ? '' : 'i'));
  }

  function regexMatches(text, expression, wholeWord) {
    var found = [];
    expression.lastIndex = 0;
    for (var match = expression.exec(text); match; match = expression.exec(text)) {
      if (!match[0].length) {
        expression.lastIndex++;
        continue;
      }
      var end = match.index + match[0].length;
      if (!wholeWord || wholeWordAt(text, match.index, end)) found.push({start: match.index, end: end, text: match[0], groups: match});
    }
    return found;
  }

  function cleanQuery(options) {
    return {
      text: String((options && options.text) || ''),
      matchCase: !!(options && options.matchCase),
      wholeWord: !!(options && options.wholeWord),
      regex: !!(options && options.regex),
    };
  }

  function groupByParagraph(ranges) {
    var groups = {};
    ranges.forEach(function (range) {
      var paragraph = attempt(function () {
        return range.GetParagraph(0);
      }, null);
      var id = paragraph && paragraphId(paragraph);
      if (!id) return;
      if (!groups[id]) groups[id] = {paragraph: paragraph, ranges: []};
      groups[id].ranges.push(range);
    });
    return groups;
  }

  function engineSearch(document, text, matchCase) {
    return attempt(function () {
      return document.Search(text, matchCase) || [];
    }, []);
  }

  function literalMatches(document, query, only) {
    var result = {matches: [], skipped: 0};
    var ranges = only ? [] : engineSearch(document, query.text, query.matchCase);
    var groups = only ? {} : groupByParagraph(ranges);
    if (only) {
      only.forEach(function (paragraph) {
        if (!occurrences(paragraphText(paragraph), query.text, query.matchCase)) return;
        var own = attempt(function () {
          return paragraph.Search(query.text, query.matchCase) || [];
        }, []);
        if (own.length) groups[paragraphId(paragraph)] = {paragraph: paragraph, ranges: own};
      });
    }
    Object.keys(groups).forEach(function (id) {
      var group = groups[id];
      var text = paragraphText(group.paragraph);
      var places = occurrences(text, query.text, query.matchCase);
      if (!places || places.length !== group.ranges.length) {
        if (!query.wholeWord) {
          group.ranges.forEach(function (range) {
            result.matches.push({range: range, paragraph: group.paragraph, text: attempt(function () {
              return range.GetText();
            }, query.text), start: -1});
          });
        } else {
          result.skipped += group.ranges.length;
        }
        return;
      }
      places.forEach(function (start, index) {
        var end = start + query.text.length;
        if (query.wholeWord && !wholeWordAt(text, start, end)) return;
        result.matches.push({range: group.ranges[index], paragraph: group.paragraph, text: text.slice(start, end), start: start, end: end, context: text});
      });
    });
    return result;
  }

  function regexMatchesInDocument(document, query, expression) {
    var result = {matches: [], skipped: 0, tooMany: false};
    var paragraphs = attempt(function () {
      return document.GetAllParagraphs();
    }, []);
    var pending = [];
    var literals = {};
    paragraphs.forEach(function (paragraph) {
      var text = paragraphText(paragraph);
      if (!text) return;
      var found = regexMatches(text, expression, query.wholeWord);
      if (!found.length) return;
      var id = paragraphId(paragraph);
      found.forEach(function (match) {
        literals[match.text] = true;
        pending.push({paragraph: paragraph, id: id, text: text, match: match});
      });
    });
    var keys = Object.keys(literals);
    if (keys.length > MAX_LITERALS) {
      result.tooMany = true;
      result.skipped = pending.length;
      return result;
    }
    var located = {};
    keys.forEach(function (literal) {
      located[literal] = groupByParagraph(engineSearch(document, literal, true));
    });
    pending.forEach(function (item) {
      var group = located[item.match.text][item.id];
      var places = occurrences(item.text, item.match.text, true);
      var index = places && group && places.length === group.ranges.length ? places.indexOf(item.match.start) : -1;
      if (index < 0) {
        result.skipped++;
        return;
      }
      result.matches.push({
        range: group.ranges[index],
        paragraph: item.paragraph,
        text: item.match.text,
        start: item.match.start,
        end: item.match.end,
        context: item.text,
        groups: item.match.groups,
      });
    });
    return result;
  }

  function findAll(document, query) {
    if (!query.text) return {matches: [], skipped: 0};
    var expression = compile(query);
    if (!expression) return literalMatches(document, query);
    var found = regexMatchesInDocument(document, query, expression);
    attempt(function () {
      api.asc_endFindText();
    });
    return found;
  }

  function invalidPattern(query) {
    if (!query.regex) return null;
    try {
      compile(query);
      return null;
    } catch (error) {
      return String(error && error.message ? error.message : error);
    }
  }

  function replacementFor(query, match, replaceWith) {
    if (!query.regex || !match.groups) return replaceWith;
    var single = new RegExp(query.text, 'u' + (query.matchCase ? '' : 'i'));
    return match.text.replace(single, replaceWith);
  }

  function coveringRuns(paragraph, start, end) {
    if (!paragraph || start < 0) return null;
    var text = paragraphText(paragraph);
    var runs = [];
    var offset = 0;
    var count = attempt(function () {
      return paragraph.GetElementsCount();
    }, 0);
    for (var i = 0; i < count && offset < end; i++) {
      var element = paragraph.GetElement(i);
      if (!element || element.GetClassType() !== 'run') return null;
      var piece = String(element.GetText() || '');
      if (text.substr(offset, piece.length) !== piece) return null;
      var from = offset;
      offset += piece.length;
      if (!piece.length || offset <= start) continue;
      if (from < start || offset > end) return null;
      runs.push(element);
    }
    return offset === end && runs.length ? runs : null;
  }

  function tracking(Api) {
    return !!attempt(function () {
      return Api.GetDocument().IsTrackRevisions();
    }, false);
  }

  function replaceInRange(range, oldText, newText) {
    if (!range.AddText(newText, 'before')) return false;
    for (var skip = newText.length; skip <= newText.length + 2; skip++) {
      for (var size = oldText.length; size <= oldText.length + 2; size++) {
        var old = range.GetRange(skip, skip + size);
        if (old && old.GetText() === oldText) return !!old.Delete();
      }
    }
    return false;
  }

  function replaceRange(Api, match, newText, format) {
    var range = match.range;
    var oldText = match.text;
    if (hasFormat(format)) applyFormat(Api, range, format);
    if (oldText === newText) return true;
    if (!newText) return !!range.Delete();
    var runs = !tracking(Api) && coveringRuns(match.paragraph, match.start, match.end);
    if (!runs) {
      if (!replaceInRange(range, oldText, newText)) return false;
      if (hasFormat(format)) applyFormat(Api, range, format);
      return true;
    }
    runs[0].ClearContent();
    runs[0].AddText(newText);
    for (var i = runs.length - 1; i > 0; i--) runs[i].Delete();
    return true;
  }

  function snippet(match) {
    var text = match.context || match.text;
    if (match.start < 0) return {before: '', match: match.text, after: ''};
    var from = Math.max(0, match.start - CONTEXT);
    return {
      before: (from > 0 ? '…' : '') + text.slice(from, match.start),
      match: match.text,
      after: text.slice(match.end, match.end + CONTEXT),
    };
  }

  var regexCursor = {key: '', index: -1};

  function queryKey(query) {
    return JSON.stringify([query.text, query.matchCase, query.wholeWord]);
  }

  function selectMatch(match) {
    if (!match) return Promise.resolve(false);
    return host.inAction(function () {
      return !!match.range.Select();
    }).catch(function () {
      return false;
    });
  }

  commands.findPattern = function (options) {
    var query = cleanQuery(options);
    var invalid = invalidPattern(query);
    if (invalid) return {error: invalid, count: 0, results: []};
    var document = builder().GetDocument();
    var found = findAll(document, query);
    var key = queryKey(query);
    var count = found.matches.length;
    if (regexCursor.key !== key) regexCursor = {key: key, index: -1};
    var step = options && options.step;
    var index = regexCursor.index;
    if (step === 'forward') index = index + 1;
    else if (step === 'back') index = index - 1;
    else if (typeof (options && options.index) === 'number') index = options.index;
    else index = Math.max(0, index);
    if (count) index = ((index % count) + count) % count;
    else index = -1;
    regexCursor.index = index;
    var results = count <= MAX_LISTED
      ? found.matches.map(function (match, at) {
        var parts = snippet(match);
        return {id: String(at), before: parts.before, match: parts.match, after: parts.after};
      })
      : [];
    var select = options && options.select === false ? Promise.resolve(false) : selectMatch(found.matches[index]);
    return select.then(function () {
      return {count: count, current: index, results: results, tooMany: count > MAX_LISTED || !!found.tooMany, skipped: found.skipped};
    });
  };

  commands.findPatternReset = function () {
    regexCursor = {key: '', index: -1};
  };

  commands.formatMatches = function (options) {
    var query = cleanQuery(options);
    var format = cleanFormat(options && options.format);
    var invalid = invalidPattern(query);
    if (invalid) return {error: invalid};
    if (!query.text || !hasFormat(format)) return {found: 0, formatted: 0, skipped: 0};
    return host.inAction(function () {
      var Api = builder();
      var found = findAll(Api.GetDocument(), query);
      var formatted = 0;
      found.matches.forEach(function (match) {
        if (applyFormat(Api, match.range, format)) formatted++;
      });
      return {found: found.matches.length + found.skipped, formatted: formatted, skipped: found.skipped};
    });
  };

  function selectionMatch(document, query) {
    var range = attempt(function () {
      return document.GetRangeBySelect();
    }, null);
    if (!range) return null;
    var text = String(attempt(function () {
      return range.GetText();
    }, '') || '');
    if (!text) return null;
    if (query.regex) {
      var exact = new RegExp('^(?:' + query.text + ')$', 'u' + (query.matchCase ? '' : 'i'));
      var groups = exact.exec(text);
      return groups ? {range: range, text: text, groups: groups} : null;
    }
    var same = query.matchCase ? text === query.text : text.toLowerCase() === query.text.toLowerCase();
    return same ? {range: range, text: text} : null;
  }

  function samePlace(a, b) {
    return attempt(function () {
      return a.GetStartPos() === b.GetStartPos() && a.GetEndPos() === b.GetEndPos();
    }, false);
  }

  function locate(document, query, current) {
    var paragraph = attempt(function () {
      return current.range.GetParagraph(0);
    }, null);
    if (!paragraph) return current;
    var found = (query.regex ? findAll(document, query) : literalMatches(null, query, [paragraph])).matches.filter(function (match) {
      return samePlace(match.range, current.range);
    });
    return found.length === 1 ? found[0] : current;
  }

  commands.replaceMatches = function (options) {
    var query = cleanQuery(options);
    var format = cleanFormat(options && options.format);
    var replaceWith = String((options && options.replaceWith) || '');
    var invalid = invalidPattern(query);
    if (invalid) return {error: invalid};
    if (!query.text) return {found: 0, replaced: 0, skipped: 0};
    if (!options.all) {
      var current = selectionMatch(builder().GetDocument(), query);
      var done = current
        ? host.inAction(function () {
          var Api = builder();
          return replaceRange(Api, locate(Api.GetDocument(), query, current), replacementFor(query, current, replaceWith), format);
        })
        : Promise.resolve(false);
      return done.then(function (replaced) {
        return {found: current ? 1 : 0, replaced: replaced ? 1 : 0, skipped: 0};
      });
    }
    return host.inAction(function () {
      var Api = builder();
      var found = findAll(Api.GetDocument(), query);
      var replaced = 0;
      for (var i = found.matches.length - 1; i >= 0; i--) {
        var match = found.matches[i];
        if (replaceRange(Api, match, replacementFor(query, match, replaceWith), format)) replaced++;
      }
      var total = found.matches.length + found.skipped;
      return {found: total, replaced: replaced, skipped: total - replaced};
    });
  };

  function attributeFlag(element, name) {
    var value = element.getAttribute(name);
    return value === '1' ? true : value === '0' ? false : undefined;
  }

  function parseRules(xml) {
    var parsed = attempt(function () {
      return new DOMParser().parseFromString(xml, 'application/xml');
    }, null);
    if (!parsed || parsed.getElementsByTagName('parsererror').length) return [];
    var rules = [];
    var elements = parsed.getElementsByTagNameNS(NAMESPACE, 'rule');
    for (var i = 0; i < elements.length; i++) {
      var element = elements[i];
      var format = {};
      FLAGS.forEach(function (flag) {
        var value = attributeFlag(element, flag);
        if (value !== undefined) format[flag] = value;
      });
      if (element.getAttribute('color')) format.color = element.getAttribute('color');
      if (element.getAttribute('highlight')) format.highlight = element.getAttribute('highlight');
      var text = element.getAttribute('text') || '';
      if (!text) continue;
      rules.push({
        text: text,
        matchCase: element.getAttribute('matchCase') === '1',
        wholeWord: element.getAttribute('wholeWord') === '1',
        format: cleanFormat(format),
      });
    }
    return rules;
  }

  function escapeAttribute(value) {
    return String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\r?\n|\r|\t/g, ' ');
  }

  function serializeRules(rules) {
    var body = rules
      .map(function (rule) {
        var attributes = [
          'text="' + escapeAttribute(rule.text) + '"',
          'matchCase="' + (rule.matchCase ? 1 : 0) + '"',
          'wholeWord="' + (rule.wholeWord ? 1 : 0) + '"',
        ];
        FLAGS.forEach(function (flag) {
          if (rule.format[flag] !== undefined) attributes.push(flag + '="' + (rule.format[flag] ? 1 : 0) + '"');
        });
        if (rule.format.color) attributes.push('color="' + rule.format.color + '"');
        if (rule.format.highlight) attributes.push('highlight="' + rule.format.highlight + '"');
        return '<rule ' + attributes.join(' ') + '/>';
      })
      .join('');
    return '<rules xmlns="' + NAMESPACE + '">' + body + '</rules>';
  }

  function cleanRules(rules) {
    return (Array.isArray(rules) ? rules : [])
      .map(function (rule) {
        return {
          text: String((rule && rule.text) || '').replace(/[\r\n\t]+/g, ' '),
          matchCase: !!(rule && rule.matchCase),
          wholeWord: !!(rule && rule.wholeWord),
          format: cleanFormat(rule && rule.format),
        };
      })
      .filter(function (rule) {
        return rule.text.trim() && hasFormat(rule.format);
      });
  }

  function ruleParts(document) {
    return attempt(function () {
      return document.GetCustomXmlParts().GetByNamespace(NAMESPACE) || [];
    }, []);
  }

  function readRules() {
    var document = attempt(function () {
      return builder().GetDocument();
    }, null);
    if (!document) return [];
    var rules = [];
    ruleParts(document).forEach(function (part) {
      rules = rules.concat(parseRules(attempt(function () {
        return part.GetXml();
      }, '')));
    });
    return rules;
  }

  commands.autoFormatRules = function () {
    return readRules();
  };

  commands.autoFormatSave = function (rules) {
    var clean = cleanRules(rules);
    var xml = serializeRules(clean);
    var parts = ruleParts(builder().GetDocument());
    if (parts.length === 1 && attempt(function () {
      return parts[0].GetXml();
    }, '') === xml) return Promise.resolve(clean);
    if (!parts.length && !clean.length) return Promise.resolve(clean);
    return host.inAction(function () {
      var document = builder().GetDocument();
      ruleParts(document).forEach(function (part) {
        part.Delete();
      });
      if (clean.length) document.GetCustomXmlParts().Add(xml);
      return clean;
    });
  };

  function ruleQuery(rule) {
    return {text: rule.text, matchCase: rule.matchCase, wholeWord: rule.wholeWord, regex: false};
  }

  commands.autoFormatApply = function (rules) {
    var list = rules ? cleanRules(rules) : readRules();
    if (!list.length) return Promise.resolve({found: 0, formatted: 0});
    return host.inAction(function () {
      var Api = builder();
      var document = Api.GetDocument();
      var found = 0;
      var formatted = 0;
      list.forEach(function (rule) {
        literalMatches(document, ruleQuery(rule)).matches.forEach(function (match) {
          found++;
          if (applyFormat(Api, match.range, rule.format)) formatted++;
        });
      });
      return {found: found, formatted: formatted};
    });
  };

  var viewMode = false;
  var setViewMode = api.asc_setViewMode;
  api.asc_setViewMode = function (value) {
    viewMode = !!value;
    return setViewMode.apply(this, arguments);
  };

  function canEdit() {
    var config = host.config();
    if (!config || viewMode) return false;
    var permissions = config.document.permissions || {};
    return config.editorConfig.mode !== 'view' && permissions.edit !== false;
  }

  var watch = {touched: {}, deferred: {}, timer: 0, composing: false, pointer: false, ownTop: null, declined: {}};

  function ruleKey(rule) {
    return JSON.stringify([rule.text, rule.matchCase, rule.wholeWord]);
  }

  function noteParagraph() {
    var paragraph = attempt(function () {
      return builder().GetDocument().GetCurrentParagraph();
    }, null);
    var id = paragraph && paragraphId(paragraph);
    if (id) watch.touched[id] = paragraph;
  }

  function schedule() {
    clearTimeout(watch.timer);
    watch.timer = setTimeout(runWatch, IDLE_MS);
  }

  function edited() {
    watch.ownTop = null;
    setTimeout(function () {
      Object.keys(watch.deferred).forEach(function (id) {
        watch.touched[id] = watch.deferred[id];
      });
      watch.deferred = {};
      noteParagraph();
      schedule();
    }, 0);
  }

  function candidates(paragraphs, rules) {
    var work = [];
    paragraphs.forEach(function (paragraph) {
      var text = paragraphText(paragraph);
      if (!text) return;
      var id = paragraphId(paragraph);
      rules.forEach(function (rule) {
        if (watch.declined[id + ' ' + ruleKey(rule)]) return;
        var places = occurrences(text, rule.text, rule.matchCase);
        if (!places) return;
        var whole = places.some(function (start) {
          return !rule.wholeWord || wholeWordAt(text, start, start + rule.text.length);
        });
        if (whole) work.push({paragraph: paragraph, rule: rule});
      });
    });
    return work;
  }

  function caretIn(paragraph) {
    var document = builder().GetDocument();
    var current = attempt(function () {
      return document.GetCurrentParagraph();
    }, null);
    if (!current || paragraphId(current) !== paragraphId(paragraph)) return null;
    var before = String(attempt(function () {
      return document.GetCurrentSentence('before');
    }, '') || '');
    var after = String(attempt(function () {
      return document.GetCurrentSentence('after');
    }, '') || '');
    var text = paragraphText(paragraph);
    var offsets = [];
    for (var at = before.length; at <= text.length - after.length; at++) {
      if (text.slice(at - before.length, at) === before && text.substr(at, after.length) === after) offsets.push(at);
    }
    return offsets.length ? offsets : [text.length];
  }

  function readyMatches(item, deferred) {
    var caret = caretIn(item.paragraph);
    return literalMatches(null, ruleQuery(item.rule), [item.paragraph]).matches.filter(function (match) {
      var touching = caret && (match.start < 0 || caret.some(function (offset) {
        return offset >= match.start && offset <= match.end;
      }));
      if (touching) deferred[paragraphId(item.paragraph)] = item.paragraph;
      return !touching;
    });
  }

  function runWatch() {
    watch.timer = 0;
    if (watch.composing || watch.pointer) {
      schedule();
      return;
    }
    var touched = watch.touched;
    watch.touched = {};
    if (!canEdit()) return;
    var rules = readRules();
    if (!rules.length) return;
    var paragraphs = Object.keys(touched).map(function (id) {
      return touched[id];
    });
    var work = candidates(paragraphs, rules);
    if (!work.length) return;
    var deferred = {};
    var pending = work.filter(function (item) {
      return readyMatches(item, deferred).some(function (match) {
        return !satisfied(match.range, item.rule.format);
      });
    });
    watch.deferred = deferred;
    if (!pending.length) return;
    host
      .inAction(function () {
        var Api = builder();
        var formatted = [];
        pending.forEach(function (item) {
          readyMatches(item, {}).forEach(function (match) {
            if (applyFormat(Api, match.range, item.rule.format)) formatted.push(paragraphId(item.paragraph) + ' ' + ruleKey(item.rule));
          });
        });
        return formatted;
      })
      .then(function (formatted) {
        watch.ownTop = formatted && formatted.length ? formatted : null;
        if (formatted && formatted.length) host.emit('docs:auto-formatted', {count: formatted.length});
      })
      .catch(function (error) {
        if (error && error.code === 'rollback') {
          Object.keys(touched).forEach(function (id) {
            watch.touched[id] = touched[id];
          });
          schedule();
        }
      });
  }

  var undo = api.Undo;
  api.Undo = function () {
    if (watch.ownTop) {
      watch.ownTop.forEach(function (key) {
        watch.declined[key] = true;
      });
      watch.ownTop = null;
    }
    clearTimeout(watch.timer);
    watch.touched = {};
    return undo.apply(this, arguments);
  };

  var EDIT_KEYS = {Enter: 1, Backspace: 1, Delete: 1, Tab: 1};
  var MOVE_KEYS = {ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1, Home: 1, End: 1, PageUp: 1, PageDown: 1};

  function caretMoved() {
    var ids = Object.keys(watch.deferred);
    if (!ids.length) return;
    ids.forEach(function (id) {
      watch.touched[id] = watch.deferred[id];
    });
    watch.deferred = {};
    schedule();
  }

  window.addEventListener(
    'keydown',
    function (event) {
      if (event.isComposing) return;
      if (event.ctrlKey || event.metaKey || event.altKey) {
        if (!event.altKey && String(event.key).toLowerCase() === 'v') edited();
        return;
      }
      if (event.key.length === 1 || EDIT_KEYS[event.key]) edited();
      else if (MOVE_KEYS[event.key]) caretMoved();
    },
    true,
  );
  window.addEventListener('compositionstart', function () {
    watch.composing = true;
  }, true);
  window.addEventListener('compositionend', function () {
    watch.composing = false;
    edited();
  }, true);
  window.addEventListener('paste', edited, true);
  window.addEventListener('pointerdown', function () {
    watch.pointer = true;
  }, true);
  window.addEventListener('pointerup', function () {
    watch.pointer = false;
    caretMoved();
  }, true);
})();
