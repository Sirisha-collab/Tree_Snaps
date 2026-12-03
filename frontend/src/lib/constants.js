export const MAX_PHOTOS = 3

export const PHOTO_LABELS = {
  whole_tree: { name: 'Whole tree', tip: 'Step back so the entire tree fits in the frame.' },
  leaves: { name: 'Leaves', tip: 'Fill the frame with a few leaves; include the stem if you can.' },
  bark: { name: 'Bark', tip: 'Close-up of the bark at chest height, in good light.' },
  trunk: { name: 'Trunk', tip: 'Whole trunk with a person or object beside it for scale.' },
  roots: { name: 'Roots', tip: 'Base of the trunk, the root flare, or hanging aerial roots.' },
  flowers: { name: 'Flowers', tip: 'Get close to flowers or buds.' },
  fruit: { name: 'Fruit / seeds', tip: 'Fruit, nuts, cones or seeds on the tree or ground.' },
  other: { name: 'Other', tip: 'Any detail that seems distinctive.' },
}

export const HERO_IMAGE =
  'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=2400&q=80'

export const toneFor = (score) =>
  score >= 65
    ? { text: 'text-emerald-600', bg: 'bg-emerald-500', soft: 'bg-emerald-50 text-emerald-700', stroke: '#10b981' }
    : score >= 45
      ? { text: 'text-amber-600', bg: 'bg-amber-500', soft: 'bg-amber-50 text-amber-700', stroke: '#f59e0b' }
      : { text: 'text-rose-600', bg: 'bg-rose-500', soft: 'bg-rose-50 text-rose-700', stroke: '#f43f5e' }
