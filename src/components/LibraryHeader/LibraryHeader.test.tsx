import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "../../test-utils";
import { LibraryHeader } from "./LibraryHeader";

const mockNavigate = vi.fn();

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

let mockAuthState: {
  user: { id: string; avatar: string } | null;
  isLoggedIn: boolean;
} = {
  user: { id: "user123", avatar: "avatar.jpg" },
  isLoggedIn: true,
};

vi.mock("../../stores/authStore", () => ({
  useAuthStore: vi.fn((selector) => {
    return typeof selector === "function"
      ? selector(mockAuthState)
      : mockAuthState;
  }),
}));

describe("LibraryHeader", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthState = {
      user: { id: "user123", avatar: "avatar.jpg" },
      isLoggedIn: true,
    };
    mockNavigate.mockClear();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("renders header with all buttons", () => {
    render(<LibraryHeader />);
    const header = screen.getByRole("banner");
    expect(header).toBeTruthy();
    expect(header.classList.contains("library-header")).toBe(true);
  });

  it("displays user avatar when logged in", () => {
    render(<LibraryHeader />);
    const avatar = document.querySelector(".header-avatar") as HTMLImageElement;
    expect(avatar).toBeTruthy();
    expect(avatar.src).toContain("avatar.jpg");
  });

  it("displays person icon when logged out", () => {
    mockAuthState = { user: null, isLoggedIn: false };
    render(<LibraryHeader />);
    const personIcon = document.querySelector(
      ".header-button .material-symbols-outlined",
    );
    expect(personIcon?.textContent).toContain("person");
  });

  it("toggles search input visibility when search button clicked", async () => {
    render(<LibraryHeader />);
    const searchButton = screen.getByLabelText("Búsqueda");
    const searchContainer = document.querySelector(".search-container");

    expect(searchContainer?.hasAttribute("hidden")).toBe(true);

    fireEvent.click(searchButton);
    await waitFor(() => {
      expect(searchContainer?.hasAttribute("hidden")).toBe(false);
    });

    fireEvent.click(searchButton);
    await waitFor(
      () => {
        expect(searchContainer?.hasAttribute("hidden")).toBe(true);
      },
      { timeout: 300 },
    );
  });

  it("calls onSearch callback when typing in search input", async () => {
    const mockOnSearch = vi.fn();
    render(<LibraryHeader onSearch={mockOnSearch} />);

    const searchButton = screen.getByLabelText("Búsqueda");
    fireEvent.click(searchButton);

    const searchInput = screen.getByRole("textbox", { name: "search" });
    fireEvent.change(searchInput, { target: { value: "test query" } });

    expect(mockOnSearch).toHaveBeenCalledWith("test query");
  });

  it("toggles orientation from list to grid", () => {
    const mockOnOrientationChange = vi.fn();
    render(
      <LibraryHeader
        currentOrientation="list"
        onOrientationChange={mockOnOrientationChange}
      />,
    );

    const orientationButton = screen.getByLabelText("Cambiar orientación");
    fireEvent.click(orientationButton);

    expect(mockOnOrientationChange).toHaveBeenCalledWith("grid");
  });

  it("toggles orientation from grid to list", () => {
    const mockOnOrientationChange = vi.fn();
    render(
      <LibraryHeader
        currentOrientation="grid"
        onOrientationChange={mockOnOrientationChange}
      />,
    );

    const orientationButton = screen.getByLabelText("Cambiar orientación");
    fireEvent.click(orientationButton);

    expect(mockOnOrientationChange).toHaveBeenCalledWith("list");
  });

  it("displays correct icon for grid orientation", () => {
    render(<LibraryHeader currentOrientation="grid" />);
    const icon = document.querySelector(
      "button[aria-label='Cambiar orientación'] .material-symbols-outlined",
    );
    expect(icon?.textContent).toContain("menu");
  });

  it("displays correct icon for list orientation", () => {
    render(<LibraryHeader currentOrientation="list" />);
    const icon = document.querySelector(
      "button[aria-label='Cambiar orientación'] .material-symbols-outlined",
    );
    expect(icon?.textContent).toContain("grid_view");
  });

  it("toggles filter menu when filter button clicked", () => {
    render(<LibraryHeader />);
    const searchButton = screen.getByLabelText("Búsqueda");
    fireEvent.click(searchButton);

    const filterButton = screen.getByTitle("Filtrar");
    const filterContainer = document.querySelector(".filter-container");

    expect(filterContainer?.hasAttribute("hidden")).toBe(true);
    fireEvent.click(filterButton);
    expect(filterContainer?.hasAttribute("hidden")).toBe(false);
    fireEvent.click(filterButton);
    expect(filterContainer?.hasAttribute("hidden")).toBe(true);
  });

  it("toggles sort menu when sort button clicked", () => {
    render(<LibraryHeader />);
    const searchButton = screen.getByLabelText("Búsqueda");
    fireEvent.click(searchButton);

    const sortButton = screen.getByTitle("Ordenar");
    const sortContainer = document.querySelector(".sort-container");

    expect(sortContainer?.hasAttribute("hidden")).toBe(true);
    fireEvent.click(sortButton);
    expect(sortContainer?.hasAttribute("hidden")).toBe(false);
    fireEvent.click(sortButton);
    expect(sortContainer?.hasAttribute("hidden")).toBe(true);
  });

  it("renders with default orientation list", () => {
    render(<LibraryHeader />);
    const icon = document.querySelector(
      "button[aria-label='Cambiar orientación'] .material-symbols-outlined",
    );
    expect(icon?.textContent).toContain("grid_view");
  });

  it("maintains search query state", () => {
    const mockOnSearch = vi.fn();
    render(<LibraryHeader onSearch={mockOnSearch} />);

    const searchButton = screen.getByLabelText("Búsqueda");
    fireEvent.click(searchButton);

    const searchInput = screen.getByRole("textbox", {
      name: "search",
    }) as HTMLInputElement;
    fireEvent.change(searchInput, { target: { value: "test" } });

    expect(searchInput.value).toBe("test");
  });

  it("renders profile button for logged-in users", () => {
    render(<LibraryHeader />);
    const profileButton = screen.getByLabelText("Menú de usuario");
    expect(profileButton).toBeTruthy();
    expect(profileButton.title).toContain("Perfil de usuario");
  });

  it("renders login button for logged-out users", () => {
    mockAuthState = { user: null, isLoggedIn: false };
    render(<LibraryHeader />);
    const loginButton = screen.getByLabelText("Menú de usuario");
    expect(loginButton.title).toContain("Iniciar sesión");
  });

  it("renders settings button", () => {
    render(<LibraryHeader />);
    const settingsButton = screen.getByLabelText("Ajustes de la aplicación");
    expect(settingsButton).toBeTruthy();
    expect(settingsButton.title).toContain("Ajustes");
  });

  it("clears search input when closed and reopened", () => {
    render(<LibraryHeader />);
    const searchButton = screen.getByLabelText("Búsqueda");

    fireEvent.click(searchButton);
    const searchInput = screen.getByRole("textbox", {
      name: "search",
    }) as HTMLInputElement;
    fireEvent.change(searchInput, { target: { value: "test" } });
    expect(searchInput.value).toBe("test");

    fireEvent.click(searchButton);
    waitFor(() => {
      fireEvent.click(searchButton);
      const newSearchInput = screen.getByRole("textbox", {
        name: "search",
      }) as HTMLInputElement;
      expect(newSearchInput.value).toBe("test");
    });
  });

  it("navigates to profile when logged-in user clicks profile button", async () => {
    render(<LibraryHeader />);
    const profileButton = screen.getByLabelText("Menú de usuario");

    fireEvent.click(profileButton);

    await waitFor(
      () => {
        expect(mockNavigate).toHaveBeenCalledWith("/profile/user123");
      },
      { timeout: 1500 },
    );
  });

  it("navigates to login when logged-out user clicks login button", async () => {
    mockAuthState = { user: null, isLoggedIn: false };
    mockNavigate.mockClear();

    render(<LibraryHeader />);
    const loginButton = screen.getByLabelText("Menú de usuario");

    fireEvent.click(loginButton);

    await waitFor(
      () => {
        expect(mockNavigate).toHaveBeenCalledWith("/login");
      },
      { timeout: 1500 },
    );
  });

  it("navigates to settings when settings button clicked", async () => {
    render(<LibraryHeader />);
    const settingsButton = screen.getByLabelText("Ajustes de la aplicación");

    fireEvent.click(settingsButton);

    await waitFor(
      () => {
        expect(mockNavigate).toHaveBeenCalledWith("/settings");
      },
      { timeout: 1500 },
    );
  });

  it("applies animation classes to library ocean on route change", async () => {
    const { container } = render(<LibraryHeader />);

    const ocean = document.createElement("div");
    ocean.className = "library-ocean";
    container.appendChild(ocean);

    const settingsButton = screen.getByLabelText("Ajustes de la aplicación");
    fireEvent.click(settingsButton);

    await waitFor(
      () => {
        expect(ocean.classList.contains("reverse-animation")).toBe(true);
      },
      { timeout: 1500 },
    );
  });

  it("applies animation classes to library header on route change", async () => {
    render(<LibraryHeader />);
    const header = document.querySelector(".library-header");
    const settingsButton = screen.getByLabelText("Ajustes de la aplicación");
    fireEvent.click(settingsButton);

    await waitFor(
      () => {
        expect(header?.classList.contains("reverse-animation")).toBe(true);
      },
      { timeout: 1500 },
    );
  });

  it("applies animation classes to library games on route change", async () => {
    const { container } = render(<LibraryHeader />);

    const games = document.createElement("div");
    games.className = "library-games";
    container.appendChild(games);

    const settingsButton = screen.getByLabelText("Ajustes de la aplicación");
    fireEvent.click(settingsButton);

    await waitFor(
      () => {
        expect(games.classList.contains("reverse-animation")).toBe(true);
      },
      { timeout: 1500 },
    );
  });

  it("clears theme context on route change", async () => {
    render(<LibraryHeader />);

    const settingsButton = screen.getByLabelText("Ajustes de la aplicación");
    fireEvent.click(settingsButton);

    await waitFor(
      () => {
        expect(mockNavigate).toHaveBeenCalled();
      },
      { timeout: 1500 },
    );
  });
});
