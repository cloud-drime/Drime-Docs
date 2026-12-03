/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: slide backgrounds
 * (fill, picture, theme graphics, apply to all, reset, add to theme).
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

  function apply(configure) {
    var props = new Asc.CAscSlideProps();
    configure(props);
    api.SetSlideProps(props);
    return true;
  }

  function currentSlide() {
    var builder = api.getJsApi && api.getJsApi();
    return builder ? builder.GetPresentation().GetSlideByIndex(api.getCurrentPage()) : null;
  }

  function state() {
    var slide = currentSlide();
    var elements = api.getSelectedElements() || [];
    var fill = null;
    for (var i = 0; i < elements.length; i++) {
      if (elements[i].get_ObjectType() === Asc.c_oAscTypeSelectElement.Slide) fill = elements[i].get_ObjectValue().get_background();
    }
    return {custom: !!(slide && slide.GetBackground()), fill: fill ? host.toWire(fill) : null};
  }

  var scheduled = false;
  function publish() {
    scheduled = false;
    post({type: 'events', events: [{name: 'slide:background', args: [state()]}]});
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(publish, 0);
  }

  ['asc_onFocusObject', 'asc_onDocumentContentReady', 'asc_onCanUndo', 'asc_onCanRedo'].forEach(function (name) {
    api.asc_registerCallback(name, schedule);
  });

  commands.slideBackgroundFill = function (fill) {
    return apply(function (props) {
      props.put_background(fill);
    });
  };

  commands.slideBackgroundImageUrl = function (url, token, blipType) {
    var blip = new Asc.asc_CFillBlip();
    blip.put_type(blipType);
    blip.put_url(url, token || undefined);
    var fill = new Asc.asc_CShapeFill();
    fill.put_type(Asc.c_oAscFill.FILL_TYPE_BLIP);
    fill.put_fill(blip);
    return commands.slideBackgroundFill(fill);
  };

  commands.slideBackgroundGraphics = function (show) {
    return apply(function (props) {
      props.put_ShowMasterSp(!!show);
    });
  };

  commands.slideBackgroundToAll = function () {
    return apply(function (props) {
      props.put_ApplyBackgroundToAll(true);
    });
  };

  commands.slideBackgroundReset = function () {
    return apply(function (props) {
      props.put_ResetBackground(true);
    });
  };

  commands.slideBackgroundToTheme = function () {
    var slide = currentSlide();
    var fill = slide && slide.GetBackground();
    var layout = slide && slide.GetLayout();
    var master = layout && layout.GetMaster();
    if (!fill || !master) return false;
    commands.slideBackgroundReset();
    if (currentSlide().GetBackground()) return false;
    master.SetBackground(fill);
    for (var i = 0, count = master.GetLayoutsCount(); i < count; i++) master.GetLayout(i).SetBackground(fill);
    api.Undo();
    api.Redo();
    schedule();
    return true;
  };

  commands.slideBackgroundState = state;
})();
