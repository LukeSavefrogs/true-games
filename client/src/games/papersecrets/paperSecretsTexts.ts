import type { MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import type { PaperSecretsStep } from '@veroplay/shared';

/** The question of each step of the sheet, and an example answer. */
export const QUESTIONS: Record<PaperSecretsStep, { label: MessageDescriptor; example: MessageDescriptor }> = {
  him: { label: msg`Chi? (lui)`, example: msg`Es. un pinguino in frac` },
  her: { label: msg`Chi? (lei)`, example: msg`Es. una ballerina di flamenco` },
  where: { label: msg`Dove?`, example: msg`Es. sul tetto di un supermercato` },
  when: { label: msg`Quando?`, example: msg`Es. alle tre del mattino` },
  what: { label: msg`Cosa facevano?`, example: msg`Es. cercavano di cucinare una lasagna` },
  heSays: { label: msg`Lui dice a lei…`, example: msg`Es. hai dimenticato il parmigiano su Marte` },
  sheSays: { label: msg`Lei dice a lui…`, example: msg`Es. non preoccuparti, tanto io amo i toast` },
  end: { label: msg`Com'è finita?`, example: msg`Es. e da allora aprirono una panetteria insieme` },
};
