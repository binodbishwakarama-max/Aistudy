const {
    buildAllowedOrigins,
    createCorsOptions,
    isOriginAllowed
} = require('../utils/cors');

describe('CORS trusted origin allowlist', () => {
    test('rejects arbitrary vercel.app subdomains in production', () => {
        const origins = buildAllowedOrigins({ nodeEnv: 'production', configuredOrigins: '', frontendUrl: '' });

        expect(isOriginAllowed('https://www.mindflowlearn.co.in', origins)).toBe(true);
        expect(isOriginAllowed('https://mindflowlearn.co.in', origins)).toBe(true);
        expect(isOriginAllowed('https://attacker-preview.vercel.app', origins)).toBe(false);
        expect(isOriginAllowed('http://localhost:5173', origins)).toBe(false);
    });

    test('allows explicit configured origins and local dev origins outside production', () => {
        const origins = buildAllowedOrigins({
            nodeEnv: 'development',
            configuredOrigins: 'https://staging.mindflowlearn.co.in/, https://preview.example.com',
            frontendUrl: 'https://app.example.com/'
        });

        expect(isOriginAllowed('http://localhost:5173', origins)).toBe(true);
        expect(isOriginAllowed('https://staging.mindflowlearn.co.in', origins)).toBe(true);
        expect(isOriginAllowed('https://preview.example.com', origins)).toBe(true);
        expect(isOriginAllowed('https://app.example.com', origins)).toBe(true);
        expect(isOriginAllowed('https://random.vercel.app', origins)).toBe(false);
    });

    test('cors callback returns false without throwing 500 for untrusted origins', () => {
        const options = createCorsOptions(['https://www.mindflowlearn.co.in']);
        const cb = jest.fn();

        options.origin('https://evil.vercel.app', cb);
        expect(cb).toHaveBeenCalledWith(null, false);

        options.origin(undefined, cb);
        expect(cb).toHaveBeenCalledWith(null, true);
    });
});
