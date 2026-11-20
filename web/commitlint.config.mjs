const config = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'scope-enum': [
      2,
      'always',
      [
        'auth',
        'dashboard',
        'customers',
        'sales',
        'catalog',
        'service-orders',
        'parts',
        'notifications',
        'users',
        'ui',
        'docs',
        'ci',
        'deps',
        'ai',
      ],
    ],
  },
};

export default config;
