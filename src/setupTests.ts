/* eslint-disable @typescript-eslint/no-explicit-any */
import '@testing-library/jest-dom';
import { vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => {
    return {
        invoke: vi.fn().mockImplementation(async (cmd: string, args?: any) => {
            if (cmd === 'greet') {
                return `Hola ${args?.name || 'Usuario'}, ¡saludos desde el mock de Rust!`;
            }

            return null;
        }),
    };
});

vi.mock('@tauri-apps/plugin-log', () => ({
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
}));

globalThis.IntersectionObserver = class IntersectionObserver {
    callback: IntersectionObserverCallback;

    constructor(callback: IntersectionObserverCallback) {
        this.callback = callback;
    }
    observe() { return null; }
    disconnect() { return null; }
    unobserve() { return null; }
} as any;

// Mock scrollTo, scrollIntoView, and focus for HTMLElement
HTMLElement.prototype.scrollTo = vi.fn();
HTMLElement.prototype.scrollIntoView = vi.fn();
HTMLElement.prototype.focus = vi.fn();

HTMLCanvasElement.prototype.getContext = vi.fn((contextId: string) => {
    if (contextId !== '2d') {
        return null;
    }

    return {
        drawImage: vi.fn(),
        getImageData: vi.fn(
            (_x: number, _y: number, width: number, height: number) => ({
                data: new Uint8ClampedArray(width * height * 4),
            }),
        ),
        filter: '',
    } as unknown as CanvasRenderingContext2D;
}) as unknown as typeof HTMLCanvasElement.prototype.getContext;

HTMLCanvasElement.prototype.toDataURL = vi.fn(
    () => 'data:image/png;base64,test',
) as unknown as typeof HTMLCanvasElement.prototype.toDataURL;
