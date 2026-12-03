export interface EngineSubscription {
  name: string;
  coalesce?: boolean;
}

export const ENGINE_SUBSCRIPTIONS: EngineSubscription[] = [
  {name: 'asc_onFontFamily', coalesce: true},
  {name: 'asc_onFontSize', coalesce: true},
  {name: 'asc_onBold', coalesce: true},
  {name: 'asc_onItalic', coalesce: true},
  {name: 'asc_onUnderline', coalesce: true},
  {name: 'asc_onStrikeout', coalesce: true},
  {name: 'asc_onVerticalAlign', coalesce: true},
  {name: 'asc_onTextColor', coalesce: true},
  {name: 'asc_onTextHighLight', coalesce: true},
  {name: 'asc_onPrAlign', coalesce: true},
  {name: 'asc_onListType', coalesce: true},
  {name: 'asc_onParaSpacingLine', coalesce: true},
  {name: 'asc_onParaStyleName', coalesce: true},
  {name: 'asc_onCanUndo', coalesce: true},
  {name: 'asc_onCanRedo', coalesce: true},
  {name: 'asc_onCanCopyCut', coalesce: true},
  {name: 'asc_onCanAddHyperlink', coalesce: true},
  {name: 'asc_onFocusObject', coalesce: true},
  {name: 'asc_onZoomChange', coalesce: true},
  {name: 'asc_onShowParaMarks', coalesce: true},
  {name: 'asc_onDocumentModifiedChanged', coalesce: true},
  {name: 'asc_onCountPages', coalesce: true},
  {name: 'asc_onCurrentPage', coalesce: true},
  {name: 'asc_onDocSize', coalesce: true},
  {name: 'asc_onPageOrient', coalesce: true},

  {name: 'asc_onInitEditorFonts'},
  {name: 'asc_onInitEditorStyles'},
  {name: 'asc_onContextMenu'},
  {name: 'asc_onAuthParticipantsChanged'},
  {name: 'asc_onParticipantsChanged'},
  {name: 'asc_onStartAction'},
  {name: 'asc_onEndAction'},
  {name: 'asc_onSaveUrl'},
  {name: 'asc_onDownloadUrl'},
  {name: 'asc_onPrintUrl'},
  {name: 'asc_onDocumentName'},
];
