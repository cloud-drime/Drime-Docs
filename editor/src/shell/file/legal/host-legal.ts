import type {DocsLegal, DocsModification} from '../../../host/docs-host';
import {MODIFICATIONS, SOURCE_URL} from './notices';

export const isWebAddress = (url: string) => /^https?:\/\/\S+$/i.test(url);

export function groupByYear(rows: DocsModification[]): {year: string; rows: DocsModification[]}[] {
  const groups: {year: string; rows: DocsModification[]}[] = [];
  for (const row of rows) {
    const group = groups.find(candidate => candidate.year === row.year);
    if (group) group.rows.push(row);
    else groups.push({year: row.year, rows: [row]});
  }
  return groups;
}

export function resolveLegal(legal?: DocsLegal): {sourceUrl: string; modifications: DocsModification[]} {
  return {
    sourceUrl: legal?.sourceUrl?.trim() || SOURCE_URL,
    modifications: legal?.modifications?.length ? legal.modifications : MODIFICATIONS,
  };
}
