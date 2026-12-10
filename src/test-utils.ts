import { createElement, type ComponentProps, type ReactElement, type ReactNode } from 'react';
import { render, type RenderOptions } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { ThemeContext } from './userContext';

type ThemeContextValue = ComponentProps<typeof ThemeContext.Provider>['value'];

interface CustomRenderOptions extends Omit<RenderOptions, 'wrapper'> {
  initialTheme?: ThemeContextValue;
}

const defaultThemeContext = {
  background: '',
  logo: '',
  icon: '',
  cancelAnimation: false,
  setCancelAnimation: () => { },
  setBackground: () => { },
  setLogo: () => { },
  setIcon: () => { },
};

export function renderWithProviders(
  ui: ReactElement,
  {
    initialTheme = defaultThemeContext,
    ...renderOptions
  }: CustomRenderOptions = {}
) {
  function Wrapper({ children }: { children: ReactNode }) {
    return createElement(
      BrowserRouter,
      null,
      createElement(ThemeContext.Provider, { value: initialTheme }, children)
    );
  }

  return render(ui, { wrapper: Wrapper, ...renderOptions });
}

export * from '@testing-library/react';
export { renderWithProviders as render };
