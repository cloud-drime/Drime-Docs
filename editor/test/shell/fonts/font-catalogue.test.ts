import {describe, expect, it} from 'vitest';
import {buildFontModel, faceLabel, fontKey, FontManifest} from '../../../src/shell/fonts/font-catalogue';

const manifest: FontManifest = {
  version: 1,
  weights: {'100': 'Thin', '300': 'Light', '400': 'Regular', '500': 'Medium', '600': 'SemiBold', '700': 'Bold', '900': 'Black'},
  preview: {rowHeight: 28, scale: 2},
  families: [
    {family: 'Montserrat', slug: 'montserrat', category: 'sans-serif', popularity: 7, curated: true, license: 'OFL-1.1', faces: [[300, 0], [400, 0], [400, 1], [600, 0], [600, 1], [700, 0], [700, 1]]},
    {family: 'Source Sans 3', slug: 'sourcesans3', category: 'sans-serif', popularity: 49, curated: true, license: 'OFL-1.1', faces: [[400, 0], [600, 0, 'Source Sans 3 Semibold']]},
    {family: 'Liberation Sans', slug: 'liberationsans', category: 'sans-serif', popularity: null, curated: true, license: 'OFL-1.1', faces: [[400, 0], [700, 0]]},
    {family: 'Arimo', slug: 'arimo', category: 'sans-serif', popularity: 17, curated: true, license: 'Apache-2.0', faces: [[400, 0]]},
    {family: 'Abel', slug: 'abel', category: 'sans-serif', popularity: 143, curated: false, license: 'OFL-1.1', faces: [[400, 0]], preview: false},
    {family: 'DejaVu Sans', slug: 'core-dejavusans', category: 'sans-serif', popularity: null, curated: false, license: 'core', faces: [[400, 0], [700, 0]], core: true},
  ],
  substitutes: {Arial: {family: 'Liberation Sans', metric: true}},
  aliases: {Arial: ['Liberation Sans', 'Arimo'], Helvetica: ['Liberation Sans', 'Missing Family']},
};

const engine = (...names: string[]) => names.map((name, index) => ({name, id: name, thumb: index}));

describe('fontKey', () => {
  it('ignores case, spaces, commas and dashes, as the engine does', () => {
    expect(fontKey('Montserrat SemiBold')).toBe(fontKey('montserrat-semibold'));
    expect(fontKey('Source Sans 3 SemiBold')).toBe(fontKey('Source Sans 3 Semibold'));
  });
});

