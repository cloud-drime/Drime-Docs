import {useMemo} from 'react';
import {useEngineValue} from '../../engine/engine-context';

export type FontCategory = 'sans-serif' | 'serif' | 'display' | 'handwriting' | 'monospace';

interface EngineFont {
  name: string;
  id: string;
  thumb: number;
}

interface ManifestFamily {
  family: string;
  slug: string;
  category: FontCategory;
  popularity: number | null;
  curated: boolean;
  license: string;
  faces: [number, number, string?][];
  core?: boolean;
  preview?: boolean;
}

export interface FontManifest {
  version: number;
  weights: Record<string, string>;
  preview: {rowHeight: number; scale: number};
  families: ManifestFamily[];
  substitutes: Record<string, {family: string; metric: boolean}>;
  aliases: Record<string, string[]>;
}

interface FontCatalogue {
  list: EngineFont[];
  thumbWidth: number;
  thumbHeight: number;
  manifest?: FontManifest | null;
}

export interface FontFace {
  name: string;
  weight: number;
  italic: boolean;
  bold: boolean;
  row: number;
}

export interface FontFamily {
  family: string;
  slug: string | null;
  category: FontCategory | null;
  rank: number;
  curated: boolean;
  faces: FontFace[];
  regular: FontFace;
}

export interface FontModel {
  ready: boolean;
  families: FontFamily[];
  byName: Map<string, {family: FontFamily; face: FontFace}>;
  byDocumentName: Map<string, {family: FontFamily; face: FontFace}>;
  substitutes: Record<string, {family: string; metric: boolean}>;
  aliases: {key: string; label: string; families: FontFamily[]}[];
  weightName: (weight: number) => string;
}

const EMPTY: FontCatalogue = {list: [], thumbWidth: 300, thumbHeight: 28};

const WEIGHTS: Record<number, string> = {100: 'Thin', 200: 'ExtraLight', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold', 900: 'Black'};

export function fontKey(name: string) {
  return name.replace(/[\s,-]/g, '').toLowerCase();
}

export function useFontCatalogue(): FontCatalogue {
  return useEngineValue('docs:home:fonts', args => (args[0] as FontCatalogue) ?? EMPTY, EMPTY);
}

function engineName(family: string, weight: number, names: Record<string, string>) {
  return weight === 400 || weight === 700 ? family : `${family} ${names[weight] ?? WEIGHTS[weight] ?? weight}`;
}

function byRegularity(a: FontFace, b: FontFace) {
  return Number(a.italic) - Number(b.italic) || Math.abs(a.weight - 400) - Math.abs(b.weight - 400);
}

export function buildFontModel({list, manifest}: FontCatalogue): FontModel {
  const installed = new Set(list.map(font => fontKey(font.name)));
  const names: Record<string, string> = {...WEIGHTS, ...(manifest?.weights ?? {})};
  const families: FontFamily[] = [];
  const byName = new Map<string, {family: FontFamily; face: FontFace}>();
  const byDocumentName = new Map<string, {family: FontFamily; face: FontFace}>();
  const covered = new Set<string>();

  manifest?.families.forEach((entry, index) => {
    const faces = entry.faces
      .map(([weight, italic, name], position): FontFace => {
        const engine = name ?? engineName(entry.family, weight, names);
        return {name: engine, weight, italic: !!italic, bold: weight === 700 && engine === entry.family, row: position + 1};
      })
      .filter(face => installed.has(fontKey(face.name)));
    if (!faces.length) return;
    const regular = [...faces].sort(byRegularity)[0];
    const family: FontFamily = {
      family: entry.family,
      slug: entry.preview === false ? null : entry.slug,
      category: entry.core ? null : entry.category,
      rank: entry.popularity ?? 100000 + index,
      curated: entry.curated,
      faces,
      regular,
    };
    families.push(family);
    faces.forEach(face => {
      const key = fontKey(face.name);
      covered.add(key);
      const known = byName.get(key);
      if (!known || byRegularity(face, known.face) < 0) byName.set(key, {family, face});
      const documentKey = fontKey(face.bold || face.weight === 400 ? entry.family : `${entry.family} ${names[face.weight] ?? face.weight}`);
      if (documentKey !== key && !byDocumentName.has(documentKey)) byDocumentName.set(documentKey, {family, face});
    });
  });

  list.forEach((font, index) => {
    const key = fontKey(font.name);
    if (covered.has(key)) return;
    covered.add(key);
    const face: FontFace = {name: font.name, weight: 400, italic: false, bold: false, row: 0};
    const family: FontFamily = {family: font.name, slug: null, category: null, rank: 200000 + index, curated: false, faces: [face], regular: face};
    families.push(family);
    byName.set(key, {family, face});
  });

  const byFamily = new Map(families.map(family => [family.family, family]));
  const aliases = Object.entries(manifest?.aliases ?? {})
    .map(([label, targets]) => ({key: fontKey(label), label, families: targets.map(target => byFamily.get(target)).filter((item): item is FontFamily => !!item)}))
    .filter(alias => alias.families.length);

  return {
    ready: list.length > 0,
    families,
    byName,
    byDocumentName,
    substitutes: manifest?.substitutes ?? {},
    aliases,
    weightName: weight => names[weight] ?? String(weight),
  };
}

const models = new WeakMap<FontCatalogue, FontModel>();

export function useFontModel(): FontModel {
  const catalogue = useFontCatalogue();
  return useMemo(() => {
    let model = models.get(catalogue);
    if (!model) {
      model = buildFontModel(catalogue);
      models.set(catalogue, model);
    }
    return model;
  }, [catalogue]);
}

export function faceLabel(model: FontModel, face: FontFace) {
  const weight = face.bold ? 'Bold' : model.weightName(face.weight);
  if (!face.italic) return weight;
  return face.weight === 400 && !face.bold ? 'Italic' : `${weight} Italic`;
}
