import { describe, expect, it, vi } from 'vitest'

const createFromBitmapMock = vi.hoisted(() =>
  vi.fn((buffer: Buffer, options: { width: number; height: number }) => ({
    __image: true,
    buffer,
    ...options
  }))
)

vi.mock('electron', () => ({
  nativeImage: { createFromBitmap: createFromBitmapMock }
}))

import { stampTrayDevBadge } from './tray-dev-badge'

function fakeTemplate(width: number, height: number) {
  // All-transparent base so any opaque pixel in the result is the badge.
  return {
    getSize: () => ({ width, height }),
    toBitmap: vi.fn((options?: { scaleFactor?: number }) => {
      const scale = options?.scaleFactor ?? 1
      return Buffer.alloc(width * scale * height * scale * 4, 0)
    })
  }
}

describe('stampTrayDevBadge', () => {
  it('keeps the template canvas size and stamps opaque template-black pixels', () => {
    createFromBitmapMock.mockClear()
    // FORK: the fork tray glyph is 22x22 (square beaver), not the upstream 22x14 wordmark.
    const width = 22
    const height = 22
    // SAFETY: fakeTemplate builds a minimal test double; the real param type needs native image fields the test never touches.
    // oxlint-disable-next-line typescript/consistent-type-assertions
    stampTrayDevBadge(fakeTemplate(width, height) as never)

    const [bitmap, options] = createFromBitmapMock.mock.calls[0]
    expect(options).toEqual({ width, height })

    let stamped = 0
    let maxX = 0
    let maxY = 0
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const o = (y * width + x) * 4
        if (bitmap[o + 3] === 0xff) {
          expect([bitmap[o], bitmap[o + 1], bitmap[o + 2]]).toEqual([0x00, 0x00, 0x00])
          stamped++
          maxX = Math.max(maxX, x)
          maxY = Math.max(maxY, y)
        }
      }
    }
    expect(stamped).toBeGreaterThan(0)
    expect(maxX).toBeLessThan(width)
    expect(maxY).toBeLessThan(height)
  })

  it('reads and scales the requested Retina representation', () => {
    const opaque = (buffer: Buffer): number => {
      let count = 0
      for (let o = 3; o < buffer.length; o += 4) {
        if (buffer[o] === 0xff) {
          count++
        }
      }
      return count
    }

    createFromBitmapMock.mockClear()
    const base = fakeTemplate(22, 22)
    // SAFETY: same minimal test double as above; native image fields are irrelevant to badge stamping.
    // oxlint-disable-next-line typescript/consistent-type-assertions
    stampTrayDevBadge(base as never, 2)
    expect(base.toBitmap).toHaveBeenCalledWith({ scaleFactor: 2 })
    const [bitmap2x, options2x] = createFromBitmapMock.mock.calls[0]
    expect(options2x).toEqual({ width: 44, height: 44 })

    createFromBitmapMock.mockClear()
    // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the fake exposes only the nativeImage surface stampTrayDevBadge reads.
    stampTrayDevBadge(fakeTemplate(22, 22) as never, 1)
    const [bitmap1x] = createFromBitmapMock.mock.calls[0]

    expect(opaque(bitmap2x)).toBe(opaque(bitmap1x) * 4)
  })
})
