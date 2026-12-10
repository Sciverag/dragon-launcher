import { describe, it, expect } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider, ThemeContext } from "./userContext";
import { useContext, type ContextType } from "react";

describe("ThemeContext", () => {
  it("provides default theme context values", () => {
    const contextValue: { value?: ContextType<typeof ThemeContext> } = {};

    function TestComponent() {
      contextValue.value = useContext(ThemeContext);
      return null;
    }

    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>,
    );

    expect(contextValue.value).toBeDefined();
    expect(contextValue.value?.background).toBe("");
    expect(contextValue.value?.logo).toBe("");
    expect(contextValue.value?.icon).toBe("");
    expect(contextValue.value?.cancelAnimation).toBe(false);
    expect(contextValue.value?.setBackground("")).toBeUndefined();
    expect(contextValue.value?.setLogo("")).toBeUndefined();
    expect(contextValue.value?.setIcon("")).toBeUndefined();
    expect(contextValue.value?.setCancelAnimation(false)).toBeUndefined();
  });

  it("allows setting background", async () => {
    let contextValue: ContextType<typeof ThemeContext> | undefined;

    function TestComponent() {
      contextValue = useContext(ThemeContext);

      return (
        <button onClick={() => contextValue?.setBackground("new-bg.jpg")}>
          Set Background
        </button>
      );
    }

    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>,
    );

    const button = screen.getByText("Set Background");
    fireEvent.click(button);

    await waitFor(() => {
      expect(contextValue?.background).toBe("new-bg.jpg");
    });
  });

  it("allows setting logo", async () => {
    let contextValue: ContextType<typeof ThemeContext> | undefined;

    function TestComponent() {
      contextValue = useContext(ThemeContext);

      return (
        <button onClick={() => contextValue?.setLogo("new-logo.png")}>
          Set Logo
        </button>
      );
    }

    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>,
    );

    const button = screen.getByText("Set Logo");
    fireEvent.click(button);

    await waitFor(() => {
      expect(contextValue?.logo).toBe("new-logo.png");
    });
  });

  it("allows setting icon", async () => {
    let contextValue: ContextType<typeof ThemeContext> | undefined;

    function TestComponent() {
      contextValue = useContext(ThemeContext);

      return (
        <button onClick={() => contextValue?.setIcon("new-icon.png")}>
          Set Icon
        </button>
      );
    }

    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>,
    );

    const button = screen.getByText("Set Icon");
    fireEvent.click(button);

    await waitFor(() => {
      expect(contextValue?.icon).toBe("new-icon.png");
    });
  });

  it("allows setting cancelAnimation", async () => {
    let contextValue: ContextType<typeof ThemeContext> | undefined;

    function TestComponent() {
      contextValue = useContext(ThemeContext);

      return (
        <button onClick={() => contextValue?.setCancelAnimation(true)}>
          Cancel Animation
        </button>
      );
    }

    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>,
    );

    const button = screen.getByText("Cancel Animation");
    fireEvent.click(button);

    await waitFor(() => {
      expect(contextValue?.cancelAnimation).toBe(true);
    });
  });

  it("allows setting multiple values", async () => {
    let contextValue: ContextType<typeof ThemeContext> | undefined;

    function TestComponent() {
      contextValue = useContext(ThemeContext);

      return (
        <div>
          <button
            onClick={() => {
              contextValue?.setBackground("bg.jpg");
              contextValue?.setLogo("logo.png");
              contextValue?.setIcon("icon.png");
            }}
          >
            Set All
          </button>
        </div>
      );
    }

    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>,
    );

    const button = screen.getByText("Set All");
    fireEvent.click(button);

    await waitFor(() => {
      expect(contextValue?.background).toBe("bg.jpg");
      expect(contextValue?.logo).toBe("logo.png");
      expect(contextValue?.icon).toBe("icon.png");
    });
  });

  it("renders children correctly", () => {
    render(
      <ThemeProvider>
        <div data-testid="child-element">Test Child</div>
      </ThemeProvider>,
    );

    expect(screen.getByTestId("child-element")).toBeInTheDocument();
    expect(screen.getByText("Test Child")).toBeInTheDocument();
  });

  it("provides context to multiple consumers", async () => {
    let context1: ContextType<typeof ThemeContext> | undefined;
    let context2: ContextType<typeof ThemeContext> | undefined;

    function Consumer1() {
      context1 = useContext(ThemeContext);
      return <div>Consumer 1</div>;
    }

    function Consumer2() {
      context2 = useContext(ThemeContext);
      return <div>Consumer 2</div>;
    }

    render(
      <ThemeProvider>
        <Consumer1 />
        <Consumer2 />
      </ThemeProvider>,
    );

    expect(context1).toBeDefined();
    expect(context2).toBeDefined();
  });

  it("maintains state across re-renders", async () => {
    let contextValue: ContextType<typeof ThemeContext> | undefined;
    let renderCount = 0;

    function TestComponent() {
      contextValue = useContext(ThemeContext);
      renderCount++;

      return (
        <div>
          <div data-testid="render-count">{renderCount}</div>
          <button onClick={() => contextValue?.setBackground("new-bg.jpg")}>
            Update
          </button>
        </div>
      );
    }

    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>,
    );

    const button = screen.getByText("Update");
    fireEvent.click(button);

    await waitFor(() => {
      expect(contextValue?.background).toBe("new-bg.jpg");
    });
  });

  it("provides setter functions that work independently", async () => {
    let contextValue: ContextType<typeof ThemeContext> | undefined;

    function TestComponent() {
      contextValue = useContext(ThemeContext);

      return (
        <div>
          <button onClick={() => contextValue?.setBackground("bg1.jpg")}>
            Set Background
          </button>
          <button onClick={() => contextValue?.setLogo("logo1.png")}>
            Set Logo
          </button>
        </div>
      );
    }

    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>,
    );

    const bgButton = screen.getByText("Set Background");
    fireEvent.click(bgButton);

    await waitFor(() => {
      expect(contextValue?.background).toBe("bg1.jpg");
      expect(contextValue?.logo).toBe("");
    });

    const logoButton = screen.getByText("Set Logo");
    fireEvent.click(logoButton);

    await waitFor(() => {
      expect(contextValue?.background).toBe("bg1.jpg");
      expect(contextValue?.logo).toBe("logo1.png");
    });
  });

  it("uses default no-op setters when context is not provided by ThemeProvider", () => {
    const contextValue: { value?: ContextType<typeof ThemeContext> } = {};

    function TestComponent() {
      contextValue.value = useContext(ThemeContext);
      return null;
    }

    render(<TestComponent />);

    expect(contextValue.value?.setCancelAnimation(true)).toBeUndefined();
    expect(contextValue.value?.setBackground("bg.jpg")).toBeUndefined();
    expect(contextValue.value?.setLogo("logo.png")).toBeUndefined();
    expect(contextValue.value?.setIcon("icon.png")).toBeUndefined();
  });
});
