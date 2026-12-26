import type { MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import type { PaperSecretsStep } from '@veroplay/shared';

/** The question of each step of the sheet, and an example answer. */
export const QUESTIONS: Record<PaperSecretsStep, { label: MessageDescriptor; example: MessageDescriptor }> = {
  him: { label: msg`Who? (him)`, example: msg`E.g. a penguin in a tuxedo` },
  her: { label: msg`Who? (her)`, example: msg`E.g. a flamenco dancer` },
  where: { label: msg`Where?`, example: msg`E.g. on the roof of a supermarket` },
  when: { label: msg`When?`, example: msg`E.g. at three in the morning` },
  what: { label: msg`What were they doing?`, example: msg`E.g. they were trying to cook a lasagne` },
  heSays: { label: msg`He says to her…`, example: msg`E.g. you left the parmesan on Mars` },
  sheSays: { label: msg`She says to him…`, example: msg`E.g. don't worry, I love toast anyway` },
  end: { label: msg`How did it end?`, example: msg`E.g. and ever since they've run a bakery together` },
};
