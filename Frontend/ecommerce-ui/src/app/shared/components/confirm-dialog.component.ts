import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  template: `
    @if (open) {
      <div class="modal-backdrop" (click)="cancelled.emit()">
        <div
          class="modal-card"
          role="dialog"
          aria-modal="true"
          [attr.aria-labelledby]="'confirm-dialog-title'"
          (click)="$event.stopPropagation()"
        >
          <h3 id="confirm-dialog-title">{{ title }}</h3>
          <p>{{ message }}</p>
          <div class="modal-actions">
            <button
              type="button"
              class="secondary-btn"
              (click)="cancelled.emit()"
            >
              {{ cancelLabel }}
            </button>
            <button
              type="button"
              [class]="destructive ? 'danger-button' : 'primary-btn'"
              (click)="confirmed.emit()"
            >
              {{ confirmLabel }}
            </button>
          </div>
        </div>
      </div>
    }
  `
})
export class ConfirmDialogComponent {
  @Input() open = false;
  @Input() title = 'Confirm Action';
  @Input() message = 'Are you sure you want to continue?';
  @Input() confirmLabel = 'Confirm';
  @Input() cancelLabel = 'Cancel';
  @Input() destructive = true;

  @Output() confirmed = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.open) {
      this.cancelled.emit();
    }
  }
}
