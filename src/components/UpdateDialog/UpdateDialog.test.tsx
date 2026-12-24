import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import UpdateDialog from "./UpdateDialog";

const update = {
  version: "1.2.0",
  currentVersion: "1.1.0",
  body: "## Changelog\n\nNuevas funciones\n- Mejoras de rendimiento",
};

describe("UpdateDialog", () => {
  it("shows the update version and changelog", () => {
    render(
      <UpdateDialog
        update={update}
        isDownloading={false}
        progress={null}
        error={null}
        onDownload={vi.fn()}
        onReject={vi.fn()}
      />,
    );

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Dragon Launcher 1.2.0")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Changelog", level: 3 }),
    ).toBeInTheDocument();
    expect(screen.queryByText("## Changelog")).not.toBeInTheDocument();
    expect(screen.getByText(/Nuevas funciones/)).toBeInTheDocument();
    expect(screen.getByText("Versión actual: 1.1.0")).toBeInTheDocument();
  });

  it("calls reject and download handlers", () => {
    const onDownload = vi.fn();
    const onReject = vi.fn();

    render(
      <UpdateDialog
        update={update}
        isDownloading={false}
        progress={null}
        error={null}
        onDownload={onDownload}
        onReject={onReject}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Rechazar" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Descargar actualización" }),
    );

    expect(onReject).toHaveBeenCalledOnce();
    expect(onDownload).toHaveBeenCalledOnce();
  });

  it("shows download progress and disables actions", () => {
    render(
      <UpdateDialog
        update={update}
        isDownloading
        progress={42}
        error={null}
        onDownload={vi.fn()}
        onReject={vi.fn()}
      />,
    );

    expect(screen.getByText("42%")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveValue(42);
    expect(screen.getByRole("button", { name: "Rechazar" })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Descargando..." }),
    ).toBeDisabled();
  });

  it("uses an indeterminate progress bar without a content length", () => {
    render(
      <UpdateDialog
        update={update}
        isDownloading
        progress={null}
        error={null}
        onDownload={vi.fn()}
        onReject={vi.fn()}
      />,
    );

    expect(screen.getByRole("progressbar")).not.toHaveAttribute("value");
  });

  it("shows an update error and prevents another download", () => {
    render(
      <UpdateDialog
        update={update}
        isDownloading={false}
        progress={null}
        error="No se pudo descargar la actualización."
        onDownload={vi.fn()}
        onReject={vi.fn()}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "No se pudo descargar la actualización.",
    );
    expect(
      screen.getByRole("button", { name: "Descargar actualización" }),
    ).toBeDisabled();
  });
});
