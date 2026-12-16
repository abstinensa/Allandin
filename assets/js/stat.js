function fillStat(el, parts) {
  el.replaceChildren();
  for (const part of parts) {
    if (typeof part === 'string') {
      el.append(part);
      continue;
    }
    const node = document.createElement('b');
    if (part.color) node.style.color = part.color;
    node.textContent = String(part.text);
    el.append(node);
  }
}
