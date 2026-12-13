import { TestBed } from '@angular/core/testing';
import { ProductVisualComponent } from './product-visual.component';

describe('ProductVisualComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductVisualComponent]
    }).compileComponents();
  });

  it('should select category-appropriate icon kind and category monogram', () => {
    const fixture = TestBed.createComponent(ProductVisualComponent);
    fixture.componentRef.setInput('productName', 'Wireless Mouse');
    fixture.componentRef.setInput('categoryName', 'Electronics');
    fixture.detectChanges();

    expect(fixture.componentInstance.iconKind()).toBe('mouse');
    expect(fixture.componentInstance.initial()).toBe('ELECTRONICS');
    expect((fixture.nativeElement as HTMLElement).querySelector('svg')).not.toBeNull();

    fixture.componentRef.setInput('productName', 'Ceramic Mug');
    fixture.componentRef.setInput('categoryName', 'Home');
    fixture.detectChanges();
    expect(fixture.componentInstance.iconKind()).toBe('home');
  });
});
