/**
 * Met à jour un élément avec un nouveau HTML sans tout reconstruire :
 * seuls les nœuds, attributs et textes qui ont changé sont touchés.
 * Résultat : pas de clignotement, le survol, le focus, le défilement et les
 * animations CSS en cours sont gardés quand l'écran se redessine.
 */
export function morph(target: Element, html: string): void {
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  syncChildren(target, tpl.content);
}

function syncChildren(to: Node, from: Node): void {
  const next = [...from.childNodes];
  let cur = to.firstChild;
  for (const n of next) {
    if (!cur) {
      to.appendChild(n);
      continue;
    }
    if (same(cur, n)) {
      update(cur, n);
      cur = cur.nextSibling;
    } else {
      const old = cur;
      cur = cur.nextSibling;
      to.replaceChild(n, old);
    }
  }
  while (cur) {
    const old = cur;
    cur = cur.nextSibling;
    to.removeChild(old);
  }
}

function same(a: Node, b: Node): boolean {
  if (a.nodeType !== b.nodeType) return false;
  if (a.nodeType !== Node.ELEMENT_NODE) return true;
  const ea = a as Element;
  const eb = b as Element;
  // Un identifiant de joueur ou de match différent : nouveau nœud (évite de garder un survol sur la mauvaise carte).
  return ea.tagName === eb.tagName && ea.namespaceURI === eb.namespaceURI && ea.getAttribute('data-key') === eb.getAttribute('data-key');
}

function update(a: Node, b: Node): void {
  if (a.nodeType !== Node.ELEMENT_NODE) {
    if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue;
    return;
  }
  const ea = a as Element;
  const eb = b as Element;
  for (const { name } of [...ea.attributes]) if (!eb.hasAttribute(name)) ea.removeAttribute(name);
  for (const { name, value } of [...eb.attributes]) if (ea.getAttribute(name) !== value) ea.setAttribute(name, value);
  // Champs de formulaire : la valeur affichée suit l'attribut.
  if (ea instanceof HTMLInputElement && eb instanceof HTMLInputElement && ea.value !== eb.value) ea.value = eb.value;
  if (ea instanceof HTMLSelectElement) {
    syncChildren(ea, eb);
    const v = [...(eb as HTMLSelectElement).options].find((o) => o.hasAttribute('selected'))?.value;
    if (v !== undefined && ea.value !== v) ea.value = v;
    return;
  }
  syncChildren(ea, eb);
}
