export const covers = [
  { id: 'paper', label: 'Cream', background: '#FFFCF8', border: '#E8D5D1' },
  { id: 'rose', label: 'Rose', background: '#FCE3E9', border: '#D9B3C1' },
  { id: 'lavender', label: 'Lavender', background: '#EDE3F7', border: '#C9B5DA' },
  { id: 'mint', label: 'Mint', background: '#E0EFE4', border: '#B4CDBB' },
  { id: 'butter', label: 'Butter', background: '#F8EDCB', border: '#DECDA1' },
];
export const tapes = [
  { id: 'none', label: 'None', color: '#FFFCF8', ink: '#E8D5D1' },
  { id: 'stripes', label: 'Stripes', color: '#F5CFDD', ink: '#C88EA7' },
  { id: 'dots', label: 'Dots', color: '#E9DDF5', ink: '#B29BCB' },
  { id: 'checks', label: 'Checks', color: '#DCEDE1', ink: '#99BBA5' },
];
export const getCover = id => covers.find(c => c.id === id) || covers[0];
export const getTape = id => tapes.find(t => t.id === id) || tapes[0];
