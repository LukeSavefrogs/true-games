import { msg } from '../i18n';
import { BOARD_RENT_CARDS, BOARD_RENT_SQUARES, type BoardRentDeck } from './boardrent-board';

/*
 * Themes of Board Rent: other names for the same squares and cards. Prices,
 * rents and effects are always those of `boardrent-board.ts`. The look of each
 * theme (icons, colours, the other words) is in the client.
 */

export type BoardRentThemeId = 'classic' | 'sweets' | 'arcade' | 'japan';

export interface BoardRentTheme {
  label: string;
  /** Name of each square, in the order of the board. */
  squares: readonly string[];
  /** Text of each card, in the order of `BOARD_RENT_CARDS`. */
  cards: Readonly<Record<BoardRentDeck, readonly string[]>>;
  /** Pawns to choose from (more than the players). */
  pawns: number;
}

const classic: BoardRentTheme = {
  label: msg('Classic'),
  squares: BOARD_RENT_SQUARES.map((sq) => sq.name),
  cards: {
    chance: BOARD_RENT_CARDS.chance.map((c) => c.text),
    chest: BOARD_RENT_CARDS.chest.map((c) => c.text),
  },
  pawns: 10,
};

const sweets: BoardRentTheme = {
  label: msg('Kingdom of Sweets'),
  squares: [
    msg('Oven Opening!'),
    msg('Bread Shop'),
    msg('Secret Recipes'),
    msg('Crepe Kiosk'),
    msg('Sugar Tax'),
    msg('Croissant Van'),
    msg('Biscuit Corner'),
    msg('Off the Menu'),
    msg('House of Jam'),
    msg('Brioche Bakery'),
    msg('On a Break / In the Fridge'),
    msg('Artisan Ice Cream Parlour'),
    msg('Mill'),
    msg('Tea Lounge'),
    msg('Sweet Factory'),
    msg("Ice Cream Seller's Bicycle"),
    msg('Viennese Patisserie'),
    msg('Secret Recipes'),
    msg('Kingdom of Tiramisu'),
    msg('Meringue Atelier'),
    msg('Coffee Break'),
    msg('Chocolate Villa'),
    msg('Off the Menu'),
    msg('Macaron Garden'),
    msg('Profiterole Terrace'),
    msg('Cake Scooter'),
    msg('Cupcake Boutique'),
    msg('Icing Workshop'),
    msg('Sugar Refinery'),
    msg('Millefeuille Hall'),
    msg('Burnt Cake! Go to the Fridge'),
    msg('Grand Liberty Café'),
    msg('Praline Palace'),
    msg('Secret Recipes'),
    msg('Academy of Sweets'),
    msg('Sugar Cart'),
    msg('Off the Menu'),
    msg('Royal Cake Tower'),
    msg('Oven Bill'),
    msg('Imperial Patisserie'),
  ],
  cards: {
    chance: [
      msg('Go to the Oven Opening! (Collect 200 Chocolate Drops).'),
      msg(
        'Burnt cake! Go straight to the Fridge without passing the Oven Opening and without collecting the 200 Chocolate Drops.',
      ),
      msg('Defrosting pass (Leave the Fridge for free): keep this card until you need it (you can also sell it).'),
      msg(
        'Ice cream party: go to the Artisan Ice Cream Parlour. (If you pass the Oven Opening, collect 200 Chocolate Drops).',
      ),
      msg('Run to the Imperial Patisserie! (If you pass the Oven Opening, collect 200 Chocolate Drops).'),
      msg(
        'Express delivery: move on to the nearest Delivery Vehicle. If it is free you can buy it; if it has an owner, pay double the normal rent.',
      ),
      msg('Go back 3 squares: you left the icing sugar on the counter.'),
      msg('Fine for too many crumbs: pay 15 Chocolate Drops.'),
      msg('The dough has risen perfectly: the bank pays you a dividend of 50 Chocolate Drops.'),
      msg(
        'Oven and window maintenance: pay 25 Drops for each Cupcake and 100 Drops for each 3-tier Wedding Cake you own.',
      ),
      msg('You have been elected Head Pastry Chef: pay 50 Chocolate Drops to each other player.'),
      msg('Your cake has won everyone over: collect 150 Chocolate Drops.'),
      msg(
        'Chocolate craving: go to the Profiterole Terrace. (If you pass the Oven Opening, collect 200 Chocolate Drops).',
      ),
      msg(
        'Another urgent order: move on to the nearest Delivery Vehicle. If it is free you can buy it; if it has an owner, pay double the normal rent.',
      ),
      msg(
        'Out of flour: move on to the Mill or the Sugar Refinery (the nearest one). If it is free you can buy it; if it has an owner, throw the dice and pay 10 times the result in Chocolate Drops.',
      ),
      msg('Sweet trip: go to the Croissant Van. (If you pass the Oven Opening, collect 200 Chocolate Drops).'),
    ],
    chest: [
      msg('Go to the Oven Opening! (Collect 200 Chocolate Drops).'),
      msg(
        'Burnt cake! Go straight to the Fridge without passing the Oven Opening and without collecting the 200 Chocolate Drops.',
      ),
      msg('Defrosting pass (Leave the Fridge for free): keep this card until you need it (you can also sell it).'),
      msg('Till error at the patisserie: collect 200 Chocolate Drops.'),
      msg('Visit to the dentist (too many sweets!): pay 50 Chocolate Drops.'),
      msg('Record biscuit sales: collect 50 Chocolate Drops.'),
      msg("The pastry chef's birthday: collect 10 Chocolate Drops from each other player."),
      msg('Sugar refund: collect 20 Chocolate Drops.'),
      msg('Advanced decorating course: pay 50 Chocolate Drops.'),
      msg("Grandma's inheritance (her secret recipe book): collect 100 Chocolate Drops."),
      msg('Second place in the "Golden Icing" contest: collect 10 Chocolate Drops.'),
      msg(
        'Hygiene and window inspection: pay 40 Drops for each Cupcake and 115 Drops for each 3-tier Wedding Cake you own.',
      ),
      msg('Your recipe has gone viral: collect 100 Chocolate Drops.'),
      msg('Organic ingredients: pay 100 Chocolate Drops.'),
      msg('Advice on a custom-made cake: collect 25 Chocolate Drops.'),
      msg('Go back to the Bread Shop (without collecting the 200 Chocolate Drops of the Oven Opening).'),
    ],
  },
  pawns: 8,
};

