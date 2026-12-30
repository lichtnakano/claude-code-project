/** 画面の部品を、型を確かめて取り出す */
export function find<T extends Element>(selector: string, kind: abstract new () => T): T {
  const e = document.querySelector(selector);
  if (!(e instanceof kind)) throw new Error(`${selector} がない`);
  return e;
}

/** 要素を作る。文字は、必ず文字として入れる */
export function make<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...inside: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...inside);
  return e;
}
