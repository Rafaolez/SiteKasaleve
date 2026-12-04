const path = require('path');

module.exports = {
  webpack: {
    configure(config) {
      const docx = path.dirname(require.resolve('docx'));
      const rules = config.module.rules.find(rule => Array.isArray(rule.oneOf)).oneOf;
      for (const rule of rules) {
        if (rule.loader?.includes('babel-loader')) {
          rule.exclude = [rule.exclude, docx].filter(Boolean);
        }
      }
      return config;
    }
  }
};
