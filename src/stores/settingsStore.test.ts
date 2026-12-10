import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { useSettingsStore, type WindowMode, type ResolutionOption } from './settingsStore';

describe('settingsStore', () => {
  beforeEach(() => {
    localStorage.clear();
    useSettingsStore.setState({
      windowMode: 'windowed',
      resolution: '1920x1080',
      audioVolume: 0.25,
      audioMuted: false,
    });
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('initializes with default settings', () => {
    localStorage.clear();
    const store = useSettingsStore.getState();
    expect(store.windowMode).toBe('windowed');
    expect(store.resolution).toBe('1920x1080');
    expect(store.audioVolume).toBe(0.25);
    expect(store.audioMuted).toBe(false);
  });

  it('sets window mode', () => {
    useSettingsStore.getState().setWindowMode('maximized');
    expect(useSettingsStore.getState().windowMode).toBe('maximized');
  });

  it('sets window mode to fullscreen', () => {
    useSettingsStore.getState().setWindowMode('fullscreen');
    expect(useSettingsStore.getState().windowMode).toBe('fullscreen');
  });

  it('sets resolution', () => {
    useSettingsStore.getState().setResolution('1280x720');
    expect(useSettingsStore.getState().resolution).toBe('1280x720');
  });

  it('supports all resolution options', () => {
    const resolutions: ResolutionOption[] = ['1280x720', '1366x768', '1600x900', '1920x1080'];

    resolutions.forEach((resolution) => {
      useSettingsStore.getState().setResolution(resolution);
      expect(useSettingsStore.getState().resolution).toBe(resolution);
    });
  });

  it('sets audio volume', () => {
    useSettingsStore.getState().setAudioVolume(0.75);
    expect(useSettingsStore.getState().audioVolume).toBe(0.75);
  });

  it('clamps audio volume between 0 and 1', () => {
    useSettingsStore.getState().setAudioVolume(1.5);
    expect(useSettingsStore.getState().audioVolume).toBe(1);

    useSettingsStore.getState().setAudioVolume(-0.5);
    expect(useSettingsStore.getState().audioVolume).toBe(0);
  });

  it('sets audio muted state', () => {
    useSettingsStore.getState().setAudioMuted(true);
    expect(useSettingsStore.getState().audioMuted).toBe(true);
  });

  it('toggles audio muted state', () => {
    useSettingsStore.getState().setAudioMuted(true);
    expect(useSettingsStore.getState().audioMuted).toBe(true);

    useSettingsStore.getState().setAudioMuted(false);
    expect(useSettingsStore.getState().audioMuted).toBe(false);
  });

  it('persists window mode to localStorage', () => {
    useSettingsStore.getState().setWindowMode('fullscreen');
    const stored = localStorage.getItem('launcherSettings');
    expect(stored).toBeTruthy();

    const parsed = JSON.parse(stored!);
    expect(parsed.windowMode).toBe('fullscreen');
  });

  it('persists resolution to localStorage', () => {
    useSettingsStore.getState().setResolution('1600x900');
    const stored = localStorage.getItem('launcherSettings');

    const parsed = JSON.parse(stored!);
    expect(parsed.resolution).toBe('1600x900');
  });

  it('persists audio volume to localStorage', () => {
    useSettingsStore.getState().setAudioVolume(0.5);
    const stored = localStorage.getItem('launcherSettings');

    const parsed = JSON.parse(stored!);
    expect(parsed.audioVolume).toBe(0.5);
  });

  it('persists audio muted state to localStorage', () => {
    useSettingsStore.getState().setAudioMuted(true);
    const stored = localStorage.getItem('launcherSettings');

    const parsed = JSON.parse(stored!);
    expect(parsed.audioMuted).toBe(true);
  });

  it('allows precise volume control', () => {
    useSettingsStore.getState().setAudioVolume(0.33);
    expect(useSettingsStore.getState().audioVolume).toBe(0.33);

    useSettingsStore.getState().setAudioVolume(0.67);
    expect(useSettingsStore.getState().audioVolume).toBe(0.67);
  });

  it('supports all window modes', () => {
    const modes: WindowMode[] = ['windowed', 'maximized', 'fullscreen'];

    modes.forEach((mode) => {
      useSettingsStore.getState().setWindowMode(mode);
      expect(useSettingsStore.getState().windowMode).toBe(mode);
    });
  });

  it('persists all settings together', () => {
    useSettingsStore.getState().setWindowMode('fullscreen');
    useSettingsStore.getState().setResolution('1280x720');
    useSettingsStore.getState().setAudioVolume(0.8);
    useSettingsStore.getState().setAudioMuted(true);

    const stored = localStorage.getItem('launcherSettings');
    const parsed = JSON.parse(stored!);

    expect(parsed).toEqual({
      windowMode: 'fullscreen',
      resolution: '1280x720',
      audioVolume: 0.8,
      audioMuted: true,
    });
  });

  it('handles zero volume correctly', () => {
    useSettingsStore.getState().setAudioVolume(0);
    expect(useSettingsStore.getState().audioVolume).toBe(0);
  });

  it('handles full volume correctly', () => {
    useSettingsStore.getState().setAudioVolume(1);
    expect(useSettingsStore.getState().audioVolume).toBe(1);
  });

  it('allows selecting all settings', () => {
    const state = useSettingsStore.getState();
    expect(state.windowMode).toBeDefined();
    expect(state.resolution).toBeDefined();
    expect(state.audioVolume).toBeDefined();
    expect(state.audioMuted).toBeDefined();
  });

  it('supports subscribing to settings changes', () => {
    let callCount = 0;
    const unsubscribe = useSettingsStore.subscribe(() => {
      callCount++;
    });

    useSettingsStore.getState().setWindowMode('maximized');
    expect(callCount).toBeGreaterThan(0);

    unsubscribe();
  });

  it('maintains settings state across multiple changes', () => {
    useSettingsStore.getState().setWindowMode('fullscreen');
    useSettingsStore.getState().setResolution('1600x900');
    useSettingsStore.getState().setAudioVolume(0.75);
    useSettingsStore.getState().setAudioMuted(true);

    const state = useSettingsStore.getState();
    expect(state.windowMode).toBe('fullscreen');
    expect(state.resolution).toBe('1600x900');
    expect(state.audioVolume).toBe(0.75);
    expect(state.audioMuted).toBe(true);
  });

  it('handles rapid setting changes', () => {
    for (let i = 0; i < 5; i++) {
      useSettingsStore.getState().setAudioVolume(i * 0.2);
    }

    expect(useSettingsStore.getState().audioVolume).toBe(0.8);
  });

  it('provides access to all setter methods', () => {
    const store = useSettingsStore.getState();
    expect(typeof store.setWindowMode).toBe('function');
    expect(typeof store.setResolution).toBe('function');
    expect(typeof store.setAudioVolume).toBe('function');
    expect(typeof store.setAudioMuted).toBe('function');
  });

  it('handles extreme volume values correctly', () => {
    useSettingsStore.getState().setAudioVolume(2);
    expect(useSettingsStore.getState().audioVolume).toBe(1);

    useSettingsStore.getState().setAudioVolume(-1);
    expect(useSettingsStore.getState().audioVolume).toBe(0);
  });

  it('allows state mutations through Zustand', () => {
    useSettingsStore.setState((state) => ({
      ...state,
      windowMode: 'maximized',
      audioVolume: 0.5,
    }));

    const state = useSettingsStore.getState();
    expect(state.windowMode).toBe('maximized');
    expect(state.audioVolume).toBe(0.5);
  });

  it('supports individual setting updates', () => {
    const initialState = useSettingsStore.getState();
    expect(initialState.windowMode).toBe('windowed');

    useSettingsStore.getState().setWindowMode('maximized');
    expect(useSettingsStore.getState().resolution).toBe('1920x1080');
  });

  it('maintains consistency with localStorage after updates', () => {
    useSettingsStore.getState().setWindowMode('fullscreen');
    useSettingsStore.getState().setAudioVolume(0.9);

    const stored = localStorage.getItem('launcherSettings');
    const parsed = JSON.parse(stored!);

    expect(parsed.windowMode).toBe('fullscreen');
    expect(parsed.audioVolume).toBe(0.9);
  });

  it('handles mixed settings updates', () => {
    useSettingsStore.getState().setWindowMode('windowed');
    useSettingsStore.getState().setAudioVolume(0.33);
    useSettingsStore.getState().setAudioMuted(false);
    useSettingsStore.getState().setResolution('1920x1080');

    const state = useSettingsStore.getState();
    expect(state.windowMode).toBe('windowed');
    expect(state.audioVolume).toBe(0.33);
    expect(state.audioMuted).toBe(false);
    expect(state.resolution).toBe('1920x1080');
  });

  it('supports changing resolution multiple times', () => {
    const resolutions = ['1280x720', '1600x900', '1920x1080', '1366x768', '1600x900'] as const;

    resolutions.forEach((res) => {
      useSettingsStore.getState().setResolution(res);
    });

    expect(useSettingsStore.getState().resolution).toBe('1600x900');
  });

  it('provides type-safe window mode setting', () => {
    const modes: Array<'windowed' | 'maximized' | 'fullscreen'> = ['windowed', 'maximized', 'fullscreen'];

    modes.forEach((mode) => {
      useSettingsStore.getState().setWindowMode(mode);
      expect(useSettingsStore.getState().windowMode).toBe(mode);
    });
  });

  it('handles micro volume adjustments', () => {
    useSettingsStore.getState().setAudioVolume(0.123);
    expect(useSettingsStore.getState().audioVolume).toBe(0.123);

    useSettingsStore.getState().setAudioVolume(0.456);
    expect(useSettingsStore.getState().audioVolume).toBe(0.456);
  });

  it('allows independent setting changes without affecting others', () => {
    const original = useSettingsStore.getState();
    const originalResolution = original.resolution;

    useSettingsStore.getState().setWindowMode('fullscreen');

    expect(useSettingsStore.getState().resolution).toBe(originalResolution);
    expect(useSettingsStore.getState().audioVolume).toBe(0.25);
  });
});
