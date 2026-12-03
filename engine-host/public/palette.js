/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: the editor's colour
 * palette (accents, text, links, styles, charts and conditional formats)
 * shared by the three engines.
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

  var accents = ['#05AB58', '#A072E6', '#C83063', '#3656EE', '#DE6907', '#209FBC'];

  window.DocsPalette = {
    accents: accents,
    chart: accents.slice(),
    ink: '#171717',
    muted: '#737373',
    paper: '#FFFFFF',
    dark2: '#545454',
    light2: '#F2F2F2',
    link: '#2563EB',
    visited: '#1D4ED8',
    tableBorder: '#D9D9D9',
    tableHeader: '#F2F2F2',
    styles: {
      Title: '#171717',
      Subtitle: '#737373',
      'Heading 1': '#171717',
      'Heading 2': '#171717',
      'Heading 3': '#262626',
      'Heading 4': '#404040',
      'Heading 5': '#525252',
      'Heading 6': '#737373',
      'Heading 7': '#737373',
      'Heading 8': '#737373',
      'Heading 9': '#737373',
      Quote: '#525252',
      'Intense Quote': '#171717',
      'Intense Emphasis': '#171717',
      'Intense Reference': '#171717',
      'Subtle Emphasis': '#525252',
      'Subtle Reference': '#737373',
      Caption: '#737373',
      'TOC Heading': '#171717',
    },
    shape: {fill: '#05AB58', line: '#05AB58', text: '#FFFFFF'},
    line: '#171717',
    conditional: {
      bars: ['#3656EE', '#05AB58', '#C83063', '#DE6907', '#209FBC', '#A072E6'],
      negative: '#C83063',
      scale: {low: '#D96E92', mid: '#FFDE59', high: '#50C48A', blank: '#FFFFFF', cool: '#7289F3'},
      highlight: [
        ['9F1D47', 'FBE3EB'],
        ['8A4B00', 'FFF1D6'],
        ['03723B', 'DDF5E8'],
        [null, 'FBE3EB'],
        ['C83063'],
        [null, null, 'C83063'],
      ],
    },
  };
})();
