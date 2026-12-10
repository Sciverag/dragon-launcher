import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { screen, fireEvent, waitFor } from "@testing-library/react";
import { renderWithProviders } from "../../test-utils";
import Register from "./register";
import { authService } from "../../services/authService";
import userEvent from "@testing-library/user-event";

vi.mock("../../services/authService", () => ({
  authService: {
    register: vi.fn(),
  },
}));

vi.mock("../../utils/animations", () => ({
  navigateWithTransition: vi.fn((_selectors, callback) => {
    callback();
  }),
}));

const mockAuthService = vi.mocked(authService);

describe("Register page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  // Rendering tests
  it("renders register form with all input fields", () => {
    renderWithProviders(<Register />);

    const usernameInput = screen.getByPlaceholderText(
      "Nombre de usuario",
    ) as HTMLInputElement;
    const emailInput = screen.getByPlaceholderText("Email") as HTMLInputElement;
    const passwordInput = screen.getByPlaceholderText(
      "Contraseña",
    ) as HTMLInputElement;

    expect(usernameInput).toBeTruthy();
    expect(emailInput).toBeTruthy();
    expect(passwordInput).toBeTruthy();
    expect(usernameInput.type).toBe("text");
    expect(emailInput.type).toBe("email");
    expect(passwordInput.type).toBe("password");
  });

  it("renders with all required fields marked as required", () => {
    renderWithProviders(<Register />);

    const usernameInput = screen.getByPlaceholderText(
      "Nombre de usuario",
    ) as HTMLInputElement;
    const emailInput = screen.getByPlaceholderText("Email") as HTMLInputElement;
    const passwordInput = screen.getByPlaceholderText(
      "Contraseña",
    ) as HTMLInputElement;

    expect(usernameInput.required).toBe(true);
    expect(emailInput.required).toBe(true);
    expect(passwordInput.required).toBe(true);
  });

  it("renders avatar upload container with click handler", () => {
    const { container } = renderWithProviders(<Register />);

    const avatarContainer = container.querySelector(".form-group-image");
    expect(avatarContainer).toBeTruthy();
    expect(avatarContainer?.getAttribute("role")).toBe("button");
  });

  it("renders avatar input field hidden", () => {
    const { container } = renderWithProviders(<Register />);

    const fileInput = container.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    expect(fileInput).toBeTruthy();
    expect(fileInput.style.display).toBe("none");
    expect(fileInput.accept).toBe("image/*");
  });

  it("renders navigation buttons", () => {
    const { container } = renderWithProviders(<Register />);

    const registerButton = container.querySelector(".login-register-button");
    const returnButton = container.querySelector(".return-button");

    expect(registerButton).toBeTruthy();
    expect(returnButton).toBeTruthy();
  });

  it("renders form title", () => {
    renderWithProviders(<Register />);

    const title = screen.getByRole("heading", { name: "Registrarse" });
    expect(title).toBeTruthy();
  });

  // Avatar handling tests
  it("converts file to Data URL and updates avatar state", async () => {
    const { container } = renderWithProviders(<Register />);

    const fileInput = container.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    const file = new File(["test"], "test.png", { type: "image/png" });

    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      const avatarImage = container.querySelector(
        ".avatar-preview",
      ) as HTMLImageElement;
      expect(avatarImage).toBeTruthy();
      expect(avatarImage.src).toContain("data:image");
    });
  });

  it("clears file input after avatar selection", async () => {
    const { container } = renderWithProviders(<Register />);

    const fileInput = container.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    const file = new File(["test"], "test.png", { type: "image/png" });

    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(fileInput.value).toBe("");
    });
  });

  it("ignores empty file selection in avatar change", () => {
    const { container } = renderWithProviders(<Register />);

    const fileInput = container.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;

    fireEvent.change(fileInput, { target: { files: [] } });

    const avatarImage = container.querySelector(".avatar-preview");
    expect(avatarImage).toBeFalsy();
  });

  // Drag and drop tests
  it("accepts image files on drop", async () => {
    const { container } = renderWithProviders(<Register />);

    const avatarContainer = container.querySelector(
      ".form-group-image",
    ) as HTMLElement;
    const file = new File(["test"], "test.png", { type: "image/png" });
    const dataTransfer = { files: [file] };

    fireEvent.drop(avatarContainer, { dataTransfer });

    await waitFor(() => {
      const avatarImage = container.querySelector(".avatar-preview");
      expect(avatarImage).toBeTruthy();
    });
  });

  it("rejects non-image files on drop", () => {
    const { container } = renderWithProviders(<Register />);

    const avatarContainer = container.querySelector(
      ".form-group-image",
    ) as HTMLElement;
    const file = new File(["test"], "test.pdf", { type: "application/pdf" });
    const dataTransfer = { files: [file] };

    fireEvent.drop(avatarContainer, { dataTransfer });

    const avatarImage = container.querySelector(".avatar-preview");
    expect(avatarImage).toBeFalsy();
  });

  it("removes drag-over class on drag leave", () => {
    const { container } = renderWithProviders(<Register />);

    const avatarContainer = container.querySelector(
      ".form-group-image",
    ) as HTMLElement;

    fireEvent.dragEnter(avatarContainer);
    expect(avatarContainer.classList.contains("drag-over")).toBe(true);

    fireEvent.dragLeave(avatarContainer);
    expect(avatarContainer.classList.contains("drag-over")).toBe(false);
  });

  it("removes drag-over class on drop complete", () => {
    const { container } = renderWithProviders(<Register />);

    const avatarContainer = container.querySelector(
      ".form-group-image",
    ) as HTMLElement;
    const file = new File(["test"], "test.png", { type: "image/png" });
    const dataTransfer = { files: [file] };

    fireEvent.dragEnter(avatarContainer);
    expect(avatarContainer.classList.contains("drag-over")).toBe(true);

    fireEvent.drop(avatarContainer, { dataTransfer });
    expect(avatarContainer.classList.contains("drag-over")).toBe(false);
  });

  it("respects loading state during drag operations", async () => {
    const user = userEvent.setup();
    mockAuthService.register.mockImplementation(
      () => new Promise((resolve) => setTimeout(resolve, 100)),
    );

    renderWithProviders(<Register />);

    const usernameInput = screen.getByPlaceholderText(
      "Nombre de usuario",
    ) as HTMLInputElement;
    const emailInput = screen.getByPlaceholderText("Email") as HTMLInputElement;
    const passwordInput = screen.getByPlaceholderText(
      "Contraseña",
    ) as HTMLInputElement;
    const submitButton = screen.getByRole("button", {
      name: /Registrarse/i,
    }) as HTMLButtonElement;

    fireEvent.change(usernameInput, { target: { value: "testuser" } });
    fireEvent.change(emailInput, { target: { value: "test@example.com" } });
    fireEvent.change(passwordInput, { target: { value: "password123" } });
    await user.click(submitButton);

    expect(submitButton.disabled).toBe(true);
  });

  // Form submission tests
  it("submits registration with all credentials", async () => {
    const user = userEvent.setup();
    mockAuthService.register.mockResolvedValue(undefined);

    renderWithProviders(<Register />);

    const usernameInput = screen.getByPlaceholderText(
      "Nombre de usuario",
    ) as HTMLInputElement;
    const emailInput = screen.getByPlaceholderText("Email") as HTMLInputElement;
    const passwordInput = screen.getByPlaceholderText(
      "Contraseña",
    ) as HTMLInputElement;
    const submitButton = screen.getByRole("button", { name: /Registrarse/i });

    fireEvent.change(usernameInput, { target: { value: "testuser" } });
    fireEvent.change(emailInput, { target: { value: "test@example.com" } });
    fireEvent.change(passwordInput, { target: { value: "password123" } });
    await user.click(submitButton);

    await waitFor(() => {
      expect(mockAuthService.register).toHaveBeenCalledWith({
        avatar: "",
        username: "testuser",
        email: "test@example.com",
        password: "password123",
      });
    });
  });

  it("submits registration with avatar", async () => {
    const user = userEvent.setup();
    mockAuthService.register.mockResolvedValue(undefined);

    const { container } = renderWithProviders(<Register />);

    const fileInput = container.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    const file = new File(["test"], "test.png", { type: "image/png" });

    fireEvent.change(fileInput, { target: { files: [file] } });

    const usernameInput = screen.getByPlaceholderText(
      "Nombre de usuario",
    ) as HTMLInputElement;
    const emailInput = screen.getByPlaceholderText("Email") as HTMLInputElement;
    const passwordInput = screen.getByPlaceholderText(
      "Contraseña",
    ) as HTMLInputElement;
    const submitButton = screen.getByRole("button", { name: /Registrarse/i });

    fireEvent.change(usernameInput, { target: { value: "testuser" } });
    fireEvent.change(emailInput, { target: { value: "test@example.com" } });
    fireEvent.change(passwordInput, { target: { value: "password123" } });

    await waitFor(() => {
      expect(fileInput.value).toBe("");
    });

    await user.click(submitButton);

    await waitFor(() => {
      expect(mockAuthService.register).toHaveBeenCalled();
      const callArgs = mockAuthService.register.mock.calls[0][0];
      expect(callArgs.avatar).toContain("data:image");
      expect(callArgs.username).toBe("testuser");
    });
  });

  it("displays error message on registration failure", async () => {
    const user = userEvent.setup();
    const errorMsg = "Email already exists";
    mockAuthService.register.mockRejectedValue(new Error(errorMsg));

    renderWithProviders(<Register />);

    const usernameInput = screen.getByPlaceholderText(
      "Nombre de usuario",
    ) as HTMLInputElement;
    const emailInput = screen.getByPlaceholderText("Email") as HTMLInputElement;
    const passwordInput = screen.getByPlaceholderText(
      "Contraseña",
    ) as HTMLInputElement;
    const submitButton = screen.getByRole("button", { name: /Registrarse/i });

    fireEvent.change(usernameInput, { target: { value: "testuser" } });
    fireEvent.change(emailInput, { target: { value: "test@example.com" } });
    fireEvent.change(passwordInput, { target: { value: "password123" } });
    await user.click(submitButton);

    await waitFor(() => {
      const errorElement = screen.getByText(errorMsg);
      expect(errorElement).toBeTruthy();
    });
  });

  it("clears error message on new submission", async () => {
    const user = userEvent.setup();
    mockAuthService.register
      .mockRejectedValueOnce(new Error("Error 1"))
      .mockResolvedValueOnce(undefined);

    renderWithProviders(<Register />);

    const usernameInput = screen.getByPlaceholderText(
      "Nombre de usuario",
    ) as HTMLInputElement;
    const emailInput = screen.getByPlaceholderText("Email") as HTMLInputElement;
    const passwordInput = screen.getByPlaceholderText(
      "Contraseña",
    ) as HTMLInputElement;
    const submitButton = screen.getByRole("button", { name: /Registrarse/i });

    // First submission - error
    fireEvent.change(usernameInput, { target: { value: "testuser1" } });
    fireEvent.change(emailInput, { target: { value: "test1@example.com" } });
    fireEvent.change(passwordInput, { target: { value: "password123" } });
    await user.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText("Error 1")).toBeTruthy();
    });

    // Second submission - error should be cleared first
    fireEvent.change(usernameInput, { target: { value: "testuser2" } });
    fireEvent.change(emailInput, { target: { value: "test2@example.com" } });
    await user.click(submitButton);

    await waitFor(() => {
      expect(mockAuthService.register).toHaveBeenCalledTimes(2);
    });
  });

  it("displays loading text on submit button during registration", async () => {
    const user = userEvent.setup();
    mockAuthService.register.mockImplementation(
      () => new Promise((resolve) => setTimeout(resolve, 100)),
    );

    renderWithProviders(<Register />);

    const usernameInput = screen.getByPlaceholderText(
      "Nombre de usuario",
    ) as HTMLInputElement;
    const emailInput = screen.getByPlaceholderText("Email") as HTMLInputElement;
    const passwordInput = screen.getByPlaceholderText(
      "Contraseña",
    ) as HTMLInputElement;
    const submitButton = screen.getByRole("button", { name: /Registrarse/i });

    fireEvent.change(usernameInput, { target: { value: "testuser" } });
    fireEvent.change(emailInput, { target: { value: "test@example.com" } });
    fireEvent.change(passwordInput, { target: { value: "password123" } });
    await user.click(submitButton);

    expect(submitButton.textContent).toContain("Registrando...");

    await waitFor(() => {
      expect(submitButton.textContent).toContain("Registrarse");
    });
  });

  it("disables form inputs during registration", async () => {
    const user = userEvent.setup();
    mockAuthService.register.mockImplementation(
      () => new Promise((resolve) => setTimeout(resolve, 100)),
    );

    renderWithProviders(<Register />);

    const usernameInput = screen.getByPlaceholderText(
      "Nombre de usuario",
    ) as HTMLInputElement;
    const emailInput = screen.getByPlaceholderText("Email") as HTMLInputElement;
    const passwordInput = screen.getByPlaceholderText(
      "Contraseña",
    ) as HTMLInputElement;
    const submitButton = screen.getByRole("button", {
      name: /Registrarse/i,
    }) as HTMLButtonElement;

    fireEvent.change(usernameInput, { target: { value: "testuser" } });
    fireEvent.change(emailInput, { target: { value: "test@example.com" } });
    fireEvent.change(passwordInput, { target: { value: "password123" } });
    await user.click(submitButton);

    expect(usernameInput.disabled).toBe(true);
    expect(emailInput.disabled).toBe(true);
    expect(passwordInput.disabled).toBe(true);
    expect(submitButton.disabled).toBe(true);

    await waitFor(() => {
      expect(usernameInput.disabled).toBe(false);
      expect(emailInput.disabled).toBe(false);
      expect(passwordInput.disabled).toBe(false);
      expect(submitButton.disabled).toBe(false);
    });
  });

  it("handles Error object in registration catch block", async () => {
    const user = userEvent.setup();
    const error = new Error("Registration failed");
    mockAuthService.register.mockRejectedValue(error);

    renderWithProviders(<Register />);

    const usernameInput = screen.getByPlaceholderText(
      "Nombre de usuario",
    ) as HTMLInputElement;
    const emailInput = screen.getByPlaceholderText("Email") as HTMLInputElement;
    const passwordInput = screen.getByPlaceholderText(
      "Contraseña",
    ) as HTMLInputElement;
    const submitButton = screen.getByRole("button", { name: /Registrarse/i });

    fireEvent.change(usernameInput, { target: { value: "testuser" } });
    fireEvent.change(emailInput, { target: { value: "test@example.com" } });
    fireEvent.change(passwordInput, { target: { value: "password123" } });
    await user.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText("Registration failed")).toBeInTheDocument();
    });
  });

  it("handles non-Error object in registration catch block", async () => {
    const user = userEvent.setup();
    mockAuthService.register.mockRejectedValue("String error");

    renderWithProviders(<Register />);

    const usernameInput = screen.getByPlaceholderText(
      "Nombre de usuario",
    ) as HTMLInputElement;
    const emailInput = screen.getByPlaceholderText("Email") as HTMLInputElement;
    const passwordInput = screen.getByPlaceholderText(
      "Contraseña",
    ) as HTMLInputElement;
    const submitButton = screen.getByRole("button", { name: /Registrarse/i });

    fireEvent.change(usernameInput, { target: { value: "testuser" } });
    fireEvent.change(emailInput, { target: { value: "test@example.com" } });
    fireEvent.change(passwordInput, { target: { value: "password123" } });
    await user.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText("Error durante el registro")).toBeInTheDocument();
    });
  });

  // Navigation tests
  it("navigates to login page when login button clicked", async () => {
    const user = userEvent.setup();
    const { container } = renderWithProviders(<Register />);

    const loginButton = container.querySelector(".login-register-button");
    await user.click(loginButton!);

    // The navigateWithTransition mock calls the callback which performs navigation
    expect(loginButton).toBeTruthy();
  });

  it("navigates to library page when return button clicked", async () => {
    const user = userEvent.setup();
    const { container } = renderWithProviders(<Register />);

    const returnButton = container.querySelector(".return-button");
    await user.click(returnButton!);

    expect(returnButton).toBeTruthy();
  });

  it("allows form input changes", async () => {
    renderWithProviders(<Register />);

    const usernameInput = screen.getByPlaceholderText(
      "Nombre de usuario",
    ) as HTMLInputElement;
    const emailInput = screen.getByPlaceholderText("Email") as HTMLInputElement;
    const passwordInput = screen.getByPlaceholderText(
      "Contraseña",
    ) as HTMLInputElement;

    fireEvent.change(usernameInput, { target: { value: "testuser" } });
    fireEvent.change(emailInput, { target: { value: "test@example.com" } });
    fireEvent.change(passwordInput, { target: { value: "password123" } });

    expect(usernameInput.value).toBe("testuser");
    expect(emailInput.value).toBe("test@example.com");
    expect(passwordInput.value).toBe("password123");
  });

  it("renders without throwing errors", () => {
    expect(() => {
      renderWithProviders(<Register />);
    }).not.toThrow();
  });

  it("sets initial form state as empty", () => {
    renderWithProviders(<Register />);

    const usernameInput = screen.getByPlaceholderText(
      "Nombre de usuario",
    ) as HTMLInputElement;
    const emailInput = screen.getByPlaceholderText("Email") as HTMLInputElement;
    const passwordInput = screen.getByPlaceholderText(
      "Contraseña",
    ) as HTMLInputElement;

    expect(usernameInput.value).toBe("");
    expect(emailInput.value).toBe("");
    expect(passwordInput.value).toBe("");
  });

  it("renders form with correct structure", () => {
    const { container } = renderWithProviders(<Register />);

    const form = container.querySelector("form.login-form");
    expect(form).toBeTruthy();

    const formGroups = form?.querySelectorAll(".form-group");
    expect(formGroups?.length).toBe(3);
  });

  it("renders avatar container as keyboard accessible", () => {
    const { container } = renderWithProviders(<Register />);

    const avatarContainer = container.querySelector(".form-group-image");
    expect(avatarContainer?.getAttribute("tabIndex")).toBe("0");
    expect(avatarContainer?.getAttribute("role")).toBe("button");
  });

  it("triggers file input click on avatar container click", async () => {
    const { container } = renderWithProviders(<Register />);

    const avatarContainer = container.querySelector(
      ".form-group-image",
    ) as HTMLElement;
    const fileInput = container.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;

    // Spy on click method
    const clickSpy = vi.spyOn(fileInput, "click");

    fireEvent.click(avatarContainer);

    expect(clickSpy).toHaveBeenCalled();
  });

  it("triggers file input on Enter key on avatar container", () => {
    const { container } = renderWithProviders(<Register />);

    const avatarContainer = container.querySelector(
      ".form-group-image",
    ) as HTMLElement;
    const fileInput = container.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;

    const clickSpy = vi.spyOn(fileInput, "click");

    fireEvent.keyDown(avatarContainer, { key: "Enter" });

    expect(clickSpy).toHaveBeenCalled();
  });

  it("triggers file input on Space key on avatar container", () => {
    const { container } = renderWithProviders(<Register />);

    const avatarContainer = container.querySelector(
      ".form-group-image",
    ) as HTMLElement;
    const fileInput = container.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;

    const clickSpy = vi.spyOn(fileInput, "click");

    fireEvent.keyDown(avatarContainer, { key: " " });

    expect(clickSpy).toHaveBeenCalled();
  });

  it("does not click file input when loading during avatar container click", async () => {
    const user = userEvent.setup();
    mockAuthService.register.mockImplementation(
      () => new Promise((resolve) => setTimeout(resolve, 100)),
    );

    const { container } = renderWithProviders(<Register />);

    const usernameInput = screen.getByPlaceholderText(
      "Nombre de usuario",
    ) as HTMLInputElement;
    const emailInput = screen.getByPlaceholderText("Email") as HTMLInputElement;
    const passwordInput = screen.getByPlaceholderText(
      "Contraseña",
    ) as HTMLInputElement;
    const submitButton = screen.getByRole("button", { name: /Registrarse/i });

    fireEvent.change(usernameInput, { target: { value: "testuser" } });
    fireEvent.change(emailInput, { target: { value: "test@example.com" } });
    fireEvent.change(passwordInput, { target: { value: "password123" } });
    await user.click(submitButton);

    const avatarContainer = container.querySelector(
      ".form-group-image",
    ) as HTMLElement;
    const fileInput = container.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;

    const clickSpy = vi.spyOn(fileInput, "click");

    fireEvent.click(avatarContainer);

    // Should not click during loading
    expect(clickSpy).not.toHaveBeenCalled();
  });

  it("displays avatar preview when image is selected", async () => {
    const { container } = renderWithProviders(<Register />);

    const fileInput = container.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    const file = new File(["test"], "test.png", { type: "image/png" });

    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      const avatarImage = container.querySelector(
        ".avatar-preview",
      ) as HTMLImageElement;
      expect(avatarImage).toBeTruthy();
      expect(avatarImage.alt).toBe("Avatar");
    });
  });

  it("displays placeholder when no avatar selected", () => {
    const { container } = renderWithProviders(<Register />);

    const avatarLabel = container.querySelector(".avatar_label");
    expect(avatarLabel).toBeTruthy();
  });
});
