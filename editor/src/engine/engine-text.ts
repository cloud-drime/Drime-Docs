import type {EngineDocumentType} from '../host';
import {message, type MessageDescriptor, type Translate} from '../i18n';

type TextTable = Record<string, MessageDescriptor>;

const SHARED: TextTable = {
  Series: message('Series'),
  'Diagram Title': message('Chart title'),
  'X Axis': message('X axis'),
  'Y Axis': message('Y axis'),
  'Your text here': message('Your text here'),
  None: message('None'),
  Text: message('Text'),
};

const HEADINGS: TextTable = {
  'Heading 1': message('Heading 1'),
  'Heading 2': message('Heading 2'),
  'Heading 3': message('Heading 3'),
  'Heading 4': message('Heading 4'),
  'Heading 5': message('Heading 5'),
  'Heading 6': message('Heading 6'),
  'Heading 7': message('Heading 7'),
  'Heading 8': message('Heading 8'),
  'Heading 9': message('Heading 9'),
};

const WORD_STYLES: TextTable = {
  ...HEADINGS,
  Normal: message('Normal'),
  'No Spacing': message('No spacing'),
  Title: message('Title'),
  Subtitle: message('Subtitle'),
  Quote: message('Quote'),
  'Intense Quote': message('Intense quote'),
  'List Paragraph': message('List paragraph'),
  'footnote text': message('Footnote text'),
  Caption: message('Caption'),
  'endnote text': message('Endnote text'),
  'Default Paragraph Font': message('Default paragraph font'),
  'No List': message('No list'),
  'Intense Emphasis': message('Intense emphasis'),
  'Intense Reference': message('Intense reference'),
  'Subtle Emphasis': message('Subtle emphasis'),
  Emphasis: message('Emphasis'),
  Strong: message('Strong'),
  'Subtle Reference': message('Subtle reference'),
  'Book Title': message('Book title'),
  'footnote reference': message('Footnote reference'),
  'endnote reference': message('Endnote reference'),
  'Tab title 1': message('Tab title 1'),
  'Tab title 2': message('Tab title 2'),
  'Tab title 3': message('Tab title 3'),
};

const WORD: TextTable = {
  ...WORD_STYLES,
  'Error! Bookmark not defined.': message('Error! Bookmark not defined.'),
  above: message('above'),
  below: message('below'),
  'on page ': message('on page'),
  Header: message('Header'),
  Footer: message('Footer'),
  'First Page ': message('First page'),
  'Even Page ': message('Even page'),
  'Odd Page ': message('Odd page'),
  'Same as Previous': message('Same as previous'),
  'Current Document': message('Current document'),
  'Table of Contents': message('Table of contents'),
  'Syntax Error': message('Syntax error'),
  'Missing Operator': message('Missing operator'),
  'Missing Argument': message('Missing argument'),
  'Number Too Large To Format': message('Number too large to format'),
  'Zero Divide': message('Division by zero'),
  'Is Not In Table': message('Is not in table'),
  'Index Too Large': message('Index too large'),
  'The Formula Not In Table': message('The formula is not in a table'),
  'Table Index Cannot be Zero': message('Table index cannot be zero'),
  'Undefined Bookmark': message('Undefined bookmark'),
  'Unexpected End of Formula': message('Unexpected end of formula'),
  Hyperlink: message('Link'),
  'Error! Main Document Only.': message('Error! Main document only.'),
  'Error! Not a valid bookmark self-reference.': message('Error! Not a valid bookmark self-reference.'),
  'Error! No text of specified style in document.': message('Error! No text of specified style in document.'),
  'Choose an item': message('Choose an item'),
  'Enter a date': message('Enter a date'),
  'Type equation here': message('Type an equation here'),
  'Click to load image': message('Click to load image'),
  'No table of figures entries found.': message('No table of figures entries found.'),
  'table of figures': message('Table of figures'),
  'TOC Heading': message('TOC heading'),
  Anyone: message('Anyone'),
  Signature: message('Signature'),
};

