import { describe, it, expect } from 'vitest';
import type { User } from './user';
import type { game, game_detail, Achievement, SteamAchievementProgress, SteamPlayerAchievementsResponse } from './game';

describe('User type', () => {
  it('creates a valid user object', () => {
    const user: User = {
      id: 'user1',
      email: 'user@example.com',
      username: 'testuser',
      avatar: 'https://example.com/avatar.jpg',
      hero: 'https://example.com/hero.jpg',
      steamId: '12345',
      level: 5,
      xp: 1500,
      equippedTitle: 'Dragon Slayer',
      unlockedTitles: ['Achievement 1', 'Achievement 2'],
    };

    expect(user.id).toBe('user1');
    expect(user.email).toBe('user@example.com');
    expect(user.username).toBe('testuser');
    expect(user.level).toBe(5);
    expect(user.xp).toBe(1500);
  });

  it('allows optional user properties', () => {
    const user: User = {
      id: 'user1',
      email: 'user@example.com',
      username: 'testuser',
      level: 1,
      xp: 0,
    };

    expect(user.avatar).toBeUndefined();
    expect(user.hero).toBeUndefined();
    expect(user.steamId).toBeUndefined();
  });
});

describe('Game type', () => {
  it('creates a valid game object', () => {
    const game: game = {
      id: '1',
      name: 'Test Game',
      cover: 'cover.jpg',
      header: 'header.jpg',
      logo: 'logo.png',
      icon: 'icon.png',
      background: 'bg.jpg',
      platform: 'Steam',
      genres: ['Action', 'Adventure'],
      last_played: 1234567890,
      played_minutes: 500,
      isLocal: true,
    };

    expect(game.id).toBe('1');
    expect(game.name).toBe('Test Game');
    expect(game.platform).toBe('Steam');
  });

  it('supports Epic games', () => {
    const game: game = {
      id: '2',
      name: 'Epic Game',
      platform: 'Epic',
      last_played: 0,
    };

    expect(game.platform).toBe('Epic');
  });

  it('supports Custom games', () => {
    const game: game = {
      id: 'custom1',
      name: 'Custom Game',
      platform: 'Custom',
      last_played: 0,
    };

    expect(game.platform).toBe('Custom');
  });
});

describe('game_detail type', () => {
  it('creates a valid game detail object', () => {
    const gameDetail: game_detail = {
      id: '1',
      name: 'Test Game',
      logo: 'logo.png',
      background: 'bg.jpg',
      developer: 'Test Developer',
      genres: ['Action'],
      release: '2020-01-01',
      played_time: '100 hours',
      description: 'A great game',
      trailer: 'https://example.com/trailer.mp4',
      trailerPoster: 'https://example.com/poster.jpg',
      achievements: {
        higlighted: {},
        total: 50,
      },
    };

    expect(gameDetail.id).toBe('1');
    expect(gameDetail.name).toBe('Test Game');
    expect(gameDetail.achievements?.total).toBe(50);
  });
});

describe('Achievement type', () => {
  it('creates a valid achievement object', () => {
    const achievement: Achievement = {
      icon: 'icon.png',
      name: 'First Kill',
      description: 'Kill your first enemy',
      unlocked: true,
    };

    expect(achievement.name).toBe('First Kill');
    expect(achievement.unlocked).toBe(true);
  });
});

describe('SteamAchievementProgress type', () => {
  it('creates a valid achievement progress object', () => {
    const progress: SteamAchievementProgress = {
      apiName: 'ACH_FIRST_KILL',
      name: 'First Kill',
      description: 'Kill your first enemy',
      hidden: false,
      icon: 'icon.png',
      iconGray: 'icon_gray.png',
      achieved: true,
      unlockTime: 1234567890,
      globalPercent: 50.5,
    };

    expect(progress.apiName).toBe('ACH_FIRST_KILL');
    expect(progress.achieved).toBe(true);
    expect(progress.globalPercent).toBe(50.5);
  });

  it('allows null unlock time and global percent', () => {
    const progress: SteamAchievementProgress = {
      apiName: 'ACH_RARE',
      name: 'Rare Achievement',
      description: 'Complete something rare',
      hidden: true,
      icon: 'icon.png',
      iconGray: 'icon_gray.png',
      achieved: false,
      unlockTime: null,
      globalPercent: null,
    };

    expect(progress.unlockTime).toBeNull();
    expect(progress.globalPercent).toBeNull();
  });
});

describe('SteamPlayerAchievementsResponse type', () => {
  it('creates a valid response object', () => {
    const response: SteamPlayerAchievementsResponse = {
      appId: 1,
      steamId: 'steam123',
      unlockedCount: 10,
      totalCount: 20,
      achievements: [
        {
          apiName: 'ACH1',
          name: 'Achievement 1',
          description: 'Desc 1',
          hidden: false,
          icon: 'icon.png',
          iconGray: 'icon_gray.png',
          achieved: true,
          unlockTime: 100,
          globalPercent: 50,
        },
      ],
    };

    expect(response.appId).toBe(1);
    expect(response.unlockedCount).toBe(10);
    expect(response.achievements).toHaveLength(1);
  });
});
