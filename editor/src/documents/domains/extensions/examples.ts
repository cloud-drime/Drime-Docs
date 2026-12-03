import {message, type MessageDescriptor} from '../../../i18n';

export interface MacroExample {
  id: string;
  name: MessageDescriptor;
  description: MessageDescriptor;
  code: string;
}

export const BLANK_MACRO = `(function () {
  var doc = Api.GetDocument();

})();
`;

export const MACRO_EXAMPLES: MacroExample[] = [
  {
    id: 'color-word',
    name: message('Color every occurrence of a word'),
    description: message('Makes a word bold and red everywhere in the document'),
    code: `(function () {
  var word = 'Important';
  var matchCase = false;

  Api.GetDocument()
    .Search(word, matchCase)
    .forEach(function (range) {
      range.SetColor(220, 38, 38, false);
      range.SetBold(true);
    });
})();
`,
  },
  {
    id: 'highlight-words',
    name: message('Highlight a list of words'),
    description: message('Highlights each word of a list in yellow'),
    code: `(function () {
  var words = ['Summary', 'Deadline', 'Budget'];

  var doc = Api.GetDocument();
  words.forEach(function (word) {
    doc.Search(word, true).forEach(function (range) {
      range.SetHighlight('yellow');
    });
  });
})();
`,
  },
  {
    id: 'insert-date',
    name: message('Insert today\'s date'),
    description: message('Inserts the date at the cursor'),
    code: `(function () {
  var paragraph = Api.CreateParagraph();
  paragraph.AddText(new Date().toLocaleDateString());

  Api.GetDocument().InsertContent([paragraph], true);
})();
`,
  },
];
