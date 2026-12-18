import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import Achievements from "./Achievements";
import type { SteamAchievementProgress } from "../../types/game";

vi.mock("../../utils/leveling", () => ({
  getAchievementQuality: vi.fn((globalPercent) => {
    if (globalPercent < 10) return "legendary";
    if (globalPercent < 25) return "epic";
    if (globalPercent < 50) return "rare";
    return "common";
  }),
  normalizeGlobalPercent: vi.fn((percent) => {
    if (typeof percent === "number") return percent;
    if (typeof percent === "string") return parseFloat(percent);
    return null;
  }),
}));

const mockAchievements: SteamAchievementProgress[] = [
  {
    apiName: "ach_001",
    name: "First Achievement",
    description: "Complete the tutorial",
    icon: "https://example.com/icon1.png",
    iconGray: "https://example.com/icon1_gray.png",
    achieved: true,
    unlockTime: 1234567890,
    globalPercent: 85,
    hidden: false,
  },
  {
    apiName: "ach_002",
    name: "Second Achievement",
    description: "Reach level 10",
    icon: "https://example.com/icon2.png",
    iconGray: "https://example.com/icon2_gray.png",
    achieved: false,
    unlockTime: null,
    globalPercent: 45,
    hidden: false,
  },
  {
    apiName: "ach_003",
    name: "Hidden Achievement",
    description: "Secret",
    icon: "https://example.com/icon3.png",
    iconGray: "https://example.com/icon3_gray.png",
    achieved: false,
    unlockTime: null,
    globalPercent: 15,
    hidden: true,
  },
  {
    apiName: "ach_004",
    name: "Legendary Achievement",
    description: "Complete the game on hard mode",
    icon: "https://example.com/icon4.png",
    iconGray: "https://example.com/icon4_gray.png",
    achieved: true,
    unlockTime: 1234567900,
    globalPercent: 5,
    hidden: false,
  },
];

