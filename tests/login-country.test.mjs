import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Buffer } from 'node:buffer';
import ts from 'typescript';

// The real module, transpiled as it stands: which country the phone prefix
// starts on, and what the username field shows after a failed attempt.
const source = readFileSync(new URL('../src/login/loginCountry.ts', import.meta.url), 'utf8');
const javascript = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 }
}).outputText;
const { initialLoginCountry, shownLoginUsername, LOGIN_COUNTRIES } = await import(
    'data:text/javascript;base64,' + Buffer.from(javascript).toString('base64')
);

test('the country picked last time wins over everything else', () => {
    assert.equal(initialLoginCountry({ stored: 'is', timeZone: 'Europe/Oslo', languages: ['nb-NO'] }), 'is');
    assert.equal(initialLoginCountry({ stored: 'IS' }), 'is');
});

test('a stored value outside the picker is ignored', () => {
    assert.equal(initialLoginCountry({ stored: 'us', timeZone: 'Europe/Stockholm' }), 'se');
    assert.equal(initialLoginCountry({ stored: '__proto__' }), 'no');
});

test('a first visit starts on the country the device is in', () => {
    assert.equal(initialLoginCountry({ timeZone: 'Atlantic/Reykjavik', languages: ['en-US'] }), 'is');
    assert.equal(initialLoginCountry({ timeZone: 'Europe/Helsinki', languages: ['sv-SE'] }), 'fi');
});

test('an unknown time zone falls back to the language of the browser', () => {
    assert.equal(initialLoginCountry({ timeZone: 'Europe/Madrid', languages: ['en-US', 'is'] }), 'is');
    assert.equal(initialLoginCountry({ timeZone: 'Europe/Madrid', languages: ['en-GB'] }), 'gb');
    assert.equal(initialLoginCountry({ timeZone: null, languages: ['sv-Latn-SE'] }), 'se');
    assert.equal(initialLoginCountry({ timeZone: null, languages: ['sv-FI'] }), 'fi');
});

test('nothing to go by is Norway, as before', () => {
    assert.equal(initialLoginCountry({}), 'no');
    assert.equal(initialLoginCountry({ timeZone: 'America/New_York', languages: ['en-US'] }), 'no');
});

test('a number comes back without the prefix it was sent with', () => {
    assert.equal(shownLoginUsername('3545550100', 'is'), '5550100');
    assert.equal(shownLoginUsername('4790000000', 'no'), '90000000');
});

test('a number that does not carry the prefix of the country is shown whole', () => {
    assert.equal(shownLoginUsername('3545550100', 'no'), '3545550100');
    assert.equal(shownLoginUsername('47', 'no'), '47');
});

test('an e-mail address or a username is shown as it was typed', () => {
    assert.equal(shownLoginUsername('fixture@example.invalid', 'no'), 'fixture@example.invalid');
    assert.equal(shownLoginUsername('47abc', 'no'), '47abc');
    assert.equal(shownLoginUsername(undefined, 'no'), '');
    assert.equal(shownLoginUsername('', 'is'), '');
});

test('every country in the picker has a prefix of digits', () => {
    for (const [iso, prefix] of Object.entries(LOGIN_COUNTRIES)) {
        assert.match(iso, /^[a-z]{2}$/);
        assert.match(prefix, /^\d{2,3}$/);
    }
});
