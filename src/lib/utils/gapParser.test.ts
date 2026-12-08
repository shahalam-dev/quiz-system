import { describe, expect, it } from 'vitest';
import { parseCodeTemplate, validateCodeTemplateGaps } from './gapParser';

describe('parseCodeTemplate', () => {
	it('parses text and ordered gap segments', () => {
		const result = parseCodeTemplate('const {{gap_1}} = await fetch({{gap_2}});');

		expect(result.malformedTokens).toEqual([]);
		expect(result.gapIndices).toEqual([1, 2]);
		expect(result.segments).toEqual([
			{ type: 'text', value: 'const ' },
			{ type: 'gap', index: 1, token: '{{gap_1}}' },
			{ type: 'text', value: ' = await fetch(' },
			{ type: 'gap', index: 2, token: '{{gap_2}}' },
			{ type: 'text', value: ');' }
		]);
	});

	it('flags malformed gap placeholders such as gap_0 or unclosed braces', () => {
		const result = parseCodeTemplate('let a = {{gap_0}}; let b = {{gap_foo}};');
		expect(result.gapIndices).toEqual([]);
		expect(result.malformedTokens).toEqual(['{{gap_0}}', '{{gap_foo}}']);
	});

	it('flags unclosed gap tokens', () => {
		const result = parseCodeTemplate('const x = {{gap_1');
		expect(result.gapIndices).toEqual([]);
		expect(result.malformedTokens).toEqual(['{{gap_1']);
	});
});

describe('validateCodeTemplateGaps', () => {
	it('accepts valid 1..N gaps matching answer count', () => {
		expect(validateCodeTemplateGaps('db.{{gap_1}}().from({{gap_2}})', 2)).toEqual([]);
	});

	it('rejects missing gap placeholders for provided answers', () => {
		const errors = validateCodeTemplateGaps('db.{{gap_1}}()', 2);
		expect(errors).toContain('Missing gap placeholder(s) for provided answers: {{gap_2}}');
	});

	it('rejects out-of-range gap placeholders', () => {
		const errors = validateCodeTemplateGaps('db.{{gap_1}}().{{gap_3}}()', 2);
		expect(errors).toContain('Gap placeholder(s) out of range for 2 answer(s): {{gap_3}}');
	});

	it('rejects duplicate gap placeholders', () => {
		const errors = validateCodeTemplateGaps('{{gap_1}} + {{gap_1}}', 1);
		expect(errors).toContain('Duplicate gap placeholder(s): {{gap_1}}');
	});

	it('rejects templates with no gaps', () => {
		const errors = validateCodeTemplateGaps('const x = 1;', 1);
		expect(errors).toContain('codeTemplate must contain at least one {{gap_1}} placeholder.');
	});
});
