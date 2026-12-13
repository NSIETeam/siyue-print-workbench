// Search extraction may contain replacement characters even when the original
// question image is intact. Never present that damaged extraction as a question.
export function readableQuestionText(value) {
  const text = String(value ?? '');
  if (text.includes('\uFFFD')) return '文字识别不完整，请打开原题图片核对公式和文字。';
  return text || '图片题，请打开原题核对';
}
