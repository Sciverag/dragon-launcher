import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React from 'react';
import { screen } from '@testing-library/react';
import { createElement } from 'react';
import { renderWithProviders } from './test-utils';
import { ThemeContext } from './userContext';

vi.mock('react-router-dom', () => ({
  BrowserRouter: ({ children }: { children: React.ReactNode }) => children,
}));

describe('test-utils', () => {
  describe('renderWithProviders', () => {
    beforeEach(() => {
      vi.clearAllMocks();
    });

    afterEach(() => {
      vi.clearAllMocks();
    });

    it('should render component with default providers', () => {
      const TestComponent = () =>
        createElement('div', { 'data-testid': 'test-component' }, 'Test Content');

      renderWithProviders(createElement(TestComponent));

      expect(screen.getByTestId('test-component')).toBeInTheDocument();
      expect(screen.getByText('Test Content')).toBeInTheDocument();
    });

    it('should render component with BrowserRouter', () => {
      const TestComponent = () =>
        createElement('div', { 'data-testid': 'router-test' }, 'Router Test');

      renderWithProviders(createElement(TestComponent));

      expect(screen.getByTestId('router-test')).toBeInTheDocument();
    });

    it('should render component with ThemeProvider', () => {
      const TestComponent = () =>
        createElement('div', { 'data-testid': 'theme-test' }, 'Theme Test');

      renderWithProviders(createElement(TestComponent));

      expect(screen.getByTestId('theme-test')).toBeInTheDocument();
    });

    it('should use default theme context values', () => {
      let contextValue = undefined as React.ContextType<typeof ThemeContext> | undefined;

      const TestComponent = () => {
        contextValue = React.useContext(ThemeContext);
        return createElement('div', { 'data-testid': 'context-test' }, 'Context Test');
      };

      renderWithProviders(createElement(TestComponent));

      expect(contextValue).toBeDefined();
      expect(contextValue?.background).toBe('');
      expect(contextValue?.logo).toBe('');
      expect(contextValue?.icon).toBe('');
      expect(contextValue?.cancelAnimation).toBe(false);
    });

    it('should accept custom initial theme', () => {
      let contextValue = undefined as React.ContextType<typeof ThemeContext> | undefined;

      const TestComponent = () => {
        contextValue = React.useContext(ThemeContext);
        return createElement('div', { 'data-testid': 'custom-theme' }, 'Custom Theme');
      };

      const customTheme = {
        background: 'custom-bg.jpg',
        logo: 'custom-logo.png',
        icon: 'custom-icon.png',
        cancelAnimation: true,
        setCancelAnimation: vi.fn(),
        setBackground: vi.fn(),
        setLogo: vi.fn(),
        setIcon: vi.fn(),
      };

      renderWithProviders(createElement(TestComponent), {
        initialTheme: customTheme,
      });

      expect(contextValue?.background).toBe('custom-bg.jpg');
      expect(contextValue?.logo).toBe('custom-logo.png');
      expect(contextValue?.icon).toBe('custom-icon.png');
      expect(contextValue?.cancelAnimation).toBe(true);
    });

    it('should render multiple elements', () => {
      const TestComponent = () =>
        createElement('div', null, [
          createElement('div', { key: '1', 'data-testid': 'element-1' }, 'Element 1'),
          createElement('div', { key: '2', 'data-testid': 'element-2' }, 'Element 2'),
          createElement('div', { key: '3', 'data-testid': 'element-3' }, 'Element 3'),
        ]);

      renderWithProviders(createElement(TestComponent));

      expect(screen.getByTestId('element-1')).toBeInTheDocument();
      expect(screen.getByTestId('element-2')).toBeInTheDocument();
      expect(screen.getByTestId('element-3')).toBeInTheDocument();
    });

    it('should render fragment children', () => {
      const TestComponent = () =>
        createElement(React.Fragment, null, [
          createElement('div', { key: '1', 'data-testid': 'fragment-child-1' }, 'Fragment Child 1'),
          createElement('div', { key: '2', 'data-testid': 'fragment-child-2' }, 'Fragment Child 2'),
        ]);

      renderWithProviders(createElement(TestComponent));

      expect(screen.getByTestId('fragment-child-1')).toBeInTheDocument();
      expect(screen.getByTestId('fragment-child-2')).toBeInTheDocument();
    });

    it('should pass through render options', () => {
      const TestComponent = () =>
        createElement('div', { 'data-testid': 'render-options-test' }, 'Render Options Test');

      const { container } = renderWithProviders(createElement(TestComponent), {
        initialTheme: {
          background: '',
          logo: '',
          icon: '',
          cancelAnimation: false,
          setCancelAnimation: vi.fn(),
          setBackground: vi.fn(),
          setLogo: vi.fn(),
          setIcon: vi.fn(),
        },
      });

      expect(container).toBeDefined();
      expect(screen.getByTestId('render-options-test')).toBeInTheDocument();
    });

    it('should render nested components with context access', () => {
      const ChildComponent = () =>
        createElement('div', { 'data-testid': 'child-component' }, 'Child Component');

      const TestComponent = () =>
        createElement('div', null, createElement(ChildComponent));

      renderWithProviders(createElement(TestComponent));

      expect(screen.getByTestId('child-component')).toBeInTheDocument();
    });

    it('should handle partial theme customization', () => {
      let contextValue = undefined as React.ContextType<typeof ThemeContext> | undefined;

      const TestComponent = () => {
        contextValue = React.useContext(ThemeContext);
        return createElement('div', { 'data-testid': 'partial-theme' }, 'Partial Theme');
      };

      const partialTheme = {
        background: 'partial-bg.jpg',
        logo: 'partial-logo.png',
        icon: 'partial-icon.png',
        cancelAnimation: false,
        setCancelAnimation: vi.fn(),
        setBackground: vi.fn(),
        setLogo: vi.fn(),
        setIcon: vi.fn(),
      };

      renderWithProviders(createElement(TestComponent), {
        initialTheme: partialTheme,
      });

      expect(contextValue?.background).toBe('partial-bg.jpg');
      expect(contextValue?.logo).toBe('partial-logo.png');
      expect(contextValue?.icon).toBe('partial-icon.png');
      expect(contextValue?.cancelAnimation).toBe(false);
    });
  });
});
