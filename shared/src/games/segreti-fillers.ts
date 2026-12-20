import type { Lang } from '../i18n';

/**
 * Answers the game writes for whoever runs out of time, one list per step of
 * the sheet (see SEGRETI_STEPS), so the story still makes sense.
 */
export const SEGRETI_FILLERS: Record<Lang, readonly (readonly string[])[]> = {
  it: [
    ['Un pinguino in frac', 'Un astronauta in pensione', 'Un mago senza bacchetta', 'Un vigile urbano', 'Un drago vegetariano'],
    ['Una ballerina di flamenco', 'Una nonna motociclista', 'Una sirena raffreddata', 'Una regina distratta', 'Una giraffa timida'],
    ['Sul tetto di un supermercato', 'In fila alle poste', 'Dentro una lavatrice', 'Su un pedalò in mezzo al mare', 'In cima al Colosseo'],
    ['Alle tre del mattino', 'Durante un temporale', 'A Capodanno', "Nell'anno 3000", 'Il lunedì dopo pranzo'],
    ['Cercavano di cucinare una lasagna', 'Ballavano il tango', 'Contavano le stelle', 'Litigavano per un calzino', 'Costruivano un razzo di cartone'],
    ['Hai dimenticato il parmigiano su Marte', 'Mi presti il tuo ombrello?', 'Ho perso le chiavi del castello', 'Sei più bella della pizza', 'Domani si parte per la Luna'],
    ['Non preoccuparti, tanto io amo i toast', 'Solo se mi canti una canzone', 'Lo sapevo dal primo giorno', 'Chiedilo a mia zia', 'Prima finisci i compiti'],
    ['E da allora aprirono una panetteria', 'E vissero felici e contenti', 'E nessuno ne parlò mai più', 'E finirono sul telegiornale', 'E adottarono un criceto'],
  ],
  en: [
    ['A penguin in a tuxedo', 'A retired astronaut', 'A wizard without a wand', 'A traffic warden', 'A vegetarian dragon'],
    ['A flamenco dancer', 'A grandma on a motorbike', 'A mermaid with a cold', 'An absent-minded queen', 'A shy giraffe'],
    ['On the roof of a supermarket', 'Queuing at the post office', 'Inside a washing machine', 'On a pedal boat out at sea', 'On top of the Colosseum'],
    ['At three in the morning', 'During a thunderstorm', "On New Year's Eve", 'In the year 3000', 'On Monday after lunch'],
    ['They were trying to cook a lasagne', 'They were dancing the tango', 'They were counting the stars', 'They were fighting over a sock', 'They were building a cardboard rocket'],
    ['You left the parmesan on Mars', 'Can I borrow your umbrella?', 'I lost the keys to the castle', "You're prettier than a pizza", "Tomorrow we're off to the Moon"],
    ["Don't worry, I love toast anyway", 'Only if you sing me a song', 'I knew it from day one', 'Ask my aunt', 'Finish your homework first'],
    ['And ever since they ran a bakery', 'And they lived happily ever after', 'And nobody ever spoke of it again', 'And they ended up on the news', 'And they adopted a hamster'],
  ],
  es: [
    ['Un pingüino de frac', 'Un astronauta jubilado', 'Un mago sin varita', 'Un guardia de tráfico', 'Un dragón vegetariano'],
    ['Una bailaora de flamenco', 'Una abuela motorista', 'Una sirena resfriada', 'Una reina despistada', 'Una jirafa tímida'],
    ['En el tejado de un supermercado', 'En la cola de correos', 'Dentro de una lavadora', 'En un patín de agua en alta mar', 'En lo alto del Coliseo'],
    ['A las tres de la mañana', 'Durante una tormenta', 'En Nochevieja', 'En el año 3000', 'El lunes después de comer'],
    ['Intentaban cocinar una lasaña', 'Bailaban tango', 'Contaban las estrellas', 'Se peleaban por un calcetín', 'Construían un cohete de cartón'],
    ['Te dejaste el parmesano en Marte', '¿Me prestas tu paraguas?', 'He perdido las llaves del castillo', 'Eres más guapa que una pizza', 'Mañana nos vamos a la Luna'],
    ['No te preocupes, a mí me encantan las tostadas', 'Solo si me cantas una canción', 'Lo sabía desde el primer día', 'Pregúntale a mi tía', 'Primero termina los deberes'],
    ['Y desde entonces abrieron una panadería', 'Y vivieron felices para siempre', 'Y nadie volvió a hablar de ello', 'Y salieron en las noticias', 'Y adoptaron un hámster'],
  ],
};
