import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import AchievementImage from "./AchievementImage";

describe("AchievementImage", () => {
  it("switches to a CDN alternative when the original image fails", () => {
    const { container } = render(
      <AchievementImage
        icon="https://steamcdn-a.akamaihd.net/steamcommunity/public/images/apps/123/achievement.jpg"
        alt="Achievement"
        className="achievement-icon"
      />,
    );

    const image = screen.getByRole("img", { name: "Achievement" });
    fireEvent.error(image);

    expect(container.querySelector("img")).toHaveAttribute(
      "src",
      "https://cdn.cloudflare.steamstatic.com/steamcommunity/public/images/apps/123/achievement.jpg",
    );
  });

  it("renders an accessible placeholder when every image source fails", () => {
    const { container } = render(
      <AchievementImage
        icon="not-a-valid-image"
        alt="Achievement"
        className="achievement-icon"
      />,
    );

    fireEvent.error(screen.getByRole("img", { name: "Achievement" }));

    expect(
      screen.getByRole("img", {
        name: "Achievement (imagen no disponible)",
      }),
    ).toBeInTheDocument();
    expect(container.querySelector("img")).not.toBeInTheDocument();
  });
});
