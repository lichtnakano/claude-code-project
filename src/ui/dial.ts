// 光学軸の回転つまみ。針は、斜視鏡の視線が鏡筒の軸からどちらへ傾いているか（下が背側、上が腹側）を指す。回すと、同じだけ光学軸が回る。

/** 矢印キー 1 回で回る角度（度） */
const KEY = 5;

export class Dial {
  readonly host: HTMLElement;
  private spin = NaN;

  constructor(host: HTMLElement, turn: (angle: number) => void) {
    this.host = host;
    let last: number | null = null;
    /** 中心から見た、指の向き（度。下が 0、右回りが負） */
    const angleOf = (e: PointerEvent): number => { const r = host.getBoundingClientRect(); return (Math.atan2(e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2) * 180) / Math.PI; };
    host.addEventListener('pointerdown', (e) => { host.setPointerCapture(e.pointerId); last = angleOf(e); });
    host.addEventListener('pointermove', (e) => {
      if (last === null) return;
      const now = angleOf(e), by = now - last - 360 * Math.round((now - last) / 360);
      last = now;
      if (by) turn(by);
    });
    for (const k of ['pointerup', 'pointercancel'] as const) host.addEventListener(k, () => { last = null; });
    host.addEventListener('keydown', (e) => {
      const by = ['ArrowRight', 'ArrowUp'].includes(e.key) ? KEY : ['ArrowLeft', 'ArrowDown'].includes(e.key) ? -KEY : 0;
      if (by) { e.preventDefault(); turn(by); }
    });
  }

  /** 針を、いまの光学軸の回転 spin（度）に合わせる */
  show(spin: number): void {
    if (Math.abs(spin - this.spin) < 0.05) return;
    this.spin = spin;
    this.host.style.setProperty('--spin', `${(-spin).toFixed(1)}deg`);
    this.host.setAttribute('aria-valuenow', String(Math.round(spin - 360 * Math.round(spin / 360))));
  }
}
