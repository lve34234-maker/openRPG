/**
 * PROJECT ECLIPSE — Sprite Sheet Loader
 * Asynchronously loads all 25 generated PNG sprite sheets from
 * /assets/characters/nameless/<key>.png and caches crisp nearest-neighbor
 * tinted silhouette buffers for hit flashes and dodge afterimages.
 */

import {
  ALL_ANIMATION_STATES,
  ANIMATION_DEFS,
  AnimState,
  Direction8,
  FRAME_SIZE,
} from './data/namelessCharacterData.ts';
import { getClassCharacterSprite } from '../rpg/pixel/ClassCharacterSprites.ts';
import { PlayerClassId } from '../rpg/types.ts';

export interface LoadedSheet {
  state: AnimState;
  key: string;
  url: string;
  image: HTMLImageElement;
  frames: number;
  directions: number;
  width: number;
  height: number;
}

export class SpriteSheetLoader {
  private sheets = new Map<AnimState, LoadedSheet>();
  private flashCache = new Map<string, HTMLCanvasElement>();
  private loadedCount = 0;
  private failedUrls: string[] = [];

  get totalCount(): number {
    return ALL_ANIMATION_STATES.length;
  }

  get progress(): number {
    return this.totalCount === 0 ? 1 : this.loadedCount / this.totalCount;
  }

  get isReady(): boolean {
    return this.sheets.size === this.totalCount;
  }

  get errors(): string[] {
    return this.failedUrls;
  }

  async loadAll(onProgress?: (loaded: number, total: number) => void): Promise<void> {
    this.loadedCount = 0;
    this.failedUrls = [];

    const tasks = ALL_ANIMATION_STATES.map(async (state) => {
      const def = ANIMATION_DEFS[state];
      try {
        const img = await this.loadImage(def.sheetUrl);
        this.sheets.set(state, {
          state,
          key: def.key,
          url: def.sheetUrl,
          image: img,
          frames: def.frames,
          directions: 8,
          width: img.naturalWidth,
          height: img.naturalHeight,
        });
      } catch {
        this.failedUrls.push(def.sheetUrl);
      } finally {
        this.loadedCount++;
        onProgress?.(this.loadedCount, this.totalCount);
      }
    });

    await Promise.all(tasks);
  }

  private loadImage(url: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Failed to load sprite sheet: ${url}`));
      img.src = url;
    });
  }

  getSheet(state: AnimState): LoadedSheet | undefined {
    return this.sheets.get(state);
  }

  /** Draw a single animation frame onto target canvas context with crisp pixel scaling */
  drawFrame(
    ctx: CanvasRenderingContext2D,
    state: AnimState,
    direction: Direction8,
    frame: number,
    destX: number,
    destY: number,
    scale = 1,
    alpha = 1
  ): boolean {
    const sheet = this.sheets.get(state);
    if (!sheet) return false;

    const safeFrame = Math.max(0, Math.min(sheet.frames - 1, Math.floor(frame)));
    const safeDir = Math.max(0, Math.min(7, direction));
    const sx = safeFrame * FRAME_SIZE;
    const sy = safeDir * FRAME_SIZE;
    const dw = Math.round(FRAME_SIZE * scale);
    const dh = Math.round(FRAME_SIZE * scale);

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (alpha < 1) ctx.globalAlpha *= alpha;
    ctx.drawImage(sheet.image, sx, sy, FRAME_SIZE, FRAME_SIZE, Math.round(destX), Math.round(destY), dw, dh);
    ctx.restore();
    return true;
  }

  /** Draw a solid tinted silhouette (used for white hit flashes and crimson dodge afterimages) */
  drawTintedFrame(
    ctx: CanvasRenderingContext2D,
    state: AnimState,
    direction: Direction8,
    frame: number,
    destX: number,
    destY: number,
    scale: number,
    color: string,
    alpha: number
  ): void {
    const sheet = this.sheets.get(state);
    if (!sheet) return;
    const safeFrame = Math.max(0, Math.min(sheet.frames - 1, Math.floor(frame)));
    const cacheKey = `${state}_${direction}_${safeFrame}_${color}`;

    let off = this.flashCache.get(cacheKey);
    if (!off) {
      off = document.createElement('canvas');
      off.width = FRAME_SIZE;
      off.height = FRAME_SIZE;
      const octx = off.getContext('2d');
      if (!octx) return;
      octx.imageSmoothingEnabled = false;
      octx.drawImage(
        sheet.image,
        safeFrame * FRAME_SIZE,
        direction * FRAME_SIZE,
        FRAME_SIZE,
        FRAME_SIZE,
        0,
        0,
        FRAME_SIZE,
        FRAME_SIZE
      );
      octx.globalCompositeOperation = 'source-in';
      octx.fillStyle = color;
      octx.fillRect(0, 0, FRAME_SIZE, FRAME_SIZE);
      octx.globalCompositeOperation = 'source-over';
      // Keep cache bounded so memory stays tiny
      if (this.flashCache.size > 160) {
        const firstKey = this.flashCache.keys().next().value;
        if (firstKey) this.flashCache.delete(firstKey);
      }
      this.flashCache.set(cacheKey, off);
    }

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha *= alpha;
    ctx.drawImage(
      off,
      Math.round(destX),
      Math.round(destY),
      Math.round(FRAME_SIZE * scale),
      Math.round(FRAME_SIZE * scale)
    );
    ctx.restore();
  }

  /** Draw independent weapon-free class character sprite (distinct silhouette & armor per class!) */
  drawClassFrame(
    ctx: CanvasRenderingContext2D,
    classId: string,
    state: AnimState,
    direction: Direction8,
    frame: number,
    destX: number,
    destY: number,
    scale = 1
  ): boolean {
    const safeClass = (classId || 'eclipse_knight') as PlayerClassId;
    const customSpr = getClassCharacterSprite(safeClass, state, direction, frame);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      customSpr,
      Math.round(destX),
      Math.round(destY),
      Math.round(FRAME_SIZE * scale),
      Math.round(FRAME_SIZE * scale)
    );
    ctx.restore();
    return true;
  }

  /** Export a single frame PNG data URL for download in Sprite Sheet Lab */
  exportFrameDataUrl(state: AnimState, direction: Direction8, frame: number): string | null {
    const sheet = this.sheets.get(state);
    if (!sheet) return null;
    const canvas = document.createElement('canvas');
    canvas.width = FRAME_SIZE;
    canvas.height = FRAME_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.imageSmoothingEnabled = false;
    const safeFrame = Math.max(0, Math.min(sheet.frames - 1, Math.floor(frame)));
    ctx.drawImage(
      sheet.image,
      safeFrame * FRAME_SIZE,
      direction * FRAME_SIZE,
      FRAME_SIZE,
      FRAME_SIZE,
      0,
      0,
      FRAME_SIZE,
      FRAME_SIZE
    );
    return canvas.toDataURL('image/png');
  }
}
