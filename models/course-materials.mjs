export const textbookId = 'money-and-banking-3562278d45cd';

// A reader may open their own copy without sending the file to a server.
const opened = new Map();
export function attachMaterial(material, file) {
  const pdf = material.pages > 0;
  if (pdf && !/\.pdf$/i.test(file.name)) throw new Error('请选择 PDF 文件');
  if (!pdf && !/\.(md|txt)$/i.test(file.name)) throw new Error('请选择 Markdown 或纯文本文件');
  const old = opened.get(material.id);
  if (old) URL.revokeObjectURL(old);
  const blob = file.slice(0, file.size, pdf ? 'application/pdf' : 'text/plain;charset=utf-8');
  opened.set(material.id, URL.createObjectURL(blob));
}
export function readerUrl(material, page = 1) {
  const url = opened.get(material.id);
  if (!url) return null;
  const number = Math.max(1, Math.min(material.pages || 1, Math.trunc(Number(page)) || 1));
  return url + (material.pages ? '#page=' + number : '');
}
