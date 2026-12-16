import { COLOR_NAMES } from './utils';
import { setColors, resetColors } from './helpers';

const LIGHT_TEXT = '#eeeeee';
const DARK_TEXT = '#111111';

const MIN_ACCENT_TO_BG_CONTRAST = 3;
const MIN_ACCENT_TO_CELL_DISTANCE = 0.13;
const MIN_DISTANCE_BETWEEN_ACCENTS = 0.2;

const MIN_HUE_SHIFT_BETWEEN_ACCENTS = 110;
const MAX_HUE_SHIFT_BETWEEN_ACCENTS = 250;

const random = (min, max) => min + Math.random() * (max - min);

function oklchToOklab({l, c, h}) {
	const hueRadians = h * Math.PI / 180;
	return {l, a: c * Math.cos(hueRadians), b: c * Math.sin(hueRadians)};
}

function oklchToLinearRgb(color) {
	const {l, a, b} = oklchToOklab(color);

	const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const S = (l - 0.0894841775 * a - 1.2914855480 * b) ** 3;

	return [
		4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
		-1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
		-0.0041960863 * L - 0.7034186147 * M + 1.7076147010 * S,
	];
}

function reduceChromaToFitRgb({l, c, h}) {
	while (c > 0 && oklchToLinearRgb({l, c, h}).some(v => v < 0 || v > 1)) {
		c = Math.max(0, c - 0.005);
	}
	return {l, c, h};
}

function toHex(color) {
	return '#' + oklchToLinearRgb(color).map(v => {
		v = Math.min(Math.max(v, 0), 1);
		v = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
		return Math.round(v * 255).toString(16).padStart(2, '0');
	}).join('');
}

function luminance(hex) {
	const [r, g, b] = [1, 3, 5].map(i => {
		const v = parseInt(hex.substr(i, 2), 16) / 255;
		return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(hex1, hex2) {
	const [dark, light] = [luminance(hex1), luminance(hex2)].sort((a, b) => a - b);
	return (light + 0.05) / (dark + 0.05);
}

function textColorOn(hex) {
	return contrast(hex, LIGHT_TEXT) > contrast(hex, DARK_TEXT) ? 'var(--light-text-color)' : 'var(--dark-text-color)';
}

function distance(color1, color2) {
	const [lab1, lab2] = [color1, color2].map(oklchToOklab);
	return Math.hypot(lab1.l - lab2.l, lab1.a - lab2.a, lab1.b - lab2.b);
}

function withShadesTowardsMidLightness({l, c, h}, steps) {
	const sign = l < 0.6 ? 1 : -1;
	return [0, ...steps].map(step => reduceChromaToFitRgb({l: l + sign * step, c, h}));
}

function randomPalette() {
	const isDark = Math.random() < 0.5;
	const primaryHue = random(0, 360);
	const secondaryHue = primaryHue + random(MIN_HUE_SHIFT_BETWEEN_ACCENTS, MAX_HUE_SHIFT_BETWEEN_ACCENTS);
	const accent = h => reduceChromaToFitRgb({
		l: isDark ? random(0.68, 0.84) : random(0.48, 0.66),
		c: random(0.13, 0.22),
		h,
	});

	return {
		primary: withShadesTowardsMidLightness(accent(primaryHue), [0.1, 0.22]),
		secondary: withShadesTowardsMidLightness(accent(secondaryHue), [0.1, 0.22]),
		bg: withShadesTowardsMidLightness({
			l: isDark ? random(0.2, 0.27) : random(0.95, 0.98),
			c: random(0.008, 0.03),
			h: Math.random() < 0.5 ? primaryHue : secondaryHue,
		}, isDark ? [0.12, 0.27] : [0.11, 0.3]),
	};
}

function isReadable({primary: [primary], secondary: [secondary], bg: [bg, ...cells]}) {
	return distance(primary, secondary) >= MIN_DISTANCE_BETWEEN_ACCENTS
		&& [primary, secondary].every(accent => contrast(toHex(accent), toHex(bg)) >= MIN_ACCENT_TO_BG_CONTRAST
			&& cells.every(cell => distance(accent, cell) >= MIN_ACCENT_TO_CELL_DISTANCE));
}

function generateReadablePalette() {
	let palette = randomPalette();
	while (!isReadable(palette)) {
		palette = randomPalette();
	}
	return palette;
}

function generateColorsWithTextColors() {
	const {primary, secondary, bg} = generateReadablePalette();

	return [...primary, ...secondary, ...bg].map(toHex).reduce((colors, hex) => colors.concat(
		hex, textColorOn(hex)
	), []);
}

export function applyRandomTheme() {
	const colors = generateColorsWithTextColors();

	setColors({root: document.documentElement, colors: colors, variables: COLOR_NAMES});
	window.localStorage.setItem('colors', JSON.stringify(colors));
	window.localStorage.setItem('color_names', JSON.stringify(COLOR_NAMES));
}

export function applyDefaultTheme() {
	resetColors({root: document.documentElement, variables: COLOR_NAMES});
	window.localStorage.removeItem('colors');
	window.localStorage.removeItem('color_names');
}
