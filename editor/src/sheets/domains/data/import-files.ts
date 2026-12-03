import {message, type MessageDescriptor} from '../../../i18n';

export const ENCODINGS: [string, MessageDescriptor][] = [
  ['utf-8', message('Unicode (UTF-8)')],
  ['utf-16le', message('Unicode (UTF-16 LE)')],
  ['utf-16be', message('Unicode (UTF-16 BE)')],
  ['windows-1252', message('Western European (Windows-1252)')],
  ['iso-8859-1', message('Western European (ISO 8859-1)')],
  ['iso-8859-15', message('Western European (ISO 8859-15)')],
  ['macintosh', message('Western European (Mac)')],
  ['windows-1250', message('Central European (Windows-1250)')],
  ['iso-8859-2', message('Central European (ISO 8859-2)')],
  ['windows-1251', message('Cyrillic (Windows-1251)')],
  ['koi8-r', message('Cyrillic (KOI8-R)')],
  ['ibm866', message('Cyrillic (DOS 866)')],
  ['windows-1253', message('Greek (Windows-1253)')],
  ['windows-1254', message('Turkish (Windows-1254)')],
  ['windows-1255', message('Hebrew (Windows-1255)')],
  ['windows-1256', message('Arabic (Windows-1256)')],
  ['windows-1257', message('Baltic (Windows-1257)')],
  ['windows-1258', message('Vietnamese (Windows-1258)')],
  ['windows-874', message('Thai (Windows-874)')],
  ['shift_jis', message('Japanese (Shift_JIS)')],
  ['euc-jp', message('Japanese (EUC-JP)')],
  ['gb18030', message('Chinese Simplified (GB18030)')],
  ['big5', message('Chinese Traditional (Big5)')],
  ['euc-kr', message('Korean (EUC-KR)')],
];

const BOMS: [number[], string][] = [
  [[0xef, 0xbb, 0xbf], 'utf-8'],
  [[0xff, 0xfe], 'utf-16le'],
  [[0xfe, 0xff], 'utf-16be'],
];

function bomEncoding(bytes: Uint8Array): string | null {
  return BOMS.find(([mark]) => mark.every((byte, index) => bytes[index] === byte))?.[1] ?? null;
}

export function detectEncoding(bytes: Uint8Array): string {
  return bomEncoding(bytes) ?? 'utf-8';
}

export function decode(bytes: Uint8Array, encoding: string): string {
  try {
    return new TextDecoder(encoding).decode(bytes);
  } catch {
    return new TextDecoder('utf-8').decode(bytes);
  }
}

export function decodeXml(bytes: Uint8Array): string {
  const head = new TextDecoder('latin1').decode(bytes.subarray(0, 200));
  const declared = /<\?xml[^>]*encoding=["']([^"']+)["']/i.exec(head)?.[1];
  return decode(bytes, bomEncoding(bytes) ?? declared ?? 'utf-8');
}

const leaf = (element: Element) => element.children.length === 0;

export function flattenXml(text: string): string[][] | null {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length || !doc.documentElement) return null;
  const groups = new Map<string, Element[]>();
  const walk = (element: Element, path: string, repeated: boolean) => {
    const here = `${path}/${element.tagName}`;
    const children = Array.from(element.children);
    if (children.length ? children.some(leaf) : repeated && element.attributes.length > 0) {
      const list = groups.get(here);
      if (list) list.push(element);
      else groups.set(here, [element]);
    }
    const counts = new Map<string, number>();
    children.forEach(child => counts.set(child.tagName, (counts.get(child.tagName) ?? 0) + 1));
    children.forEach(child => walk(child, here, (counts.get(child.tagName) ?? 0) > 1));
  };
  walk(doc.documentElement, '', false);
  let records: Element[] = [];
  groups.forEach(list => {
    if (list.length > records.length) records = list;
  });
  if (!records.length) {
    const root = doc.documentElement;
    if (!root.attributes.length && !(root.textContent ?? '').trim()) return null;
    records = [root];
  }
  const columns: string[] = [];
  const add = (name: string) => !columns.includes(name) && columns.push(name);
  const rows = records.map(record => {
    const values = new Map<string, string>();
    Array.from(record.attributes).forEach(attribute => {
      add(attribute.name);
      values.set(attribute.name, attribute.value);
    });
    if (leaf(record) && (record.textContent ?? '').trim()) {
      add(record.tagName);
      values.set(record.tagName, (record.textContent ?? '').trim());
    }
    Array.from(record.children)
      .filter(leaf)
      .forEach(child => {
        Array.from(child.attributes).forEach(attribute => {
          const name = `${child.tagName} ${attribute.name}`;
          add(name);
          values.set(name, attribute.value);
        });
        if (!child.attributes.length || (child.textContent ?? '').trim()) {
          add(child.tagName);
          values.set(child.tagName, values.has(child.tagName) ? `${values.get(child.tagName)}, ${(child.textContent ?? '').trim()}` : (child.textContent ?? '').trim());
        }
      });
    return values;
  });
  if (!columns.length) return null;
  return [columns, ...rows.map(values => columns.map(column => values.get(column) ?? ''))];
}
