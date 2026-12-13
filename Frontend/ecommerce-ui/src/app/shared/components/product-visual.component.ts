import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-product-visual',
  standalone: true,
  template: `
    <div
      class="visual-frame"
      [class.visual-sm]="size() === 'sm'"
      [class.visual-lg]="size() === 'lg'"
      [style.background]="palette().bg"
      [style.color]="palette().fg"
      aria-hidden="true"
    >
      @switch (iconKind()) {
        @case ('mouse') {
          <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <rect x="20" y="10" width="24" height="44" rx="12" fill="white" fill-opacity="0.72" />
            <line x1="32" y1="10" x2="32" y2="26" />
            <line x1="20" y1="26" x2="44" y2="26" />
            <circle cx="32" cy="18" r="2" fill="currentColor" />
          </svg>
        }
        @case ('audio') {
          <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M14 36v-4a18 18 0 0 1 36 0v4" />
            <rect x="10" y="34" width="10" height="16" rx="4" fill="white" fill-opacity="0.75" />
            <rect x="44" y="34" width="10" height="16" rx="4" fill="white" fill-opacity="0.75" />
          </svg>
        }
        @case ('electronics') {
          <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <rect x="10" y="14" width="44" height="28" rx="4" fill="white" fill-opacity="0.75" />
            <path d="M6 48h52" />
            <path d="M24 42l-2 6M40 42l2 6" />
          </svg>
        }
        @case ('book') {
          <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M14 12h30a6 6 0 0 1 6 6v34H20a6 6 0 0 1-6-6V12z" fill="white" fill-opacity="0.75" />
            <path d="M14 44h36" />
            <path d="M24 22h16M24 30h12" />
          </svg>
        }
        @case ('home') {
          <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M16 24h24v18a10 10 0 0 1-10 10h-4a10 10 0 0 1-10-10V24z" fill="white" fill-opacity="0.75" />
            <path d="M40 28h5a5 5 0 0 1 0 10h-5" />
            <path d="M22 14v4M30 12v6" />
          </svg>
        }
        @default {
          <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M32 10L52 21v22L32 54 12 43V21L32 10z" fill="white" fill-opacity="0.75" />
            <path d="M12 21l20 11 20-11M32 32v22" />
          </svg>
        }
      }
      <span class="visual-monogram">{{ initial() }}</span>
    </div>
  `,
  styles: [`
    :host { display: block; width: 100%; height: 100%; }
    .visual-frame {
      width: 100%;
      height: 100%;
      min-height: 185px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      position: relative;
      padding: 18px;
    }
    .visual-frame svg {
      width: 72px;
      height: 72px;
    }
    .visual-frame.visual-lg {
      min-height: 300px;
      border-radius: 14px;
    }
    .visual-frame.visual-lg svg {
      width: 112px;
      height: 112px;
    }
    .visual-frame.visual-sm {
      min-height: 100%;
      padding: 8px;
    }
    .visual-frame.visual-sm svg {
      width: 34px;
      height: 34px;
    }
    .visual-frame.visual-sm .visual-monogram {
      display: none;
    }
    .visual-monogram {
      position: absolute;
      bottom: 10px;
      right: 12px;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.08em;
      padding: 2px 8px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.85);
    }
  `]
})
export class ProductVisualComponent {
  productName = input<string>('');
  categoryName = input<string>('');
  size = input<'sm' | 'md' | 'lg'>('md');

  iconKind = computed(() => {
    const text = `${this.productName()} ${this.categoryName()}`.toLowerCase();
    if (text.includes('mouse')) return 'mouse';
    if (text.includes('headphone') || text.includes('ear') || text.includes('audio') || text.includes('speaker')) return 'audio';
    if (text.includes('elect') || text.includes('laptop') || text.includes('keyboard') || text.includes('usb') || text.includes('cable') || text.includes('hub')) return 'electronics';
    if (text.includes('book') || text.includes('note') || text.includes('guide')) return 'book';
    if (text.includes('mug') || text.includes('cup') || text.includes('bottle') || text.includes('home') || text.includes('kitchen')) return 'home';
    return 'default';
  });

  palette = computed(() => {
    const cat = `${this.categoryName()}`.toLowerCase();
    if (cat.includes('elect') || cat.includes('access')) {
      return { bg: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)', fg: '#1d4ed8' };
    }
    if (cat.includes('book') || cat.includes('station')) {
      return { bg: 'linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)', fg: '#b45309' };
    }
    if (cat.includes('home') || cat.includes('living') || cat.includes('kitchen')) {
      return { bg: 'linear-gradient(135deg, #f0fdfa 0%, #ccfbf1 100%)', fg: '#0f766e' };
    }
    return { bg: 'linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%)', fg: '#334155' };
  });

  initial = computed(() => {
    const trimmed = (this.categoryName() || this.productName() || 'Item').trim();
    return trimmed ? trimmed.slice(0, 12).toUpperCase() : 'ITEM';
  });
}
