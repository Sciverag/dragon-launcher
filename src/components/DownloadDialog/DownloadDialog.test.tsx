import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import DownloadDialog from "./DownloadDialog";

describe("DownloadDialog", () => {
  it("shows the game and asset progress", () => {
    render(
      <DownloadDialog
        totalGames={2}
        completedAssets={4}
        totalAssets={8}
        error={null}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("2 juegos")).toBeInTheDocument();
    expect(screen.getByText("4/8")).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveValue(50);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("shows an error and closes when requested", () => {
    const onClose = vi.fn();

    render(
      <DownloadDialog
        totalGames={1}
        completedAssets={3}
        totalAssets={4}
        error="No se pudo descargar el icono."
        onClose={onClose}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "No se pudo descargar el icono.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
