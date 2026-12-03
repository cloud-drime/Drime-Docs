import {Fragment, ReactNode} from 'react';
import {Trans} from '../../../i18n';
import {TrackedChange, TrackedChangeProp} from './review-store';

const KIND_LABELS: Record<string, ReactNode> = {
  inserted: <Trans message="Inserted:" />,
  deleted: <Trans message="Deleted:" />,
  movedTo: <Trans message="Moved:" />,
  movedUp: <Trans message="Moved up:" />,
  movedDown: <Trans message="Moved down:" />,
  paragraphInserted: <Trans message="Paragraph inserted" />,
  paragraphDeleted: <Trans message="Paragraph deleted" />,
  formatted: <Trans message="Formatted" />,
  paragraphFormatted: <Trans message="Paragraph formatted" />,
  tableChanged: <Trans message="Table settings changed" />,
  rowsAdded: <Trans message="Table rows added" />,
  rowsDeleted: <Trans message="Table rows deleted" />,
  changed: <Trans message="Changed" />,
};

const OBJECT_LABELS: Record<string, ReactNode> = {
  image: <Trans message="Image" />,
  shape: <Trans message="Shape" />,
  chart: <Trans message="Chart" />,
  equation: <Trans message="Equation" />,
};

const ON_OFF: Record<string, [ReactNode, ReactNode]> = {
  bold: [<Trans message="Bold" />, <Trans message="Not bold" />],
  italic: [<Trans message="Italic" />, <Trans message="Not italic" />],
  underline: [<Trans message="Underline" />, <Trans message="Not underlined" />],
  strikeout: [<Trans message="Strikethrough" />, <Trans message="Not strikethrough" />],
  doubleStrikeout: [<Trans message="Double strikethrough" />, <Trans message="Not double strikethrough" />],
  caps: [<Trans message="All caps" />, <Trans message="Not all caps" />],
  smallCaps: [<Trans message="Small caps" />, <Trans message="Not small caps" />],
  keepLines: [<Trans message="Keep lines together" />, <Trans message="Don't keep lines together" />],
  keepNext: [<Trans message="Keep with next" />, <Trans message="Don't keep with next" />],
  pageBreakBefore: [<Trans message="Page break before" />, <Trans message="No page break before" />],
};

const PLAIN: Record<string, ReactNode> = {
  superscript: <Trans message="Superscript" />,
  subscript: <Trans message="Subscript" />,
  baseline: <Trans message="Baseline" />,
  color: <Trans message="Font color" />,
  highlight: <Trans message="Highlight color" />,
  shading: <Trans message="Background color" />,
  language: <Trans message="Language" />,
  contextual: <Trans message="Don't add space between paragraphs of the same style" />,
  alignRight: <Trans message="Align right" />,
  alignLeft: <Trans message="Align left" />,
  alignCenter: <Trans message="Align center" />,
  alignJustify: <Trans message="Justify" />,
  spacingBeforeAuto: <Trans message="Spacing before auto" />,
  spacingAfterAuto: <Trans message="Spacing after auto" />,
  widowControl: <Trans message="Widow control" />,
  tabs: <Trans message="Change tabs" />,
  numbering: <Trans message="Change numbering" />,
};

function centimeters(mm: number) {
  return `${(mm / 10).toFixed(2)} cm`;
}

const WITH_DISTANCE: Record<string, ReactNode> = {
  spacing: <Trans message="Spacing" />,
  position: <Trans message="Position" />,
  indentLeft: <Trans message="Indent left" />,
  indentRight: <Trans message="Indent right" />,
  firstLine: <Trans message="First line" />,
  spacingBefore: <Trans message="Spacing before" />,
  spacingAfter: <Trans message="Spacing after" />,
};

const LINE_RULES = {
  atLeast: <Trans message="at least" />,
  multiple: <Trans message="multiple" />,
  exactly: <Trans message="exactly" />,
};

function PropLabel({prop}: {prop: TrackedChangeProp}) {
  if (prop.code in ON_OFF) return <>{ON_OFF[prop.code][prop.on === false ? 1 : 0]}</>;
  if (prop.code in PLAIN) return <>{PLAIN[prop.code]}</>;
  if (prop.code in WITH_DISTANCE && prop.mm !== undefined) {
    return (
      <>
        {WITH_DISTANCE[prop.code]} {centimeters(prop.mm)}
      </>
    );
  }
  if (prop.code === 'lineSpacing') {
    return (
      <>
        <Trans message="Line spacing" /> {prop.rule && LINE_RULES[prop.rule]} {prop.mm !== undefined ? centimeters(prop.mm) : prop.value}
      </>
    );
  }
  return <>{prop.value ?? prop.code}</>;
}

export function ChangeText({change}: {change: TrackedChange}) {
  const label = KIND_LABELS[change.kind] ?? KIND_LABELS.changed;
  return (
    <p className="break-words text-sm leading-[20px] text-main">
      <span className="font-semibold">{label}</span>
      {change.parts && (
        <span>
          {change.parts.map((part, index) => (
            <Fragment key={index}>
              {' '}
              {part.text ? part.text : <>&lt;{part.object && OBJECT_LABELS[part.object]}&gt;</>}
            </Fragment>
          ))}
        </span>
      )}
      {change.props && change.props.length > 0 && (
        <>
          <span className="font-semibold">:</span>{' '}
          {change.props.map((prop, index) => (
            <Fragment key={index}>
              {index > 0 && ', '}
              <PropLabel prop={prop} />
            </Fragment>
          ))}
        </>
      )}
    </p>
  );
}
