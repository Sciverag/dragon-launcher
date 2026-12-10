import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  normalizeGlobalPercent,
  buildAchievementQualityMap,
  getAchievementQuality,
  getAchievementXp,
  calculateXpFromAchievements,
  readAchievementSnapshots,
  saveAchievementSnapshot,
  calculateTotalXpFromStoredAchievements,
  getGameTitle,
  dedupeTitles,
  getUnlockedTitlesFromStorage,
  getClaimedTitleForGame,
  claimGameTitle,
  getLevelThreshold,
  getLevelProgress,
  ACHIEVEMENT_XP_BY_QUALITY,
  type AchievementQuality,
} from './leveling';

type SteamAchievementProgress = {
  apiName: string;
  name: string;
  description: string;
  hidden: boolean;
  icon: string;
  iconGray: string;
  achieved: boolean;
  unlockTime: number | null;
  globalPercent: number | null;
};

describe('leveling utils', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
  });

  describe('normalizeGlobalPercent', () => {
    it('returns null for null/undefined', () => {
      expect(normalizeGlobalPercent(null)).toBeNull();
      expect(normalizeGlobalPercent(undefined)).toBeNull();
    });

    it('returns number for valid numbers', () => {
      expect(normalizeGlobalPercent(50)).toBe(50);
      expect(normalizeGlobalPercent(0)).toBe(0);
      expect(normalizeGlobalPercent(100.5)).toBe(100.5);
    });

    it('returns null for Infinity and NaN', () => {
      expect(normalizeGlobalPercent(Infinity)).toBeNull();
      expect(normalizeGlobalPercent(-Infinity)).toBeNull();
      expect(normalizeGlobalPercent(NaN)).toBeNull();
    });

    it('parses string numbers', () => {
      expect(normalizeGlobalPercent('50')).toBe(50);
      expect(normalizeGlobalPercent('100.5')).toBe(100.5);
    });

    it('returns null for non-numeric strings', () => {
      expect(normalizeGlobalPercent('invalid')).toBeNull();
      expect(normalizeGlobalPercent('')).toBeNull();
    });
  });

  describe('buildAchievementQualityMap', () => {
    it('returns platino for minimum percent', () => {
      const achievements: SteamAchievementProgress[] = [
        {
          apiName: 'ach1',
          name: 'Achievement 1',
          description: 'Desc 1',
          hidden: false,
          icon: 'icon1.png',
          iconGray: 'icon1_gray.png',
          achieved: true,
          unlockTime: 100,
          globalPercent: 5,
        },
        {
          apiName: 'ach2',
          name: 'Achievement 2',
          description: 'Desc 2',
          hidden: false,
          icon: 'icon2.png',
          iconGray: 'icon2_gray.png',
          achieved: true,
          unlockTime: 100,
          globalPercent: 50,
        },
      ];

      const map = buildAchievementQualityMap(achievements);
      expect(map.get(5)).toBe('platino');
    });

    it('handles empty achievements array', () => {
      const map = buildAchievementQualityMap([]);
      expect(map.get(null)).toBe('bronce');
    });

    it('assigns bronce to null percent', () => {
      const achievements: SteamAchievementProgress[] = [
        {
          apiName: 'ach1',
          name: 'Achievement 1',
          description: 'Desc 1',
          hidden: false,
          icon: 'icon1.png',
          iconGray: 'icon1_gray.png',
          achieved: true,
          unlockTime: 100,
          globalPercent: null,
        },
      ];

      const map = buildAchievementQualityMap(achievements);
      expect(map.get(null)).toBe('bronce');
    });
  });

  describe('getAchievementQuality', () => {
    it('returns bronce for default', () => {
      const achievements: SteamAchievementProgress[] = [];
      const quality = getAchievementQuality(50, achievements);
      expect(quality).toBe('bronce');
    });

    it('returns correct quality based on percentile', () => {
      const achievements: SteamAchievementProgress[] = [
        {
          apiName: 'ach1',
          name: 'Achievement 1',
          description: 'Desc 1',
          hidden: false,
          icon: 'icon1.png',
          iconGray: 'icon1_gray.png',
          achieved: true,
          unlockTime: 100,
          globalPercent: 1,
        },
        {
          apiName: 'ach2',
          name: 'Achievement 2',
          description: 'Desc 2',
          hidden: false,
          icon: 'icon2.png',
          iconGray: 'icon2_gray.png',
          achieved: true,
          unlockTime: 100,
          globalPercent: 50,
        },
      ];

      const quality = getAchievementQuality(1, achievements);
      expect(quality).toBe('platino');
    });
  });

  describe('getAchievementXp', () => {
    it('returns 0 for unachieved', () => {
      const achievement: SteamAchievementProgress = {
        apiName: 'ach1',
        name: 'Achievement 1',
        description: 'Desc 1',
        hidden: false,
        icon: 'icon1.png',
        iconGray: 'icon1_gray.png',
        achieved: false,
        unlockTime: null,
        globalPercent: 50,
      };

      const xp = getAchievementXp(achievement, []);
      expect(xp).toBe(0);
    });

    it('returns correct xp for achieved achievement', () => {
      const achievement: SteamAchievementProgress = {
        apiName: 'ach1',
        name: 'Achievement 1',
        description: 'Desc 1',
        hidden: false,
        icon: 'icon1.png',
        iconGray: 'icon1_gray.png',
        achieved: true,
        unlockTime: 100,
        globalPercent: 50,
      };

      const xp = getAchievementXp(achievement, [achievement]);
      expect(xp).toBeGreaterThan(0);
    });
  });

  describe('calculateXpFromAchievements', () => {
    it('returns 0 for null/undefined', () => {
      expect(calculateXpFromAchievements(null)).toBe(0);
      expect(calculateXpFromAchievements(undefined)).toBe(0);
    });

    it('returns 0 for empty array', () => {
      expect(calculateXpFromAchievements([])).toBe(0);
    });

    it('calculates total xp from achievements', () => {
      const achievements: SteamAchievementProgress[] = [
        {
          apiName: 'ach1',
          name: 'Achievement 1',
          description: 'Desc 1',
          hidden: false,
          icon: 'icon1.png',
          iconGray: 'icon1_gray.png',
          achieved: true,
          unlockTime: 100,
          globalPercent: 1,
        },
      ];

      const xp = calculateXpFromAchievements(achievements);
      expect(xp).toBeGreaterThan(0);
    });
  });

  describe('Achievement snapshots storage', () => {
    it('reads empty snapshots when nothing stored', () => {
      const snapshots = readAchievementSnapshots();
      expect(snapshots).toEqual([]);
    });

    it('saves and reads achievement snapshot', () => {
      const achievements: SteamAchievementProgress[] = [
        {
          apiName: 'ach1',
          name: 'Achievement 1',
          description: 'Desc 1',
          hidden: false,
          icon: 'icon1.png',
          iconGray: 'icon1_gray.png',
          achieved: true,
          unlockTime: 100,
          globalPercent: 50,
        },
      ];

      saveAchievementSnapshot('app123', achievements);
      const snapshots = readAchievementSnapshots();

      expect(snapshots).toHaveLength(1);
      expect(snapshots[0]?.appId).toBe('app123');
      expect(snapshots[0]?.achievements).toEqual(achievements);
    });

    it('replaces snapshot for same appId', () => {
      const achievements1: SteamAchievementProgress[] = [
        {
          apiName: 'ach1',
          name: 'Achievement 1',
          description: 'Desc 1',
          hidden: false,
          icon: 'icon1.png',
          iconGray: 'icon1_gray.png',
          achieved: true,
          unlockTime: 100,
          globalPercent: 50,
        },
      ];

      const achievements2: SteamAchievementProgress[] = [
        {
          apiName: 'ach2',
          name: 'Achievement 2',
          description: 'Desc 2',
          hidden: false,
          icon: 'icon2.png',
          iconGray: 'icon2_gray.png',
          achieved: true,
          unlockTime: 100,
          globalPercent: 30,
        },
      ];

      saveAchievementSnapshot('app123', achievements1);
      saveAchievementSnapshot('app123', achievements2);

      const snapshots = readAchievementSnapshots();
      expect(snapshots).toHaveLength(1);
      expect(snapshots[0]?.achievements).toEqual(achievements2);
    });

    it('calculates total xp from stored achievements', () => {
      const achievements: SteamAchievementProgress[] = [
        {
          apiName: 'ach1',
          name: 'Achievement 1',
          description: 'Desc 1',
          hidden: false,
          icon: 'icon1.png',
          iconGray: 'icon1_gray.png',
          achieved: true,
          unlockTime: 100,
          globalPercent: 50,
        },
      ];

      saveAchievementSnapshot('app123', achievements);
      const totalXp = calculateTotalXpFromStoredAchievements();

      expect(totalXp).toBeGreaterThan(0);
    });
  });

  describe('Game title functions', () => {
    it('returns fallback title when gameId is undefined', () => {
      const title = getGameTitle(undefined, 'My Game');
      expect(title).toBe('My Game');
    });

    it('returns fallback title when gameName is undefined', () => {
      const title = getGameTitle('123', undefined);
      expect(title).toBe('Jugador');
    });

    it('returns custom title if provided', () => {
      const customTitles = { '123': 'Custom Title' };
      const title = getGameTitle('123', 'My Game', customTitles);
      expect(title).toBe('Custom Title');
    });

    it('dedupes titles case-insensitively', () => {
      const titles = ['Title 1', 'title 1', 'Title 2', null, undefined];
      const deduped = dedupeTitles(titles);
      expect(deduped).toHaveLength(2);
      expect(deduped).toContain('Title 1');
      expect(deduped).toContain('Title 2');
    });

    it('handles empty title array', () => {
      const deduped = dedupeTitles([]);
      expect(deduped).toEqual([]);
    });

    it('gets unlocked titles from storage', () => {
      localStorage.setItem('claimedGameTitles', JSON.stringify([
        { gameId: '1', gameName: 'Game 1', title: 'Title 1', claimedAt: Date.now() },
        { gameId: '2', gameName: 'Game 2', title: 'Title 2', claimedAt: Date.now() },
      ]));

      const titles = getUnlockedTitlesFromStorage();
      expect(titles).toContain('Title 1');
      expect(titles).toContain('Title 2');
    });

    it('gets claimed title for game', () => {
      const claim = {
        gameId: '123',
        gameName: 'My Game',
        title: 'My Title',
        claimedAt: Date.now(),
      };

      localStorage.setItem('claimedGameTitles', JSON.stringify([claim]));

      const result = getClaimedTitleForGame('123');
      expect(result).toEqual(claim);
    });

    it('claims game title and stores it', () => {
      const claim = claimGameTitle('123', 'My Game');

      expect(claim).not.toBeNull();
      expect(claim?.gameId).toBe('123');
      expect(claim?.gameName).toBe('My Game');
      expect(claim?.title).toBe('My Game');
      expect(claim?.claimedAt).toBeDefined();

      const stored = getClaimedTitleForGame('123');
      expect(stored).toEqual(claim);
    });

    it('returns existing claim when claiming same game', () => {
      const claim1 = claimGameTitle('123', 'My Game');
      const claim2 = claimGameTitle('123', 'My Game');

      expect(claim1).toEqual(claim2);
    });
  });

  describe('Level threshold functions', () => {
    it('returns 1000 for level 1', () => {
      expect(getLevelThreshold(1)).toBe(1000);
    });

    it('increases threshold exponentially', () => {
      const level1 = getLevelThreshold(1);
      const level2 = getLevelThreshold(2);
      const level3 = getLevelThreshold(3);

      expect(level2).toBeGreaterThan(level1);
      expect(level3).toBeGreaterThan(level2);
    });

    it('returns consistent thresholds', () => {
      const threshold1 = getLevelThreshold(5);
      const threshold2 = getLevelThreshold(5);
      expect(threshold1).toBe(threshold2);
    });
  });

  describe('getLevelProgress', () => {
    it('returns level 1 for 0 xp', () => {
      const progress = getLevelProgress(0);
      expect(progress.level).toBe(1);
      expect(progress.xp).toBe(0);
    });

    it('calculates correct level for given xp', () => {
      const progress = getLevelProgress(1500);
      expect(progress.level).toBeGreaterThan(1);
      expect(progress.xp).toBe(1500);
    });

    it('calculates progress percentage', () => {
      const progress = getLevelProgress(1500);
      expect(progress.progressPercent).toBeGreaterThanOrEqual(0);
      expect(progress.progressPercent).toBeLessThanOrEqual(100);
    });

    it('returns correct xp deltas', () => {
      const progress = getLevelProgress(1500);
      expect(progress.xpIntoCurrentLevel).toBeGreaterThanOrEqual(0);
      expect(progress.xpNeededForNextLevel).toBeGreaterThanOrEqual(0);
    });

    it('handles large xp values', () => {
      const progress = getLevelProgress(1000000);
      expect(progress.level).toBeGreaterThan(1);
      expect(progress.progressPercent).toBeGreaterThanOrEqual(0);
      expect(progress.progressPercent).toBeLessThanOrEqual(100);
    });

    it('handles negative xp by clamping to 0', () => {
      const progress = getLevelProgress(-500);
      expect(progress.xp).toBe(0);
      expect(progress.level).toBe(1);
    });

    it('handles decimal xp by flooring', () => {
      const progress = getLevelProgress(1500.7);
      expect(progress.xp).toBe(1500);
    });
  });

  describe('Achievement XP values', () => {
    it('defines correct xp values for each quality', () => {
      expect(ACHIEVEMENT_XP_BY_QUALITY.bronce).toBe(50);
      expect(ACHIEVEMENT_XP_BY_QUALITY.plata).toBe(100);
      expect(ACHIEVEMENT_XP_BY_QUALITY.oro).toBe(200);
      expect(ACHIEVEMENT_XP_BY_QUALITY.platino).toBe(1000);
    });

    it('all qualities have positive xp values', () => {
      (Object.keys(ACHIEVEMENT_XP_BY_QUALITY) as AchievementQuality[]).forEach((quality) => {
        expect(ACHIEVEMENT_XP_BY_QUALITY[quality]).toBeGreaterThan(0);
      });
    });
  });
});
