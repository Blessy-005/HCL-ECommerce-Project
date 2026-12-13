import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ConfirmDialogComponent } from './confirm-dialog.component';

describe('ConfirmDialogComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ConfirmDialogComponent]
    }).compileComponents();
  });

  it('should stay hidden when open is false and render dialog content when open is true', () => {
    const fixture = TestBed.createComponent(ConfirmDialogComponent);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('[role="dialog"]')).toBeNull();

    fixture.componentRef.setInput('open', true);
    fixture.componentRef.setInput('title', 'Delete Item?');
    fixture.componentRef.setInput('message', 'Permanent removal');
    fixture.detectChanges();

    const dialog = (fixture.nativeElement as HTMLElement).querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.textContent).toContain('Delete Item?');
    expect(dialog?.textContent).toContain('Permanent removal');
  });

  it('should emit confirmed and cancelled events from buttons and Escape key', () => {
    const fixture = TestBed.createComponent(ConfirmDialogComponent);
    const component = fixture.componentInstance;
    const confirmSpy = vi.spyOn(component.confirmed, 'emit');
    const cancelSpy = vi.spyOn(component.cancelled, 'emit');

    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();

    const buttons = (fixture.nativeElement as HTMLElement).querySelectorAll('button');
    buttons[0].click();
    expect(cancelSpy).toHaveBeenCalledTimes(1);

    buttons[1].click();
    expect(confirmSpy).toHaveBeenCalledTimes(1);

    component.onEscape();
    expect(cancelSpy).toHaveBeenCalledTimes(2);
  });
});
