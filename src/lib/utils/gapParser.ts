export type CodeTemplateSegment =
	| {
			type: 'text';
			value: string;
	  }
	| {
			type: 'gap';
			/** 1-based gap index corresponding to answers[index - 1] */
			index: number;
			token: string;
	  };

export interface GapParseResult {
	segments: CodeTemplateSegment[];
	/** Gap indices in order of appearance (1-based) */
	gapIndices: number[];
	/** Any malformed {{gap_...}} tokens encountered */
	malformedTokens: string[];
}

const GAP_PREFIX = '{{gap_';
const GAP_SUFFIX = '}}';

function parsePositiveInt(raw: string): number | null {
	if (raw.length === 0) return null;
	for (let i = 0; i < raw.length; i += 1) {
		const code = raw.charCodeAt(i);
		if (code < 48 || code > 57) return null;
	}
	if (raw.startsWith('0')) return null;
	const parsed = Number(raw);
	return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : null;
}

/**
 * Canonical parser for `code_gap` templates using `{{gap_1}}`, `{{gap_2}}`, ... placeholders.
 */
export function parseCodeTemplate(codeTemplate: string): GapParseResult {
	const segments: CodeTemplateSegment[] = [];
	const gapIndices: number[] = [];
	const malformedTokens: string[] = [];

	let cursor = 0;
	while (cursor < codeTemplate.length) {
		const start = codeTemplate.indexOf(GAP_PREFIX, cursor);
		if (start === -1) {
			segments.push({ type: 'text', value: codeTemplate.slice(cursor) });
			break;
		}

		const end = codeTemplate.indexOf(GAP_SUFFIX, start + GAP_PREFIX.length);
		if (end === -1) {
			segments.push({ type: 'text', value: codeTemplate.slice(cursor) });
			malformedTokens.push(codeTemplate.slice(start));
			break;
		}

		if (start > cursor) {
			segments.push({ type: 'text', value: codeTemplate.slice(cursor, start) });
		}

		const token = codeTemplate.slice(start, end + GAP_SUFFIX.length);
		const rawIndex = codeTemplate.slice(start + GAP_PREFIX.length, end);
		const index = parsePositiveInt(rawIndex);

		if (index === null) {
			malformedTokens.push(token);
			segments.push({ type: 'text', value: token });
		} else {
			gapIndices.push(index);
			segments.push({ type: 'gap', index, token });
		}

		cursor = end + GAP_SUFFIX.length;
	}

	return { segments, gapIndices, malformedTokens };
}

/**
 * Validates that placeholders in `codeTemplate` strictly map 1..N to `answers.length`.
 * Returns a list of human-readable validation error messages (empty when valid).
 */
export function validateCodeTemplateGaps(codeTemplate: string, answerCount: number): string[] {
	const errors: string[] = [];
	const { gapIndices, malformedTokens } = parseCodeTemplate(codeTemplate);

	if (malformedTokens.length > 0) {
		errors.push(`Malformed gap placeholder(s): ${malformedTokens.join(', ')}`);
	}

	if (gapIndices.length === 0) {
		errors.push('codeTemplate must contain at least one {{gap_1}} placeholder.');
		return errors;
	}

	const seen = new Set<number>();
	const duplicates = new Set<number>();
	for (const index of gapIndices) {
		if (seen.has(index)) {
			duplicates.add(index);
		}
		seen.add(index);
	}

	if (duplicates.size > 0) {
		const list = [...duplicates].sort((a, b) => a - b).map((n) => `{{gap_${n}}}`);
		errors.push(`Duplicate gap placeholder(s): ${list.join(', ')}`);
	}

	const outOfRange = [...seen].filter((n) => n < 1 || n > answerCount).sort((a, b) => a - b);
	if (outOfRange.length > 0) {
		const list = outOfRange.map((n) => `{{gap_${n}}}`);
		errors.push(
			`Gap placeholder(s) out of range for ${answerCount} answer(s): ${list.join(', ')}`
		);
	}

	const missing: number[] = [];
	for (let i = 1; i <= answerCount; i += 1) {
		if (!seen.has(i)) {
			missing.push(i);
		}
	}
	if (missing.length > 0) {
		const list = missing.map((n) => `{{gap_${n}}}`);
		errors.push(`Missing gap placeholder(s) for provided answers: ${list.join(', ')}`);
	}

	return errors;
}
