const config = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'scope-enum': [
      2,
      'always',
      [
        'customers',
        'motorcycles',
        'service-orders',
        'maintenance-types',
        'parts',
        'reminders',
        'interactions',
        'auth',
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
