import { describe, expect, it } from "vitest";
import { getAchievementImageSources } from "./achievementImages";

describe("getAchievementImageSources", () => {
  it("adds Steam CDN alternatives for a valid achievement path", () => {
    const source =
      "https://steamcdn-a.akamaihd.net/steamcommunity/public/images/apps/123/achievement.jpg";

    expect(
      getAchievementImageSources({
        icon: source,
        locked: false,
      }),
    ).toEqual([
      source,
      "https://cdn.cloudflare.steamstatic.com/steamcommunity/public/images/apps/123/achievement.jpg",
      "https://shared.cloudflare.steamstatic.com/steamcommunity/public/images/apps/123/achievement.jpg",
      "https://cdn.akamai.steamstatic.com/steamcommunity/public/images/apps/123/achievement.jpg",
      "https://shared.akamai.steamstatic.com/steamcommunity/public/images/apps/123/achievement.jpg",
    ]);
  });

  it("prefers the gray icon for locked achievements", () => {
    expect(
      getAchievementImageSources({
        icon: "https://example.com/color.jpg",
        iconGray: "https://example.com/gray.jpg",
        locked: true,
      }),
    ).toEqual(["https://example.com/gray.jpg", "https://example.com/color.jpg"]);
  });

  it("ignores empty and duplicate icon URLs", () => {
    expect(
      getAchievementImageSources({
        icon: "  https://example.com/icon.jpg  ",
        iconGray: "https://example.com/icon.jpg",
        locked: false,
      }),
    ).toEqual(["https://example.com/icon.jpg"]);
  });
});