const ACCENT = message('Accent');

const CELL: TextTable = {
  Normal: message('Normal'),
  Neutral: message('Neutral'),
  Bad: message('Bad'),
  Good: message('Good'),
  Input: message('Input'),
  Output: message('Output'),
  Calculation: message('Calculation'),
  'Check Cell': message('Check cell'),
  'Explanatory Text': message('Explanatory text'),
  Note: message('Note'),
  'Linked Cell': message('Linked cell'),
  'Warning Text': message('Warning text'),
  ...HEADINGS,
  Title: message('Title'),
  Total: message('Total'),
  Currency: message('Currency'),
  Percent: message('Percent'),
  Comma: message('Comma'),
  Table: message('Table'),
  Confidential: message('Confidential'),
  'Prepared by ': message('Prepared by'),
  Page: message('Page'),
  'Page %1 of %2': message('Page %1 of %2'),
  Pages: message('Pages'),
  Date: message('Date'),
  Time: message('Time'),
  Tab: message('Tab'),
  File: message('File'),
  Column: message('Column'),
  Row: message('Row'),
  '%1 of %2': message('%1 of %2'),
  '(All)': message('(All)'),
  Values: message('Values'),
  'Grand Total': message('Grand total'),
  'Row Labels': message('Row labels'),
  'Column Labels': message('Column labels'),
  'Multi-Select (Alt+S)': message('Multi-select'),
  'Clear Filter (Alt+C)': message('Clear filter'),
  '(blank)': message('(blank)'),
  Group: message('Group'),
  Seconds: message('Seconds'),
  Minutes: message('Minutes'),
  Hours: message('Hours'),
  Days: message('Days'),
  Months: message('Months'),
  Quarters: message('Quarters'),
  Years: message('Years'),
  '%1 or %2': message('%1 or %2'),
  Qtr: message('Qtr'),
  Sheet: message('Sheet'),
  Slicer: message('Slicer'),
  Info: message('Info'),
  Picture: message('Picture'),
  PivotTable: message('Pivot table'),
  View: message('View'),
};

const SLIDE: TextTable = {
  'Slide title': message('Click to add title'),
  'Slide subtitle': message('Click to add subtitle'),
  'Slide text': message('Click to add text'),
  'Click to add notes': message('Click to add notes'),
  'Click to add first slide': message('Click to add the first slide'),
  Chart: message('Chart'),
  ClipArt: message('Clip art'),
  Diagram: message('Smart diagram'),
  'Date and time': message('Date and time'),
  Header: message('Header'),
  Footer: message('Footer'),
  Media: message('Media'),
  Picture: message('Picture'),
  Image: message('Image'),
  'Slide number': message('Slide number'),
  Table: message('Table'),
  Loading: message('Loading…'),
  Object: message('Object'),
  'First Slide': message('First slide'),
  'Previous Slide': message('Previous slide'),
  'Next Slide': message('Next slide'),
  'Last Slide': message('Last slide'),
};

const TABLES: Record<EngineDocumentType, TextTable> = {word: WORD, cell: CELL, slide: SLIDE};

export function engineText(documentType: EngineDocumentType, translate: Translate | undefined): Record<string, string> {
  const resolve = translate ?? ((descriptor: MessageDescriptor) => descriptor.message);
  const text: Record<string, string> = {};
  for (const [key, descriptor] of Object.entries({...SHARED, ...TABLES[documentType]})) {
    const trailing = /\s+$/.exec(key)?.[0] ?? '';
    text[key] = resolve(descriptor).trimEnd() + trailing;
  }
  if (documentType === 'cell') {
    const accent = resolve(ACCENT);
    text['Currency [0]'] = `${text.Currency} [0]`;
    text['Comma [0]'] = `${text.Comma} [0]`;
    for (let index = 1; index < 7; index++) {
      text[`Accent${index}`] = `${accent}${index}`;
      for (const share of [20, 40, 60]) text[`${share}% - Accent${index}`] = `${share}% - ${accent}${index}`;
    }
  }
  return text;
}
