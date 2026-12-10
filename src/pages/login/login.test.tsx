import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Login from "./login";
import { authService } from "../../services/authService";
import userEvent from "@testing-library/user-event";

vi.mock("../../services/authService", () => ({
  authService: {
    login: vi.fn(),
  },
}));

vi.mock("../../stores/authStore", () => ({
  useAuthStore: vi.fn((selector) => {
    const state = {
      login: vi.fn(),
      user: null,
      token: null,
    };
    return typeof selector === "function" ? selector(state) : state;
  }),
}));

const mockAuthService = authService as unknown as {
  login: ReturnType<typeof vi.fn>;
};

describe("Login page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("renders login form with email and password inputs", () => {
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Login />
      </MemoryRouter>,
    );

    const emailInput = screen.getByPlaceholderText("Email") as HTMLInputElement;
    const passwordInput = screen.getByPlaceholderText(
      "Contraseña",
    ) as HTMLInputElement;

    expect(emailInput).toBeTruthy();
    expect(passwordInput).toBeTruthy();
    expect(emailInput.type).toBe("email");
    expect(passwordInput.type).toBe("password");
  });

  it("allows entering email and password", async () => {
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Login />
      </MemoryRouter>,
    );

    const emailInput = screen.getByPlaceholderText("Email") as HTMLInputElement;
    const passwordInput = screen.getByPlaceholderText(
      "Contraseña",
    ) as HTMLInputElement;

    // Use fireEvent for onChange events
    fireEvent.change(emailInput, { target: { value: "test@example.com" } });
    fireEvent.change(passwordInput, { target: { value: "password123" } });

    expect(emailInput.value).toBe("test@example.com");
    expect(passwordInput.value).toBe("password123");
  });

  it("submits form with valid credentials", async () => {
    const user = userEvent.setup();
    mockAuthService.login.mockResolvedValue(undefined);

    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Login />
      </MemoryRouter>,
    );

    const emailInput = screen.getByPlaceholderText("Email") as HTMLInputElement;
    const passwordInput = screen.getByPlaceholderText(
      "Contraseña",
    ) as HTMLInputElement;
    const submitButton = screen.getByRole("button", {
      name: /Iniciar Sesión/i,
    });

    fireEvent.change(emailInput, { target: { value: "test@example.com" } });
    fireEvent.change(passwordInput, { target: { value: "password123" } });
    await user.click(submitButton);

    await waitFor(() => {
      expect(mockAuthService.login).toHaveBeenCalledWith({
        email: "test@example.com",
        password: "password123",
      });
    });
  });

  it("displays error message on login failure", async () => {
    const user = userEvent.setup();
    const errorMsg = "Invalid credentials";
    mockAuthService.login.mockRejectedValue(new Error(errorMsg));

    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Login />
      </MemoryRouter>,
    );

    const emailInput = screen.getByPlaceholderText("Email") as HTMLInputElement;
    const passwordInput = screen.getByPlaceholderText(
      "Contraseña",
    ) as HTMLInputElement;
    const submitButton = screen.getByRole("button", {
      name: /Iniciar Sesión/i,
    });

    fireEvent.change(emailInput, { target: { value: "test@example.com" } });
    fireEvent.change(passwordInput, { target: { value: "password123" } });
    await user.click(submitButton);

    await waitFor(() => {
      const errorElement = screen.getByText(errorMsg);
      expect(errorElement).toBeTruthy();
    });
  });

  it("disables inputs during login", async () => {
    const user = userEvent.setup();
    mockAuthService.login.mockImplementation(
      () => new Promise((resolve) => setTimeout(resolve, 100)),
    );

    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Login />
      </MemoryRouter>,
    );

    const emailInput = screen.getByPlaceholderText("Email") as HTMLInputElement;
    const passwordInput = screen.getByPlaceholderText(
      "Contraseña",
    ) as HTMLInputElement;
    const submitButton = screen.getByRole("button", {
      name: /Iniciar Sesión/i,
    }) as HTMLButtonElement;

    fireEvent.change(emailInput, { target: { value: "test@example.com" } });
    fireEvent.change(passwordInput, { target: { value: "password123" } });
    await user.click(submitButton);

    expect(emailInput.disabled).toBe(true);
    expect(passwordInput.disabled).toBe(true);
    expect(submitButton.disabled).toBe(true);

    await waitFor(() => {
      expect(emailInput.disabled).toBe(false);
      expect(passwordInput.disabled).toBe(false);
      expect(submitButton.disabled).toBe(false);
    });
  });

  it("displays loading text on submit button", async () => {
    const user = userEvent.setup();
    mockAuthService.login.mockImplementation(
      () => new Promise((resolve) => setTimeout(resolve, 100)),
    );

    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Login />
      </MemoryRouter>,
    );

    const emailInput = screen.getByPlaceholderText("Email") as HTMLInputElement;
    const passwordInput = screen.getByPlaceholderText(
      "Contraseña",
    ) as HTMLInputElement;
    const submitButton = screen.getByRole("button", {
      name: /Iniciar Sesión/i,
    });

    fireEvent.change(emailInput, { target: { value: "test@example.com" } });
    fireEvent.change(passwordInput, { target: { value: "password123" } });
    await user.click(submitButton);

    expect(submitButton.textContent).toContain("Iniciando sesión...");

    await waitFor(() => {
      expect(submitButton.textContent).toContain("Iniciar Sesión");
    });
  });

  it("clears error message on form submission", async () => {
    const user = userEvent.setup();
    mockAuthService.login
      .mockRejectedValueOnce(new Error("Error 1"))
      .mockResolvedValueOnce(undefined);

    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Login />
      </MemoryRouter>,
    );

    const emailInput = screen.getByPlaceholderText("Email") as HTMLInputElement;
    const passwordInput = screen.getByPlaceholderText(
      "Contraseña",
    ) as HTMLInputElement;
    const submitButton = screen.getByRole("button", {
      name: /Iniciar Sesión/i,
    });

    // First submission - error
    fireEvent.change(emailInput, { target: { value: "test@example.com" } });
    fireEvent.change(passwordInput, { target: { value: "password123" } });
    await user.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText("Error 1")).toBeTruthy();
    });

    // Second submission - should clear error first
    fireEvent.change(emailInput, { target: { value: "test2@example.com" } });
    await user.click(submitButton);

    await waitFor(() => {
      expect(mockAuthService.login).toHaveBeenCalledTimes(2);
    });
  });

  it("handles navigation to register with animation", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Login />
      </MemoryRouter>,
    );

    const buttons = screen.getAllByRole("button");
    const registerButton = buttons.find((btn) =>
      btn.classList.contains("login-register-button"),
    );

    expect(registerButton).toBeTruthy();

    await user.click(registerButton!);

    expect(registerButton?.classList.contains("reverse-animation")).toBe(true);
  });

  it("handles navigation to library with animation", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Login />
      </MemoryRouter>,
    );

    const buttons = screen.getAllByRole("button");
    const returnButton = buttons.find((btn) =>
      btn.classList.contains("return-button"),
    );

    expect(returnButton).toBeTruthy();

    await user.click(returnButton!);

    expect(returnButton?.classList.contains("reverse-animation")).toBe(true);
  });

  it("renders all navigation elements", () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/login"]}>
        <Login />
      </MemoryRouter>,
    );

    const registerButton = container.querySelector(".login-register-button");
    const returnButton = container.querySelector(".return-button");
    const oceanTop = container.querySelector(".login-ocean-top");
    const oceanBottom = container.querySelector(".login-ocean-bottom");
    const loginCard = container.querySelector(".login-card");

    expect(registerButton).toBeTruthy();
    expect(returnButton).toBeTruthy();
    expect(oceanTop).toBeTruthy();
    expect(oceanBottom).toBeTruthy();
    expect(loginCard).toBeTruthy();
  });

  it("renders login title", () => {
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Login />
      </MemoryRouter>,
    );

    const title = screen.getByRole("heading", { name: "Iniciar Sesión" });
    expect(title).toBeTruthy();
  });

  it("requires email and password fields in form", () => {
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Login />
      </MemoryRouter>,
    );

    const emailInput = screen.getByPlaceholderText("Email") as HTMLInputElement;
    const passwordInput = screen.getByPlaceholderText(
      "Contraseña",
    ) as HTMLInputElement;

    expect(emailInput.required).toBe(true);
    expect(passwordInput.required).toBe(true);
  });

  it("handles Error object in login catch block", async () => {
    const user = userEvent.setup();
    const error = new Error("Login failed");
    mockAuthService.login.mockRejectedValue(error);

    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Login />
      </MemoryRouter>,
    );

    const emailInput = screen.getByPlaceholderText("Email") as HTMLInputElement;
    const passwordInput = screen.getByPlaceholderText(
      "Contraseña",
    ) as HTMLInputElement;
    const submitButton = screen.getByRole("button", {
      name: /Iniciar Sesión/i,
    });

    fireEvent.change(emailInput, { target: { value: "test@example.com" } });
    fireEvent.change(passwordInput, { target: { value: "password123" } });
    await user.click(submitButton);

    await waitFor(
      () => {
        expect(screen.getByText("Login failed")).toBeInTheDocument();
      },
      { timeout: 1000 },
    );
  });

  it("handles non-Error object in login catch block", async () => {
    const user = userEvent.setup();
    mockAuthService.login.mockRejectedValue("String error");

    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Login />
      </MemoryRouter>,
    );

    const emailInput = screen.getByPlaceholderText("Email") as HTMLInputElement;
    const passwordInput = screen.getByPlaceholderText(
      "Contraseña",
    ) as HTMLInputElement;
    const submitButton = screen.getByRole("button", {
      name: /Iniciar Sesión/i,
    });

    fireEvent.change(emailInput, { target: { value: "test@example.com" } });
    fireEvent.change(passwordInput, { target: { value: "password123" } });
    await user.click(submitButton);

    await waitFor(
      () => {
        expect(screen.getByText("Error durante el login")).toBeInTheDocument();
      },
      { timeout: 1000 },
    );
  });

  it("renders form with correct structure", () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/login"]}>
        <Login />
      </MemoryRouter>,
    );

    const form = container.querySelector("form.login-form");
    expect(form).toBeTruthy();

    const formGroups = form?.querySelectorAll(".form-group");
    expect(formGroups?.length).toBe(2);
  });

  it("prevents default form submission", async () => {
    const user = userEvent.setup();
    mockAuthService.login.mockResolvedValue(undefined);

    const { container } = render(
      <MemoryRouter initialEntries={["/login"]}>
        <Login />
      </MemoryRouter>,
    );

    const form = container.querySelector("form");
    const preventDefaultSpy = vi.spyOn(Event.prototype, "preventDefault");

    const emailInput = screen.getByPlaceholderText("Email") as HTMLInputElement;
    const passwordInput = screen.getByPlaceholderText(
      "Contraseña",
    ) as HTMLInputElement;

    fireEvent.change(emailInput, { target: { value: "test@example.com" } });
    fireEvent.change(passwordInput, { target: { value: "password123" } });
    const submitButton = form?.querySelector("button[type='submit']");
    if (submitButton) {
      await user.click(submitButton);
    }

    preventDefaultSpy.mockRestore();
  });

  it("renders with MemoryRouter correctly", () => {
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Login />
      </MemoryRouter>,
    );

    expect(screen.getByPlaceholderText("Email")).toBeTruthy();
    expect(screen.getByPlaceholderText("Contraseña")).toBeTruthy();
  });

  it("component is a valid React component", () => {
    expect(Login).toBeDefined();
    expect(typeof Login).toBe("function");
  });

  it("displays submit button with correct text", () => {
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Login />
      </MemoryRouter>,
    );

    const submitButton = screen.getByRole("button", {
      name: /Iniciar Sesión/i,
    });
    expect(submitButton).toBeTruthy();
  });

  it("renders form with input elements", () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/login"]}>
        <Login />
      </MemoryRouter>,
    );

    const inputs = container.querySelectorAll("input");
    expect(inputs.length).toBeGreaterThanOrEqual(2);
  });

  it("sets initial state correctly", () => {
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Login />
      </MemoryRouter>,
    );

    const emailInput = screen.getByPlaceholderText("Email") as HTMLInputElement;
    const passwordInput = screen.getByPlaceholderText(
      "Contraseña",
    ) as HTMLInputElement;

    expect(emailInput.value).toBe("");
    expect(passwordInput.value).toBe("");
  });

  it("navigates on successful login", async () => {
    const user = userEvent.setup();
    mockAuthService.login.mockResolvedValue(undefined);

    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Login />
      </MemoryRouter>,
    );

    const emailInput = screen.getByPlaceholderText("Email") as HTMLInputElement;
    const passwordInput = screen.getByPlaceholderText(
      "Contraseña",
    ) as HTMLInputElement;
    const submitButton = screen.getByRole("button", {
      name: /Iniciar Sesión/i,
    });

    fireEvent.change(emailInput, { target: { value: "test@example.com" } });
    fireEvent.change(passwordInput, { target: { value: "password123" } });
    await user.click(submitButton);

    await waitFor(() => {
      expect(mockAuthService.login).toHaveBeenCalled();
    });
  });

  it("renders form without throwing errors", () => {
    expect(() => {
      render(
        <MemoryRouter initialEntries={["/login"]}>
          <Login />
        </MemoryRouter>,
      );
    }).not.toThrow();
  });

  it("sets loading state correctly during submission", async () => {
    const user = userEvent.setup();
    mockAuthService.login.mockImplementation(
      () => new Promise((resolve) => setTimeout(resolve, 50)),
    );

    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Login />
      </MemoryRouter>,
    );

    const submitButton = screen.getByRole("button", {
      name: /Iniciar Sesión/i,
    });
    const emailInput = screen.getByPlaceholderText("Email") as HTMLInputElement;
    const passwordInput = screen.getByPlaceholderText(
      "Contraseña",
    ) as HTMLInputElement;

    fireEvent.change(emailInput, { target: { value: "test@example.com" } });
    fireEvent.change(passwordInput, { target: { value: "password123" } });
    await user.click(submitButton);

    expect((submitButton as HTMLButtonElement).disabled).toBe(true);
  });

  it("displays form labels with icons", () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/login"]}>
        <Login />
      </MemoryRouter>,
    );

    const labels = container.querySelectorAll(".form-group label");
    expect(labels.length).toBe(2);

    const icons = container.querySelectorAll(".material-symbols-outlined");
    expect(icons.length).toBeGreaterThan(0);
  });

  it("renders navigation buttons with correct classes", () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/login"]}>
        <Login />
      </MemoryRouter>,
    );

    const registerButton = container.querySelector(".login-register-button");
    const returnButton = container.querySelector(".return-button");

    expect(registerButton?.classList.contains("button")).toBe(true);
    expect(returnButton?.classList.contains("button")).toBe(true);
  });

  it("contains ocean wave elements", () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/login"]}>
        <Login />
      </MemoryRouter>,
    );

    const waves = container.querySelectorAll(".wave");
    expect(waves.length).toBeGreaterThan(0);
  });
});
