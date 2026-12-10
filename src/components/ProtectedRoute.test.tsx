import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ProtectedRoute } from "./ProtectedRoute";
import { useAuthStore } from "../stores/authStore";

vi.mock("../stores/authStore", () => ({
  useAuthStore: vi.fn(),
}));

describe("ProtectedRoute", () => {
  const mockState = { isLoggedIn: false };

  beforeEach(() => {
    mockState.isLoggedIn = false;
    vi.mocked(useAuthStore).mockImplementation((selector) => {
      return selector(mockState as Parameters<typeof selector>[0]);
    });
  });

  it("renders protected element when user is logged in", () => {
    mockState.isLoggedIn = true;

    render(
      <BrowserRouter>
        <Routes>
          <Route
            path="/"
            element={<ProtectedRoute element={<div>Protected Content</div>} />}
          />
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </BrowserRouter>,
    );

    expect(screen.getByText("Protected Content")).toBeInTheDocument();
  });

  it("redirects to login when user is not logged in", () => {
    render(
      <BrowserRouter>
        <Routes>
          <Route
            path="/"
            element={<ProtectedRoute element={<div>Protected Content</div>} />}
          />
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </BrowserRouter>,
    );

    expect(screen.getByText("Login Page")).toBeInTheDocument();
    expect(screen.queryByText("Protected Content")).not.toBeInTheDocument();
  });
});
