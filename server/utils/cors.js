const DEFAULT_PROD_ORIGINS = [
    'https://www.mindflowlearn.co.in',
    'https://mindflowlearn.co.in'
];

const DEFAULT_DEV_ORIGINS = [
    'http://localhost:5173',
    'http://localhost:3000',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:4173',
    'https://localhost',
    'http://localhost',
    'capacitor://localhost'
];

const normalizeOrigin = (value) => {
    if (typeof value !== 'string') return '';
    return value.trim().replace(/\/+$/, '');
};

const parseConfiguredOrigins = (rawOrigins = '', frontendUrl = '') => {
    const candidates = [
        ...String(rawOrigins || '').split(','),
        frontendUrl
    ];

    return candidates
        .map(normalizeOrigin)
        .filter(Boolean);
};

const buildAllowedOrigins = ({
    nodeEnv = process.env.NODE_ENV,
    configuredOrigins = process.env.CORS_ALLOWED_ORIGINS,
    frontendUrl = process.env.FRONTEND_URL
} = {}) => {
    const origins = new Set(DEFAULT_PROD_ORIGINS);

    if (nodeEnv !== 'production') {
        DEFAULT_DEV_ORIGINS.forEach((origin) => origins.add(origin));
    }

    parseConfiguredOrigins(configuredOrigins, frontendUrl).forEach((origin) => {
        origins.add(origin);
    });

    return Array.from(origins);
};

const isOriginAllowed = (origin, allowedOrigins = []) => {
    if (!origin) return true;
    const normalized = normalizeOrigin(origin);
    return allowedOrigins.includes(normalized);
};

const createCorsOptions = (allowedOrigins) => ({
    origin: (origin, callback) => {
        if (isOriginAllowed(origin, allowedOrigins)) {
            return callback(null, true);
        }
        return callback(null, false);
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true
});

module.exports = {
    buildAllowedOrigins,
    createCorsOptions,
    isOriginAllowed,
    normalizeOrigin
};