const arcade: BoardRentTheme = {
  label: msg('Retro Arcade'),
  squares: [
    msg('START! / Insert Token'),
    msg('Pinball Corner'),
    msg('Power-Up'),
    msg('Token Room'),
    msg('Cabinet Repair'),
    msg('North Warp Zone'),
    msg('Retro Corridor'),
    msg('Glitch!'),
    msg('Foosball Zone'),
    msg('Vending Machine Corner'),
    msg('Spectator / Game Over (Paused)'),
    msg('Neon Track'),
    msg('Power Generator'),
    msg('Puzzle Area'),
    msg('Platformer Room'),
    msg('East Warp Zone'),
    msg('Fighting Game Room'),
    msg('Power-Up'),
    msg('Racing Arena'),
    msg('Shooter Zone'),
    msg('Chill Area / Checkpoint'),
    msg('Cyberpunk Tunnel'),
    msg('Glitch!'),
    msg('Pixel Terrace'),
    msg('Laser Dome'),
    msg('South Warp Zone'),
    msg('Developer Studio'),
    msg('Console Lab'),
    msg('Central Server'),
    msg('Video Game Museum'),
    msg('Blue Screen! Go to Game Over'),
    msg('Grand VR Hall'),
    msg('Tournament Arena'),
    msg('Power-Up'),
    msg('Esports Palace'),
    msg('West Warp Zone'),
    msg('Glitch!'),
    msg('High Score Tower'),
    msg('Arcade Membership'),
    msg('Grand Arcade Hall'),
  ],
  cards: {
    chance: [
      msg('Go to START! (Collect 200 Tokens).'),
      msg('Blue Screen! Go straight to Game Over without passing START! and without collecting the 200 Tokens.'),
      msg('Extra Life (Get out of Game Over for free): keep this card until you need it (you can also sell it).'),
      msg('Neon reflections: go to the Neon Track. (If you pass START!, collect 200 Tokens).'),
      msg('Run to the Grand Arcade Hall! (If you pass START!, collect 200 Tokens).'),
      msg(
        'Emergency teleport: move forward to the nearest Warp Zone. If it is free you can buy it; if it already has an owner, pay double the normal rent.',
      ),
      msg('Sudden lag: go back 3 squares.'),
      msg('Fine for spamming the leaderboard: pay 15 Tokens.'),
      msg('Perfect combo: the arcade pays you a bonus of 50 Tokens.'),
      msg('Firmware update: pay 25 Tokens for each Cabinet and 100 Tokens for each Arcade you own.'),
      msg('You have been named Tournament Champion: pay 50 Tokens to each other player.'),
      msg('You beat the record of the month: collect 150 Tokens.'),
      msg('Laser interference: go to the Laser Dome. (If you pass START!, collect 200 Tokens).'),
      msg(
        'Portal bug: move forward to the nearest Warp Zone. If it is free you can buy it; if it already has an owner, pay double the normal rent.',
      ),
      msg(
        'Power drop: move forward to the Power Generator or the Central Server (whichever is nearest). If it is free you can buy it; if it already has an owner, throw the dice and pay 10 times the result in Tokens.',
      ),
      msg('Quick match: go to the North Warp Zone. (If you pass START!, collect 200 Tokens).'),
    ],
    chest: [
      msg('Go to START! (Collect 200 Tokens).'),
      msg('Blue Screen! Go straight to Game Over without passing START! and without collecting the 200 Tokens.'),
      msg('Extra Life (Get out of Game Over for free): keep this card until you need it (you can also sell it).'),
      msg('Token machine jackpot: collect 200 Tokens.'),
      msg('Broken joystick replacement: pay 50 Tokens.'),
      msg('Sale of a rare cartridge: collect 50 Tokens.'),
      msg('Birthday challenge at the arcade: receive 10 Tokens from each other player.'),
      msg('Refund for a stuck token: collect 20 Tokens.'),
      msg('Regional tournament entry: pay 50 Tokens.'),
      msg('Your speedrun goes viral: collect 100 Tokens.'),
      msg('Second place in the pinball contest: collect 10 Tokens.'),
      msg(
        'Electrical inspection of the arcade: pay 40 Tokens for each Cabinet and 115 Tokens for each Arcade you own.',
      ),
      msg('You found a sealed vintage console: collect 100 Tokens.'),
      msg('CRT screen maintenance: pay 100 Tokens.'),
      msg('Pro player coaching: collect 25 Tokens.'),
      msg('Go back to the Pinball Corner (without collecting the 200 Tokens of START!).'),
    ],
  },
  pawns: 8,
};

