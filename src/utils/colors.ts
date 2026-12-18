export const interpolateColor = {
    interpolate: (from: string, to: string, factor: number) => {
        const parseHex = (color: string) => {
            const normalized = color.trim().replace("#", "");
            const hex =
                normalized.length === 3
                    ? normalized
                        .split("")
                        .map((value) => value + value)
                        .join("")
                    : normalized;

            if (hex.length !== 6) {
                return [255, 255, 255] as const;
            }

            return [
                Number.parseInt(hex.slice(0, 2), 16),
                Number.parseInt(hex.slice(2, 4), 16),
                Number.parseInt(hex.slice(4, 6), 16),
            ] as const;
        };

        const [fromRed, fromGreen, fromBlue] = parseHex(from);
        const [toRed, toGreen, toBlue] = parseHex(to);
        const red = Math.round(fromRed + (toRed - fromRed) * factor);
        const green = Math.round(fromGreen + (toGreen - fromGreen) * factor);
        const blue = Math.round(fromBlue + (toBlue - fromBlue) * factor);
        const toHex = (value: number) => value.toString(16).padStart(2, "0");

        return `#${toHex(red)}${toHex(green)}${toHex(blue)}`;
    },
};

export const toRgba = (hex: string, alpha: number) => {
    const color = hex.trim();

    if (!color.startsWith("#")) {
        return `rgba(255, 255, 255, ${alpha})`;
    }

    const normalizedHex = color.slice(1);
    const parsedHex =
        normalizedHex.length === 3
            ? normalizedHex
                .split("")
                .map((value) => value + value)
                .join("")
            : normalizedHex;

    if (parsedHex.length !== 6) {
        return `rgba(255, 255, 255, ${alpha})`;
    }

    const red = Number.parseInt(parsedHex.slice(0, 2), 16);
    const green = Number.parseInt(parsedHex.slice(2, 4), 16);
    const blue = Number.parseInt(parsedHex.slice(4, 6), 16);

    if ([red, green, blue].some(Number.isNaN)) {
        return `rgba(255, 255, 255, ${alpha})`;
    }

    return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
};

export const accentRgba = (alpha: number, haloAccentColor: string) => {
    const hex = haloAccentColor.trim();

    if (!hex.startsWith("#")) {
        return `rgba(255, 255, 255, ${alpha})`;
    }

    return toRgba(hex, alpha);
};
export const ensureMinimumBrightness = (hex: string, minLightness: number = 60) => {
    const r = parseInt(hex.slice(1, 3), 16) / 255;
    const g = parseInt(hex.slice(3, 5), 16) / 255;
    const b = parseInt(hex.slice(5, 7), 16) / 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0,
        s = 0;
    const l = (max + min) / 2;

    if (max !== min) {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch (max) {
            case r:
                h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
                break;
            case g:
                h = ((b - r) / d + 2) / 6;
                break;
            case b:
                h = ((r - g) / d + 4) / 6;
                break;
        }
    }

    const newL = Math.max(l, minLightness / 100);

    const hue2rgb = (p: number, q: number, t: number) => {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
    };

    const q = newL < 0.5 ? newL * (1 + s) : newL + s - newL * s;
    const p = 2 * newL - q;
    const newR = Math.round(hue2rgb(p, q, h + 1 / 3) * 255);
    const newG = Math.round(hue2rgb(p, q, h) * 255);
    const newB = Math.round(hue2rgb(p, q, h - 1 / 3) * 255);

    return `#${((1 << 24) + (newR << 16) + (newG << 8) + newB).toString(16).slice(1)}`;
};

export const extractDominantColor = {
    extract: async (imageUrl: string) => {
        return new Promise<string | undefined | void>((resolve) => {
            const img = new Image();
            img.crossOrigin = "anonymous";
            img.onload = () => {
                const canvas = document.createElement("canvas");
                canvas.width = img.width;
                canvas.height = img.height;
                const ctx = canvas.getContext("2d");
                if (ctx) {
                    ctx.drawImage(img, 0, 0);
                    const imageData = ctx.getImageData(
                        0,
                        0,
                        canvas.width,
                        canvas.height,
                    );
                    const data = imageData.data;
                    let r = 0,
                        g = 0,
                        b = 0;
                    for (let i = 0; i < data.length; i += 4) {
                        r += data[i];
                        g += data[i + 1];
                        b += data[i + 2];
                    }
                    const pixelCount = data.length / 4;
                    r = Math.round(r / pixelCount);
                    g = Math.round(g / pixelCount);
                    b = Math.round(b / pixelCount);
                    let hex = `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
                    hex = ensureMinimumBrightness(hex);
                    resolve(hex);
                    return;
                }
                resolve(undefined);
            };
            img.src = imageUrl;
        });
    }
};

export const enlightenColor = {
    enlighten: (hex: string, percent: number) => {
        const num = parseInt(hex.replace("#", ""), 16);
        const amt = Math.round(2.55 * percent);

        const R = (num >> 16) + amt;
        const G = ((num >> 8) & 0x00ff) + amt;
        const B = (num & 0x0000ff) + amt;

        const newR = Math.max(0, Math.min(255, R));
        const newG = Math.max(0, Math.min(255, G));
        const newB = Math.max(0, Math.min(255, B));

        return `#${(0x1000000 + (newR << 16) + (newG << 8) + newB)
            .toString(16)
            .slice(1)
            .toUpperCase()}`;
    }
};