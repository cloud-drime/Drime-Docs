/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: online videos stored
 * as linked pictures play in the slide editor and in the slideshow.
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
  var LAYER_ID = 'docs-video-chips';
  var EMU_PER_MM = 36000;
  var POLL_MS = 120;
  var PLAY_BUTTON = 0.12;

  var videos = Object.create(null);
  var items = [];
  var linksSent = '';
  var labels = {play: 'Play video'};
  var hovered = -1;
  var selectedLinks = {};
  var following = '';
  var showing = null;
  var scheduled = false;
  var lastRects = '';
  var playing = false;
  var playedRect = null;
  var playedAt = 0;
  var patterns = [];

  function presentation() {
    try {
      var builder = api.getJsApi && api.getJsApi();
      return builder ? builder.GetPresentation() : null;
    } catch (e) {
      return null;
    }
  }

  var linkCache = Object.create(null);
  var unread = Object.create(null);
  var reading = false;
  var idle = window.requestIdleCallback || function (fn) { return setTimeout(fn, 50); };

  function readLink(drawing) {
    try {
      var json = drawing.ToJSON();
      var match = /"hlinkClick":\{[^{}]*?"id":"((?:[^"\\]|\\.)*)"/.exec(json);
      return match ? JSON.parse('"' + match[1] + '"') : '';
    } catch (e) {
      return '';
    }
  }

  function drainLinks() {
    reading = false;
    var ids = Object.keys(unread);
    if (!ids.length) return;
    var id = ids[0];
    linkCache[id] = readLink(unread[id]);
    delete unread[id];
    if (ids.length > 1) readSoon();
    if (linkCache[id]) schedule();
  }

  function readSoon() {
    if (reading) return;
    reading = true;
    idle(drainLinks, {timeout: 400});
  }

  function linkOf(drawing) {
    try {
      if (drawing.GetClassType() !== 'image') return '';
      var id = drawing.GetInternalId();
      if (id in linkCache) return linkCache[id];
      unread[id] = drawing;
      readSoon();
    } catch (e) {}
    return '';
  }

  function forgetLinks() {
    linkCache = Object.create(null);
    unread = Object.create(null);
    schedule();
  }

  ['Undo', 'Redo'].forEach(function (name) {
    var original = api[name];
    if (typeof original !== 'function') return;
    api[name] = function () {
      forgetLinks();
      return original.apply(this, arguments);
    };
  });

  function linkedPictures(slide) {
    var out = [];
    if (!slide) return out;
    try {
      slide.GetAllDrawings().forEach(function (drawing) {
        var link = linkOf(drawing);
        if (!link) return;
        out.push({
          id: drawing.GetInternalId(),
          link: link,
          title: (drawing.GetTitle && drawing.GetTitle()) || '',
          x: drawing.GetPosX() / EMU_PER_MM,
          y: drawing.GetPosY() / EMU_PER_MM,
          w: drawing.GetWidth() / EMU_PER_MM,
          h: drawing.GetHeight() / EMU_PER_MM,
          rot: (drawing.GetRotation && drawing.GetRotation()) || 0,
        });
      });
    } catch (e) {}
    return out;
  }

  function announce(pictures) {
    var links = pictures.map(function (picture) { return picture.link; }).filter(function (link, index, all) { return all.indexOf(link) === index; });
    var key = links.join('\n');
    if (key === linksSent) return;
    linksSent = key;
    host.emit('media:links', links);
  }

  function slideBox() {
    var rect = commands.motionSlideRect && commands.motionSlideRect();
    if (!rect) return null;
    return {left: rect.left, top: rect.top, scale: rect.width / (api.get_PresentationWidth() / EMU_PER_MM)};
  }

  function showBox() {
    var stage = document.getElementById('drime-show');
    if (!stage) return null;
    var canvas = Array.prototype.slice.call(stage.querySelectorAll('canvas')).sort(function (a, b) { return b.width * b.height - a.width * a.height; })[0];
    if (!canvas) return null;
    var box = canvas.getBoundingClientRect();
    var widthMm = api.get_PresentationWidth() / EMU_PER_MM;
    var heightMm = api.get_PresentationHeight() / EMU_PER_MM;
    var scale = Math.min(box.width / widthMm, box.height / heightMm);
    return {left: box.left + (box.width - widthMm * scale) / 2, top: box.top + (box.height - heightMm * scale) / 2, scale: scale};
  }

  function place(picture, box) {
    return {x: box.left + picture.x * box.scale, y: box.top + picture.y * box.scale, w: picture.w * box.scale, h: picture.h * box.scale, rot: picture.rot};
  }

  function refresh() {
    try {
      update();
    } catch (e) {
      scheduled = false;
    }
  }

  function update() {
    scheduled = false;
    var deck = presentation();
    var pictures = showing ? [] : linkedPictures(deck && deck.GetCurrentSlide());
    if (!showing) announce(pictures);
    var box = showing ? null : slideBox();
    items = box
      ? pictures
          .filter(function (picture) { return !!videos[picture.link]; })
          .map(function (picture) {
            return {id: picture.id, link: picture.link, provider: videos[picture.link], title: picture.title, rect: place(picture, box)};
          })
      : [];
    render();
    if (following) {
      var item = items.filter(function (entry) { return entry.id === following; })[0];
      var clip = stageClip();
      var rects = item ? JSON.stringify([item.rect, clip]) : 'gone';
      if (rects !== lastRects) {
        lastRects = rects;
        host.emit('media:rect', {id: following, rect: item ? item.rect : null, clip: clip});
      }
    }
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(refresh);
  }

  function styles() {
    if (document.getElementById(LAYER_ID + '-style')) return;
    var style = document.createElement('style');
    style.id = LAYER_ID + '-style';
    style.textContent =
      '#' + LAYER_ID + '{position:fixed;inset:0;pointer-events:none;z-index:6;overflow:hidden;}' +
      '#' + LAYER_ID + ' button{position:absolute;display:flex;align-items:center;gap:6px;height:28px;padding:0 10px 0 8px;border:0;border-radius:10px;' +
      'font:600 12px/1 system-ui,-apple-system,"Segoe UI",sans-serif;color:#fff;background:rgba(17,17,17,.74);white-space:nowrap;' +
      'box-shadow:0 0 0 1px rgba(255,255,255,.14),0 2px 10px rgba(0,0,0,.26);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);' +
      'pointer-events:auto;cursor:pointer;opacity:0;transform:translateY(2px);transition:opacity 140ms ease,transform 140ms ease,background-color 120ms ease;}' +
      '#' + LAYER_ID + ' button.is-shown{opacity:1;transform:none;}' +
      '#' + LAYER_ID + ' button:hover{background:rgba(38,38,38,.88);}' +
      '#' + LAYER_ID + ' button:focus-visible{outline:2px solid #fff;outline-offset:1px;}' +
      '#' + LAYER_ID + ' svg{width:14px;height:14px;display:block;}' +
      '@media (prefers-reduced-motion:reduce){#' + LAYER_ID + ' button{transition:none;}}';
    document.head.appendChild(style);
  }

  function layer() {
    var element = document.getElementById(LAYER_ID);
    if (!element) {
      styles();
      element = document.createElement('div');
      element.id = LAYER_ID;
      document.body.appendChild(element);
    }
    return element;
  }

  var ICON_PLAY = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.2 3.6v8.8a.8.8 0 0 0 1.2.7l6.9-4.4a.8.8 0 0 0 0-1.4L6.4 2.9a.8.8 0 0 0-1.2.7z" fill="currentColor"/></svg>';

  function stop(event) {
    event.stopPropagation();
    if (event.type !== 'pointerdown') event.preventDefault();
  }

  function render() {
    var root = layer();
    var view = document.getElementById('id_viewer');
    var box = view ? view.getBoundingClientRect() : null;
    var moving = !!(view && view.style.transform);
    var buttons = root.children;
    items.forEach(function (item, index) {
      var button = buttons[index];
      if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.innerHTML = ICON_PLAY + '<span></span>';
        button.addEventListener('pointerdown', stop, true);
        button.addEventListener('mousedown', stop, true);
        button.addEventListener('click', function (event) {
          stop(event);
          var id = button.getAttribute('data-video-id');
          var target = items.filter(function (entry) { return entry.id === id; })[0];
          if (target) play(target, 'edit');
        });
        root.appendChild(button);
      }
      button.setAttribute('data-video-id', item.id);
      button.setAttribute('data-video-provider', item.provider);
      button.lastChild.textContent = labels.play;
      button.setAttribute('aria-label', labels.play + (item.title ? ': ' + item.title : ''));
      var rect = item.rect;
      var bottom = rect.y + rect.h;
      var visible = !!box && rect.w > 96 && rect.h > 54 && bottom > box.top && rect.y < box.bottom && rect.x + rect.w > box.left && rect.x < box.right;
      var shown = visible && !moving && (index === hovered || !!selectedLinks[item.link]) && following !== item.id;
      button.style.left = Math.round(rect.x + 10) + 'px';
      button.style.top = Math.round(Math.min(bottom, box ? box.bottom : bottom) - 38) + 'px';
      button.classList.toggle('is-shown', shown);
      button.tabIndex = shown ? 0 : -1;
    });
    while (buttons.length > items.length) root.removeChild(root.lastChild);
  }

  function inside(rect, x, y) {
    var cx = rect.x + rect.w / 2;
    var cy = rect.y + rect.h / 2;
    var angle = (-(rect.rot || 0) * Math.PI) / 180;
    var dx = x - cx;
    var dy = y - cy;
    var rx = dx * Math.cos(angle) - dy * Math.sin(angle);
    var ry = dx * Math.sin(angle) + dy * Math.cos(angle);
    return Math.abs(rx) <= rect.w / 2 && Math.abs(ry) <= rect.h / 2;
  }

  function hit(x, y) {
    for (var i = items.length - 1; i >= 0; i--) if (inside(items[i].rect, x, y)) return i;
    return -1;
  }

  function stageClip() {
    var view = document.getElementById('id_viewer');
    if (!view) return null;
    var box = view.getBoundingClientRect();
    return {x: box.left, y: box.top, w: box.width, h: box.height};
  }

  function play(item, context) {
    playing = true;
    playedAt = Date.now();
    playedRect = item.rect;
    following = item.id;
    var clip = stageClip();
    lastRects = JSON.stringify([item.rect, clip]);
    host.emit('media:play', {id: item.id, url: item.link, provider: item.provider, title: item.title, rect: item.rect, clip: clip, context: context});
    render();
  }

  function onPlayButton(item, x, y) {
    var r = item.rect;
    var radius = Math.max(16, Math.min(r.w, r.h) * PLAY_BUTTON);
    var dx = x - (r.x + r.w / 2);
    var dy = y - (r.y + r.h / 2);
    return dx * dx + dy * dy <= radius * radius;
  }

  var pressed = null;

  function pressPlay(event) {
    pressed = null;
    if (showing || playing || !event.isPrimary || event.button !== 0 || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;
    var view = document.getElementById('id_main_view');
    if (!view || !view.contains(event.target)) return;
    var index = hit(event.clientX, event.clientY);
    if (index < 0 || !onPlayButton(items[index], event.clientX, event.clientY)) return;
    pressed = {id: items[index].id, x: event.clientX, y: event.clientY};
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  function releasePlay(event) {
    if (!pressed || !event.isPrimary) return;
    var press = pressed;
    pressed = null;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (Math.abs(event.clientX - press.x) > 6 || Math.abs(event.clientY - press.y) > 6) return;
    var item = items.filter(function (entry) { return entry.id === press.id; })[0];
    if (item) play(item, 'edit');
  }

  function swallowPress(event) {
    if (!pressed && !(playing && Date.now() - playedAt < 400)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  document.addEventListener('pointerdown', pressPlay, true);
  document.addEventListener('pointerup', releasePlay, true);
  ['mousedown', 'mouseup', 'click', 'dblclick'].forEach(function (type) {
    document.addEventListener(type, swallowPress, true);
  });

  document.addEventListener('mousemove', function (event) {
    if (!items.length && hovered < 0) return;
    var next = hit(event.clientX, event.clientY);
    if (next !== hovered) {
      hovered = next;
      render();
    }
  }, {passive: true, capture: true});

  var swallowing = 0;
  var GESTURE_MS = 800;

  function inGesture() {
    return Date.now() - swallowing < GESTURE_MS;
  }

  function closeOnPress(event) {
    if (inGesture()) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (!playing || Date.now() - playedAt < GESTURE_MS) return;
    var current = items.filter(function (entry) { return entry.id === following; })[0];
    var rect = current ? current.rect : playedRect;
    if (rect && inside(rect, event.clientX, event.clientY)) return;
    playing = false;
    host.emit('media:stop', 'outside');
    if (showing) {
      swallowing = Date.now();
      event.preventDefault();
      event.stopPropagation();
    }
  }

  function swallowRest(event) {
    if (!inGesture()) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.type === 'click') swallowing = 0;
  }

  document.addEventListener('pointerdown', closeOnPress, true);
  document.addEventListener('mousedown', closeOnPress, true);
  ['pointerup', 'mouseup', 'click'].forEach(function (type) {
    document.addEventListener(type, swallowRest, true);
  });

  document.addEventListener('keydown', function (event) {
    if (!playing || event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    playing = false;
    host.emit('media:stop', 'escape');
  }, true);

  document.addEventListener('dblclick', function (event) {
    if (showing || !items.length) return;
    var view = document.getElementById('id_main_view');
    if (!view || !view.contains(event.target)) return;
    var index = hit(event.clientX, event.clientY);
    if (index >= 0) play(items[index], 'edit');
  }, true);

  api.asc_registerCallback('asc_onHyperlinkClick', function (url) {
    if (!showing || !videos[url]) return;
    var deck = presentation();
    var slide = null;
    try {
      slide = deck && deck.GetSlideByIndex(showing.slide);
    } catch (e) {}
    var picture = linkedPictures(slide).filter(function (entry) { return entry.link === url; })[0];
    var box = showBox();
    if (!picture || !box) return;
    following = '';
    playing = true;
    playedAt = Date.now();
    playedRect = place(picture, box);
    host.emit('media:play', {id: picture.id, url: url, provider: videos[url], title: picture.title, rect: playedRect, context: 'show'});
  });

  api.asc_registerCallback('asc_onDemonstrationSlideChanged', function (index) {
    showing = {slide: index};
    host.emit('media:stop', 'slide');
    schedule();
  });

  api.asc_registerCallback('asc_onEndDemonstration', function () {
    showing = null;
    host.emit('media:stop', 'show');
    schedule();
  });

  function refreshSelectedLink(objects, links) {
    var position = null;
    var count = 0;
    (objects || []).forEach(function (object) {
      try {
        if (object.get_ObjectType() !== Asc.c_oAscTypeSelectElement.Image) return;
        count++;
        position = object.get_ObjectValue().get_Position();
      } catch (e) {}
    });
    if (count !== 1 || !position) return;
    var link = Object.keys(links)[0] || '';
    try {
      var deck = presentation();
      var slide = deck && deck.GetCurrentSlide();
      (slide ? slide.GetAllDrawings() : []).forEach(function (drawing) {
        if (drawing.GetClassType() !== 'image') return;
        if (Math.abs(drawing.GetPosX() / EMU_PER_MM - position.get_X()) < 0.05 && Math.abs(drawing.GetPosY() / EMU_PER_MM - position.get_Y()) < 0.05) {
          var id = drawing.GetInternalId();
          delete unread[id];
          linkCache[id] = link;
        }
      });
    } catch (e) {}
  }

  api.asc_registerCallback('asc_onFocusObject', function (objects) {
    var image = false;
    var links = {};
    (objects || []).forEach(function (object) {
      try {
        var type = object.get_ObjectType();
        if (type === Asc.c_oAscTypeSelectElement.Image) image = true;
        if (type === Asc.c_oAscTypeSelectElement.Hyperlink) links[String(object.get_ObjectValue().get_Value() || '')] = true;
      } catch (e) {}
    });
    selectedLinks = image ? links : {};
    if (image) refreshSelectedLink(objects, links);
    schedule();
  });

  ['asc_onZoomChange', 'asc_onCurrentPage', 'asc_onUpdateScrolls', 'asc_onCanUndo', 'asc_onCanRedo', 'asc_onDocumentContentReady', 'asc_onCountPages'].forEach(function (name) {
    api.asc_registerCallback(name, schedule);
  });
  window.addEventListener('resize', schedule);
  setInterval(function () {
    if (!document.hidden && (items.length || following)) schedule();
  }, POLL_MS);

  commands.videoKinds = function (map) {
    videos = Object.create(null);
    Object.keys(map || {}).forEach(function (link) {
      if (typeof map[link] === 'string') videos[link] = map[link];
    });
    schedule();
    return Object.keys(videos).length;
  };

  function editingText() {
    var caret = document.getElementById('id_target_cursor');
    return !!caret && caret.style.display !== 'none' && caret.style.visibility !== 'hidden' && caret.offsetWidth > 0;
  }

  document.addEventListener('paste', function (event) {
    if (showing || !patterns.length || editingText()) return;
    var text = String((event.clipboardData && event.clipboardData.getData('text/plain')) || '').trim();
    if (!text || text.length > 2048 || /\s/.test(text)) return;
    if (!patterns.some(function (pattern) { return pattern.test(text); })) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    host.emit('media:paste-url', {url: text, at: Date.now()});
  }, true);

  commands.videoPatterns = function (list) {
    patterns = (list || []).map(function (source) {
      try {
        return new RegExp(source, 'i');
      } catch (e) {
        return null;
      }
    }).filter(Boolean);
    return patterns.length;
  };

  commands.videoLabels = function (values) {
    if (values && values.play) labels.play = String(values.play);
    schedule();
    return true;
  };

  commands.videoFollow = function (id) {
    following = id ? String(id) : '';
    if (!id) playing = false;
    lastRects = '';
    schedule();
    return true;
  };

  commands.videoState = function () {
    refresh();
    return items.map(function (item) {
      return {id: item.id, link: item.link, provider: item.provider, rect: item.rect};
    });
  };

  commands.videoPlay = function (id) {
    refresh();
    var item = items.filter(function (entry) { return entry.id === id; })[0];
    if (!item) return false;
    play(item, 'edit');
    return true;
  };

  function waitForNewPicture(before, timeout) {
    return new Promise(function (resolve) {
      var started = Date.now();
      (function check() {
        var deck = presentation();
        var slide = deck && deck.GetCurrentSlide();
        var found = null;
        try {
          (slide ? slide.GetAllDrawings() : []).forEach(function (drawing) {
            if (drawing.GetClassType() === 'image' && !before[drawing.GetInternalId()]) found = drawing.GetInternalId();
          });
        } catch (e) {}
        if (found || Date.now() - started > timeout) resolve(found);
        else setTimeout(check, 100);
      })();
    });
  }

  function selectPicture(id) {
    var current = presentation();
    var slide = current && current.GetCurrentSlide();
    (slide ? slide.GetAllDrawings() : []).forEach(function (drawing) {
      if (drawing.GetInternalId() === id) drawing.Select();
    });
  }

  function framePicture(video) {
    var slideW = api.get_PresentationWidth() / EMU_PER_MM;
    var slideH = api.get_PresentationHeight() / EMU_PER_MM;
    var ratio = video.ratio > 0 ? video.ratio : 16 / 9;
    var w = slideW * 0.6;
    var h = w / ratio;
    if (h > slideH * 0.7) {
      h = slideH * 0.7;
      w = h * ratio;
    }
    var position = new Asc.CPosition();
    position.put_X((slideW - w) / 2);
    position.put_Y((slideH - h) / 2);
    return {w: w, h: h, position: position};
  }

  function webAddress(value) {
    try {
      var url = new URL(String(value));
      return url.protocol === 'http:' || url.protocol === 'https:';
    } catch (e) {
      return false;
    }
  }

  commands.videoInsert = function (video, target) {
    var deck = presentation();
    var slide = deck && deck.GetCurrentSlide();
    if (!slide || !video || !webAddress(video.url)) return Promise.resolve(null);
    var before = {};
    slide.GetAllDrawings().forEach(function (drawing) { before[drawing.GetInternalId()] = true; });
    var intoPlaceholder = !!(target && target.kind === 'placeholder' && host.placeholderTarget && host.placeholderTarget());
    var done = host.historyGroup ? host.historyGroup() : function () {};
    var urls = (video.images || []).map(function (image) { return image.url; });
    api.AddImageUrl(urls, undefined, video.token || undefined, intoPlaceholder ? host.placeholderTarget() : undefined);
    return waitForNewPicture(before, 30000).then(function (id) {
      if (!id) return null;
      selectPicture(id);
      var props = new Asc.asc_CImgProperty();
      if (!intoPlaceholder) {
        var frame = framePicture(video);
        props.put_Width(frame.w);
        props.put_Height(frame.h);
        props.put_Position(frame.position);
      }
      props.asc_putTitle(video.title || '');
      props.asc_putDescription(video.description || video.title || video.url);
      api.ImgApply(props);
      var link = new Asc.CHyperlinkProperty();
      link.put_Value(video.url);
      link.put_ToolTip(video.title || video.url);
      api.add_Hyperlink(link);
      videos[video.url] = video.provider;
      linkCache[id] = video.url;
      delete unread[id];
      schedule();
      done();
      return id;
    });
  };
})();