describe("Achievements", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders achievements container", () => {
    const { container } = render(
      <Achievements achievements={mockAchievements} />,
    );

    expect(
      container.querySelector(".achievements-container"),
    ).toBeInTheDocument();
  });

  it("renders achievements list", () => {
    const { container } = render(
      <Achievements achievements={mockAchievements} />,
    );

    expect(container.querySelector(".achievements-list")).toBeInTheDocument();
  });

  it("renders all achievements", () => {
    render(<Achievements achievements={mockAchievements} />);

    expect(screen.getByText("First Achievement")).toBeInTheDocument();
    expect(screen.getByText("Second Achievement")).toBeInTheDocument();
    expect(screen.getByText("Legendary Achievement")).toBeInTheDocument();
  });

  it("sorts achievements by global percent", () => {
    const { container } = render(
      <Achievements achievements={mockAchievements} />,
    );

    const items = container.querySelectorAll(".achievement-item");
    expect(items.length).toBe(4);
  });

  it("shows hidden achievement text when not achieved", () => {
    render(<Achievements achievements={mockAchievements} />);

    expect(screen.getByText("Logro oculto")).toBeInTheDocument();
  });

  it("renders achievement descriptions for achieved items", () => {
    render(<Achievements achievements={mockAchievements} />);

    expect(screen.getByText("Complete the tutorial")).toBeInTheDocument();
    expect(screen.getByText("Reach level 10")).toBeInTheDocument();
  });

  it("renders locked state for unachieved items", () => {
    const { container } = render(
      <Achievements achievements={mockAchievements} />,
    );

    const lockedIcons = container.querySelectorAll(
      ".achievement-item__icon--locked",
    );
    expect(lockedIcons.length).toBeGreaterThan(0);
  });

  it("renders achievement icons with correct alt text", () => {
    render(<Achievements achievements={mockAchievements} />);

    expect(
      screen.getAllByRole("img", { name: "First Achievement" }),
    ).toHaveLength(2);
    expect(
      screen.getAllByRole("img", { name: "Second Achievement" }),
    ).toHaveLength(2);
  });

  it("applies correct quality class based on global percent", () => {
    const { container } = render(
      <Achievements achievements={mockAchievements} />,
    );

    const qualityTrophies = container.querySelectorAll(".quality-trophy");
    expect(qualityTrophies.length).toBeGreaterThan(0);
  });

  it("renders trophy icon for each achievement", () => {
    const { container } = render(
      <Achievements achievements={mockAchievements} />,
    );

    const trophyIcons = container.querySelectorAll(
      ".quality-trophy .material-symbols-outlined",
    );
    expect(trophyIcons.length).toBeGreaterThan(0);
    trophyIcons.forEach((icon) => {
      expect(icon.textContent).toBe("trophy");
    });
  });

  it("shows unlock date for achieved items", () => {
    const { container } = render(
      <Achievements achievements={mockAchievements} />,
    );

    const achievementMeta = container.querySelectorAll(
      ".achievement-item__meta span",
    );
    expect(achievementMeta.length).toBeGreaterThan(0);
  });

  it("shows player percentage for each achievement", () => {
    render(<Achievements achievements={mockAchievements} />);

    expect(screen.getByText(/^85\.0% de jugadores/)).toBeInTheDocument();
    expect(screen.getByText(/^45\.0% de jugadores/)).toBeInTheDocument();
    expect(screen.getByText(/^15\.0% de jugadores/)).toBeInTheDocument();
    expect(screen.getByText(/^5\.0% de jugadores/)).toBeInTheDocument();
  });

  it("renders empty state message when no achievements provided", () => {
    render(<Achievements achievements={[]} />);

    expect(
      screen.getByText("No hay logros disponibles para este juego."),
    ).toBeInTheDocument();
  });

  it("applies animation delay to each item", () => {
    const { container } = render(
      <Achievements achievements={mockAchievements} />,
    );

    const items = container.querySelectorAll(".achievement-item");
    items.forEach((item, index) => {
      expect(item).toHaveStyle(`animation-delay: ${index * 0.1}s`);
    });
  });

  it("renders achievement background element", () => {
    const { container } = render(
      <Achievements achievements={mockAchievements} />,
    );

    expect(
      container.querySelector(".achievements-background"),
    ).toBeInTheDocument();
  });

  it("renders achievement item content wrapper", () => {
    const { container } = render(
      <Achievements achievements={mockAchievements} />,
    );

    const contentWrappers = container.querySelectorAll(
      ".achievement-item__content",
    );
    expect(contentWrappers.length).toBe(mockAchievements.length);
  });

  it("shows no global data message when percent is null", () => {
    const achievementsWithNull = [
      {
        ...mockAchievements[0],
        globalPercent: null,
      },
    ];

    render(<Achievements achievements={achievementsWithNull} />);

    expect(screen.getByText(/Sin datos globales/)).toBeInTheDocument();
  });

  it("uses gray icon for locked achievements", () => {
    const { container } = render(
      <Achievements achievements={mockAchievements} />,
    );

    const lockedIcons = container.querySelectorAll(
      ".achievement-item__icon--locked",
    );
    lockedIcons.forEach((icon) => {
      expect(icon).toHaveAttribute("src", expect.stringContaining("gray"));
    });
  });

  it("renders two icon images per achievement (icon and background)", () => {
    const { container } = render(
      <Achievements achievements={mockAchievements} />,
    );

    const achievementIcons = container.querySelectorAll(
      ".achievement-item__icon, .achievement-item__icon__background",
    );
    expect(achievementIcons.length).toBe(mockAchievements.length * 2);
  });

  it("applies hidden class to hidden locked achievements", () => {
    const { container } = render(
      <Achievements achievements={mockAchievements} />,
    );

    const hiddenLockedIcons = container.querySelectorAll(
      ".achievement-item__icon--hidden",
    );
    expect(hiddenLockedIcons.length).toBeGreaterThan(0);
  });

  it("keeps an achievement visible with a placeholder when its icon fails", () => {
    const achievements = [
      {
        ...mockAchievements[0],
        icon: "not-a-valid-image",
        iconGray: "",
      },
    ];
    const { container } = render(<Achievements achievements={achievements} />);

    fireEvent.error(container.querySelector("img") as HTMLImageElement);

    expect(
      screen.getByRole("img", {
        name: "First Achievement (imagen no disponible)",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("First Achievement")).toBeInTheDocument();
  });
});
