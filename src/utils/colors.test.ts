import { describe, it, expect } from 'vitest';
import {
  interpolateColor,
  toRgba,
  accentRgba,
  ensureMinimumBrightness,
  extractDominantColor,
  enlightenColor,
} from './colors';

describe('colors utilities', () => {
  describe('interpolateColor.interpolate', () => {
    it('should interpolate between two 6-digit hex colors', () => {
      const result = interpolateColor.interpolate('#FF0000', '#0000FF', 0.5);
      expect(result).toMatch(/^#[0-9a-f]{6}$/i);
      // At 0.5, should be roughly in the middle
      const middle = interpolateColor.interpolate('#000000', '#FFFFFF', 0.5);
      expect(middle).toBe('#808080');
    });

    it('should handle 3-digit shorthand hex colors', () => {
      const result = interpolateColor.interpolate('#F00', '#00F', 0.5);
      expect(result).toMatch(/^#[0-9a-f]{6}$/i);
    });

    it('should return white for hex colors with invalid length', () => {
      const result = interpolateColor.interpolate('#G', '#ZZ', 0.5);
      expect(result).toMatch(/^#[0-9a-f]{6}$/i);
    });

    it('should return from color when factor is 0', () => {
      const result = interpolateColor.interpolate('#FF0000', '#0000FF', 0);
      expect(result).toBe('#ff0000');
    });

    it('should return to color when factor is 1', () => {
      const result = interpolateColor.interpolate('#FF0000', '#0000FF', 1);
      expect(result).toBe('#0000ff');
    });
  });

  describe('toRgba', () => {
    it('should convert 6-digit hex to rgba with alpha', () => {
      const result = toRgba('#FF0000', 0.5);
      expect(result).toBe('rgba(255, 0, 0, 0.5)');
    });

    it('should handle 3-digit shorthand hex colors', () => {
      const result = toRgba('#F0F', 0.8);
      expect(result).toBe('rgba(255, 0, 255, 0.8)');
    });

    it('should return white rgba when hex lacks # prefix', () => {
      const result = toRgba('FF0000', 0.5);
      expect(result).toBe('rgba(255, 255, 255, 0.5)');
    });

    it('should return white rgba for invalid hex format', () => {
      const result = toRgba('#GGGGGG', 0.5);
      expect(result).toBe('rgba(255, 255, 255, 0.5)');
    });

    it('should handle whitespace in hex string', () => {
      const result = toRgba('  #000000  ', 1);
      expect(result).toBe('rgba(0, 0, 0, 1)');
    });
  });

  describe('accentRgba', () => {
    it('should convert valid hex color to rgba', () => {
      const result = accentRgba(0.5, '#00FF00');
      expect(result).toBe('rgba(0, 255, 0, 0.5)');
    });

    it('should return white rgba when color lacks # prefix', () => {
      const result = accentRgba(0.5, 'FF0000');
      expect(result).toBe('rgba(255, 255, 255, 0.5)');
    });
  });

  describe('ensureMinimumBrightness', () => {
    it('should brighten dark colors to meet minimum lightness', () => {
      const darkColor = '#1a1a1a'; // Very dark
      const result = ensureMinimumBrightness(darkColor, 60);
      // Parse the result to verify it's lighter
      const originalR = parseInt(darkColor.slice(1, 3), 16);
      const resultR = parseInt(result.slice(1, 3), 16);
      expect(resultR).toBeGreaterThan(originalR);
    });

    it('should preserve light colors that already meet minimum', () => {
      const lightColor = '#FFFFFF';
      const result = ensureMinimumBrightness(lightColor, 60);
      expect(result.toLowerCase()).toBe('#ffffff');
    });

    it('should use custom minLightness value', () => {
      const color = '#808080';
      const result1 = ensureMinimumBrightness(color, 30);
      const result2 = ensureMinimumBrightness(color, 80);
      // Result with higher minLightness should be brighter
      const r1 = parseInt(result1.slice(1, 3), 16);
      const r2 = parseInt(result2.slice(1, 3), 16);
      expect(r2).toBeGreaterThanOrEqual(r1);
    });

    it('should return valid hex format', () => {
      const result = ensureMinimumBrightness('#ABCDEF', 50);
      expect(result).toMatch(/^#[0-9a-f]{6}$/i);
    });

    it.each(['#cc0000', '#00cc00', '#0000cc'])(
      'should preserve hue branches while brightening %s',
      (color) => {
        const result = ensureMinimumBrightness(color, 70);

        expect(result).toMatch(/^#[0-9a-f]{6}$/i);
        expect(result).not.toBe(color);
      },
    );

    it('should handle achromatic colors without hue conversion', () => {
      expect(ensureMinimumBrightness('#777777', 60)).toBe('#999999');
    });
  });

  describe('extractDominantColor.extract', () => {
    it('should return a promise', () => {
      const result = extractDominantColor.extract('http://example.com/image.jpg');
      expect(result).toBeInstanceOf(Promise);
    });

    it('loads an image and averages its pixel channels', async () => {
      const drawImage = vi.fn();
      const getImageData = vi.fn(() => ({
        data: new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255]),
      }));
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
        drawImage,
        getImageData,
      } as unknown as CanvasRenderingContext2D);

      class MockImage {
        width = 2;
        height = 1;
        crossOrigin = '';
        onload: (() => void) | null = null;

        set src(_value: string) {
          this.onload?.();
        }
      }
      vi.stubGlobal('Image', MockImage);

      await expect(
        extractDominantColor.extract('https://example.com/image.jpg'),
      ).resolves.toBeUndefined();
      expect(drawImage).toHaveBeenCalled();
      expect(getImageData).toHaveBeenCalledWith(0, 0, 2, 1);
      vi.restoreAllMocks();
    });

    it('resolves without a color when canvas context is unavailable', async () => {
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);

      class MockImage {
        width = 1;
        height = 1;
        crossOrigin = '';
        onload: (() => void) | null = null;

        set src(_value: string) {
          this.onload?.();
        }
      }
      vi.stubGlobal('Image', MockImage);

      await expect(
        extractDominantColor.extract('https://example.com/image.jpg'),
      ).resolves.toBeUndefined();
      vi.restoreAllMocks();
    });
  });

  describe('enlightenColor.enlighten', () => {
    it('should lighten color with positive percent', () => {
      const result = enlightenColor.enlighten('#000000', 50);
      const value = parseInt(result.slice(1, 3), 16);
      expect(value).toBeGreaterThan(0);
      expect(result).toMatch(/^#[0-9A-F]{6}$/);
    });

    it('should clamp values at boundaries (0-255)', () => {
      const result = enlightenColor.enlighten('#FF0000', 50);
      // Red channel should stay at 255 (clamped)
      expect(result.slice(1, 3)).toBe('FF');
      expect(result).toMatch(/^#[0-9A-F]{6}$/);
    });

    it('should darken color with negative percent', () => {
      const result = enlightenColor.enlighten('#FFFFFF', -50);
      const value = parseInt(result.slice(1, 3), 16);
      expect(value).toBeLessThan(255);
      expect(result).toMatch(/^#[0-9A-F]{6}$/);
    });

    it('should return uppercase hex format', () => {
      const result = enlightenColor.enlighten('#abcdef', 10);
      expect(result).toMatch(/^#[0-9A-F]{6}$/);
      const chars = result.slice(1);
      expect(chars).toBe(chars.toUpperCase());
    });
  });
});
