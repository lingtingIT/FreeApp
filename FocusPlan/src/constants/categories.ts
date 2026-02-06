export type CategoryPreset = {
  name: string;
  icon: string;
  color: string;
  bg: string;
};

export const CATEGORY_PRESETS: CategoryPreset[] = [
  { name: '工作', icon: 'briefcase', color: '#2D3436', bg: '#C7CEEA' },
  { name: '学习', icon: 'book', color: '#2D3436', bg: '#B5EAD7' },
  { name: '健身', icon: 'heartbeat', color: '#2D3436', bg: '#FFD6A5' },
  { name: '生活', icon: 'coffee', color: '#2D3436', bg: '#FFFFD8' },
  { name: '娱乐', icon: 'gamepad', color: '#2D3436', bg: '#E2F0CB' },
  { name: '其他', icon: 'star', color: '#2D3436', bg: '#DDEBFF' },
];
