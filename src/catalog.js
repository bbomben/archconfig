/**
 * Everything the customer can choose. Add or rename options here;
 * the panel and the 3D viewer both read from these lists.
 * Option ids must match the builders in src/viewer/shed-viewer.js.
 */
export const CATALOG = {
  looks: [
    { id: 'monolith', label: 'Monolith', sub: 'Carbon board, flat roof', roof: 'flat',
      cfg: { size: 'm', roof: 'flat', clad: 'vboard', colour: 'carbon', trim: 'black', door: 'solid', win: 'clerestory', deck: false, light: true, solar: false } },
    { id: 'nordic', label: 'Nordic', sub: 'Bone lap, gable roof', roof: 'gable',
      cfg: { size: 'm', roof: 'gable', clad: 'hlap', colour: 'bone', trim: 'black', door: 'french', win: 'round', deck: true, light: true, solar: false } },
    { id: 'workshop', label: 'Workshop', sub: 'Steel seam, skillion', roof: 'skillion',
      cfg: { size: 'l', roof: 'skillion', clad: 'seam', colour: 'concrete', trim: 'aluminium', door: 'rollup', win: 'clerestory', deck: false, light: true, solar: true } },
    { id: 'pavilion', label: 'Pavilion', sub: 'Cedar board, skillion', roof: 'skillion',
      cfg: { size: 'l', roof: 'skillion', clad: 'vboard', colour: 'cedar', trim: 'bronze', door: 'slider', win: 'picture', deck: true, light: true, solar: false } }
  ],
  sizes: [
    { id: 's', name: 'Compact', w: 10, d: 8 },
    { id: 'm', name: 'Standard', w: 10, d: 10 },
    { id: 'l', name: 'Studio', w: 12, d: 10 }
  ],
  roofs: [
    { id: 'flat', label: 'Flat', icon: 'M6 11H42M10 11V27M38 11V27M3 27H45' },
    { id: 'skillion', label: 'Skillion', icon: 'M6 13L42 6M10 12.2V27M38 6.8V27M3 27H45' },
    { id: 'gable', label: 'Gable', icon: 'M6 16L24 5L42 16M10 13.6V27M38 13.6V27M3 27H45' }
  ],
  clads: [
    { id: 'vboard', label: 'Board and batten', sub: 'Vertical timber', icon: 'M10 5H38V27H10ZM17 5V27M24 5V27M31 5V27' },
    { id: 'hlap', label: 'Lap siding', sub: 'Horizontal timber', icon: 'M10 5H38V27H10ZM10 10.5H38M10 16H38M10 21.5H38' },
    { id: 'seam', label: 'Standing seam', sub: 'Steel', icon: 'M10 5H38V27H10ZM19 5V27M20.5 5V27M28 5V27M29.5 5V27' },
    { id: 'panel', label: 'Flat panel', sub: 'Fibre cement', icon: 'M10 5H38V27H10ZM24 5V27M10 16H38' }
  ],
  colours: [
    { id: 'carbon', label: 'Carbon', hex: '#1d1d1d' },
    { id: 'bone', label: 'Bone', hex: '#e4dfd3' },
    { id: 'concrete', label: 'Concrete', hex: '#9a978f' },
    { id: 'cedar', label: 'Cedar', hex: '#a8683f' },
    { id: 'oxide', label: 'Oxide', hex: '#7a3920' },
    { id: 'moss', label: 'Moss', hex: '#4b5541' }
  ],
  trims: [
    { id: 'black', label: 'Black', hex: '#151515' },
    { id: 'aluminium', label: 'Aluminium', hex: '#b4b6b9' },
    { id: 'bronze', label: 'Bronze', hex: '#5b4330' }
  ],
  doors: [
    { id: 'solid', label: 'Solid', sub: 'Timber, single', icon: 'M3 27H45M12 27V6H22V27M19.5 14V19' },
    { id: 'french', label: 'French', sub: 'Glazed pair', icon: 'M3 27H45M13 27V6H35V27M24 6V27M13 22H35M21.5 13V17M26.5 13V17' },
    { id: 'slider', label: 'Slider', sub: 'Glass wall', icon: 'M3 27H45M8 27V5H40V27M24 5V27M27.5 12V20' },
    { id: 'rollup', label: 'Roll-up', sub: 'Workshop door', icon: 'M3 27H45M12 27V7H36V27M12 11H36M12 15H36M12 19H36M12 23H36' }
  ],
  wins: [
    { id: 'none', label: 'None', sub: 'Solid walls', icon: 'M8 5H40V27H8Z' },
    { id: 'clerestory', label: 'Clerestory', sub: 'High strip', icon: 'M8 5H40V27H8ZM12 8H36V12H12Z' },
    { id: 'picture', label: 'Picture', sub: 'Pick the wall', icon: 'M8 5H40V27H8ZM17 10H31V22H17Z' },
    { id: 'round', label: 'Round', sub: 'Pick the wall', icon: 'M8 5H40V27H8ZM18 16A6 6 0 1 0 30 16A6 6 0 1 0 18 16Z' }
  ],
  winWalls: [
    { id: 'left', label: 'Left' },
    { id: 'right', label: 'Right' },
    { id: 'rear', label: 'Rear' },
    { id: 'front', label: 'Front' }
  ],
  extras: [
    { id: 'deck', label: 'Deck', sub: 'Timber platform and steps at the entry' },
    { id: 'light', label: 'Wall light', sub: 'Sconce beside the door' },
    { id: 'pot', label: 'Pot lights', sub: 'Two recessed lights in the front soffit' },
    { id: 'solar', label: 'Solar array', sub: 'Panels on the roof' },
    { id: 'batt', label: 'Batt insulation', sub: 'Fills the wall, roof and floor cavities' }
  ],
  modes: [
    { id: 'day', label: 'Day' },
    { id: 'dusk', label: 'Dusk' },
    { id: 'night', label: 'Night' }
  ],
  views: [
    { id: 'hero', label: '3/4' },
    { id: 'front', label: 'Front' },
    { id: 'side', label: 'Side' },
    { id: 'rear', label: 'Rear' },
    { id: 'top', label: 'Plan' }
  ],
  asm: [
    { id: 'all', label: 'All' },
    { id: 'roof', label: 'Roof' },
    { id: 'walls', label: 'Walls' },
    { id: 'floor', label: 'Floor' },
    { id: 'foundation', label: 'Foundation' }
  ],
  walls: [
    { id: 'front', label: 'Front' },
    { id: 'rear', label: 'Rear' },
    { id: 'left', label: 'Left' },
    { id: 'right', label: 'Right' }
  ]
};
