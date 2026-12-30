// 描いた結果を、GPU の処理を待たずに読み取る。待つと描画が滞るので、結果はあとのコマで受け取る
import type { WebGLRenderer } from 'three';

export class Probe {
  private readonly gl: WebGL2RenderingContext;
  private sync: WebGLSync | null = null;
  private buffer: WebGLBuffer | null = null;

  constructor(renderer: WebGLRenderer) { this.gl = renderer.getContext() as WebGL2RenderingContext; }

  /** 結果を待っているか */
  get busy(): boolean { return this.sync !== null; }

  /** いまの描画先の、左下から width × height の画素の読み取りを始める */
  start(width: number, height: number): void {
    const { gl } = this;
    this.buffer = gl.createBuffer();
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.buffer);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, 4 * width * height, gl.STREAM_READ);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    this.sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
  }

  /** 結果が届いていれば、out に写して true を返す。まだなら false。読み取れなかったときは null */
  poll(out: Uint8Array): boolean | null {
    const { gl, sync } = this;
    if (!sync) return null;
    const state = gl.clientWaitSync(sync, 0, 0), ready = state !== gl.WAIT_FAILED;
    if (state === gl.TIMEOUT_EXPIRED) return false;
    if (ready) {
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.buffer);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, out);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    }
    this.reset();
    return ready || null;
  }

  /** 読み取りをやめる。コンテキストが途切れたあとに呼んでもよい */
  reset(): void {
    this.gl.deleteSync(this.sync);
    this.gl.deleteBuffer(this.buffer);
    this.sync = this.buffer = null;
  }
}