const japan: BoardRentTheme = {
  label: msg('Journey to Japan'),
  squares: [
    msg('Central Station'),
    msg('Lantern Alley'),
    msg('Curiosities of Japan'),
    msg('Takoyaki Stand'),
    msg('Temple Offering'),
    msg('Sakura Line'),
    msg('Ueno Park'),
    msg('City Surprises'),
    msg('Old Bookshop'),
    msg('Cherry Tree Avenue'),
    msg('Waiting / Lost in the Metro'),
    msg('Cat Café'),
    msg('Fish Market'),
    msg('Karaoke Hall'),
    msg('Origami Museum'),
    msg('Fuji Line'),
    msg('Flower Market'),
    msg('Curiosities of Japan'),
    msg('Shopping Street'),
    msg('Clock Square'),
    msg('Zen Garden'),
    msg('Manga District'),
    msg('City Surprises'),
    msg('Temple of the Wind'),
    msg('Red Bridge'),
    msg('Kyoto Line'),
    msg('Pottery Studio'),
    msg('Kabuki Theatre'),
    msg('Onsen (Hot Springs)'),
    msg('Bonsai Garden'),
    msg('Missed the train! Lost in the Metro'),
    msg('Dragon Castle'),
    msg('Bay Terrace'),
    msg('Curiosities of Japan'),
    msg('Palace of Arts'),
    msg('Bay Line'),
    msg('City Surprises'),
    msg('Tokyo Tower'),
    msg('Motorway Toll'),
    msg('Imperial Shrine'),
  ],
  cards: {
    chance: [
      msg('Go to Central Station! (Collect 200 yen).'),
      msg(
        'Missed the train! Go straight to Lost in the Metro without passing Central Station and without collecting the 200 yen.',
      ),
      msg('Metro Map (Leave Lost in the Metro for free): keep this card until you need it (you can also sell it).'),
      msg('Relaxing break: go to the Cat Café. (If you pass Central Station, collect 200 yen).'),
      msg('Run to the Imperial Shrine! (If you pass Central Station, collect 200 yen).'),
      msg(
        'Express train: move on to the nearest Bullet Train Line. If it is free you can buy it; if it has an owner, pay double the normal rent.',
      ),
      msg('Wrong exit: go back 3 squares.'),
      msg('Fine for a forgotten ticket: pay 15 yen.'),
      msg('Lanterns lit for the festival: the bank pays you a dividend of 50 yen.'),
      msg('Sign and window maintenance: pay 25 yen for each Ramen Stall and 100 yen for each Neon Skyscraper you own.'),
      msg('You have been elected Mayor of the District: pay 50 yen to each other player.'),
      msg('Your art exhibition is a success: collect 150 yen.'),
      msg('Evening walk: go to the Red Bridge. (If you pass Central Station, collect 200 yen).'),
      msg(
        'Change of platform: move on to the nearest Bullet Train Line. If it is free you can buy it; if it has an owner, pay double the normal rent.',
      ),
      msg(
        'City stop: move on to the Fish Market or the Onsen (Hot Springs) (the nearest one). If it is free you can buy it; if it has an owner, throw the dice and pay 10 times the result in yen.',
      ),
      msg('Fast trip: go to the Sakura Line. (If you pass Central Station, collect 200 yen).'),
    ],
    chest: [
      msg('Go to Central Station! (Collect 200 yen).'),
      msg(
        'Missed the train! Go straight to Lost in the Metro without passing Central Station and without collecting the 200 yen.',
      ),
      msg('Metro Map (Leave Lost in the Metro for free): keep this card until you need it (you can also sell it).'),
      msg('Till error at the shop: collect 200 yen.'),
      msg("Doctor's visit: pay 50 yen."),
      msg('Sale of a rare ukiyo-e print: collect 50 yen.'),
      msg('Birthday dinner at the restaurant: collect 10 yen from each other player.'),
      msg('Rail pass refund: collect 20 yen.'),
      msg('Tea ceremony course: pay 50 yen.'),
      msg('You inherit an old craft workshop: collect 100 yen.'),
      msg('Second place in the origami contest: collect 10 yen.'),
      msg(
        'Earthquake safety check and maintenance: pay 40 yen for each Ramen Stall and 115 yen for each Neon Skyscraper you own.',
      ),
      msg('Your photo of the cherry trees has gone viral: collect 100 yen.'),
      msg('Lanterns and furnishings: pay 100 yen.'),
      msg('Advice on a zen garden: collect 25 yen.'),
      msg('Go back to Lantern Alley (without collecting the 200 yen of Central Station).'),
    ],
  },
  pawns: 8,
};

export const BOARD_RENT_THEMES: Readonly<Record<BoardRentThemeId, BoardRentTheme>> = { classic, sweets, arcade, japan };

export const isBoardRentTheme = (id: unknown): id is BoardRentThemeId =>
  typeof id === 'string' && Object.hasOwn(BOARD_RENT_THEMES, id);
