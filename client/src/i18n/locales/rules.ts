import type { Catalog } from '../types';

// Texts from shared/src: game variants, move errors and avatar names.
export default {
  en: {
    // Avatars
    Dado: 'Die',
    Cuori: 'Hearts',
    Gatto: 'Cat',
    Cane: 'Dog',
    Stella: 'Star',
    Pulcino: 'Chick',
    Fiori: 'Clubs',
    Jolly: 'Joker',
    Quadri: 'Diamonds',
    Picche: 'Spades',
    Lupo: 'Wolf',
    Corona: 'Crown',
    Medaglia: 'Medal',
    Criceto: 'Hamster',
    Coccarda: 'Rosette',
    Aquila: 'Eagle',
    Trofeo: 'Trophy',
    Coniglio: 'Rabbit',
    Delfino: 'Dolphin',
    Uccellino: 'Bird',
    Tartaruga: 'Turtle',
    Robot: 'Robot',
    Fantasma: 'Ghost',

    // Every game
    'La partita è finita': 'The game is over',
    'Non è il tuo turno': "It's not your turn",
    'Mossa non valida': 'Invalid move',
    'Carta non valida': 'Invalid card',
    'Non hai questa carta': "You don't have this card",

    // Tris
    'Casella già occupata': 'Square already taken',

    // Ludo
    'Devi prima muovere una pedina': 'Move a token first',
    'Prima tira il dado': 'Roll the die first',
    'Pedina non valida': 'Invalid token',
    'Questa pedina non può muoversi': "This token can't move",

    // Briscola
    'La Briscola si gioca in 2 oppure in 4 (a coppie)': 'Briscola is played by 2 or 4 (in pairs)',
    'Punti visibili': 'Visible points',
    'Mostra i punti presi durante la partita.': 'Shows the points taken during the game.',

    // Rubamazzo
    'Furto obbligatorio': 'Mandatory steal',
    'Se la carta può rubare un mazzetto, devi rubarlo.': 'If the card can steal a pile, you must steal it.',
    'Presa obbligatoria': 'Mandatory capture',
    'Se la carta può prendere dal tavolo, non puoi lasciarla in tavola.':
      "If the card can capture from the table, you can't leave it on the table.",
    'Gioca sul tuo mazzetto': 'Play on your pile',
    'Con una carta uguale alla cima del tuo mazzetto puoi metterla sopra: va sul tuo mazzetto insieme alla carta dello stesso valore.':
      'A card matching the top of your pile can be put on it: it goes onto your pile together with the card of the same value.',
    'Tavolo ridistribuito': 'Table redealt',
    'Se in tavola escono 3 o 4 carte dello stesso valore, si rimescola e si ridistribuisce.':
      'If 3 or 4 cards of the same value are dealt to the table, the cards are shuffled and dealt again.',
    'Con questa carta devi rubare un mazzetto': 'With this card you must steal a pile',
    'Con questa carta devi prendere': 'With this card you must capture',
    'Mossa non possibile con questa carta': 'This move is not possible with this card',

    // Scartino
    'Pesca libera': 'Free draw',
    'Puoi pescare anche se hai una carta da giocare.': 'You can draw even if you have a card to play.',
    Accumulo: 'Stacking',
    'Rispondi a un Pesca 2 con un Pesca 2 e a un +4 con un +4: chi non risponde pesca il totale e salta il turno.':
      "Answer a Draw 2 with a Draw 2 and a +4 with a +4: whoever can't answer draws the total and skips the turn.",
    'Carta gemella': 'Twin card',
    'Chi ha una carta identica a quella appena scartata può giocarla subito, anche fuori turno: il gioco riprende da lui.':
      'Whoever has a card identical to the one just discarded can play it at once, even out of turn: play continues from them.',
    'Scegli un colore': 'Choose a colour',
    'Non partecipi a questa partita': "You're not playing in this game",
    'Hai già detto Scartino!': 'You already said Scartino!',
    'Puoi dire Scartino! solo quando ti resta una carta': 'You can say Scartino! only when you have one card left',
    'Giocatore non valido': 'Invalid player',
    'Non puoi coglierlo adesso': "You can't catch them now",
    'La carta gemella non è attiva': 'The twin card is not active',
    'Troppo tardi per la carta gemella': 'Too late for the twin card',
    'Hai appena scartato tu': 'You just discarded',
    'La carta non è identica a quella scartata': 'The card is not identical to the discarded one',
    'Hai già pescato: gioca la carta o passa': 'You already drew: play the card or pass',
    'Hai una carta da giocare': 'You have a card to play',
    'Puoi passare solo dopo aver pescato': 'You can pass only after drawing',
    'Puoi giocare solo la carta pescata': 'You can only play the card you drew',
    'Rispondi con la stessa carta o pesca': 'Answer with the same card or draw',
    'Questa carta non si può scartare': "This card can't be discarded",

    // Scopa
    'Scopa si gioca in 2 o in 4 (a coppie)': 'Scopa is played by 2 or 4 (in pairs)',
    'Asso piglia tutto': 'Ace takes all',
    "L'asso prende tutte le carte in tavola (se c'è già un asso, prende solo quello). Non conta come scopa.":
      "The ace takes every card on the table (if there's already an ace there, it takes only that). It doesn't count as a sweep.",
    "Scopa d'assi": 'Ace sweep',
    "La presa dell'asso piglia tutto vale anche come scopa. Senza Asso piglia tutto non ha effetto.":
      'The Ace takes all capture also counts as a sweep. Without Ace takes all it has no effect.',
    Napola: 'Napola',
    'Asso, 2 e 3 di denari valgono tanti punti quanti i denari in fila (3, 4, 5…). Con tutti e 10 si vince subito.':
      'Ace, 2 and 3 of Coins score as many points as the Coins in a row (3, 4, 5…). With all 10 you win at once.',
    'Presa facoltativa': 'Optional capture',
    'Puoi calare una carta anche se potresti prendere. Se prendi, vale sempre la carta di pari valore.':
      'You can lay a card down even if you could capture. If you capture, the card of equal value always takes precedence.',
    'Presa non valida': 'Invalid capture',
    'Devi prendere la carta di pari valore': 'You must take the card of equal value',
  },
  es: {
    // Avatars
    Dado: 'Dado',
    Cuori: 'Corazones',
    Gatto: 'Gato',
    Cane: 'Perro',
    Stella: 'Estrella',
    Pulcino: 'Pollito',
    Fiori: 'Tréboles',
    Jolly: 'Comodín',
    Quadri: 'Diamantes',
    Picche: 'Picas',
    Lupo: 'Lobo',
    Corona: 'Corona',
    Medaglia: 'Medalla',
    Criceto: 'Hámster',
    Coccarda: 'Escarapela',
    Aquila: 'Águila',
    Trofeo: 'Trofeo',
    Coniglio: 'Conejo',
    Delfino: 'Delfín',
    Uccellino: 'Pajarito',
    Tartaruga: 'Tortuga',
    Robot: 'Robot',
    Fantasma: 'Fantasma',

    // Every game
    'La partita è finita': 'La partida ha terminado',
    'Non è il tuo turno': 'No es tu turno',
    'Mossa non valida': 'Jugada no válida',
    'Carta non valida': 'Carta no válida',
    'Non hai questa carta': 'No tienes esta carta',

    // Tris
    'Casella già occupata': 'Casilla ya ocupada',

    // Ludo
    'Devi prima muovere una pedina': 'Primero mueve una ficha',
    'Prima tira il dado': 'Primero tira el dado',
    'Pedina non valida': 'Ficha no válida',
    'Questa pedina non può muoversi': 'Esta ficha no se puede mover',

    // Briscola
    'La Briscola si gioca in 2 oppure in 4 (a coppie)': 'La Briscola se juega entre 2 o 4 (por parejas)',
    'Punti visibili': 'Puntos visibles',
    'Mostra i punti presi durante la partita.': 'Muestra los puntos ganados durante la partida.',

    // Rubamazzo
    'Furto obbligatorio': 'Robo obligatorio',
    'Se la carta può rubare un mazzetto, devi rubarlo.': 'Si la carta puede robar un montón, debes robarlo.',
    'Presa obbligatoria': 'Captura obligatoria',
    'Se la carta può prendere dal tavolo, non puoi lasciarla in tavola.':
      'Si la carta puede capturar de la mesa, no puedes dejarla en la mesa.',
    'Gioca sul tuo mazzetto': 'Juega sobre tu montón',
    'Con una carta uguale alla cima del tuo mazzetto puoi metterla sopra: va sul tuo mazzetto insieme alla carta dello stesso valore.':
      'Con una carta igual a la de encima de tu montón puedes ponerla encima: va a tu montón junto con la carta del mismo valor.',
    'Tavolo ridistribuito': 'Mesa repartida de nuevo',
    'Se in tavola escono 3 o 4 carte dello stesso valore, si rimescola e si ridistribuisce.':
      'Si en la mesa salen 3 o 4 cartas del mismo valor, se baraja y se reparte de nuevo.',
    'Con questa carta devi rubare un mazzetto': 'Con esta carta debes robar un montón',
    'Con questa carta devi prendere': 'Con esta carta debes capturar',
    'Mossa non possibile con questa carta': 'Jugada no posible con esta carta',

    // Scartino
    'Pesca libera': 'Robo libre',
    'Puoi pescare anche se hai una carta da giocare.': 'Puedes robar aunque tengas una carta para jugar.',
    Accumulo: 'Acumulación',
    'Rispondi a un Pesca 2 con un Pesca 2 e a un +4 con un +4: chi non risponde pesca il totale e salta il turno.':
      'Responde a un Roba 2 con un Roba 2 y a un +4 con un +4: quien no responde roba el total y pierde el turno.',
    'Carta gemella': 'Carta gemela',
    'Chi ha una carta identica a quella appena scartata può giocarla subito, anche fuori turno: il gioco riprende da lui.':
      'Quien tenga una carta idéntica a la recién descartada puede jugarla enseguida, aunque no sea su turno: el juego sigue desde él.',
    'Scegli un colore': 'Elige un color',
    'Non partecipi a questa partita': 'No participas en esta partida',
    'Hai già detto Scartino!': '¡Ya has dicho Scartino!',
    'Puoi dire Scartino! solo quando ti resta una carta': 'Solo puedes decir ¡Scartino! cuando te queda una carta',
    'Giocatore non valido': 'Jugador no válido',
    'Non puoi coglierlo adesso': 'No puedes pillarlo ahora',
    'La carta gemella non è attiva': 'La carta gemela no está activa',
    'Troppo tardi per la carta gemella': 'Demasiado tarde para la carta gemela',
    'Hai appena scartato tu': 'Acabas de descartar tú',
    'La carta non è identica a quella scartata': 'La carta no es idéntica a la descartada',
    'Hai già pescato: gioca la carta o passa': 'Ya has robado: juega la carta o pasa',
    'Hai una carta da giocare': 'Tienes una carta para jugar',
    'Puoi passare solo dopo aver pescato': 'Solo puedes pasar después de robar',
    'Puoi giocare solo la carta pescata': 'Solo puedes jugar la carta robada',
    'Rispondi con la stessa carta o pesca': 'Responde con la misma carta o roba',
    'Questa carta non si può scartare': 'Esta carta no se puede descartar',

    // Scopa
    'Scopa si gioca in 2 o in 4 (a coppie)': 'La Scopa se juega entre 2 o 4 (por parejas)',
    'Asso piglia tutto': 'El as se lo lleva todo',
    "L'asso prende tutte le carte in tavola (se c'è già un asso, prende solo quello). Non conta come scopa.":
      'El as se lleva todas las cartas de la mesa (si ya hay un as, se lleva solo ese). No cuenta como escoba.',
    "Scopa d'assi": 'Escoba de ases',
    "La presa dell'asso piglia tutto vale anche come scopa. Senza Asso piglia tutto non ha effetto.":
      'La captura de El as se lo lleva todo también cuenta como escoba. Sin El as se lo lleva todo no tiene efecto.',
    Napola: 'Napola',
    'Asso, 2 e 3 di denari valgono tanti punti quanti i denari in fila (3, 4, 5…). Con tutti e 10 si vince subito.':
      'As, 2 y 3 de oros valen tantos puntos como oros seguidos (3, 4, 5…). Con los 10 se gana enseguida.',
    'Presa facoltativa': 'Captura opcional',
    'Puoi calare una carta anche se potresti prendere. Se prendi, vale sempre la carta di pari valore.':
      'Puedes dejar una carta aunque puedas capturar. Si capturas, siempre vale la carta del mismo valor.',
    'Presa non valida': 'Captura no válida',
    'Devi prendere la carta di pari valore': 'Debes capturar la carta del mismo valor',
  },
} satisfies Catalog;
