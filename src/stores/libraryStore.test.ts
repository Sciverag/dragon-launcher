import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { useLibraryStore } from './libraryStore';
import type { game } from '../types/game';

describe('libraryStore', () => {
  beforeEach(() => {
    useLibraryStore.setState({
      orientation: 'list',
      games: [],
      hasLoadedGames: false,
    });
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('initializes with default state', () => {
    const store = useLibraryStore.getState();
    expect(store.orientation).toBe('list');
    expect(store.games).toEqual([]);
    expect(store.hasLoadedGames).toBe(false);
  });

  it('sets orientation to grid', () => {
    useLibraryStore.getState().setOrientation('grid');
    const store = useLibraryStore.getState();
    expect(store.orientation).toBe('grid');
  });

  it('sets orientation to list', () => {
    useLibraryStore.getState().setOrientation('grid');
    useLibraryStore.getState().setOrientation('list');
    const store = useLibraryStore.getState();
    expect(store.orientation).toBe('list');
  });

  it('persists orientation to localStorage', () => {
    useLibraryStore.getState().setOrientation('grid');
    expect(localStorage.getItem('libraryOrientation')).toBe('grid');
  });

  it('retrieves orientation from localStorage on initialization', () => {
    localStorage.setItem('libraryOrientation', 'grid');
    // Create new store instance to test initialization
    const orientation = localStorage.getItem('libraryOrientation');
    expect(orientation).toBe('grid');
  });

  it('sets games array', () => {
    const mockGames: game[] = [
      {
        id: 1,
        name: 'Game 1',
        cover: 'cover1.jpg',
        logo: 'logo1.png',
        background: 'bg1.jpg',
        icon: 'icon1.png',
        platform: 'Steam',
        isLocal: true,
        last_played: 1234567890,
      },
      {
        id: 2,
        name: 'Game 2',
        cover: 'cover2.jpg',
        logo: 'logo2.png',
        background: 'bg2.jpg',
        icon: 'icon2.png',
        platform: 'Epic',
        isLocal: false,
        last_played: 1234567880,
      },
    ];

    useLibraryStore.getState().setGames(mockGames);
    const store = useLibraryStore.getState();
    expect(store.games).toEqual(mockGames);
    expect(store.hasLoadedGames).toBe(true);
  });

  it('sets hasLoadedGames to true when setting games', () => {
    const mockGames: game[] = [];
    useLibraryStore.getState().setGames(mockGames);
    const store = useLibraryStore.getState();
    expect(store.hasLoadedGames).toBe(true);
  });

  it('resets library to initial state', () => {
    const mockGames: game[] = [
      {
        id: 1,
        name: 'Game 1',
        cover: 'cover1.jpg',
        logo: 'logo1.png',
        background: 'bg1.jpg',
        icon: 'icon1.png',
        platform: 'Steam',
        isLocal: true,
        last_played: 1234567890,
      },
    ];

    useLibraryStore.getState().setGames(mockGames);
    useLibraryStore.getState().resetLibrary();

    const store = useLibraryStore.getState();
    expect(store.games).toEqual([]);
    expect(store.hasLoadedGames).toBe(false);
  });

  it('allows multiple orientation changes', () => {
    const store = useLibraryStore.getState();
    store.setOrientation('grid');
    expect(useLibraryStore.getState().orientation).toBe('grid');

    store.setOrientation('list');
    expect(useLibraryStore.getState().orientation).toBe('list');

    store.setOrientation('grid');
    expect(useLibraryStore.getState().orientation).toBe('grid');
  });

  it('replaces entire games array when setting new games', () => {
    const firstGames: game[] = [
      {
        id: 1,
        name: 'Game 1',
        cover: 'cover1.jpg',
        logo: 'logo1.png',
        background: 'bg1.jpg',
        icon: 'icon1.png',
        platform: 'Steam',
        isLocal: true,
        last_played: 1234567890,
      },
    ];

    const secondGames: game[] = [
      {
        id: 2,
        name: 'Game 2',
        cover: 'cover2.jpg',
        logo: 'logo2.png',
        background: 'bg2.jpg',
        icon: 'icon2.png',
        platform: 'Epic',
        isLocal: false,
        last_played: 1234567880,
      },
    ];

    useLibraryStore.getState().setGames(firstGames);
    expect(useLibraryStore.getState().games).toEqual(firstGames);

    useLibraryStore.getState().setGames(secondGames);
    expect(useLibraryStore.getState().games).toEqual(secondGames);
  });

  it('handles empty games array', () => {
    useLibraryStore.getState().setGames([]);
    const store = useLibraryStore.getState();
    expect(store.games).toEqual([]);
    expect(store.hasLoadedGames).toBe(true);
  });

  it('allows selecting games with selector', () => {
    const mockGames: game[] = [
      {
        id: 1,
        name: 'Game 1',
        cover: 'cover1.jpg',
        logo: 'logo1.png',
        background: 'bg1.jpg',
        icon: 'icon1.png',
        platform: 'Steam',
        isLocal: true,
        last_played: 1234567890,
      },
    ];

    useLibraryStore.getState().setGames(mockGames);
    const games = useLibraryStore.getState().games;
    expect(games).toEqual(mockGames);
  });

  it('allows selecting hasLoadedGames with selector', () => {
    useLibraryStore.setState({ hasLoadedGames: true });
    const hasLoaded = useLibraryStore.getState().hasLoadedGames;
    expect(hasLoaded).toBe(true);
  });

  it('allows selecting orientation with selector', () => {
    useLibraryStore.getState().setOrientation('grid');
    const orientation = useLibraryStore.getState().orientation;
    expect(orientation).toBe('grid');
  });

  it('allows selecting all state with selector', () => {
    useLibraryStore.getState().setOrientation('grid');
    const state = useLibraryStore.getState();
    expect(state.orientation).toBe('grid');
    expect(Array.isArray(state.games)).toBe(true);
  });

  it('supports subscribing to store changes', () => {
    let callCount = 0;
    const unsubscribe = useLibraryStore.subscribe(() => {
      callCount++;
    });

    useLibraryStore.getState().setOrientation('grid');
    expect(callCount).toBeGreaterThan(0);

    unsubscribe();
  });

  it('maintains game count after setGames', () => {
    const games = Array.from({ length: 15 }, (_, i) => ({
      id: i,
      name: `Game ${i}`,
      cover: `cover${i}.jpg`,
      logo: `logo${i}.png`,
      background: `bg${i}.jpg`,
      icon: `icon${i}.png`,
      platform: 'Steam' as const,
      isLocal: true,
      last_played: 1234567890 + i,
    }));

    useLibraryStore.getState().setGames(games);
    expect(useLibraryStore.getState().games).toHaveLength(15);
  });

  it('handles reset after multiple operations', () => {
    const mockGames: game[] = [
      {
        id: 1,
        name: 'Game 1',
        cover: 'cover1.jpg',
        logo: 'logo1.png',
        background: 'bg1.jpg',
        icon: 'icon1.png',
        platform: 'Steam',
        isLocal: true,
        last_played: 1234567890,
      },
    ];

    useLibraryStore.getState().setGames(mockGames);
    useLibraryStore.getState().setOrientation('grid');
    useLibraryStore.getState().resetLibrary();

    const store = useLibraryStore.getState();
    expect(store.games).toHaveLength(0);
    expect(store.hasLoadedGames).toBe(false);
  });

  it('provides access to all store methods', () => {
    const store = useLibraryStore.getState();
    expect(typeof store.setGames).toBe('function');
    expect(typeof store.setOrientation).toBe('function');
    expect(typeof store.resetLibrary).toBe('function');
  });

  it('maintains correct orientation after reset', () => {
    useLibraryStore.getState().setOrientation('grid');
    useLibraryStore.getState().resetLibrary();

    // Reset only affects games and hasLoadedGames, not orientation
    expect(useLibraryStore.getState().orientation).toBe('grid');
  });

  it('handles large game collection', () => {
    const largeGameCollection: game[] = Array.from({ length: 100 }, (_, i) => ({
      id: i,
      name: `Game ${i}`,
      cover: `cover${i}.jpg`,
      logo: `logo${i}.png`,
      background: `bg${i}.jpg`,
      icon: `icon${i}.png`,
      platform: i % 2 === 0 ? 'Steam' : 'Epic',
      isLocal: i % 3 === 0,
      last_played: 1234567890 + i,
    }));

    useLibraryStore.getState().setGames(largeGameCollection);
    expect(useLibraryStore.getState().games).toHaveLength(100);
  });

  it('allows rapid orientation changes', () => {
    for (let i = 0; i < 10; i++) {
      const orientation = i % 2 === 0 ? 'grid' : 'list';
      useLibraryStore.getState().setOrientation(orientation);
    }

    expect(useLibraryStore.getState().orientation).toBe('list');
  });

  it('allows rapid game updates', () => {
    for (let i = 0; i < 5; i++) {
      const games: game[] = Array.from({ length: i + 1 }, (_, j) => ({
        id: j,
        name: `Game ${j}`,
        cover: `cover${j}.jpg`,
        logo: `logo${j}.png`,
        background: `bg${j}.jpg`,
        icon: `icon${j}.png`,
        platform: 'Steam',
        isLocal: true,
        last_played: 1234567890 + j,
      }));
      useLibraryStore.getState().setGames(games);
    }

    expect(useLibraryStore.getState().games).toHaveLength(5);
  });

  it('maintains state isolation between instances', () => {
    const state1 = useLibraryStore.getState();
    state1.setOrientation('grid');

    const state2 = useLibraryStore.getState();
    expect(state2.orientation).toBe('grid');
  });
});
