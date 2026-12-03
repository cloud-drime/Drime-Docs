/*
 * Copyright (C) 2026 DRIME SAS
 *
 * Part of the Drime Docs engine host, a modified version of ONLYOFFICE Docs
 * Community Edition, based on the original ONLYOFFICE software developed by
 * Ascensio System SIA. Modified by DRIME SAS in 2026: the engine methods
 * the editor may call through the bridge.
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

  window.DocsEngineMethods = {
    word: [
      'AddImageUrl', 'AddTextArt', 'ChangeShapeType', 'ClearFormating', 'DecreaseIndent', 'DistributeHorizontally',
      'DistributeVertically', 'FontSizeIn', 'FontSizeOut', 'HeadersAndFooters_DifferentFirstPage',
      'HeadersAndFooters_DifferentOddandEvenPage', 'HeadersAndFooters_LinkToPrevious', 'ImgApply', 'IncreaseIndent',
      'MergeCells', 'Redo', 'SetMarkerFormat', 'SetPaintFormat', 'SetTableDrawMode', 'SetTableEraseMode', 'SplitCell',
      'StartAddShape', 'StartChangeWrapPolygon', 'Undo', 'addColumnLeft', 'addColumnRight', 'addRowAbove',
      'addRowBelow', 'add_SectionBreak', 'asc_AcceptAllChanges', 'asc_AcceptChanges', 'asc_AddBlankPage',
      'asc_AddComplexFieldWithInstruction', 'asc_AddEndnote', 'asc_AddFootnote', 'asc_AddMath', 'asc_AddPageCount',
      'asc_AddParagraphToTOC', 'asc_AddText', 'asc_CancelHdrFtrEditing', 'asc_ChangeTextCase',
      'asc_ClearAllSpecialForms', 'asc_ConvertFootnoteType', 'asc_ConvertMathView', 'asc_ConvertTableToText',
      'asc_DistributeTableCells', 'asc_EditComplexFieldInstruction', 'asc_EditSelectAll',
      'asc_GetComplexFieldInstruction', 'asc_GetEndnoteProps', 'asc_GetFootnoteProps', 'asc_GetNextRevisionsChange',
      'asc_GetPrevRevisionsChange', 'asc_GetRevisionsChangesStack', 'asc_GetSectionsCount', 'asc_GetSelectedText',
      'asc_GotoEndnote', 'asc_GotoFootnote', 'asc_IsCursorInEndnote', 'asc_IsCursorInFootnote',
      'asc_MoveToFillingForm', 'asc_RejectAllChanges', 'asc_RejectChanges', 'asc_RemoveAllCustomStyles',
      'asc_RemoveAllFootnotes', 'asc_RemoveContentControl', 'asc_RemoveStyle', 'asc_RemoveTableCells',
      'asc_SelectSearchElement', 'asc_SetAutoCorrectDoubleSpaceWithPeriod', 'asc_SetAutoCorrectFirstLetterOfCells',
      'asc_SetAutoCorrectFirstLetterOfSentences', 'asc_SetAutoCorrectHyperlinks', 'asc_SetAutoCorrectHyphensWithDash',
      'asc_SetAutoCorrectSmartQuotes', 'asc_SetAutomaticBulletedLists', 'asc_SetAutomaticNumberedLists',
      'asc_SetEndnoteProps', 'asc_SetFixedForm', 'asc_SetFootnoteProps', 'asc_SetFormValue',
      'asc_SetLineNumbersProps', 'asc_SetNumberingLvl', 'asc_SetParagraphSuppressLineNumbers',
      'asc_SetSectionPageNumFormat', 'asc_SetSectionPageNumProps', 'asc_SetSectionProps', 'asc_SetSectionStartPage',
      'asc_SpecialPaste', 'asc_StartTextAroundSearch', 'asc_UpdateTablesOfFigures', 'asc_WatermarkRemove',
      'asc_addChartDrawingObject', 'asc_addSpaceAfterParagraph', 'asc_addSpaceBeforeParagraph',
      'asc_convertImageToShapes', 'asc_createSmartArt', 'asc_cropFill', 'asc_cropFit', 'asc_editChartInFrameEditor',
      'asc_editOleTableInFrameEditor', 'asc_editPointsGeometry', 'asc_endEditCrop', 'asc_endFindText',
      'asc_getDefaultLanguage', 'asc_getUrlType', 'asc_insertSymbol', 'asc_mergeSelectedShapes',
      'asc_removeCustomProperty', 'asc_removeSpaceAfterParagraph', 'asc_removeSpaceBeforeParagraph',
      'asc_selectSearchingResults', 'asc_setDefaultLanguage', 'asc_setRtlTextDirection', 'asc_startEditCrop',
      'change_DocSize', 'change_PageOrient', 'goToPage', 'put_AddColumnBreak', 'put_AddPageBreak',
      'put_HeadersAndFootersDistance', 'put_PageNum', 'put_PrAlign', 'put_PrLineSpacing', 'put_ShapesAlign',
      'put_ShowParaMarks', 'put_Style', 'put_TextPrBaseline', 'put_TextPrBold', 'put_TextPrFontName',
      'put_TextPrFontSize', 'put_TextPrItalic', 'put_TextPrLang', 'put_TextPrStrikeout', 'put_TextPrUnderline',
      'remColumn', 'remRow', 'remTable', 'selectCell', 'selectColumn', 'selectRow', 'selectTable',
      'setEndPointHistory', 'setStartPointHistory', 'startGetDocInfo', 'stopGetDocInfo', 'tblApply', 'zoom',
      'zoomCustomMode', 'zoomFitToPage', 'zoomFitToWidth', 'zoomIn', 'zoomOut',
    ],
    cell: [
      'asc_CloseGoalClose', 'asc_CloseSolver', 'asc_ContinueGoalSeek', 'asc_ContinueSolver',
      'asc_DistributeSelectedDrawingObjectHor', 'asc_DistributeSelectedDrawingObjectVer', 'asc_EditSelectAll',
      'asc_GetSelectedText', 'asc_PauseGoalSeek', 'asc_Redo', 'asc_RemoveTraceArrows', 'asc_SelectSearchElement', 'asc_StartGoalSeek',
      'asc_StepGoalSeek', 'asc_StopSolver', 'asc_TraceDependents', 'asc_TracePrecedents', 'asc_Undo',
      'asc_addImageDrawingObject', 'asc_calculate', 'asc_changeGroupDetails', 'asc_changeShapeType',
      'asc_checkAddGroup', 'asc_clearOutline', 'asc_closeCellEditor', 'asc_convertImageToShapes', 'asc_cropFill',
      'asc_cropFit', 'asc_decreaseCellDigitNumbers', 'asc_decreaseFontSize', 'asc_editOleTableInFrameEditor',
      'asc_editPointsGeometry', 'asc_endEditCrop', 'asc_getGroupSummaryBelow', 'asc_getGroupSummaryRight',
      'asc_group', 'asc_groupGraphicsObjects', 'asc_increaseCellDigitNumbers', 'asc_increaseFontSize',
      'asc_insertInCell', 'asc_insertSymbol', 'asc_mergeSelectedShapes', 'asc_refreshAllPivots',
      'asc_removeCustomProperty', 'asc_removeHyperlink', 'asc_setCellBold', 'asc_setCellHiddenFormulas',
      'asc_setCellItalic', 'asc_setCellLocked', 'asc_setCellStrikeout', 'asc_setCellStyle', 'asc_setCellSubscript',
      'asc_setCellSuperscript', 'asc_setCellUnderline', 'asc_setGraphicObjectProps', 'asc_setGroupSummary',
      'asc_setSelectedDrawingObjectAlign', 'asc_setSelectedDrawingObjectLayer', 'asc_setSelectionDialogMode',
      'asc_setShowFormulas', 'asc_setViewMode', 'asc_setZoom', 'asc_showAutoComplete', 'asc_startEditCrop',
      'asc_startWizard', 'asc_unGroupGraphicsObjects', 'asc_ungroup', 'setEndPointHistory', 'setStartPointHistory',
    ],
    slide: [
      'ChangeShapeType', 'ClearFormating', 'Copy', 'Cut', 'DecreaseIndent', 'FontSizeIn', 'FontSizeOut', 'ImgApply',
      'IncreaseIndent', 'Paste', 'Redo', 'SetPaintFormat', 'ShapeApply', 'Undo', 'asc_EditSelectAll', 'asc_GetSelectedText',
      'asc_Remove', 'asc_addChartDrawingObject', 'asc_convertImageToShapes', 'asc_cropFill', 'asc_cropFit',
      'asc_editOleTableInFrameEditor', 'asc_editPointsGeometry', 'asc_endEditCrop', 'asc_insertSymbol',
      'asc_mergeSelectedShapes', 'asc_nativeGetFile', 'asc_removeCustomProperty', 'asc_setSpellCheck',
      'asc_startEditCrop', 'put_ListType', 'put_PrAlign', 'put_PrLineSpacing', 'put_TextPrBold', 'put_TextPrFontName',
      'put_TextPrFontSize', 'put_TextPrItalic', 'put_TextPrStrikeout', 'put_TextPrUnderline', 'setEndPointHistory',
      'setStartPointHistory',
    ],
  };
})();
