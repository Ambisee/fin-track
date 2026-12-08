import random from "random"

type Vec3 = [number, number, number]

type Hex = string
type RGB = Vec3
type Lab = Vec3

interface ColorGeneratorOptions {
	rngSeed?: number
	background?: string
	minBackgroundContrast?: number
	minDeltaE?: number
	maxAttempts?: number
}

class ColorHelper {
	/**
	 * Creates a color generator for pie chart slices. Each call returns a random
	 * color that differs from every color the generator has already returned and
	 * has adequate contrast against the background.
	 *
	 * Checks applied to each candidate:
	 *  - Background contrast: WCAG contrast ratio against the background
	 *    (default 3:1, the WCAG 1.4.11 threshold for graphical objects).
	 *  - Slice separation: CIE Lab ΔE (CIE76) from every previous color
	 *    (default 30, a clearly visible difference).
	 *
	 * If no candidate passes within maxAttempts, the candidate that is farthest
	 * from the existing colors is returned, so the function always produces a color.
	 */
	static createColorGenerator(options: ColorGeneratorOptions = {}) {
		const {
			rngSeed = 42,
			background = "#ffffff",
			minBackgroundContrast = 3,
			minDeltaE = 30,
			maxAttempts = 500
		} = options

		random.use(rngSeed)

		const bgRgb = this.hexToRgb(background)
		const bgLum = this.relativeLuminance(bgRgb)
		const used: { hex: Hex; rgb: RGB; lab: Lab }[] = [] // { hex, rgb, lab } for every color returned so far

		return function nextPieColor() {
			let fallback = null
			let fallbackDist = -Infinity

			const minNum = 0
			const maxNum = 1
			for (let i = 0; i < maxAttempts; i++) {
				// Random HSL candidate; saturation and lightness kept in a pleasant band.
				const h = random.float(minNum, maxNum) * 360
				const s = 0.55 + random.float(minNum, maxNum) * 0.35
				const l = 0.3 + random.float(minNum, maxNum) * 0.35
				const rgb = ColorHelper.hslToRgb(h, s, l)

				// Reject candidates that are too close to the background.
				if (
					ColorHelper.contrastRatio(ColorHelper.relativeLuminance(rgb), bgLum) <
					minBackgroundContrast
				) {
					continue
				}

				const lab = ColorHelper.rgbToLab(rgb)

				// Distance to the nearest previously generated color.
				let minDist = Infinity
				for (const prev of used) {
					minDist = Math.min(minDist, ColorHelper.deltaE76(lab, prev.lab))
				}

				const color = { hex: ColorHelper.rgbToHex(rgb), rgb, lab }

				if (minDist >= minDeltaE) {
					used.push(color)
					return color.hex
				}

				if (minDist > fallbackDist) {
					fallbackDist = minDist
					fallback = color
				}
			}

			// No candidate met the thresholds: use the most distinct one found.
			if (fallback) {
				used.push(fallback)
				return fallback.hex
			}

			// Extremely unlikely: every candidate failed the background check.
			// Return a plain dark color so the slice is still visible.
			const color = {
				hex: "#333333",
				rgb: [51, 51, 51] as RGB,
				lab: ColorHelper.rgbToLab([51, 51, 51])
			} as const
			used.push(color)
			return color.hex
		}
	}

	static hexToRgb(hex: string): Vec3 {
		const n = parseInt(hex.replace("#", ""), 16)
		return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
	}

	static rgbToHex([r, g, b]: Vec3): string {
		return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")
	}

	static hslToRgb(h: number, s: number, l: number): Vec3 {
		const c = (1 - Math.abs(2 * l - 1)) * s
		const hp = h / 60
		const x = c * (1 - Math.abs((hp % 2) - 1))
		let r = 0,
			g = 0,
			b = 0

		if (hp < 1) [r, g, b] = [c, x, 0]
		else if (hp < 2) [r, g, b] = [x, c, 0]
		else if (hp < 3) [r, g, b] = [0, c, x]
		else if (hp < 4) [r, g, b] = [0, x, c]
		else if (hp < 5) [r, g, b] = [x, 0, c]
		else [r, g, b] = [c, 0, x]

		const m = l - c / 2
		const arr = [r + m, g + m, b + m]

		return arr.map((v) => Math.round(v * 255)) as Vec3
	}

	static linearize(v: number): number {
		v /= 255
		return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
	}

	// WCAG relative luminance
	static relativeLuminance([r, g, b]: Vec3): number {
		return (
			0.2126 * this.linearize(r) +
			0.7152 * this.linearize(g) +
			0.0722 * this.linearize(b)
		)
	}

	// WCAG contrast ratio between two luminances (range 1 to 21)
	static contrastRatio(l1: number, l2: number): number {
		const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1]
		return (hi + 0.05) / (lo + 0.05)
	}

	// sRGB -> CIE Lab (D65)
	static rgbToLab(rgb: Vec3): Vec3 {
		const [r, g, b] = rgb.map(this.linearize)
		const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047
		const y = 0.2126 * r + 0.7152 * g + 0.0722 * b
		const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883

		const f = (t: number) =>
			t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116
		const fx = f(x),
			fy = f(y),
			fz = f(z)

		return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)]
	}

	// Perceptual color difference (CIE76)
	static deltaE76(a: Vec3, b: Vec3): number {
		return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
	}
}

export { ColorHelper }
