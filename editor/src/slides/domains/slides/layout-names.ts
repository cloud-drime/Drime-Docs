import {message, type MessageDescriptor} from '../../../i18n';

const NAMES: Record<string, MessageDescriptor> = {
  'title slide': message('Title slide'),
  'title and body': message('Title and body'),
  'title and content': message('Title and content'),
  'section header': message('Section header'),
  'two columns': message('Two columns'),
  'two content': message('Two content'),
  comparison: message('Comparison'),
  'title only': message('Title only'),
  'one column text': message('One column text'),
  'main point': message('Main point'),
  'section title and description': message('Section title and description'),
  caption: message('Caption'),
  'big number': message('Big number'),
  blank: message('Blank'),
  'content with caption': message('Content with caption'),
  'picture with caption': message('Picture with caption'),
  'title and vertical text': message('Title and vertical text'),
  'vertical title and text': message('Vertical title and text'),
};

export function layoutName(name: string): MessageDescriptor | null {
  return NAMES[name.trim().toLowerCase()] ?? null;
}
