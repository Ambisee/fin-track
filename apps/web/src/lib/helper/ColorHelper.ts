import random from "random"

type Vec3 = [number, number, number]

type Hex = string
type RGB = Vec3
type Lab = Vec3

interface ColorGeneratorOptions {
	rngSeed?: number
	minDeltaE?: number
	maxAttempts?: number
	baseColors?: Hex[]
}

const DEFAULT_BASE_COLORS: Hex[] = [
	"#F54900",
	"#009689",
	"#104E64",
	"#FFB900",
	"#FE9A00",
	"#7C3BED",
	"#D926A9",
	"#16A249",
	"#0A85C2",
	"#E86E30"
]

class ColorHelper {
	/**
	 * Creates a color generator for pie chart slices. Each call returns a color
	 * that differs from every color the generator has already returned.
	 *
	 * Order: the base colors are returned first, in the order given. Once they
	 * are used up, each call returns an interpolated color. If no base colors are
	 * given, the defaults are used. Base colors are returned as provided and are
	 * not checked against minDeltaE.
	 *
	 * Hue: interpolated candidate hues fall between the hues of the base colors
	 * (along the shorter arc of the color wheel). Achromatic base colors (greys)
	 * have no hue and are ignored. If no base color has a hue, hues are fully
	 * random. Saturation is always at maximum (1). Lightness is random within a
	 * pleasant band.
	 *
	 * Slice separation: CIE Lab ΔE (CIE76) from every previous color must be at
	 * least minDeltaE (default 30, a clearly visible difference).
	 *
	 * If no candidate passes within maxAttempts, the candidate that is farthest
	 * from the existing colors is returned, so the function always produces a color.
	 */
	static createColorGenerator(options: ColorGeneratorOptions = {}) {
		const {
			rngSeed = 0,
			minDeltaE = 30,
			maxAttempts = 500,
			baseColors = DEFAULT_BASE_COLORS
		} = options

		random.use(rngSeed)

		const used: { hex: Hex; rgb: RGB; lab: Lab }[] = [] // { hex, rgb, lab } for every color returned so far

		// Chromatic base colors, in the order they will be returned.
		const chromaticBase = baseColors.filter(
			(hex) => this.rgbToHue(this.hexToRgb(hex)) !== null
		)
		let nextBase = 0

		// Hue anchors from the chromatic base colors.
		const anchors = chromaticBase.map(
			(hex) => this.rgbToHue(this.hexToRgb(hex)) as number
		)

		const pickHue = (): number => {
			if (anchors.length === 0) {
				return random.float(0, 1) * 360
			}
			if (anchors.length === 1) {
				return anchors[0]
			}
			// Pick a segment between consecutive anchors (wrapping around) and a point along it.
			const seg = Math.min(
				anchors.length - 1,
				Math.floor(random.float(0, 1) * anchors.length)
			)
			const t = random.float(0, 1)
			return this.lerpHue(anchors[seg], anchors[(seg + 1) % anchors.length], t)
		}

		return function nextPieColor() {
			// Return the base colors first, in order.
			if (nextBase < chromaticBase.length) {
				const hex = chromaticBase[nextBase++]
				const rgb = ColorHelper.hexToRgb(hex)
				used.push({ hex, rgb, lab: ColorHelper.rgbToLab(rgb) })
				return hex
			}

			// Then interpolated colors.
			let fallback: { hex: Hex; rgb: RGB; lab: Lab } | null = null
			let fallbackDist = -Infinity

			for (let i = 0; i < maxAttempts; i++) {
				// Random HSL candidate: hue from base colors (or random), saturation at max,
				// lightness kept in a pleasant band.
				const h = pickHue()
				const s = 1
				const l = 0.3 + random.float(0, 1) * 0.35
				const rgb = ColorHelper.hslToRgb(h, s, l)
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

			// No candidate met the threshold: use the most distinct one found.
			if (fallback) {
				used.push(fallback)
				return fallback.hex
			}

			// Only reached if maxAttempts is 0: return a plain grey so the slice is visible.
			const color = {
				hex: "#333333",
				rgb: [51, 51, 51] as RGB,
				lab: ColorHelper.rgbToLab([51, 51, 51])
			}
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

	// Hue in degrees [0, 360), or null for achromatic colors (no hue)
	static rgbToHue([r, g, b]: Vec3): number | null {
		const rn = r / 255,
			gn = g / 255,
			bn = b / 255
		const max = Math.max(rn, gn, bn),
			min = Math.min(rn, gn, bn)
		const d = max - min
		if (d === 0) return null

		let h: number
		if (max === rn) h = ((gn - bn) / d) % 6
		else if (max === gn) h = (bn - rn) / d + 2
		else h = (rn - gn) / d + 4

		return (h * 60 + 360) % 360
	}

	// Interpolate between hue a and hue b along the shorter arc, t in [0, 1]
	static lerpHue(a: number, b: number, t: number): number {
		let diff = b - a
		if (diff > 180) diff -= 360
		if (diff < -180) diff += 360
		return (a + diff * t + 360) % 360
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