describe('buildFontModel', () => {
  const list = engine('Montserrat', 'Montserrat Light', 'Montserrat SemiBold', 'Source Sans 3', 'Source Sans 3 Semibold', 'Liberation Sans', 'Arimo', 'Abel', 'DejaVu Sans', 'OpenSymbol');
  const model = buildFontModel({list, thumbWidth: 300, thumbHeight: 28, manifest});

  it('groups the engine families of one family, each face under the name a document uses', () => {
    const montserrat = model.families.find(family => family.family === 'Montserrat')!;
    expect(montserrat.faces.map(face => [face.name, face.weight, face.italic, face.bold])).toEqual([
      ['Montserrat Light', 300, false, false],
      ['Montserrat', 400, false, false],
      ['Montserrat', 400, true, false],
      ['Montserrat SemiBold', 600, false, false],
      ['Montserrat SemiBold', 600, true, false],
      ['Montserrat', 700, false, true],
      ['Montserrat', 700, true, true],
    ]);
    expect(montserrat.regular).toMatchObject({name: 'Montserrat', weight: 400, italic: false});
  });

  it('keeps the preview row of each face in manifest order', () => {
    const montserrat = model.families.find(family => family.family === 'Montserrat')!;
    expect(montserrat.faces.map(face => face.row)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('uses the engine name a family declares when it differs from the rule', () => {
    expect(model.byName.get(fontKey('Source Sans 3 Semibold'))?.face).toMatchObject({name: 'Source Sans 3 Semibold', weight: 600});
  });

  it('finds a name the engine resolves exactly, never one it lacks', () => {
    expect(model.byName.get(fontKey('montserrat semibold'))?.family.family).toBe('Montserrat');
    expect(model.byName.get(fontKey('Montserrat'))?.face).toMatchObject({weight: 400, italic: false});
    expect(model.byName.has(fontKey('Calibri'))).toBe(false);
    expect(model.byName.has(fontKey('Montserrat Black'))).toBe(false);
  });

  it('leaves out faces the engine does not serve', () => {
    const faces = model.families.find(family => family.family === 'Montserrat')!.faces;
    expect(faces.some(face => face.weight === 100)).toBe(false);
  });

  it('lists engine families the manifest does not describe, without a category or preview', () => {
    const symbol = model.families.find(family => family.family === 'OpenSymbol')!;
    expect(symbol).toMatchObject({slug: null, category: null, curated: false});
  });

  it('gives core families no category and families without a preview no slug', () => {
    expect(model.families.find(family => family.family === 'DejaVu Sans')?.category).toBeNull();
    expect(model.families.find(family => family.family === 'Abel')?.slug).toBeNull();
  });

  it('ranks by popularity, then manifest order, then engine-only families', () => {
    const ranks = Object.fromEntries(model.families.map(family => [family.family, family.rank]));
    expect(ranks['Montserrat']).toBeLessThan(ranks['Arimo']);
    expect(ranks['Arimo']).toBeLessThan(ranks['Liberation Sans']);
    expect(ranks['DejaVu Sans']).toBeLessThan(ranks['OpenSymbol']);
  });

  it('keeps search aliases to families that exist', () => {
    expect(model.aliases.find(alias => alias.label === 'Arial')?.families.map(family => family.family)).toEqual(['Liberation Sans', 'Arimo']);
    expect(model.aliases.find(alias => alias.label === 'Helvetica')?.families.map(family => family.family)).toEqual(['Liberation Sans']);
    expect(model.substitutes.Arial).toEqual({family: 'Liberation Sans', metric: true});
  });

  it('labels faces by weight and style', () => {
    const montserrat = model.families.find(family => family.family === 'Montserrat')!;
    expect(montserrat.faces.map(face => faceLabel(model, face))).toEqual(['Light', 'Regular', 'Italic', 'SemiBold', 'SemiBold Italic', 'Bold', 'Bold Italic']);
  });

  it('maps the name a document gives a face whose font carries another name', () => {
    const own = buildFontModel({
      list: engine('Fjord', 'Nanum Pen'),
      thumbWidth: 300,
      thumbHeight: 28,
      manifest: {
        ...manifest,
        families: [
          {family: 'Fjord One', slug: 'fjordone', category: 'serif', popularity: 900, curated: false, license: 'OFL-1.1', faces: [[400, 0, 'Fjord']]},
          {family: 'Nanum Pen Script', slug: 'nanumpenscript', category: 'handwriting', popularity: 300, curated: false, license: 'OFL-1.1', faces: [[400, 0, 'Nanum Pen']]},
        ],
      },
    });
    expect(own.byName.has(fontKey('Fjord One'))).toBe(false);
    expect(own.byDocumentName.get(fontKey('Fjord One'))?.face.name).toBe('Fjord');
    expect(own.byDocumentName.get(fontKey('Nanum Pen Script'))?.face.name).toBe('Nanum Pen');
    expect(model.byDocumentName.get(fontKey('Source Sans 3 SemiBold'))).toBeUndefined();
  });

  it('works without a manifest, one row per engine family', () => {
    const bare = buildFontModel({list, thumbWidth: 300, thumbHeight: 28});
    expect(bare.families).toHaveLength(list.length);
    expect(bare.aliases).toEqual([]);
  });
});
