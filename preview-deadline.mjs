export async function previewDeadline(operation, milliseconds = 30000, cancel = () => {}, waitingForUser = () => false) {
  let timer;
  try {
    return await Promise.race([Promise.resolve().then(operation), new Promise((_, reject) => {
      const check = () => {
        if (waitingForUser()) { timer = setTimeout(check, milliseconds); return; }
        reject(new Error('预览加载超时，请重新加载；也可下载原稿查看。'));
        try { Promise.resolve(cancel()).catch(() => {}); } catch {}
      };
      timer = setTimeout(check, milliseconds);
    })]);
  } finally { clearTimeout(timer); }
}
