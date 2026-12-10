import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({
  isTauri: vi.fn(() => true),
}));

vi.mock('@tauri-apps/api/window');
vi.mock('@tauri-apps/api/dpi', () => {
  class LogicalSize {
    width: number;
    height: number;
    constructor(width: number, height: number) {
      this.width = width;
      this.height = height;
    }
  }
  return { LogicalSize };
});
vi.mock('../stores/settingsStore');

import { applyWindowSettings, applyInitialWindowSettings } from './windowSettingsService';
import * as windowModule from '@tauri-apps/api/window';
import { useSettingsStore } from '../stores/settingsStore';
import { isTauri } from '@tauri-apps/api/core';

type WindowMode = Parameters<typeof applyWindowSettings>[0];
type Resolution = Parameters<typeof applyWindowSettings>[1];
type MockAppWindow = {
  setResizable: ReturnType<typeof vi.fn>;
  setFullscreen: ReturnType<typeof vi.fn>;
  maximize: ReturnType<typeof vi.fn>;
  unmaximize: ReturnType<typeof vi.fn>;
  setSize: ReturnType<typeof vi.fn>;
  center: ReturnType<typeof vi.fn>;
};

describe('windowSettingsService', () => {
  let mockAppWindow: MockAppWindow;
  let mockGetCurrentWindow: ReturnType<typeof vi.fn>;
  let mockSettingsStoreGetState: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    vi.clearAllMocks();

    mockAppWindow = {
      setResizable: vi.fn().mockResolvedValue(undefined),
      setFullscreen: vi.fn().mockResolvedValue(undefined),
      maximize: vi.fn().mockResolvedValue(undefined),
      unmaximize: vi.fn().mockResolvedValue(undefined),
      setSize: vi.fn().mockResolvedValue(undefined),
      center: vi.fn().mockResolvedValue(undefined),
    };

    mockGetCurrentWindow = vi.fn(() => mockAppWindow);
    mockSettingsStoreGetState = vi.fn(() => ({
      windowMode: 'windowed' as WindowMode,
      resolution: '1920x1080' as Resolution,
    }));

    vi.mocked(windowModule.getCurrentWindow).mockImplementation(
      mockGetCurrentWindow as unknown as () => windowModule.Window
    );
    vi.mocked(useSettingsStore.getState).mockImplementation(
      mockSettingsStoreGetState as unknown as () => ReturnType<typeof useSettingsStore.getState>
    );
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('applyWindowSettings', () => {
    it('should not apply settings when not in Tauri environment', async () => {
      vi.mocked(isTauri).mockReturnValue(false);

      await applyWindowSettings('windowed' as WindowMode, '1920x1080' as Resolution);

      expect(mockGetCurrentWindow).not.toHaveBeenCalled();
    });

    it('should apply resizable setting when in Tauri', async () => {
      vi.mocked(isTauri).mockReturnValue(true);

      await applyWindowSettings('windowed' as WindowMode, '1920x1080' as Resolution);

      expect(mockAppWindow.setResizable).toHaveBeenCalledWith(true);
    });

    it('should apply fullscreen setting', async () => {
      vi.mocked(isTauri).mockReturnValue(true);

      await applyWindowSettings('fullscreen' as WindowMode, '1920x1080' as Resolution);

      expect(mockAppWindow.setFullscreen).toHaveBeenCalledWith(true);
    });

    it('should apply maximize setting', async () => {
      vi.mocked(isTauri).mockReturnValue(true);

      await applyWindowSettings('maximized' as WindowMode, '1920x1080' as Resolution);

      expect(mockAppWindow.maximize).toHaveBeenCalled();
    });

    it('should apply window size settings', async () => {
      vi.mocked(isTauri).mockReturnValue(true);

      await applyWindowSettings('windowed' as WindowMode, '1920x1080' as Resolution);

      expect(mockAppWindow.unmaximize).toHaveBeenCalled();
      expect(mockAppWindow.setSize).toHaveBeenCalled();
      expect(mockAppWindow.center).toHaveBeenCalled();
    });

    it('should not set size when in fullscreen mode', async () => {
      vi.mocked(isTauri).mockReturnValue(true);

      await applyWindowSettings('fullscreen' as WindowMode, '1920x1080' as Resolution);

      expect(mockAppWindow.setSize).not.toHaveBeenCalled();
    });

    it('should not set size when in maximized mode', async () => {
      vi.mocked(isTauri).mockReturnValue(true);

      await applyWindowSettings('maximized' as WindowMode, '1920x1080' as Resolution);

      expect(mockAppWindow.setSize).not.toHaveBeenCalled();
    });
  });

  describe('applyInitialWindowSettings', () => {
    it('should apply settings from store on initial load', async () => {
      vi.mocked(isTauri).mockReturnValue(true);
      mockSettingsStoreGetState.mockReturnValue({
        windowMode: 'windowed' as WindowMode,
        resolution: '1920x1080' as Resolution,
      });

      await applyInitialWindowSettings();

      expect(mockGetCurrentWindow).toHaveBeenCalled();
      expect(mockAppWindow.setResizable).toHaveBeenCalled();
    });
  });
});
