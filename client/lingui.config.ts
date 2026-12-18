import { extractor as babelExtractor } from '@lingui/cli/api';
import { defineConfig, type ExtractorType } from '@lingui/conf';
import { formatter } from '@lingui/format-po';

/*
 * Translations (see src/i18n). The client uses the Lingui macros; shared and
 * server can't (they also run without a build step), so their texts are
 * marked with the plain `msg()` of @veroplay/shared and use the Italian text
 * as message id: `plainMsgExtractor` collects them.
 */

const LITERAL = /\bmsg\(\s*('(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*")\s*,?\s*\)/g; // the formatter may add a trailing comma

const plainMsgExtractor: ExtractorType = {
  match: (filename) => /[\\/](shared|server)[\\/]src[\\/].*\.ts$/.test(filename),
  extract(filename, code, onMessageExtracted) {
    for (const m of code.matchAll(LITERAL)) {
      const id = new Function(`return ${m[1]}`)() as string;
      const line = code.slice(0, m.index).split('\n').length;
      onMessageExtracted({ id, message: id, origin: [filename, line] });
    }
  },
};

export default defineConfig({
  sourceLocale: 'it',
  locales: ['it', 'en', 'es'],
  fallbackLocales: { default: 'it' },
  catalogs: [
    {
      path: '<rootDir>/src/i18n/locales/{locale}',
      include: ['<rootDir>/src', '<rootDir>/../shared/src', '<rootDir>/../server/src'],
      exclude: ['**/node_modules/**', '<rootDir>/src/i18n/**'],
    },
  ],
  extractors: [plainMsgExtractor, babelExtractor],
  // Origins without line numbers: moving code doesn't change the catalogs.
  format: formatter({ lineNumbers: false }),
  orderBy: 'origin',
});
