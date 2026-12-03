export type ArgumentTypes = (number | number[])[];

export const ARGUMENT_TYPE = {number: 0, text: 1, reference: 2, any: 3, logical: 4, array: 5} as const;

interface ArgumentModel {
  names: string[];
  descriptions: string[];
  repeated: number[] | null;
  repeatedIndex: number;
  min: number;
  max: number;
}

function parseArgumentNames(args: string, separator: string): string[] {
  let body = args.trim();
  if (body.startsWith('(')) body = body.slice(1);
  if (body.endsWith(')')) body = body.slice(0, -1);
  if (!body.trim()) return [];
  return body.split(separator).map(item => item.trim().replace(/^\[/, '').replace(/\]$/, '').trim());
}

export function argumentModel(args: string, separator: string, types: ArgumentTypes, min: number, max: number, descriptions: string[] = []): ArgumentModel {
  const names = parseArgumentNames(args, separator);
  const repeated = (types.find(type => Array.isArray(type)) as number[] | undefined) ?? null;
  let repeatedIndex = 1;
  if (repeated && repeated.length && names[names.length - 1] === '...') {
    for (let i = 0; i < repeated.length; i++) {
      const at = names.length - 2 - i;
      const name = names[at] ?? '';
      const digit = name.charAt(name.length - 1);
      if ('123456789'.includes(digit)) {
        repeatedIndex = Number(digit);
        names[at] = name.slice(0, -1);
      }
    }
  }
  return {names, descriptions, repeated: repeated && repeated.length ? repeated : null, repeatedIndex, min, max};
}

export function flatTypes(types: ArgumentTypes): number[] {
  return types.flatMap(type => (Array.isArray(type) ? type : [type]));
}

export function argumentName(model: ArgumentModel, index: number, fallback: (n: number | null) => string, brackets = false): string {
  const {names, repeated, repeatedIndex, min, max} = model;
  let name: string;
  let inRepeated = -1;
  if (!repeated && index < names.length && names[index] !== '...') {
    name = names[index] || fallback(max > 1 ? index + 1 : null);
  } else if (repeated && names[names.length - 1] === '...') {
    const required = names.length - 1 - repeated.length;
    if (index < required) {
      name = names[index];
    } else {
      const offset = repeated.length - ((index - required) % repeated.length);
      const number = Math.floor((index - required) / repeated.length) + repeatedIndex;
      inRepeated = repeated.length - offset;
      name = names[names.length - 1 - offset] + number;
    }
  } else {
    name = fallback(max > 1 ? index + 1 : null);
  }
  if (brackets && max > 0 && index >= min) {
    const open = inRepeated <= 0 ? '[' : '';
    const close = inRepeated < 0 || (repeated && inRepeated === repeated.length - 1) ? ']' : '';
    name = open + name + close;
  }
  return name;
}

export function argumentDescription(model: ArgumentModel, index: number): string {
  const {descriptions, repeated} = model;
  if (!repeated) return descriptions[index] ?? '';
  const required = descriptions.length - repeated.length;
  if (index < required) return descriptions[index] ?? '';
  const offset = repeated.length - ((index - required) % repeated.length);
  return descriptions[descriptions.length - offset] ?? '';
}

export function argumentTypeAt(types: ArgumentTypes, index: number): number {
  const flat = flatTypes(types);
  if (index < flat.length) return flat[index];
  const repeated = types.find(type => Array.isArray(type)) as number[] | undefined;
  if (!repeated?.length) return ARGUMENT_TYPE.any;
  const fixed = flat.length - repeated.length;
  return repeated[(index - fixed) % repeated.length];
}

export function hintArguments(model: ArgumentModel, types: ArgumentTypes, activeCount: number, fallback: (n: number | null) => string): {labels: string[]; more: boolean} {
  const labels: string[] = [];
  const push = (group: number[]) => group.forEach(() => labels.push(argumentName(model, labels.length, fallback, true)));
  types.forEach(type => push(Array.isArray(type) ? type : [type]));
  if (model.repeated) {
    while (labels.length <= activeCount) push(model.repeated);
  }
  return {labels, more: !!model.repeated};
}
