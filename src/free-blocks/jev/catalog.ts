// Copyright (c) aisdkagents.com. Used under the MIT license in LICENSE.txt.
export type CatalogItem = {
  glyph: string;
  hint: string;
  id: string;
  label: string;
};

export const CATALOG = [
  {
    glyph: "💍",
    hint: "A diamond ring worn on a finger.",
    id: "ring",
    label: "Ring",
  },
  {
    glyph: "🎧",
    hint: "Over-ear headphones worn on the head.",
    id: "headphones",
    label: "Headphones",
  },
  {
    glyph: "🧤",
    hint: "A pair of gloves worn on the hands.",
    id: "gloves",
    label: "Gloves",
  },
  {
    glyph: "🥾",
    hint: "A hiking boot worn on the foot.",
    id: "boot",
    label: "Boot",
  },
  {
    glyph: "🕶️",
    hint: "Dark glasses worn on the face.",
    id: "sunglasses",
    label: "Sunglasses",
  },
  {
    glyph: "👑",
    hint: "A crown worn on the head.",
    id: "crown",
    label: "Crown",
  },
  {
    glyph: "🧢",
    hint: "A baseball cap worn on the head.",
    id: "cap",
    label: "Cap",
  },
  {
    glyph: "👕",
    hint: "A t-shirt worn on the torso.",
    id: "shirt",
    label: "Shirt",
  },
  {
    glyph: "🥦",
    hint: "A head of broccoli you can eat.",
    id: "broccoli",
    label: "Broccoli",
  },
  {
    glyph: "🥑",
    hint: "An avocado you can eat.",
    id: "avocado",
    label: "Avocado",
  },
  {
    glyph: "🍓",
    hint: "A strawberry you can eat.",
    id: "strawberry",
    label: "Strawberry",
  },
  {
    glyph: "🎂",
    hint: "A birthday cake you can eat.",
    id: "cake",
    label: "Cake",
  },
  {
    glyph: "🍎",
    hint: "An apple you can eat.",
    id: "apple",
    label: "Apple",
  },
  {
    glyph: "🍕",
    hint: "A slice of pizza you can eat.",
    id: "pizza",
    label: "Pizza",
  },
  {
    glyph: "🍩",
    hint: "A donut you can eat.",
    id: "donut",
    label: "Donut",
  },
  {
    glyph: "🥐",
    hint: "A croissant you can eat.",
    id: "croissant",
    label: "Croissant",
  },
  {
    glyph: "🍪",
    hint: "A cookie you can eat.",
    id: "cookie",
    label: "Cookie",
  },
  {
    glyph: "🎺",
    hint: "A brass trumpet that plays music.",
    id: "trumpet",
    label: "Trumpet",
  },
  {
    glyph: "🥁",
    hint: "A drum you strike to make a beat.",
    id: "drum",
    label: "Drum",
  },
  {
    glyph: "🎸",
    hint: "An electric guitar that plays music.",
    id: "guitar",
    label: "Guitar",
  },
  {
    glyph: "🔔",
    hint: "A bell that rings.",
    id: "bell",
    label: "Bell",
  },
  {
    glyph: "🎾",
    hint: "A tennis ball used in sport.",
    id: "tennis",
    label: "Tennis ball",
  },
  {
    glyph: "🔒",
    hint: "A padlock that secures a latch.",
    id: "lock",
    label: "Lock",
  },
  {
    glyph: "🎈",
    hint: "A party balloon filled with air.",
    id: "balloon",
    label: "Balloon",
  },
  {
    glyph: "🔨",
    hint: "A claw hammer for driving nails.",
    id: "hammer",
    label: "Hammer",
  },
  {
    glyph: "✏️",
    hint: "A pencil for writing on paper.",
    id: "pencil",
    label: "Pencil",
  },
  {
    glyph: "🧩",
    hint: "A jigsaw puzzle piece.",
    id: "puzzle",
    label: "Puzzle piece",
  },
  {
    glyph: "🍄",
    hint: "A red-capped mushroom.",
    id: "mushroom",
    label: "Mushroom",
  },
  {
    glyph: "⚽",
    hint: "A soccer ball used in sport.",
    id: "soccer",
    label: "Soccer ball",
  },
  {
    glyph: "🌵",
    hint: "A cactus plant.",
    id: "cactus",
    label: "Cactus",
  },
  {
    glyph: "🔋",
    hint: "A battery that stores electricity.",
    id: "battery",
    label: "Battery",
  },
  {
    glyph: "🎲",
    hint: "A six-sided die for games.",
    id: "dice",
    label: "Die",
  },
] as const satisfies readonly CatalogItem[];

export const CATALOG_IDS = CATALOG.map((item) => item.id);
