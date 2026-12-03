export interface ImportSource {
  name: string;
  bytes: Uint8Array;
}

export const TEXT_ACCEPT = '.csv,.txt,.tsv,.prn,text/csv,text/plain,text/tab-separated-values';
export const XML_ACCEPT = '.xml,text/xml,application/xml';

export function pickFile(accept: string): Promise<File | null> {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.style.display = 'none';
    const finish = (file: File | null) => {
      input.remove();
      resolve(file);
    };
    input.addEventListener('change', () => finish(input.files?.[0] ?? null), {once: true});
    input.addEventListener('cancel', () => finish(null), {once: true});
    document.body.appendChild(input);
    input.click();
  });
}

export async function readSource(file: File): Promise<ImportSource> {
  return {name: file.name, bytes: new Uint8Array(await file.arrayBuffer())};
}
