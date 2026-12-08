import { Directive, HostBinding, Input } from '@angular/core';

@Directive({
  selector: '[appStatusHighlight]',
  standalone: true
})
export class StatusHighlightDirective {
  @Input('appStatusHighlight') isActive: boolean | undefined | null = true;

  @HostBinding('class.badge-active')
  get activeClass(): boolean {
    return this.isActive !== false;
  }

  @HostBinding('class.badge-inactive')
  get inactiveClass(): boolean {
    return this.isActive === false;
  }
}
