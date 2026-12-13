// Render authored teaching text. Images resolve only through the caller's authorized media endpoint.
const allowed = new Set('P BR DIV SPAN B STRONG I EM U SUB SUP UL OL LI TABLE TBODY THEAD TR TD TH MATH MROW MI MN MO MS MSPACE MSTYLE MPADDED MENCLOSE MPHANTOM MFRAC MSQRT MROOT MSUP MSUB MSUBSUP MTEXT MUNDER MOVER MUNDEROVER MTABLE MTR MTD'.split(' '));
const mathNamespace = 'http://www.w3.org/1998/Math/MathML';
const mathAttributes = ['display','displaystyle','mathvariant','stretchy','fence','separator','accent','accentunder','form','rowalign','columnalign','notation'];
const mathPattern = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|(?<!\\)\$([^$\n]+?)\$/g;

let mathLoader;
function loadWorkbenchMath() {
  if (mathLoader) return mathLoader;
  mathLoader = new Promise((resolve,reject) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = new URL('../research/math/katex.min.css',import.meta.url).href;
    const script = document.createElement('script');
    script.src = new URL('../research/math/katex.min.js',import.meta.url).href;
    script.onload = resolve;
    script.onerror = () => { script.remove(); css.remove(); mathLoader = null; reject(Error('公式字体加载失败')); };
    document.head.append(css,script);
  });
  return mathLoader;
}

export function renderTeachingText(root, value, loadImage) {
  const template = document.createElement('template');
  if (/<(?:p|div|span|b|strong|em|i|sub|sup|table|math|img|br|ul|ol|li)\b/i.test(value)) template.innerHTML = value;
  else template.content.append(document.createTextNode(value));
  const sources = [...new Set([...template.content.querySelectorAll('img')].map(el => el.getAttribute('src')))];
  function copy(node, parent) {
    if (node.nodeType === Node.TEXT_NODE) { parent.append(document.createTextNode(node.textContent)); return; }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const tag = node.tagName.toUpperCase();
    if (['SCRIPT','STYLE','IFRAME','OBJECT','SVG'].includes(tag)) return;
    if (node.namespaceURI === mathNamespace) {
      if (tag === 'SEMANTICS') { if (node.firstElementChild) copy(node.firstElementChild,parent); return; }
      if (tag === 'ANNOTATION' || tag === 'ANNOTATION-XML') return;
      if (tag === 'MFENCED') {
        // Use explicit operators so bracket choices are visible in browsers without mfenced.
        const row = document.createElementNS(mathNamespace,'mrow');
        parent.append(row);
        const operator = (text, attribute) => {
          if (!text) return;
          const op = document.createElementNS(mathNamespace,'mo');
          op.setAttribute(attribute,'true');
          op.textContent = text; row.append(op);
        };
        operator(node.getAttribute('open') ?? '(', 'fence');
        const separators = [...(node.getAttribute('separators') ?? ',')].filter(x=>x.trim());
        Array.from(node.children).forEach((child,index)=>{
          if (index && separators.length) operator(separators[Math.min(index-1,separators.length-1)],'separator');
          copy(child,row);
        });
        operator(node.getAttribute('close') ?? ')', 'fence');
        return;
      }
    }
    if (tag === 'IMG') {
      if (!loadImage) { parent.append(document.createTextNode('[图片未载入]')); return; }
      const img = new Image();
      img.alt = '题目插图';
      parent.append(img);
      Promise.resolve().then(() => loadImage(sources.indexOf(node.getAttribute('src'))))
        .then(url => { img.src = url; }).catch(() => img.replaceWith(document.createTextNode('[图片未载入]')));
      return;
    }
    let target = parent;
    if (allowed.has(tag)) {
      target = node.namespaceURI === mathNamespace
        ? document.createElementNS(node.namespaceURI,node.localName) : document.createElement(node.localName);
      if (node.namespaceURI === mathNamespace) {
        for (const name of mathAttributes) {
          const value = node.getAttribute(name);
          if (value && /^[a-z -]{1,80}$/i.test(value)) target.setAttribute(name,value);
        }
      } else if (tag === 'TD' || tag === 'TH') {
        for (const name of ['colspan','rowspan']) {
          const value = node.getAttribute(name);
          if (/^[1-9]\d{0,2}$/.test(value || '')) target.setAttribute(name,value);
        }
      }
      parent.append(target);
    }
    for (const child of node.childNodes) copy(child,target);
  }
  root.classList.add('stem');
  for (const child of template.content.childNodes) copy(child,root);
  if (window.katex) typeset(root);
  else if (value.match(mathPattern)) void loadWorkbenchMath().then(() => {
    if (root.isConnected && window.katex) typeset(root);
  }).catch(() => {});
}

function typeset(root) {
  const walker = document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  const texts = [];
  while (walker.nextNode()) if (!walker.currentNode.parentElement.closest('math')) texts.push(walker.currentNode);
  for (const text of texts) {
    let last = 0;
    const pieces = [];
    for (const match of text.textContent.matchAll(mathPattern)) {
      pieces.push(document.createTextNode(text.textContent.slice(last,match.index)));
      const span = document.createElement('span');
      try {
        window.katex.render(match[1] ?? match[2] ?? match[3] ?? match[4], span,
          {displayMode:!!(match[1] || match[2]),trust:false,throwOnError:true,maxExpand:1000});
      } catch { span.textContent = match[0]; }
      pieces.push(span);
      last = match.index + match[0].length;
    }
    if (pieces.length) text.replaceWith(...pieces,document.createTextNode(text.textContent.slice(last)));
  }
}
