import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Buffer } from 'node:buffer';
import ts from 'typescript';

// The real module, transpiled as it stands: where «Glemt passord» goes (ER2-5210).
const source = readFileSync(new URL('../src/login/forgotPasswordUrl.ts', import.meta.url), 'utf8');
const javascript = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 }
}).outputText;
const { forgotPasswordUrl, siteFromLoginUrl } = await import(
    'data:text/javascript;base64,' + Buffer.from(javascript).toString('base64')
);

const KC = 'https://api.excite.cx/keycloak/realms/excite';
const first = (redirect) =>
    `${KC}/protocol/openid-connect/auth?client_id=access-service&redirect_uri=${encodeURIComponent(redirect)}&response_type=code`;
const clientData = (ru) => Buffer.from(JSON.stringify({ ru, rt: 'code' })).toString('base64url');
const later = (ru) => `${KC}/login-actions/authenticate?client_id=access-service&tab_id=x&client_data=${clientData(ru)}`;

test('the first login page opens the page on the site the person came from', () => {
    for (const host of ['excite.no', 'www.excite.no', 'beta.excite.cx', 'demo.excite.cx', 'dev.excite.cx']) {
        assert.equal(forgotPasswordUrl(first(`https://${host}/home?x=1#y`), null), `https://${host}/forgot-password`);
    }
});

test('the page after a failed attempt reads the site from client_data', () => {
    assert.equal(forgotPasswordUrl(later('https://demo.excite.cx/'), null), 'https://demo.excite.cx/forgot-password');
});

test('without the site in the address, the one remembered for the tab is used', () => {
    const bare = `${KC}/login-actions/authenticate?client_id=access-service&tab_id=x`;
    assert.equal(forgotPasswordUrl(bare, 'https://dev.excite.cx'), 'https://dev.excite.cx/forgot-password');
    assert.equal(forgotPasswordUrl(bare, null), 'https://excite.no/forgot-password');
});

test('a site that is not ours is never opened', () => {
    const bare = `${KC}/login-actions/authenticate?client_id=access-service`;
    assert.equal(forgotPasswordUrl(first('https://evil.example/'), null), 'https://excite.no/forgot-password');
    assert.equal(forgotPasswordUrl(first('https://demo.excite.cx.evil.example/'), null), 'https://excite.no/forgot-password');
    assert.equal(forgotPasswordUrl(first('http://demo.excite.cx/'), null), 'https://excite.no/forgot-password');
    assert.equal(forgotPasswordUrl(later('https://evil.example/'), null), 'https://excite.no/forgot-password');
    assert.equal(forgotPasswordUrl(bare, 'https://evil.example'), 'https://excite.no/forgot-password');
    assert.equal(forgotPasswordUrl(bare, 'javascript:alert(1)'), 'https://excite.no/forgot-password');
    assert.equal(forgotPasswordUrl(`${bare}&client_data=not-base64-json`, null), 'https://excite.no/forgot-password');
});

test('another app on the same Keycloak falls back to production', () => {
    assert.equal(forgotPasswordUrl(first('https://ns-admin.example.invalid/cb'), null), 'https://excite.no/forgot-password');
    // ... also when an earlier login in the same tab was for demo
    assert.equal(forgotPasswordUrl(first('https://ns-admin.example.invalid/cb'), 'https://demo.excite.cx'), 'https://excite.no/forgot-password');
});

test('the demo Keycloak falls back to demo, the internal test Keycloak and a local machine keep the local page', () => {
    assert.equal(
        forgotPasswordUrl('https://excitedemo.cx/keycloak/realms/excite/login-actions/authenticate', null),
        'https://demo.excite.cx/forgot-password'
    );
    assert.match(forgotPasswordUrl('https://beholder.excite.cx/keycloak/realms/excite/x', null), /^http:\/\/localhost\//);
    assert.match(forgotPasswordUrl('http://localhost:8080/realms/excite/x', null), /^http:\/\/localhost\//);
    assert.match(forgotPasswordUrl('not a url', null), /^http:\/\/localhost\//);
});

test('no address for demo or production points at the old page', () => {
    for (const url of [first('https://excite.no/'), first('https://demo.excite.cx/'), later('https://excite.no/')]) {
        assert.doesNotMatch(forgotPasswordUrl(url, null), /pmws\.dll|gxl\.forgotpassword/);
    }
    assert.equal(siteFromLoginUrl(first('https://www.excite.no/')), 'https://www.excite.no');
    assert.equal(siteFromLoginUrl(first('https://evil.example/')), null);
});
