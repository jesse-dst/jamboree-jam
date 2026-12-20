// Real mini-game lists for each Switch title, by round type.
// Source: Super Mario Wiki minigame lists (checked Dec 2026).
// ffa = 4-player free-for-all, '1v3' = 1 vs 3, '2v2' = 2 vs 2.
export const MINIS = {
  superstars: {
    ffa: ['Mushroom Mix-Up', 'Bombs Away', 'Shy Guy Says', 'Crazy Cutters', 'Tipsy Tourney', 'Face-Lift', 'Hammer Drop', 'Cast Aways', 'Dizzy Dancing', 'Bumper Balls', 'Hot Rope Jump', 'Tread Carefully', 'Bumper Balloon Cars', "Sneak 'n' Snore", 'Mecha Marathon', 'Slot-Car Derby', "Bowser's Big Blast", 'Roll Call', 'Honeycomb Havoc', 'Snowball Summit', 'Ice-Rink Risk', "Bounce 'n' Trounce", 'Storm Chasers', 'Mush Pit', 'Cheep Cheep Chase', 'Chip-Shot Challenge', "Rockin' Raceway", 'Messy Memory', 'Parasol Plummet', 'Trace Race', 'Booksquirm', 'Paths of Peril', 'Dinger Derby', 'Leaf Leap', 'Pushy Penguins', 'Coney Island', 'Bill Blasters', 'Night-Light Fright', 'Later Skater', 'Catch You Letter', 'Trap Ease Artist', 'What Goes Up...', 'Snow Whirled', "Dark 'n' Crispy", 'Pit Boss', 'X-Ray Payday', "Monty's Revenge", 'The Final Countdown', 'Pokey Pummel', 'Manor of Escape', 'Goomba Spotting', 'Flash Forward', 'Rapid River Race'],
    '1v3': ["Piranha's Pursuit", "Tug o' War", 'Archer-ival', 'Look Away', 'Quicksand Cache', 'Tidal Toss', 'Boulder Ball', 'Coconut Conk', 'Spotlight Swim', 'Hide-and-Sneak', 'River Raiders', 'GOOOOOOOAL!!', 'Money Belts', 'Squared Away', 'Tube It or Lose It', 'Pogo-a-Go-Go', 'Tackle Takedown', 'Skewer Scurry'],
    '2v2': ['Bobsled Run', 'Handcar Havoc', 'Dungeon Dash', 'Speed Hockey', 'Balloon Burst', 'Cake Factory', 'Sky Pilots', "Etch 'n' Catch", 'Picking Panic', 'Eatsa Pizza', 'Puddle Paddle', 'Dungeon Duos', 'Revers-a-Bomb', 'Burnstile', 'Rocky Road', 'Cashapult', "Paint Misbehavin'", 'Winner or Dinner'],
  },
  jamboree: {
    ffa: ['Lumber Tumble', 'Big-Top Quiz', 'Camera-Ready', 'Scare-ousel', 'Snag the Flags', 'Sandwiched', 'Hot Cross Blocks', 'Light-Wave Battle', 'Thwomp the Difference', 'Cold Front', 'Hot-Hot Hop', 'Domination', 'Three Throw', 'Granite Getaway', 'Tilt-a-Golf', 'Night Lights', 'Hammer It Home', 'Twist and Sort', 'Shuttle Scuttle', 'Tiny Triathlon', 'Pickax Dash', 'Gate Key-pers', 'Sled to the Edge', 'Rinks to Riches', 'Treetop Treasure', 'Treasure Divers', 'Platform Peril', 'Stamp Out!', 'Trample-line'],
    '1v3': ['Sunset Standoff', 'Cookie Cutters', 'Unfriendly Flying Object', 'Lost and Pound', 'Arch Rivals', 'On-Again, Off-Again', 'Broozer Bash', 'Cage Catch', 'Income Stream', 'Blame It on the Crane', 'Snow Brawl', 'Squeaky Shakedown'],
    '2v2': ['Rocky Rope Race', "Pickin' Produce", 'Prime Cut', 'Dorrie Pedal-Paddle', 'Robo Arm Wrestle', 'Shadow Play', 'Match Makers', 'Defuse or Lose', 'Jump the Gun', 'Two-Axis Taxi', 'Tricky Turntable', 'Coin Corral'],
  },
  smp: {
    ffa: ['Trike Harder', 'Slaparazzi', 'Sizzling Stakes', 'Snack Attack', 'Barreling Along', 'Sphere Mongers', 'Senseless Census', 'Social Climbers', 'Can Take Pancake', 'Lost in the Shuffle', 'Precision Gardening', 'Gridiron Gauntlet', 'Candy Shakedown', 'Fuzzy Flight School', 'Soak or Croak', 'Looking for Love', "Croozin' for a Broozin'", 'Trip Navigator', 'Look Sharp', 'Absent Minded', "Don't Wake Wiggler!", 'Feeding Friendsy', 'Stake Your Claim', 'Rumble Fishing', 'Rattle and Hmmm', 'Metal Detectors', 'Air to a Fortune', 'Follow the Money', 'Lightning Round', 'Timing Is Money'],
    '1v3': ['Smash and Crab', 'Off the Chain', 'Dust Buddies', 'Sign, Steal, Deliver', 'Dart Gallery', 'Block and Load', 'Drop Shot', 'Bopping Spree', 'Drop Quiz', 'What a Racket'],
    '2v2': ['Pie Hard', 'Tall Order', 'Making Faces', 'Maths of Glory', 'Dash and Dine', 'Fruit Forecast', 'Nut Cases', 'Tow the Line', 'Perfect Fit', 'Juice Box'],
  },
};

// A shuffled deck per title and round type, so nothing repeats until the whole list has been played.
const decks = {};
export function pickMiniName(game, type) {
  const list = (MINIS[game] || MINIS.jamboree)[type] || MINIS.jamboree.ffa;
  const key = game + '|' + type;
  let d = decks[key];
  if (!d || !d.length) {
    d = list.slice();
    for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
    decks[key] = d;
  }
  return d.pop();
}
export function resetMiniDecks() { for (const k in decks) delete decks[k]; }
